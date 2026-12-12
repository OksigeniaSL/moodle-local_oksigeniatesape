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
 * The rules of «Cinco mudas» (a monarch caterpillar eats, moults five times and makes its chrysalis before the days run
 * out), line by line as app/moltsim.js, so that the server plays a game again from its log and decides whether it was
 * won. Whole numbers only, one step a twentieth of a second, no clock and no chance during the game: the plant, the
 * leaves and the wasps come from a seed.
 *
 * The events of each step are kept as in the browser, though only the page draws them. The two must not drift apart:
 * tests/fixtures/moltsim/ has games that both play again (a test here and one in Node, tests/moltsim.test.js). A rule or
 * a number that changes changes V.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
final class moltsim {
    /** @var int The version of the rules. */
    public const V = 3;

    /** @var string[] The three places of the game. */
    public const NAMES = ['algodoncillo', 'avispas', 'cambiadas'];

    /** @var int The longest log of a game the server takes. */
    public const LOGMAX = 32000;

    /** @var int Steps a second. */
    public const TPS = 20;

    /** @var int Sub-pixels a pixel. */
    private const SUB = 16;

    /** @var int[] Where the caterpillar can crawl, in pixels: min x, max x, min y, max y. */
    private const CRAWL = [150, 1390, 110, 640];

    /** @var int[] Where it starts, in pixels. */
    private const START = [330, 470];

    /** @var int Steps a day. */
    private const DAY = 100;

    /** @var int[] Speed of each skin, in sub-pixels a step. */
    private const SPD = [80, 90, 100, 110, 120];

    /** @var int[] The mouth's reach of each skin, in pixels. */
    private const MOUTH = [12, 15, 18, 21, 24];

    /** @var int[] Steps a bite takes, each skin. */
    private const BITE = [10, 9, 8, 7, 6];

    /** @var int[] Bites until each skin is full. */
    private const CAP = [5, 7, 9, 11, 13];

    /** @var int[] What a bite adds to the weight, each skin (the first caterpillar weighs 1). */
    private const WT = [3, 8, 22, 50, 92];

    /** @var int A full skin slows it down to this many tenths. */
    private const TIGHT = 6;

    /** @var int Steps it has to stay still, full, before it moults. */
    private const STILL = 16;

    /** @var int Steps of a moult. */
    private const MOLT = 36;

    /** @var int Steps of the chrysalis. */
    private const CHRY = 40;

    /** @var int A leaf's radius, in pixels. */
    private const LEAFR = 34;

    /** @var int The bites a leaf has at least (and up to two more). */
    private const LEAFB = 3;

    /** @var int Leaves on the plant at once. */
    private const NLEAF = 5;

    /** @var int Places where leaves grow. */
    private const NSLOT = 14;

    /** @var int Steps until an eaten leaf grows again somewhere else. */
    private const REGROW = 40;

    /** @var int How near a twig it has to stop to hang its chrysalis, in pixels. */
    private const PERCH = 44;

    /** @var int Steps spitting out a leaf of another plant. */
    private const PUAJ = 250;

    /** @var int Steps the smell shows. */
    private const SMELL = 100;

    /** @var int Steps until it can smell again. */
    private const SMELLGAP = 160;

    /** @var int Steps more a caterpillar on its way to a twig, full in its last skin, may take when the days run out. */
    private const GRACE = 200;

    /** @var int Steps of warning before a wasp comes. */
    private const WARN = 40;

    /** @var int Steps a wasp stays. */
    private const WLIFE = 140;

    /** @var int A wasp's speed, in sub-pixels a step. */
    private const WSPD = 150;

    /** @var int How near a wasp stings, in pixels. */
    private const STING = 34;

    /** @var int Steps between one wasp and the next, at least. */
    private const WGAP = 240;

    /** @var int Steps between one wasp and the next, up to this many more. */
    private const WGAPR = 80;

    /** @var int Steps the caterpillar hangs from its silk after a sting. */
    private const DROP = 160;

    /** @var int A wasp that does not see the caterpillar gives up this many times faster. */
    private const LOST = 4;

    /** @var int Half the width of the ellipse of a big leaf that hides, in pixels (the drawn leaf, about 190 × 100). */
    private const COVERX = 95;

    /** @var int Half the height of the ellipse of a big leaf that hides, in pixels. */
    private const COVERY = 50;

