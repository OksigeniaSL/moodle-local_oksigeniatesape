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
 * The rules of «Estantes revueltos» (drop each being next to its kin; two of a class fuse into its card, and two cards of
 * the same big group into its book), line by line as app/shelfsim.js, so that the server plays a play again from its log
 * and decides whether it was won. Whole numbers only, one step a tenth of a second, no clock and no chance during the
 * play: the sack of beings comes from a seed.
 *
 * The two must not drift apart: tests/fixtures/shelfsim/ has plays recorded in the browser that both play again (a test
 * here and one in Node, tests/shelfsim.test.js). A rule or a number that changes changes V.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
final class shelfsim {
    /** @var int The version of the rules. */
    public const V = 3;

    /** @var int Columns of the shelf. */
    public const COLS = 6;

    /** @var int Rows of the shelf. */
    public const ROWS = 7;

    /** @var int A class card that gathers this many goes to its own book. */
    public const CLASS_BOOK = 6;

    /** @var int The most characters of a log. */
    public const LOGMAX = 4000;

    /** @var string[] The three rooms, in order. */
    public const NAMES = ['sala', 'sotano', 'atico'];

    /** @var array The classes: big group and how most of them move. */
    private const CLASSES = [
        'mam' => ['vert', 'anda'], 'ave' => ['vert', 'vuela'], 'pez' => ['vert', 'nada'], 'anf' => ['vert', 'salta'],
        'rep' => ['vert', 'repta'], 'ins' => ['inv', 'vuela'], 'ara' => ['inv', 'anda'], 'mol' => ['inv', 'repta'],
        'cru' => ['inv', 'anda'], 'gus' => ['inv', 'repta'],
    ];

    /** @var string[] The classes in their order. */
    private const CLASS_ORDER = ['mam', 'ave', 'pez', 'anf', 'rep', 'ins', 'ara', 'mol', 'cru', 'gus'];

    /** @var array The beings: class, how it moves, and whether it is one of those that fool. In the order of the browser. */
    private const BEINGS = [
        'ardilla' => ['mam', 'anda', 0], 'conejo' => ['mam', 'anda', 0], 'raton' => ['mam', 'anda', 0],
        'zorro' => ['mam', 'anda', 0], 'murcielago' => ['mam', 'vuela', 1], 'delfin' => ['mam', 'nada', 1],
        'ornitorrinco' => ['mam', 'nada', 1],
        'gorrion' => ['ave', 'vuela', 0], 'aguila' => ['ave', 'vuela', 0], 'paloma' => ['ave', 'vuela', 0],
        'buho' => ['ave', 'vuela', 0], 'pinguino' => ['ave', 'nada', 1], 'avestruz' => ['ave', 'anda', 1],
        'trucha' => ['pez', 'nada', 0], 'salmon' => ['pez', 'nada', 0], 'tiburon' => ['pez', 'nada', 0],
        'pezcolores' => ['pez', 'nada', 0], 'caballitodemar' => ['pez', 'nada', 1], 'anguila' => ['pez', 'repta', 1],
        'rana' => ['anf', 'salta', 0], 'sapo' => ['anf', 'salta', 0], 'triton' => ['anf', 'nada', 0],
        'salamandra' => ['anf', 'anda', 1],
        'lagartija' => ['rep', 'anda', 0], 'culebra' => ['rep', 'repta', 0], 'tortuga' => ['rep', 'anda', 0],
        'cocodrilo' => ['rep', 'nada', 0], 'camaleon' => ['rep', 'anda', 0],
        'abeja' => ['ins', 'vuela', 0], 'mariposa' => ['ins', 'vuela', 0], 'libelula' => ['ins', 'vuela', 0],
        'mariquita' => ['ins', 'vuela', 0], 'hormiga' => ['ins', 'anda', 0], 'escarabajo' => ['ins', 'anda', 0],
        'saltamontes' => ['ins', 'salta', 0],
        'arana' => ['ara', 'anda', 0], 'escorpion' => ['ara', 'anda', 0], 'garrapata' => ['ara', 'anda', 0],
        'opilion' => ['ara', 'anda', 0],
        'caracol' => ['mol', 'repta', 0], 'babosa' => ['mol', 'repta', 0], 'pulpo' => ['mol', 'nada', 1],
        'calamar' => ['mol', 'nada', 1], 'almeja' => ['mol', 'nada', 0],
        'cangrejo' => ['cru', 'anda', 0],
        'lombriz' => ['gus', 'repta', 0], 'sanguijuela' => ['gus', 'nada', 0],
    ];

