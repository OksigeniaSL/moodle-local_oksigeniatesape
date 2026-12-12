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
 * The rules of «Eslabón» (the lake's beings joined by arrows that mean «is food of»; the Embrollo cuts them and the
 * child ties them again before a being leaves the lake), line by line as app/chainsim.js, so that the server plays a
 * day again from its log and decides whether it was won. Whole numbers only, one step a twentieth of a second, no clock
 * and no chance during the day: the Embrollo's choices come from a seed.
 *
 * The events of each step are kept as in the browser, though only the page draws them. The two must not drift apart:
 * tests/fixtures/chainsim/ has days that both play again (a test here and one in Node, tests/chainsim.test.js). A rule
 * or a number that changes changes V.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
final class chainsim {
    /** @var int The version of the rules. */
    public const V = 5;

    /** @var string[] The levels of the game: the pond, the reed bed and the bottom. */
    public const NAMES = ['charca', 'carrizal', 'fondo'];

    /** @var int The longest log a day may send. */
    public const LOGMAX = 32000;

    /** @var int Steps a second. */
    public const TPS = 20;

    /** @var int A full ring. */
    private const CAP = 1000;

    /** @var int What a producer takes from the sun each step. */
    private const SUN = 9;

    /** @var int What it takes without the mud's nutrients. */
    private const SUNLOW = 0;

    /** @var int What an eater takes through each arrow each step. */
    private const FEED = 10;

    /** @var int What the food loses to each eater each step. */
    private const EATEN = 2;

    /** @var int What the mud takes from each arrow of remains each step. */
    private const REMAINS = 6;

    /** @var int[] What living spends each step, by tier. */
    private const BURN = [0, 3, 4, 5];

    /** @var int Steps of warning before the Embrollo cuts or turns an arrow. */
    private const WARN = 30;

    /** @var int Steps the algae stay full and uneaten before they fill the water. */
    private const BLOOMT = 100;

    /** @var int Steps they are eaten again before it clears. */
    private const CLEART = 60;

    /** @var int Below this a being is hungry. */
    private const HUNGRY = 350;

    /** @var int Over this it is no longer hungry. */
    private const AGAIN = 500;

    /** @var int In «Sin prisa», the Embrollo's least breather after he has waited for everyone to be fed again. */
    private const BREATHER = 40;

    /** @var int A touch on the Embrollo while he warns holds his cut back this many steps, once a cut. */
    private const HOLD = 10;

    /** @var int Strength of a producer at the start. */
    private const START_P = 800;

    /** @var int Strength of the rest at the start. */
    private const START_C = 700;

