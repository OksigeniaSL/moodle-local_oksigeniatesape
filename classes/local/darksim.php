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
 * The rules of «A oscuras» (the bat hunts moths in the dark with its echo), line by line as app/darksim.js, so that
 * the server plays a night again from its log and decides whether it was won. Whole numbers only, one step a twentieth
 * of a second, no clock and no chance during the night: the forest and the moths come from a seed.
 *
 * What the page only draws is left out here: the echoes that come back and the events of each step. They change
 * nothing of the state. The two must not drift apart: tests/fixtures/darksim/ has nights that both play again (a test
 * here and one in Node, tests/darksim.test.js). A rule or a number that changes changes V.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
final class darksim {
    /** @var int The version of the rules. */
    public const V = 5;

    /** @var string[] The three places of the night, in order. */
    public const NAMES = ['bosque', 'cueva', 'marana'];

    /** @var int The longest log of a night the server takes (about 14 touches a second for a long night). */
    public const LOGMAX = 32000;

    /** @var int Steps a second. */
    public const TPS = 20;

    /** @var int Sub-pixels a pixel. */
    private const SUB = 16;

    /** @var int[] Where the bat can fly, in pixels: min x, max x, min y, max y. */
    private const FLY = [40, 1400, 60, 650];

    /** @var int[] Where moths flutter, in pixels: min x, max x, min y, max y. */
    private const FLUTTER = [100, 1340, 90, 600];

    /** @var int[] Where the bat starts, in pixels. */
    private const START = [220, 380];

    /** @var int The bat's top speed, in sub-pixels a step. */
    private const VMAX = 240;

    /** @var int How fast the bat turns, in sub-pixels a step, each step. */
    private const ACC = 30;

    /** @var int The radius where the bat slows down to arrive, in pixels. */
    private const ARRIVE = 24;

    /** @var int The bat's own radius for knocks, in pixels. */
    private const BATR = 16;

    /** @var int Pixels the sound goes in a step. */
    private const SOUND = 60;

    /** @var int How far a ring of sound lives, in pixels. */
    private const RINGMAX = 1700;

    /** @var int Steps between two shouts, at least. */
    private const SHOUTGAP = 3;

    /** @var int Steps without steering after a knock. */
    private const STUN = 14;

    /** @var int Steps without steering tangled in wool. */
    private const TANGLE = 30;

    /** @var int Steps after a knock's stun in which it cannot knock again. */
    private const KNOCKCOOL = 8;

    /** @var int Steps the nose shows the wool. */
    private const SMELL = 100;

    /** @var int Steps until the nose can smell again. */
    private const SMELLGAP = 160;

    /** @var int Steps a moth that hears drops. */
    private const DIVE = 18;

    /** @var int Steps a moth that hears takes to react before it drops. */
    private const ALERT = 3;

    /** @var int How far (px) moths keep from branches, rocks and wool, beyond the obstacle's own radius. */
    private const KEEP = 40;

    /** @var int[] The radius at the tip of each kind of obstacle (px), by kind: they get thinner, as the pieces do. */
    private const TIP = [0, 0, 5, 4, 6, 8];

    /** @var int The dinner of the third night in a row, when the creature helps from the start. */
    private const EASYQUOTA = 3;

    /** @var int Sub-pixels a step a moth that hears drops. */
    private const DIVESPEED = 220;

    /** @var int[][] Sixteen directions, cos and sin times 1000. */
    private const DIRS = [[1000, 0], [924, 383], [707, 707], [383, 924], [0, 1000], [-383, 924], [-707, 707],
        [-924, 383], [-1000, 0], [-924, -383], [-707, -707], [-383, -924], [0, -1000], [383, -924], [707, -707],
        [924, -383]];

    /** @var int[] The flutter of a moth, up and down, in sub-pixels a step. */
    private const BOB = [0, 10, 16, 10, 0, -10, -16, -10];