    /**
     * The three rooms: classes that come, the beings that fool that may come, beings in the sack, books to place, steps
     * the being hangs, whether the trait is printed, every so many beings a knot, how often kin come (in thousandths)
     * and the sack in «sin prisa».
     */
    private const LEVELS = [
        'sala' => ['classes' => ['mam', 'ave', 'pez', 'ins'], 'tricky' => ['murcielago', 'delfin', 'pinguino'], 'n' => 56,
            'goal' => 5, 'thread' => 120, 'badge' => 1, 'knot' => 0, 'pair' => 380, 'calm' => 40,
            'kin' => 1],
        'sotano' => ['classes' => ['mam', 'ave', 'pez', 'anf', 'rep', 'ins', 'ara', 'mol'],
            'tricky' => ['murcielago', 'delfin', 'pinguino', 'avestruz', 'salamandra', 'pulpo'], 'n' => 80, 'goal' => 10,
            'thread' => 60, 'badge' => 1, 'knot' => 4, 'pair' => 150, 'calm' => 76],
        'atico' => ['classes' => self::CLASS_ORDER,
            'tricky' => ['murcielago', 'delfin', 'ornitorrinco', 'pinguino', 'avestruz', 'caballitodemar', 'anguila',
                'salamandra', 'pulpo', 'calamar'], 'n' => 84, 'goal' => 9, 'thread' => 50, 'badge' => 0, 'knot' => 5,
            'pair' => 200, 'calm' => 70],
    ];

    /**
     * The next number of the 31-bit generator, as in the browser.
     *
     * @param int $x
     * @return int
     */
    public static function rnd(int $x): int {
        return ($x * 1103515245 + 12345) & 0x7fffffff;
    }

    /**
     * The class of a piece: a being or a class card («c:<class>»).
     *
     * @param string $node
     * @return string
     */
    private static function class_of(string $node): string {
        return str_starts_with($node, 'c:') ? substr($node, 2) : self::BEINGS[$node][0];
    }

    /**
     * 1 for a class card, 0 for a being.
     *
     * @param string $node
     * @return int
     */
    private static function rank(string $node): int {
        return str_starts_with($node, 'c:') ? 1 : 0;
    }

    /**
     * How a piece moves.
     *
     * @param string $node
     * @return string
     */
    private static function moves(string $node): string {
        return str_starts_with($node, 'c:') ? self::CLASSES[substr($node, 2)][1] : self::BEINGS[$node][1];
    }

    /**
     * The sack: the beings of a play, in the order they come, from the seed.
     *
     * @param string $level
     * @param int $seed
     * @return string[]
     */
    public static function sack(string $level, int $seed): array {
        $l = self::LEVELS[$level];
        $x = self::rnd($seed + 7777);
        $out = [];
        $last = '';
        $pool = [];
        foreach ($l['classes'] as $c) {
            $pool[$c] = [];
            foreach (self::BEINGS as $k => $being) {
                if ($being[0] === $c && (!$being[2] || in_array($k, $l['tricky'], true))) {
                    $pool[$c][] = $k;
                }
            }
        }
        $seen = array_fill_keys($l['classes'], 0);
        $recent = [];
        while (count($out) < $l['n']) {
            $x = self::rnd($x);
            if ($last !== '' && (($x >> 8) % 1000) < $l['pair']) {
                $cls = $last;
            } else {
                $most = max($seen);
                $total = 0;
                foreach ($l['classes'] as $c) {
                    $total += $most - $seen[$c] + 2;
                }
                $x = self::rnd($x);
                $r = ($x >> 8) % $total;
                $cls = $l['classes'][count($l['classes']) - 1];
                foreach ($l['classes'] as $c) {
                    $w = $most - $seen[$c] + 2;
                    if ($r < $w) {
                        $cls = $c;
                        break;
                    }
                    $r -= $w;
                }
            }
            $p = $pool[$cls];
            $x = self::rnd($x);
            $pick = $p[($x >> 12) % count($p)];
            $tries = 0;
            while (count($p) > 2 && $tries < count($p) && isset($recent[$cls]) && in_array($pick, $recent[$cls], true)) {
                $pick = $p[(($x >> 12) + 1 + $tries) % count($p)];
                $tries++;
            }
            if (count($out) < 3 && self::BEINGS[$pick][2]) {
                foreach ($p as $q) {
                    if (!self::BEINGS[$q][2]) {
                        $pick = $q;
                        break;
                    }
                }
            }
            if (count($out) === 1) {
                $cls = self::BEINGS[$out[0]][0];
                $p = $pool[$cls];
                $pick = $p[($x >> 4) % count($p)];
                if (self::BEINGS[$pick][2]) {
                    $pick = $out[0];
                }
            }
            $out[] = $pick;
            $c = self::BEINGS[$pick][0];
            $seen[$c]++;
            $recent[$c] = array_slice(array_merge($recent[$c] ?? [], [$pick]), -2);
            $last = $cls;
        }
        return $out;
    }

