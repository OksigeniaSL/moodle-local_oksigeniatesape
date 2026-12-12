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
 * Tests for the rules of «Cinco mudas» on the server: the games recorded with the automatic players of the browser
 * (tests/fixtures/moltsim/) give here what they gave there, so the server and the browser agree (tests/moltsim.test.js
 * plays the same ones in Node).
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\moltsim
 */
#[\PHPUnit\Framework\Attributes\CoversClass(moltsim::class)]
final class moltsim_test extends \advanced_testcase {
    /**
     * The recorded games.
     *
     * @return array
     */
    public static function games_provider(): array {
        $out = [];
        foreach (glob(__DIR__ . '/../fixtures/moltsim/*.json') as $file) {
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
        $this->assertSame(moltsim::V, $game['v']);
        $s = moltsim::replay($game['level'], $game['seed'], $game['log'], $game['opts']);
        $this->assertSame(json_encode($game['result']), json_encode(moltsim::result($s)));
    }

    public function test_there_are_games_of_every_place_and_way(): void {
        $games = array_column(self::games_provider(), 0);
        $this->assertGreaterThanOrEqual(27, count($games));
        $this->assertEqualsCanonicalizing(
            array_keys(moltsim::levels()),
            array_values(array_unique(array_column($games, 'level')))
        );
        $this->assertContains(1, array_map(fn($p) => (int) $p['opts']['steps'], $games));
        $this->assertContains(2, array_map(fn($p) => (int) $p['opts']['ease'], $games));
        $this->assertContains(0, array_map(fn($p) => (int) $p['result']['won'], $games));
        $this->assertContains(1, array_map(fn($p) => (int) ($p['result']['stings'] > 0), $games));
        $this->assertContains(1, array_map(fn($p) => (int) ($p['result']['puajs'] > 0), $games));
    }

    public function test_the_plant_is_the_same_for_the_same_seed_and_another_for_another(): void {
        $this->assertSame(moltsim::course('avispas', 77), moltsim::course('avispas', 77));
        $this->assertNotSame(moltsim::course('avispas', 77), moltsim::course('avispas', 78));
        $this->assertSame(1103527590, moltsim::rnd(1));
    }

    public function test_a_log_with_junk_plays_what_it_can(): void {
        $s = moltsim::replay('cambiadas', 5, '0g700.300;x;-4q;5zz;12g;40o;60g900.200', ['ease' => 0]);
        $this->assertSame(1, $s['over']);
        $this->assertSame(0, $s['won']);
        $this->assertSame(1, $s['smells']);
    }

    public function test_in_sin_prisa_a_wasp_does_not_wait_for_a_caterpillar_hidden_and_still(): void {
        $c = moltsim::course('avispas', 77);
        $s = moltsim::start('avispas', $c, ['first' => 0, 'ease' => 0, 'steps' => 0]);
        [$x, $y] = $c['covers'][0];
        moltsim::step($s, [['g', $x, $y]], $c);
        // Under the big leaf, still, with a wasp coming; then «Sin prisa» is switched on.
        for ($i = 0; $i < 5000; $i++) {
            // Arrived (its position is kept in sixteenths of a pixel).
            if (($s['warn'] || $s['wasp']) && $s['x'] === $x * 16 && $s['y'] === $y * 16) {
                break;
            }
            moltsim::step($s, [], $c);
        }
        moltsim::step($s, [['s']], $c);
        $this->assertSame(1, $s['steps']);
        $gone = false;
        for ($i = 0; $i < 3000 && !$gone; $i++) {
            moltsim::step($s, [], $c);
            $gone = in_array('escapa', array_column($s['ev'], 0), true);
        }
        // The wasp gave up without stinging; then the world waits for a touch again.
        $this->assertTrue($gone);
        $this->assertSame(0, $s['stings']);
        $t = $s['t'];
        moltsim::step($s, [], $c);
        $this->assertTrue(moltsim::waiting($s));
        $this->assertSame($t, $s['t']);
    }

    public function test_a_winner_weighs_what_a_monarch_gains_in_two_weeks(): void {
        $won = array_filter(array_column(self::games_provider(), 0), fn($p) => $p['result']['won'] === 1);
        $this->assertNotEmpty($won);
        foreach ($won as $p) {
            $this->assertSame(2016, $p['result']['w']);
            $this->assertSame(4, $p['result']['molts']);
        }
    }
}
