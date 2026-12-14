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

namespace local_oksigeniatesape\privacy;

use core_privacy\local\request\approved_contextlist;
use core_privacy\local\request\approved_userlist;
use core_privacy\local\request\userlist;
use core_privacy\local\request\writer;
use core_privacy\tests\provider_testcase;
use local_oksigeniatesape\local\cases as play;
use local_oksigeniatesape\local\missions;
use local_oksigeniatesape\local\regions;

/**
 * Tests for the personal data of a case played by teams: found, exported, and taken out of the team without taking
 * what the team found.
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\privacy\cases
 */
#[\PHPUnit\Framework\Attributes\CoversClass(cases::class)]
final class cases_test extends provider_testcase {
    /** @var string Prefix of the plugin tables. */
    private const T = 'local_oksigeniatesape_';

    /**
     * A class of the pond case: Ana takes a sample and chooses her voice, Leo asks Pilar; both in one team.
     *
     * @return \stdClass
     */
    private function make_case(): \stdClass {
        global $DB;
        $dg = $this->getDataGenerator();
        $w = new \stdClass();
        $w->course = $dg->create_course();
        $w->ctx = \context_course::instance($w->course->id);
        regions::save($w->course->id, ['enabled' => 1, 'weeklycap' => 0]);
        missions::install($w->course->id, 'estanque', 'valley', 'gen');
        $w->ana = $dg->create_and_enrol($w->course, 'student', ['firstname' => 'Ana']);
        $w->leo = $dg->create_and_enrol($w->course, 'student', ['firstname' => 'Leo']);
        play::save_teams($w->course->id, [['id' => 0, 'name' => 'Las ranas', 'members' => [$w->ana->id, $w->leo->id]]]);
        play::move($w->course->id, 2, 'investigate');
        $roles = [];
        foreach ($DB->get_records(self::T . 'cmember', ['courseid' => $w->course->id]) as $m) {
            foreach (explode(',', $m->roles) as $r) {
                $roles[$r] = (int) $m->userid;
            }
        }
        play::act($w->course->id, $roles['water'], 'water', 'middle.noon');
        play::act($w->course->id, $roles['talk'], 'visit', 'pilar');
        play::act($w->course->id, $roles['talk'], 'ask', 'pilar.1');
        play::act($w->course->id, $w->ana->id, 'form', 'f');
        $w->roles = $roles;
        return $w;
    }

    public function test_the_course_of_a_case_is_found_for_its_students(): void {
        $this->resetAfterTest();
        $w = $this->make_case();
        $contexts = provider::get_contexts_for_userid($w->ana->id)->get_contextids();
        $this->assertContainsEquals($w->ctx->id, $contexts);
        $users = new userlist($w->ctx, 'local_oksigeniatesape');
        provider::get_users_in_context($users);
        $this->assertEqualsCanonicalizing([(int) $w->ana->id, (int) $w->leo->id], array_map('intval', $users->get_userids()));
    }

    public function test_a_student_gets_their_team_their_voice_and_what_they_did(): void {
        $this->resetAfterTest();
        $w = $this->make_case();
        $this->export_context_data_for_user($w->ana->id, $w->ctx, 'local_oksigeniatesape');
        $path = [get_string('pluginname', 'local_oksigeniatesape'), get_string('privacy:path:case', 'local_oksigeniatesape')];
        $data = writer::with_context($w->ctx)->get_data($path);
        $this->assertSame('Las ranas', $data->team);
        $this->assertSame('f', $data->voice);
        $mine = array_column($data->done, 'kind');
        $this->assertSame($w->roles['water'] === (int) $w->ana->id, in_array('water', $mine, true));
        $this->assertSame($w->roles['talk'] === (int) $w->ana->id, in_array('ask', $mine, true));
    }

    public function test_a_student_who_goes_leaves_what_the_team_found(): void {
        global $DB;
        $this->resetAfterTest();
        $w = $this->make_case();
        $list = new approved_contextlist($w->ana, 'local_oksigeniatesape', [$w->ctx->id]);
        provider::delete_data_for_user($list);
        $this->assertFalse($DB->record_exists(self::T . 'cmember', ['userid' => $w->ana->id]));
        $this->assertFalse($DB->record_exists(self::T . 'cevent', ['userid' => $w->ana->id]));
        $this->assertFalse($DB->record_exists(self::T . 'ccard', ['userid' => $w->ana->id]));
        $this->assertTrue($DB->record_exists(self::T . 'cmember', ['userid' => $w->leo->id]));
        $this->assertSame(2, $DB->count_records(self::T . 'ccard'));

        provider::delete_data_for_users(new approved_userlist($w->ctx, 'local_oksigeniatesape', [$w->leo->id]));
        $this->assertSame(0, $DB->count_records(self::T . 'cmember'));
        $this->assertSame(2, $DB->count_records(self::T . 'ccard'));

        provider::delete_data_for_all_users_in_context($w->ctx);
        foreach (['cteam', 'cmember', 'cevent', 'ccard', 'cclass'] as $table) {
            $this->assertSame(0, $DB->count_records(self::T . $table), $table);
        }
    }
}
