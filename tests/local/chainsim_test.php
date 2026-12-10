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
 * Tests for the rules of «Eslabón» on the server: the days recorded with the automatic players of the browser
 * (tests/fixtures/chainsim/) give here what they gave there, so the server and the browser agree (tests/chainsim.test.js
 * plays the same ones in Node).
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\chainsim
 */
#[\PHPUnit\Framework\Attributes\CoversClass(chainsim::class)]
final class chainsim_test extends \advanced_testcase {
    /**
     * The recorded days.
     *
     * @return array
     */
    public static function days_provider(): array {
        $out = [];
        foreach (glob(__DIR__ . '/../fixtures/chainsim/*.json') as $file) {
            $out[basename($file, '.json')] = [json_decode(file_get_contents($file), true)];
        }
        return $out;
    }

    /**
     * Each recorded day gives the same result.
     *
     * @dataProvider days_provider
     * @param array $day
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('days_provider')]
    public function test_a_recorded_day_gives_the_same(array $day): void {
        $this->assertSame(chainsim::V, $day['v']);
        $s = chainsim::replay($day['level'], $day['seed'], $day['log'], $day['opts']);
        $this->assertSame(json_encode($day['result']), json_encode(chainsim::result($s)));
    }

    public function test_there_are_days_of_every_place_and_way(): void {
        $days = array_column(self::days_provider(), 0);
        $this->assertGreaterThanOrEqual(30, count($days));
        $this->assertEqualsCanonicalizing(
            array_keys(chainsim::levels()),
            array_values(array_unique(array_column($days, 'level')))
        );
        $this->assertContains(1, array_map(fn($p) => (int) $p['opts']['steps'], $days));
        $this->assertContains(2, array_map(fn($p) => (int) $p['opts']['ease'], $days));
        $this->assertContains(0, array_map(fn($p) => (int) $p['result']['won'], $days));
        $this->assertContains(1, array_map(fn($p) => (int) ($p['result']['noticed'] > 0), $days));
        $this->assertContains(1, array_map(fn($p) => (int) ($p['result']['wrongs'] > 0), $days));
        $this->assertContains(1, array_map(fn($p) => (int) ($p['result']['blooms'] > 0), $days));
    }

    public function test_an_arrow_goes_from_the_food_to_the_one_that_eats_it(): void {
        $c = chainsim::course('fondo', 1);
        $this->assertSame('f', chainsim::kind_of($c, 0, 2));
        $this->assertSame('', chainsim::kind_of($c, 2, 0));
        $this->assertSame('r', chainsim::kind_of($c, 5, 6));
        $this->assertSame('n', chainsim::kind_of($c, 6, 0));
        $this->assertSame('', chainsim::kind_of($c, 5, 0));
        $this->assertSame(1103527590, chainsim::rnd(1));
    }

    public function test_a_log_with_junk_plays_what_it_can(): void {
        $s = chainsim::replay('charca', 5, '0g;x;-4t;5zz;12t1;40t0.1;60v;61v99;70w3;80t9.9', ['ease' => 0]);
        $this->assertSame(1, $s['over']);
        $this->assertSame(0, $s['won']);
        $this->assertSame('pulga', implode(',', $s['lost']));
    }

    public function test_after_two_losses_no_being_leaves(): void {
        $s = chainsim::replay('carrizal', 9, '0g', ['ease' => 2]);
        $this->assertSame(1, $s['won']);
        $this->assertSame(0, $s['missing']);
    }

    public function test_in_sin_prisa_the_embrollo_waits_until_everyone_eats(): void {
        $hurry = chainsim::replay('carrizal', 9, '0g', ['ease' => 0]);
        $calm = chainsim::replay('carrizal', 9, '0g', ['ease' => 0, 'steps' => 1]);
        $this->assertLessThan($hurry['cuts'], $calm['cuts']);
        $off = chainsim::replay('carrizal', 9, '0g;100s1;300s0', ['ease' => 0]);
        $this->assertSame(0, $off['steps']);
    }

    public function test_the_first_day_waits_at_its_practice_cut_and_a_touch_holds_the_embrollo_back(): void {
        $s = chainsim::replay('charca', 9, '0g', ['first' => 1]);
        $this->assertSame(2, $s['practice']);
        $this->assertSame(0, $s['missing']);
        $day = json_decode(file_get_contents(__DIR__ . '/../fixtures/chainsim/fondo-azar-707.json'), true);
        $s = chainsim::replay('fondo', 707, $day['log'], ['ease' => 0]);
        $this->assertSame(1, $s['scares']);
    }

    public function test_without_a_tie_a_being_leaves_and_the_day_is_lost(): void {
        $s = chainsim::replay('charca', 9, '0g', ['ease' => 0]);
        $this->assertSame(0, $s['won']);
        $this->assertSame(1, $s['missing']);
        $this->assertSame('garza', implode(',', $s['lost']));
    }
}