    /**
     * The three places: each being [code, kind, tier, x, y, foods, role], the arrows at the start, the beings that may
     * be missing at the end and still win, the steps between the Embrollo's moves at the start and at the end of the
     * day, from which step he also turns arrows round, and from which step every other cut takes two arrows.
     *
     * @return array
     */
    public static function levels(): array {
        return [
            'charca' => [
                'day' => 1000, 'miss' => 0, 'g0' => 170, 'g1' => 100, 'flips' => 300, 'doble' => 450, 'calm' => 7,
                'beings' => [
                    ['algas', 'p', 0, 430, 600, [], 'agua'],
                    ['pulga', 'c', 1, 690, 480, ['algas'], ''],
                    ['alevin', 'c', 2, 960, 370, ['pulga'], ''],
                    ['garza', 'c', 3, 1210, 250, ['alevin'], ''],
                ],
                'links' => [['algas', 'pulga'], ['pulga', 'alevin'], ['alevin', 'garza']],
            ],
            'carrizal' => [
                'day' => 1500, 'miss' => 1, 'g0' => 150, 'g1' => 75, 'flips' => 400, 'doble' => 900, 'fray' => 200,
                'beings' => [
                    ['algas', 'p', 0, 300, 610, [], 'agua'],
                    ['ovas', 'p', 0, 1110, 610, [], 'fondo'],
                    ['pulga', 'c', 1, 230, 400, ['algas'], ''],
                    ['caracol', 'c', 1, 1300, 480, ['ovas', 'algas'], ''],
                    ['renacuajo', 'c', 1, 700, 560, ['algas', 'ovas'], ''],
                    ['alevin', 'c', 2, 470, 290, ['pulga', 'larva'], ''],
                    ['larva', 'c', 2, 900, 360, ['pulga', 'renacuajo'], ''],
                    ['garza', 'c', 3, 1110, 220, ['alevin', 'renacuajo'], ''],
                ],
                'links' => [['algas', 'pulga'], ['ovas', 'caracol'], ['algas', 'renacuajo'], ['pulga', 'alevin'],
                    ['renacuajo', 'larva'], ['alevin', 'garza']],
            ],
            'fondo' => [
                'day' => 1500, 'miss' => 1, 'g0' => 150, 'g1' => 75, 'flips' => 600, 'doble' => 900,
                'beings' => [
                    ['algas', 'p', 0, 330, 600, [], 'agua'],
                    ['ovas', 'p', 0, 1110, 600, [], 'fondo'],
                    ['pulga', 'c', 1, 250, 380, ['algas'], ''],
                    ['caracol', 'c', 1, 1280, 400, ['ovas', 'algas'], ''],
                    ['alevin', 'c', 2, 560, 300, ['pulga'], ''],
                    ['garza', 'c', 3, 1000, 300, ['alevin'], ''],
                    ['cieno', 'd', 1, 720, 630, [], ''],
                ],
                'links' => [['algas', 'pulga'], ['ovas', 'caracol'], ['pulga', 'alevin'], ['alevin', 'garza'],
                    ['garza', 'cieno'], ['caracol', 'cieno'], ['cieno', 'algas'], ['cieno', 'ovas']],
            ],
        ];
    }

    /**
     * The 31-bit generator, the same as the browser's.
     *
     * @param int $x
     * @return int
     */
    public static function rnd(int $x): int {
        return ($x * 1103515245 + 12345) & 0x7fffffff;
    }

    /**
     * A number from 0 to n - 1 off the generator in $g['r'].
     *
     * @param array $g
     * @param int $n
     * @return int
     */
    private static function pick(array &$g, int $n): int {
        $g['r'] = self::rnd($g['r']);
        return intdiv($g['r'], 256) % $n;
    }

    /**
     * The index of a being by its code, or -1.
     *
     * @param array $c
     * @param string $code
     * @return int
     */
    private static function find(array $c, string $code): int {
        foreach ($c['beings'] as $i => $b) {
            if ($b['code'] === $code) {
                return $i;
            }
        }
        return -1;
    }

    /**
     * The lake of a place: its beings (with their foods as indices) and the arrows at the start.
     *
     * @param string $level
     * @param int $seed
     * @return array
     */
    public static function course(string $level, int $seed): array {
        $cfg = self::levels()[$level];
        $c = ['level' => $level, 'seed' => $seed, 'beings' => [], 'links' => [], 'decomposer' => -1];
        foreach ($cfg['beings'] as $i => $b) {
            $c['beings'][] = ['code' => $b[0], 'k' => $b[1], 'tier' => $b[2], 'x' => $b[3], 'y' => $b[4], 'foods' => [],
                'role' => $b[6]];
            if ($b[1] === 'd') {
                $c['decomposer'] = $i;
            }
        }
        foreach ($cfg['beings'] as $i => $b) {
            foreach ($b[5] as $code) {
                $c['beings'][$i]['foods'][] = self::find($c, $code);
            }
        }
        foreach ($cfg['links'] as $l) {
            $c['links'][] = [self::find($c, $l[0]), self::find($c, $l[1])];
        }
        return $c;
    }