    /**
     * The three levels, as LEVELS in darksim.js.
     *
     * @return array
     */
    public static function levels(): array {
        return [
            'bosque' => ['night' => 1400, 'quota' => 8, 'maxm' => 2, 'spd' => 8, 'catch' => 44, 'hearpm' => 0,
                'hear' => 0, 'respawn' => 24, 'wool' => 0, 'moon' => 1, 'first' => [1500, 6, 6, 52]],
            'cueva' => ['night' => 1500, 'quota' => 7, 'maxm' => 2, 'spd' => 9, 'catch' => 42, 'hearpm' => 400,
                'hear' => 180, 'respawn' => 24, 'wool' => 0, 'moon' => 0, 'first' => [1500, 7, 9, 42]],
            'marana' => ['night' => 1500, 'quota' => 6, 'maxm' => 2, 'spd' => 9, 'catch' => 42, 'hearpm' => 0,
                'hear' => 0, 'respawn' => 24, 'wool' => 4, 'moon' => 1, 'inwool' => 500, 'first' => [1500, 6, 9, 42]],
        ];
    }

    /**
     * The generator: the same 31 bits as rnd() in darksim.js (Math.imul and the mask).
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
     * The forest: its obstacles, each [x1, y1, x2, y2, radius, kind], in pixels, and the trunks behind (deco).
     *
     * @param string $level
     * @param int $seed
     * @return array level, seed, r, obst, deco.
     */
    public static function course(string $level, int $seed): array {
        $cfg = self::levels()[$level];
        $c = ['level' => $level, 'seed' => $seed, 'r' => $seed & 0x7fffffff, 'obst' => [], 'deco' => []];
        self::pick($c, 7);
        if ($level === 'cueva') {
            for ($i = 0; $i < 6; $i++) {
                $x = 330 + $i * 180 + self::pick($c, 90);
                $len = 200 + self::pick($c, 180);
                $c['obst'][] = [$x, -20, $x, $len, 24, 3];
            }
            for ($i = 0; $i < 4; $i++) {
                $x = 420 + $i * 250 + self::pick($c, 80);
                $len = 220 + self::pick($c, 130);
                $c['obst'][] = [$x, 830, $x, 810 - $len, 28, 3];
            }
            return $c;
        }
        $trunks = $level === 'marana' ? 4 : 5;
        $gap = intdiv(1060, $trunks);
        for ($i = 0; $i < $trunks; $i++) {
            $c['deco'][] = 360 + $i * $gap + self::pick($c, intdiv($gap, 3));
        }
        for ($i = 0; $i < $trunks; $i++) {
            $nb = self::pick($c, 3) === 0 ? 2 : 1;
            for ($b = 0; $b < $nb; $b++) {
                $y = 150 + self::pick($c, 380);
                $len = 130 + self::pick($c, 110);
                $dir = self::pick($c, 2) === 0 ? -1 : 1;
                $c['obst'][] = [$c['deco'][$i], $y, $c['deco'][$i] + $dir * $len, $y - 50 + self::pick($c, 40), 12, 2];
            }
        }
        for ($i = 0; $i < 2; $i++) {
            $x = 300 + $i * 560 + self::pick($c, 300);
            $c['obst'][] = [$x, -20, $x + self::pick($c, 40) - 20, 140 + self::pick($c, 160), 10, 5];
        }
        for ($i = 0; $i < $cfg['wool']; $i++) {
            $a = $i % ($trunks - 1);
            $y1 = (intdiv($i, $trunks - 1) % 2 === 0 ? 130 : 370) + self::pick($c, 200);
            $y2 = $y1 - 90 + self::pick($c, 180);
            if ($y2 < 110) {
                $y2 = 110;
            }
            if ($y2 > 590) {
                $y2 = 590;
            }
            $c['obst'][] = [$c['deco'][$a] + 24, $y1, $c['deco'][$a + 1] - 24, $y2, 6, 4];
        }
        return $c;
    }

