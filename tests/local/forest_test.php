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
 * Tests for the third place of the climb of the Claro, the Bosque: its scenes on the path after the Library's, with
 * their place, and its lantern, lit once its wood and its duel are done, with its gems and the verb of the creature (to
 * track).
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\climb
 */
#[\PHPUnit\Framework\Attributes\CoversClass(climb::class)]
final class forest_test extends \advanced_testcase {
    /** @var string Prefix of the plugin tables. */
    private const T = 'local_oksigeniatesape_';

    public function test_the_forest_lights_its_own_lantern(): void {
        global $DB;
        $this->resetAfterTest();
        $this->setAdminUser();
        $dg = $this->getDataGenerator();
        $course = $dg->create_course();
        regions::save($course->id, ['enabled' => 1, 'weeklycap' => 0]);
        $mission = missions::install($course->id, 'claro', 'valley', 'es');
        $user = $dg->create_and_enrol($course, 'student');
        $char = characters::create($user->id, 'sage', 'f');
        engine::member($char, $course->id);
        $this->setUser($user);

        // On the path, its scenes after the Library's, in their order: the wood and the duel, then the cave and the tangle
        // for who arrives.
        $state = climb::state($course->id, $user->id);
        $forest = array_values(array_filter($state['scenes'], fn($s) => $s['chapter'] === 'bosque'));
        $this->assertSame(['F1-oscuras', 'F1-duelo', 'F1-cueva', 'F1-marana'], array_column($forest, 'code'));
        $this->assertSame([false, false, true, true], array_column($forest, 'quest'));
        $codes = array_column($state['scenes'], 'code');
        $this->assertGreaterThan(array_search('B1-atico', $codes), array_search('F1-oscuras', $codes));
        $this->assertSame('bosque', $state['climb']['forest']['chapter']);
        $this->assertSame('lit:biblioteca', $state['climb']['forest']['opens']);

        // Its lantern does not light before its wood and its duel are done.
        $before = $state['gems'];
        $this->assertSame([], climb::light($course->id, $user->id, null, 'bosque')['lanterns']);
        foreach (['F1-oscuras', 'F1-duelo'] as $code) {
            $DB->insert_record(self::T . 'found', (object) ['charid' => $char->id, 'courseid' => $course->id,
                'missionid' => $mission->id, 'kind' => 'scene', 'code' => $code, 'timecreated' => time()]);
        }
        $state = climb::light($course->id, $user->id, null, 'bosque');
        $this->assertSame(['bosque'], $state['lanterns']);
        $this->assertSame($before + 5, $state['gems']);
        // Its verb: the creature tracks.
        $this->assertTrue($DB->record_exists(self::T . 'found', ['charid' => $char->id, 'kind' => 'verb', 'code' => 'track']));
        // Once only.
        $this->assertSame($before + 5, climb::light($course->id, $user->id, null, 'bosque')['gems']);

        // The marks of the Bosque are kept, once each: its bets, its secrets, the sleeper and the owl's pellet.
        foreach (['bosbetstart', 'secretowl', 'bossleeper', 'bospellet'] as $mark) {
            $this->assertContains($mark, climb::mark($course->id, $user->id, $mark, 'yes')['marks']);
        }
    }
}