    /**
     * What an arrow from a to b would be: f (food), r (remains into the mud), n (the mud to a plant), or ''.
     *
     * @param array $c
     * @param int $a
     * @param int $b
     * @return string
     */
    public static function kind_of(array $c, int $a, int $b): string {
        $n = count($c['beings']);
        if ($a < 0 || $b < 0 || $a === $b || $a >= $n || $b >= $n) {
            return '';
        }
        $ba = $c['beings'][$a];
        $bb = $c['beings'][$b];
        if ($bb['k'] === 'c' && in_array($a, $bb['foods'], true)) {
            return 'f';
        }
        if ($bb['k'] === 'd' && $ba['k'] !== 'd') {
            return 'r';
        }
        if ($ba['k'] === 'd' && $bb['k'] === 'p') {
            return 'n';
        }
        return '';
    }

    /**
     * The state at the start of a day.
     *
     * @param string $level
     * @param array $c
     * @param array $opts first, ease, steps
     * @return array
     */
    public static function start(string $level, array $c, array $opts): array {
        $first = !empty($opts['first']) ? 1 : 0;
        $ease = !empty($opts['ease']) ? min(2, (int) $opts['ease']) : 0;
        $s = [
            'level' => $level, 't' => 0, 'r' => ($c['seed'] ^ 0x5bd1e995) & 0x7fffffff, 'over' => 0, 'won' => 0,
            'started' => 0, 'first' => $first, 'ease' => $ease, 'steps' => !empty($opts['steps']) ? 1 : 0,
            'e' => [], 'gone' => [], 'hung' => [], 'links' => [], 'warnk' => -1, 'warnk2' => -1, 'warnmode' => '',
            'warnuntil' => 0, 'warnhit' => 0, 'nextk' => -1, 'practice' => 0, 'scares' => 0,
            'acts' => 0, 'nextcut' => 0, 'bloom' => 0, 'bloomc' => 0, 'clearc' => 0, 'blooms' => 0, 'missing' => 0,
            'cuts' => 0, 'flips' => 0, 'ties' => 0, 'news' => 0, 'reverses' => 0, 'wrongs' => 0, 'fixes' => 0, 'frays' => 0,
            'goneties' => 0, 'noticed' => 0, 'reds' => 0, 'lost' => [], 'ev' => [],
        ];
        self::pick($s, 7);
        foreach ($c['beings'] as $b) {
            $s['e'][] = $b['k'] === 'p' ? self::START_P : self::START_C;
            $s['gone'][] = 0;
            $s['hung'][] = 0;
        }
        foreach ($c['links'] as $l) {
            $s['links'][] = [$l[0], $l[1], self::kind_of($c, $l[0], $l[1]), 1];
        }
        $s['nextcut'] = $s['first'] ? 120 : 70;
        if ($s['ease']) {
            $s['nextcut'] += 40;
        }
        return $s;
    }

    /**
     * Whether the lake waits: before the first thing done, and during the first day's practice cut.
     *
     * @param array $s
     * @return bool
     */
    public static function waiting(array $s): bool {
        return !$s['over'] && (!$s['started'] || $s['practice'] > 0);
    }

    /**
     * Steps until the Embrollo's next move, at step t.
     *
     * @param array $s
     * @param int $t
     * @return int
     */
    private static function gap(array $s, int $t): int {
        $cfg = self::levels()[$s['level']];
        $g = $cfg['g0'] - intdiv(($cfg['g0'] - $cfg['g1']) * min($t, $cfg['day']), $cfg['day']);
        if ($s['ease']) {
            $g = intdiv($g * 7, 5);
        } else if ($s['first'] && !empty($cfg['calm'])) {
            // The first time at the place of the path, the Embrollo goes slower (calm, in fifths).
            $g = intdiv($g * $cfg['calm'], 5);
        }
        return $g;
    }

    /**
     * The index of the arrow from a to b, or -1.
     *
     * @param array $s
     * @param int $a
     * @param int $b
     * @return int
     */
    private static function link_of(array $s, int $a, int $b): int {
        foreach ($s['links'] as $k => $l) {
            if ($l[0] === $a && $l[1] === $b) {
                return $k;
            }
        }
        return -1;
    }

