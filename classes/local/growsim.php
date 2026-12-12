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
 * The rules of «Hoja a hoja» (grow an oak to three acorns), line by line as app/growsim.js, so that the server plays a
 * play again from its log and decides whether it was won. Whole numbers only, one step a tenth of a second, no clock
 * and no chance during the play: the script of clouds and caterpillars comes from a seed.
 *
 * The two must not drift apart: tests/fixtures/growsim/ has plays recorded in the browser that both play again (a test
 * here and one in Node, tests/growsim.test.js). A rule or a number that changes changes V.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
final class growsim {
    /** @var int The version of the rules. */
    public const V = 5;

    /** @var int[] How many leaves each stage of the tree has room for. */
    private const BUDS = [0, 2, 4, 6, 9, 9];

    /** @var int[] Sugar spent in all to reach stages 2, 3 and 4. */
    private const STAGEAT = [0, 0, 4, 16, 40];

    /** @var int[] The column of each bud, left to right. */
    private const BUDX = [3, 5, 2, 6, 1, 7, 4, 0, 8];

    /** @var int[] What each stretch of root costs, by the length it reaches. */
    private const ROOTCOST = [0, 0, 0, 5, 7, 9, 11];

    /** @var int The longest root. */
    private const ROOTMAX = 6;

    /** @var int Leaves a stretch of root in the water gives drink to. */
    private const DRINK = 3;

    /** @var int Sugars a leaf keeps. */
    private const KEEP = 3;

    /** @var int Ticks an acorn takes to ripen. */
    private const RIPEN = 60;

    /** @var int Kinds of the script. */
    private const CLOUD = 1;
    /** @var int */
    private const BIGCLOUD = 2;
    /** @var int */
    private const STORM = 3;
    /** @var int */
    private const CAT = 4;
    /** @var int */
    private const FATCAT = 5;
    /** @var int */
    private const THREADS = 6;

    /** @var string[] The levels, in the order of the way up. */
    public const NAMES = ['sendero', 'ladera', 'cumbre'];

    /** @var int The longest log the server plays again, in characters. */
    public const LOGMAX = 24000;

    /**
     * The three levels: as LEVELS in growsim.js.
     *
     * @return array
     */
    public static function levels(): array {
        $c = self::CLOUD;
        $b = self::BIGCLOUD;
        $s = self::STORM;
        $k = self::CAT;
        $t = self::THREADS;
        return [
            'sendero' => [
                'days' => 5, 'day' => 360, 'dusk' => 80, 'night' => 100,
                'leaves' => 1, 'root' => 1, 'sugar' => 2, 'stage' => 1, 'spent' => 0,
                'water' => [2, 2, 2, 2, 2], 'make' => 45, 'fast' => 20, 'acorn' => [16, 18, 20], 'bite' => 30, 'helper' => 15,
                'helperwait' => 5, 'cap' => 2, 'bird' => 1, 'lastleaf' => 1, 'waits' => 1, 'freeroot' => 1, 'autoleaf' => 1,
                'gather' => 1,
                'cloudhp' => [0, 2, 3, 5], 'nightcats' => [0, 1, 1, 1, 1],
                'plan' => [
                    [[], [], []],
                    [[[$c, 1]], [[$c, 2]], [[$c, 3]]],
                    [[[$c, 1], [$k, 1]], [[$c, 2], [$k, 2]], [[$c, 2], [$k, 3]]],
                    [[[$b, 1], [$k, 1]], [[$b, 1], [$c, 1], [$k, 2]], [[$b, 1], [$c, 2], [$k, 3]]],
                    [[[$c, 2], [$k, 1]], [[$b, 1], [$c, 1], [$k, 2]], [[$b, 1], [$c, 2], [$k, 3]]],
                ],
                'group' => 1,
            ],
            'ladera' => [
                'days' => 5, 'day' => 360, 'dusk' => 80, 'night' => 100,
                'leaves' => 2, 'root' => 2, 'sugar' => 8, 'stage' => 2, 'spent' => 4,
                'water' => [2, 2, 3, 3, 4], 'make' => 45, 'fast' => 25, 'acorn' => [26, 34, 40], 'bite' => 25, 'helper' => 30,
                'helperwait' => 30, 'cap' => 3, 'bird' => 1, 'lastleaf' => 0, 'waits' => 0, 'freeroot' => 0,
                'cloudhp' => [0, 2, 3, 5], 'nightcats' => [1, 1, 2, 2, 2],
                'plan' => [
                    [[[$c, 1]], [[$c, 2]], [[$c, 3]]],
                    [[[$c, 1], [$b, 1], [$k, 2]], [[$c, 2], [$b, 1], [$k, 2]], [[$c, 2], [$b, 1], [$k, 4]]],
                    [[[$c, 2], [$b, 1], [$k, 2]], [[$c, 2], [$b, 1], [$k, 4]], [[$c, 2], [$b, 2], [$k, 4]]],
                    [[[$c, 2], [$b, 1], [$k, 2]], [[$c, 2], [$b, 2], [$k, 4]], [[$c, 3], [$b, 2], [$k, 6]]],
                    [[[$c, 2], [$b, 1], [$k, 4]], [[$c, 2], [$b, 2], [$k, 4]], [[$c, 3], [$b, 2], [$k, 6]]],
                ],
                'group' => 2,
            ],
            'cumbre' => [
                'days' => 5, 'day' => 340, 'dusk' => 70, 'night' => 120,
                'leaves' => 2, 'root' => 2, 'sugar' => 8, 'stage' => 2, 'spent' => 4,
                'water' => [2, 3, 3, 4, 4], 'make' => 44, 'fast' => 25, 'acorn' => [14, 18, 22], 'bite' => 20, 'helper' => 60,
                'helperwait' => 40, 'cap' => 4, 'bird' => 0, 'lastleaf' => 0, 'waits' => 0, 'freeroot' => 0,
                'cloudhp' => [0, 2, 3, 5], 'nightcats' => [1, 2, 2, 3, 3],
                'plan' => [
                    [[[$c, 1]], [[$c, 2]], [[$c, 3]]],
                    [[[$c, 1], [$b, 1], [$k, 3], [$t, 1]], [[$c, 2], [$b, 1], [$k, 3], [$t, 2]],
                        [[$c, 2], [$b, 1], [$k, 3], [$t, 2]]],
                    [[[$s, 1], [$c, 1], [$k, 3], [$t, 2]], [[$s, 1], [$c, 2], [$k, 3], [$t, 2]],
                        [[$s, 1], [$c, 2], [$b, 1], [$k, 6], [$t, 2]]],
                    [[[$c, 2], [$b, 1], [$k, 3], [$t, 2]], [[$c, 2], [$b, 2], [$k, 6], [$t, 2]],
                        [[$c, 3], [$b, 2], [$k, 6], [$t, 2]]],
                    [[[$s, 1], [$c, 1], [$k, 3], [$t, 2]], [[$s, 1], [$c, 2], [$k, 6], [$t, 2]],
                        [[$s, 1], [$c, 2], [$b, 1], [$k, 6], [$t, 2]]],
                ],
                'group' => 3,
            ],
        ];
    }

