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
 * The rules of «Ojo de pájaro» (a blue tit feeds its chicks with the moths resting on the bark; the ones that show are
 * eaten, the ones left lay their eggs and the young look like their parents, so morning after morning the moths look
 * more like the bark), line by line as app/pecksim.js, so that the server plays a game again from its log and decides
 * whether it was won. Whole numbers only, one step a twentieth of a second, no clock and no chance during the game: the
 * moths, their young and the Embrollo's clouds come from a seed.
 *
 * The events of each step are kept as in the browser, though only the page draws them. The two must not drift apart:
 * tests/fixtures/pecksim/ has games that both play again (a test here and one in Node, tests/pecksim.test.js). A rule
 * or a number that changes changes V.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
final class pecksim {
    /** @var int The version of the rules. */
    public const V = 5;

    /** @var string[] The places of the game. */
    public const NAMES = ['abedul', 'hollin', 'troncos'];

    /** @var int The longest log of a game the server takes. */
    public const LOGMAX = 32000;

    /** @var int Steps a second. */
    public const TPS = 20;

    /** @var int The darkest colour (0 is the palest). */
    private const CMAX = 8;

    /** @var int A morning: the sun goes from 0 to SUN, two a step (one in «Sin prisa»). */
    public const SUN = 640;

    /** @var int Mornings in a place. */
    public const MORNS = 4;

    /** @var int Steps the bird eats after a peck. */
    private const EAT = 8;

    /** @var int Steps it looks again after a peck at nothing. */
    private const MISS = 14;

    /** @var int Steps of warning before a soot cloud: the Embrollo swells, the time to shoo him. */
    private const WARN = 40;

    /** @var int Steps a soot cloud hides its band of the trunk. */
    private const CLOUD = 70;

    /** @var int The sun at which, on the third morning, one moth flies off and lands elsewhere. */
    private const FLYAT = 300;

    /** @var int Steps the creature's smell shows the best hidden moth. */
    private const SMELL = 50;

    /** @var int With the help of two losses, steps until the creature can smell again. */
    private const SMELLBACK = 200;

    /** @var int With the help of two losses, the most steps the sun waits before noon in a morning. */
    private const HOLDMAX = 600;

    /** @var int One young in this many takes a shade lighter or darker than its parent. */
    private const MUTATE = 8;

    /** @var int Steps between the creature's smell and the bird going there. */
    private const SMELLGO = 16;

    /** @var int Touches that can wait their turn while the bird eats. */
    private const QUEUEMAX = 6;

    /** @var int Rows of resting places on every trunk. */
    private const ROWS = 6;

    /** @var int Top of the resting places. */
    private const TOP = 150;

    /** @var int Bottom of the resting places. */
    private const BOTTOM = 690;

    /**
     * The three places. trunks: [x0, x1, bark colour, columns]. pop: the colours of the first moths of each trunk. left:
     * how many moths a trunk keeps (the others it has, it hides). ration: what the nest asks each morning. need: the
     * mornings with a full nest that feed the chicks.
     *
     * @return array
     */
    public static function levels(): array {
        return [
            'abedul' => [
                'trunks' => [[470, 970, 1, 5]], 'left' => 8, 'ration' => [7, 4, 2, 2], 'need' => 4, 'bets' => [3],
                'pop' => [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 7, 8],
            ],
            'hollin' => [
                'trunks' => [[470, 970, 7, 5]], 'left' => 8, 'ration' => [8, 8, 7, 3], 'need' => 4, 'bets' => [1, 3],
                'pop' => [0, 1, 1, 1, 1, 2, 2, 2, 0, 1, 2, 3, 3, 4, 7, 8],
            ],
            'troncos' => [
                'trunks' => [[190, 610, 1, 4], [830, 1250, 7, 4]], 'left' => 5, 'ration' => [9, 5, 2, 2], 'need' => 4,
                'bets' => [3],
                'pop' => [0, 1, 2, 3, 2, 5, 6, 7, 8, 6],
            ],
        ];
    }

    /**
     * The 31-bit generator.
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
     * The place's trunks.
     *
     * @param string $level
     * @param int $seed
     * @return array
     */
    public static function course(string $level, int $seed): array {
        $cfg = self::levels()[$level];
        $c = ['level' => $level, 'seed' => $seed, 'trunks' => []];
        foreach ($cfg['trunks'] as $t) {
            $c['trunks'][] = ['x0' => $t[0], 'x1' => $t[1], 'bark' => $t[2], 'cols' => $t[3]];
        }
        return $c;
    }

