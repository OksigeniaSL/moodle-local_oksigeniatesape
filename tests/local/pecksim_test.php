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
 * Tests for the rules of «Ojo de pájaro» on the server: the games recorded with the automatic players of the browser
 * (tests/fixtures/pecksim/) give here what they gave there, so the server and the browser agree (tests/pecksim.test.js
 * plays the same ones in Node).
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\pecksim
 */
#[\PHPUnit\Framework\Attributes\CoversClass(pecksim::class)]
final class pecksim_test extends \advanced_testcase {
    /**
     * The recorded games.
     *
     * @return array
     */
    public static function games_provider(): array {
        $out = [];
        foreach (glob(__DIR__ . '/../fixtures/pecksim/*.json') as $file) {
            $out[basename($file, '.json')] = [json_decode(file_get_contents($file), true)];
        }
        return $out;
    }

    /**
     * Each recorded game gives the same result.
     *
     * @dataProvider games_provider
     * @param array $game
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('games_provider')]
    public function test_a_recorded_game_gives_the_same(array $game): void {
        $this->assertSame(pecksim::V, $game['v']);
        $s = pecksim::replay($game['level'], $game['seed'], $game['log'], $game['opts']);
        $this->assertSame(json_encode($game['result']), json_encode(pecksim::result($s)));
    }

    public function test_there_are_games_of_every_place_and_way(): void {
        $games = array_column(self::games_provider(), 0);
        $this->assertGreaterThanOrEqual(30, count($games));
        $this->assertEqualsCanonicalizing(
            array_keys(pecksim::levels()),
            array_values(array_unique(array_column($games, 'level')))
        );
        $this->assertContains(1, array_map(fn($p) => (int) $p['opts']['steps'], $games));
        $this->assertContains(2, array_map(fn($p) => (int) $p['opts']['ease'], $games));
        $this->assertContains(0, array_map(fn($p) => (int) $p['result']['won'], $games));
        $this->assertContains(1, array_map(fn($p) => (int) $p['result']['won'], $games));
        $this->assertContains(1, array_map(fn($p) => (int) $p['result']['betok'], $games));
        $this->assertContains(1, array_map(fn($p) => (int) ($p['result']['scares'] > 0), $games));
    }

    public function test_a_moth_shows_as_far_as_its_colour_is_from_the_bark(): void {
        $this->assertSame(0, pecksim::shows(1, 1));
        $this->assertSame(6, pecksim::shows(7, 1));
        $this->assertSame(6, pecksim::shows(1, 7));
        $this->assertSame(1103527590, pecksim::rnd(1));
    }

    public function test_a_moth_never_changes_its_colour_and_the_young_come_from_the_ones_left(): void {
        $c = pecksim::course('abedul', 77);
        $s = pecksim::start('abedul', $c, []);
        $colours = array_column($s['moths'], 1);
        pecksim::step($s, [['n']], $c);
        // Peck the seven darkest, the first morning's ration: what is left is pale, and so are all the young.
        $order = array_keys($colours);
        usort($order, fn($a, $b) => $colours[$b] <=> $colours[$a]);
        foreach (array_slice($order, 0, 7) as $k => $i) {
            for ($w = 0; $w < 9; $w++) {
                pecksim::step($s, [], $c);
            }
            pecksim::step($s, [['p', $i]], $c);
        }
        $this->assertSame('w', $s['phase']);
        $this->assertSame([[9, 0]], $s['left']);
        foreach ($s['moths'] as $m) {
            $this->assertLessThanOrEqual(5, $m[1]);
        }
    }

    public function test_the_bets_are_taken_only_at_their_noons_and_all_have_to_be_right(): void {
        // The birch: one bet, at the third noon. The sooty trunk: at the first noon too.
        foreach (['abedul' => [3], 'hollin' => [1, 3]] as $level => $noons) {
            $c = pecksim::course($level, 5);
            $s = pecksim::start($level, $c, []);
            pecksim::step($s, [['b', 2]], $c);
            $this->assertSame(-1, $s['bet'], $level);
            $right = 0;
            for ($m = 1; $m <= 3; $m++) {
                pecksim::step($s, [['n']], $c);
                while ($s['phase'] === 'm') {
                    pecksim::step($s, [], $c);
                }
                $this->assertSame(in_array($m, $noons, true), pecksim::bet_due($s), $level . ' ' . $m);
                if (pecksim::bet_due($s)) {
                    $kind = pecksim::kind($s);
                    pecksim::step($s, [['b', $kind]], $c);
                    $this->assertSame(1, $s['lastok']);
                    $right++;
                    $this->assertFalse(pecksim::bet_due($s));
                }
            }
            $this->assertSame(count($noons), $right);
            $this->assertSame(1, $s['betok'], $level);
        }
        // One bet wrong is enough to lose the place, with the nests full.
        $c = pecksim::course('hollin', 5);
        $s = pecksim::start('hollin', $c, []);
        for ($m = 1; $m <= 3; $m++) {
            pecksim::step($s, [['n']], $c);
            while ($s['phase'] === 'm') {
                pecksim::step($s, [], $c);
            }
            if (pecksim::bet_due($s)) {
                $kind = pecksim::kind($s);
                pecksim::step($s, [['b', $m === 1 ? ($kind + 1) % 3 : $kind]], $c);
            }
        }
        $this->assertSame(1, $s['betn']);
        $this->assertSame(0, $s['betok']);
    }

    public function test_a_touch_while_the_bird_eats_waits_its_turn(): void {
        $c = pecksim::course('abedul', 31);
        $s = pecksim::start('abedul', $c, []);
        pecksim::step($s, [['n']], $c);
        $alive = array_keys(array_filter($s['moths'], fn($m) => $m[1] >= 5));
        pecksim::step($s, [['p', $alive[0]], ['p', $alive[1]]], $c);
        $this->assertSame(1, $s['eaten']);
        $this->assertSame([$alive[1]], $s['queue']);
        for ($w = 0; $w < 10; $w++) {
            pecksim::step($s, [], $c);
        }
        $this->assertSame(2, $s['eaten']);
        $this->assertSame(1, $s['queued']);
    }

    public function test_the_creature_sends_the_bird_to_the_best_hidden_moth(): void {
        $c = pecksim::course('abedul', 32);
        $s = pecksim::start('abedul', $c, []);
        pecksim::step($s, [['n']], $c);
        pecksim::step($s, [['k']], $c);
        $smelt = array_values(array_filter($s['ev'], fn($e) => $e[0] === 'huele'));
        $h = $smelt[0][1];
        // The one that shows least on the pale bark; the bird waits until its trail has been seen, then eats it.
        $this->assertLessThanOrEqual(1, pecksim::shows($s['moths'][$h][1], 1));
        $this->assertSame(0, $s['eaten']);
        for ($w = 0; $w < 17; $w++) {
            pecksim::step($s, [], $c);
        }
        $this->assertSame(0, $s['moths'][$h][5]);
        $this->assertSame(1, $s['eaten']);
    }

    public function test_on_the_third_morning_a_moth_flies_to_the_other_trunk(): void {
        $c = pecksim::course('troncos', 33);
        $s = pecksim::start('troncos', $c, []);
        for ($m = 0; $m < 3; $m++) {
            pecksim::step($s, [['n']], $c);
            while ($s['phase'] === 'm' && $s['flown'] < 0) {
                pecksim::step($s, [], $c);
            }
        }
        $this->assertSame(3, $s['morn']);
        $this->assertGreaterThanOrEqual(0, $s['flown']);
        $per = array_count_values(array_column($s['moths'], 0));
        $this->assertNotSame($per[0], $per[1]);
    }

    /**
     * Every noon of every recorded game: the young come from the parents in sight, each parent with as many young as
     * the others (or one more), and each young with its parent's colour or a shade next to it.
     *
     * @dataProvider games_provider
     * @param array $game
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('games_provider')]
    public function test_the_young_come_from_the_parents_at_every_noon(array $game): void {
        $c = pecksim::course($game['level'], $game['seed']);
        $s = pecksim::start($game['level'], $c, $game['opts']);
        $entries = pecksim::unpack($game['log']);
        $k = 0;
        $guard = 0;
        $noons = 0;
        while (!$s['over'] && $guard < 60000) {
            $guard++;
            $now = [];
            while ($k < count($entries) && $entries[$k][0] <= $s['t']) {
                $now[] = array_slice($entries[$k], 1);
                $k++;
            }
            if ($k >= count($entries) && !$now && pecksim::waiting($s)) {
                break;
            }
            $before = array_values(array_filter($s['moths'], fn($m) => $m[5]));
            pecksim::step($s, $now, $c);
            if (!in_array('mediodia', array_column($s['ev'], 0), true)) {
                continue;
            }
            $noons++;
            foreach ($s['lineage'] as $ti => $line) {
                $parents = $s['parents'][$ti];
                $n = count($line);
                $p = count($parents);
                $per = array_count_values(array_column($line, 0));
                // Every parent has young (on the two trunks, a moth that flew across can leave one parent too many).
                $this->assertCount(min($p, $n), $per);
                foreach ($per as $young) {
                    $this->assertContains($young, [intdiv($n, $p), intdiv($n + $p - 1, $p)]);
                }
                foreach ($line as [, $from, $col]) {
                    $this->assertContains($from, $parents);
                    $this->assertLessThanOrEqual(1, abs($col - $from));
                }
                // The parents in sight are the moths left on that trunk, no more and no fewer.
                $alive = array_filter($before, fn($m) => $m[0] === $ti);
                $this->assertLessThanOrEqual(count($alive), $p);
                $this->assertGreaterThanOrEqual(count($alive) - count($now) - 1, $p);
            }
        }
        $this->assertGreaterThan(0, $noons);
    }

    public function test_a_log_that_is_not_a_log_plays_nothing(): void {
        $this->assertSame([], pecksim::unpack('x;12q;3p;4n5'));
        $s = pecksim::replay('troncos', 9, 'nonsense');
        $this->assertSame(0, $s['won']);
        $this->assertSame(0, $s['eaten']);
    }
}