    /**
     * The state at the start.
     *
     * @param string $level
     * @param array $c The forest.
     * @param array $opts first, ease, steps.
     * @return array
     */
    public static function start(string $level, array $c, array $opts = []): array {
        $cfg = self::levels()[$level];
        $first = !empty($opts['first']) ? 1 : 0;
        $ease = (int) ($opts['ease'] ?? 0);
        $s = [
            'level' => $level, 't' => 0, 'x' => self::START[0] * self::SUB, 'y' => self::START[1] * self::SUB,
            'vx' => 0, 'vy' => 0, 'tx' => self::START[0] + 200, 'ty' => self::START[1],
            'r' => ($c['seed'] * 7 + 3) & 0x7fffffff, 'moths' => [], 'nextid' => 1, 'nextspawn' => 10, 'rings' => [],
            'wool' => [], 'got' => 0, 'shouts' => 0, 'lastshout' => -100, 'stun' => 0, 'tangle' => 0, 'smellto' => -1,
            'smellnext' => 0, 'smells' => 0, 'dives' => 0, 'knocks' => 0, 'knockcool' => 0, 'tangles' => 0,
            'smellfirst' => -1, 'buzz' => 0, 'over' => 0, 'won' => 0, 'steps' => !empty($opts['steps']) ? 1 : 0,
            'budget' => 0, 'first' => $first, 'ease' => $ease > 2 ? 2 : $ease, 'night' => $cfg['night'],
            'quota' => $cfg['quota'], 'spd' => $cfg['spd'], 'catch' => $cfg['catch'], 'mercy' => 0,
        ];
        // The first time, and after a loss: never harder than the first time.
        if ($first || $s['ease'] >= 1) {
            $s['night'] = $cfg['first'][0];
            $s['quota'] = $cfg['first'][1] < $cfg['quota'] ? $cfg['first'][1] : $cfg['quota'];
            $s['spd'] = $cfg['first'][2] < $cfg['spd'] ? $cfg['first'][2] : $cfg['spd'];
            $s['catch'] = $cfg['first'][3] > $cfg['catch'] ? $cfg['first'][3] : $cfg['catch'];
        }
        if ($s['ease'] >= 1) {
            $s['night'] += 200;
            $s['spd'] -= 1;
        }
        if ($s['ease'] >= 2) {
            $s['quota'] = $s['quota'] < self::EASYQUOTA ? $s['quota'] : self::EASYQUOTA;
            $s['mercy'] = 1;
        }
        foreach ($c['obst'] as $o) {
            $s['wool'][] = $o[5] === 4 ? 1 : 0;
        }
        foreach ([380, 330, 430, 280, 480, 230, 530, 180, 580] as $y) {
            $free = true;
            foreach ($c['obst'] as $o) {
                if (self::segdist(self::START[0], $y, $o) <= $o[4] + self::BATR + 30) {
                    $free = false;
                    break;
                }
            }
            if ($free) {
                $s['y'] = $y * self::SUB;
                $s['ty'] = $y;
                break;
            }
        }
        return $s;
    }

    /**
     * Distance in pixels from a point to an obstacle.
     *
     * @param int $px
     * @param int $py
     * @param array $o
     * @return int
     */
    private static function segdist(int $px, int $py, array $o): int {
        $ex = $o[2] - $o[0];
        $ey = $o[3] - $o[1];
        $l2 = $ex * $ex + $ey * $ey;
        $k = ($px - $o[0]) * $ex + ($py - $o[1]) * $ey;
        if ($k < 0) {
            $k = 0;
        }
        if ($k > $l2) {
            $k = $l2;
        }
        $cx = $o[0] + ($l2 ? intdiv($ex * $k, $l2) : 0);
        $cy = $o[1] + ($l2 ? intdiv($ey * $k, $l2) : 0);
        return self::isqrt(($px - $cx) * ($px - $cx) + ($py - $cy) * ($py - $cy));
    }

    /**
     * The obstacle's radius at its point nearest to a point: from its own at the start to its tip's.
     *
     * @param int $px
     * @param int $py
     * @param array $o
     * @return int
     */
    private static function radius(int $px, int $py, array $o): int {
        $ex = $o[2] - $o[0];
        $ey = $o[3] - $o[1];
        $l2 = $ex * $ex + $ey * $ey;
        $k = ($px - $o[0]) * $ex + ($py - $o[1]) * $ey;
        if ($k < 0 || !$l2) {
            $k = 0;
        }
        if ($k > $l2) {
            $k = $l2;
        }
        $tip = self::TIP[$o[5]] < $o[4] ? self::TIP[$o[5]] : $o[4];
        return $l2 ? $o[4] - intdiv(($o[4] - $tip) * intdiv($k * 64, $l2), 64) : $o[4];
    }

    /**
     * Whether a point, in pixels, is too near a branch, a rock or a thread of wool still there, for a moth.
     *
     * @param array $s
     * @param array $c
     * @param int $x
     * @param int $y
     * @return bool
     */
    private static function near(array $s, array $c, int $x, int $y): bool {
        foreach ($c['obst'] as $i => $o) {
            if ($o[5] === 4 && !$s['wool'][$i]) {
                continue;
            }
            if (self::segdist($x, $y, $o) < $o[4] + self::KEEP) {
                return true;
            }
        }
        return false;
    }

