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

namespace local_oksigeniatesape\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_single_structure;
use core_external\external_value;
use local_oksigeniatesape\local\climb;

/**
 * Where the current student is on the climb of the game (a mission that brings its own path): what its package says
 * of the path and where the student is on it.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
final class get_climb extends external_api {
    /**
     * Parameters.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'courseid' => new external_value(PARAM_INT, 'Course'),
        ]);
    }

    /**
     * Where the current student is on the climb.
     *
     * @param int $courseid
     * @return array
     */
    public static function execute(int $courseid): array {
        global $USER;
        $params = self::validate_parameters(self::execute_parameters(), ['courseid' => $courseid]);
        $context = \local_oksigeniatesape\local\games::require_enter($params['courseid']);
        self::validate_context($context);
        require_capability('local/oksigeniatesape:play', $context);
        self::require_climb($params['courseid']);
        return self::pack(climb::state($params['courseid'], (int) $USER->id));
    }

    /**
     * Stops a course where the game is off or that does not play a climb: nothing of the path is read or written there.
     *
     * @param int $courseid
     */
    public static function require_climb(int $courseid): void {
        if (!\local_oksigeniatesape\local\regions::enabled($courseid)) {
            throw new \moodle_exception('gameoff', 'local_oksigeniatesape');
        }
        if (!climb::mission($courseid)) {
            throw new \moodle_exception('nomission', 'local_oksigeniatesape');
        }
    }

    /**
     * The state, as it is returned.
     *
     * @param array $state
     * @return array
     */
    public static function pack(array $state): array {
        return ['data' => json_encode($state, JSON_UNESCAPED_UNICODE)];
    }

    /**
     * What it returns.
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'data' => new external_value(PARAM_RAW, 'The climb and where the student is on it (JSON object)'),
        ]);
    }
}
