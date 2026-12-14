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

/**
 * Privacy provider.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace local_oksigeniatesape\privacy;

use core_privacy\local\metadata\collection;
use core_privacy\local\request\approved_contextlist;
use core_privacy\local\request\approved_userlist;
use core_privacy\local\request\contextlist;
use core_privacy\local\request\transform;
use core_privacy\local\request\userlist;
use core_privacy\local\request\writer;
use local_oksigeniatesape\local\games;
use local_oksigeniatesape\local\notes;
use local_oksigeniatesape\local\proposals;

/**
 * The character lives in the student's user context (it is theirs on the whole site); what happens in a course lives
 * in the course context. Teachers appear in the students' records as the ones who paused, gave or decided: when a
 * teacher's data is deleted, those records stay and lose the teacher.
 */
class provider implements
    \core_privacy\local\metadata\provider,
    \core_privacy\local\request\core_userlist_provider,
    \core_privacy\local\request\plugin\provider {
    /** @var string Prefix of the plugin tables. */
    private const T = 'local_oksigeniatesape_';

    /** @var int The game being exported: a game more of the course goes in a folder of its own. */
    private static int $game = 0;

    /** @var string[] Tables of a character in a course, all with charid and courseid. */
    public const COURSE_TABLES = ['member', 'ledger', 'inventory', 'sceneattempt', 'minigame', 'validation', 'found', 'idea',
        'livein', 'livetoken', 'pact', 'daily', 'purchase', 'huddle', 'huddlein', 'challengepart', 'teamspend', 'photo',
        'tangle', 'fight'];

    /**
     * What is stored.
     *
     * @param collection $collection
     * @return collection
     */
    public static function get_metadata(collection $collection): collection {
        $fields = [
            'char' => ['userid', 'role', 'nameform', 'lineage', 'nickname', 'nicknamepending', 'saber', 'level', 'gems',
                'creature', 'appearance', 'creaturestage', 'cosmetics', 'rolechangedat', 'timecreated'],
            'member' => ['charid', 'courseid', 'renown', 'energy', 'breath', 'status', 'statusreason', 'statusby', 'step',
                'lastseen', 'remote', 'adapt', 'adaptself', 'leftat', 'timecreated'],
            'ledger' => ['charid', 'courseid', 'resource', 'amount', 'reason', 'cmid', 'actorid', 'capped', 'undoneby',
                'timecreated'],
            'powerreq' => ['powerid', 'memberid', 'targetmemberid', 'status', 'decidedby', 'timecreated'],
            'inventory' => ['charid', 'itemid', 'courseid', 'source', 'slot', 'timecreated'],
            'sceneattempt' => ['sceneid', 'charid', 'courseid', 'teamplay', 'path', 'score', 'objectives', 'ending', 'attempt',
                'timestarted', 'timefinished'],
            'minigame' => ['charid', 'courseid', 'cmid', 'game', 'playid', 'success', 'tries', 'detail', 'timecreated'],
            'validation' => ['challengeid', 'charid', 'courseid', 'status', 'note', 'validatedby', 'timemodified'],
            'found' => ['charid', 'courseid', 'missionid', 'kind', 'code', 'timecreated'],
            'idea' => ['courseid', 'charid', 'anonymous', 'message', 'status', 'timecreated'],
            'livein' => ['liveid', 'courseid', 'charid', 'round', 'team', 'answer', 'timecreated'],
            'livetoken' => ['liveid', 'courseid', 'charid', 'round', 'team', 'kind', 'timecreated'],
            'pact' => ['courseid', 'charid', 'missionid', 'chapter', 'groupid', 'text', 'status', 'decidedby', 'timecreated',
                'timedecided'],
            'daily' => ['charid', 'courseid', 'daystart', 'question', 'answer', 'success', 'timecreated'],
            'purchase' => ['charid', 'courseid', 'groupid', 'code', 'amount', 'timecreated'],
            'talent' => ['charid', 'role', 'code', 'level', 'timecreated'],
            'huddle' => ['courseid', 'groupid', 'sceneid', 'charid', 'state', 'status', 'timecreated', 'timemodified'],
            'huddlein' => ['huddleid', 'courseid', 'charid', 'lastseen', 'timecreated'],
            'challengepart' => ['challengeid', 'courseid', 'groupid', 'part', 'charid', 'timecreated'],
            'teamspend' => ['courseid', 'groupid', 'kind', 'charid', 'confirmedby', 'status', 'timecreated'],
            'photo' => ['courseid', 'groupid', 'chapter', 'charid', 'status', 'reviewedby', 'timecreated', 'timemodified'],
            'tangle' => ['courseid', 'groupid', 'charid', 'claim', 'truth', 'trap', 'why', 'status', 'reviewedby', 'inbattle',
                'timecreated', 'timemodified'],
            'fight' => ['charid', 'courseid', 'minion', 'state', 'outcome', 'timecreated'],
        ];
        foreach ($fields as $table => $names) {
            $described = [];
            foreach ($names as $name) {
                $described[$name] = "privacy:metadata:$table:$name";
            }
            $collection->add_database_table(self::T . $table, $described, "privacy:metadata:$table");
        }
        // A case: the teams, what each student did and the notebooks.
        \local_oksigeniatesape\privacy\cases::metadata($collection);
        // The picture of a photo of the classroom is a file of the course.
        $collection->add_subsystem_link('core_files', [], 'privacy:metadata:core_files');
        // The plan for the next class goes to the AI of the site with counts and the content of the mission only; the
        // AI subsystem keeps who asked for it.
        $collection->add_subsystem_link('core_ai', [], 'privacy:metadata:core_ai');
        // «Sugerencias» and «No entiendo algo»: what someone proposed or asked, the notes on the pieces of a screen, and
        // what goes to Oksigenia when a suggestion is about the tool (without the name or the mail of the person).
        $collection->add_database_table(proposals::TABLE, [
            'userid' => 'privacy:metadata:proposal:userid',
            'body' => 'privacy:metadata:proposal:body',
            'pageurl' => 'privacy:metadata:proposal:pageurl',
            'doneby' => 'privacy:metadata:proposal:doneby',
            'browser' => 'privacy:metadata:proposal:browser',
            'anchors' => 'privacy:metadata:proposal:anchors',
            'timecreated' => 'privacy:metadata:proposal:timecreated',
        ], 'privacy:metadata:proposal');
        $collection->add_database_table(notes::TABLE, [
            'userid' => 'privacy:metadata:note:userid',
            'body' => 'privacy:metadata:note:body',
            'questions' => 'privacy:metadata:note:questions',
        ], 'privacy:metadata:note');
        $collection->add_database_table(notes::HELP, [
            'userid' => 'privacy:metadata:help:userid',
            'body' => 'privacy:metadata:help:body',
        ], 'privacy:metadata:help');
        $collection->add_external_location_link('proposalreceiver', [
            'body' => 'privacy:metadata:proposalreceiver:body',
            'pageurl' => 'privacy:metadata:proposalreceiver:pageurl',
            'browser' => 'privacy:metadata:proposalreceiver:browser',
            'image' => 'privacy:metadata:proposalreceiver:image',
        ], 'privacy:metadata:proposalreceiver');
        return $collection;
    }

    /**
     * The user context if they have a character, the courses where they played, and the courses where they acted as
     * a teacher on someone's character.
     *
     * @param int $userid
     * @return contextlist
     */
    public static function get_contexts_for_userid(int $userid): contextlist {
        global $DB;
        $contextlist = new contextlist();
        // What they proposed, closed, pinned or asked lives in the system context.
        if (
            $DB->record_exists_select(proposals::TABLE, 'userid = ? OR doneby = ?', [$userid, $userid])
            || $DB->record_exists(notes::TABLE, ['userid' => $userid])
            || $DB->record_exists(notes::HELP, ['userid' => $userid])
            || $DB->record_exists_select(notes::TABLE, $DB->sql_like('questions', '?'), ['%"userid":' . $userid . '}%'])
        ) {
            $contextlist->add_system_context();
        }
        $contextlist->add_from_sql(
            'SELECT ctx.id
               FROM {context} ctx
               JOIN {' . self::T . 'char} c ON c.userid = ctx.instanceid AND ctx.contextlevel = :level
              WHERE c.userid = :userid',
            ['level' => CONTEXT_USER, 'userid' => $userid]
        );
        foreach (self::COURSE_TABLES as $table) {
            $contextlist->add_from_sql(
                'SELECT ctx.id
                   FROM {' . self::T . $table . '} t
                   LEFT JOIN {' . self::T . 'game} g ON g.id = -t.courseid
                   JOIN {context} ctx ON ctx.instanceid = COALESCE(g.courseid, t.courseid) AND ctx.contextlevel = :level
                   JOIN {' . self::T . 'char} c ON c.id = t.charid
                  WHERE c.userid = :userid',
                ['level' => CONTEXT_COURSE, 'userid' => $userid]
            );
        }
        $contextlist->add_from_sql(
            'SELECT ctx.id
               FROM {' . self::T . 'member} m
               LEFT JOIN {' . self::T . 'game} g ON g.id = -m.courseid
               JOIN {context} ctx ON ctx.instanceid = COALESCE(g.courseid, m.courseid) AND ctx.contextlevel = :level
              WHERE m.statusby = :userid',
            ['level' => CONTEXT_COURSE, 'userid' => $userid]
        );
        $contextlist->add_from_sql(
            'SELECT ctx.id
               FROM {' . self::T . 'ledger} l
               LEFT JOIN {' . self::T . 'game} g ON g.id = -l.courseid
               JOIN {context} ctx ON ctx.instanceid = COALESCE(g.courseid, l.courseid) AND ctx.contextlevel = :level
              WHERE l.actorid = :userid',
            ['level' => CONTEXT_COURSE, 'userid' => $userid]
        );
        $contextlist->add_from_sql(
            'SELECT ctx.id
               FROM {' . self::T . 'member} m
               LEFT JOIN {' . self::T . 'game} g ON g.id = -m.courseid
               JOIN {context} ctx ON ctx.instanceid = COALESCE(g.courseid, m.courseid) AND ctx.contextlevel = :level
               JOIN {' . self::T . 'powerreq} r ON r.memberid = m.id
              WHERE r.decidedby = :userid',
            ['level' => CONTEXT_COURSE, 'userid' => $userid]
        );
        $contextlist->add_from_sql(
            'SELECT ctx.id
               FROM {' . self::T . 'validation} v
               LEFT JOIN {' . self::T . 'game} g ON g.id = -v.courseid
               JOIN {context} ctx ON ctx.instanceid = COALESCE(g.courseid, v.courseid) AND ctx.contextlevel = :level
              WHERE v.validatedby = :userid',
            ['level' => CONTEXT_COURSE, 'userid' => $userid]
        );
        $contextlist->add_from_sql(
            'SELECT ctx.id
               FROM {' . self::T . 'photo} p
               LEFT JOIN {' . self::T . 'game} g ON g.id = -p.courseid
               JOIN {context} ctx ON ctx.instanceid = COALESCE(g.courseid, p.courseid) AND ctx.contextlevel = :level
              WHERE p.reviewedby = :userid',
            ['level' => CONTEXT_COURSE, 'userid' => $userid]
        );
        $contextlist->add_from_sql(
            'SELECT ctx.id
               FROM {' . self::T . 'tangle} t
               LEFT JOIN {' . self::T . 'game} g ON g.id = -t.courseid
               JOIN {context} ctx ON ctx.instanceid = COALESCE(g.courseid, t.courseid) AND ctx.contextlevel = :level
              WHERE t.reviewedby = :userid',
            ['level' => CONTEXT_COURSE, 'userid' => $userid]
        );
        $contextlist->add_from_sql(
            'SELECT ctx.id
               FROM {' . self::T . 'pact} p
               LEFT JOIN {' . self::T . 'game} g ON g.id = -p.courseid
               JOIN {context} ctx ON ctx.instanceid = COALESCE(g.courseid, p.courseid) AND ctx.contextlevel = :level
              WHERE p.decidedby = :userid',
            ['level' => CONTEXT_COURSE, 'userid' => $userid]
        );
        \local_oksigeniatesape\privacy\cases::contexts($contextlist, $userid);
        return $contextlist;
    }

    /**
     * Users with data in a context.
     *
     * @param userlist $userlist
     */
    public static function get_users_in_context(userlist $userlist) {
        global $DB;
        $context = $userlist->get_context();
        if ($context->contextlevel == CONTEXT_USER) {
            $userlist->add_from_sql(
                'userid',
                'SELECT userid FROM {' . self::T . 'char} WHERE userid = :userid',
                ['userid' => $context->instanceid]
            );
            return;
        }
        if ($context->contextlevel == CONTEXT_SYSTEM) {
            $userlist->add_from_sql('userid', 'SELECT userid FROM {' . proposals::TABLE . '}', []);
            $userlist->add_from_sql('doneby', 'SELECT doneby FROM {' . proposals::TABLE . '} WHERE doneby > 0', []);
            $userlist->add_from_sql('userid', 'SELECT userid FROM {' . notes::TABLE . '} WHERE userid > 0', []);
            $userlist->add_from_sql('userid', 'SELECT userid FROM {' . notes::HELP . '} WHERE userid > 0', []);
            foreach ($DB->get_fieldset_select(notes::TABLE, 'questions', 'questions IS NOT NULL') as $questions) {
                $userlist->add_users(array_map(fn($q) => (int) ($q['userid'] ?? 0), (array) json_decode((string) $questions, true)));
            }
            return;
        }
        if ($context->contextlevel != CONTEXT_COURSE) {
            return;
        }
        // The game of the course and its games more.
        [$in, $params] = $DB->get_in_or_equal(games::keys((int) $context->instanceid), SQL_PARAMS_NAMED, 'game');
        foreach (self::COURSE_TABLES as $table) {
            $userlist->add_from_sql(
                'userid',
                'SELECT c.userid
                   FROM {' . self::T . $table . '} t
                   JOIN {' . self::T . 'char} c ON c.id = t.charid
                  WHERE t.courseid ' . $in . '',
                $params
            );
        }
        $userlist->add_from_sql(
            'statusby',
            'SELECT statusby FROM {' . self::T . 'member} WHERE courseid ' . $in . ' AND statusby > 0',
            $params
        );
        $userlist->add_from_sql(
            'actorid',
            'SELECT actorid FROM {' . self::T . 'ledger} WHERE courseid ' . $in . ' AND actorid > 0',
            $params
        );
        $userlist->add_from_sql(
            'validatedby',
            'SELECT validatedby FROM {' . self::T . 'validation} WHERE courseid ' . $in . ' AND validatedby > 0',
            $params
        );
        $userlist->add_from_sql(
            'reviewedby',
            'SELECT reviewedby FROM {' . self::T . 'photo} WHERE courseid ' . $in . ' AND reviewedby > 0',
            $params
        );
        $userlist->add_from_sql(
            'reviewedby',
            'SELECT reviewedby FROM {' . self::T . 'tangle} WHERE courseid ' . $in . ' AND reviewedby > 0',
            $params
        );
        $userlist->add_from_sql(
            'decidedby',
            'SELECT r.decidedby
               FROM {' . self::T . 'powerreq} r
               JOIN {' . self::T . 'member} m ON m.id = r.memberid
              WHERE m.courseid ' . $in . ' AND r.decidedby > 0',
            $params
        );
        $userlist->add_from_sql(
            'decidedby',
            'SELECT decidedby FROM {' . self::T . 'pact} WHERE courseid ' . $in . ' AND decidedby > 0',
            $params
        );
        \local_oksigeniatesape\privacy\cases::users($userlist, $in, $params);
    }

    /**
     * Exports the character in the user context and what they did in each course.
     *
     * @param approved_contextlist $contextlist
     */
    public static function export_user_data(approved_contextlist $contextlist) {
        global $DB;
        $userid = $contextlist->get_user()->id;
        $char = $DB->get_record(self::T . 'char', ['userid' => $userid]);
        foreach ($contextlist->get_contexts() as $context) {
            if ($context->contextlevel == CONTEXT_SYSTEM) {
                self::export_proposals($context, (int) $userid);
            }
            if ($context->contextlevel == CONTEXT_COURSE) {
                // What they did as a teacher, with or without a character of their own, in each game of the course.
                foreach (games::keys((int) $context->instanceid) as $key) {
                    self::$game = $key;
                    self::export_teacher($context, (int) $userid, $key);
                    \local_oksigeniatesape\privacy\cases::export($context, (int) $userid, $key, self::path('case'));
                }
                self::$game = 0;
            }
        }
        if (!$char) {
            return;
        }
        $base = self::path();
        foreach ($contextlist->get_contexts() as $context) {
            if ($context->contextlevel == CONTEXT_USER && $context->instanceid == $userid) {
                writer::with_context($context)->export_data($base, (object) [
                    'role' => $char->role,
                    'nameform' => $char->nameform,
                    'lineage' => $char->lineage,
                    'nickname' => $char->nickname,
                    'nicknamepending' => $char->nicknamepending,
                    'saber' => $char->saber,
                    'level' => $char->level,
                    'gems' => $char->gems,
                    'creature' => json_decode((string) $char->creature),
                    'appearance' => json_decode((string) $char->appearance),
                    'creaturestage' => $char->creaturestage,
                    'cosmetics' => (string) $char->cosmetics,
                    'rolechangedat' => $char->rolechangedat ? transform::datetime($char->rolechangedat) : null,
                    'timecreated' => transform::datetime($char->timecreated),
                ]);
                $talents = $DB->get_records(self::T . 'talent', ['charid' => $char->id], 'level');
                if ($talents) {
                    writer::with_context($context)->export_data(self::path('talents'), (object) [
                        'talents' => array_values(array_map(fn($t) => ['role' => $t->role, 'code' => $t->code, 'level' => (int) $t->level,
                            'timecreated' => transform::datetime($t->timecreated)], $talents)),
                    ]);
                }
                self::export_ledger($context, $char->id, 0);
            } else if ($context->contextlevel == CONTEXT_COURSE) {
                foreach (games::keys((int) $context->instanceid) as $key) {
                    self::$game = $key;
                    self::export_course($context, $char->id, $key);
                }
                self::$game = 0;
            }
        }
    }

    /**
     * What someone proposed with «Sugerencias», with its picture, and the notes they pinned or the doubts they asked.
     *
     * @param \context $context The system context.
     * @param int $userid
     */
    private static function export_proposals(\context $context, int $userid): void {
        global $DB;
        $proposed = $DB->get_records(proposals::TABLE, ['userid' => $userid], 'id');
        $pinned = $DB->get_records(notes::TABLE, ['userid' => $userid], 'id');
        $asked = [];
        foreach ($DB->get_records_select(notes::TABLE, 'questions IS NOT NULL', null, 'id') as $note) {
            foreach ((array) json_decode((string) $note->questions, true) as $question) {
                if ((int) ($question['userid'] ?? 0) === $userid) {
                    $asked[] = ['piece' => (string) $note->label, 'question' => (string) ($question['text'] ?? ''),
                        'answer' => (string) $note->body];
                }
            }
        }
        if (!$proposed && !$pinned && !$asked) {
            return;
        }
        $path = [get_string('pluginname', 'local_oksigeniatesape'), get_string('proposals:title', 'local_oksigeniatesape')];
        writer::with_context($context)->export_data($path, (object) [
            'proposals' => array_values(array_map(fn($one) => ['tool' => $one->component, 'screen' => (string) $one->screen,
                'url' => (string) $one->pageurl, 'text' => $one->body, 'status' => $one->status,
                'time' => transform::datetime($one->timecreated)], $proposed)),
            'notes' => array_values(array_map(fn($one) => ['tool' => $one->component, 'piece' => (string) $one->label,
                'text' => $one->body, 'time' => transform::datetime($one->timecreated)], $pinned)),
            'doubts' => $asked,
        ]);
        foreach ($proposed as $one) {
            writer::with_context($context)->export_area_files($path, 'local_oksigeniatesape', proposals::AREA, (int) $one->id);
        }
    }

    /**
     * What a user did as a teacher in a course: the rewards they gave, the pauses, the decisions on powers, commitments
     * and challenges. Without the students it was about: that is their data.
     *
     * @param \context $context
     * @param int $userid
     * @param int $courseid The game: the course, or a game more in it.
     */
    private static function export_teacher(\context $context, int $userid, int $courseid): void {
        global $DB;
        $given = $DB->get_records(
            self::T . 'ledger',
            ['courseid' => $courseid, 'actorid' => $userid],
            'timecreated',
            'id, resource, amount, reason, timecreated'
        );
        $paused = $DB->get_records(
            self::T . 'member',
            ['courseid' => $courseid, 'statusby' => $userid],
            'timemodified',
            'id, status, timemodified'
        );
        $powers = $DB->get_records_sql(
            'SELECT r.id, r.status, r.timedecided
               FROM {' . self::T . 'powerreq} r
               JOIN {' . self::T . 'member} m ON m.id = r.memberid
              WHERE m.courseid = ? AND r.decidedby = ?
           ORDER BY r.timedecided',
            [$courseid, $userid]
        );
        $pacts = $DB->get_records(
            self::T . 'pact',
            ['courseid' => $courseid, 'decidedby' => $userid],
            'timedecided',
            'id, status, timedecided'
        );
        $validations = $DB->get_records(
            self::T . 'validation',
            ['courseid' => $courseid, 'validatedby' => $userid],
            'timemodified',
            'id, status, timemodified'
        );
        $photos = $DB->get_records(
            self::T . 'photo',
            ['courseid' => $courseid, 'reviewedby' => $userid],
            'timemodified',
            'id, status, timemodified'
        );
        $tangles = $DB->get_records(
            self::T . 'tangle',
            ['courseid' => $courseid, 'reviewedby' => $userid],
            'timemodified',
            'id, status, timemodified'
        );
        if (!$given && !$paused && !$powers && !$pacts && !$validations && !$photos && !$tangles) {
            return;
        }
        $when = fn($time) => $time ? transform::datetime($time) : null;
        writer::with_context($context)->export_data(self::path('teacher'), (object) [
            'given' => array_values(array_map(fn($e) => ['resource' => $e->resource, 'amount' => $e->amount,
                'reason' => $e->reason, 'time' => $when($e->timecreated)], $given)),
            'statuses' => array_values(array_map(fn($m) => ['status' => $m->status, 'time' => $when($m->timemodified)], $paused)),
            'powers' => array_values(array_map(fn($r) => ['status' => $r->status, 'time' => $when($r->timedecided)], $powers)),
            'commitments' => array_values(array_map(
                fn($p) => ['status' => $p->status, 'time' => $when($p->timedecided)],
                $pacts
            )),
            'challenges' => array_values(array_map(
                fn($v) => ['status' => $v->status, 'time' => $when($v->timemodified)],
                $validations
            )),
            'photos' => array_values(array_map(
                fn($p) => ['status' => $p->status, 'time' => $when($p->timemodified)],
                $photos
            )),
            'tangles' => array_values(array_map(
                fn($t) => ['status' => $t->status, 'time' => $when($t->timemodified)],
                $tangles
            )),
        ]);
    }

    /**
     * Where an export goes: the plugin folder, or one of its subfolders.
     *
     * @param string|null $sub Key of the subfolder (privacy:path:<key>).
     * @return string[]
     */
    private static function path(?string $sub = null): array {
        $path = [get_string('pluginname', 'local_oksigeniatesape')];
        // What was done in a game more of the course, in a folder of its own.
        $game = self::$game < 0 ? games::get(self::$game) : null;
        if ($game) {
            $path[] = format_string($game->name);
        }
        if ($sub !== null) {
            $path[] = get_string('privacy:path:' . $sub, 'local_oksigeniatesape');
        }
        return $path;
    }

    /**
     * Exports a character's data in a course.
     *
     * @param \context $context
     * @param int $charid
     * @param int $courseid The game: the course, or a game more in it.
     */
    private static function export_course(\context $context, int $charid, int $courseid): void {
        global $DB;
        $writer = writer::with_context($context);
        $member = $DB->get_record(self::T . 'member', ['charid' => $charid, 'courseid' => $courseid]);
        if ($member) {
            $writer->export_data(self::path(), (object) [
                'renown' => $member->renown,
                'energy' => $member->energy,
                'breath' => $member->breath,
                'status' => $member->status,
                'statusreason' => $member->statusreason,
                'step' => $member->step,
                'lastseen' => $member->lastseen ? transform::datetime($member->lastseen) : '',
                'remote' => transform::yesno((int) $member->remote > 0),
                'remoteshown' => transform::yesno((int) $member->remote === 2),
                'adapt' => (string) $member->adapt,
                'adaptself' => (string) ($member->adaptself ?? ''),
                'leftat' => !empty($member->leftat) ? transform::datetime($member->leftat) : '',
                'timecreated' => transform::datetime($member->timecreated),
            ]);
            $requests = $DB->get_records_sql(
                'SELECT r.id, p.code, p.name, r.status, r.timecreated, r.timedecided
                   FROM {' . self::T . 'powerreq} r
                   JOIN {' . self::T . 'power} p ON p.id = r.powerid
                  WHERE r.memberid = ?
               ORDER BY r.timecreated',
                [$member->id]
            );
            if ($requests) {
                $writer->export_data(self::path('powers'), (object) [
                    'requests' => array_values(array_map(fn($r) => [
                        'power' => \local_oksigeniatesape\local\powers::name($r),
                        'status' => $r->status,
                        'timecreated' => transform::datetime($r->timecreated),
                        'timedecided' => $r->timedecided ? transform::datetime($r->timedecided) : null,
                    ], $requests)),
                ]);
            }
        }
        self::export_ledger($context, $charid, $courseid);
        $items = $DB->get_records_sql(
            'SELECT v.id, i.code, i.name, v.source, v.slot, v.timecreated
               FROM {' . self::T . 'inventory} v
               JOIN {' . self::T . 'item} i ON i.id = v.itemid
              WHERE v.charid = ? AND v.courseid = ?
           ORDER BY v.timecreated',
            [$charid, $courseid]
        );
        if ($items) {
            $writer->export_data(self::path('items'), (object) [
                'items' => array_values(array_map(fn($v) => [
                    'code' => $v->code,
                    'name' => $v->name,
                    'source' => $v->source,
                    'slot' => $v->slot,
                    'timecreated' => transform::datetime($v->timecreated),
                ], $items)),
            ]);
        }
        $attempts = $DB->get_records_sql(
            'SELECT a.id, s.code, a.teamplay, a.path, a.score, a.objectives, a.ending, a.attempt, a.timestarted, a.timefinished
               FROM {' . self::T . 'sceneattempt} a
               JOIN {' . self::T . 'scene} s ON s.id = a.sceneid
              WHERE a.charid = ? AND a.courseid = ?
           ORDER BY a.timestarted',
            [$charid, $courseid]
        );
        if ($attempts) {
            $writer->export_data(self::path('scenes'), (object) [
                'attempts' => array_values(array_map(fn($a) => [
                    'scene' => $a->code,
                    // Played as a team; and, if so, whether a teammate played it on their device.
                    'team' => transform::yesno((int) $a->teamplay > 0),
                    'byteammate' => transform::yesno((int) $a->teamplay > 0 && (int) $a->teamplay !== (int) $a->id),
                    'path' => json_decode((string) $a->path),
                    'score' => $a->score,
                    'objectives' => json_decode((string) $a->objectives),
                    'ending' => $a->ending,
                    'attempt' => $a->attempt,
                    'timestarted' => transform::datetime($a->timestarted),
                    'timefinished' => $a->timefinished ? transform::datetime($a->timefinished) : null,
                ], $attempts)),
            ]);
        }
        $validations = $DB->get_records_sql(
            'SELECT v.id, c.name, v.status, v.note, v.timemodified
               FROM {' . self::T . 'validation} v
               JOIN {' . self::T . 'challenge} c ON c.id = v.challengeid
              WHERE v.charid = ? AND v.courseid = ?
           ORDER BY v.timemodified',
            [$charid, $courseid]
        );
        if ($validations) {
            $writer->export_data(self::path('classroom'), (object) [
                'challenges' => array_values(array_map(fn($v) => [
                    'challenge' => $v->name,
                    'status' => $v->status,
                    'note' => $v->note,
                    'timemodified' => transform::datetime($v->timemodified),
                ], $validations)),
            ]);
        }
        $found = $DB->get_records(self::T . 'found', ['charid' => $charid, 'courseid' => $courseid], 'timecreated, id');
        if ($found) {
            $writer->export_data(self::path('found'), (object) [
                'found' => array_values(array_map(fn($f) => [
                    'kind' => $f->kind,
                    'code' => $f->code,
                    'timecreated' => transform::datetime($f->timecreated),
                ], $found)),
            ]);
        }
        $ideas = $DB->get_records(self::T . 'idea', ['charid' => $charid, 'courseid' => $courseid], 'timecreated, id');
        if ($ideas) {
            $writer->export_data(self::path('ideas'), (object) [
                'ideas' => array_values(array_map(fn($i) => [
                    'message' => $i->message,
                    'anonymous' => transform::yesno($i->anonymous),
                    'status' => $i->status,
                    'timecreated' => transform::datetime($i->timecreated),
                ], $ideas)),
            ]);
        }
        $parts = $DB->get_records(self::T . 'challengepart', ['charid' => $charid, 'courseid' => $courseid], 'challengeid');
        if ($parts) {
            $writer->export_data(self::path('taskparts'), (object) [
                'parts' => array_values(array_map(fn($p) => [
                    'challenge' => (int) $p->challengeid,
                    'part' => (int) $p->part + 1,
                    'timecreated' => transform::datetime($p->timecreated),
                ], $parts)),
            ]);
        }
        $photos = $DB->get_records(self::T . 'photo', ['charid' => $charid, 'courseid' => $courseid], 'timecreated');
        if ($photos) {
            $writer->export_data(self::path('photos'), (object) [
                'photos' => array_values(array_map(fn($p) => [
                    'place' => $p->chapter,
                    'status' => $p->status,
                    'timecreated' => transform::datetime($p->timecreated),
                ], $photos)),
            ]);
            foreach ($photos as $p) {
                $writer->export_area_files(self::path('photos'), 'local_oksigeniatesape', 'photo', (int) $p->id);
            }
        }
        // The tangles they wrote for their team.
        $tangles = $DB->get_records(self::T . 'tangle', ['charid' => $charid, 'courseid' => $courseid], 'timecreated');
        if ($tangles) {
            $writer->export_data(self::path('tangles'), (object) [
                'tangles' => array_values(array_map(fn($t) => [
                    'claim' => $t->claim,
                    'truth' => $t->truth,
                    'trap' => $t->trap,
                    'why' => $t->why,
                    'status' => $t->status,
                    'timecreated' => transform::datetime($t->timecreated),
                ], $tangles)),
            ]);
        }
        $spends = $DB->get_records_select(
            self::T . 'teamspend',
            'courseid = ? AND (charid = ? OR confirmedby = ?)',
            [$courseid, $charid, $charid],
            'id'
        );
        if ($spends) {
            $writer->export_data(self::path('teamreserve'), (object) [
                'spendings' => array_values(array_map(fn($s) => [
                    'kind' => $s->kind,
                    'proposed' => transform::yesno((int) $s->charid === $charid),
                    'confirmed' => transform::yesno((int) $s->confirmedby === $charid),
                    'status' => $s->status,
                    'timecreated' => transform::datetime($s->timecreated),
                ], $spends)),
            ]);
        }
        // The fights of their creature with the minions on the road.
        $fights = $DB->get_records(self::T . 'fight', ['charid' => $charid, 'courseid' => $courseid], 'timecreated');
        if ($fights) {
            $writer->export_data(self::path('fights'), (object) [
                'fights' => array_values(array_map(fn($f) => [
                    'minion' => $f->minion,
                    'outcome' => $f->outcome,
                    'what' => json_decode((string) $f->state, true)['log'] ?? [],
                    'time' => transform::datetime($f->timecreated),
                ], $fights)),
            ]);
        }
        $huddles = $DB->get_records(self::T . 'huddlein', ['charid' => $charid, 'courseid' => $courseid], 'huddleid');
        if ($huddles) {
            $writer->export_data(self::path('teamsessions'), (object) [
                'sessions' => array_values(array_map(fn($h) => [
                    'session' => (int) $h->huddleid,
                    'joined' => transform::datetime($h->timecreated),
                    'lastseen' => transform::datetime($h->lastseen),
                ], $huddles)),
            ]);
        }
        $live = $DB->get_records(self::T . 'livein', ['charid' => $charid, 'courseid' => $courseid], 'liveid, round');
        $tokens = $DB->get_records(self::T . 'livetoken', ['charid' => $charid, 'courseid' => $courseid], 'liveid');
        if ($live || $tokens) {
            $writer->export_data(self::path('battles'), (object) [
                // Round 0 is coming in.
                'answers' => array_values(array_map(fn($a) => [
                    'session' => (int) $a->liveid,
                    'round' => (int) $a->round,
                    'what' => (int) $a->round > 0 ? 'answer' : 'joined',
                    'answer' => (int) $a->answer,
                    'timecreated' => transform::datetime($a->timecreated),
                ], $live)),
                'tokens' => array_values(array_map(fn($t) => [
                    'session' => (int) $t->liveid,
                    'round' => (int) $t->round,
                    'token' => $t->kind,
                    'timecreated' => transform::datetime($t->timecreated),
                ], $tokens)),
            ]);
        }
        $bought = $DB->get_records(self::T . 'purchase', ['charid' => $charid, 'courseid' => $courseid], 'timecreated');
        if ($bought) {
            $writer->export_data(self::path('market'), (object) [
                'purchases' => array_values(array_map(fn($b) => [
                    'what' => $b->code,
                    'forteam' => (bool) $b->groupid,
                    'gems' => (int) $b->amount,
                    'timecreated' => transform::datetime($b->timecreated),
                ], $bought)),
            ]);
        }
        $pages = $DB->get_records(self::T . 'daily', ['charid' => $charid, 'courseid' => $courseid], 'daystart');
        if ($pages) {
            $writer->export_data(self::path('dailypages'), (object) [
                'pages' => array_values(array_map(fn($p) => [
                    'day' => transform::date($p->daystart),
                    'question' => $p->question,
                    'answer' => (int) $p->answer,
                    'right' => (bool) $p->success,
                ], $pages)),
            ]);
        }
        $pacts = $DB->get_records(self::T . 'pact', ['charid' => $charid, 'courseid' => $courseid], 'timecreated');
        if ($pacts) {
            $writer->export_data(self::path('commitments'), (object) [
                'commitments' => array_values(array_map(fn($p) => [
                    'chapter' => $p->chapter,
                    'text' => $p->text,
                    'status' => $p->status,
                    'timecreated' => transform::datetime($p->timecreated),
                    'timedecided' => $p->timedecided ? transform::datetime($p->timedecided) : null,
                ], $pacts)),
            ]);
        }
        $games = $DB->get_records(self::T . 'minigame', ['charid' => $charid, 'courseid' => $courseid], 'timecreated');
        if ($games) {
            $writer->export_data(self::path('minigames'), (object) [
                'results' => array_values(array_map(fn($g) => [
                    'game' => $g->game,
                    'success' => transform::yesno($g->success),
                    'tries' => $g->tries,
                    'detail' => json_decode((string) $g->detail),
                    'timecreated' => transform::datetime($g->timecreated),
                ], $games)),
            ]);
        }
    }

    /**
     * Exports a character's ledger in a course (or the entries of no course, with courseid 0).
     *
     * @param \context $context
     * @param int $charid
     * @param int $courseid
     */
    private static function export_ledger(\context $context, int $charid, int $courseid): void {
        global $DB;
        $entries = $DB->get_records(self::T . 'ledger', ['charid' => $charid, 'courseid' => $courseid], 'timecreated, id');
        if (!$entries) {
            return;
        }
        writer::with_context($context)->export_data(self::path('ledger'), (object) [
            'entries' => array_values(array_map(fn($e) => [
                'resource' => $e->resource,
                'amount' => $e->amount,
                'reason' => $e->reason,
                'capped' => $e->capped,
                'undone' => transform::yesno($e->undoneby > 0),
                'timecreated' => transform::datetime($e->timecreated),
            ], $entries)),
        ]);
    }

    /**
     * Deletes every user's data in a context.
     *
     * @param \context $context
     */
    public static function delete_data_for_all_users_in_context(\context $context) {
        global $DB;
        if ($context->contextlevel == CONTEXT_USER) {
            $charid = $DB->get_field(self::T . 'char', 'id', ['userid' => $context->instanceid]);
            if ($charid) {
                self::delete_character((int) $charid);
            }
        } else if ($context->contextlevel == CONTEXT_COURSE) {
            foreach (games::keys((int) $context->instanceid) as $key) {
                self::delete_in_course($key, null);
                \local_oksigeniatesape\privacy\cases::delete_all($key);
            }
        } else if ($context->contextlevel == CONTEXT_SYSTEM) {
            get_file_storage()->delete_area_files($context->id, 'local_oksigeniatesape', proposals::AREA);
            $DB->delete_records(proposals::TABLE);
            $DB->delete_records(notes::TABLE);
            $DB->delete_records(notes::HELP);
        }
    }

    /**
     * Deletes a user's data in the approved contexts.
     *
     * @param approved_contextlist $contextlist
     */
    public static function delete_data_for_user(approved_contextlist $contextlist) {
        foreach ($contextlist->get_contexts() as $context) {
            self::delete_users_in_context($context, [(int) $contextlist->get_user()->id]);
        }
    }

    /**
     * Deletes the data of several users in a context.
     *
     * @param approved_userlist $userlist
     */
    public static function delete_data_for_users(approved_userlist $userlist) {
        self::delete_users_in_context($userlist->get_context(), array_map('intval', $userlist->get_userids()));
    }

    /**
     * Deletes the data of some users in one context: the whole character in their user context; in a course, what
     * they did there as students, and their name where they acted as teachers.
     *
     * @param \context $context
     * @param int[] $userids
     */
    private static function delete_users_in_context(\context $context, array $userids): void {
        global $DB;
        if (!$userids) {
            return;
        }
        if ($context->contextlevel == CONTEXT_USER) {
            if (in_array((int) $context->instanceid, $userids, true)) {
                $charid = $DB->get_field(self::T . 'char', 'id', ['userid' => $context->instanceid]);
                if ($charid) {
                    self::delete_character((int) $charid);
                }
            }
            return;
        }
        if ($context->contextlevel == CONTEXT_SYSTEM) {
            foreach ($userids as $userid) {
                self::delete_proposals($userid);
            }
            return;
        }
        if ($context->contextlevel != CONTEXT_COURSE) {
            return;
        }
        foreach (games::keys((int) $context->instanceid) as $courseid) {
            self::delete_users_in_game($courseid, $userids);
        }
    }

    /**
     * Deletes the data of some users in one game of a course.
     *
     * @param int $courseid The game: the course, or a game more in it.
     * @param int[] $userids
     */
    private static function delete_users_in_game(int $courseid, array $userids): void {
        global $DB;
        [$insql, $params] = $DB->get_in_or_equal($userids);
        \local_oksigeniatesape\privacy\cases::delete_users($courseid, $userids);
        $charids = $DB->get_fieldset_select(self::T . 'char', 'id', "userid $insql", $params);
        if ($charids) {
            self::delete_in_course($courseid, array_map('intval', $charids));
        }
        $DB->execute(
            'UPDATE {' . self::T . "member} SET statusby = 0 WHERE courseid = ? AND statusby $insql",
            array_merge([$courseid], $params)
        );
        $DB->execute(
            'UPDATE {' . self::T . "ledger} SET actorid = 0 WHERE courseid = ? AND actorid $insql",
            array_merge([$courseid], $params)
        );
        $DB->execute(
            'UPDATE {' . self::T . "validation} SET validatedby = 0 WHERE courseid = ? AND validatedby $insql",
            array_merge([$courseid], $params)
        );
        $DB->execute(
            'UPDATE {' . self::T . "photo} SET reviewedby = 0 WHERE courseid = ? AND reviewedby $insql",
            array_merge([$courseid], $params)
        );
        $DB->execute(
            'UPDATE {' . self::T . "tangle} SET reviewedby = 0 WHERE courseid = ? AND reviewedby $insql",
            array_merge([$courseid], $params)
        );
        $DB->execute(
            'UPDATE {' . self::T . "pact} SET decidedby = 0 WHERE courseid = ? AND decidedby $insql",
            array_merge([$courseid], $params)
        );
        $members = $DB->get_fieldset_select(self::T . 'member', 'id', 'courseid = ?', [$courseid]);
        if ($members) {
            [$inmember, $memberparams] = $DB->get_in_or_equal($members);
            $DB->execute(
                'UPDATE {' . self::T . "powerreq} SET decidedby = 0 WHERE memberid $inmember AND decidedby $insql",
                array_merge($memberparams, $params)
            );
        }
    }

    /**
     * Deletes what characters did in a course: all of them, or some.
     *
     * @param int $courseid
     * @param int[]|null $charids
     */
    private static function delete_in_course(int $courseid, ?array $charids): void {
        global $DB;
        $where = 'courseid = ?';
        $params = [$courseid];
        if ($charids !== null) {
            [$insql, $charparams] = $DB->get_in_or_equal($charids);
            $where .= " AND charid $insql";
            $params = array_merge($params, $charparams);
        }
        $members = $DB->get_fieldset_select(self::T . 'member', 'id', $where, $params);
        if ($members) {
            [$inmember, $memberparams] = $DB->get_in_or_equal($members);
            $DB->delete_records_select(self::T . 'powerreq', "memberid $inmember", $memberparams);
            // Others' requests aimed at them stay, without the target.
            $DB->set_field_select(self::T . 'powerreq', 'targetmemberid', 0, "targetmemberid $inmember", $memberparams);
        }
        // What others proposed to the reserve and they confirmed stays, without who confirmed it.
        $confirmed = str_replace('charid', 'confirmedby', $where);
        $DB->set_field_select(self::T . 'teamspend', 'confirmedby', 0, $confirmed, $params);
        // The photos go with their pictures.
        \local_oksigeniatesape\local\photos::remove_in_course($courseid, $charids);
        foreach (self::COURSE_TABLES as $table) {
            $DB->delete_records_select(self::T . $table, $where, $params);
        }
    }

    /**
     * Deletes what a student who left a course long ago did there.
     *
     * @param int $courseid
     * @param int $charid
     */
    public static function delete_left(int $courseid, int $charid): void {
        self::delete_in_course($courseid, [$charid]);
    }

    /**
     * A deleted user account: their character goes, with everything that hangs from it, and their name goes from what
     * they did as a teacher. Moodle does not ask the privacy providers when an account is deleted by hand.
     *
     * @param int $userid
     */
    public static function delete_deleted_user(int $userid): void {
        global $DB;
        $charid = $DB->get_field(self::T . 'char', 'id', ['userid' => $userid]);
        if ($charid) {
            self::delete_character((int) $charid);
        }
        $DB->set_field(self::T . 'member', 'statusby', 0, ['statusby' => $userid]);
        $DB->set_field(self::T . 'ledger', 'actorid', 0, ['actorid' => $userid]);
        $DB->set_field(self::T . 'validation', 'validatedby', 0, ['validatedby' => $userid]);
        $DB->set_field(self::T . 'pact', 'decidedby', 0, ['decidedby' => $userid]);
        $DB->set_field(self::T . 'powerreq', 'decidedby', 0, ['decidedby' => $userid]);
        $DB->set_field(self::T . 'photo', 'reviewedby', 0, ['reviewedby' => $userid]);
        $DB->set_field(self::T . 'tangle', 'reviewedby', 0, ['reviewedby' => $userid]);
        self::delete_proposals($userid);
    }

    /**
     * Someone's suggestions go, with their pictures; those they closed stay, without who closed them. The notes they
     * pinned or answered stay for the centre, without who; their questions leave the notes.
     *
     * @param int $userid
     */
    private static function delete_proposals(int $userid): void {
        global $DB;
        foreach ($DB->get_fieldset_select(proposals::TABLE, 'id', 'userid = ?', [$userid]) as $proposalid) {
            get_file_storage()->delete_area_files(
                \context_system::instance()->id,
                'local_oksigeniatesape',
                proposals::AREA,
                (int) $proposalid
            );
        }
        $DB->delete_records(proposals::TABLE, ['userid' => $userid]);
        $DB->set_field(proposals::TABLE, 'doneby', null, ['doneby' => $userid]);
        $DB->set_field(notes::TABLE, 'userid', null, ['userid' => $userid]);
        $DB->set_field(notes::HELP, 'userid', null, ['userid' => $userid]);
        foreach ($DB->get_records_select(notes::TABLE, 'questions IS NOT NULL') as $note) {
            $questions = (array) json_decode((string) $note->questions, true);
            $kept = array_values(array_filter($questions, fn($q) => (int) ($q['userid'] ?? 0) !== $userid));
            if (count($kept) !== count($questions)) {
                $DB->set_field(notes::TABLE, 'questions', json_encode($kept, JSON_UNESCAPED_UNICODE), ['id' => $note->id]);
            }
        }
    }

    /**
     * Deletes a character and everything that hangs from it, in every course: without the character nothing else
     * can be tied to the student.
     *
     * @param int $charid
     */
    private static function delete_character(int $charid): void {
        global $DB;
        $courseids = [];
        foreach (self::COURSE_TABLES as $table) {
            $found = $DB->get_fieldset_select(self::T . $table, 'courseid', 'charid = ?', [$charid]);
            $courseids = array_merge($courseids, $found);
        }
        foreach (array_unique($courseids) as $courseid) {
            self::delete_in_course((int) $courseid, [$charid]);
        }
        $DB->delete_records(self::T . 'talent', ['charid' => $charid]);
        $DB->delete_records(self::T . 'char', ['id' => $charid]);
    }
}