    /**
     * A new play.
     *
     * @param string $level
     * @param string[] $beings The sack.
     * @param array $opts ease (0, 1 or 2) and calm (1: «sin prisa»).
     * @return array
     */
    public static function start(string $level, array $beings, array $opts = []): array {
        $l = self::LEVELS[$level];
        $calm = (int) ($opts['calm'] ?? 0);
        if ($calm && $l['calm'] && count($beings) > $l['calm']) {
            $beings = array_slice($beings, 0, $l['calm']);
        }
        $ease = $level === 'sala' ? (int) ($opts['ease'] ?? 0) : 0;
        return [
            'v' => self::V, 'level' => $level, 'sack' => $beings, 'next' => 0, 'grid' => array_fill(0, self::COLS, []),
            'ids' => 0, 'goal' => $l['goal'] - ($ease >= 2 ? 1 : 0), 'thread' => ($calm || $ease >= 1) ? 0 : $l['thread'],
            'badge' => $l['badge'], 'ease' => $ease, 't' => 0, 'touched' => 0, 'knots' => [], 'books' => 0,
            'score' => 0, 'best' => 0, 'over' => 0, 'won' => 0, 'why' => '',
            'lie' => 0, 'tricky' => 0, 'looks' => 0, 'autos' => 0, 'held' => 0,
        ];
    }

    /**
     * Columns where a being can go now.
     *
     * @param array $s
     * @return int[]
     */
    private static function open(array $s): array {
        $out = [];
        for ($c = 0; $c < self::COLS; $c++) {
            if (empty($s['knots'][$c]) && count($s['grid'][$c]) < self::ROWS) {
                $out[] = $c;
            }
        }
        return $out;
    }

    /**
     * What two pieces fuse into: '' (nothing), 'c:<class>' or 'g:<group>'.
     *
     * @param string $a
     * @param string $b
     * @return string
     */
    private static function fuse(string $a, string $b): string {
        $ca = self::class_of($a);
        $cb = self::class_of($b);
        if ($ca === $cb) {
            return 'c:' . $ca;
        }
        if (self::rank($a) === 1 && self::rank($b) === 1 && self::CLASSES[$ca][0] === self::CLASSES[$cb][0]) {
            return 'g:' . self::CLASSES[$ca][0];
        }
        return '';
    }

    /**
     * Whether the card of a class is on the shelf.
     *
     * @param array $s
     * @param string $cls
     * @return bool
     */
    private static function has_card(array $s, string $cls): bool {
        foreach ($s['grid'] as $col) {
            foreach ($col as $p) {
                if ($p['n'] === 'c:' . $cls) {
                    return true;
                }
            }
        }
        return false;
    }

    /**
     * Where a piece is now, by id.
     *
     * @param array $s
     * @param int $id
     * @return int[]|null
     */
    private static function find(array $s, int $id): ?array {
        for ($c = 0; $c < self::COLS; $c++) {
            foreach ($s['grid'][$c] as $r => $piece) {
                if ($piece['id'] === $id) {
                    return [$c, $r];
                }
            }
        }
        return null;
    }

    /**
     * Every piece, bottom to top and left to right.
     *
     * @param array $s
     * @return int[]
     */
    private static function movers(array $s): array {
        $out = [];
        for ($r = 0; $r < self::ROWS; $r++) {
            for ($c = 0; $c < self::COLS; $c++) {
                if ($r < count($s['grid'][$c])) {
                    $out[] = $s['grid'][$c][$r]['id'];
                }
            }
        }
        return $out;
    }