    /**
     * How much a moth of colour m shows on a bark of colour b.
     *
     * @param int $m
     * @param int $b
     * @return int
     */
    public static function shows(int $m, int $b): int {
        return $m > $b ? $m - $b : $b - $m;
    }

    /**
     * The moths of a generation take their places on a shuffled grid of each trunk: [trunk, colour, x, y, row, alive,
     * slot].
     *
     * @param array $s
     * @param array $c
     * @param array $colours
     */
    private static function settle(array &$s, array $c, array $colours): void {
        $out = [];
        foreach ($c['trunks'] as $ti => $tr) {
            $slots = [];
            for ($r = 0; $r < self::ROWS; $r++) {
                for ($col = 0; $col < $tr['cols']; $col++) {
                    $slots[] = $r * $tr['cols'] + $col;
                }
            }
            for ($k = count($slots) - 1; $k > 0; $k--) {
                $j = self::pick($s['g'], $k + 1);
                $tmp = $slots[$k];
                $slots[$k] = $slots[$j];
                $slots[$j] = $tmp;
            }
            $dx = intdiv($tr['x1'] - $tr['x0'], $tr['cols']);
            $dy = intdiv(self::BOTTOM - self::TOP, self::ROWS);
            foreach ($colours[$ti] as $k => $colour) {
                $slot = $slots[$k];
                $row = intdiv($slot, $tr['cols']);
                $cc = $slot % $tr['cols'];
                $x = $tr['x0'] + $cc * $dx + intdiv($dx, 2) + self::pick($s['g'], 25) - 12;
                $y = self::TOP + $row * $dy + intdiv($dy, 2) + self::pick($s['g'], 21) - 10;
                $out[] = [$ti, $colour, $x, $y, $row, 1, $slot];
            }
        }
        $s['moths'] = $out;
    }

    /**
     * A game at its start. opts: first, ease (0, 1 or 2), steps («Sin prisa»).
     *
     * @param string $level
     * @param array $c
     * @param array $opts
     * @return array
     */
    public static function start(string $level, array $c, array $opts = []): array {
        $cfg = self::levels()[$level];
        $s = [
            'level' => $level, 't' => 0, 'morn' => 0, 'phase' => 'w', 'sun' => 0, 'over' => 0, 'won' => 0, 'started' => 0,
            'first' => empty($opts['first']) ? 0 : 1, 'ease' => empty($opts['ease']) ? 0 : min(2, (int) $opts['ease']),
            'steps' => empty($opts['steps']) ? 0 : 1, 'g' => ['r' => $c['seed'] & 0x7fffffff], 'moths' => [], 'busy' => 0,
            'eaten' => 0, 'today' => 0, 'need' => $cfg['need'], 'full' => 0, 'left' => [], 'parents' => [], 'lineage' => [],
            'held' => 0,
            'gofor' => -1, 'goat' => 0, 'misses' => 0, 'smells' => 0,
            'smelled' => -1, 'smellt' => 0, 'smellok' => 1, 'smellnext' => 0, 'scares' => 0, 'covered' => 0,
            'busyhits' => 0, 'hid' => 0, 'warn' => 0, 'wband' => -1, 'cloud' => 0, 'cband' => -1, 'scared' => 0,
            'puffs' => [], 'puffi' => 0, 'bet' => -1, 'betok' => 0, 'betmorn' => 0, 'betn' => 0,
            'lastok' => 0, 'history' => [], 'queue' => [], 'queued' => 0,
            'flown' => -1, 'ev' => [],
        ];
        if ($s['ease'] >= 1) {
            $s['need'] = $cfg['need'] - 1;
        }
        $colours = [];
        foreach ($c['trunks'] as $unused) {
            $colours[] = $cfg['pop'];
        }
        self::settle($s, $c, $colours);
        $s['history'][] = self::dark_count($s);
        return $s;
    }

    /**
     * How many moths are dark (5 or more), per trunk: «7» or «5-5».
     *
     * @param array $s
     * @return string
     */
    private static function dark_count(array $s): string {
        $per = [];
        foreach ($s['moths'] as $m) {
            while (count($per) <= $m[0]) {
                $per[] = 0;
            }
            if ($m[1] >= 5) {
                $per[$m[0]]++;
            }
        }
        return implode('-', $per);
    }