    /**
     * The next number of a 31-bit sequence: as rnd() in growsim.js (no overflow in 64-bit PHP).
     *
     * @param int $x
     * @return int
     */
    public static function rnd(int $x): int {
        return ($x * 1103515245 + 12345) & 0x7fffffff;
    }

    /**
     * The script of a play: for each day and lane, what comes and when, as [tick of the day, kind, number].
     *
     * @param string $level
     * @param int $seed
     * @return array
     */
    public static function script(string $level, int $seed): array {
        $cfg = self::levels()[$level];
        $x = ($seed & 0x7fffffff) ?: 1;
        $out = [];
        $from = 30;
        $to = $cfg['day'] - $cfg['dusk'] - 20;
        for ($d = 0; $d < $cfg['days']; $d++) {
            $lanes = [];
            for ($l = 0; $l < 3; $l++) {
                $want = $cfg['plan'][$d][$l];
                $sky = [];
                $bugs = [];
                foreach ($want as [$kind, $n]) {
                    if ($kind === self::CAT) {
                        for ($k = 0; $k < intdiv($n, $cfg['group']); $k++) {
                            $bugs[] = self::CAT;
                        }
                    } else if ($kind === self::THREADS) {
                        for ($k = 0; $k < $n; $k++) {
                            $bugs[] = self::THREADS;
                        }
                    } else {
                        for ($k = 0; $k < $n; $k++) {
                            $sky[] = $kind;
                        }
                    }
                }
                $list = [];
                foreach ([$sky, $bugs] as $r => $row) {
                    for ($i = count($row) - 1; $i > 0; $i--) {
                        $x = self::rnd($x);
                        $j = ($x >> 8) % ($i + 1);
                        [$row[$i], $row[$j]] = [$row[$j], $row[$i]];
                    }
                    $span = $row ? intdiv($to - $from, count($row)) : 0;
                    for ($i = 0; $i < count($row); $i++) {
                        $x = self::rnd($x);
                        $at = $from + $span * $i + ($r === 1 ? intdiv($span, 3) : 0) + ($x >> 8) % (intdiv($span, 3) + 1);
                        $x = self::rnd($x);
                        $pick = ($x >> 8) % 1000;
                        if ($row[$i] === self::CAT) {
                            for ($k = 0; $k < $cfg['group']; $k++) {
                                $list[] = [$at + $k * 12, $k === 2 ? self::FATCAT : self::CAT, $pick + $k * 7];
                            }
                        } else {
                            $list[] = [$at, $row[$i], $pick];
                        }
                    }
                }
                usort($list, fn($a, $b) => [$a[0], $a[1], $a[2]] <=> [$b[0], $b[1], $b[2]]);
                $lanes[] = $list;
            }
            $out[] = $lanes;
        }
        return $out;
    }

    /**
     * A new leaf.
     *
     * @param array $s
     * @return array
     */
    private static function leaf(array &$s): array {
        return ['born' => $s['born']++, 'prog' => 0, 'stored' => 0, 'bites' => 0, 'wrap' => 0, 'full' => 0, 'wet' => 0,
            'lit' => 0];
    }