    /**
     * Fusions from one piece on, until nothing fuses (below, left, right, above).
     *
     * @param array $s
     * @param int $id
     */
    private static function settle(array &$s, int $id): void {
        $queue = [$id];
        $chain = 0;
        $guard = 0;
        $dirs = [[0, -1], [-1, 0], [1, 0], [0, 1]];
        while ($queue && $guard < 5000) {
            $guard++;
            $cur = array_shift($queue);
            $at = self::find($s, $cur);
            if (!$at) {
                continue;
            }
            [$c, $r] = $at;
            $me = $s['grid'][$c][$r];
            foreach ($dirs as $d) {
                $nc = $c + $d[0];
                $nr = $r + $d[1];
                if ($nc < 0 || $nc >= self::COLS || $nr < 0 || $nr >= count($s['grid'][$nc])) {
                    continue;
                }
                $other = $s['grid'][$nc][$nr];
                $into = self::fuse($me['n'], $other['n']);
                if (
                    $into !== '' && !empty(self::LEVELS[$s['level']]['kin']) && self::rank($me['n']) === 0
                        && self::rank($other['n']) === 0 && self::has_card($s, self::class_of($me['n']))
                ) {
                    // Its class has a card already: each being goes to its card.
                    $into = '';
                }
                if ($into === '') {
                    continue;
                }
                $chain++;
                $count = $me['k'] + $other['k'];
                if (self::rank($me['n']) === 0 && self::BEINGS[$me['n']][2]) {
                    $s['tricky']++;
                }
                if (self::rank($other['n']) === 0 && self::BEINGS[$other['n']][2]) {
                    $s['tricky']++;
                }
                array_splice($s['grid'][$nc], $nr, 1);
                if (str_starts_with($into, 'g:')) {
                    $at2 = self::find($s, $me['id']);
                    array_splice($s['grid'][$at2[0]], $at2[1], 1);
                    $s['books']++;
                    $s['score'] += $count * $chain;
                    $queue = self::movers($s);
                } else {
                    $at3 = self::find($s, $me['id']);
                    $s['grid'][$at3[0]][$at3[1]]['n'] = $into;
                    $s['grid'][$at3[0]][$at3[1]]['k'] = $count;
                    $s['score'] += $count * $chain;
                    if ($count >= self::CLASS_BOOK) {
                        array_splice($s['grid'][$at3[0]], $at3[1], 1);
                        $s['books']++;
                        $s['score'] += $count;
                        $queue = self::movers($s);
                    } else {
                        $queue = array_merge([$me['id']], self::movers($s));
                    }
                }
                break;
            }
        }
        if ($chain > $s['best']) {
            $s['best'] = $chain;
        }
    }

    /**
     * The Embrollo's column: over a different being that moves the same way.
     *
     * @param array $s
     * @return int
     */
    private static function embrollo(array $s): int {
        $b = $s['sack'][$s['next']];
        $cols = self::open($s);
        if (!$cols) {
            return -1;
        }
        $m = self::BEINGS[$b][1];
        $cls = self::BEINGS[$b][0];
        foreach ($cols as $col) {
            $top = $s['grid'][$col] ? $s['grid'][$col][count($s['grid'][$col]) - 1]['n'] : null;
            if ($top !== null && self::moves($top) === $m && self::class_of($top) !== $cls) {
                return $col;
            }
        }
        foreach ($cols as $col) {
            $top = $s['grid'][$col] ? $s['grid'][$col][count($s['grid'][$col]) - 1]['n'] : null;
            if ($top !== null && self::moves($top) === $m) {
                return $col;
            }
        }
        $best = $cols[0];
        foreach ($cols as $col) {
            if (count($s['grid'][$col]) < count($s['grid'][$best])) {
                $best = $col;
            }
        }
        return $best;
    }

    /**
     * Whether a column reaches the top row.
     *
     * @param array $s
     * @return bool
     */
    private static function full(array $s): bool {
        for ($c = 0; $c < self::COLS; $c++) {
            if (count($s['grid'][$c]) >= self::ROWS) {
                return true;
            }
        }
        return false;
    }