    /**
     * Whether the game waits: between mornings, and on the first morning of the first time until the first peck.
     *
     * @param array $s
     * @return bool
     */
    public static function waiting(array $s): bool {
        return $s['phase'] === 'w' || ($s['first'] && $s['morn'] === 1 && !$s['started']);
    }

    /**
     * The moths of a trunk still on the bark.
     *
     * @param array $s
     * @param int $ti
     * @return int
     */
    private static function alive_on(array $s, int $ti): int {
        $n = 0;
        foreach ($s['moths'] as $m) {
            if ($m[0] === $ti && $m[5]) {
                $n++;
            }
        }
        return $n;
    }

    /**
     * What the nest asks this morning.
     *
     * @param array $s
     * @return int
     */
    public static function ration(array $s): int {
        return self::levels()[$s['level']]['ration'][$s['morn'] > 0 ? $s['morn'] - 1 : 0];
    }

    /**
     * Whether moth i is under the soot cloud now.
     *
     * @param array $s
     * @param int $i
     * @return int
     */
    private static function under_cloud(array $s, int $i): int {
        if (!$s['cloud']) {
            return 0;
        }
        return intdiv($s['moths'][$i][4] * 3, self::ROWS) === $s['cband'] ? 1 : 0;
    }

    /**
     * The best hidden moth on the bark.
     *
     * @param array $s
     * @param array $c
     * @return int
     */
    private static function hidden(array $s, array $c): int {
        $best = -1;
        $bv = 99;
        foreach ($s['moths'] as $i => $m) {
            if (!$m[5]) {
                continue;
            }
            $v = self::shows($m[1], $c['trunks'][$m[0]]['bark']);
            if ($v < $bv) {
                $bv = $v;
                $best = $i;
            }
        }
        return $best;
    }

    /**
     * A morning begins, with its soot clouds from the seed (none on the first).
     *
     * @param array $s
     */
    private static function morning(array &$s): void {
        $s['morn']++;
        $s['phase'] = 'm';
        $s['sun'] = 0;
        $s['today'] = 0;
        $s['busy'] = 0;
        $s['warn'] = 0;
        $s['cloud'] = 0;
        $s['wband'] = -1;
        $s['cband'] = -1;
        $s['smellok'] = 1;
        $s['smellnext'] = 0;
        $s['held'] = 0;
        $s['queue'] = [];
        $s['gofor'] = -1;
        $s['flown'] = -1;
        $s['puffs'] = [];
        $s['puffi'] = 0;
        if ($s['morn'] > 1) {
            $at = 140 + self::pick($s['g'], 80);
            $s['puffs'][] = [$at, self::pick($s['g'], 3)];
            $at = 380 + self::pick($s['g'], 80);
            $s['puffs'][] = [$at, self::pick($s['g'], 3)];
        }
        $s['ev'][] = ['manana', $s['morn']];
    }

    /**
     * Noon: the moths left lay their eggs and the young take their places, each parent with as many young as the others.
     *
     * @param array $s
     * @param array $c
     */
    private static function noon(array &$s, array $c): void {
        $cfg = self::levels()[$s['level']];
        $s['phase'] = 'w';
        $s['warn'] = 0;
        $s['cloud'] = 0;
        $s['queue'] = [];
        $s['gofor'] = -1;
        if ($s['today'] >= self::ration($s)) {
            $s['full']++;
        }
        $colours = [];
        $s['left'] = [];
        $s['parents'] = [];
        $s['lineage'] = [];
        foreach ($c['trunks'] as $ti => $unused) {
            $parents = [];
            $pale = 0;
            foreach ($s['moths'] as $m) {
                if ($m[0] === $ti && $m[5]) {
                    $parents[] = $m[1];
                    if ($m[1] < 5) {
                        $pale++;
                    }
                }
            }
            $s['left'][] = [$pale, count($parents) - $pale];
            $s['parents'][] = $parents;
            for ($k = count($parents) - 1; $k > 0; $k--) {
                $j = self::pick($s['g'], $k + 1);
                $tmp = $parents[$k];
                $parents[$k] = $parents[$j];
                $parents[$j] = $tmp;
            }
            $young = [];
            $line = [];
            $n = count($cfg['pop']);
            for ($k = 0; $k < $n; $k++) {
                $from = $parents[$k % count($parents)];
                $col = $from;
                if (self::pick($s['g'], self::MUTATE) === 0) {
                    $col = self::pick($s['g'], 2) ? $col + 1 : $col - 1;
                    $col = $col < 0 ? 0 : ($col > self::CMAX ? self::CMAX : $col);
                    // A shade, never across: a pale moth's young is pale, a dark one's is dark.
                    if (($col < 5) !== ($from < 5)) {
                        $col = $from;
                    }
                }
                $young[] = $col;
                $line[] = [$k % count($parents), $from, $col];
            }
            $colours[] = $young;
            $s['lineage'][] = $line;
        }
        $s['ev'][] = ['mediodia', $s['morn']];
        self::settle($s, $c, $colours);
        $s['history'][] = self::dark_count($s);
        if ($s['morn'] >= self::MORNS) {
            $s['over'] = 1;
            if ($s['full'] >= $s['need'] && $s['betok']) {
                $s['won'] = 1;
                $s['ev'][] = ['gana'];
            } else {
                $s['ev'][] = ['pierde'];
            }
        }
    }