    /**
     * How many arrows of food reach the being i alive.
     *
     * @param array $s
     * @param int $i
     * @return int
     */
    private static function fed(array $s, int $i): int {
        $n = 0;
        foreach ($s['links'] as $l) {
            if ($l[1] === $i && $l[3] === 1 && $l[2] === 'f' && !$s['gone'][$l[0]]) {
                $n++;
            }
        }
        return $n;
    }

    /**
     * Whether the plant i gets what it needs from the mud (always, where there is no mud).
     *
     * @param array $s
     * @param array $c
     * @param int $i
     * @return int
     */
    private static function nourished(array $s, array $c, int $i): int {
        if ($c['decomposer'] < 0) {
            return 1;
        }
        foreach ($s['links'] as $l) {
            if ($l[1] === $i && $l[3] === 1 && $l[2] === 'n' && !$s['gone'][$l[0]]) {
                return 1;
            }
        }
        return 0;
    }

    /**
     * Whether some being has nothing to eat now: an eater without arrows of food, the mud without remains, a plant
     * without the mud (where there is mud).
     *
     * @param array $s
     * @param array $c
     * @return int
     */
    private static function needs(array $s, array $c): int {
        foreach ($c['beings'] as $i => $b) {
            if ($s['gone'][$i]) {
                continue;
            }
            if ($b['k'] === 'c' && !self::fed($s, $i)) {
                return 1;
            }
            if ($b['k'] === 'd' || ($b['k'] === 'p' && $c['decomposer'] >= 0 && !$s['gone'][$c['decomposer']])) {
                $kind = $b['k'] === 'd' ? 'r' : 'n';
                $has = 0;
                foreach ($s['links'] as $l) {
                    if ($l[1] === $i && $l[2] === $kind && $l[3] === 1 && !$s['gone'][$l[0]]) {
                        $has = 1;
                    }
                }
                if (!$has) {
                    return 1;
                }
            }
        }
        return 0;
    }

    /**
     * Something the child did.
     *
     * @param array $s
     * @param array $a
     * @param array $c
     */
    private static function act(array &$s, array $a, array $c): void {
        $kind = $a[0];
        if ($kind === 'g') {
            return;
        }
        if ($kind === 's') {
            // Sin prisa on (1, or nothing: the logs of before) or off (0), at once.
            $s['steps'] = count($a) > 1 && !$a[1] ? 0 : 1;
            return;
        }
        if ($kind === 'w') {
            return;
        }
        if ($kind === 'e') {
            if ($s['warnk'] >= 0 && !$s['warnhit']) {
                $s['warnhit'] = 1;
                $s['warnuntil'] += self::HOLD;
                $s['scares']++;
                $s['ev'][] = ['enfada'];
            } else {
                $s['ev'][] = ['esquiva'];
            }
            return;
        }
        if ($kind === 'v') {
            $j = (int) ($a[1] ?? -1);
            if ($j >= 0 && $j < count($s['links']) && $s['links'][$j][3] === 2) {
                $s['links'][$j][3] = 1;
                $s['fixes']++;
                $s['ev'][] = ['arregla', $j];
            } else {
                $s['ev'][] = ['nada'];
            }
            return;
        }
        if ($kind !== 't') {
            return;
        }
        $x = (int) ($a[1] ?? -1);
        $y = (int) ($a[2] ?? -1);
        $n = count($c['beings']);
        if ($x < 0 || $y < 0 || $x >= $n || $y >= $n || $x === $y) {
            $s['ev'][] = ['nada'];
            return;
        }
        if ($s['gone'][$x] || $s['gone'][$y]) {
            $s['goneties']++;
            $s['ev'][] = ['sefue', $s['gone'][$x] ? $x : $y];
            return;
        }
        $k = self::kind_of($c, $x, $y);
        if ($k === '') {
            if (self::kind_of($c, $y, $x) !== '') {
                $s['reverses']++;
                $s['ev'][] = ['reves', $x, $y];
            } else {
                $s['wrongs']++;
                $s['ev'][] = ['nocome', $x, $y];
            }
            return;
        }
        $at = self::link_of($s, $x, $y);
        if ($at >= 0 && $s['links'][$at][3] === 1) {
            $s['ev'][] = ['ya', $at];
            return;
        }
        $fray = self::levels()[$s['level']]['fray'] ?? 0;
        if (
            $at >= 0 && $s['links'][$at][3] === 0 && $fray && $s['t'] - $s['links'][$at][4] < $fray
                && $s['practice'] !== $at + 1 && self::other_food($s, $c, $x, $y)
        ) {
            // A cut thread is frayed for a while: it cannot be tied again yet, but the other food can.
            $s['frays']++;
            $s['ev'][] = ['deshilachado', $at];
            return;
        }
        if ($at >= 0) {
            if ($s['links'][$at][3] === 2) {
                $s['fixes']++;
            }
            $s['links'][$at][3] = 1;
            $s['ties']++;
            $s['ev'][] = ['ata', $at, 0];
            if ($s['practice'] && $at === $s['practice'] - 1) {
                $s['practice'] = 0;
                $s['ev'][] = ['practica'];
            }
        } else {
            $s['links'][] = [$x, $y, $k, 1];
            $s['ties']++;
            $s['news']++;
            $s['ev'][] = ['ata', count($s['links']) - 1, 1];
        }
    }

