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
 * Tests for «Hoja a hoja» in a scene (the node grow): the server plays each play again from the seed it gave and
 * decides whether it was won, keeps the plays and what the character remembers, and gives a gem for a level won again.
 * The plays are the ones an automatic player of the browser recorded (tests/fixtures/grownode.json).
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\grow
 * @covers     \local_oksigeniatesape\local\scene_runner
 */
#[\PHPUnit\Framework\Attributes\CoversClass(grow::class)]
#[\PHPUnit\Framework\Attributes\CoversClass(scene_runner::class)]
final class grow_test extends \advanced_testcase {
    /** @var string Prefix of the plugin tables. */
    private const T = 'local_oksigeniatesape_';

    /**
     * A scene with one node of the game.
     *
     * @param string $level
     * @param array $extra More of the node.
     * @return array
     */
    private static function scene(string $level, array $extra = []): array {
        return ['start' => 'roble', 'nodes' => [
            'roble' => ['type' => 'grow', 'level' => $level, 'objective' => 'SV-05', 'next' => 'fin'] + $extra,
            'fin' => ['type' => 'ending', 'outcome' => 'success'],
        ]];
    }

    /**
     * The recorded plays of a level: base (the seed given), plays (log and result: the first lost, the second won).
     *
     * @param string $level
     * @return array
     */
    private static function recorded(string $level): array {
        return json_decode(file_get_contents(__DIR__ . '/../fixtures/grownode.json'), true)['levels'][$level];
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
            $events[] = ['n' => 'roble', 'grow' => ['v' => growsim::V, 'level' => $level, 'steps' => 0, 'log' => $log,
                'seed' => $base, 'seal' => $seal] + ($i === count($logs) - 1 && $notes ? ['notes' => $notes] : [])];
        }
        return $events;
    }

    public function test_the_server_plays_each_play_again_and_goes_on_with_the_first_won(): void {
        foreach (growsim::NAMES as $level) {
            $rec = self::recorded($level);
            $runner = (new scene_runner(self::scene($level)))->growing(0, true, fn($seed, $seal) => $seed === $rec['base']);
            $r = $runner->run(self::plays($level, array_column($rec['plays'], 'log'), $rec['base']));
            $this->assertSame('fin', $r['ending'], $level);
            $games = $r['grows']['roble']['games'];
            $this->assertCount(2, $games);
            $this->assertSame([0, 1], array_column($games, 'won'));
            $this->assertSame($rec['plays'][1]['result']['day'], $games[1]['day']);
            // Won after a play lost: «after», not «first».
            $this->assertSame(['ok' => 1, 'total' => 1, 'after' => 1], $r['objectives']['SV-05']);
        }
    }

    public function test_a_play_that_the_browser_calls_won_is_lost_if_the_server_says_so(): void {
        $rec = self::recorded('sendero');
        // Only the lost play: the node is not done, and the scene cannot end.
        $runner = (new scene_runner(self::scene('sendero')))->growing(0, false, fn() => true);
        $this->expectException(\moodle_exception::class);
        $runner->run(self::plays('sendero', [$rec['plays'][0]['log']], $rec['base']));
    }

    public function test_a_seed_the_server_did_not_give_is_refused(): void {
        $rec = self::recorded('ladera');
        $runner = (new scene_runner(self::scene('ladera')))->growing(0, false, fn($seed, $seal) => $seal === 'right');
        $this->expectException(\moodle_exception::class);
        $runner->run(self::plays('ladera', array_column($rec['plays'], 'log'), $rec['base'], 'forged'));
    }

    public function test_a_won_play_is_lost_with_another_seed_and_the_log_is_capped(): void {
        $rec = self::recorded('cumbre');
        // The won log of the play 1, sent as the play 0: another script of clouds and caterpillars, and it does not win.
        $runner = (new scene_runner(self::scene('cumbre')))->growing(0, false, fn() => true);
        try {
            $runner->run(self::plays('cumbre', [$rec['plays'][1]['log']], $rec['base']));
            $this->fail('A log played with another seed won');
        } catch (\moodle_exception $e) {
            $this->assertStringContainsString('expected an event', $e->debuginfo);
        }
        $runner = (new scene_runner(self::scene('cumbre')))->growing(0, false, fn() => true);
        try {
            $runner->run(self::plays('cumbre', [str_repeat('1r;', 9000)], $rec['base']));
            $this->fail('A log too long was played');
        } catch (\moodle_exception $e) {
            $this->assertStringContainsString('not a play', $e->debuginfo);
        }
    }

    public function test_the_bet_comes_once_before_the_first_play_and_the_acorns_go_where_the_node_says(): void {
        $rec = self::recorded('sendero');
        $scene = self::scene('sendero', ['bet' => true, 'acorns' => ['ladera', 'cumbre', 'jardin']]);
        $runner = (new scene_runner($scene))->growing(0, false, fn() => true);
        $r = $runner->run(array_merge([['n' => 'roble', 'bet' => 1]], self::plays(
            'sendero',
            array_column($rec['plays'], 'log'),
            $rec['base']
        )));
        $this->assertSame(1, $r['grows']['roble']['bet']);
        $this->assertSame(['acorn.ladera', 'acorn.cumbre', 'acorn.jardin'], array_column($r['inline'], 'flag'));
        // Without the bet in the node, or a second one, or after a play: refused.
        foreach (
            [[self::scene('sendero'), [['n' => 'roble', 'bet' => 1]]],
            [$scene, [['n' => 'roble', 'bet' => 1], ['n' => 'roble', 'bet' => 2]]],
            [$scene, [['n' => 'roble', 'bet' => 7]]]] as [$s, $bets]
        ) {
            $runner = (new scene_runner($s))->growing(0, false, fn() => true);
            try {
                $runner->run(array_merge($bets, self::plays('sendero', array_column($rec['plays'], 'log'), $rec['base'])));
                $this->fail('A bet out of its place was taken');
            } catch (\moodle_exception $e) {
                $this->assertStringContainsString('no bet', $e->debuginfo);
            }
        }
    }

    public function test_after_three_plays_lost_the_first_level_cannot_be_lost(): void {
        $this->assertSame([0, 0, 1, 2, 2], array_map(fn($n) => grow::ease('sendero', $n), [0, 1, 2, 3, 5]));
        $this->assertSame(0, grow::ease('ladera', 4));
        // With three lost before, nobody touching: no autumn, no end, never lost.
        $s = growsim::replay('sendero', 99, '', ['ease' => 2]);
        $this->assertNotSame(2, $s['over']);
        $this->assertSame(1, grow::seed(0, 0));
        $this->assertSame(104729 + 5, grow::seed(5, 1));
    }

    public function test_a_scene_with_the_game_keeps_its_plays_the_memory_and_a_gem_when_won_again(): void {
        global $DB;
        $this->resetAfterTest();
        $this->setAdminUser();
        $dg = $this->getDataGenerator();
        $course = $dg->create_course();
        regions::save($course->id, ['enabled' => 1, 'weeklycap' => 0]);
        $mission = missions::install($course->id, 'porcion', 'valley', 'es');
        $sceneid = (int) $DB->get_field(self::T . 'scene', 'id', ['missionid' => $mission->id, 'code' => 'L1-arroyo']);
        $user = $dg->create_and_enrol($course, 'student');
        $char = characters::create($user->id, 'sage', 'f');
        engine::member($char, $course->id);
        $this->setUser($user);
        // What the scene gives to play it: a seed sealed for this student and this scene, and an empty memory.
        $deal = grow::deal((int) $user->id, $sceneid, $char, (int) $mission->id);
        $this->assertTrue(grow::sealed((int) $user->id, $sceneid, $deal['seed'], $deal['seal']));
        $this->assertFalse(grow::sealed((int) $user->id + 1, $sceneid, $deal['seed'], $deal['seal']));
        $this->assertSame(0, $deal['memory']['plays']);
        $rec = self::recorded('sendero');
        $seal = grow::seal((int) $user->id, $sceneid, $rec['base']);
        $notes = ['seen' => ['sed', 'azucar', 'Bad Key'], 'touch' => 9, 'set' => ['calm' => true]];
        $r = scenes::play($course->id, (int) $user->id, $sceneid, array_merge(
            [['n' => 'roble', 'bet' => 2]],
            self::plays('sendero', array_column($rec['plays'], 'log'), $rec['base'], $seal, $notes)
        ), null);
        $this->assertSame('puente', $r['ending']);
        // Each play is a row of the minigames, with the bet and the signals for the teacher; the touches are not kept.
        $rows = array_values($DB->get_records(self::T . 'minigame', ['charid' => $char->id], 'id'));
        $this->assertSame(['grow.sendero', 'grow.sendero'], array_column($rows, 'game'));
        $this->assertSame(['0', '1'], array_map('strval', array_column($rows, 'success')));
        $detail = json_decode($rows[0]->detail, true);
        $this->assertSame(2, $detail['bet']);
        $this->assertArrayHasKey('water', $detail);
        $path = $DB->get_field(self::T . 'sceneattempt', 'path', ['charid' => $char->id, 'sceneid' => $sceneid]);
        $this->assertStringNotContainsString($rec['plays'][1]['log'], $path);
        // What the character remembers: the best day, no plays lost in a row, the warnings heard, the settings.
        $memory = grow::memory($char, (int) $mission->id);
        $this->assertSame(['sendero' => $rec['plays'][1]['result']['day']], $memory['won']);
        $this->assertSame(0, $memory['loss']);
        $this->assertSame(2, $memory['plays']);
        $this->assertSame(['azucar', 'sed'], $memory['seen']);
        $this->assertSame(3, $memory['touch']);
        $this->assertTrue($memory['set']['calm']);
        $this->assertFalse($memory['set']['mute']);
        // Won again (the won play alone, with a new seed and its play 0): a gem, as a minigame won again.
        $gems = (int) $DB->get_field(self::T . 'char', 'gems', ['id' => $char->id]);
        $again = scenes::play($course->id, (int) $user->id, $sceneid, self::plays(
            'sendero',
            [$rec['plays'][1]['log']],
            $rec['base'] + 104729,
            grow::seal((int) $user->id, $sceneid, $rec['base'] + 104729)
        ), null);
        $this->assertSame('puente', $again['ending']);
        $this->assertSame($gems + minigames::AGAIN_GEMS, (int) $DB->get_field(self::T . 'char', 'gems', ['id' => $char->id]));
        $this->assertSame(3, grow::memory($char, (int) $mission->id)['plays']);
        // The three signals of the plays, for the teacher.
        $signals = grow::signals(array_map(fn($p) => $p['result'], $rec['plays']));
        $this->assertSame(2, $signals['won']);
    }
}
