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
 * Tests for the rules of «A oscuras» on the server: the nights recorded with the automatic players of the browser
 * (tests/fixtures/darksim/) give here what they gave there, so the server and the browser agree (tests/darksim.test.js
 * plays the same ones in Node).
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\darksim
 */
#[\PHPUnit\Framework\Attributes\CoversClass(darksim::class)]
final class darksim_test extends \advanced_testcase {
    /**
     * The recorded nights.
     *
     * @return array
     */
    public static function nights_provider(): array {
        $out = [];
        foreach (glob(__DIR__ . '/../fixtures/darksim/*.json') as $file) {
            $out[basename($file, '.json')] = [json_decode(file_get_contents($file), true)];
        }
        return $out;
    }

    /**
     * Each recorded night gives the same result.
     *
     * @dataProvider nights_provider
     * @param array $night
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('nights_provider')]
    public function test_a_recorded_night_gives_the_same(array $night): void {
        $this->assertSame(darksim::V, $night['v']);
        $s = darksim::replay($night['level'], $night['seed'], $night['log'], $night['opts']);
        $this->assertSame(json_encode($night['result']), json_encode(darksim::result($s)));
    }

    public function test_there_are_nights_of_every_level_and_way(): void {
        $nights = array_column(self::nights_provider(), 0);
        $this->assertGreaterThanOrEqual(27, count($nights));
        $this->assertEqualsCanonicalizing(
            array_keys(darksim::levels()),
            array_values(array_unique(array_column($nights, 'level')))
        );
        $this->assertContains(1, array_map(fn($p) => (int) $p['opts']['steps'], $nights));
        $this->assertContains(2, array_map(fn($p) => (int) $p['opts']['ease'], $nights));
        $this->assertContains(0, array_map(fn($p) => (int) $p['result']['won'], $nights));
    }

    public function test_the_forest_is_the_same_for_the_same_seed_and_another_for_another(): void {
        $this->assertSame(darksim::course('bosque', 77), darksim::course('bosque', 77));
        $this->assertNotSame(darksim::course('bosque', 77), darksim::course('bosque', 78));
        $this->assertSame(1103527590, darksim::rnd(1));
    }

    public function test_a_log_with_junk_plays_what_it_can(): void {
        $s = darksim::replay('bosque', 5, '0g700.300;x;-4h;5zz;12m;40o;60m900.200', ['ease' => 0]);
        $this->assertSame(1, $s['over']);
        $this->assertSame(1, $s['shouts']);
        $this->assertSame(1, $s['smells']);
    }
}