    /**
     * Whether a bet is due now: a noon of the place's bets, not bet yet.
     *
     * @param array $s
     * @return bool
     */
    public static function bet_due(array $s): bool {
        return $s['phase'] === 'w' && !$s['over'] && in_array($s['morn'], self::levels()[$s['level']]['bets'], true)
            && $s['betmorn'] !== $s['morn'];
    }

    /**
     * The answer to the bet: how the young are, counted on the young themselves (the ones the page draws).
     *
     * @param array $s
     * @return int
     */
    public static function kind(array $s): int {
        $y = self::young($s);
        if (count($y) > 1) {
            $a = $y[0][1];
            $b = $y[1][1];
            return $a > $b + 1 ? 0 : ($b > $a + 1 ? 2 : 1);
        }
        return $y[0][0] > $y[0][1] + 2 ? 0 : ($y[0][1] > $y[0][0] + 2 ? 2 : 1);
    }

    /**
     * The young on each trunk now, [pale, dark].
     *
     * @param array $s
     * @return array
     */
    private static function young(array $s): array {
        $y = array_fill(0, count($s['left']), [0, 0]);
        foreach ($s['moths'] as $m) {
            if ($m[0] < count($y)) {
                $y[$m[0]][$m[1] < 5 ? 0 : 1]++;
            }
        }
        return $y;
    }

    /**
     * One thing done.
     *
     * @param array $s
     * @param array $a
     * @param array $c
     */
    private static function act(array &$s, array $a, array $c): void {
        $cfg = self::levels()[$s['level']];
        $what = $a[0];
        if ($what === 's') {
            $s['steps'] = count($a) > 1 && !$a[1] ? 0 : 1;
            return;
        }
        if ($what === 'n') {
            if ($s['phase'] === 'w' && !$s['over']) {
                self::morning($s);
            }
            return;
        }
        if ($what === 'b') {
            $valid = count($a) > 1 && $a[1] >= 0 && $a[1] <= 2;
            if ($s['phase'] === 'w' && self::bet_due($s) && $valid) {
                $s['betmorn'] = $s['morn'];
                $s['bet'] = $a[1];
                $s['lastok'] = $a[1] === self::kind($s) ? 1 : 0;
                $s['betn'] += $s['lastok'];
                $s['betok'] = $s['betn'] === count(self::levels()[$s['level']]['bets']) ? 1 : 0;
                $s['ev'][] = ['apuesta', $a[1], $s['lastok']];
            }
            return;
        }
        if ($s['phase'] !== 'm') {
            return;
        }
        if ($what === 'k') {
            if ($s['smellok']) {
                $h = self::hidden($s, $c);
                $s['smellok'] = 0;
                $s['smellnext'] = $s['t'] + self::SMELLBACK;
                $s['smells']++;
                $s['smelled'] = $h;
                $s['smellt'] = self::SMELL;
                if ($h >= 0) {
                    $s['gofor'] = $h;
                    $s['goat'] = $s['t'] + self::SMELLGO;
                }
                $s['ev'][] = ['huele', $h];
            } else {
                $s['ev'][] = ['ya_olio'];
            }
            return;
        }
        if ($what === 'e') {
            if ($s['warn'] > 0 && !$s['scared']) {
                $s['scared'] = 1;
                $s['warn'] = 0;
                $s['wband'] = -1;
                $s['scares']++;
                $s['ev'][] = ['espanta'];
            } else {
                $s['ev'][] = [$s['cloud'] > 0 ? 'tarde' : 'esquiva'];
            }
            return;
        }
        if ($what === 'f') {
            if ($s['busy'] > 0) {
                $s['busyhits']++;
                $s['ev'][] = ['fallo_ocupado'];
                return;
            }
            if ($s['first'] && $s['morn'] === 1 && !$s['started']) {
                $s['ev'][] = ['fallo_libre'];
                return;
            }
            $s['misses']++;
            $s['busy'] = self::MISS;
            $s['ev'][] = ['fallo'];
            return;
        }
        if ($what === 'p' && count($a) > 1) {
            $i = $a[1];
            if ($i < 0 || $i >= count($s['moths']) || !$s['moths'][$i][5]) {
                $s['ev'][] = ['nada', $i];
                return;
            }
            if ($s['busy'] > 0 || $s['queue'] || $s['gofor'] >= 0) {
                if (in_array($i, $s['queue'], true) || $s['gofor'] === $i) {
                    $s['ev'][] = ['ya_cola', $i];
                } else if (count($s['queue']) >= self::QUEUEMAX) {
                    $s['ev'][] = ['cola_llena', $i];
                } else {
                    $s['queue'][] = $i;
                    $s['queued']++;
                    $s['ev'][] = ['cola', $i];
                }
                return;
            }
            self::peck($s, $c, $i);
        }
    }

