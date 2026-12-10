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
 * Tests for the rules of «Estantes revueltos» on the server: the plays recorded with the browser's rules
 * (tests/fixtures/shelfsim/) give here what they gave there (tests/shelfsim.test.js plays the same ones in Node).
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\shelfsim
 */
#[\PHPUnit\Framework\Attributes\CoversClass(shelfsim::class)]
final class shelfsim_test extends \advanced_testcase {
    /**
     * The recorded plays.
     *
     * @return array
     */
    public static function plays_provider(): array {
        $out = [];
        foreach (glob(__DIR__ . '/../fixtures/shelfsim/*.json') as $file) {
            $out[basename($file, '.json')] = [json_decode(file_get_contents($file), true)];
        }
        return $out;
    }

    /**
     * Each recorded play gives the same result.
     *
     * @dataProvider plays_provider
     * @param array $play
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('plays_provider')]
    public function test_a_recorded_play_gives_the_same(array $play): void {
        $this->assertSame(shelfsim::V, $play['v']);
        $this->assertSame(
            json_encode($play['result']),
            json_encode(shelfsim::replay($play['level'], $play['seed'], $play['log'], $play['opts']))
        );
    }

    public function test_there_are_plays_of_every_room_and_way(): void {
        $plays = array_column(self::plays_provider(), 0);
        $this->assertGreaterThanOrEqual(30, count($plays));
        $this->assertEqualsCanonicalizing(shelfsim::NAMES, array_values(array_unique(array_column($plays, 'level'))));
        $this->assertContains(1, array_map(fn($p) => (int) $p['opts']['calm'], $plays));
        $this->assertContains(2, array_map(fn($p) => (int) $p['opts']['ease'], $plays));
        // Some plays have beings the Embrollo dropped himself, when the thread ran out.
        $this->assertNotEmpty(array_filter($plays, fn($p) => str_contains($p['log'], 'e')));
    }

    public function test_the_sack_is_the_same_for_the_same_seed_and_another_for_another(): void {
        $this->assertSame(shelfsim::sack('sotano', 77), shelfsim::sack('sotano', 77));
        $this->assertNotSame(shelfsim::sack('sotano', 77), shelfsim::sack('sotano', 78));
        // As Math.imul gives it in the browser, and the first beings of a sack as app/shelfsim.js deals them.
        $this->assertSame(1103527590, shelfsim::rnd(1));
        $this->assertSame(
            ['pezcolores', 'pezcolores', 'trucha', 'libelula', 'hormiga', 'salmon'],
            array_slice(shelfsim::sack('sala', 5), 0, 6)
        );
    }

    public function test_a_log_with_junk_or_impossible_drops_plays_what_it_can(): void {
        $this->assertSame([[0, 2], [34, 'l'], [41, 5], [120, 'e']], shelfsim::unpack('0c2;34l;41c5;120e;x;9c7;;-1c1'));
        // A column out of the shelf is not an entry; a drop after the thread ran out is ignored.
        $r = shelfsim::replay('sala', 5, '0c0;500c1;0c9', []);
        $this->assertSame(1, $r['used']);
        $this->assertSame(0, $r['won']);
    }
}
