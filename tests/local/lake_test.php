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
 * The fifth lantern of the mission claro, the Lago: its chapter after the Jardín's, its own lantern and its verb.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
#[\PHPUnit\Framework\Attributes\CoversClass(climb::class)]
final class lake_test extends \advanced_testcase {
    /** @var string Prefix of the plugin tables. */
    private const T = 'local_oksigeniatesape_';

    public function test_the_lake_lights_its_own_lantern(): void {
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

        // On the path, its scenes after the Jardín's, in their order: the pond and the duel, then the reed bed and the
        // bottom for who arrives.
        $state = climb::state($course->id, $user->id);
        $lake = array_values(array_filter($state['scenes'], fn($s) => $s['chapter'] === 'lago'));
        $this->assertSame(['P1-charca', 'P1-duelo', 'P1-carrizal', 'P1-fondo'], array_column($lake, 'code'));
        $this->assertSame([false, false, true, true], array_column($lake, 'quest'));
        $codes = array_column($state['scenes'], 'code');
        $this->assertGreaterThan(array_search('G1-cambiadas', $codes), array_search('P1-charca', $codes));
        $this->assertSame('lago', $state['climb']['lake']['chapter']);
        $this->assertSame('lit:jardin', $state['climb']['lake']['opens']);

        // Its lantern does not light before its pond and its duel are done.
        $before = $state['gems'];
        $this->assertSame([], climb::light($course->id, $user->id, null, 'lago')['lanterns']);
        foreach (['P1-charca', 'P1-duelo'] as $code) {
            $DB->insert_record(self::T . 'found', (object) ['charid' => $char->id, 'courseid' => $course->id,
                'missionid' => $mission->id, 'kind' => 'scene', 'code' => $code, 'timecreated' => time()]);
        }
        $state = climb::light($course->id, $user->id, null, 'lago');
        $this->assertSame(['lago'], $state['lanterns']);
        $this->assertSame($before + 5, $state['gems']);
        // Its verb: the creature calls.
        $this->assertTrue($DB->record_exists(self::T . 'found', ['charid' => $char->id, 'kind' => 'verb', 'code' => 'call']));
        // Once only.
        $this->assertSame($before + 5, climb::light($course->id, $user->id, null, 'lago')['gems']);

        // The marks of the Lago are kept, once each: its bets, its secrets, the sleeper, the spider and the calls.
        foreach (['lagbetstart', 'secretflea', 'lagsleeper', 'lagspider', 'lagcall'] as $mark) {
            $this->assertContains($mark, climb::mark($course->id, $user->id, $mark, 'yes')['marks']);
        }
    }
}