    /**
     * Whether the eater y has a food in the lake other than x.
     *
     * @param array $s
     * @param array $c
     * @param int $x
     * @param int $y
     * @return bool
     */
    private static function other_food(array $s, array $c, int $x, int $y): bool {
        foreach ($c['beings'][$y]['foods'] as $f) {
            if ($f !== $x && !$s['gone'][$f]) {
                return true;
            }
        }
        return false;
    }

    /**
     * The Embrollo: picks an arrow, warns, and cuts it or turns it round.
     *
     * @param array $s
     * @param array $c
     */
    private static function embrollo(array &$s, array $c): void {
        $cfg = self::levels()[$s['level']];
        if ($s['warnk'] >= 0 && $s['t'] >= $s['warnuntil']) {
            foreach ([$s['warnk'], $s['warnk2']] as $w) {
                if ($w < 0) {
                    continue;
                }
                $l = $s['links'][$w];
                if ($l[3] === 1 && !$s['gone'][$l[0]] && !$s['gone'][$l[1]]) {
                    if ($s['warnmode'] === 'gira') {
                        $s['links'][$w][3] = 2;
                        $s['flips']++;
                        $s['ev'][] = ['gira', $w];
                    } else {
                        $s['links'][$w][3] = 0;
                        $s['links'][$w][4] = $s['t'];
                        $s['cuts']++;
                        $s['ev'][] = ['corta', $w];
                        if ($s['first'] && $s['cuts'] === 1) {
                            $s['practice'] = $w + 1;
                        }
                    }
                }
            }
            $s['warnk'] = -1;
            $s['warnk2'] = -1;
            if ($s['practice']) {
                return;
            }
        }
        if ($s['warnk'] >= 0 || $s['t'] < $s['nextcut']) {
            return;
        }
        if ($s['steps'] && self::needs($s, $c)) {
            $s['nextcut'] = max($s['nextcut'], $s['t'] + self::BREATHER);
            return;
        }
        $mode = $cfg['flips'] >= 0 && $s['t'] >= $cfg['flips'] + ($s['first'] ? 200 : 0) && $s['acts'] % 3 === 2
            ? 'gira' : 'corta';
        $can = [];
        foreach ($s['links'] as $k => $m) {
            if ($m[3] === 1 && !$s['gone'][$m[0]] && !$s['gone'][$m[1]] && ($mode === 'corta' || $m[2] === 'f')) {
                $can[] = $k;
            }
        }
        $s['nextcut'] = $s['t'] + self::gap($s, $s['t']);
        if (!$can) {
            return;
        }
        if ($s['first'] && $s['acts'] === 0 && in_array(1, $can, true)) {
            $k = 1;
        } else if ($s['nextk'] >= 0 && in_array($s['nextk'], $can, true)) {
            $k = $s['nextk'];
        } else {
            $k = $can[self::pick($s, count($can))];
        }
        $k2 = -1;
        $doble = $cfg['doble'] >= 0 && $s['t'] >= $cfg['doble'] + ($s['first'] ? 200 : 0);
        if ($mode === 'corta' && $doble && $s['acts'] % 2 === 1 && count($can) >= 2) {
            $rest = [];
            foreach ($can as $one) {
                if ($one !== $k) {
                    $rest[] = $one;
                }
            }
            $k2 = $rest[self::pick($s, count($rest))];
        }
        $s['acts']++;
        $s['warnk'] = $k;
        $s['warnk2'] = $k2;
        $s['warnmode'] = $mode;
        $s['warnuntil'] = $s['t'] + self::WARN;
        $s['warnhit'] = 0;
        $flipsnext = $cfg['flips'] >= 0 && $s['nextcut'] >= $cfg['flips'] + ($s['first'] ? 200 : 0);
        $next = $flipsnext && $s['acts'] % 3 === 2 ? 'gira' : 'corta';
        $later = [];
        foreach ($s['links'] as $n => $ln) {
            $alive = $ln[3] === 1 && !$s['gone'][$ln[0]] && !$s['gone'][$ln[1]];
            if ($n !== $k && $n !== $k2 && $alive && ($next === 'corta' || $ln[2] === 'f')) {
                $later[] = $n;
            }
        }
        $s['nextk'] = $later ? $later[self::pick($s, count($later))] : -1;
        $s['ev'][] = ['aviso', $k, $mode];
        if ($k2 >= 0) {
            $s['ev'][] = ['aviso', $k2, $mode];
        }
    }