    /**
     * The bird pecks moth i, if it can.
     *
     * @param array $s
     * @param array $c
     * @param int $i
     */
    private static function peck(array &$s, array $c, int $i): void {
        $cfg = self::levels()[$s['level']];
        if (!$s['moths'][$i][5]) {
            $s['ev'][] = ['nada', $i];
            return;
        }
        if (self::under_cloud($s, $i)) {
            $s['covered']++;
            $s['ev'][] = ['tapada', $i];
            return;
        }
        if (self::alive_on($s, $s['moths'][$i][0]) <= $cfg['left']) {
            $s['hid']++;
            $s['ev'][] = ['escondida', $i];
            return;
        }
        $s['started'] = 1;
        $s['moths'][$i][5] = 0;
        $s['eaten']++;
        $s['today']++;
        $s['busy'] = self::EAT;
        if ($s['smelled'] === $i) {
            $s['smelled'] = -1;
            $s['smellt'] = 0;
        }
        $s['ev'][] = ['come', $i];
        if ($s['today'] >= self::ration($s)) {
            $s['ev'][] = ['llenos'];
            self::noon($s, $c);
            return;
        }
        $done = 1;
        foreach ($c['trunks'] as $ti => $unused) {
            if (self::alive_on($s, $ti) > $cfg['left']) {
                $done = 0;
            }
        }
        if ($done) {
            $s['ev'][] = ['escondidas'];
            self::noon($s, $c);
        }
    }

    /**
     * On the third morning, one moth flies off and lands on a free place (on the other trunk when there are two).
     *
     * @param array $s
     * @param array $c
     */
    private static function flight(array &$s, array $c): void {
        $alive = [];
        foreach ($s['moths'] as $k => $m) {
            if ($m[5] && !in_array($k, $s['queue'], true) && $s['gofor'] !== $k) {
                $alive[] = $k;
            }
        }
        if (!$alive) {
            return;
        }
        $i = $alive[self::pick($s['g'], count($alive))];
        $m = $s['moths'][$i];
        $ti = count($c['trunks']) > 1 ? 1 - $m[0] : $m[0];
        $tr = $c['trunks'][$ti];
        $used = [];
        foreach ($s['moths'] as $o) {
            if ($o[0] === $ti && $o[5]) {
                $used[$o[6]] = 1;
            }
        }
        $free = [];
        for ($k = 0; $k < self::ROWS * $tr['cols']; $k++) {
            if (empty($used[$k])) {
                $free[] = $k;
            }
        }
        if (!$free) {
            return;
        }
        $slot = $free[self::pick($s['g'], count($free))];
        $row = intdiv($slot, $tr['cols']);
        $cc = $slot % $tr['cols'];
        $dx = intdiv($tr['x1'] - $tr['x0'], $tr['cols']);
        $dy = intdiv(self::BOTTOM - self::TOP, self::ROWS);
        $ox = $m[2];
        $oy = $m[3];
        $x = $tr['x0'] + $cc * $dx + intdiv($dx, 2) + self::pick($s['g'], 25) - 12;
        $y = self::TOP + $row * $dy + intdiv($dy, 2) + self::pick($s['g'], 21) - 10;
        $s['moths'][$i] = [$ti, $m[1], $x, $y, $row, 1, $slot];
        $s['flown'] = $i;
        $s['ev'][] = ['revuela', $i, $ox, $oy];
    }

