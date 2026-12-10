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
 * Tests for the mission of the climb (`subida`): installed in a course and played whole, as a student plays it, by the
 * services of always.
 *
 * @package    local_oksigeniatesape
 * @category   test
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \local_oksigeniatesape\local\scenes
 * @covers     \local_oksigeniatesape\local\climb
 * @covers     \local_oksigeniatesape\external\get_climb
 */
#[\PHPUnit\Framework\Attributes\CoversClass(scenes::class)]
#[\PHPUnit\Framework\Attributes\CoversClass(climb::class)]
#[\PHPUnit\Framework\Attributes\CoversClass(\local_oksigeniatesape\external\get_climb::class)]
final class climb_test extends \advanced_testcase {
    /** @var string Prefix of the plugin tables. */
    private const T = 'local_oksigeniatesape_';

    public function test_the_first_lantern_is_played_whole(): void {
        global $DB;
        $this->resetAfterTest();
        $this->setAdminUser();
        $dg = $this->getDataGenerator();
        $course = $dg->create_course();
        regions::save($course->id, ['enabled' => 1, 'weeklycap' => 0]);
        $mission = missions::install($course->id, 'subida', 'valley', 'es');
        $places = $DB->get_fieldset_select(self::T . 'chapter', 'code', 'missionid = ?', [$mission->id]);
        $this->assertSame(['claro'], array_values($places));
        $scenes = $DB->get_records_menu(self::T . 'scene', ['missionid' => $mission->id], 'code', 'code, id');
        $this->assertSame(['L1-algo', 'L1-duelo', 'L1-nido'], array_keys($scenes));
        $user = $dg->create_and_enrol($course, 'student');
        $char = characters::create($user->id, 'sage', 'f');
        engine::member($char, $course->id);
        $this->setUser($user);
        $play = fn($code, $events) => scenes::play($course->id, $user->id, (int) $scenes[$code], $events, null);
        // The Nest: a look and a try, the five living things next to the seed and the three others aside.
        $nest = [['n' => 'nido', 'verb' => 'lombriz'], ['n' => 'nido', 'probe' => 'cristal']];
        foreach (['lombriz', 'seta', 'musgo', 'bellota', 'rana'] as $id) {
            $nest[] = ['n' => 'nido', 'leave' => $id, 'to' => 'seed'];
        }
        foreach (['cristal', 'pluma', 'burbuja'] as $id) {
            $nest[] = ['n' => 'nido', 'leave' => $id, 'to' => 'aside'];
        }
        $this->assertSame('success', $play('L1-nido', $nest)['outcome']);
        // The creature is born in the Nest.
        $this->assertSame(1, (int) $DB->get_field(self::T . 'char', 'creaturestage', ['id' => $char->id]));
        // Someone hiding, found with one trail: the find shines.
        $hunt = $play('L1-algo', [['n' => 'algo', 'clue' => 'r1-sage'], ['n' => 'algo', 'guess' => 'caracol']]);
        $this->assertSame('success', $hunt['outcome']);
        // The duel, lost at the second knot; the rematch keeps what was solved and wins.
        $duel = $play('L1-duelo', [['n' => 'duelo', 'touch' => 'f2'], ['n' => 'duelo', 'touch' => 'f1'],
            ['n' => 'duelo', 'touch' => 'f3'], ['n' => 'revancha', 'touch' => 'f4'], ['n' => 'revancha', 'touch' => 'f5']]);
        $this->assertSame('success', $duel['outcome']);
        // The three scenes of the clearing: its lantern is lit for the student.
        $chapter = $DB->get_record(self::T . 'chapter', ['missionid' => $mission->id, 'code' => 'claro'], '*', MUST_EXIST);
        $this->assertTrue(scenes::chapter_done(characters::get($user->id), 2, $chapter));
        // On the path: the three steps in the order of the place, done; the lantern of the path not yet lit.
        $state = climb::state($course->id, $user->id);
        $this->assertSame(['L1-nido', 'L1-algo', 'L1-duelo'], array_column($state['scenes'], 'code'));
        $this->assertSame([true, true, true], array_column($state['scenes'], 'done'));
        $this->assertSame(['El Nido', '¿Quién se esconde?', 'El duelo'], array_column($state['scenes'], 'title'));
        $this->assertFalse($state['paid']);
        $this->assertFalse($state['sniff']);
        // Its moment: five gems, once, and the creature learns to sniff.
        $before = $state['gems'];
        $state = climb::light($course->id, $user->id);
        $this->assertTrue($state['paid']);
        $this->assertTrue($state['sniff']);
        $this->assertSame($before + 5, $state['gems']);
        $this->assertSame($before + 5, climb::light($course->id, $user->id)['gems']);
        // The creature is named with one of the names offered; an own name, only where the course allows it, and it
        // waits for a teacher.
        $offered = $state['creature']['names'];
        $this->assertGreaterThanOrEqual(2, count($offered));
        $this->assertFalse($state['creature']['own']);
        // Its look as the scenes draw it, for the pictures of the path (the postcards, the camp): its hue and its coat.
        $traits = json_decode((string) $DB->get_field(self::T . 'char', 'creature', ['userid' => $user->id]), true) ?: [];
        $this->assertSame((int) ($traits['hue'] ?? 0), $state['creature']['hue']);
        $this->assertSame((string) ($traits['coat'] ?? ''), $state['creature']['coat']);
        $this->assertSame($offered[1], climb::name($course->id, $user->id, 1)['creature']['name']);
        try {
            climb::name($course->id, $user->id, -1, 'Kapi');
            $this->fail('An own name where the course does not allow it');
        } catch (\moodle_exception $e) {
            $this->assertSame('nonames', $e->errorcode);
        }
        regions::save($course->id, ['nicknames' => 2]);
        $named = climb::name($course->id, $user->id, -1, 'Kapi');
        $this->assertSame($offered[1], $named['creature']['name']);
        $this->assertSame('Kapi', $named['creature']['pending']);
        $this->assertTrue($named['creature']['own']);
        // At the camp: a paint bought with ten gems and worn; worn again later, it costs nothing.
        $state = climb::paint($course->id, $user->id, 'paint-ember');
        $this->assertSame('paint-ember', $state['creature']['paint']);
        $this->assertSame(['paint-ember'], $state['paints']);
        $this->assertSame($before - 5, $state['gems']);
        climb::paint($course->id, $user->id, '');
        $this->assertSame($before - 5, climb::paint($course->id, $user->id, 'paint-ember')['gems']);
        $this->assertSame('#d9a173', climb::skin($course->id, $user->id, '#d9a173')['hero']['skin']);
        // What is noted, once: a second value does not change the first, and what is not a measure is not kept.
        climb::mark($course->id, $user->id, 'next', '12');
        climb::mark($course->id, $user->id, 'next', '40');
        $this->assertSame(['next'], climb::mark($course->id, $user->id, 'anything', 'x')['marks']);
        $this->assertSame(1, $DB->count_records(self::T . 'found', ['kind' => 'mark', 'code' => 'next=12']));
    }