    /**
     * The strength of every being, one step: all from what each had at the start of the step.
     *
     * @param array $s
     * @param array $c
     */
    private static function live(array &$s, array $c): void {
        $n = count($c['beings']);
        $d = array_fill(0, $n, 0);
        $fl = [];
        for ($i = 0; $i < $n; $i++) {
            $fl[] = self::nourished($s, $c, $i);
        }
        foreach ($s['links'] as $l) {
            $a = $l[0];
            $b = $l[1];
            if ($l[3] !== 1 || $s['gone'][$a] || $s['gone'][$b]) {
                continue;
            }
            if ($l[2] === 'f' && $s['e'][$b] < self::CAP && $s['e'][$a] > 0) {
                $d[$b] += self::FEED;
                $d[$a] -= self::EATEN;
            } else if ($l[2] === 'r' && $s['e'][$b] < self::CAP) {
                $d[$b] += self::REMAINS;
            }
        }
        for ($i = 0; $i < $n; $i++) {
            $be = $c['beings'][$i];
            if ($s['gone'][$i]) {
                continue;
            }
            if ($be['k'] === 'p') {
                $g = $fl[$i] ? self::SUN : self::SUNLOW;
                if ($be['role'] === 'fondo' && $s['bloom']) {
                    $g = intdiv($g, 3);
                }
                $d[$i] += $g;
            } else {
                $burn = self::BURN[$be['tier']];
                if ($s['ease'] || $s['first']) {
                    $burn = $burn - 1;
                }
                $d[$i] -= $burn;
            }
        }
        for ($i = 0; $i < $n; $i++) {
            if ($s['gone'][$i]) {
                continue;
            }
            $was = $s['e'][$i];
            $e = $was + $d[$i];
            if ($e > self::CAP) {
                $e = self::CAP;
            }
            if ($e < 0) {
                $e = 0;
            }
            if ($s['ease'] >= 2 && $e < 1) {
                $e = 1;
            }
            $s['e'][$i] = $e;
            if ($c['beings'][$i]['k'] !== 'p') {
                if (!$s['hung'][$i] && $e < self::HUNGRY && $was >= self::HUNGRY) {
                    $s['hung'][$i] = 1;
                    $s['reds']++;
                    $s['ev'][] = ['hambre', $i];
                } else if ($s['hung'][$i] && $e >= self::AGAIN) {
                    $s['hung'][$i] = 0;
                }
            }
        }
        for ($i = 0; $i < $n; $i++) {
            if (!$s['gone'][$i] && $s['e'][$i] <= 0) {
                self::leaves($s, $c, $i);
            }
        }
    }

