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
 * The game, for a student in a course.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

require(__DIR__ . '/../../config.php');

$id = required_param('id', PARAM_INT);
// The course, or a game more in it.
$course = get_course(\local_oksigeniatesape\local\games::course($id));
require_login($course);
$context = context_course::instance($course->id);
if (!has_capability('local/oksigeniatesape:play', $context) && has_capability('local/oksigeniatesape:award', $context)) {
    redirect(new moodle_url('/local/oksigeniatesape/teach.php', ['id' => $id]));
}
require_capability('local/oksigeniatesape:play', $context);
// A student plays in the game of their group: the course, or a game more in it.
$key = \local_oksigeniatesape\local\games::key((int) $course->id, (int) $USER->id);
if ($key !== $id) {
    redirect(new moodle_url('/local/oksigeniatesape/play.php', ['id' => $key]));
}
$PAGE->set_context($context);
$PAGE->set_url(new moodle_url('/local/oksigeniatesape/play.php', ['id' => $id]));
// A mission that brings its own path (the climb to the tower) is played on it, not on the map.
$app = \local_oksigeniatesape\local\climb::mission($id) ? 'climb' : 'game';
// A case is investigated in teams, phase by phase as the teacher leads it.
if (\local_oksigeniatesape\local\cases::mission($id)) {
    $app = 'case';
}
\local_oksigeniatesape\local\page::output($app, $course, [], $id);
