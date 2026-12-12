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
 * The rules of «Sin parar» (take the hummingbird from flower to flower and through the nights), line by line as
 * app/flysim.js, so that the server plays a play again from its log and decides whether it was won. Whole numbers only,
 * one step a twentieth of a second, no clock and no chance during the play: the course comes from a seed.
 *
 * The two must not drift apart: tests/fixtures/flysim/ has plays that both play again (a test here and one in Node,
 * tests/flysim.test.js). A rule or a number that changes changes V.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
final class flysim {
    /** @var int The version of the rules. */
    public const V = 6;

    /** @var int Steps a second. */
    public const TPS = 20;

    /** @var int Sub-pixels a pixel. */
    private const SUB = 16;

    /** @var int The top of the sky, in sub-pixels. */
    private const TOP = 70 * 16;

    /** @var int The grass, in sub-pixels. */
    private const GROUND = 610 * 16;

    /** @var int Where the bird starts, in sub-pixels. */
    private const STARTY = 420 * 16;

    /** @var int Where the beak is from the bird's centre, in pixels. */
    private const BEAK = 46;

    /** @var int A hexagon of sugar in the chest, in units. */
    public const HEX = 120;

    /** @var int[][] The three height bands of the flowers (pixels) and the hexagons each gives. */
    private const BANDS = [[530, 590, 1], [360, 470, 2], [170, 290, 3]];

    /** @var int In the last pixels of a day, letting go, the bird glides to the height of the branch. */
    private const PERCHPULL = 560;

    /** @var int Steps the wool holds the bird. */
    private const STUCK = 30;

    /** @var int Steps a thread holds the bird. */
    private const THREADSTUCK = 14;

    /** @var int Steps drinking takes. */
    private const DRINK = 14;

    /** @var int Steps the nose shows the flowers ahead. */
    private const SNIFF = 100;

    /** @var int Steps before the nose can be used again. */
    private const SNIFFWAIT = 160;

    /** @var int Pixels ahead the nose reaches. */
    private const SNIFFAHEAD = 1300;

    /** @var int Steps of the world a touch is worth in the slow way. */
    private const STEPLEN = 10;

    /** @var int Kinds of the things of the course. */
    private const FLOWER = 1;
    /** @var int */
    private const EMPTY = 2;
    /** @var int */
    private const WOOL = 3;
    /** @var int */
    private const THREAD = 4;
    /** @var int */
    private const GUST = 5;
    /** @var int */
    private const SHUT = 6;

    /** @var string[] The levels, in order. */
    public const NAMES = ['prado', 'bosque', 'viento'];

    /** @var int The longest log the server plays again, in characters. */
    public const LOGMAX = 24000;

