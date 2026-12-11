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
 * Tests for the escapes of the Embrollo after the end of the path: once a day, sealed by the server, never the same
 * place two days running, put back in the basket once a day and only where he is.
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\climb
 */
#[\PHPUnit\Framework\Attributes\CoversClass(climb::class)]
final class climb_escape_test extends \advanced_testcase {
    /** @var string Prefix of the plugin tables. */
    private const T = 'local_oksigeniatesape_';

    /** @var string[] The six places of the path, in its order. */
    private const PLACES = ['claro', 'biblioteca', 'bosque', 'jardin', 'lago', 'torre'];

    /**
     * A course with the mission of the path and a student with their character in it.
     *
     * @return array course, user, char, mission.
     */
    private function student(): array {
        $this->resetAfterTest();
        $this->setAdminUser();
        $dg = $this->getDataGenerator();
        $course = $dg->create_course();
        regions::save($course->id, ['enabled' => 1, 'weeklycap' => 0]);
        $mission = missions::install($course->id, 'claro', 'valley', 'es');
        $user = $dg->create_and_enrol($course, 'student');
        $char = characters::create($user->id, 'sage', 'f');
        engine::member($char, $course->id);
        return [$course, $user, $char, $mission];
    }

    public function test_no_escape_before_the_end(): void {
        [$course, $user] = $this->student();
        $state = climb::state($course->id, $user->id);
        $this->assertArrayNotHasKey('escape', $state);
        // Without the end, putting him back does nothing.
        climb::escape($course->id, $user->id, 'claro');
        $this->assertArrayNotHasKey('escape', climb::state($course->id, $user->id));
    }

    public function test_the_place_is_sealed_and_never_the_same_two_days_running(): void {
        [, , $char] = $this->student();
        $other = characters::create($this->getDataGenerator()->create_user()->id, 'scout', 'm');
        $start = gmmktime(12, 0, 0, 1, 1, 2027);
        $seen = [];
        $before = '';
        $differs = 0;
        for ($i = 0; $i < 400; $i++) {
            $day = gmdate('Ymd', $start + $i * DAYSECS);
            $place = climb::escape_place($char, $day, self::PLACES);
            $this->assertContains($place, self::PLACES);
            // The same student, the same day: the same place.
            $this->assertSame($place, climb::escape_place($char, $day, self::PLACES));
            $this->assertNotSame($before, $place, 'Two days running at ' . $place . ' (' . $day . ')');
            $before = $place;
            $seen[$place] = ($seen[$place] ?? 0) + 1;
            $differs += $place !== climb::escape_place($other, $day, self::PLACES) ? 1 : 0;
        }
        // Every place, about as often as the others; and another student goes elsewhere on most days.
        $this->assertCount(6, $seen);
        foreach ($seen as $times) {
            $this->assertGreaterThanOrEqual(60, $times);
        }
        $this->assertGreaterThan(200, $differs);
    }

    public function test_the_key_of_the_site_seals_it(): void {
        [, , $char] = $this->student();
        $days = array_map(fn($i) => gmdate('Ymd', gmmktime(12, 0, 0, 3, 1, 2027) + $i * DAYSECS), range(0, 29));
        $first = array_map(fn($d) => climb::escape_place($char, $d, self::PLACES), $days);
        set_config('escapesecret', str_repeat('x', 48), 'local_oksigeniatesape');
        $second = array_map(fn($d) => climb::escape_place($char, $d, self::PLACES), $days);
        $this->assertNotSame($first, $second);
    }

    public function test_the_day_is_the_one_of_the_site(): void {
        $this->resetAfterTest();
        // 23:30 in UTC on the 9th: still the 9th in London, already the 10th in Madrid.
        $now = gmmktime(23, 30, 0, 12, 9, 2026);
        $this->setTimezone('Europe/London');
        $this->assertSame('20261209', climb::today($now));
        $this->setTimezone('Europe/Madrid');
        $this->assertSame('20261210', climb::today($now));
    }