    /**
     * A new play.
     *
     * @param string $level
     * @param array $scr The script.
     * @param array $opts first, ease (0, 1 or 2) and steps (1 for «sin prisa»).
     * @return array The state.
     */
    public static function start(string $level, array $scr, array $opts = []): array {
        $cfg = self::levels()[$level];
        $s = [
            'v' => self::V, 'level' => $level, 'first' => empty($opts['first']) ? 0 : 1, 'ease' => (int) ($opts['ease'] ?? 0),
            'steps' => empty($opts['steps']) ? 0 : 1,
            't' => 0, 'day' => 1, 'tod' => 0, 'lane' => 1, 'at' => 0,
            'sugar' => $cfg['sugar'], 'spent' => $cfg['spent'], 'stage' => $cfg['stage'], 'root' => $cfg['root'],
            'water' => $cfg['water'][0],
            'leaves' => array_fill(0, 9, null), 'born' => 0, 'made' => 0,
            'bought' => 0, 'ripe' => 0, 'growing' => [],
            'clouds' => [], 'cats' => [], 'lassos' => [], 'late' => [], 'ids' => 0,
            'cost' => 0, 'paid' => 0, 'hunger' => 0, 'lost' => 0, 'hungry' => 0, 'had' => 0, 'helper' => 0,
            'bird' => $cfg['bird'], 'waiting' => 0,
            'over' => 0, 'cause' => '', 'rate' => 0,
            'stats' => ['gestures' => 0, 'dry' => [0, 0], 'nights' => [], 'clear' => [], 'eaten' => 0, 'fallen' => 0,
                'saved' => 0, 'winday' => 0, 'first' => -1, 'most' => 0],
            'ev' => [],
        ];
        $n = $cfg['leaves'] + ($s['ease'] >= 1 ? 1 : 0);
        if ($s['ease'] >= 1 && $s['stage'] < 2) {
            $s['stage'] = 2;
            $s['spent'] = self::STAGEAT[2];
        }
        for ($i = 0; $i < $n && $i < self::BUDS[$s['stage']]; $i++) {
            $s['leaves'][$i] = self::leaf($s);
        }
        self::flags($s, $cfg);
        return $s;
    }

    /**
     * How many leaves there are.
     *
     * @param array $s
     * @return int
     */
    public static function alive(array $s): int {
        $n = 0;
        for ($i = 0; $i < 9; $i++) {
            $n += $s['leaves'][$i] ? 1 : 0;
        }
        return $n;
    }

    /**
     * What the next leaf costs.
     *
     * @param array $s
     * @return int
     */
    private static function leafcost(array $s): int {
        $n = self::alive($s);
        return 4 + ($n > 1 ? intdiv($n - 1, 2) : 0);
    }

    /**
     * What the next stretch of root costs (-1 when it is whole).
     *
     * @param array $s
     * @return int
     */
    private static function rootcost(array $s): int {
        return $s['root'] >= self::ROOTMAX ? -1 : self::ROOTCOST[$s['root'] + 1];
    }

    /**
     * What the next acorn costs (-1 when the three are bought).
     *
     * @param array $s
     * @return int
     */
    private static function acorncost(array $s): int {
        return $s['bought'] >= 3 ? -1 : self::levels()[$s['level']]['acorn'][$s['bought']];
    }

    /**
     * The lowest free bud of the stage (-1 when there is none).
     *
     * @param array $s
     * @return int
     */
    private static function freebud(array $s): int {
        for ($i = 0; $i < self::BUDS[$s['stage']]; $i++) {
            if (!$s['leaves'][$i]) {
                return $i;
            }
        }
        return -1;
    }

    /**
     * What tonight costs.
     *
     * @param array $s
     * @return int
     */
    private static function nightcost(array $s): int {
        return intdiv(self::alive($s) + 1, 2) + $s['stage'];
    }

    /**
     * Marks on each leaf whether it drinks and has light.
     *
     * @param array $s
     * @param array $cfg
     */
    private static function flags(array &$s, array $cfg): void {
        $drink = ($s['root'] - $s['water'] + 1) * self::DRINK;
        $order = [];
        for ($i = 0; $i < 9; $i++) {
            if ($s['leaves'][$i]) {
                $order[] = $i;
            }
        }
        usort($order, fn($a, $b) => $s['leaves'][$a]['born'] <=> $s['leaves'][$b]['born']);
        $dark = $s['tod'] >= $cfg['day'];
        foreach ($order as $j => $slot) {
            $s['leaves'][$slot]['wet'] = $j < $drink ? 1 : 0;
            $s['leaves'][$slot]['lit'] = $dark ? 0 : 1;
        }
        foreach ($s['clouds'] as $c) {
            if ($c['age'] < 60) {
                continue;
            }
            for ($j = 0; $j < 9; $j++) {
                if ($s['leaves'][$j] && self::BUDX[$j] >= $c['a'] && self::BUDX[$j] < $c['a'] + $c['z']) {
                    $s['leaves'][$j]['lit'] = 0;
                }
            }
        }
    }

