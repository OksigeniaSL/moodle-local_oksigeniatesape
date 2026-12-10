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
 * Tests for «Eslabón» in a scene (the node pond): the server plays each day again from the seed it gave, the first time
 * on a level with its practice cut and after days lost with their help, and decides whether it was won and whether the
 * star was kept. The days are the ones automatic players recorded (tests/fixtures/pondnode.json): on each level, the
 * first one lost and then one won with the help of one lost.
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\pond
 * @covers     \local_oksigeniatesape\local\scene_runner
 */
#[\PHPUnit\Framework\Attributes\CoversClass(pond::class)]
#[\PHPUnit\Framework\Attributes\CoversClass(scene_runner::class)]
final class pond_test extends \advanced_testcase {
    /**
     * A scene with one node of the game.
     *
     * @param string $level
     * @return array
     */
    private static function scene(string $level): array {
        return ['start' => 'lago', 'nodes' => [
            'lago' => ['type' => 'pond', 'level' => $level, 'objective' => 'SV-07', 'next' => 'fin'],
            'fin' => ['type' => 'ending', 'outcome' => 'success'],
        ]];
    }

    /**
     * The recorded days of a level: base (the seed given), plays (log and result: the first lost, the second won).
     *
     * @param string $level
     * @return array
     */
    private static function recorded(string $level): array {
        return json_decode(file_get_contents(__DIR__ . '/../fixtures/pondnode.json'), true)['levels'][$level];
    }

    /**
     * The events of the days given, with the seed and a seal.
     *
     * @param string $level
     * @param array $logs
     * @param int $base
     * @param string $seal
     * @return array
     */
    private static function games(string $level, array $logs, int $base, string $seal = 'ok'): array {
        $events = [];
        foreach (array_values($logs) as $log) {
            $events[] = ['n' => 'lago', 'pond' => ['v' => chainsim::V, 'level' => $level, 'steps' => 0, 'log' => $log,
                'seed' => $base, 'seal' => $seal]];
        }
        return $events;
    }

    public function test_the_server_plays_each_day_again_the_first_time_and_with_help_and_goes_on_with_the_first_won(): void {
        foreach (chainsim::NAMES as $level) {
            $rec = self::recorded($level);
            $runner = (new scene_runner(self::scene($level)))->ponding([], [], fn($seed, $seal) => $seed === $rec['base']);
            $r = $runner->run(self::games($level, array_column($rec['plays'], 'log'), $rec['base']));
            $this->assertSame('fin', $r['ending'], $level);
            $games = $r['ponds']['lago']['games'];
            $this->assertSame([0, 1], array_column($games, 'won'), $level);
            $this->assertSame([0, 1], array_column($games, 'ease'), $level);
            $this->assertSame($rec['plays'][1]['result']['missing'], $games[1]['missing'], $level);
            $this->assertSame([0, 1], array_column($games, 'star'), $level);
            $this->assertSame(['ok' => 1, 'total' => 1, 'after' => 1], $r['objectives']['SV-07']);
        }
    }

    public function test_a_day_the_browser_calls_won_is_lost_if_the_server_says_so(): void {
        $rec = self::recorded('charca');
        $runner = (new scene_runner(self::scene('charca')))->ponding([], [], fn() => true);
        $this->expectException(\moodle_exception::class);
        $runner->run(self::games('charca', [$rec['plays'][0]['log']], $rec['base']));
    }

    public function test_a_seed_the_server_did_not_give_is_refused(): void {
        $rec = self::recorded('carrizal');
        $runner = (new scene_runner(self::scene('carrizal')))->ponding([], [], fn($seed, $seal) => $seal === 'right');
        $this->expectException(\moodle_exception::class);
        $runner->run(self::games('carrizal', array_column($rec['plays'], 'log'), $rec['base'], 'forged'));
    }

    public function test_the_help_and_the_first_time_come_from_what_the_character_remembers(): void {
        $rec = self::recorded('fondo');
        $second = $rec['base'] + 104729;
        // The won log played as a first day (nothing remembered): another day, the first one with its practice cut and
        // no help, won or not (if not, the node waits for another day).
        $runner = (new scene_runner(self::scene('fondo')))->ponding([], [], fn() => true);
        $first = null;
        try {
            $first = $runner->run(self::games('fondo', [$rec['plays'][1]['log']], $second))['ponds']['lago']['games'][0];
        } catch (\moodle_exception $e) {
            $this->assertStringContainsString('expected an event', $e->debuginfo);
        }
        // With one lost in a row remembered, the won log alone wins as the first day of the node, with its help.
        $runner = (new scene_runner(self::scene('fondo')))->ponding(['fondo' => 1], [], fn() => true);
        $r = $runner->run(self::games('fondo', [$rec['plays'][1]['log']], $second));
        $this->assertSame([1], array_column($r['ponds']['lago']['games'], 'won'));
        $this->assertSame([1], array_column($r['ponds']['lago']['games'], 'ease'));
        if ($first !== null) {
            $this->assertSame(0, $first['ease']);
        }
        $this->assertSame([0, 1, 2, 2], array_map(fn($n) => pond::ease($n), [0, 1, 2, 7]));
        $this->assertSame(104729 + 5, pond::seed(5, 1));
    }

    public function test_a_log_too_long_or_of_another_day_is_refused(): void {
        $rec = self::recorded('charca');
        foreach ([['log' => str_repeat('1g1.1;', 9000)], ['v' => chainsim::V + 1], ['level' => 'carrizal']] as $bad) {
            $events = self::games('charca', [$rec['plays'][0]['log']], $rec['base']);
            $events[0]['pond'] = $bad + $events[0]['pond'];
            $runner = (new scene_runner(self::scene('charca')))->ponding([], [], fn() => true);
            try {
                $runner->run($events);
                $this->fail('A day out of its kind was played');
            } catch (\moodle_exception $e) {
                $this->assertMatchesRegularExpression('/not a day|another kind/', $e->debuginfo);
            }
        }
    }
}