    public function test_he_is_put_back_once_a_day_and_only_where_he_is(): void {
        global $DB;
        [$course, $user, $char, $mission] = $this->student();
        climb::mark($course->id, $user->id, 'torfinale', 'yes');
        $state = climb::state($course->id, $user->id);
        $this->assertArrayHasKey('escape', $state);
        $escape = $state['escape'];
        $this->assertSame(climb::today(), $escape['day']);
        $this->assertContains($escape['place'], self::PLACES);
        $this->assertFalse($escape['caught']);
        $this->assertSame([], $escape['log']);
        // Somewhere else: nothing.
        $elsewhere = current(array_diff(self::PLACES, [$escape['place']]));
        climb::escape($course->id, $user->id, $elsewhere);
        $this->assertFalse(climb::state($course->id, $user->id)['escape']['caught']);
        // Where he is: caught, once, in the notebook with its verb.
        $state = climb::escape($course->id, $user->id, $escape['place']);
        $this->assertTrue($state['escape']['caught']);
        $verbs = ['claro' => 'sniff', 'biblioteca' => 'look', 'bosque' => 'track', 'jardin' => 'light', 'lago' => 'call',
            'torre' => 'look'];
        $day = $escape['day'];
        $this->assertSame([['day' => substr($day, 0, 4) . '-' . substr($day, 4, 2) . '-' . substr($day, 6, 2),
            'place' => $escape['place'], 'verb' => $verbs[$escape['place']]]], $state['escape']['log']);
        climb::escape($course->id, $user->id, $escape['place']);
        $this->assertSame(1, $DB->count_records(self::T . 'found', ['charid' => $char->id, 'kind' => 'escape']));
        // The days before, in the notebook in their order, oldest first; no total.
        foreach (['20261201=lago', '20261203=bosque'] as $code) {
            $DB->insert_record(self::T . 'found', (object) ['charid' => $char->id, 'courseid' => $course->id,
                'missionid' => $mission->id, 'kind' => 'escape', 'code' => $code, 'timecreated' => time()]);
        }
        $log = climb::state($course->id, $user->id)['escape']['log'];
        $this->assertSame(['2026-12-01', '2026-12-03'], array_slice(array_column($log, 'day'), 0, 2));
        $this->assertSame(['lago', 'bosque'], array_slice(array_column($log, 'place'), 0, 2));
        $this->assertSame(['call', 'track'], array_slice(array_column($log, 'verb'), 0, 2));
    }

    public function test_a_test_of_the_browser_can_force_the_place_of_one_character(): void {
        [$course, $user, $char] = $this->student();
        $other = characters::create($this->getDataGenerator()->create_user()->id, 'scout', 'm');
        climb::mark($course->id, $user->id, 'torfinale', 'yes');
        set_config('escapetest', $char->id . '=jardin', 'local_oksigeniatesape');
        $this->assertSame('jardin', climb::state($course->id, $user->id)['escape']['place']);
        $days = array_map(fn($i) => gmdate('Ymd', gmmktime(12, 0, 0, 5, 1, 2027) + $i * DAYSECS), range(0, 9));
        $this->assertNotSame(['jardin'], array_values(array_unique(array_map(
            fn($d) => climb::escape_place($other, $d, self::PLACES),
            $days
        ))));
    }

    public function test_the_privacy_export_and_delete_keep_the_escapes(): void {
        global $DB;
        [$course, $user, $char] = $this->student();
        climb::mark($course->id, $user->id, 'torfinale', 'yes');
        $place = climb::state($course->id, $user->id)['escape']['place'];
        climb::escape($course->id, $user->id, $place);
        $context = \context_course::instance($course->id);
        $writer = \core_privacy\local\request\writer::with_context($context);
        $list = new \core_privacy\local\request\approved_contextlist($user, 'local_oksigeniatesape', [$context->id]);
        \local_oksigeniatesape\privacy\provider::export_user_data($list);
        $this->assertTrue($writer->has_any_data());
        \local_oksigeniatesape\privacy\provider::delete_data_for_user($list);
        $this->assertSame(0, $DB->count_records(self::T . 'found', ['charid' => $char->id, 'kind' => 'escape']));
    }
}