    /**
     * Puts a new moth in the air.
     *
     * @param array $s
     * @param array $cfg
     * @param array $c
     */
    private static function spawn(array &$s, array $cfg, array $c): void {
        $x = 0;
        $y = 0;
        $tries = 0;
        $bx = intdiv($s['x'], self::SUB);
        $by = intdiv($s['y'], self::SUB);
        while ($tries < 5) {
            $x = self::FLUTTER[0] + 20 + self::pick($s, self::FLUTTER[1] - self::FLUTTER[0] - 40);
            $y = self::FLUTTER[2] + 20 + self::pick($s, self::FLUTTER[3] - self::FLUTTER[2] - 40);
            $d = self::isqrt(($x - $bx) * ($x - $bx) + ($y - $by) * ($y - $by));
            if (($s['mercy'] ? $d >= 160 && $d <= 320 : $d >= 320) && !self::near($s, $c, $x, $y)) {
                break;
            }
            $tries++;
        }
        // K: 0 a brown moth, 1 one that hears (a tiger moth), 2 one covered in wool (no echo: the nose shows it).
        $k = self::pick($s, 1000) < $cfg['hearpm'] ? 1 : (!empty($cfg['inwool']) && self::pick($s, 1000) < $cfg['inwool'] ? 2 : 0);
        $m = ['id' => $s['nextid'], 'k' => $k, 'x' => $x * self::SUB, 'y' => $y * self::SUB, 'vx' => 0, 'vy' => 0,
            'turn' => 0, 'dive' => 0, 'alert' => 0, 'ph' => self::pick($s, 8)];
        $s['nextid']++;
        self::heading($s, $m);
        $s['moths'][] = $m;
    }

    /**
     * A new heading for a moth, and how long it keeps it.
     *
     * @param array $s
     * @param array $m
     */
    private static function heading(array &$s, array &$m): void {
        $d = self::DIRS[self::pick($s, 16)];
        $sp = $m['k'] === 1 ? intdiv($s['spd'] * 6, 10) : $s['spd'];
        $m['vx'] = intdiv($d[0] * $sp * self::SUB, 1000);
        $m['vy'] = intdiv($d[1] * $sp * self::SUB, 1000);
        $m['turn'] = 6 + self::pick($s, 16);
    }

    /**
     * What a touch does.
     *
     * @param array $s
     * @param array $a [letter, x, y] or [letter].
     */
    private static function act(array &$s, array $a): void {
        $w = $a[0];
        if ($w === 'g' || $w === 'm' || $w === 'f') {
            $x = $a[1];
            $y = $a[2];
            $s['tx'] = $x < self::FLY[0] ? self::FLY[0] : ($x > self::FLY[1] ? self::FLY[1] : $x);
            $s['ty'] = $y < self::FLY[2] ? self::FLY[2] : ($y > self::FLY[3] ? self::FLY[3] : $y);
            if ($w === 'f') {
                $s['budget'] += 10;
            }
        }
        if (($w === 'g' || $w === 'h') && $s['t'] - $s['lastshout'] >= self::SHOUTGAP) {
            $s['rings'][] = [$s['x'], $s['y'], $s['t']];
            $s['lastshout'] = $s['t'];
            $s['shouts']++;
        }
        if ($w === 'h') {
            $s['budget'] += 6;
        }
        if ($w === 's') {
            $s['steps'] = $s['steps'] === 1 ? 0 : 1;
            $s['budget'] = 0;
        }
        if ($w === 'o' && $s['t'] >= $s['smellnext']) {
            $s['smellto'] = $s['t'] + self::SMELL;
            $s['smellnext'] = $s['t'] + self::SMELLGAP;
            $s['smells']++;
            if ($s['smellfirst'] < 0 && $s['tangles'] === 0) {
                $s['smellfirst'] = $s['t'];
            }
        }
    }

