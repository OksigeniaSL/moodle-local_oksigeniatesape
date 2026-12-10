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
 * Tests for «Sin parar» in a scene (the node fly): the server plays each play again from the seed it gave, with the help
 * of the plays lost in a row, and decides whether it was won; it keeps the plays and what the character remembers, and
 * gives a gem for a level won again. The plays are the ones an automatic player recorded (tests/fixtures/flynode.json):
 * on each level, one lost and then one won with the help of one lost.
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\fly
 * @covers     \local_oksigeniatesape\local\scene_runner
 */
#[\PHPUnit\Framework\Attributes\CoversClass(fly::class)]
#[\PHPUnit\Framework\Attributes\CoversClass(scene_runner::class)]
final class fly_test extends \advanced_testcase {
    /** @var string Prefix of the plugin tables. */
    private const T = 'local_oksigeniatesape_';

    /**
     * A scene with one node of the game.
     *
     * @param string $level
     * @return array
     */
    private static function scene(string $level): array {
        return ['start' => 'vuelo', 'nodes' => [
            'vuelo' => ['type' => 'fly', 'level' => $level, 'objective' => 'SV-01', 'next' => 'fin'],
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
        return json_decode(file_get_contents(__DIR__ . '/../fixtures/flynode.json'), true)['levels'][$level];
    }

    /**
     * The events of the plays given, with the seed and a seal.
     *
     * @param string $level
     * @param array $logs
     * @param int $base
     * @param string $seal
     * @param array $notes What the browser noted, with the last play.
     * @param string $node
     * @return array
     */
    private static function plays(
        string $level,
        array $logs,
        int $base,
        string $seal = 'ok',
        array $notes = [],
        string $node = 'vuelo'
    ): array {
        $events = [];
        foreach (array_values($logs) as $i => $log) {
            $events[] = ['n' => $node, 'fly' => ['v' => flysim::V, 'level' => $level, 'steps' => 0, 'log' => $log,
                'seed' => $base, 'seal' => $seal] + ($i === count($logs) - 1 && $notes ? ['notes' => $notes] : [])];
        }
        return $events;
    }

    public function test_the_server_plays_each_play_again_with_the_help_of_the_lost_and_goes_on_with_the_first_won(): void {
        foreach (flysim::NAMES as $level) {
            $rec = self::recorded($level);
            $runner = (new scene_runner(self::scene($level)))->flying([], true, fn($seed, $seal) => $seed === $rec['base']);
            $r = $runner->run(self::plays($level, array_column($rec['plays'], 'log'), $rec['base']));
            $this->assertSame('fin', $r['ending'], $level);
            $games = $r['flies']['vuelo']['games'];
            $this->assertSame([0, 1], array_column($games, 'won'), $level);
            // The second play had the help of one lost; what it kept is what the browser saw.
            $this->assertSame([0, 1], array_column($games, 'ease'), $level);
            $this->assertSame($rec['plays'][1]['result']['chest'], $games[1]['chest'], $level);
            $this->assertSame(['ok' => 1, 'total' => 1, 'after' => 1], $r['objectives']['SV-01']);
        }
    }

    public function test_a_play_that_the_browser_calls_won_is_lost_if_the_server_says_so(): void {
        $rec = self::recorded('prado');
        // Only the lost play: the node is not done, and the scene cannot end.
        $runner = (new scene_runner(self::scene('prado')))->flying([], false, fn() => true);
        $this->expectException(\moodle_exception::class);
        $runner->run(self::plays('prado', [$rec['plays'][0]['log']], $rec['base']));
    }

    public function test_a_seed_the_server_did_not_give_is_refused(): void {
        $rec = self::recorded('bosque');
        $runner = (new scene_runner(self::scene('bosque')))->flying([], false, fn($seed, $seal) => $seal === 'right');
        $this->expectException(\moodle_exception::class);
        $runner->run(self::plays('bosque', array_column($rec['plays'], 'log'), $rec['base'], 'forged'));
    }

    public function test_the_help_counts_the_plays_lost_before_and_a_won_play_is_not_won_without_it(): void {
        $rec = self::recorded('prado');
        // The seed of the second play, given as the first: seed(base, 1) is seed(base + 104729, 0).
        $second = $rec['base'] + 104729;
        // The won log played with no help (lost in a row: none): another game, not won.
        $runner = (new scene_runner(self::scene('prado')))->flying([], false, fn() => true);
        try {
            $runner->run(self::plays('prado', [$rec['plays'][1]['log']], $second));
            $this->fail('A won log played without its help won');
        } catch (\moodle_exception $e) {
            $this->assertStringContainsString('expected an event', $e->debuginfo);
        }
        // With one lost in a row remembered, the won log alone wins as the first play of the node.
        $runner = (new scene_runner(self::scene('prado')))->flying(['prado' => 1], false, fn() => true);
        $r = $runner->run(self::plays('prado', [$rec['plays'][1]['log']], $second));
        $this->assertSame([1], array_column($r['flies']['vuelo']['games'], 'won'));
        $this->assertSame(['ok' => 1, 'total' => 1, 'first' => 1], $r['objectives']['SV-01']);
        // The help: none, one, two at the most.
        $this->assertSame([0, 1, 2, 2], array_map(fn($n) => fly::ease($n), [0, 1, 2, 7]));
        $this->assertSame(1, fly::seed(0, 0));
        $this->assertSame(104729 + 5, fly::seed(5, 1));
    }

    public function test_a_log_too_long_or_of_another_game_is_refused(): void {
        $rec = self::recorded('prado');
        foreach (
            [['log' => str_repeat('1d;', 9000)], ['v' => flysim::V + 1], ['level' => 'bosque']] as $bad
        ) {
            $events = self::plays('prado', [$rec['plays'][0]['log']], $rec['base']);
            $events[0]['fly'] = $bad + $events[0]['fly'];
            $runner = (new scene_runner(self::scene('prado')))->flying([], false, fn() => true);
            try {
                $runner->run($events);
                $this->fail('A play out of its game was played');
            } catch (\moodle_exception $e) {
                $this->assertMatchesRegularExpression('/not a play|another game/', $e->debuginfo);
            }
        }
    }

    public function test_the_steps_of_the_second_session_do_not_count_for_the_end_of_the_place(): void {
        global $DB;
        $this->resetAfterTest();
        $dg = $this->getDataGenerator();
        $course = $dg->create_course();
        regions::save($course->id, ['enabled' => 1, 'weeklycap' => 0]);
        $mission = missions::install($course->id, 'claro', 'valley', 'es');
        $user = $dg->create_and_enrol($course, 'student');
        $char = characters::create($user->id, 'sage', 'f');
        $member = engine::member($char, $course->id);
        $chapter = $DB->get_record(self::T . 'chapter', ['missionid' => $mission->id, 'code' => 'claro']);
        foreach (['L1-nido', 'L1-arroyo', 'L1-duelo'] as $code) {
            $this->assertFalse(scenes::chapter_done($char, (int) $member->step, $chapter), $code);
            $DB->insert_record(self::T . 'found', (object) ['charid' => $char->id, 'courseid' => $course->id,
                'missionid' => $mission->id, 'kind' => 'scene', 'code' => $code, 'timecreated' => time()]);
        }
        // The first session done: the lantern can be lit, though the meadow of the second one is still to play.
        $this->assertTrue(scenes::chapter_done($char, (int) $member->step, $chapter));
        $this->assertSame(2, (int) json_decode($DB->get_field(self::T . 'scene', 'definition', ['missionid' => $mission->id,
            'code' => 'L2-prado']), true)['session']);
    }

    public function test_the_meadow_of_the_claro_keeps_its_plays_the_memory_and_a_gem_when_won_again(): void {
        global $DB;
        $this->resetAfterTest();
        $this->setAdminUser();
        $dg = $this->getDataGenerator();
        $course = $dg->create_course();
        regions::save($course->id, ['enabled' => 1, 'weeklycap' => 0]);
        $mission = missions::install($course->id, 'claro', 'valley', 'es');
        $sceneid = (int) $DB->get_field(self::T . 'scene', 'id', ['missionid' => $mission->id, 'code' => 'L2-prado']);
        $this->assertNotEmpty($sceneid);
        $user = $dg->create_and_enrol($course, 'student');
        $char = characters::create($user->id, 'sage', 'f');
        engine::member($char, $course->id);
        $this->setUser($user);
        // What the scene gives to play it: a seed sealed for this student and this scene, and an empty memory.
        $deal = fly::deal((int) $user->id, $sceneid, $char, (int) $mission->id);
        $this->assertTrue(fly::sealed((int) $user->id, $sceneid, $deal['seed'], $deal['seal']));
        $this->assertFalse(fly::sealed((int) $user->id + 1, $sceneid, $deal['seed'], $deal['seal']));
        $this->assertFalse(grow::sealed((int) $user->id, $sceneid, $deal['seed'], $deal['seal']));
        $this->assertSame(0, $deal['memory']['plays']);
        $rec = self::recorded('prado');
        $seal = fly::seal((int) $user->id, $sceneid, $rec['base']);
        $notes = ['seen' => ['orden', 'bebe', 'Bad Key'], 'set' => ['calm' => true]];
        $r = scenes::play($course->id, (int) $user->id, $sceneid, self::plays(
            'prado',
            array_column($rec['plays'], 'log'),
            $rec['base'],
            $seal,
            $notes
        ), null);
        $this->assertSame('biblioteca', $r['ending']);
        // Each play is a row of the minigames, with how it was played; the touches are not kept.
        $rows = array_values($DB->get_records(self::T . 'minigame', ['charid' => $char->id], 'id'));
        $this->assertSame(['fly.prado', 'fly.prado'], array_column($rows, 'game'));
        $this->assertSame(['0', '1'], array_map('strval', array_column($rows, 'success')));
        $detail = json_decode($rows[1]->detail, true);
        $this->assertSame(1, $detail['ease']);
        $this->assertSame($rec['plays'][1]['result']['chest'], $detail['chest']);
        $path = $DB->get_field(self::T . 'sceneattempt', 'path', ['charid' => $char->id, 'sceneid' => $sceneid]);
        $this->assertStringNotContainsString($rec['plays'][1]['log'], $path);
        // What the character remembers: the most left on arriving, no plays lost in a row, the lines heard, the settings.
        $memory = fly::memory($char, (int) $mission->id);
        $this->assertSame(['prado' => $rec['plays'][1]['result']['chest']], $memory['won']);
        $this->assertSame(['prado' => 0], $memory['loss']);
        $this->assertSame(2, $memory['plays']);
        $this->assertSame(['bebe', 'orden'], $memory['seen']);
        $this->assertTrue($memory['set']['calm']);
        $this->assertFalse($memory['set']['mute']);
        // The way to the Library is open: the flag of the meadow.
        $this->assertTrue($DB->record_exists(self::T . 'found', ['charid' => $char->id, 'missionid' => $mission->id,
            'kind' => 'flag', 'code' => 'prado.camino']));
        // Won again (the won play alone, as the first of a new seed): a gem, as a minigame won again. Lost in a row:
        // none, so the play has no help; the log was won with the help of one, so the help is given as it was.
        $DB->delete_records(self::T . 'found', ['charid' => $char->id, 'kind' => 'fly', 'code' => 'loss.prado=0']);
        $DB->insert_record(self::T . 'found', (object) ['charid' => $char->id, 'courseid' => $course->id,
            'missionid' => $mission->id, 'kind' => 'fly', 'code' => 'loss.prado=1', 'timecreated' => time()]);
        $gems = (int) $DB->get_field(self::T . 'char', 'gems', ['id' => $char->id]);
        $second = $rec['base'] + 104729;
        $again = scenes::play($course->id, (int) $user->id, $sceneid, self::plays(
            'prado',
            [$rec['plays'][1]['log']],
            $second,
            fly::seal((int) $user->id, $sceneid, $second)
        ), null);
        $this->assertSame('biblioteca', $again['ending']);
        $this->assertSame($gems + minigames::AGAIN_GEMS, (int) $DB->get_field(self::T . 'char', 'gems', ['id' => $char->id]));
        $this->assertSame(3, fly::memory($char, (int) $mission->id)['plays']);
    }
}
