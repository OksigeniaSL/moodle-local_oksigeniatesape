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
 * Tests for the second place of the climb of the Claro, the Library: its scenes on the path with their place, and its
 * lantern, lit once its big room and its duel are done, with its gems and the verb of the creature (to look closer).
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\climb
 */
#[\PHPUnit\Framework\Attributes\CoversClass(climb::class)]
final class library_test extends \advanced_testcase {
    /** @var string Prefix of the plugin tables. */
    private const T = 'local_oksigeniatesape_';

    public function test_the_library_lights_its_own_lantern(): void {
        global $DB;
        $this->resetAfterTest();
        $this->setAdminUser();
        $dg = $this->getDataGenerator();
        $course = $dg->create_course();
        regions::save($course->id, ['enabled' => 1, 'weeklycap' => 0]);
        $mission = missions::install($course->id, 'claro', 'valley', 'es');
        $places = $DB->get_fieldset_select(self::T . 'chapter', 'code', 'missionid = ? ORDER BY sortorder, id', [$mission->id]);
        $this->assertSame(['claro', 'biblioteca', 'bosque', 'jardin', 'lago', 'torre'], array_values($places));
        $user = $dg->create_and_enrol($course, 'student');
        $char = characters::create($user->id, 'sage', 'f');
        engine::member($char, $course->id);
        $this->setUser($user);

        // On the path, the scenes of both places, each with its own; the Library's after the Claro's, in its order.
        $state = climb::state($course->id, $user->id);
        $library = array_values(array_filter($state['scenes'], fn($s) => $s['chapter'] === 'biblioteca'));
        $this->assertSame(['B1-estantes', 'B1-duelo', 'B1-sotano', 'B1-atico'], array_column($library, 'code'));
        $this->assertSame([false, false, true, true], array_column($library, 'quest'));
        $codes = array_column($state['scenes'], 'code');
        $this->assertGreaterThan(array_search('L2-prado', $codes), array_search('B1-estantes', $codes));
        $this->assertSame([], $state['lanterns']);
        $this->assertSame('biblioteca', $state['climb']['library']['chapter']);

        // Its lantern does not light before its big room and its duel are done.
        $before = $state['gems'];
        $state = climb::light($course->id, $user->id, null, 'biblioteca');
        $this->assertSame([], $state['lanterns']);
        $this->assertSame($before, $state['gems']);

        // Done (the cellar and the attic are for who arrives: the lantern does not wait for them).
        foreach (['B1-estantes', 'B1-duelo'] as $code) {
            $DB->insert_record(self::T . 'found', (object) ['charid' => $char->id, 'courseid' => $course->id,
                'missionid' => $mission->id, 'kind' => 'scene', 'code' => $code, 'timecreated' => time()]);
        }
        $state = climb::light($course->id, $user->id, null, 'biblioteca');
        $this->assertSame(['biblioteca'], $state['lanterns']);
        $this->assertSame($before + 5, $state['gems']);
        // Its verb: the creature looks closer; the first place's lantern is still unlit.
        $this->assertTrue($DB->record_exists(self::T . 'found', ['charid' => $char->id, 'kind' => 'verb', 'code' => 'look']));
        $this->assertFalse($state['paid']);
        $this->assertFalse($state['lantern']);
        // Once only.
        $this->assertSame($before + 5, climb::light($course->id, $user->id, null, 'biblioteca')['gems']);

        // The marks of the Library are kept, once each.
        $state = climb::mark($course->id, $user->id, 'secretmold', 'yes');
        $this->assertContains('secretmold', $state['marks']);
        $this->assertNotContains('nonsense', climb::mark($course->id, $user->id, 'nonsense', 'yes')['marks']);
    }
}