    /**
     * In «Sin prisa», whether the world is waiting for a touch.
     *
     * @param array $s
     * @return bool
     */
    public static function waiting(array $s): bool {
        return $s['steps'] === 1 && $s['budget'] <= 0 && $s['stun'] === 0 && $s['tangle'] === 0 && !$s['over'];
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
        if ($s['over']) {
            return;
        }
        foreach ($actions as $a) {
            self::act($s, $a);
        }
        if ($s['steps'] === 1) {
            if ($s['budget'] <= 0 && $s['stun'] === 0 && $s['tangle'] === 0) {
                return;
            }
            if ($s['budget'] > 0) {
                $s['budget']--;
            }
        }
        $s['t']++;
        $sub = self::SUB;
        if ($s['tangle'] > 0) {
            $s['tangle']--;
            $s['vx'] = 0;
            $s['vy'] = 0;
        } else if ($s['stun'] > 0) {
            $s['stun']--;
            $s['vx'] = intdiv($s['vx'] * 7, 8);
            $s['vy'] = intdiv($s['vy'] * 7, 8);
        } else {
            $dx = $s['tx'] * $sub - $s['x'];
            $dy = $s['ty'] * $sub - $s['y'];
            $dist = self::isqrt($dx * $dx + $dy * $dy);
            $wx = 0;
            $wy = 0;
            if ($dist > 0) {
                if ($dist < self::ARRIVE * $sub) {
                    $wx = intdiv($dx * self::VMAX, self::ARRIVE * $sub);
                    $wy = intdiv($dy * self::VMAX, self::ARRIVE * $sub);
                } else {
                    $wx = intdiv($dx * self::VMAX, $dist);
                    $wy = intdiv($dy * self::VMAX, $dist);
                }
            }
            $ax = $wx - $s['vx'];
            $ay = $wy - $s['vy'];
            $s['vx'] += $ax > self::ACC ? self::ACC : ($ax < -self::ACC ? -self::ACC : $ax);
            $s['vy'] += $ay > self::ACC ? self::ACC : ($ay < -self::ACC ? -self::ACC : $ay);
        }
        if ($s['knockcool'] > 0) {
            $s['knockcool']--;
        }
        $ox = $s['x'];
        $oy = $s['y'];
        $s['x'] += $s['vx'];
        $s['y'] += $s['vy'];
        if ($s['x'] < self::FLY[0] * $sub) {
            $s['x'] = self::FLY[0] * $sub;
            $s['vx'] = 0;
        }
        if ($s['x'] > self::FLY[1] * $sub) {
            $s['x'] = self::FLY[1] * $sub;
            $s['vx'] = 0;
        }
        if ($s['y'] < self::FLY[2] * $sub) {
            $s['y'] = self::FLY[2] * $sub;
            $s['vy'] = 0;
        }
        if ($s['y'] > self::FLY[3] * $sub) {
            $s['y'] = self::FLY[3] * $sub;
            $s['vy'] = 0;
        }
        $bx = intdiv($s['x'], $sub);
        $by = intdiv($s['y'], $sub);
        foreach ($c['obst'] as $i => $o) {
            if ($o[5] === 4 && !$s['wool'][$i]) {
                continue;
            }
            $d = self::segdist($bx, $by, $o);
            if ($d > self::radius($bx, $by, $o) + self::BATR) {
                continue;
            }
            if ($o[5] === 4) {
                $s['wool'][$i] = 0;
                $s['tangle'] = self::TANGLE;
                $s['tangles']++;
            } else if ($s['stun'] === 0 && $s['knockcool'] === 0) {
                $s['x'] = $ox;
                $s['y'] = $oy;
                $s['vx'] = intdiv(-$s['vx'], 2);
                $s['vy'] = intdiv(-$s['vy'], 2);
                $s['stun'] = self::STUN;
                $s['knockcool'] = self::STUN + self::KNOCKCOOL;
                $s['knocks']++;
                $bx = intdiv($s['x'], $sub);
                $by = intdiv($s['y'], $sub);
            }
        }
        $fl = self::FLUTTER;
        foreach ($s['moths'] as $i => $m) {
            $px = $m['x'];
            $py = $m['y'];
            if ($m['alert'] > 0) {
                $m['alert']--;
                if ($m['alert'] === 0) {
                    $m['dive'] = self::DIVE;
                    $s['dives']++;
                }
            }
            if ($m['dive'] > 0) {
                $m['dive']--;
                $m['y'] += self::DIVESPEED;
                $m['x'] += intdiv($m['vx'], 2);
                if ($m['dive'] === 0) {
                    self::heading($s, $m);
                }
            } else {
                $m['turn']--;
                if ($m['turn'] <= 0) {
                    self::heading($s, $m);
                }
                $m['x'] += $m['vx'];
                $m['y'] += $m['vy'] + self::BOB[($s['t'] + $m['ph']) % 8];
            }
            if ($m['x'] < $fl[0] * $sub) {
                $m['x'] = $fl[0] * $sub;
                $m['vx'] = -$m['vx'];
            }
            if ($m['x'] > $fl[1] * $sub) {
                $m['x'] = $fl[1] * $sub;
                $m['vx'] = -$m['vx'];
            }
            if ($m['y'] < $fl[2] * $sub) {
                $m['y'] = $fl[2] * $sub;
                $m['vy'] = -$m['vy'];
            }
            if ($m['y'] > $fl[3] * $sub) {
                $m['y'] = $fl[3] * $sub;
                $m['vy'] = -$m['vy'];
                if ($m['dive'] > 0) {
                    $m['dive'] = 0;
                    self::heading($s, $m);
                }
            }
            if (self::near($s, $c, intdiv($m['x'], $sub), intdiv($m['y'], $sub))) {
                $m['x'] = $px;
                $m['y'] = $py;
                $m['dive'] = 0;
                self::heading($s, $m);
            }
            $s['moths'][$i] = $m;
        }
        $keep = [];
        foreach ($s['rings'] as $ring) {
            $r1 = ($s['t'] - 1 - $ring[2]) * self::SOUND;
            $r2 = ($s['t'] - $ring[2]) * self::SOUND;
            $rx = intdiv($ring[0], $sub);
            $ry = intdiv($ring[1], $sub);
            foreach ($s['moths'] as $i => $m) {
                $mx = intdiv($m['x'], $sub);
                $my = intdiv($m['y'], $sub);
                $d = self::isqrt(($mx - $rx) * ($mx - $rx) + ($my - $ry) * ($my - $ry));
                $heard = $d > $r1 && $d <= $r2 && $m['k'] === 1 && $d <= $cfg['hear'];
                if ($heard && $m['dive'] === 0 && $m['alert'] === 0) {
                    $s['moths'][$i]['alert'] = self::ALERT;
                }
            }
            if ($r2 < self::RINGMAX) {
                $keep[] = $ring;
            }
        }
        $s['rings'] = $keep;
        $reach = $s['catch'] + ($s['mercy'] ? 20 : 0);
        $left = [];
        foreach ($s['moths'] as $m) {
            $cx = intdiv($m['x'], $sub) - $bx;
            $cy = intdiv($m['y'], $sub) - $by;
            if (self::isqrt($cx * $cx + $cy * $cy) <= $reach) {
                $s['got']++;
                if ($s['t'] - $s['lastshout'] <= 10 && $s['shouts'] >= 2) {
                    $s['buzz']++;
                }
                $s['nextspawn'] = $s['t'] + $cfg['respawn'];
            } else {
                $left[] = $m;
            }
        }
        $s['moths'] = $left;
        // The dinner complete: the night ends there.
        if ($s['got'] >= $s['quota']) {
            $s['over'] = 1;
            $s['won'] = 1;
            return;
        }
        if (count($s['moths']) < $cfg['maxm'] && $s['t'] >= $s['nextspawn']) {
            self::spawn($s, $cfg, $c);
            $s['nextspawn'] = $s['t'] + 8;
        }
        if ($s['t'] >= $s['night']) {
            if ($s['got'] >= $s['quota']) {
                $s['over'] = 1;
                $s['won'] = 1;
            } else {
                $s['over'] = 1;
                $s['won'] = 0;
            }
        }
    }

    /**
     * «12g700.400;15m720.410;30o» into [[12, 'g', 700, 400], [15, 'm', 720, 410], [30, 'o']].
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
            if (!preg_match('/^(\d+)([gmofhs])(?:(\d+)\.(\d+))?$/', $part, $m)) {
                continue;
            }
            $e = [(int) $m[1], $m[2]];
            if ($m[2] === 'g' || $m[2] === 'm' || $m[2] === 'f') {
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
     * The server's way: the night again from the seed and the log, with at most 14 touches in a second.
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
     * What the server keeps of a night.
     *
     * @param array $s
     * @return array
     */
    public static function result(array $s): array {
        return [
            'won' => $s['won'], 'got' => $s['got'], 'quota' => $s['quota'], 'shouts' => $s['shouts'],
            'dives' => $s['dives'], 'knocks' => $s['knocks'], 'tangles' => $s['tangles'], 'smells' => $s['smells'],
            'smellfirst' => $s['smellfirst'], 'buzz' => $s['buzz'], 't' => $s['t'],
        ];
    }
}