    /**
     * Drops the hanging being in a column, by the student ('s') or the Embrollo ('e').
     *
     * @param array $s
     * @param int $col
     * @param string $by
     * @return bool Whether it could.
     */
    public static function drop(array &$s, int $col, string $by = 's'): bool {
        if (
            $s['over'] || $col < 0 || $col >= self::COLS || !empty($s['knots'][$col]) ||
                count($s['grid'][$col]) >= self::ROWS
        ) {
            return false;
        }
        $b = $s['sack'][$s['next']];
        $s['ids']++;
        $id = $s['ids'];
        $below = $s['grid'][$col] ? $s['grid'][$col][count($s['grid'][$col]) - 1] : null;
        if (
            $by !== 'e' && $below && self::class_of($below['n']) !== self::BEINGS[$b][0] &&
                self::moves($below['n']) === self::BEINGS[$b][1]
        ) {
            $s['lie']++;
        }
        $s['grid'][$col][] = ['id' => $id, 'n' => $b, 'k' => 1];
        if ($by === 'e') {
            $s['autos']++;
        }
        $s['touched'] = 1;
        $s['next']++;
        $s['t'] = 0;
        self::settle($s, $id);
        // Knots, in the order the browser walks them (columns in ascending order).
        ksort($s['knots']);
        foreach (array_keys($s['knots']) as $k) {
            $s['knots'][$k]--;
            if ($s['knots'][$k] <= 0) {
                unset($s['knots'][$k]);
            }
        }
        $l = self::LEVELS[$s['level']];
        if ($l['knot'] && $s['next'] % $l['knot'] === 0 && $s['next'] < count($s['sack'])) {
            $cols = self::open($s);
            if (count($cols) > 2) {
                $low = $cols[0];
                foreach ($cols as $c) {
                    if (count($s['grid'][$c]) < count($s['grid'][$low])) {
                        $low = $c;
                    }
                }
                $s['knots'][$low] = 3;
            }
        }
        if ($s['books'] >= $s['goal']) {
            $s['over'] = 1;
            $s['won'] = 1;
            $s['why'] = 'books';
        } else if (self::full($s)) {
            if ($s['ease'] >= 2) {
                $tall = 0;
                for ($c2 = 1; $c2 < self::COLS; $c2++) {
                    if (count($s['grid'][$c2]) > count($s['grid'][$tall])) {
                        $tall = $c2;
                    }
                }
                array_pop($s['grid'][$tall]);
                $s['held']++;
            } else {
                $s['over'] = 1;
                $s['why'] = 'full';
            }
        }
        if (!$s['over'] && $s['next'] >= count($s['sack'])) {
            $s['over'] = 1;
            $s['why'] = 'empty';
        }
        if (!$s['over'] && !self::open($s)) {
            $s['over'] = 1;
            $s['why'] = 'full';
        }
        return true;
    }

    /**
     * A tenth of a second: when the thread runs out, the Embrollo drops the being himself.
     *
     * @param array $s
     * @return bool Whether he dropped it (or the shelf ended).
     */
    public static function tick(array &$s): bool {
        if ($s['over'] || !$s['thread'] || !$s['touched']) {
            return false;
        }
        $s['t']++;
        if ($s['t'] >= $s['thread']) {
            $col = self::embrollo($s);
            if ($col < 0) {
                $s['over'] = 1;
                $s['why'] = 'full';
                return true;
            }
            self::drop($s, $col, 'e');
            return true;
        }
        return false;
    }

    /**
     * The log from its text: entries of another shape are left out.
     *
     * @param string $text
     * @return array [[step, column or 'l' or 'e'], …]
     */
    public static function unpack(string $text): array {
        $out = [];
        foreach (explode(';', $text) as $part) {
            if (preg_match('/^(\d{1,6})(?:c([0-5])|([le]))$/', $part, $m)) {
                $out[] = [(int) $m[1], ($m[3] ?? '') !== '' ? $m[3] : (int) $m[2]];
            }
        }
        return $out;
    }

    /**
     * What is kept and what the teacher sees.
     *
     * @param array $s
     * @return array
     */
    public static function result(array $s): array {
        return [
            'v' => self::V, 'level' => $s['level'], 'won' => $s['won'], 'why' => $s['why'], 'books' => $s['books'],
            'goal' => $s['goal'], 'used' => $s['next'], 'left' => count($s['sack']) - $s['next'], 'score' => $s['score'],
            'best' => $s['best'],
            'signals' => ['lie' => $s['lie'], 'tricky' => $s['tricky'], 'looks' => $s['looks'], 'autos' => $s['autos'],
                'held' => $s['held']],
        ];
    }

    /**
     * What the server does: plays the log again and says what came out.
     *
     * @param string $level
     * @param int $seed
     * @param string|array $log
     * @param array $opts ease, calm.
     * @return array The result.
     */
    public static function replay(string $level, int $seed, $log, array $opts = []): array {
        if (is_string($log)) {
            $log = self::unpack($log);
        }
        $s = self::start($level, self::sack($level, $seed), $opts);
        foreach ($log as $entry) {
            if ($s['over']) {
                break;
            }
            $step = (int) $entry[0];
            $what = $entry[1];
            if ($what === 'l') {
                $s['looks']++;
                continue;
            }
            if ($what === 'e') {
                if ($s['thread'] && $s['touched']) {
                    while (!$s['over'] && $s['t'] < $s['thread']) {
                        if (self::tick($s)) {
                            break;
                        }
                    }
                }
                continue;
            }
            if ($s['thread'] && $s['touched'] && $step >= $s['thread']) {
                continue;
            }
            self::drop($s, (int) $what, 's');
        }
        return self::result($s);
    }
}
