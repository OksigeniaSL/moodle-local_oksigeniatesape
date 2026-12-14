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
 * The drop of water under the microscope of the lab, hour by hour: algae that make oxygen with light and spend it in
 * the dark, water fleas that eat them, dead algae that rot and spend oxygen too, and the fertilizer that feeds the
 * algae. Whole numbers only, the same as app/labsim.js, so that the server tells the same night the tablet drew.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
final class labsim {
    /** @var int Hours of light from the start of a run (it starts at six in the morning). */
    public const LIGHT = 14;
    /** @var int Fertilizer of a pinch. */
    public const PINCH = 25;
    /** @var int Water fleas of each one added. */
    public const FLEAS = 15;
    /** @var int The oxygen tadpoles need, all night long (of 100). */
    public const NEED = 15;

    /**
     * One hour of a drop.
     *
     * @param array $s algae, fleas, dead, fertilizer, oxygen.
     * @param int $hour From the start of the run.
     * @return array The drop an hour later.
     */
    public static function step(array $s, int $hour): array {
        [$algae, $fleas, $dead, $fert, $oxygen] = $s;
        if ($hour % 24 < self::LIGHT) {
            $oxygen = min(100, $oxygen + intdiv($algae, 20));
            $grow = intdiv($algae * min($fert, 80), 500);
            $algae += $grow;
            $fert -= min($fert, intdiv($grow, 8));
        }
        $eaten = min(intdiv($algae, 8), $fleas);
        $algae -= $eaten;
        if ($fleas > 0 && $eaten >= $fleas && $fleas < 200) {
            $fleas += max(1, intdiv($fleas, 25));
        }
        $die = intdiv($algae, 40);
        $algae -= $die;
        $dead += $die;
        $rot = intdiv($dead, 20);
        $dead -= $rot;
        $fert += intdiv($rot, 4);
        $oxygen -= intdiv($algae, 60) + intdiv($fleas, 20) + $rot;
        // The air gives oxygen to the water, or takes what is above its share.
        $oxygen += (int) floor((60 - $oxygen) / 8);
        return [min($algae, 3000), $fleas, min($dead, 3000), min($fert, 200), max(0, min(100, $oxygen))];
    }

    /**
     * A run of a drop with what was changed in it.
     *
     * @param array $drop algae, fleas, dead, fertilizer, oxygen at the start (as the mission gives them).
     * @param int $pinches Of fertilizer added.
     * @param int $fleas Groups of water fleas added.
     * @param bool $filter Whether the dead algae were taken out.
     * @param int $hours
     * @return array The drop after each hour.
     */
    public static function run(array $drop, int $pinches = 0, int $fleas = 0, bool $filter = false, int $hours = 24): array {
        $s = [(int) $drop['algae'], (int) $drop['daphnia'] + self::FLEAS * $fleas, (int) $drop['dead'],
            (int) $drop['nutrient'] + self::PINCH * $pinches, (int) $drop['oxygen']];
        if ($filter) {
            $s[2] = intdiv($s[2], 5);
        }
        $trace = [];
        for ($h = 0; $h < $hours; $h++) {
            $s = self::step($s, $h);
            $trace[] = $s;
        }
        return $trace;
    }

    /**
     * The least oxygen of the first night of a run.
     *
     * @param array $trace As run gives it.
     * @return int
     */
    public static function night(array $trace): int {
        $least = 100;
        foreach ($trace as $h => $s) {
            if ($h % 24 >= self::LIGHT) {
                $least = min($least, $s[4]);
            }
        }
        return $least;
    }
}
