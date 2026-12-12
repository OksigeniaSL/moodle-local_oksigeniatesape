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
 * Tests for El impostor, the duel of proofs with intruders (the library): the intruder is picked first, and then its
 * trait cuts the thread while how it moves ties a knot; two knots lose, and the rematch cannot be lost.
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\scene_runner
 */
#[\PHPUnit\Framework\Attributes\CoversClass(scene_runner::class)]
final class intruder_test extends \advanced_testcase {
    /**
     * The duel of the library, with its rematch.
     *
     * @return array
     */
    private static function scene(): array {
        return ['start' => 'duelo', 'nodes' => [
            'duelo' => ['type' => 'duel', 'proof' => true, 'intruder' => true, 'objective' => 'SV-04', 'lose' => 2,
                'claims' => [
                    ['id' => 'aves', 'beings' => ['gorrion', 'paloma', 'murcielago'], 'intruder' => 'murcielago',
                        'proof' => 'pelo', 'lie' => 'alas'],
                    ['id' => 'peces', 'beings' => ['trucha', 'tiburon', 'delfin'], 'intruder' => 'delfin',
                        'proof' => 'leche', 'lie' => 'ola'],
                    ['id' => 'insectos', 'beings' => ['hormiga', 'escarabajo', 'arana'], 'intruder' => 'arana',
                        'proof' => 'patas', 'lie' => 'huellas'],
                ], 'won' => 'gana', 'lost' => 'pierde'],
            'pierde' => ['type' => 'story', 'next' => 'revancha'],
            'revancha' => ['type' => 'duel', 'of' => 'duelo', 'won' => 'gana', 'lost' => 'gana'],
            'gana' => ['type' => 'ending', 'outcome' => 'success'],
        ]];
    }

    public function test_the_intruder_and_its_trait_win_and_the_others_only_tremble(): void {
        $r = (new scene_runner(self::scene()))->run([
            ['n' => 'duelo', 'claim' => 'aves', 'pick' => 'paloma'],
            ['n' => 'duelo', 'claim' => 'aves', 'pick' => 'murcielago'],
            ['n' => 'duelo', 'claim' => 'aves', 'touch' => 'pelo'],
            ['n' => 'duelo', 'claim' => 'peces', 'pick' => 'delfin'],
            ['n' => 'duelo', 'claim' => 'peces', 'touch' => 'leche'],
            ['n' => 'duelo', 'claim' => 'insectos', 'pick' => 'arana'],
            ['n' => 'duelo', 'claim' => 'insectos', 'touch' => 'patas'],
        ]);
        $this->assertSame('gana', $r['ending']);
        $this->assertSame(
            ['won' => true, 'threads' => 3, 'knots' => 0, 'touched' => ['aves', 'peces', 'insectos']],
            $r['duels']['duelo']
        );
        $this->assertSame(['ok' => 3, 'total' => 3, 'first' => 3], $r['objectives']['SV-04']);
    }

    public function test_how_it_moves_or_the_thread_arriving_ties_knots_and_the_rematch_cannot_be_lost(): void {
        $r = (new scene_runner(self::scene()))->run([
            ['n' => 'duelo', 'claim' => 'aves', 'pick' => 'murcielago'],
            // The first one is only a warning that says why; the next two tie the knots.
            ['n' => 'duelo', 'claim' => 'aves', 'touch' => 'alas'],
            ['n' => 'duelo', 'claim' => 'aves', 'touch' => 'alas'],
            ['n' => 'duelo', 'claim' => 'aves', 'late' => 1],
            // The rematch: what is left, and a wrong bubble only makes him laugh.
            ['n' => 'revancha', 'claim' => 'aves', 'pick' => 'murcielago'],
            ['n' => 'revancha', 'claim' => 'aves', 'touch' => 'alas'],
            ['n' => 'revancha', 'claim' => 'aves', 'touch' => 'pelo'],
            ['n' => 'revancha', 'claim' => 'peces', 'pick' => 'delfin'],
            ['n' => 'revancha', 'claim' => 'peces', 'touch' => 'leche'],
            ['n' => 'revancha', 'claim' => 'insectos', 'pick' => 'arana'],
            ['n' => 'revancha', 'claim' => 'insectos', 'touch' => 'patas'],
        ]);
        $this->assertSame('gana', $r['ending']);
        $this->assertSame(['pierde', 'duelo'], [$r['path'][1], $r['path'][0]]);
        $this->assertSame(2, $r['duels']['duelo']['knots']);
        $this->assertFalse($r['duels']['duelo']['won']);
        $this->assertSame(0, $r['duels']['revancha']['knots']);
        $this->assertTrue($r['duels']['revancha']['won']);
    }

    public function test_a_bubble_before_its_intruder_or_a_being_of_another_case_is_refused(): void {
        foreach (
            [
            ['n' => 'duelo', 'claim' => 'aves', 'touch' => 'pelo'],
            ['n' => 'duelo', 'claim' => 'aves', 'pick' => 'delfin'],
            ] as $event
        ) {
            try {
                (new scene_runner(self::scene()))->run([$event]);
                $this->fail('Played: ' . json_encode($event));
            } catch (\moodle_exception $e) {
                $this->assertMatchesRegularExpression('/before its intruder|not a being of the case/', $e->debuginfo);
            }
        }
    }
}