    /**
     * The being i leaves the lake: why, and who notices.
     *
     * @param array $s
     * @param array $c
     * @param int $i
     */
    private static function leaves(array &$s, array $c, int $i): void {
        $be = $c['beings'][$i];
        $why = 2;
        if ($be['k'] !== 'p') {
            $why = self::fed($s, $i) ? 1 : 0;
        }
        $who = [];
        foreach ($s['links'] as $l) {
            if ($l[0] === $i && $l[3] === 1 && !$s['gone'][$l[1]] && $l[2] !== 'r') {
                $who[] = $l[1];
            }
        }
        $s['gone'][$i] = 1;
        $s['missing']++;
        $s['noticed'] += count($who);
        $s['lost'][] = $be['code'];
        $s['ev'][] = ['falta', $i, $why, $who];
        if ($s['warnk2'] >= 0 && ($s['links'][$s['warnk2']][0] === $i || $s['links'][$s['warnk2']][1] === $i)) {
            $s['warnk2'] = -1;
        }
        if ($s['warnk'] >= 0 && ($s['links'][$s['warnk']][0] === $i || $s['links'][$s['warnk']][1] === $i)) {
            $s['warnk'] = $s['warnk2'];
            $s['warnk2'] = -1;
        }
    }

    /**
     * The water: algae full and uneaten fill it green and darken the bottom; eaten again, it clears.
     *
     * @param array $s
     * @param array $c
     */
    private static function water(array &$s, array $c): void {
        $agua = -1;
        $fondo = -1;
        foreach ($c['beings'] as $i => $b) {
            if ($b['role'] === 'agua') {
                $agua = $i;
            }
            if ($b['role'] === 'fondo') {
                $fondo = $i;
            }
        }
        if ($agua < 0 || $fondo < 0 || $s['gone'][$agua]) {
            return;
        }
        $eaten = 0;
        foreach ($s['links'] as $l) {
            if ($l[0] === $agua && $l[2] === 'f' && $l[3] === 1 && !$s['gone'][$l[1]] && $s['e'][$l[1]] < self::CAP) {
                $eaten = 1;
            }
        }
        if (!$s['bloom']) {
            if (!$eaten && $s['e'][$agua] >= self::CAP - 50) {
                $s['bloomc']++;
                if ($s['bloomc'] >= self::BLOOMT) {
                    $s['bloom'] = 1;
                    $s['blooms']++;
                    $s['clearc'] = 0;
                    $s['ev'][] = ['flor'];
                }
            } else if ($s['bloomc'] > 0) {
                $s['bloomc'] = max(0, $s['bloomc'] - 2);
            }
        } else if ($eaten) {
            $s['clearc']++;
            if ($s['clearc'] >= self::CLEART) {
                $s['bloom'] = 0;
                $s['bloomc'] = 0;
                $s['ev'][] = ['clara'];
            }
        } else if ($s['clearc'] > 0) {
            $s['clearc']--;
        }
    }