    /**
     * A leaf is gone.
     *
     * @param array $s
     * @param int $slot
     * @param string $why cat or night.
     */
    private static function drop(array &$s, int $slot, string $why): void {
        $s['leaves'][$slot] = null;
        $s['lost']++;
        if ($why === 'cat') {
            $s['stats']['eaten']++;
        } else {
            $s['stats']['fallen']++;
        }
        $s['ev'][] = ['leaflost', $slot, $why];
        for ($i = 0; $i < count($s['lassos']); $i++) {
            if ($s['lassos'][$i]['slot'] === $slot) {
                array_splice($s['lassos'], $i, 1);
                $i--;
            }
        }
    }

    /**
     * Spends, and the tree grows a stage when it has been given enough.
     *
     * @param array $s
     * @param int $cost
     */
    private static function spend(array &$s, int $cost): void {
        $s['sugar'] -= $cost;
        $s['spent'] += $cost;
        while ($s['stage'] < 4 && $s['spent'] >= self::STAGEAT[$s['stage'] + 1]) {
            $s['stage']++;
            $s['ev'][] = ['stage', $s['stage']];
        }
    }

    /**
     * The leaf nearest to a column that has no caterpillar on it (-1 when none).
     *
     * @param array $s
     * @param int $col
     * @return int
     */
    private static function nearest(array $s, int $col): int {
        $best = -1;
        $far = 99;
        for ($i = 0; $i < 9; $i++) {
            if (!$s['leaves'][$i]) {
                continue;
            }
            $busy = 0;
            foreach ($s['cats'] as $cat) {
                if ($cat['slot'] === $i) {
                    $busy = 1;
                }
            }
            $d = abs(self::BUDX[$i] - $col);
            if (!$busy && $d < $far) {
                $far = $d;
                $best = $i;
            }
        }
        return $best;
    }

    /**
     * How many things are after the tree right now.
     *
     * @param array $s
     * @return int
     */
    private static function pressing(array $s): int {
        $n = count($s['clouds']) + count($s['cats']) + count($s['lassos']);
        for ($i = 0; $i < 9; $i++) {
            $n += $s['leaves'][$i] && $s['leaves'][$i]['wrap'] ? 1 : 0;
        }
        return $n;
    }

    /**
     * What the script brings at this tick of the day, never more at once than the level allows.
     *
     * @param array $s
     * @param array $cfg
     * @param array $scr
     */
    private static function arrive(array &$s, array $cfg, array $scr): void {
        $list = $scr[($s['day'] < $cfg['days'] ? $s['day'] : $cfg['days']) - 1][$s['lane']];
        $skipped = 0;
        for ($i = 0; $s['tod'] < $cfg['day'] && $i < count($list); $i++) {
            if ($s['ease'] >= 1 && $list[$i][1] <= self::STORM && !$skipped) {
                $skipped = 1;
                continue;
            }
            if ($list[$i][0] === $s['tod']) {
                $s['late'][] = [$list[$i][1], $list[$i][2]];
            }
        }
        while ($s['late'] && self::pressing($s) < $cfg['cap']) {
            $e = [0, $s['late'][0][0], $s['late'][0][1]];
            $wait = $s['late'][0][2] ?? 0;
            if ($wait && $s['tod'] - $cfg['day'] < $wait) {
                break;
            }
            if ($cfg['cap'] <= 2 && (($e[1] <= self::STORM && $s['clouds']) || ($e[1] > self::STORM && $s['cats']))) {
                break;
            }
            array_shift($s['late']);
            $kind = $e[1];
            if ($kind <= self::STORM) {
                $size = $kind === self::CLOUD ? 3 : 5;
                $best = -1;
                $where = [];
                for ($j = 0; $j + $size <= 9; $j++) {
                    $n = 0;
                    for ($k = 0; $k < 9; $k++) {
                        $n += $s['leaves'][$k] && self::BUDX[$k] >= $j && self::BUDX[$k] < $j + $size ? 1 : 0;
                    }
                    if ($n > $best) {
                        $best = $n;
                        $where = [$j];
                    } else if ($n === $best) {
                        $where[] = $j;
                    }
                }
                $c = ['id' => ++$s['ids'], 'kind' => $kind, 'hp' => $cfg['cloudhp'][$kind], 'age' => 0,
                    'a' => $where[$e[2] % count($where)], 'z' => $size, 'calm' => 0, 'shade' => 0];
                $s['clouds'][] = $c;
                $s['ev'][] = ['cloud', $c['id'], $kind];
            } else if ($kind === self::CAT || $kind === self::FATCAT) {
                $free = [];
                for ($j = 0; $j < 9; $j++) {
                    if ($s['leaves'][$j] && self::nearest($s, self::BUDX[$j]) === $j) {
                        $free[] = $j;
                    }
                }
                if ($free) {
                    $fat = $kind === self::FATCAT ? 1 : 0;
                    $cat = ['id' => ++$s['ids'], 'fat' => $fat, 'hp' => $fat ? 2 : 1, 'slot' => $free[$e[2] % count($free)],
                        'st' => 0, 'k' => 0];
                    $s['cats'][] = $cat;
                    $s['ev'][] = ['cat', $cat['id'], $cat['slot'], $cat['fat']];
                }
            } else if ($kind === self::THREADS) {
                $open = [];
                for ($j = 0; $j < 9; $j++) {
                    if ($s['leaves'][$j] && !$s['leaves'][$j]['wrap']) {
                        $open[] = $j;
                    }
                }
                if ($open) {
                    $slot = $open[$e[2] % count($open)];
                    $s['lassos'][] = ['slot' => $slot, 'k' => 0];
                    $s['ev'][] = ['lasso', $slot];
                }
            }
        }
    }

