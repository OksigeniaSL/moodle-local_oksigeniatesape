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

use core_privacy\local\metadata\collection;
use core_privacy\local\request\contextlist;
use core_privacy\local\request\transform;
use core_privacy\local\request\userlist;
use core_privacy\local\request\writer;

/**
 * The personal data of a case: the team a student is in and the instruments they carry, what they did with them, and
 * the proofs they found or moved in the notebook of the team. A team keeps what it found when one of its students
 * goes: their name is taken out of it.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
final class cases {
    /** @var string Prefix of the tables. */
    private const T = 'local_oksigeniatesape_';

    /**
     * What is stored.
     *
     * @param collection $collection
     */
    public static function metadata(collection $collection): void {
        $fields = [
            'cteam' => ['courseid', 'name', 'note'],
            'cmember' => ['teamid', 'courseid', 'userid', 'roles', 'form', 'timemodified'],
            'cevent' => ['teamid', 'userid', 'session', 'kind', 'ref', 'card', 'data', 'timecreated'],
            'ccard' => ['teamid', 'card', 'userid', 'places', 'movedby', 'timecreated', 'timemodified'],
        ];
        foreach ($fields as $table => $names) {
            $described = [];
            foreach ($names as $name) {
                $described[$name] = "privacy:metadata:$table:$name";
            }
            $collection->add_database_table(self::T . $table, $described, "privacy:metadata:$table");
        }
    }

    /**
     * The courses where a user is in a team of a case or did something in one.
     *
     * @param contextlist $contextlist
     * @param int $userid
     */
    public static function contexts(contextlist $contextlist, int $userid): void {
        foreach (self::sources() as [$sql, $field]) {
            $contextlist->add_from_sql(
                'SELECT ctx.id
                   FROM (' . $sql . ') t
                   LEFT JOIN {' . self::T . 'game} g ON g.id = -t.courseid
                   JOIN {context} ctx ON ctx.instanceid = COALESCE(g.courseid, t.courseid) AND ctx.contextlevel = :level
                  WHERE t.' . $field . ' = :userid',
                ['level' => CONTEXT_COURSE, 'userid' => $userid]
            );
        }
    }

    /**
     * Who has data of a case in the games of a course.
     *
     * @param userlist $userlist
     * @param string $in
     * @param array $params
     */
    public static function users(userlist $userlist, string $in, array $params): void {
        foreach (self::sources() as [$sql, $field]) {
            $userlist->add_from_sql($field, 'SELECT t.' . $field . ' FROM (' . $sql . ') t WHERE t.courseid ' . $in . ' AND t.' .
                $field . ' > 0', $params);
        }
    }

    /**
     * The tables with a user and the game of each row, as subqueries.
     *
     * @return array Each with its query and the field of the user.
     */
    private static function sources(): array {
        return [
            ['SELECT courseid, userid FROM {' . self::T . 'cmember}', 'userid'],
            ['SELECT tm.courseid, e.userid FROM {' . self::T . 'cevent} e JOIN {' . self::T . 'cteam} tm ON tm.id = e.teamid', 'userid'],
            ['SELECT tm.courseid, c.userid FROM {' . self::T . 'ccard} c JOIN {' . self::T . 'cteam} tm ON tm.id = c.teamid', 'userid'],
            ['SELECT tm.courseid, c.movedby FROM {' . self::T . 'ccard} c JOIN {' . self::T . 'cteam} tm ON tm.id = c.teamid',
                'movedby'],
        ];
    }

    /**
     * Exports what a user did in the case of a game.
     *
     * @param \context $context
     * @param int $userid
     * @param int $courseid The game.
     * @param array $path Where it goes in the export.
     */
    public static function export(\context $context, int $userid, int $courseid, array $path): void {
        global $DB;
        $member = $DB->get_record(self::T . 'cmember', ['courseid' => $courseid, 'userid' => $userid]);
        $teams = $DB->get_records_menu(self::T . 'cteam', ['courseid' => $courseid], '', 'id, name');
        if (!$teams) {
            return;
        }
        [$in, $params] = $DB->get_in_or_equal(array_keys($teams));
        $events = $DB->get_records_select(self::T . 'cevent', "teamid $in AND userid = ?", array_merge($params, [$userid]), 'id');
        $cards = $DB->get_records_select(
            self::T . 'ccard',
            "teamid $in AND (userid = ? OR movedby = ?)",
            array_merge($params, [$userid, $userid]),
            'id'
        );
        if (!$member && !$events && !$cards) {
            return;
        }
        writer::with_context($context)->export_data($path, (object) [
            'team' => $member ? ($teams[$member->teamid] ?? '') : '',
            'roles' => $member ? (string) $member->roles : '',
            'voice' => $member ? (string) $member->form : '',
            'done' => array_values(array_map(fn($e) => ['session' => (int) $e->session, 'kind' => $e->kind, 'ref' => $e->ref,
                'card' => $e->card, 'timecreated' => transform::datetime($e->timecreated)], $events)),
            'notebook' => array_values(array_map(fn($c) => ['card' => $c->card, 'places' => (string) $c->places,
                'found' => (int) $c->userid === $userid, 'timemodified' => transform::datetime($c->timemodified)], $cards)),
        ]);
    }

    /**
     * Deletes the case of a game: its teams, what they did, their notebooks and where the class was.
     *
     * @param int $courseid The game.
     */
    public static function delete_all(int $courseid): void {
        global $DB;
        $teams = $DB->get_fieldset_select(self::T . 'cteam', 'id', 'courseid = ?', [$courseid]);
        if ($teams) {
            [$in, $params] = $DB->get_in_or_equal($teams);
            $DB->delete_records_select(self::T . 'cevent', "teamid $in", $params);
            $DB->delete_records_select(self::T . 'ccard', "teamid $in", $params);
        }
        $DB->delete_records(self::T . 'cmember', ['courseid' => $courseid]);
        $DB->delete_records(self::T . 'cteam', ['courseid' => $courseid]);
        $DB->delete_records(self::T . 'cclass', ['courseid' => $courseid]);
    }

    /**
     * Takes some users out of the case of a game: out of their teams, and their name out of what their teams did.
     *
     * @param int $courseid The game.
     * @param int[] $userids
     */
    public static function delete_users(int $courseid, array $userids): void {
        global $DB;
        if (!$userids) {
            return;
        }
        [$inuser, $userparams] = $DB->get_in_or_equal($userids);
        $DB->delete_records_select(self::T . 'cmember', "courseid = ? AND userid $inuser", array_merge([$courseid], $userparams));
        $teams = $DB->get_fieldset_select(self::T . 'cteam', 'id', 'courseid = ?', [$courseid]);
        if (!$teams) {
            return;
        }
        [$in, $params] = $DB->get_in_or_equal($teams);
        foreach ([['cevent', 'userid'], ['ccard', 'userid'], ['ccard', 'movedby']] as [$table, $field]) {
            $DB->execute('UPDATE {' . self::T . $table . '} SET ' . $field . ' = 0 WHERE teamid ' . $in . ' AND ' . $field .
                ' ' . $inuser, array_merge($params, $userparams));
        }
    }
}
