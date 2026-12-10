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
 * The fourth lantern of the mission claro, the Jardín: its chapter after the Bosque's, its own lantern and its verb.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
#[\PHPUnit\Framework\Attributes\CoversClass(climb::class)]
final class garden_test extends \advanced_testcase {
    /** @var string Prefix of the plugin tables. */
    private const T = 'local_oksigeniatesape_';

    public function test_the_garden_lights_its_own_lantern(): void {
        global $DB;
        $this->resetAfterTest();
        $this->setAdminUser();
        $dg = $this->getDataGenerator();
        $course = $dg->create_course();
        regions::save($course->id, ['enabled' => 1, 'weeklycap' => 0]);
        $mission = missions::install($course->id, 'claro', 'valley', 'es');
        $user = $dg->create_and_enrol($course, 'student');
        $char = characters::create($user->id, 'healer', 'm');
        engine::member($char, $course->id);
        $this->setUser($user);

        // On the path, its scenes after the Bosque's, in their order: the milkweed and the duel, then the wasps and the
        // swapped leaves for who arrives.
        $state = climb::state($course->id, $user->id);
        $garden = array_values(array_filter($state['scenes'], fn($s) => $s['chapter'] === 'jardin'));
        $this->assertSame(['G1-mudas', 'G1-duelo', 'G1-avispas', 'G1-cambiadas'], array_column($garden, 'code'));
        $this->assertSame([false, false, true, true], array_column($garden, 'quest'));
        $codes = array_column($state['scenes'], 'code');
        $this->assertGreaterThan(array_search('F1-marana', $codes), array_search('G1-mudas', $codes));
        $this->assertSame('jardin', $state['climb']['garden']['chapter']);
        $this->assertSame('lit:bosque', $state['climb']['garden']['opens']);

        // Its lantern does not light before its milkweed and its duel are done.
        $before = $state['gems'];
        $this->assertSame([], climb::light($course->id, $user->id, null, 'jardin')['lanterns']);
        foreach (['G1-mudas', 'G1-duelo'] as $code) {
            $DB->insert_record(self::T . 'found', (object) ['charid' => $char->id, 'courseid' => $course->id,
                'missionid' => $mission->id, 'kind' => 'scene', 'code' => $code, 'timecreated' => time()]);
        }
        $state = climb::light($course->id, $user->id, null, 'jardin');
        $this->assertSame(['jardin'], $state['lanterns']);
        $this->assertSame($before + 5, $state['gems']);
        // Its verb: the creature lights.
        $this->assertTrue($DB->record_exists(self::T . 'found', ['charid' => $char->id, 'kind' => 'verb', 'code' => 'light']));
        // Once only.
        $this->assertSame($before + 5, climb::light($course->id, $user->id, null, 'jardin')['gems']);

        // The marks of the Jardín are kept, once each: its bets, its secrets, the sleeper and the squirting cucumber.
        foreach (['jarbetstart', 'secretmimosa', 'jarsleeper', 'jarcucumber'] as $mark) {
            $this->assertContains($mark, climb::mark($course->id, $user->id, $mark, 'yes')['marks']);
        }
    }
}