    /**
     * One thing the player did. What cannot be done is ignored.
     *
     * @param array $s
     * @param array $cfg
     * @param array $a [code, argument or null]
     */
    public static function act(array &$s, array $cfg, array $a): void {
        $code = (string) $a[0];
        $arg = $a[1] ?? null;
        if ($s['rate'] >= 12) {
            return;
        }
        $s['rate']++;
        $s['stats']['gestures']++;
        if ($s['stats']['first'] < 0 && $code !== 'w') {
            $s['stats']['first'] = $s['t'];
        }
        if ($code === 'c') {
            if ($arg !== null && $arg >= 0 && $arg < 9 && $s['leaves'][$arg] && $s['leaves'][$arg]['stored'] > 0) {
                $s['sugar'] += $s['leaves'][$arg]['stored'];
                $s['ev'][] = ['collect', $arg, $s['leaves'][$arg]['stored'], 0];
                $s['leaves'][$arg]['stored'] = 0;
                $s['leaves'][$arg]['full'] = 0;
                // In Sendero a touch gathers the sugar of the whole tree.
                for ($g = 0; !empty($cfg['gather']) && $g < 9; $g++) {
                    if ($s['leaves'][$g] && $s['leaves'][$g]['stored'] > 0) {
                        $s['sugar'] += $s['leaves'][$g]['stored'];
                        $s['ev'][] = ['collect', $g, $s['leaves'][$g]['stored'], 0];
                        $s['leaves'][$g]['stored'] = 0;
                        $s['leaves'][$g]['full'] = 0;
                    }
                }
            }
        } else if ($code === 'h') {
            $cost = self::leafcost($s);
            $bud = self::freebud($s);
            if ($bud < 0) {
                $s['ev'][] = ['nope', 'h', 0];
            } else if ($s['sugar'] < $cost) {
                $s['ev'][] = ['nope', 'h', $cost - $s['sugar']];
            } else {
                $s['leaves'][$bud] = self::leaf($s);
                self::spend($s, $cost);
                self::flags($s, $cfg);
                if (!$s['leaves'][$bud]['wet']) {
                    $half = $s['t'] * 2 < $cfg['days'] * $cfg['day'] + ($cfg['days'] - 1) * $cfg['night'] ? 0 : 1;
                    $s['stats']['dry'][$half]++;
                }
                $s['ev'][] = ['leaf', $bud, $s['leaves'][$bud]['wet']];
            }
        } else if ($code === 'r') {
            $cost = self::rootcost($s);
            if ($cost < 0) {
                $s['ev'][] = ['nope', 'r', 0];
            } else if ($s['sugar'] < $cost) {
                $s['ev'][] = ['nope', 'r', $cost - $s['sugar']];
            } else {
                $s['root']++;
                self::spend($s, $cost);
                $s['ev'][] = ['root', $s['root'], $s['root'] >= $s['water'] ? 1 : 0];
            }
        } else if ($code === 'b') {
            $cost = self::acorncost($s);
            if ($cost < 0 || $s['stage'] < 3) {
                $s['ev'][] = ['nope', 'b', 0];
            } else if ($s['sugar'] < $cost) {
                $s['ev'][] = ['nope', 'b', $cost - $s['sugar']];
            } else {
                $s['bought']++;
                $s['growing'][] = self::RIPEN;
                self::spend($s, $cost);
                $s['ev'][] = ['acorn', $s['bought']];
            }
        } else if ($code === 'n') {
            for ($i = 0; $i < count($s['clouds']); $i++) {
                if ($s['clouds'][$i]['id'] === $arg) {
                    $s['clouds'][$i]['hp']--;
                    $s['clouds'][$i]['calm'] = 0;
                    $c = $s['clouds'][$i];
                    if ($c['hp'] <= 0) {
                        $s['stats']['clear'][] = $c['age'] >= 60 ? $c['shade'] : 0;
                        array_splice($s['clouds'], $i, 1);
                        $s['ev'][] = ['cloudgone', $c['id'], 1];
                    } else {
                        $s['ev'][] = ['cloudhit', $c['id'], $c['hp']];
                    }
                    break;
                }
            }
        } else if ($code === 'o') {
            for ($i = 0; $i < count($s['cats']); $i++) {
                if ($s['cats'][$i]['id'] === $arg) {
                    $s['cats'][$i]['hp']--;
                    $cat = $s['cats'][$i];
                    if ($cat['hp'] <= 0) {
                        array_splice($s['cats'], $i, 1);
                        $s['ev'][] = ['catgone', $cat['id'], 1];
                    } else {
                        $s['ev'][] = ['cathit', $cat['id']];
                    }
                    break;
                }
            }
        } else if ($code === 'e') {
            if ($arg !== null && $arg >= 0 && $arg < 9 && $s['leaves'][$arg] && $s['leaves'][$arg]['wrap'] > 0) {
                $s['leaves'][$arg]['wrap']--;
                $s['ev'][] = [$s['leaves'][$arg]['wrap'] ? 'wraphit' : 'unwrap', $arg];
            }
        }
    }