    /**
     * The Embrollo's clouds: the warning, then the cloud over its band.
     *
     * @param array $s
     */
    private static function embrollo(array &$s): void {
        if ($s['cloud'] > 0) {
            $s['cloud']--;
            if (!$s['cloud']) {
                $s['cband'] = -1;
                $s['ev'][] = ['despeja'];
            }
        }
        if ($s['warn'] > 0) {
            $s['warn']--;
            if (!$s['warn']) {
                $s['cloud'] = self::CLOUD;
                $s['cband'] = $s['wband'];
                $s['wband'] = -1;
                $s['ev'][] = ['humo', $s['cband']];
            }
            return;
        }
        if ($s['puffi'] < count($s['puffs']) && $s['sun'] >= $s['puffs'][$s['puffi']][0]) {
            $s['wband'] = $s['puffs'][$s['puffi']][1];
            $s['warn'] = self::WARN;
            $s['scared'] = 0;
            $s['puffi']++;
            $s['ev'][] = ['aviso', $s['wband']];
        }
    }

    /**
     * One step with what was done in it.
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
            self::act($s, $a, $c);
            if ($s['over']) {
                return;
            }
        }
        if (self::waiting($s)) {
            return;
        }
        $s['t']++;
        if ($s['busy'] > 0) {
            $s['busy']--;
        }
        if (!$s['busy'] && $s['gofor'] >= 0 && $s['t'] >= $s['goat']) {
            $gf = $s['gofor'];
            $s['gofor'] = -1;
            self::peck($s, $c, $gf);
            if ($s['phase'] !== 'm') {
                return;
            }
        } else if (!$s['busy'] && $s['gofor'] < 0 && $s['queue']) {
            $q = array_shift($s['queue']);
            self::peck($s, $c, $q);
            if ($s['phase'] !== 'm') {
                return;
            }
        }
        if ($s['smellt'] > 0) {
            $s['smellt']--;
            if (!$s['smellt']) {
                $s['smelled'] = -1;
            }
        }
        if (!$s['smellok'] && $s['ease'] >= 2 && $s['t'] >= $s['smellnext']) {
            $s['smellok'] = 1;
        }
        self::embrollo($s);
        if ($s['morn'] === 3 && $s['flown'] < 0 && $s['sun'] >= self::FLYAT) {
            self::flight($s, $c);
        }
        $holds = $s['ease'] >= 2 && $s['today'] < self::ration($s) && $s['sun'] >= self::SUN - 64 &&
            $s['held'] < self::HOLDMAX;
        if ($holds) {
            $s['held']++;
        } else {
            $s['sun'] += $s['steps'] ? 1 : 2;
        }
        if ($s['sun'] >= self::SUN) {
            $s['sun'] = self::SUN;
            self::noon($s, $c);
        }
    }

    /**
     * The log as the page sends it: «t» + what + maybe a number, separated by «;».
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
            if (!preg_match('/^(\d+)([pfkenbs])(\d+)?$/', $part, $m)) {
                continue;
            }
            $e = [(int) $m[1], $m[2]];
            $has = isset($m[3]) && $m[3] !== '';
            if ($m[2] === 'p' || $m[2] === 'b' || $m[2] === 's') {
                if (!$has) {
                    continue;
                }
                $e[] = (int) $m[3];
            } else if ($has) {
                continue;
            }
            $out[] = $e;
        }
        return $out;
    }

    /**
     * The game again from the seed and the log, with at most 14 things done in a second.
     *
     * @param string $level
     * @param int $seed
     * @param string $log
     * @param array $opts
     * @return array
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
            'won' => $s['won'], 'morn' => $s['morn'], 'eaten' => $s['eaten'], 'full' => $s['full'], 'need' => $s['need'],
            'bet' => $s['bet'], 'betok' => $s['betok'], 'history' => implode(',', $s['history']), 'misses' => $s['misses'],
            'smells' => $s['smells'], 'scares' => $s['scares'], 'covered' => $s['covered'], 'busy' => $s['busyhits'],
            'hid' => $s['hid'], 'queued' => $s['queued'], 't' => $s['t'],
        ];
    }

    /**
     * Whether a game won keeps the star: the bet of the third noon right.
     *
     * @param array $s
     * @return int 1 or 0.
     */
    public static function star(array $s): int {
        return !empty($s['won']) && !empty($s['betok']) ? 1 : 0;
    }
}