    public function test_the_slice_is_played_whole_and_its_lantern_gives_the_first_paint(): void {
        global $DB;
        $this->resetAfterTest();
        $this->setAdminUser();
        $dg = $this->getDataGenerator();
        $course = $dg->create_course();
        regions::save($course->id, ['enabled' => 1, 'weeklycap' => 0]);
        $mission = missions::install($course->id, 'porcion', 'valley', 'es');
        $scenes = $DB->get_records_menu(self::T . 'scene', ['missionid' => $mission->id], 'code', 'code, id');
        $this->assertSame(['L1-arroyo', 'L1-cumbre', 'L1-ladera', 'L1-nido', 'L1-rescate'], array_keys($scenes));
        $user = $dg->create_and_enrol($course, 'student');
        $char = characters::create($user->id, 'scout', 'm');
        engine::member($char, $course->id);
        $this->setUser($user);
        $play = fn($code, $events) => scenes::play($course->id, $user->id, (int) $scenes[$code], $events, null);
        // The Nest: two plays by the hand (the acorn, then the bubble), with free lights, and the four of the child.
        $nest = [['n' => 'nido', 'verb' => 'bellota'], ['n' => 'nido', 'probe' => 'bellota'],
            ['n' => 'nido', 'leave' => 'bellota', 'to' => 'seed'], ['n' => 'nido', 'probe' => 'burbuja'],
            ['n' => 'nido', 'leave' => 'burbuja', 'to' => 'aside']];
        foreach (['lombriz', 'cristal', 'rana', 'lombriz'] as $id) {
            $nest[] = ['n' => 'nido', 'probe' => $id];
        }
        $nest[] = ['n' => 'nido', 'leave' => 'cristal', 'to' => 'aside'];
        $nest[] = ['n' => 'nido', 'leave' => 'lombriz', 'to' => 'seed'];
        $nest[] = ['n' => 'nido', 'leave' => 'rana', 'to' => 'seed'];
        $this->assertSame('success', $play('L1-nido', $nest)['outcome']);
        $this->assertSame(1, (int) $DB->get_field(self::T . 'char', 'creaturestage', ['id' => $char->id]));
        // The rescue, with one being set free: half asleep, and the path goes on all the same.
        $short = $play('L1-rescate', [['n' => 'rescate', 'dare' => 'gota'], ['n' => 'rescate', 'smell' => 'helecho'],
            ['n' => 'rescate', 'dare' => 'helecho'], ['n' => 'rescate', 'gone' => 't3']]);
        $this->assertSame('faltan', $short['ending']);
        $state = climb::state($course->id, $user->id);
        // In the order of the path: the stream after the rescue, and the way up of the oak, quests, after it.
        $this->assertSame(
            ['L1-nido', 'L1-rescate', 'L1-arroyo', 'L1-ladera', 'L1-cumbre'],
            array_column($state['scenes'], 'code')
        );
        $this->assertSame([true, true, false, false, false], array_column($state['scenes'], 'done'));
        $this->assertSame([false, false, false, true, true], array_column($state['scenes'], 'quest'));
        // Played again, the fern lives in the clearing already: only the two left; with the spider, most are back.
        $again = $play('L1-rescate', [['n' => 'rescate', 'dare' => 'arana'], ['n' => 'rescate', 'dare' => 'casa']]);
        $this->assertSame('vuelven', $again['ending']);
        // The lantern waits for the stream: the oak grown to its three acorns (a play the browser recorded, with the
        // seed the server sealed), and the bridge is the way on.
        $this->assertFalse(climb::light($course->id, $user->id)['paid']);
        $recorded = json_decode(file_get_contents(__DIR__ . '/../fixtures/grownode.json'), true)['levels']['sendero'];
        $base = $recorded['base'];
        $seal = grow::seal((int) $user->id, (int) $scenes['L1-arroyo'], $base);
        $events = [['n' => 'roble', 'bet' => 2]];
        foreach ($recorded['plays'] as $recordedplay) {
            $events[] = ['n' => 'roble', 'grow' => ['v' => growsim::V, 'level' => 'sendero', 'steps' => 0,
                'log' => $recordedplay['log'], 'seed' => $base, 'seal' => $seal]];
        }
        $stream = $play('L1-arroyo', $events);
        $this->assertSame('puente', $stream['ending']);
        $this->assertSame(['bellotas'], $stream['rewards']['items']);
        $this->assertTrue($DB->record_exists(self::T . 'found', ['charid' => $char->id, 'kind' => 'flag', 'code' => 'arroyo.puente']));
        // No gems for the rescue: the lantern gives the ten of the first paint, once, and the camp paints.
        $before = climb::state($course->id, $user->id)['gems'];
        $this->assertSame(0, (int) $DB->get_field_sql('SELECT COALESCE(SUM(amount), 0) FROM {' . self::T . "ledger}
            WHERE charid = ? AND resource = 'gems' AND reason = 'scene'", [$char->id]));
        $state = climb::light($course->id, $user->id);
        $this->assertTrue($state['paid']);
        $this->assertSame($before + 10, $state['gems']);
        $this->assertSame($before + 10, climb::light($course->id, $user->id)['gems']);
        $this->assertSame($before, climb::paint($course->id, $user->id, 'paint-moss')['gems']);
    }

    public function test_a_hero_is_chosen_on_the_path(): void {
        global $DB;
        $this->resetAfterTest();
        $this->setAdminUser();
        $dg = $this->getDataGenerator();
        $course = $dg->create_course();
        regions::save($course->id, ['enabled' => 1, 'weeklycap' => 0]);
        missions::install($course->id, 'subida', 'valley', 'es');
        $user = $dg->create_and_enrol($course, 'student');
        $this->setUser($user);
        $this->assertNull(climb::state($course->id, $user->id)['hero']);
        $state = climb::hero($course->id, $user->id, 'scout', 'm');
        $this->assertSame(['role' => 'scout', 'nameform' => 'm', 'skin' => ''], $state['hero']);
        // Chosen again: another figure; the lantern is not lit before its scenes.
        $this->assertSame('f', climb::hero($course->id, $user->id, 'scout', 'f')['hero']['nameform']);
        $this->assertFalse(climb::light($course->id, $user->id)['paid']);
        $this->assertNotNull(climb::mission($course->id));
        // Once something was played, choosing again does not change the role.
        $char = characters::get($user->id);
        $DB->insert_record(self::T . 'found', (object) ['charid' => $char->id, 'courseid' => $course->id,
            'missionid' => climb::mission($course->id)->id, 'kind' => 'scene', 'code' => 'L1-nido', 'timecreated' => time()]);
        $this->assertSame('scout', climb::hero($course->id, $user->id, 'sage', 'f')['hero']['role']);
    }

    public function test_a_creature_named_before_it_hatched_is_born(): void {
        global $DB;
        $this->resetAfterTest();
        $this->setAdminUser();
        $dg = $this->getDataGenerator();
        $course = $dg->create_course();
        regions::save($course->id, ['enabled' => 1, 'weeklycap' => 0]);
        $mission = missions::install($course->id, 'subida', 'valley', 'es');
        $user = $dg->create_and_enrol($course, 'student');
        $char = characters::create($user->id, 'healer', 'm');
        engine::member($char, $course->id);
        // As the camp of an older version left it: a name, and stage 0.
        $DB->update_record(self::T . 'char', (object) ['id' => $char->id, 'creature' => json_encode(['name' => 'Lu']),
            'creaturestage' => 0]);
        $this->setUser($user);
        $scene = (int) $DB->get_field(self::T . 'scene', 'id', ['missionid' => $mission->id, 'code' => 'L1-nido']);
        $nest = [];
        foreach (['lombriz', 'seta', 'musgo', 'bellota', 'rana'] as $id) {
            $nest[] = ['n' => 'nido', 'leave' => $id, 'to' => 'seed'];
        }
        foreach (['cristal', 'pluma', 'burbuja'] as $id) {
            $nest[] = ['n' => 'nido', 'leave' => $id, 'to' => 'aside'];
        }
        scenes::play($course->id, $user->id, $scene, $nest, null);
        $char = characters::get($user->id);
        $this->assertSame(1, (int) $char->creaturestage);
        $traits = json_decode($char->creature, true);
        $this->assertSame('Lu', $traits['name']);
        $this->assertArrayHasKey('hue', $traits);
    }

    public function test_the_class_does_not_play_the_path_for_its_students(): void {
        global $DB;
        $this->resetAfterTest();
        $this->setAdminUser();
        $dg = $this->getDataGenerator();
        $course = $dg->create_course();
        regions::save($course->id, ['enabled' => 1, 'weeklycap' => 0]);
        $mission = missions::install($course->id, 'subida', 'valley', 'es');
        $user = $dg->create_and_enrol($course, 'student');
        $char = characters::create($user->id, 'sage', 'f');
        engine::member($char, $course->id);
        $scene = (int) $DB->get_field(self::T . 'scene', 'id', ['missionid' => $mission->id, 'code' => 'L1-nido']);
        $nest = [];
        foreach (['lombriz', 'seta', 'musgo', 'bellota', 'rana'] as $id) {
            $nest[] = ['n' => 'nido', 'leave' => $id, 'to' => 'seed'];
        }
        foreach (['cristal', 'pluma', 'burbuja'] as $id) {
            $nest[] = ['n' => 'nido', 'leave' => $id, 'to' => 'aside'];
        }
        $result = scenes::play_class($course->id, $scene, $nest, null, []);
        $this->assertSame('success', $result['outcome']);
        $this->assertSame(0, $result['rewarded']);
        $this->assertFalse($DB->record_exists(self::T . 'found', ['charid' => $char->id, 'kind' => 'scene']));
        $this->assertSame(0, (int) $DB->get_field(self::T . 'char', 'creaturestage', ['id' => $char->id]));
    }

    public function test_the_climb_answers_only_where_it_is_played(): void {
        $this->resetAfterTest();
        $this->setAdminUser();
        $course = $this->getDataGenerator()->create_course();
        regions::save($course->id, ['enabled' => 0, 'weeklycap' => 0]);
        missions::install($course->id, 'subida', 'valley', 'es');
        try {
            \local_oksigeniatesape\external\get_climb::require_climb($course->id);
            $this->fail('The game is off');
        } catch (\moodle_exception $e) {
            $this->assertSame('gameoff', $e->errorcode);
        }
        $other = $this->getDataGenerator()->create_course();
        regions::save($other->id, ['enabled' => 1, 'weeklycap' => 0]);
        missions::install($other->id, 'livingthings', 'valley', 'es');
        try {
            \local_oksigeniatesape\external\get_climb::require_climb($other->id);
            $this->fail('A course that does not play a climb');
        } catch (\moodle_exception $e) {
            $this->assertSame('nomission', $e->errorcode);
        }
    }
}