    /**
     * The three places: days before the chrysalis has to be made, days the first time, whether wasps come and the per
     * mille of new leaves from other plants.
     *
     * @return array
     */
    public static function levels(): array {
        return [
            'algodoncillo' => ['days' => 14, 'first' => 14, 'wasps' => 0, 'wrongpm' => 0],
            'avispas' => ['days' => 17, 'first' => 17, 'wasps' => 1, 'wrongpm' => 0],
            'cambiadas' => ['days' => 16, 'first' => 16, 'wasps' => 0, 'wrongpm' => 450],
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
     * Whole square root.
     *
     * @param int $n
     * @return int
     */
    private static function isqrt(int $n): int {
        return $n > 0 ? (int) floor(sqrt($n)) : 0;
    }

    /**
     * The square of the distance between two points.
     *
     * @param int $ax
     * @param int $ay
     * @param int $bx
     * @param int $by
     * @return int
     */
    private static function dist2(int $ax, int $ay, int $bx, int $by): int {
        return ($ax - $bx) * ($ax - $bx) + ($ay - $by) * ($ay - $by);
    }

    /**
     * The plant: where leaves grow (slots), the big leaves that hide (covers, [x, y, half-width, half-height]) and the
     * two twigs (perches), in pixels.
     *
     * @param string $level
     * @param int $seed
     * @return array level, seed, r, slots, covers, perches.
     */
    public static function course(string $level, int $seed): array {
        $cfg = self::levels()[$level];
        $c = ['level' => $level, 'seed' => $seed, 'r' => $seed & 0x7fffffff, 'slots' => [], 'covers' => [], 'perches' => []];
        self::pick($c, 7);
        $c['perches'][] = [250 + self::pick($c, 220), 150 + self::pick($c, 70)];
        $c['perches'][] = [1010 + self::pick($c, 260), 150 + self::pick($c, 70)];
        if ($cfg['wasps']) {
            for ($k = 0; $k < 200 && count($c['covers']) < 3; $k++) {
                $x = 300 + intdiv(count($c['covers']) * 1000, 3) + self::pick($c, 200);
                $y = 300 + self::pick($c, 250);
                $ok = 1;
                foreach ($c['perches'] as $p) {
                    if (self::dist2($x, $y, $p[0], $p[1]) < 170 * 170) {
                        $ok = 0;
                    }
                }
                if ($ok) {
                    $c['covers'][] = [$x, $y, self::COVERX, self::COVERY];
                }
            }
        }
        for ($k = 0; $k < 600 && count($c['slots']) < self::NSLOT; $k++) {
            $x = 220 + self::pick($c, 1120);
            $y = 140 + self::pick($c, 480);
            $ok = 1;
            foreach ($c['slots'] as $sl) {
                if (self::dist2($x, $y, $sl[0], $sl[1]) < 118 * 118) {
                    $ok = 0;
                }
            }
            foreach ($c['covers'] as $cv) {
                if (self::dist2($x, $y, $cv[0], $cv[1]) < ($cv[2] + 30) * ($cv[2] + 30)) {
                    $ok = 0;
                }
            }
            foreach ($c['perches'] as $p) {
                if (self::dist2($x, $y, $p[0], $p[1]) < 90 * 90) {
                    $ok = 0;
                }
            }
            if ($ok) {
                $c['slots'][] = [$x, $y];
            }
        }
        return $c;
    }

    /**
     * A new leaf on slot j: [id, x, y, bites, kind (0 milkweed, 1 another plant), known, slot].
     *
     * @param array $s
     * @param array $c
     * @param int $j
     * @param array $cfg
     */
    private static function grow(array &$s, array $c, int $j, array $cfg): void {
        $k = 0;
        $good = 0;
        foreach ($s['leaves'] as $l) {
            if ($l[4] === 0) {
                $good++;
            }
        }
        $r = self::pick($s, 1000);
        if ($cfg['wrongpm'] > 0 && $r < $cfg['wrongpm'] && $good >= 3) {
            $k = 1;
        }
        $known = $k === 1 && $s['smellto'] > $s['t'] ? 1 : 0;
        $s['leaves'][] = [$s['nextid'], $c['slots'][$j][0], $c['slots'][$j][1], self::LEAFB + self::pick($s, 3), $k, $known, $j];
        $s['ev'][] = ['brota', $s['nextid']];
        $s['nextid']++;
    }

    /**
     * Whether no leaf grows on slot j.
     *
     * @param array $s
     * @param int $j
     * @return bool
     */
    private static function slotfree(array $s, int $j): bool {
        foreach ($s['leaves'] as $l) {
            if ($l[6] === $j) {
                return false;
            }
        }
        return true;
    }

    /**
     * The state at the start.
     *
     * @param string $level
     * @param array $c
     * @param array $opts first (the first time at this place), ease (0, 1 or 2: losses in a row), steps («Sin prisa»).
     * @return array
     */
    public static function start(string $level, array $c, array $opts = []): array {
        $cfg = self::levels()[$level];
        $first = !empty($opts['first']) ? 1 : 0;
        $ease = (int) ($opts['ease'] ?? 0);
        $s = [
            'level' => $level, 't' => 0, 'x' => self::START[0] * self::SUB, 'y' => self::START[1] * self::SUB,
            'tx' => self::START[0], 'ty' => self::START[1], 'r' => ($c['seed'] * 7 + 3) & 0x7fffffff,
            'inst' => 0, 'eaten' => 0, 'w' => 1, 'full' => 0, 'bt' => 0, 'bl' => 0, 'still' => 0, 'molt' => 0,
            'chry' => 0, 'drop' => 0, 'puaj' => 0, 'moving' => 0, 'leaves' => [], 'nextid' => 1, 'sprouts' => [],
            'wasp' => [], 'nextwasp' => 0, 'warn' => [], 'stings' => 0, 'puajs' => 0, 'smells' => 0, 'smellnext' => 0,
            'smellto' => -1, 'smellfirst' => -1, 'molts' => 0, 'hidmolts' => 0, 'bites' => 0, 'seek' => 0, 'over' => 0,
            'won' => 0, 'day' => 0, 'ev' => [], 'steps' => !empty($opts['steps']) ? 1 : 0, 'busy' => 0, 'refused' => 0,
            'refusals' => 0, 'queued' => 0, 'walk' => 0, 'eat' => 0, 'grace' => 0, 'first' => $first,
            'ease' => $ease > 2 ? 2 : $ease, 'mercy' => 0,
            'end' => ($first ? $cfg['first'] : $cfg['days']) * self::DAY,
        ];
        if ($s['ease'] >= 1) {
            $s['end'] += 2 * self::DAY;
        }
        if ($cfg['wasps']) {
            $s['nextwasp'] = 140;
        }
        $n = 0;
        for ($j = 0; $j < count($c['slots']) && $n < self::NLEAF; $j++) {
            if (self::dist2($c['slots'][$j][0], $c['slots'][$j][1], self::START[0], self::START[1]) >= 150 * 150) {
                self::grow($s, $c, $j, $cfg);
                $n++;
            }
        }
        $s['ev'] = [];
        return $s;
    }

    /**
     * Whether a point, in pixels, is inside a big leaf, its ellipse shrunk by m pixels.
     *
     * @param array $cv
     * @param int $x
     * @param int $y
     * @param int $m
     * @return bool
     */
    private static function incover(array $cv, int $x, int $y, int $m): bool {
        $rx = $cv[2] - $m;
        $ry = $cv[3] - $m;
        $dx = $x - $cv[0];
        $dy = $y - $cv[1];
        return $dx * $dx * $ry * $ry + $dy * $dy * $rx * $rx <= $rx * $rx * $ry * $ry;
    }

    /**
     * Whether the caterpillar is under a big leaf.
     *
     * @param array $s
     * @param array $c
     * @return bool
     */
    private static function hidden(array $s, array $c): bool {
        $hx = intdiv($s['x'], self::SUB);
        $hy = intdiv($s['y'], self::SUB);
        foreach ($c['covers'] as $cv) {
            if (self::incover($cv, $hx, $hy, 0)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Whether it is at a twig.
     *
     * @param array $s
     * @param array $c
     * @return bool
     */
    private static function atperch(array $s, array $c): bool {
        $hx = intdiv($s['x'], self::SUB);
        $hy = intdiv($s['y'], self::SUB);
        foreach ($c['perches'] as $p) {
            if (self::dist2($hx, $hy, $p[0], $p[1]) <= self::PERCH * self::PERCH) {
                return true;
            }
        }
        return false;
    }

    /**
     * What a touch does: ['g', x, y] crawl there ('f' is the same, from «Sin prisa»); ['q'] stop where it is; ['o']
     * smell; ['s'] «Sin prisa» switched on or off in the middle of a game. Any touch wakes the world of «Sin prisa».
     *
     * @param array $s
     * @param array $a
     */
    private static function act(array &$s, array $a): void {
        $w = $a[0];
        $s['busy'] = 1;
        if ($w === 's') {
            $s['steps'] = $s['steps'] ? 0 : 1;
        }
        if ($w === 'g' || $w === 'f') {
            $x = $a[1];
            $y = $a[2];
            $s['tx'] = $x < self::CRAWL[0] ? self::CRAWL[0] : ($x > self::CRAWL[1] ? self::CRAWL[1] : $x);
            $s['ty'] = $y < self::CRAWL[2] ? self::CRAWL[2] : ($y > self::CRAWL[3] ? self::CRAWL[3] : $y);
            // While it moults or hangs from its silk it cannot go: the touch waits, and it goes there after.
            $s['queued'] = $s['molt'] > 0 || $s['drop'] > 0 ? 1 : 0;
        }
        if ($w === 'q') {
            $s['tx'] = intdiv($s['x'], self::SUB);
            $s['ty'] = intdiv($s['y'], self::SUB);
        }
        if ($w === 'o' && self::levels()[$s['level']]['wrongpm'] > 0 && $s['t'] >= $s['smellnext']) {
            $s['smellto'] = $s['t'] + self::SMELL;
            $s['smellnext'] = $s['t'] + self::SMELLGAP;
            $s['smells']++;
            if ($s['smellfirst'] < 0 && $s['puajs'] === 0) {
                $s['smellfirst'] = $s['t'];
            }
            foreach ($s['leaves'] as $i => $l) {
                if ($l[4] === 1) {
                    $s['leaves'][$i][5] = 1;
                }
            }
            $s['ev'][] = ['olfato'];
        }
    }

    /**
     * In «Sin prisa», whether the world is waiting for a touch: the days only go by while the caterpillar does
     * something, or while a wasp (or its warning) is about: a caterpillar hidden and still under a big leaf waits for
     * the wasp to give up, and the wasp does not wait for it.
     *
     * @param array $s
     * @return bool
     */
    public static function waiting(array $s): bool {
        return $s['steps'] === 1 && !$s['busy'] && !$s['over'] && !$s['wasp'] && !$s['warn'];
    }

    /**
     * The nearest leaf it can eat within reach of its mouth, or -1.
     *
     * @param array $s
     * @return int
     */
    private static function reachable(array $s): int {
        $best = -1;
        $bd = 0;
        $reach = (self::LEAFR + self::MOUTH[$s['inst']]) * self::SUB;
        foreach ($s['leaves'] as $i => $l) {
            if ($l[3] <= 0 || ($l[4] === 1 && $l[5] === 1)) {
                continue;
            }
            $ld = self::dist2($l[1] * self::SUB, $l[2] * self::SUB, $s['x'], $s['y']);
            if ($ld <= $reach * $reach && ($best < 0 || $ld < $bd)) {
                $best = $i;
                $bd = $ld;
            }
        }
        return $best;
    }

    /**
     * Whether the caterpillar is doing something: on its way, eating, about to moult or moulting, hanging from its silk,
     * spitting, making its chrysalis.
     *
     * @param array $s
     * @param array $c
     * @return bool
     */
    private static function busy(array $s, array $c): bool {
        if ($s['molt'] > 0 || $s['chry'] > 0 || $s['drop'] > 0 || $s['puaj'] > 0) {
            return true;
        }
        if ($s['x'] !== $s['tx'] * self::SUB || $s['y'] !== $s['ty'] * self::SUB) {
            return true;
        }
        if ($s['full']) {
            return $s['inst'] < 4 || self::atperch($s, $c);
        }
        return self::reachable($s) >= 0;
    }

    /**
     * Whether the touch it goes to is at a twig.
     *
     * @param array $s
     * @param array $c
     * @return bool
     */
    private static function aimsperch(array $s, array $c): bool {
        foreach ($c['perches'] as $p) {
            if (self::dist2($s['tx'], $s['ty'], $p[0], $p[1]) <= self::PERCH * self::PERCH) {
                return true;
            }
        }
        return false;
    }

    /**
     * Next to a leaf of another plant it already knows: it turns its head away, once a stop. On its way (going), only
     * for the leaf it was sent to, and it stops there.
     *
     * @param array $s
     * @param bool $going
     */
    private static function refuse(array &$s, bool $going): void {
        $reach = (self::LEAFR + self::MOUTH[$s['inst']]) * self::SUB;
        foreach ($s['leaves'] as $l) {
            $near = self::dist2($l[1] * self::SUB, $l[2] * self::SUB, $s['x'], $s['y']) <= $reach * $reach;
            $sent = self::dist2($l[1], $l[2], $s['tx'], $s['ty']) <= self::LEAFR * self::LEAFR;
            if ($l[4] === 1 && $l[5] === 1 && $s['refused'] !== $l[0] && $near && (!$going || $sent)) {
                $s['refused'] = $l[0];
                $s['refusals']++;
                $s['ev'][] = ['rechaza', $l[0]];
                if ($going) {
                    $s['tx'] = intdiv($s['x'], self::SUB);
                    $s['ty'] = intdiv($s['y'], self::SUB);
                }
                return;
            }
        }
    }

    /**
     * The wasp: comes after its warning, goes for the caterpillar it sees, wanders when it does not, and leaves.
     *
     * @param array $s
     * @param array $c
     */
    private static function wasps(array &$s, array $c): void {
        if (!$s['wasp'] && !$s['warn'] && $s['t'] === $s['nextwasp'] - self::WARN) {
            $side = self::pick($s, 3);
            if ($side === 0) {
                $x = -40;
                $y = 180 + self::pick($s, 400);
            } else if ($side === 1) {
                $x = 1480;
                $y = 180 + self::pick($s, 400);
            } else {
                $x = 300 + self::pick($s, 840);
                $y = -40;
            }
            $s['warn'] = [$x, $y];
            $s['ev'][] = ['aviso', $x, $y];
        }
        if (!$s['wasp'] && $s['warn'] && $s['t'] >= $s['nextwasp']) {
            $s['wasp'] = [$s['warn'][0] * self::SUB, $s['warn'][1] * self::SUB, self::WLIFE, 720, 400, 0];
            $s['warn'] = [];
            $s['ev'][] = ['avispa'];
        }
        if (!$s['wasp']) {
            return;
        }
        $unseen = $s['drop'] > 0 || $s['chry'] > 0 || self::hidden($s, $c);
        $s['wasp'][2] -= $unseen ? self::LOST : 1;
        if (!$unseen) {
            $tx = $s['x'];
            $ty = $s['y'];
        } else {
            $s['wasp'][5]--;
            if ($s['wasp'][5] <= 0) {
                $s['wasp'][3] = 200 + self::pick($s, 1040);
                $s['wasp'][4] = 120 + self::pick($s, 480);
                $s['wasp'][5] = 24;
            }
            $tx = $s['wasp'][3] * self::SUB;
            $ty = $s['wasp'][4] * self::SUB;
        }
        $dx = $tx - $s['wasp'][0];
        $dy = $ty - $s['wasp'][1];
        $d = self::isqrt($dx * $dx + $dy * $dy);
        $sp = self::WSPD - ($s['ease'] >= 1 ? 24 : 0);
        if ($d <= $sp) {
            $s['wasp'][0] = $tx;
            $s['wasp'][1] = $ty;
        } else {
            $s['wasp'][0] += intdiv($dx * $sp, $d);
            $s['wasp'][1] += intdiv($dy * $sp, $d);
        }
        $sting = self::STING * self::SUB;
        if (!$unseen && self::dist2($s['wasp'][0], $s['wasp'][1], $s['x'], $s['y']) <= $sting * $sting) {
            $s['drop'] = self::DROP;
            if ($s['molt'] > 0) {
                $s['molt'] = 0;
            }
            $s['still'] = 0;
            $s['stings']++;
            $s['ev'][] = ['pica'];
            $s['wasp'] = [];
            $s['nextwasp'] = $s['t'] + self::WGAP + self::pick($s, self::WGAPR) + ($s['ease'] >= 1 ? 60 : 0);
            return;
        }
        if ($s['wasp'][2] <= 0) {
            $s['ev'][] = ['escapa'];
            $s['wasp'] = [];
            $s['nextwasp'] = $s['t'] + self::WGAP + self::pick($s, self::WGAPR) + ($s['ease'] >= 1 ? 60 : 0);
        }
    }

    /**
     * One step: what was touched in it, then the world.
     *
     * @param array $s
     * @param array $actions
     * @param array $c
     */
    public static function step(array &$s, array $actions, array $c): void {
        $cfg = self::levels()[$s['level']];
        $s['ev'] = [];
        if ($s['over']) {
            return;
        }
        foreach ($actions as $a) {
            self::act($s, $a);
        }
        if (self::waiting($s)) {
            return;
        }
        $s['t']++;
        if ($s['t'] % self::DAY === 0) {
            $s['ev'][] = ['dia', intdiv($s['t'], self::DAY)];
        }
        if ($s['drop'] > 0) {
            $s['drop']--;
            if ($s['drop'] === 0) {
                $s['ev'][] = ['vuelve'];
                if (!$s['queued']) {
                    $s['tx'] = intdiv($s['x'], self::SUB);
                    $s['ty'] = intdiv($s['y'], self::SUB);
                }
                $s['queued'] = 0;
            }
        } else if ($s['puaj'] > 0) {
            $s['puaj']--;
        } else if ($s['chry'] > 0) {
            $s['chry']--;
            if ($s['chry'] === 0) {
                $s['won'] = 1;
                $s['over'] = 1;
                $s['day'] = intdiv($s['t'], self::DAY) + 1;
                $s['ev'][] = ['gana'];
                return;
            }
        } else if ($s['molt'] > 0) {
            $s['molt']--;
            if ($s['molt'] === 0) {
                $s['inst']++;
                $s['eaten'] = 0;
                $s['full'] = 0;
                $s['molts']++;
                $s['still'] = 0;
                if (!$s['queued']) {
                    $s['tx'] = intdiv($s['x'], self::SUB);
                    $s['ty'] = intdiv($s['y'], self::SUB);
                }
                $s['queued'] = 0;
                $s['ev'][] = ['muda', $s['inst']];
            }
        } else {
            self::crawl($s, $c);
        }
        self::sprout($s, $c, $cfg);
        if ($cfg['wasps']) {
            self::wasps($s, $c);
        }
        if ($s['t'] >= $s['end'] && !$s['won'] && $s['chry'] === 0) {
            if ($s['full'] && $s['inst'] === 4 && $s['t'] < $s['end'] + self::GRACE && self::aimsperch($s, $c)) {
                // On its way to a twig when the days run out: it may still arrive.
                if (!$s['grace']) {
                    $s['grace'] = 1;
                    $s['ev'][] = ['llega'];
                }
            } else if ($s['ease'] >= 2) {
                if (!$s['mercy']) {
                    $s['mercy'] = 1;
                    $s['ev'][] = ['espera'];
                }
            } else {
                $s['over'] = 1;
                $s['ev'][] = ['pierde'];
            }
        }
        $s['busy'] = self::busy($s, $c) ? 1 : 0;
    }

    /**
     * The caterpillar crawls towards the touch, starts its moult or its chrysalis when it is full and still, and eats
     * the nearest leaf it can reach.
     *
     * @param array $s
     * @param array $c
     */
    private static function crawl(array &$s, array $c): void {
        $dx = $s['tx'] * self::SUB - $s['x'];
        $dy = $s['ty'] * self::SUB - $s['y'];
        $d = self::isqrt($dx * $dx + $dy * $dy);
        $sp = self::SPD[$s['inst']];
        if ($s['full']) {
            $sp = intdiv($sp * self::TIGHT, 10);
        }
        if ($d <= $sp) {
            $s['moving'] = $d > 0 ? 1 : 0;
            $s['x'] = $s['tx'] * self::SUB;
            $s['y'] = $s['ty'] * self::SUB;
        } else {
            $s['moving'] = 1;
            $s['x'] += intdiv($dx * $sp, $d);
            $s['y'] += intdiv($dy * $sp, $d);
        }
        if ($s['moving']) {
            $s['still'] = 0;
        } else {
            $s['still']++;
        }
        if ($s['full'] && $s['still'] >= self::STILL) {
            if ($s['inst'] < 4) {
                // A moult counts as hidden when it starts under a big leaf: it cannot move until it ends.
                if (self::hidden($s, $c)) {
                    $s['hidmolts']++;
                }
                $s['molt'] = self::MOLT;
                $s['ev'][] = ['quieta'];
            } else if (self::atperch($s, $c)) {
                $s['chry'] = self::CHRY;
                $s['ev'][] = ['cri'];
            } else if ($s['still'] === self::STILL) {
                $s['seek']++;
                $s['ev'][] = ['busca'];
            }
        }
        if ($s['moving']) {
            $s['refused'] = 0;
            $s['walk']++;
            // Sent to a leaf of another plant it already knows: it stops as soon as it reaches it, and turns away.
            self::refuse($s, true);
        }
        if ($s['full']) {
            return;
        }
        $best = self::reachable($s);
        if ($best < 0) {
            $s['bl'] = 0;
            $s['bt'] = 0;
            if (!$s['moving']) {
                self::refuse($s, false);
            }
            return;
        }
        $l = $s['leaves'][$best];
        if ($s['bl'] !== $l[0]) {
            $s['bl'] = $l[0];
            $s['bt'] = 0;
        }
        $s['bt']++;
        $s['eat']++;
        if ($s['bt'] < self::BITE[$s['inst']]) {
            return;
        }
        $s['bt'] = 0;
        if ($l[4] === 1) {
            $s['leaves'][$best][5] = 1;
            $s['refused'] = $l[0];
            $s['puaj'] = self::PUAJ;
            $s['puajs']++;
            $s['ev'][] = ['puaj', $l[0]];
            return;
        }
        $s['leaves'][$best][3]--;
        $s['eaten']++;
        $s['bites']++;
        $s['w'] += self::WT[$s['inst']];
        $s['ev'][] = ['bocado', $l[0]];
        if ($s['leaves'][$best][3] === 0) {
            $s['ev'][] = ['comida', $l[0]];
            array_splice($s['leaves'], $best, 1);
            $s['sprouts'][] = $s['t'] + self::REGROW;
            $s['bl'] = 0;
        }
        if ($s['eaten'] >= self::CAP[$s['inst']]) {
            $s['full'] = 1;
            $s['still'] = 0;
            $s['ev'][] = ['llena', $s['inst']];
        }
    }

    /**
     * Leaves grow again somewhere else on the plant.
     *
     * @param array $s
     * @param array $c
     * @param array $cfg
     */
    private static function sprout(array &$s, array $c, array $cfg): void {
        for ($i = 0; $i < count($s['sprouts']); $i++) {
            if ($s['sprouts'][$i] > $s['t']) {
                continue;
            }
            $j = -1;
            for ($k = 0; $k < self::NSLOT && $j < 0; $k++) {
                $tryj = self::pick($s, count($c['slots']));
                $hx = intdiv($s['x'], self::SUB);
                $hy = intdiv($s['y'], self::SUB);
                $far = self::dist2($c['slots'][$tryj][0], $c['slots'][$tryj][1], $hx, $hy) >= 140 * 140;
                if (self::slotfree($s, $tryj) && $far) {
                    $j = $tryj;
                }
            }
            if ($j >= 0) {
                self::grow($s, $c, $j, $cfg);
                array_splice($s['sprouts'], $i, 1);
                $i--;
            } else {
                $s['sprouts'][$i] = $s['t'] + 10;
            }
        }
    }

    /**
     * «12g700.400;15f720.410;30o;40q;50s» into [[12, 'g', 700, 400], [15, 'f', 720, 410], [30, 'o'], [40, 'q'], [50, 's']].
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
            if (!preg_match('/^(\d+)([gofqs])(?:(\d+)\.(\d+))?$/', $part, $m)) {
                continue;
            }
            $e = [(int) $m[1], $m[2]];
            if ($m[2] === 'g' || $m[2] === 'f') {
                if (!isset($m[3]) || $m[3] === '') {
                    continue;
                }
                $e[] = (int) $m[3];
                $e[] = (int) $m[4];
            }
            $out[] = $e;
        }
        return $out;
    }

    /**
     * The server's way: the weeks again from the seed and the log, with at most 14 touches in a second.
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
     * What the server keeps of a game.
     *
     * @param array $s
     * @return array
     */
    public static function result(array $s): array {
        return [
            'won' => $s['won'], 'day' => $s['day'], 'w' => $s['w'], 'inst' => $s['inst'], 'molts' => $s['molts'],
            'bites' => $s['bites'], 'stings' => $s['stings'], 'hidmolts' => $s['hidmolts'], 'puajs' => $s['puajs'],
            'refusals' => $s['refusals'], 'smells' => $s['smells'], 'smellfirst' => $s['smellfirst'], 'seek' => $s['seek'],
            'walk' => $s['walk'], 'eat' => $s['eat'], 't' => $s['t'],
        ];
    }
}