    /**
     * One step, with what was done in it.
     *
     * @param array $s
     * @param array $actions
     * @param array $c
     */
    public static function step(array &$s, array $actions, array $c): void {
        $s['ev'] = [];
        if ($s['over']) {
            return;
        }
        foreach ($actions as $a) {
            if ($a[0] !== 's') {
                $s['started'] = 1;
            }
            self::act($s, $a, $c);
        }
        if (self::waiting($s)) {
            return;
        }
        $s['t']++;
        self::embrollo($s, $c);
        self::live($s, $c);
        self::water($s, $c);
        $cfg = self::levels()[$s['level']];
        if ($s['missing'] > $cfg['miss']) {
            $s['over'] = 1;
            $s['ev'][] = ['pierde'];
            return;
        }
        if ($s['t'] >= $cfg['day']) {
            $s['over'] = 1;
            $s['won'] = 1;
            $s['ev'][] = ['gana'];
        }
    }

    /**
     * The log as the browser sends it, back to entries [t, kind, ...].
     *
     * @param string $text
     * @return array
     */
    public static function unpack(string $text): array {
        $out = [];
        if ($text === '') {
            return $out;
        }
        foreach (explode(';', $text) as $part) {
            if (!preg_match('/^(\d+)([gtvwse])(?:(\d+)(?:\.(\d+))?)?$/', $part, $m)) {
                continue;
            }
            $e = [(int) $m[1], $m[2]];
            $has3 = isset($m[3]) && $m[3] !== '';
            $has4 = isset($m[4]) && $m[4] !== '';
            if ($m[2] === 't') {
                if (!$has3 || !$has4) {
                    continue;
                }
                $e[] = (int) $m[3];
                $e[] = (int) $m[4];
            } else if ($m[2] === 'v') {
                if (!$has3 || $has4) {
                    continue;
                }
                $e[] = (int) $m[3];
            } else if ($m[2] === 's' && $has3 && !$has4) {
                $e[] = (int) $m[3] ? 1 : 0;
            } else if ($has3) {
                continue;
            }
            $out[] = $e;
        }
        return $out;
    }

    /**
     * The day again from the seed and the log, with at most 14 things done in a second.
     *
     * @param string $level
     * @param int $seed
     * @param string $log
     * @param array $opts
     * @return array The state at the end.
     */
    public static function replay(string $level, int $seed, string $log, array $opts = []): array {
        $c = self::course($level, $seed);
        $s = self::start($level, $c, $opts);
        $entries = self::unpack($log);
        $k = 0;
        $guard = 0;
        $lastsec = -1;
        $insec = 0;
        $n = count($entries);
        while (!$s['over'] && $guard < 60000) {
            $guard++;
            $now = [];
            while ($k < $n && $entries[$k][0] <= $s['t']) {
                $sec = intdiv($entries[$k][0], self::TPS);
                if ($sec !== $lastsec) {
                    $lastsec = $sec;
                    $insec = 0;
                }
                $insec++;
                if ($insec <= 14) {
                    $now[] = array_slice($entries[$k], 1);
                }
                $k++;
            }
            if ($k >= $n && !$now && self::waiting($s)) {
                break;
            }
            self::step($s, $now, $c);
        }
        return $s;
    }

    /**
     * What the server keeps of a day.
     *
     * @param array $s
     * @return array
     */
    public static function result(array $s): array {
        return [
            'won' => $s['won'], 't' => $s['t'], 'missing' => $s['missing'], 'lost' => implode(',', $s['lost']),
            'noticed' => $s['noticed'], 'cuts' => $s['cuts'], 'flips' => $s['flips'], 'ties' => $s['ties'],
            'news' => $s['news'], 'reverses' => $s['reverses'], 'wrongs' => $s['wrongs'], 'fixes' => $s['fixes'],
            'blooms' => $s['blooms'], 'reds' => $s['reds'], 'scares' => $s['scares'],
        ];
    }

    /**
     * Whether a day won keeps the star: in the pond nobody may leave anyway, so its star asks for no ring in red; in the
     * others, that nobody left.
     *
     * @param array $s
     * @return int 1 or 0.
     */
    public static function star(array $s): int {
        if (empty($s['won'])) {
            return 0;
        }
        return ($s['level'] === 'charca' ? !$s['reds'] : !$s['missing']) ? 1 : 0;
    }
}
