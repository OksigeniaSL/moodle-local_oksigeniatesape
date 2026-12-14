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
 * Tests for the drop of the lab on the server: the runs recorded with app/labsim.js (tests/fixtures/labsim/) give here
 * what they gave there, and the drops of the pond case behave as the case needs.
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\labsim
 */
#[\PHPUnit\Framework\Attributes\CoversClass(labsim::class)]
final class labsim_test extends \basic_testcase {
    /**
     * The recorded runs.
     *
     * @return array
     */
    public static function runs_provider(): array {
        $out = [];
        $runs = json_decode(file_get_contents(__DIR__ . '/../fixtures/labsim/runs.json'), true);
        foreach ($runs as $r) {
            $out[$r['name'] . '-' . $r['pinches'] . '-' . $r['fleas'] . '-' . (int) $r['filter']] = [$r];
        }
        return $out;
    }

    /**
     * Each recorded run gives the same drop, hour by hour, and the same night.
     *
     * @dataProvider runs_provider
     * @param array $r
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('runs_provider')]
    public function test_a_recorded_run_gives_the_same(array $r): void {
        $trace = labsim::run($r['drop'], $r['pinches'], $r['fleas'], $r['filter'], $r['hours']);
        $this->assertSame($r['md5'], md5(json_encode($trace)));
        $this->assertSame($r['last'], $trace[$r['hours'] - 1]);
        $this->assertSame($r['night'], labsim::night(array_slice($trace, 0, 24)));
    }

    /**
     * The drops of the case, as the mission gives them.
     *
     * @return array
     */
    private function drops(): array {
        $m = json_decode(file_get_contents(__DIR__ . '/../../missions/estanque/mission.json'), true);
        return $m['case']['lab']['drops'];
    }

    public function test_the_pond_runs_out_of_oxygen_at_night_and_the_pool_does_not(): void {
        $d = $this->drops();
        $this->assertSame(0, labsim::night(labsim::run($d['pond'])));
        $this->assertGreaterThanOrEqual(labsim::NEED, labsim::night(labsim::run($d['pool'])));
    }

    public function test_the_challenge_is_won_only_by_taking_out_the_dead_algae_with_a_few_fleas_and_no_fertilizer(): void {
        $pond = $this->drops()['pond'];
        $won = [];
        for ($p = 0; $p <= 3; $p++) {
            for ($f = 0; $f <= 3; $f++) {
                foreach ([false, true] as $filter) {
                    if (labsim::night(labsim::run($pond, $p, $f, $filter)) >= labsim::NEED) {
                        $won[] = "$p-$f-" . (int) $filter;
                    }
                }
            }
        }
        $this->assertSame(['0-2-1', '0-3-1'], $won);
    }

    public function test_fertilizer_makes_algae_grow_and_fleas_eat_them(): void {
        $pool = $this->drops()['pool'];
        $plain = labsim::run($pool);
        $this->assertGreaterThan($plain[23][0], labsim::run($pool, 2)[23][0]);
        $this->assertLessThan($plain[23][0], labsim::run($pool, 0, 3)[23][0]);
    }
}
