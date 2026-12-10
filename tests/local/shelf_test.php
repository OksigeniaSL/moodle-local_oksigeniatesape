<?php
// This file is part of Moodle - https://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

namespace local_oksigeniatesape\local;

/**
 * Tests for «Estantes revueltos» in a scene (the node shelf): the server plays each play again from the seed it gave and
 * decides whether it was won, helps in the big room after plays lost, and keeps the plays, what the character remembers
 * and a gem for a room put in order again. The plays are the ones recorded in tests/fixtures/shelfnode.json.
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\shelf
 * @covers     \local_oksigeniatesape\local\scene_runner
 */
#[\PHPUnit\Framework\Attributes\CoversClass(shelf::class)]
#[\PHPUnit\Framework\Attributes\CoversClass(scene_runner::class)]
final class shelf_test extends \advanced_testcase {
    /** @var string Prefix of the plugin tables. */
    private const T = 'local_oksigeniatesape_';

    /**
     * A scene with one node of the game.
     *
     * @param string $level
     * @return array
     */
    private static function scene(string $level): array {
        return ['start' => 'estante', 'nodes' => [
            'estante' => ['type' => 'shelf', 'level' => $level, 'objective' => 'SV-03', 'next' => 'fin'],
            'fin' => ['type' => 'ending', 'outcome' => 'success'],
        ]];
    }

    /**
     * The recorded plays of a room: base (the seed given) and plays (log and result: the first lost, the second won).
     *
     * @param string $level
     * @return array
     */
    private static function recorded(string $level): array {
        return json_decode(file_get_contents(__DIR__ . '/../fixtures/shelfnode.json'), true)['levels'][$level];
    }

    /**
     * The events of the plays given, with the seed and a seal.
     *
     * @param string $level
     * @param array $logs
     * @param int $base
     * @param string $seal
     * @param array $notes What the browser noted, with the last play.
     * @return array
     */
    private static function plays(string $level, array $logs, int $base, string $seal = 'ok', array $notes = []): array {
        $events = [];
        foreach (array_values($logs) as $i => $log) {
            $events[] = ['n' => 'estante', 'shelf' => ['v' => shelfsim::V, 'level' => $level, 'calm' => 0, 'log' => $log,
                'seed' => $base, 'seal' => $seal] + ($i === count($logs) - 1 && $notes ? ['notes' => $notes] : [])];
        }
        return $events;
    }

    public function test_the_server_plays_each_play_again_and_goes_on_with_the_first_won(): void {
        foreach (shelfsim::NAMES as $level) {
            $rec = self::recorded($level);
            $runner = (new scene_runner(self::scene($level)))->shelving(0, fn($seed, $seal) => $seed === $rec['base']);
            $r = $runner->run(self::plays($level, array_column($rec['plays'], 'log'), $rec['base']));
            $this->assertSame('fin', $r['ending'], $level);
            $games = $r['shelves']['estante']['games'];
            $this->assertCount(2, $games);
            $this->assertSame([0, 1], array_column($games, 'won'));
            $this->assertSame($rec['plays'][1]['result']['used'], $games[1]['used']);
            // In the big room, after one play lost the thread stops running.
            $this->assertSame($level === 'sala' ? [0, 1] : [0, 0], array_column($games, 'ease'));
            $this->assertSame(['ok' => 1, 'total' => 1, 'after' => 1], $r['objectives']['SV-03']);
        }
    }

    public function test_a_play_the_browser_calls_won_is_not_won_unless_the_server_says_so(): void {
        $rec = self::recorded('sotano');
        // Only the lost play: the node is not done, and the scene cannot end.
        $runner = (new scene_runner(self::scene('sotano')))->shelving(0, fn() => true);
        $this->expectException(\moodle_exception::class);
        $runner->run(self::plays('sotano', [$rec['plays'][0]['log']], $rec['base']));
    }

    public function test_a_seed_the_server_did_not_give_is_refused_and_the_log_is_capped(): void {
        $rec = self::recorded('atico');
        $runner = (new scene_runner(self::scene('atico')))->shelving(0, fn($seed, $seal) => $seal === 'right');
        try {
            $runner->run(self::plays('atico', array_column($rec['plays'], 'log'), $rec['base'], 'forged'));
            $this->fail('A forged seed was played');
        } catch (\moodle_exception $e) {
            $this->assertStringContainsString('not given', $e->debuginfo);
        }
        $runner = (new scene_runner(self::scene('atico')))->shelving(0, fn() => true);
        try {
            $runner->run(self::plays('atico', [str_repeat('1c2;', 2000)], $rec['base']));
            $this->fail('A log too long was played');
        } catch (\moodle_exception $e) {
            $this->assertStringContainsString('not a play', $e->debuginfo);
        }
    }

