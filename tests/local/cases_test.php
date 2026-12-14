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
 * Tests for a case played by teams («El estanque sin ranas»): the teams of any size, the instruments, the outings of a
 * day, the questions of a visit, the powers, what the tablet is not told, and the finger along the stream.
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\cases
 */
#[\PHPUnit\Framework\Attributes\CoversClass(cases::class)]
final class cases_test extends \advanced_testcase {
    /** @var string Prefix of the plugin tables. */
    private const T = 'local_oksigeniatesape_';

    /**
     * A course with the pond case and some students.
     *
     * @param int $n Students.
     * @return \stdClass course, teacher and students.
     */
    private function make_class(int $n): \stdClass {
        $dg = $this->getDataGenerator();
        $w = new \stdClass();
        $w->course = $dg->create_course();
        regions::save($w->course->id, ['enabled' => 1, 'weeklycap' => 0]);
        missions::install($w->course->id, 'estanque', 'valley', 'gen');
        $w->teacher = $dg->create_and_enrol($w->course, 'editingteacher');
        $w->students = [];
        for ($i = 0; $i < $n; $i++) {
            $w->students[] = $dg->create_and_enrol($w->course, 'student');
        }
        return $w;
    }

    /**
     * One team with these students, the class in the investigation of the second session.
     *
     * @param \stdClass $w
     * @param int[] $userids
     * @return int[] userid => their instruments.
     */
    private function one_team(\stdClass $w, array $userids): array {
        global $DB;
        cases::save_teams($w->course->id, [['id' => 0, 'name' => 'Las ranas', 'members' => $userids]]);
        cases::move($w->course->id, 2, 'investigate');
        $roles = [];
        foreach ($DB->get_records(self::T . 'cmember', ['courseid' => $w->course->id]) as $m) {
            $roles[(int) $m->userid] = explode(',', $m->roles);
        }
        return $roles;
    }

    /**
     * The student of a team who carries an instrument.
     *
     * @param array $roles As one_team gives them.
     * @param string $role
     * @return int
     */
    private function who(array $roles, string $role): int {
        foreach ($roles as $u => $list) {
            if (in_array($role, $list, true)) {
                return $u;
            }
        }
        $this->fail('Nobody carries ' . $role);
    }

    public function test_the_pond_mission_is_a_case(): void {
        $this->resetAfterTest();
        $w = $this->make_class(1);
        $this->assertNotNull(cases::mission($w->course->id));
        $this->assertArrayHasKey('lab', cases::data($w->course->id));
    }

    /**
     * Class sizes and the teams the game proposes for them.
     *
     * @return array
     */
    public static function sizes_provider(): array {
        return [
            'two' => [2, [2]], 'three' => [3, [3]], 'five' => [5, [5]], 'seven' => [7, [4, 3]], 'nine' => [9, [5, 4]],
            'thirteen' => [13, [5, 4, 4]], 'twenty-five' => [25, [5, 4, 4, 4, 4, 4]], 'twenty-six' => [26, [4, 4, 4, 4, 4, 3, 3]],
        ];
    }

