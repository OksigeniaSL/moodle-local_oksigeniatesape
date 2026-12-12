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
 * Tests for the rules of «Hoja a hoja» on the server: the plays recorded in the browser (tests/fixtures/growsim/) give
 * here what they gave there, so the server and the browser agree (tests/growsim.test.js plays the same ones in Node).
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\growsim
 */
#[\PHPUnit\Framework\Attributes\CoversClass(growsim::class)]
final class growsim_test extends \advanced_testcase {
    /**
     * The recorded plays.
     *
     * @return array
     */
    public static function plays_provider(): array {
        $out = [];
        foreach (glob(__DIR__ . '/../fixtures/growsim/*.json') as $file) {
            $out[basename($file, '.json')] = [json_decode(file_get_contents($file), true)];
        }
        return $out;
    }

    /**
     * Each recorded play gives the same result, sugar and spending.
     *
     * @dataProvider plays_provider
     * @param array $play
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('plays_provider')]
    public function test_a_recorded_play_gives_the_same(array $play): void {
        $this->assertSame(growsim::V, $play['v']);
        $s = growsim::replay($play['level'], $play['seed'], $play['log'], $play['opts']);
        $this->assertSame(
            json_encode([$play['result'], $play['sugar'], $play['spent']]),
            json_encode([growsim::result($s), $s['sugar'], $s['spent']])
        );
    }

    public function test_there_are_plays_of_every_level_and_way(): void {
        $plays = array_column(self::plays_provider(), 0);
        $this->assertGreaterThanOrEqual(27, count($plays));
        $this->assertEqualsCanonicalizing(growsim::NAMES, array_values(array_unique(array_column($plays, 'level'))));
        $this->assertContains(1, array_map(fn($p) => (int) $p['opts']['steps'], $plays));
        $this->assertContains(2, array_map(fn($p) => (int) $p['opts']['ease'], $plays));
    }

    public function test_the_script_is_the_same_for_the_same_seed_and_another_for_another(): void {
        $this->assertSame(growsim::script('ladera', 77), growsim::script('ladera', 77));
        $this->assertNotSame(growsim::script('ladera', 77), growsim::script('ladera', 78));
        // The first value of the sequence, as Math.imul gives it in the browser.
        $this->assertSame(1103527590, growsim::rnd(1));
    }

    public function test_a_log_with_junk_or_impossible_touches_plays_what_it_can(): void {
        $s = growsim::replay('sendero', 5, '0c9;1n77;2o4;3e12;x;-4h;5zz;6b', ['ease' => 0]);
        // What app/growsim.js gives for the same log.
        $this->assertSame('{"v":5,"level":"sendero","won":0,"cause":"cats","acorns":0,"day":3,"ticks":1104,"eaten":1,' .
            '"fallen":0,"water":[0,0],"night":[1,0],"light":80}', json_encode(growsim::result($s)));
        $this->assertSame([], growsim::unpack('1;;99999999h;2Q'));
    }

    public function test_no_more_than_twelve_touches_a_second_count(): void {
        $log = implode(';', array_fill(0, 30, '0r'));
        $s = growsim::start('sendero', growsim::script('sendero', 1), []);
        $scr = growsim::script('sendero', 1);
        growsim::step($s, array_map(fn($e) => [$e[1], $e[2]], growsim::unpack($log)), $scr);
        $this->assertSame(12, $s['stats']['gestures']);
    }
}
