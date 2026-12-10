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
 * Tests for «A oscuras» in a scene (the node dark): the server plays each night again from the seed it gave, the first
 * time on a level with its gentler night and after nights lost with their help, and decides whether it was won. The
 * nights are the ones automatic players recorded (tests/fixtures/darknode.json): on each level, the first one lost and
 * then one won with the help of one lost.
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\dark
 * @covers     \local_oksigeniatesape\local\scene_runner
 */
#[\PHPUnit\Framework\Attributes\CoversClass(dark::class)]
#[\PHPUnit\Framework\Attributes\CoversClass(scene_runner::class)]
final class dark_test extends \advanced_testcase {
    /**
     * A scene with one node of the game.
     *
     * @param string $level
     * @return array
     */
    private static function scene(string $level): array {
        return ['start' => 'noche', 'nodes' => [
            'noche' => ['type' => 'dark', 'level' => $level, 'objective' => 'SV-05', 'next' => 'fin'],
            'fin' => ['type' => 'ending', 'outcome' => 'success'],
        ]];
    }

    /**
     * The recorded nights of a level: base (the seed given), plays (log and result: the first lost, the second won).
     *
     * @param string $level
     * @return array
     */
    private static function recorded(string $level): array {
        return json_decode(file_get_contents(__DIR__ . '/../fixtures/darknode.json'), true)['levels'][$level];
    }

    /**
     * The events of the nights given, with the seed and a seal.
     *
     * @param string $level
     * @param array $logs
     * @param int $base
     * @param string $seal
     * @return array
     */
    private static function nights(string $level, array $logs, int $base, string $seal = 'ok'): array {
        $events = [];
        foreach (array_values($logs) as $log) {
            $events[] = ['n' => 'noche', 'dark' => ['v' => darksim::V, 'level' => $level, 'steps' => 0, 'log' => $log,
                'seed' => $base, 'seal' => $seal]];
        }
        return $events;
    }

    public function test_the_server_plays_each_night_again_the_first_time_and_with_help_and_goes_on_with_the_first_won(): void {
        foreach (darksim::NAMES as $level) {
            $rec = self::recorded($level);
            $runner = (new scene_runner(self::scene($level)))->darking([], [], fn($seed, $seal) => $seed === $rec['base']);
            $r = $runner->run(self::nights($level, array_column($rec['plays'], 'log'), $rec['base']));
            $this->assertSame('fin', $r['ending'], $level);
            $games = $r['darks']['noche']['games'];
            $this->assertSame([0, 1], array_column($games, 'won'), $level);
            $this->assertSame([0, 1], array_column($games, 'ease'), $level);
            $this->assertSame($rec['plays'][1]['result']['got'], $games[1]['got'], $level);
            $this->assertSame(['ok' => 1, 'total' => 1, 'after' => 1], $r['objectives']['SV-05']);
        }
    }

    public function test_a_night_the_browser_calls_won_is_lost_if_the_server_says_so(): void {
        $rec = self::recorded('bosque');
        $runner = (new scene_runner(self::scene('bosque')))->darking([], [], fn() => true);
        $this->expectException(\moodle_exception::class);
        $runner->run(self::nights('bosque', [$rec['plays'][0]['log']], $rec['base']));
    }

    public function test_a_seed_the_server_did_not_give_is_refused(): void {
        $rec = self::recorded('cueva');
        $runner = (new scene_runner(self::scene('cueva')))->darking([], [], fn($seed, $seal) => $seal === 'right');
        $this->expectException(\moodle_exception::class);
        $runner->run(self::nights('cueva', array_column($rec['plays'], 'log'), $rec['base'], 'forged'));
    }

    public function test_the_help_and_the_first_time_come_from_what_the_character_remembers(): void {
        $rec = self::recorded('marana');
        $second = $rec['base'] + 104729;
        // The won log played as a first night (nothing remembered): another night, the gentle first one with no help,
        // won or not (if not, the node waits for another night).
        $runner = (new scene_runner(self::scene('marana')))->darking([], [], fn() => true);
        $first = null;
        try {
            $first = $runner->run(self::nights('marana', [$rec['plays'][1]['log']], $second))['darks']['noche']['games'][0];
        } catch (\moodle_exception $e) {
            $this->assertStringContainsString('expected an event', $e->debuginfo);
        }
        // With one lost in a row remembered, the won log alone wins as the first night of the node, with its help.
        $runner = (new scene_runner(self::scene('marana')))->darking(['marana' => 1], [], fn() => true);
        $r = $runner->run(self::nights('marana', [$rec['plays'][1]['log']], $second));
        $this->assertSame([1], array_column($r['darks']['noche']['games'], 'won'));
        $this->assertSame([1], array_column($r['darks']['noche']['games'], 'ease'));
        if ($first !== null) {
            $this->assertSame(0, $first['ease']);
        }
        $this->assertSame([0, 1, 2, 2], array_map(fn($n) => dark::ease($n), [0, 1, 2, 7]));
        $this->assertSame(104729 + 5, dark::seed(5, 1));
    }

    public function test_a_log_too_long_or_of_another_game_is_refused(): void {
        $rec = self::recorded('bosque');
        foreach ([['log' => str_repeat('1g1.1;', 9000)], ['v' => darksim::V + 1], ['level' => 'cueva']] as $bad) {
            $events = self::nights('bosque', [$rec['plays'][0]['log']], $rec['base']);
            $events[0]['dark'] = $bad + $events[0]['dark'];
            $runner = (new scene_runner(self::scene('bosque')))->darking([], [], fn() => true);
            try {
                $runner->run($events);
                $this->fail('A night out of its game was played');
            } catch (\moodle_exception $e) {
                $this->assertMatchesRegularExpression('/not a night|another game/', $e->debuginfo);
            }
        }
    }
}