    /**
     * The three levels: as LEVELS in flysim.js.
     *
     * @return array
     */
    public static function levels(): array {
        $hex = self::HEX;
        return [
            'prado' => [
                'days' => 3, 'speed' => 7, 'day' => 6300, 'dusk' => 1100, 'lift' => 24, 'sink' => 14, 'maxup' => 160,
                'maxdown' => 112, 'soft' => 1, 'strong' => 2, 'night' => 200, 'awake' => 5, 'torpor' => 1,
                'torporevery' => 2, 'warm' => $hex, 'chest' => 10, 'start' => 7, 'gap' => [400, 540], 'bands' => [4, 4, 2],
                'empty' => [10, 15, 20], 'wool' => [[0, 1, 1], [1, 1, 2], [1, 2, 3]],
                'threads' => [[0, 0, 0], [0, 0, 0], [0, 0, 0]], 'gusts' => [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
                'rescue' => 1, 'ground' => 16, 'nectar' => [2, 3, 4], 'mouth' => 48, 'gust' => 10, 'hover' => [170, 80],
                'mercy' => 1, 'gap1' => [340, 440], 'takeoff' => 60, 'brake' => 4, 'autotorpor' => 40,
            ],
            'bosque' => [
                'days' => 3, 'speed' => 7, 'day' => 6300, 'dusk' => 1100, 'lift' => 24, 'sink' => 14, 'maxup' => 160,
                'maxdown' => 112, 'soft' => 1, 'strong' => 2, 'night' => 240, 'awake' => 3, 'torpor' => 1,
                'torporevery' => 2, 'warm' => $hex, 'chest' => 10, 'start' => 7, 'gap' => [500, 660], 'bands' => [2, 4, 4],
                'empty' => [70, 80, 90], 'wool' => [[3, 3, 4], [3, 4, 4], [4, 4, 5]],
                'threads' => [[2, 2, 3], [2, 3, 3], [3, 3, 4]], 'gusts' => [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
                'rescue' => 0, 'ground' => 24, 'nectar' => [1, 2, 4], 'mouth' => 30, 'gust' => 10, 'hover' => [0, 0],
                'mercy' => 0, 'gap1' => null, 'takeoff' => 120, 'brake' => 1,
            ],
            'viento' => [
                'days' => 3, 'speed' => 7, 'day' => 6300, 'dusk' => 1100, 'lift' => 24, 'sink' => 14, 'maxup' => 160,
                'maxdown' => 112, 'soft' => 1, 'strong' => 2, 'night' => 280, 'awake' => 3, 'torpor' => 1,
                'torporevery' => 2, 'warm' => $hex, 'chest' => 10, 'start' => 7, 'gap' => [480, 640], 'bands' => [2, 4, 4],
                'empty' => [85, 90, 95], 'wool' => [[4, 4, 4], [4, 5, 5], [5, 5, 5]],
                'threads' => [[4, 4, 4], [4, 5, 5], [5, 5, 5]], 'gusts' => [[2, 2, 2], [2, 3, 2], [3, 3, 2]],
                'rescue' => 0, 'ground' => 24, 'nectar' => [2, 3, 4], 'mouth' => 25, 'gust' => 19, 'hover' => [0, 0],
                'mercy' => 0, 'gap1' => null, 'takeoff' => 120, 'brake' => 1,
            ],
        ];
    }

    /**
     * The generator of the course: the same 31 bits as rnd() in flysim.js (Math.imul and the mask).
     *
     * @param int $x
     * @return int
     */
    public static function rnd(int $x): int {
        return ($x * 1103515245 + 12345) & 0x7fffffff;
    }

    /**
     * The course: for each day and each of its three lanes (gentle, normal, lively), the things along it in order of x,
     * and the height of the perch at the end of each day.
     *
     * @param string $level
     * @param int $seed
     * @return array level, seed, days (lanes, perch).
     */
    public static function course(string $level, int $seed): array {
        $cfg = self::levels()[$level];
        $x = $seed & 0x7fffffff;
        $days = [];
        for ($d = 0; $d < $cfg['days']; $d++) {
            $lanes = [];
            for ($l = 0; $l < 3; $l++) {
                $items = [];
                $pos = 520;
                $lasty = 420;
                while ($pos < $cfg['day'] - $cfg['dusk']) {
                    $x = self::rnd($x);
                    $roll = $x % 10;
                    $band = $roll < $cfg['bands'][0] ? 0 : ($roll < $cfg['bands'][0] + $cfg['bands'][1] ? 1 : 2);
                    $x = self::rnd($x);
                    $y = self::BANDS[$band][0] + $x % (self::BANDS[$band][1] - self::BANDS[$band][0] + 1);
                    $steps = intdiv($pos - ($items ? $items[count($items) - 1]['x'] : 0), $cfg['speed']);
                    $reach = intdiv($steps * $cfg['maxup'] * 6, self::SUB * 10);
                    if ($y < $lasty - $reach) {
                        $y = $lasty - $reach;
                    }
                    if ($y > $lasty + $reach) {
                        $y = $lasty + $reach;
                    }
                    $items[] = ['x' => $pos, 'x2' => 0, 'y' => $y, 'kind' => self::FLOWER, 'nectar' => $cfg['nectar'][$band],
                        'band' => $band, 'used' => 0];
                    $lasty = $y;
                    $x = self::rnd($x);
                    $gap = $d === 0 && $cfg['gap1'] ? $cfg['gap1'] : $cfg['gap'];
                    $pos += $gap[0] + $x % ($gap[1] - $gap[0] + 1);
                }
                $reals = count($items);
                $decoys = [];
                $ne = intdiv($reals * $cfg['empty'][$l] + 50, 100);
                $nw = $cfg['wool'][$d][$l];
                for ($q = 0; $q < $ne + $nw; $q++) {
                    $x = self::rnd($x);
                    $at = 1 + $x % ($reals - 2);
                    $a0 = $items[$at];
                    $b0 = $items[$at + 1];
                    $x = self::rnd($x);
                    $db = ($a0['band'] + 1 + $x % 2) % 3;
                    $x = self::rnd($x);
                    $dy = self::BANDS[$db][0] + $x % (self::BANDS[$db][1] - self::BANDS[$db][0] + 1);
                    $dx = intdiv($a0['x'] + $b0['x'], 2);
                    $taken = false;
                    foreach ($decoys as $u) {
                        if ($u['x'] === $dx) {
                            $taken = true;
                        }
                    }
                    if ($taken) {
                        continue;
                    }
                    $decoys[] = ['x' => $dx, 'x2' => 0, 'y' => $dy, 'kind' => $q < $ne ? self::EMPTY : self::WOOL,
                        'nectar' => 0, 'band' => $db, 'used' => 0];
                }
                $extra = [];
                $n = $cfg['threads'][$d][$l];
                for ($t = 0; $t < $n; $t++) {
                    $x = self::rnd($x);
                    $j = 1 + $x % (count($items) - 2);
                    $a = $items[$j];
                    $b = $items[$j + 1];
                    $x = self::rnd($x);
                    $ty = intdiv($a['y'] + $b['y'], 2) + ($x % 121) - 60;
                    $extra[] = ['x' => intdiv($a['x'] + $b['x'], 2) - 90, 'x2' => intdiv($a['x'] + $b['x'], 2) + 90,
                        'y' => $ty, 'kind' => self::THREAD, 'nectar' => 0, 'band' => 0, 'used' => 0];
                }
                $n = $cfg['gusts'][$d][$l];
                for ($g = 0; $g < $n; $g++) {
                    $x = self::rnd($x);
                    $gx = 900 + $x % ($cfg['day'] - $cfg['dusk'] - 1800);
                    $extra[] = ['x' => $gx, 'x2' => $gx + 420, 'y' => 0, 'kind' => self::GUST, 'nectar' => 0, 'band' => 0,
                        'used' => 0];
                }
                for ($p = $cfg['day'] - $cfg['dusk'] + 200; $p < $cfg['day'] - 150; $p += 380) {
                    $x = self::rnd($x);
                    $extra[] = ['x' => $p, 'x2' => 0, 'y' => 360 + $x % 220, 'kind' => self::SHUT, 'nectar' => 0, 'band' => 0,
                        'used' => 1];
                }
                $items = array_merge($items, $decoys, $extra);
                usort($items, fn($u, $v) => ($u['x'] - $v['x']) ?: (($u['kind'] - $v['kind']) ?: ($u['y'] - $v['y'])));
                $lanes[] = $items;
            }
            $x = self::rnd($x);
            $days[] = ['lanes' => $lanes, 'perch' => 280 + $x % 200];
        }
        return ['level' => $level, 'seed' => $seed, 'days' => $days];
    }

    /**
     * A copy of the things of a lane, for a play.
     *
     * @param array $list
     * @return array
     */
    private static function copyitems(array $list): array {
        $out = [];
        foreach ($list as $it) {
            $out[] = ['x' => $it['x'], 'x2' => $it['x2'] ?: 0, 'y' => $it['y'], 'kind' => $it['kind'],
                'nectar' => $it['nectar'] ?: 0, 'band' => $it['band'] ?: 0, 'used' => (int) $it['used'], 'seen' => 0];
        }
        return $out;
    }

    /**
     * A new play.
     *
     * @param string $level
     * @param array $c The course.
     * @param array $opts first (the first play of the child), ease (lost plays in a row, as the server counts them),
     *     steps (the slow way).
     * @return array The state.
     */
    public static function start(string $level, array $c, array $opts = []): array {
        $cfg = self::levels()[$level];
        $ease = (int) ($opts['ease'] ?? 0);
        $s = [
            'v' => self::V, 'level' => $level, 't' => 0, 'day' => 0, 'phase' => 'day', 'pos' => 0, 'y' => self::STARTY,
            'vy' => 0, 'hold' => 0,
            'chest' => ($cfg['start'] + ($ease >= 2 ? 2 : ($ease === 1 && $cfg['mercy'] ? 1 : 0))) * self::HEX,
            'lane' => 1, 'items' => [], 'perch' => $c['days'][0]['perch'], 'drinking' => 0, 'drinkleft' => 0,
            'drinkfrom' => -1, 'stuck' => 0, 'slow' => 0, 'rest' => 0, 'nightt' => 0, 'torpor' => 0, 'torporat' => -1,
            'warm' => 0, 'sniff' => 0, 'sniffwait' => 0, 'rescued' => 0, 'over' => 0, 'won' => 0, 'why' => '',
            'first' => empty($opts['first']) ? 0 : 1, 'ease' => $ease, 'steps' => empty($opts['steps']) ? 0 : 1, 'acts' => 0,
            'drunk' => 0, 'spent' => 0, 'gift' => 0, 'grounds' => 0, 'tangles' => 0, 'woolhits' => 0, 'emptyhits' => 0,
            'sniffs' => 0, 'sniffsaved' => 0, 'nightspent' => [], 'torporafter' => [], 'dusksugar' => [], 'ev' => [],
        ];
        $s['items'] = self::copyitems($c['days'][0]['lanes'][$s['lane']]);
        $s['started'] = $s['chest'];
        if ($s['ease'] >= 2 || ($s['ease'] === 1 && $cfg['mercy'])) {
            $s['lane'] = 0;
            $s['items'] = self::copyitems($c['days'][0]['lanes'][0]);
        }
        return $s;
    }

    /**
     * The lane of a new day, from how the play goes.
     *
     * @param array $s
     * @param array $cfg
     * @return int
     */
    private static function lanefor(array $s, array $cfg): int {
        if ($s['ease'] >= 2 || ($s['ease'] === 1 && $cfg['mercy'])) {
            return 0;
        }
        $hex = intdiv($s['chest'], self::HEX);
        if ($s['grounds'] >= 2 || $hex <= 2) {
            return 0;
        }
        if ($hex >= 6 && $s['grounds'] === 0 && $s['tangles'] === 0) {
            return 2;
        }
        return 1;
    }

    /**
     * Spends from the chest; at nothing, the play is lost (or the creature brings a flower, where it may).
     *
     * @param array $s
     * @param array $cfg
     * @param int $units
     */
    private static function spend(array &$s, array $cfg, int $units): void {
        $s['chest'] -= $units;
        $s['spent'] += $units;
        if ($cfg['mercy'] && $s['ease'] >= 2 && $s['chest'] < self::HEX) {
            $s['gift'] += self::HEX - $s['chest'];
            $s['chest'] = self::HEX;
            return;
        }
        if ($s['chest'] <= 0) {
            $s['chest'] = 0;
            if ($s['phase'] === 'day' && $cfg['rescue'] && (!$s['rescued'] || $s['ease'] >= 2)) {
                $s['rescued'] = 1;
                $s['gift'] += 3 * self::HEX - $s['chest'];
                $s['chest'] = 3 * self::HEX;
                $s['ev'][] = ['rescue'];
                return;
            }
            $s['over'] = 1;
            $s['won'] = 0;
            $s['why'] = $s['phase'] === 'night' ? 'night' : 'tired';
            $s['ev'][] = ['lost', $s['why']];
        }
    }

    /**
     * The things of the day ahead of the bird, from $from pixels to $to.
     *
     * @param array $s
     * @param int $from
     * @param int $to
     * @return int[]
     */
    private static function ahead(array $s, int $from, int $to): array {
        $out = [];
        foreach ($s['items'] as $i => $it) {
            if ($it['x'] >= $s['pos'] + $from && $it['x'] <= $s['pos'] + $to) {
                $out[] = $i;
            }
        }
        return $out;
    }

    /**
     * What is touched in one step: d (press), u (release), o (sniff), l (torpor).
     *
     * @param array $s
     * @param array $cfg
     * @param array $a
     */
    private static function act(array &$s, array $cfg, array $a): void {
        $code = $a[0];
        $s['acts']++;
        if ($code === 'd' || $code === 'u') {
            $hold = $code === 'd' ? 1 : 0;
            if ($hold !== $s['hold']) {
                $s['vy'] = intdiv($s['vy'], $cfg['brake']);
            }
            $s['hold'] = $hold;
        } else if ($code === 'o') {
            if ($s['phase'] === 'day' && $s['sniffwait'] === 0) {
                $s['sniff'] = self::SNIFF;
                $s['sniffwait'] = self::SNIFFWAIT;
                $s['sniffs']++;
                foreach (self::ahead($s, 0, self::SNIFFAHEAD) as $i) {
                    $kind = $s['items'][$i]['kind'];
                    if ($kind === self::FLOWER || $kind === self::EMPTY || $kind === self::WOOL) {
                        $s['items'][$i]['seen'] = 1;
                    }
                }
                $s['ev'][] = ['sniff'];
            }
        } else if ($code === 'l') {
            if ($s['phase'] === 'night' && !$s['torpor']) {
                $s['torpor'] = 1;
                $s['torporat'] = $s['nightt'];
                $s['ev'][] = ['torpor'];
            }
        }
    }

    /**
     * The flower the bird would hover to: the nearest ahead within hover[0] px, at hover[1] px of its height or less.
     *
     * @param array $s
     * @param array $cfg
     * @return array|null
     */
    private static function hoverat(array $s, array $cfg): ?array {
        $bx = $s['pos'] + self::BEAK;
        $y = intdiv($s['y'], self::SUB);
        $best = null;
        foreach ($s['items'] as $it) {
            if ($it['used'] || ($it['kind'] !== self::FLOWER && $it['kind'] !== self::EMPTY && $it['kind'] !== self::WOOL)) {
                continue;
            }
            if ($it['x'] < $bx - 20 || $it['x'] > $bx + $cfg['hover'][0]) {
                continue;
            }
            if (abs($it['y'] - $y) <= $cfg['hover'][1] && (!$best || $it['x'] < $best['x'])) {
                $best = $it;
            }
        }
        return $best;
    }

    /**
     * Whether the beak is at a flower's mouth.
     *
     * @param array $s
     * @param array $it
     * @param array $cfg
     * @return bool
     */
    private static function atmouth(array $s, array $it, array $cfg): bool {
        $bx = $s['pos'] + self::BEAK;
        return $it['x'] - 26 <= $bx && $bx <= $it['x'] + 26 && abs(intdiv($s['y'], self::SUB) - $it['y']) <= $cfg['mouth'];
    }

    /**
     * In the slow way, whether the world is waiting for a touch.
     *
     * @param array $s
     * @return bool
     */
    public static function waiting(array $s): bool {
        if (!$s['steps'] || $s['slow'] > 0 || $s['over']) {
            return false;
        }
        if ($s['phase'] === 'day') {
            return !$s['drinking'] && !$s['stuck'] && !$s['rest'];
        }
        return $s['phase'] === 'night' && !$s['torpor'];
    }

    /**
     * One step, with what was touched in it.
     *
     * @param array $s
     * @param array $actions
     * @param array $c The course.
     */
    public static function step(array &$s, array $actions, array $c): void {
        $cfg = self::levels()[$s['level']];
        $s['ev'] = [];
        if ($s['over']) {
            return;
        }
        foreach ($actions as $action) {
            $code = $action[0];
            if ($s['steps'] && ($code === 'h' || $code === 'e')) {
                if ($s['slow'] <= 0 && ($s['phase'] === 'day' || $s['phase'] === 'night')) {
                    $s['slow'] = self::STEPLEN;
                    $s['hold'] = $code === 'h' && $s['phase'] === 'day' ? 1 : 0;
                }
                continue;
            }
            self::act($s, $cfg, $action);
        }
        if (self::waiting($s)) {
            if ($s['sniff'] > 0) {
                $s['sniff']--;
            }
            if ($s['sniffwait'] > 0) {
                $s['sniffwait']--;
            }
            return;
        }
        if ($s['steps'] && $s['slow'] > 0) {
            $s['slow']--;
        }
        $s['t']++;
        if ($s['sniff'] > 0) {
            $s['sniff']--;
        }
        if ($s['sniffwait'] > 0) {
            $s['sniffwait']--;
        }
        if ($s['phase'] === 'night') {
            self::nightstep($s, $cfg, $c);
            return;
        }
        if ($s['phase'] === 'dawn') {
            $s['warm']--;
            if ($s['warm'] <= 0) {
                $s['phase'] = 'day';
                $s['ev'][] = ['day', $s['day']];
            }
            return;
        }
        if ($s['rest'] > 0) {
            $s['rest']--;
            self::spend($s, $cfg, $cfg['soft']);
            if ($s['rest'] === 0 && !$s['over']) {
                self::spend($s, $cfg, $cfg['takeoff']);
                $s['vy'] = -$cfg['maxup'];
                $s['y'] = self::GROUND - 8 * self::SUB;
                $s['ev'][] = ['takeoff'];
            }
            return;
        }
        if ($s['stuck'] > 0) {
            $s['stuck']--;
            self::spend($s, $cfg, $cfg['strong']);
            if ($s['stuck'] === 0) {
                $s['ev'][] = ['free'];
            }
            return;
        }
        if ($s['drinking'] > 0) {
            $s['drinking']--;
            self::spend($s, $cfg, $cfg['soft']);
            $room = $cfg['chest'] * self::HEX - $s['chest'];
            $give = $s['drinking'] === 0 ? $s['drinkleft'] :
                min($s['drinkleft'], intdiv($s['drinkleft'] + $s['drinking'], $s['drinking'] + 1));
            if ($give > $room) {
                $give = $room;
            }
            $s['chest'] += $give;
            $s['drunk'] += $give;
            $s['drinkleft'] -= $give;
            if ($s['drinking'] === 0) {
                $s['drinkleft'] = 0;
                $s['ev'][] = ['drunk', $s['drinkfrom']];
            }
            return;
        }
        if ($s['hold']) {
            $s['vy'] = max($s['vy'] - $cfg['lift'], -$cfg['maxup']);
            self::spend($s, $cfg, $cfg['strong']);
        } else {
            $s['vy'] = min($s['vy'] + $cfg['sink'], $cfg['maxdown']);
            $near = self::hoverat($s, $cfg);
            if (!$near && $s['pos'] > $cfg['day'] - self::PERCHPULL) {
                $near = ['y' => $s['perch']];
            }
            if ($near) {
                $want = intdiv($near['y'] * self::SUB - $s['y'], 5);
                $s['vy'] = max(-48, min(48, $want));
            }
            self::spend($s, $cfg, $cfg['soft']);
        }
        if ($s['over']) {
            return;
        }
        foreach ($s['items'] as $gi) {
            if ($gi['kind'] === self::GUST && $gi['x'] <= $s['pos'] + self::BEAK && $s['pos'] + self::BEAK <= $gi['x2']) {
                $s['vy'] = min($s['vy'] + $cfg['gust'], $cfg['maxdown'] + 40);
            }
        }
        $s['y'] += $s['vy'];
        if ($s['y'] < self::TOP) {
            $s['y'] = self::TOP;
            $s['vy'] = 0;
        }
        $s['pos'] += $cfg['speed'];
        if ($s['y'] >= self::GROUND) {
            $s['y'] = self::GROUND;
            $s['vy'] = 0;
            $s['rest'] = $cfg['ground'];
            $s['grounds']++;
            $s['ev'][] = ['ground'];
            return;
        }
        foreach ($s['items'] as $k => $it) {
            if ($it['used']) {
                continue;
            }
            if (
                ($it['kind'] === self::FLOWER || $it['kind'] === self::EMPTY || $it['kind'] === self::WOOL) &&
                self::atmouth($s, $it, $cfg)
            ) {
                $s['items'][$k]['used'] = 1;
                $s['vy'] = 0;
                if ($it['kind'] === self::WOOL) {
                    $s['stuck'] = self::STUCK;
                    $s['tangles']++;
                    $s['woolhits']++;
                    $s['ev'][] = ['wool', $k];
                    self::spend($s, $cfg, intdiv(self::HEX, 2));
                } else if ($it['kind'] === self::EMPTY) {
                    $s['drinking'] = 10;
                    $s['drinkleft'] = 0;
                    $s['drinkfrom'] = $k;
                    $s['emptyhits']++;
                    $s['ev'][] = ['empty', $k];
                } else {
                    $s['drinking'] = self::DRINK;
                    $s['drinkleft'] = $it['nectar'] * self::HEX;
                    $s['drinkfrom'] = $k;
                    if ($it['seen']) {
                        $s['sniffsaved']++;
                    }
                    $s['ev'][] = ['drink', $k, $it['nectar']];
                }
                break;
            }
            if (
                $it['kind'] === self::THREAD && $it['x'] <= $s['pos'] + self::BEAK && $s['pos'] + self::BEAK <= $it['x2'] &&
                abs(intdiv($s['y'], self::SUB) - $it['y']) <= 14
            ) {
                $s['items'][$k]['used'] = 1;
                $s['vy'] = 0;
                $s['stuck'] = self::THREADSTUCK;
                $s['tangles']++;
                $s['ev'][] = ['thread', $k];
                break;
            }
        }
        if ($s['pos'] >= $cfg['day']) {
            $py = $s['perch'];
            $off = abs(intdiv($s['y'], self::SUB) - $py);
            if ($off > 130) {
                self::spend($s, $cfg, self::HEX);
                $s['ev'][] = ['badlanding'];
                if ($s['over']) {
                    return;
                }
            }
            $s['dusksugar'][] = $s['chest'];
            $s['y'] = $py * self::SUB;
            $s['vy'] = 0;
            $s['ev'][] = ['perch', $s['day']];
            if ($s['day'] === $cfg['days'] - 1) {
                $s['over'] = 1;
                $s['won'] = 1;
                $s['why'] = 'arrived';
                $s['ev'][] = ['won'];
                return;
            }
            $s['phase'] = 'night';
            $s['nightt'] = 0;
            $s['torpor'] = 0;
            $s['torporat'] = -1;
            $s['hold'] = 0;
            $s['ev'][] = ['night', $s['day']];
        }
    }

    /**
     * One step of the night, on the branch.
     *
     * @param array $s
     * @param array $cfg
     * @param array $c
     */
    private static function nightstep(array &$s, array $cfg, array $c): void {
        $s['nightt']++;
        // On the Prado the bird falls into torpor by itself if nobody puts it to sleep soon after it perches, in the
        // first play of a life and after a lost one (a child who has not found the button yet does not lose the night
        // in three seconds); in any other play the child puts it to sleep, or the night empties it.
        if (
            !$s['torpor'] && !empty($cfg['autotorpor']) && ($s['first'] || $s['ease'] > 0)
                && $s['nightt'] >= $cfg['autotorpor']
        ) {
            $s['torpor'] = 1;
            $s['torporat'] = $s['nightt'];
            $s['ev'][] = ['torpor', 'auto'];
        }
        $before = $s['chest'];
        if ($s['torpor']) {
            if ($s['nightt'] % $cfg['torporevery'] === 0) {
                self::spend($s, $cfg, $cfg['torpor']);
            }
        } else {
            self::spend($s, $cfg, $cfg['awake']);
        }
        if ($s['over']) {
            $s['nightspent'][] = $before - $s['chest'];
            return;
        }
        if ($s['nightt'] >= $cfg['night']) {
            $s['nightspent'][] = -1;
            $s['torporafter'][] = $s['torporat'];
            $s['day']++;
            $s['lane'] = self::lanefor($s, $cfg);
            $s['items'] = self::copyitems($c['days'][$s['day']]['lanes'][$s['lane']]);
            $s['perch'] = $c['days'][$s['day']]['perch'];
            $s['pos'] = 0;
            $s['y'] = ($s['perch'] - 40) * self::SUB;
            $s['vy'] = 0;
            self::spend($s, $cfg, $s['torpor'] ? $cfg['warm'] : 0);
            // The first time, a new day starts with the strength of the first.
            if ($s['first'] && !$s['over'] && $s['chest'] < $cfg['start'] * self::HEX) {
                $s['chest'] = $cfg['start'] * self::HEX;
            }
            $s['phase'] = 'dawn';
            $s['warm'] = 20;
            $s['torpor'] = 0;
            $s['ev'][] = ['dawn', $s['day'], $s['lane']];
        }
    }

    /**
     * The touches of a log: [step, letter] for each «12d», «30u»…; anything else is dropped.
     *
     * @param string $text
     * @return array
     */
    public static function unpack(string $text): array {
        if ($text === '') {
            return [];
        }
        $out = [];
        foreach (explode(';', $text) as $p) {
            if (preg_match('/^(\d+)([duolhe])$/', $p, $m)) {
                $out[] = [(int) $m[1], $m[2]];
            }
        }
        return $out;
    }

    /**
     * Plays a log again, as the browser played it: at most 12 touches a second are taken.
     *
     * @param string $level
     * @param int $seed
     * @param string $log
     * @param array $opts first, ease, steps.
     * @return array The last state.
     */
    public static function replay(string $level, int $seed, string $log, array $opts = []): array {
        $c = self::course($level, $seed);
        $s = self::start($level, $c, $opts);
        $entries = self::unpack($log);
        $k = 0;
        $guard = 0;
        $lastsec = -1;
        $insec = 0;
        $count = count($entries);
        while (!$s['over'] && $guard < 40000) {
            $guard++;
            $now = [];
            while ($k < $count && $entries[$k][0] <= $s['t']) {
                $sec = intdiv($entries[$k][0], self::TPS);
                if ($sec !== $lastsec) {
                    $lastsec = $sec;
                    $insec = 0;
                }
                $insec++;
                if ($insec <= 12) {
                    $now[] = [$entries[$k][1]];
                }
                $k++;
            }
            if ($k >= $count && !$now && self::waiting($s)) {
                break;
            }
            self::step($s, $now, $c);
        }
        return $s;
    }

    /**
     * What is kept of a play: the result, the day reached, the sums of the end card and the signals for the teacher.
     *
     * @param array $s
     * @return array
     */
    public static function result(array $s): array {
        $hex = self::HEX;
        $st = intdiv($s['started'] + intdiv($hex, 2), $hex);
        $dr = intdiv($s['drunk'] + intdiv($hex, 2), $hex);
        $gi = intdiv($s['gift'] + intdiv($hex, 2), $hex);
        $ch = intdiv($s['chest'], $hex);
        return [
            'v' => self::V, 'won' => (int) $s['won'], 'why' => (string) $s['why'], 'day' => (int) $s['day'], 'chest' => $ch,
            'drunk' => $dr, 'started' => $st, 'gift' => $gi, 'spent' => $st + $dr + $gi - $ch, 'grounds' => (int) $s['grounds'],
            'tangles' => (int) $s['tangles'], 'wool' => (int) $s['woolhits'], 'empty' => (int) $s['emptyhits'],
            'nose' => (int) $s['sniffsaved'], 'sniffs' => (int) $s['sniffs'],
            'dusk' => array_map(fn($u) => intdiv($u, $hex), $s['dusksugar']), 'torpor' => array_values($s['torporafter']),
        ];
    }
}