    /**
     * One tick: what the player did in it, and then the world.
     *
     * @param array $s
     * @param array $actions [[code, argument], …]
     * @param array $scr
     */
    public static function step(array &$s, array $actions, array $scr): void {
        $cfg = self::levels()[$s['level']];
        $s['ev'] = [];
        if ($s['over']) {
            return;
        }
        if ($s['t'] % 10 === 0) {
            $s['rate'] = 0;
        }
        foreach ($actions as $a) {
            self::act($s, $cfg, $a);
        }

        // The hours.
        if (!$s['waiting']) {
            $s['tod']++;
        }
        $s['t']++;
        if ($s['tod'] === $cfg['day'] - $cfg['dusk']) {
            $s['ev'][] = ['dusk', self::nightcost($s)];
        }
        if ($s['tod'] === $cfg['day']) {
            if ($s['day'] >= $cfg['days'] && $s['ease'] < 2) {
                if ($s['ripe'] + count($s['growing']) >= 3 && $cfg['waits']) {
                    $s['waiting'] = 1;
                    $s['tod']--;
                } else {
                    $s['over'] = 2;
                    $s['cause'] = 'autumn';
                    $s['ev'][] = ['lose', 'autumn', $s['ripe']];
                    return;
                }
            } else {
                $s['cost'] = self::nightcost($s);
                $s['paid'] = 0;
                $s['hunger'] = 0;
                $s['had'] = $s['sugar'];
                $s['late'] = [];
                $cats = $cfg['nightcats'][($s['day'] < $cfg['days'] ? $s['day'] : $cfg['days']) - 1];
                for ($i = 0; $i < $cats; $i++) {
                    $s['late'][] = [self::CAT, $s['day'] * 7 + $i * 3, 15 + $i * 30];
                }
                $s['stats']['nights'][] = $s['sugar'] >= $s['cost'] ? 1 : 0;
                $s['ev'][] = ['night', $s['cost']];
            }
        }
        if ($s['tod'] >= $cfg['day'] + $cfg['night']) {
            $s['day']++;
            $s['tod'] = 0;
            $lane = 1;
            if ($s['lost'] >= 2 || $s['hungry'] > 0) {
                $lane = 0;
            } else if ($s['lost'] === 0 && $s['had'] >= 2 * $s['cost']) {
                $lane = 2;
            }
            if ($s['ease'] >= 1 && $lane > 0) {
                $lane--;
            }
            $s['lane'] = $lane;
            $s['lost'] = 0;
            $s['hungry'] = 0;
            for ($i = 0; $i < 9; $i++) {
                if ($s['leaves'][$i]) {
                    $s['leaves'][$i]['bites'] = 0;
                }
            }
            $w = $cfg['water'][($s['day'] < $cfg['days'] ? $s['day'] : $cfg['days']) - 1];
            $s['ev'][] = ['dawn', $s['day'], $lane];
            if ($w !== $s['water']) {
                $s['water'] = $w;
                $s['ev'][] = ['water', $w];
            }
            // In the first place the tree spends what was left in the jar on a new leaf at dawn.
            $sproutcost = self::leafcost($s);
            if (!empty($cfg['autoleaf']) && self::freebud($s) >= 0 && $s['sugar'] >= $sproutcost) {
                $sprout = self::freebud($s);
                $s['leaves'][$sprout] = self::leaf($s);
                self::spend($s, $sproutcost);
                self::flags($s, $cfg);
                $s['ev'][] = ['autoleaf', $sprout, $s['leaves'][$sprout]['wet']];
            }
        }
        $dark = $s['tod'] >= $cfg['day'];

        // The night spends what was kept.
        if ($dark && $s['paid'] < $s['cost']) {
            $into = $s['tod'] - $cfg['day'];
            if ($into * ($s['cost'] + 1) >= ($s['paid'] + 1) * $cfg['night']) {
                $s['paid']++;
                if ($s['sugar'] > 0) {
                    $s['sugar']--;
                    $s['ev'][] = ['nightpay', $s['sugar']];
                } else {
                    $s['hunger']++;
                    $s['hungry']++;
                    $s['ev'][] = ['hunger', $s['hunger']];
                    if ($s['hunger'] % 2 === 0) {
                        $newest = -1;
                        for ($i = 0; $i < 9; $i++) {
                            if ($s['leaves'][$i] && ($newest < 0 || $s['leaves'][$i]['born'] > $s['leaves'][$newest]['born'])) {
                                $newest = $i;
                            }
                        }
                        if ($newest >= 0 && !(($cfg['lastleaf'] || $s['ease'] >= 2) && self::alive($s) <= 1)) {
                            self::drop($s, $newest, 'night');
                        }
                    }
                }
            }
        }

        // What the script brings.
        if (!$s['waiting']) {
            self::arrive($s, $cfg, $scr);
        }

        // The clouds.
        for ($i = 0; $i < count($s['clouds']); $i++) {
            $s['clouds'][$i]['age']++;
            $s['clouds'][$i]['calm']++;
            $c = $s['clouds'][$i];
            if ($c['age'] === 60) {
                $s['ev'][] = ['shade', $c['id']];
            }
            if ($c['age'] > 60) {
                $s['clouds'][$i]['shade']++;
                $c['shade']++;
            }
            if ($c['kind'] === self::STORM && $c['calm'] >= 40 && $c['hp'] < $cfg['cloudhp'][self::STORM]) {
                $s['clouds'][$i]['hp'] = $cfg['cloudhp'][self::STORM];
                $s['clouds'][$i]['calm'] = 0;
                $s['ev'][] = ['cloudback', $c['id'], $cfg['cloudhp'][self::STORM]];
            }
            if ($c['age'] >= ($c['kind'] === self::STORM ? 240 : 140) || $dark) {
                if ($c['age'] >= 60) {
                    $s['stats']['clear'][] = $c['shade'];
                }
                array_splice($s['clouds'], $i, 1);
                $i--;
                $s['ev'][] = ['cloudgone', $c['id'], 0];
            }
        }

        // The lassos of thread.
        for ($i = 0; $i < count($s['lassos']); $i++) {
            $s['lassos'][$i]['k']++;
            if ($s['lassos'][$i]['k'] >= 20) {
                $slot = $s['lassos'][$i]['slot'];
                if ($s['leaves'][$slot]) {
                    $s['leaves'][$slot]['wrap'] = 2;
                    $s['ev'][] = ['wrap', $slot];
                }
                array_splice($s['lassos'], $i, 1);
                $i--;
            }
        }

        // The caterpillars.
        for ($i = 0; $i < count($s['cats']); $i++) {
            $s['cats'][$i]['k']++;
            $cat = $s['cats'][$i];
            if ($cat['st'] !== 2 && !$s['leaves'][$cat['slot']]) {
                $s['cats'][$i]['st'] = 2;
                $s['cats'][$i]['k'] = 0;
                $cat = $s['cats'][$i];
            }
            if ($cat['st'] === 0 && $cat['k'] >= ($s['steps'] ? 40 : 30)) {
                $s['cats'][$i]['st'] = 1;
                $s['cats'][$i]['k'] = 0;
                $s['ev'][] = ['catland', $cat['id'], $cat['slot']];
            } else if ($cat['st'] === 1 && $cat['k'] >= $cfg['bite']) {
                $s['cats'][$i]['k'] = 0;
                $slot = $cat['slot'];
                if ($s['leaves'][$slot]['bites'] >= 2 && ($s['bird'] > 0 || $s['ease'] >= 2)) {
                    $s['bird']--;
                    $s['stats']['saved']++;
                    array_splice($s['cats'], $i, 1);
                    $i--;
                    $s['ev'][] = ['catgone', $cat['id'], 2];
                    continue;
                }
                $s['leaves'][$slot]['bites']++;
                $s['ev'][] = ['bite', $cat['id'], $slot, $s['leaves'][$slot]['bites']];
                if ($s['leaves'][$slot]['bites'] >= 3) {
                    self::drop($s, $slot, 'cat');
                    $s['cats'][$i]['st'] = 2;
                    $s['cats'][$i]['k'] = 0;
                }
            } else if ($cat['st'] === 2 && $cat['k'] >= 40) {
                $next = self::nearest($s, self::BUDX[$cat['slot']]);
                if ($next < 0) {
                    array_splice($s['cats'], $i, 1);
                    $i--;
                    $s['ev'][] = ['catgone', $cat['id'], 0];
                } else {
                    $s['cats'][$i]['slot'] = $next;
                    $s['cats'][$i]['st'] = 1;
                    $s['cats'][$i]['k'] = 0;
                    $s['ev'][] = ['catland', $cat['id'], $next];
                }
            }
        }

        // The leaves make sugar: only with light, water and air.
        self::flags($s, $cfg);
        $every = $s['stage'] <= 2 ? $cfg['fast'] : $cfg['make'];
        for ($i = 0; $i < 9; $i++) {
            if (!$s['leaves'][$i]) {
                continue;
            }
            $leaf = &$s['leaves'][$i];
            if ($leaf['lit'] && $leaf['wet'] && !$leaf['wrap'] && $leaf['stored'] < self::KEEP) {
                $leaf['prog']++;
                if ($leaf['prog'] >= $every) {
                    $leaf['prog'] = 0;
                    $leaf['stored']++;
                    $s['made']++;
                    $s['ev'][] = ['sugar', $i, $leaf['stored']];
                }
            }
            $leaf['full'] = $leaf['stored'] >= self::KEEP ? $leaf['full'] + 1 : 0;
            unset($leaf);
        }

        // The creature picks a leaf that has been full for a while.
        if ($s['helper'] > 0) {
            $s['helper']--;
        } else {
            $pick = -1;
            for ($i = 0; $i < 9; $i++) {
                $leaf = $s['leaves'][$i];
                if ($leaf && $leaf['full'] >= $cfg['helperwait'] && ($pick < 0 || $leaf['full'] > $s['leaves'][$pick]['full'])) {
                    $pick = $i;
                }
            }
            if ($pick >= 0) {
                $s['sugar'] += $s['leaves'][$pick]['stored'];
                $s['ev'][] = ['collect', $pick, $s['leaves'][$pick]['stored'], 1];
                $s['leaves'][$pick]['stored'] = 0;
                $s['leaves'][$pick]['full'] = 0;
                $s['helper'] = $cfg['helper'];
            }
        }

        // The acorns ripen; the third one wins.
        for ($i = 0; $i < count($s['growing']); $i++) {
            $s['growing'][$i]--;
            if ($s['growing'][$i] <= 0) {
                array_splice($s['growing'], $i, 1);
                $i--;
                $s['ripe']++;
                $s['ev'][] = ['ripe', $s['ripe']];
            }
        }
        if ($s['ripe'] >= 3) {
            $s['over'] = 1;
            $s['stage'] = 5;
            $s['stats']['winday'] = $s['day'];
            $s['ev'][] = ['win', $s['day']];
            return;
        }
        if ($s['waiting'] && $s['ripe'] + count($s['growing']) < 3) {
            $s['waiting'] = 0;
        }

        // Nothing left.
        if (self::alive($s) === 0 && $s['sugar'] < self::leafcost($s) && $s['ease'] < 2) {
            $s['over'] = 2;
            $s['cause'] = $s['stats']['eaten'] > $s['stats']['fallen'] ? 'cats' : 'sugar';
            $s['ev'][] = ['lose', $s['cause'], $s['ripe']];
            return;
        }
        if (self::alive($s) === 0 && $s['ease'] >= 2 && $s['sugar'] < self::leafcost($s)) {
            $s['leaves'][0] = self::leaf($s);
            $s['ev'][] = ['leaf', 0, 1];
        }

        // How much is asking for the player at once.
        $urgent = count($s['cats']);
        foreach ($s['clouds'] as $c) {
            $urgent += $c['age'] >= 60 ? 1 : 0;
        }
        for ($j = 0; $j < 9; $j++) {
            $urgent += $s['leaves'][$j] && $s['leaves'][$j]['wrap'] ? 1 : 0;
        }
        $s['urgent'] = $urgent;
        if ($urgent > $s['stats']['most']) {
            $s['stats']['most'] = $urgent;
        }
    }

