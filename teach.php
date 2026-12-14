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
 * The teacher panel of the game in a course.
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
require_capability('local/oksigeniatesape:award', $context);
$PAGE->set_context($context);
$PAGE->set_url(new moodle_url('/local/oksigeniatesape/teach.php', ['id' => $id]));
$caps = [];
foreach (['manageregion', 'award', 'approvepowers', 'pause', 'viewlog', 'undo', 'runclassscreen'] as $cap) {
    $caps[$cap] = has_capability('local/oksigeniatesape:' . $cap, $context);
}
// The administration of the site, who can turn on what the game needs from it.
$caps['siteconfig'] = has_capability('moodle/site:config', context_system::instance());
// The games of the course: its own and those more, for groups of it.
$games = \local_oksigeniatesape\local\games::menu((int) $course->id);
// «Sugerencias» and «No entiendo algo», in the header of the panel: ideas, what does not work and doubts.
$proposal = \local_oksigeniatesape\local\proposals::button(
    'local_oksigeniatesape',
    get_string('teach_title', 'local_oksigeniatesape'),
    'btn btn-soft icon-btn'
);
// A case is led from its own panel; the usual one stays a link away, for everything else of the game.
if (\local_oksigeniatesape\local\cases::mission($id) && !optional_param('classic', 0, PARAM_BOOL)) {
    \local_oksigeniatesape\local\page::output('copilot', $course, ['caps' => $caps, 'proposal' => $proposal,
        'classic' => (new moodle_url('/local/oksigeniatesape/teach.php', ['id' => $id, 'classic' => 1]))->out(false),
        'board' => (new moodle_url('/local/oksigeniatesape/board.php', ['id' => $id]))->out(false)], $id);
    die();
}
\local_oksigeniatesape\local\page::output('teach', $course, ['caps' => $caps, 'games' => $games, 'proposal' => $proposal], $id);
