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
 * Tests for the rules of «Sin parar» on the server: the plays recorded with the automatic players of the browser
 * (tests/fixtures/flysim/) give here what they gave there, so the server and the browser agree (tests/flysim.test.js
 * plays the same ones in Node).
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\flysim
 */
#[\PHPUnit\Framework\Attributes\CoversClass(flysim::class)]
final class flysim_test extends \advanced_testcase {
    /**
     * The recorded plays.
     *
     * @return array
     */
    public static function plays_provider(): array {
        $out = [];
        foreach (glob(__DIR__ . '/../fixtures/flysim/*.json') as $file) {
            $out[basename($file, '.json')] = [json_decode(file_get_contents($file), true)];
        }
        return $out;
    }

    /**
     * Each recorded play gives the same result, chest, spending and length.
     *
     * @dataProvider plays_provider
     * @param array $play
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('plays_provider')]
    public function test_a_recorded_play_gives_the_same(array $play): void {
        $this->assertSame(flysim::V, $play['v']);
        $s = flysim::replay($play['level'], $play['seed'], $play['log'], $play['opts']);
        $this->assertSame(
            json_encode([$play['result'], $play['chest'], $play['spent'], $play['t']]),
            json_encode([flysim::result($s), $s['chest'], $s['spent'], $s['t']])
        );
    }

    public function test_there_are_plays_of_every_level_and_way(): void {
        $plays = array_column(self::plays_provider(), 0);
        $this->assertGreaterThanOrEqual(23, count($plays));
        $this->assertEqualsCanonicalizing(flysim::NAMES, array_values(array_unique(array_column($plays, 'level'))));
        $this->assertContains(1, array_map(fn($p) => (int) $p['opts']['steps'], $plays));
        $this->assertContains(2, array_map(fn($p) => (int) $p['opts']['ease'], $plays));
        $this->assertContains(0, array_map(fn($p) => (int) $p['result']['won'], $plays));
    }

    public function test_the_course_is_the_same_for_the_same_seed_and_another_for_another(): void {
        $this->assertSame(flysim::course('bosque', 77), flysim::course('bosque', 77));
        $this->assertNotSame(flysim::course('bosque', 77), flysim::course('bosque', 78));
        // The first value of the sequence, as Math.imul gives it in the browser.
        $this->assertSame(1103527590, flysim::rnd(1));
    }

    public function test_a_log_with_junk_or_impossible_touches_plays_what_it_can(): void {
        $s = flysim::replay('prado', 5, '0d;30u;x;-4h;5zz;40o;60l;90d;200u', ['ease' => 0]);
        // What app/flysim.js gives for the same log.
        $this->assertSame(
            '{"v":6,"won":0,"why":"night","day":0,"chest":0,"drunk":12,"started":7,"gift":3,"spent":22,' .
            '"grounds":19,"tangles":0,"wool":0,"empty":1,"nose":1,"sniffs":1,"dusk":[0],"torpor":[]}',
            json_encode(flysim::result($s))
        );
        $this->assertSame([[99999999, 'd'], [3, 'u']], flysim::unpack('1;;99999999d;2Q;3u'));
    }

    public function test_on_the_prado_the_bird_sleeps_by_itself_only_in_the_first_play_or_after_a_lost_one(): void {
        $c = flysim::course('prado', 3);
        foreach ([[['first' => 1], 1], [['ease' => 1], 1], [[], 0]] as [$opts, $asleep]) {
            $s = flysim::start('prado', $c, $opts);
            $s['phase'] = 'night';
            for ($i = 0; $i < 45; $i++) {
                flysim::step($s, [], $c);
            }
            $this->assertSame($asleep, $s['torpor'], json_encode($opts));
        }
    }

    public function test_no_more_than_twelve_touches_a_second_count(): void {
        $s = flysim::replay('prado', 1, implode(';', array_fill(0, 30, '0o')), []);
        $this->assertSame(12, $s['acts']);
    }
}