    /**
     * Whether a touch makes the world go on in «sin prisa»: picking sugar does not.
     *
     * @param string $code
     * @return bool
     */
    private static function advances(string $code): bool {
        return $code !== 'c';
    }

    /**
     * The log of a play, «31r;52c0;118h», as entries [tick, code, argument or null]. What does not read as an entry is
     * left out, as in the browser.
     *
     * @param string $text
     * @return array
     */
    public static function unpack(string $text): array {
        $out = [];
        foreach ($text === '' ? [] : explode(';', $text) as $part) {
            if (preg_match('/^(\d{1,7})([a-z])(\d{0,6})$/', $part, $m)) {
                $out[] = [(int) $m[1], $m[2], $m[3] === '' ? null : (int) $m[3]];
            }
        }
        return $out;
    }

    /**
     * Plays a log again from its seed and returns the final state.
     *
     * @param string $level
     * @param int $seed
     * @param string $log
     * @param array $opts first, ease and steps.
     * @return array
     */
    public static function replay(string $level, int $seed, string $log, array $opts = []): array {
        $scr = self::script($level, $seed);
        $s = self::start($level, $scr, $opts);
        $entries = self::unpack($log);
        $cfg = self::levels()[$level];
        $limit = ($cfg['days'] * ($cfg['day'] + $cfg['night']) + 600) * ((int) ($opts['ease'] ?? 0) >= 2 ? 4 : 1);
        if (!empty($opts['steps'])) {
            for ($i = 0; $i < count($entries) && !$s['over']; $i++) {
                if (self::advances($entries[$i][1])) {
                    self::step($s, [[$entries[$i][1], $entries[$i][2]]], $scr);
                    for ($k = 1; $k < 20 && !$s['over']; $k++) {
                        self::step($s, [], $scr);
                    }
                } else {
                    self::act($s, $cfg, [$entries[$i][1], $entries[$i][2]]);
                    $s['rate'] = 0;
                }
            }
            return $s;
        }
        $i = 0;
        while (!$s['over'] && $s['t'] < $limit) {
            $now = [];
            while ($i < count($entries) && $entries[$i][0] <= $s['t']) {
                $now[] = [$entries[$i][1], $entries[$i][2]];
                $i++;
            }
            self::step($s, $now, $scr);
        }
        return $s;
    }

    /**
     * What is kept of a play: the result and the three signals for the teacher (water, night and light).
     *
     * @param array $s
     * @return array
     */
    public static function result(array $s): array {
        $clear = $s['stats']['clear'];
        sort($clear);
        return [
            'v' => self::V, 'level' => $s['level'], 'won' => $s['over'] === 1 ? 1 : 0, 'cause' => $s['cause'],
            'acorns' => $s['ripe'], 'day' => $s['day'], 'ticks' => $s['t'],
            'eaten' => $s['stats']['eaten'], 'fallen' => $s['stats']['fallen'],
            'water' => $s['stats']['dry'], 'night' => $s['stats']['nights'],
            'light' => $clear ? $clear[intdiv(count($clear), 2)] : -1,
        ];
    }
}