    /**
     * Teams of two to five, as many fours as fit.
     *
     * @dataProvider sizes_provider
     * @param int $n
     * @param array $sizes
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('sizes_provider')]
    public function test_teams_of_any_class(int $n, array $sizes): void {
        $this->assertSame($sizes, cases::sizes($n));
        $this->assertSame($n, array_sum(cases::sizes($n)));
    }

    public function test_every_team_carries_the_four_instruments_and_a_fifth_is_the_voice(): void {
        foreach ([[1, 2], [1, 2, 3], [1, 2, 3, 4], [1, 2, 3, 4, 5]] as $users) {
            $roles = cases::share_roles(array_fill_keys($users, []));
            $all = array_merge(...array_values($roles));
            foreach (cases::CORE as $r) {
                $this->assertContains($r, $all);
            }
            $this->assertCount(count(cases::CORE) + (count($users) > 4 ? 1 : 0), $all);
            foreach ($roles as $list) {
                $this->assertNotEmpty($list);
            }
        }
        $roles = cases::share_roles([1 => ['map'], 2 => ['map'], 3 => []]);
        $this->assertContains('map', $roles[1]);
        $this->assertNotContains('map', $roles[2]);
    }

    public function test_the_proposal_puts_every_student_in_one_team(): void {
        $this->resetAfterTest();
        $w = $this->make_class(7);
        $teams = cases::propose($w->course->id);
        $this->assertSame([4, 3], array_map(fn($t) => count($t['members']), $teams));
        $ids = array_merge(...array_map(fn($t) => array_column($t['members'], 'userid'), $teams));
        $this->assertEqualsCanonicalizing(array_map(fn($u) => (int) $u->id, $w->students), $ids);
        $this->assertSame($teams, cases::propose($w->course->id));
    }

    public function test_the_tablet_is_not_told_the_answers(): void {
        $this->resetAfterTest();
        $w = $this->make_class(4);
        $this->one_team($w, array_map(fn($u) => (int) $u->id, $w->students));
        $state = cases::state($w->course->id, (int) $w->students[0]->id);
        $json = json_encode($state['case']);
        $this->assertArrayNotHasKey('a', $state['case']['talk']['pilar']['asks'][0]);
        $this->assertArrayNotHasKey('samples', $state['case']['water']);
        $this->assertArrayNotHasKey('tests', $state['case']['chain']);
        $this->assertStringNotContainsString('el doble de abono', $json);
        $this->assertSame([], $state['team']['cards']);
    }

    public function test_six_outings_a_day_for_the_whole_team(): void {
        $this->resetAfterTest();
        $w = $this->make_class(4);
        $roles = $this->one_team($w, array_map(fn($u) => (int) $u->id, $w->students));
        $c = $w->course->id;
        $water = $this->who($roles, 'water');
        $chain = $this->who($roles, 'chain');
        foreach (['inlet.dawn', 'inlet.noon', 'middle.dawn', 'far.noon', 'pool.noon'] as $ref) {
            $this->assertTrue(cases::act($c, $water, 'water', $ref)['result']['ok'], $ref);
        }
        $this->assertTrue(cases::act($c, $chain, 'chain', 'heron1.fish1')['result']['ok']);
        $out = cases::act($c, $chain, 'chain', 'heron0.fish1')['result'];
        $this->assertSame(['ok' => false, 'why' => 'outings'], $out);
        // A sample taken before is not taken again, and the next session brings new outings.
        $this->assertSame('again', cases::act($c, $water, 'water', 'inlet.dawn')['result']['why']);
    }

    public function test_an_instrument_is_used_only_by_who_carries_it(): void {
        $this->resetAfterTest();
        $w = $this->make_class(4);
        $roles = $this->one_team($w, array_map(fn($u) => (int) $u->id, $w->students));
        $talk = $this->who($roles, 'talk');
        $this->assertSame('role', cases::act($w->course->id, $talk, 'water', 'inlet.noon')['result']['why']);
    }

    public function test_a_sample_brings_its_proof_to_the_notebook_of_the_team(): void {
        $this->resetAfterTest();
        $w = $this->make_class(4);
        $roles = $this->one_team($w, array_map(fn($u) => (int) $u->id, $w->students));
        $c = $w->course->id;
        $r = cases::act($c, $this->who($roles, 'water'), 'water', 'middle.noon')['result'];
        $this->assertSame('w-green', $r['card']['card']);
        $this->assertTrue($r['card']['new']);
        $this->assertSame(20, $r['values']['secchi']);
        $mate = cases::state($c, $this->who($roles, 'map'));
        $this->assertSame(['w-green'], array_column($mate['team']['cards'], 'card'));
    }

    public function test_three_questions_a_visit_and_the_power_of_another_one(): void {
        $this->resetAfterTest();
        $w = $this->make_class(4);
        $roles = $this->one_team($w, array_map(fn($u) => (int) $u->id, $w->students));
        $c = $w->course->id;
        $talk = $this->who($roles, 'talk');
        $this->assertSame('novisit', cases::act($c, $talk, 'ask', 'pilar.0')['result']['why']);
        $this->assertTrue(cases::act($c, $talk, 'visit', 'pilar')['result']['ok']);
        $r = cases::act($c, $talk, 'ask', 'pilar.1')['result'];
        $this->assertStringContainsString('el doble de abono', $r['answer']);
        $this->assertSame('t-pilar-fert', $r['card']['card']);
        $this->assertSame('asked', cases::act($c, $talk, 'ask', 'pilar.1')['result']['why']);
        $this->assertTrue(cases::act($c, $talk, 'ask', 'pilar.2')['result']['ok']);
        $this->assertTrue(cases::act($c, $talk, 'ask', 'pilar.3')['result']['ok']);
        $this->assertSame('noasks', cases::act($c, $talk, 'ask', 'pilar.4')['result']['why']);
        $this->assertSame('visited', cases::act($c, $talk, 'visit', 'pilar')['result']['why']);
        // The power: one more visit the same day, once in the case, and it spends no outing.
        $used = cases::state($c, $talk)['team']['used'];
        $this->assertTrue(cases::act($c, $talk, 'visit', 'pilar', ['power' => 1])['result']['ok']);
        $this->assertTrue(cases::act($c, $talk, 'ask', 'pilar.4')['result']['ok']);
        $this->assertSame($used, cases::state($c, $talk)['team']['used']);
        $this->assertSame('visited', cases::act($c, $talk, 'visit', 'pilar', ['power' => 1])['result']['why']);
    }

    public function test_the_challenge_of_the_lab_is_won_by_understanding_the_night(): void {
        $this->resetAfterTest();
        $w = $this->make_class(4);
        $roles = $this->one_team($w, array_map(fn($u) => (int) $u->id, $w->students));
        $water = $this->who($roles, 'water');
        $c = $w->course->id;
        $this->assertFalse(cases::act($c, $water, 'challenge', 'night', ['pinches' => 2, 'fleas' => 3])['result']['won']);
        $this->assertFalse(cases::act($c, $water, 'challenge', 'night', ['fleas' => 3])['result']['won']);
        $this->assertTrue(cases::act($c, $water, 'challenge', 'night', ['fleas' => 2, 'filter' => 1])['result']['won']);
        $this->assertContains('night', cases::state($c, $water)['team']['done']['challenges']);
    }

    public function test_a_finger_along_the_stream_finds_it_and_a_scribble_does_not(): void {
        $path = [[490, 326], [520, 346], [548, 375], [553, 408], [553, 436]];
        $along = [];
        for ($i = 0; $i < count($path) - 1; $i++) {
            for ($k = 0; $k < 5; $k++) {
                $along[] = [$path[$i][0] + ($path[$i + 1][0] - $path[$i][0]) * $k / 5 + 10,
                    $path[$i][1] + ($path[$i + 1][1] - $path[$i][1]) * $k / 5 - 8];
            }
        }
        $along[] = [553, 436];
        $this->assertTrue(cases::follows($along, $path, 45, 70));
        $this->assertTrue(cases::follows(array_reverse($along), $path, 45, 70));
        $scribble = [[490, 326], [700, 200], [300, 500], [800, 600], [553, 436]];
        $this->assertFalse(cases::follows($scribble, $path, 45, 70));
        $this->assertFalse(cases::follows(array_slice($along, 0, 8), $path, 45, 70));
    }

    public function test_the_voice_a_student_chooses_stays_when_the_teams_change(): void {
        global $DB;
        $this->resetAfterTest();
        $w = $this->make_class(4);
        $ids = array_map(fn($u) => (int) $u->id, $w->students);
        $this->one_team($w, $ids);
        $c = $w->course->id;
        $this->assertTrue(cases::act($c, $ids[0], 'form', 'f')['result']['ok']);
        $this->assertSame('form', cases::act($c, $ids[0], 'form', 'x')['result']['why']);
        $team = $DB->get_field(self::T . 'cteam', 'id', ['courseid' => $c]);
        cases::save_teams($c, [['id' => $team, 'name' => 'Las ranas', 'members' => $ids]]);
        $this->assertSame('f', cases::state($c, $ids[0])['me']['form']);
    }

    public function test_the_board_knows_who_wrote_the_letter(): void {
        $this->resetAfterTest();
        $w = $this->make_class(2);
        $live = cases::live($w->course->id);
        $this->assertSame('andres', $live['letterby']);
        $this->assertSame('Andrés', end($live['letter']));
    }
}