    public function test_a_won_play_sent_as_another_is_played_with_its_own_seed(): void {
        $rec = self::recorded('atico');
        // The won log of the play 1, sent as the play 0: another sack, and it does not win.
        $runner = (new scene_runner(self::scene('atico')))->shelving(0, fn() => true);
        try {
            $runner->run(self::plays('atico', [$rec['plays'][1]['log']], $rec['base']));
            $this->fail('A log played with another seed won');
        } catch (\moodle_exception $e) {
            $this->assertStringContainsString('expected an event', $e->debuginfo);
        }
    }

    public function test_the_big_room_helps_after_plays_lost_and_the_seeds_follow_the_base(): void {
        $this->assertSame([0, 1, 2, 2], array_map(fn($n) => shelf::ease('sala', $n), [0, 1, 2, 5]));
        $this->assertSame(0, shelf::ease('sotano', 4));
        $this->assertSame(1, shelf::seed(0, 0));
        $this->assertSame(104729 + 5, shelf::seed(5, 1));
        // With the help of two plays lost: one book less, and the shelf is held when it fills.
        $r = shelfsim::replay('sala', 99, str_repeat('0c0;', 80), ['ease' => 2]);
        $this->assertSame(4, $r['goal']);
        $this->assertNotSame('full', $r['why']);
    }

    public function test_the_plays_kept_the_memory_and_a_gem_when_won_again(): void {
        global $DB;
        $this->resetAfterTest();
        $dg = $this->getDataGenerator();
        $course = $dg->create_course();
        regions::save($course->id, ['enabled' => 1, 'weeklycap' => 0]);
        $mission = missions::install($course->id, 'claro', 'valley', 'es');
        $user = $dg->create_and_enrol($course, 'student');
        $char = characters::create($user->id, 'sage', 'f');
        $member = engine::member($char, $course->id);
        // What a scene gives to play it: a seed sealed for this student and this scene, and an empty memory.
        $deal = shelf::deal((int) $user->id, 7, $char, (int) $mission->id);
        $this->assertTrue(shelf::sealed((int) $user->id, 7, $deal['seed'], $deal['seal']));
        $this->assertFalse(shelf::sealed((int) $user->id + 1, 7, $deal['seed'], $deal['seal']));
        $this->assertFalse(grow::sealed((int) $user->id, 7, $deal['seed'], $deal['seal']));
        $this->assertSame(0, $deal['memory']['plays']);
        // What the runner says of the two plays of the big room, kept.
        $rec = self::recorded('sala');
        $runner = (new scene_runner(self::scene('sala')))->shelving(0, fn() => true);
        $notes = ['seen' => ['clase.mam', 'dos.vert', 'Bad Key'], 'set' => ['calm' => true]];
        $r = $runner->run(self::plays('sala', array_column($rec['plays'], 'log'), $rec['base'], 'ok', $notes));
        $now = time();
        $this->assertSame(0, shelf::keep($course->id, $char, $member, (int) $mission->id, $r['shelves'], $now));
        $rows = array_values($DB->get_records(self::T . 'minigame', ['charid' => $char->id], 'id'));
        $this->assertSame(['shelf.sala', 'shelf.sala'], array_column($rows, 'game'));
        $this->assertSame(['0', '1'], array_map('strval', array_column($rows, 'success')));
        $this->assertArrayHasKey('signals', json_decode($rows[1]->detail, true));
        $memory = shelf::memory($char, (int) $mission->id);
        $this->assertSame(['sala' => $rec['plays'][1]['result']['used']], $memory['won']);
        $this->assertSame(0, $memory['loss']);
        $this->assertSame(2, $memory['plays']);
        $this->assertSame(['clase.mam', 'dos.vert'], $memory['seen']);
        $this->assertTrue($memory['set']['calm']);
        // Put in order again: a gem, as a minigame won again.
        $member = engine::member($char, $course->id);
        $again = shelf::keep($course->id, $char, $member, (int) $mission->id, ['estante' => ['level' => 'sala',
            'games' => [$r['shelves']['estante']['games'][1]], 'notes' => []]], $now + 1);
        $this->assertSame(minigames::AGAIN_GEMS, $again);
        $this->assertSame(3, shelf::memory($char, (int) $mission->id)['plays']);
        $this->assertSame(2, shelf::signals($r['shelves']['estante']['games'])['won']);
    }
}
