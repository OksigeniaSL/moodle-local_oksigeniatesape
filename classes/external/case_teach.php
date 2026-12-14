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
use local_oksigeniatesape\local\cases;

/**
 * The teacher leads the case: sees each team live, makes the teams, moves the class from phase to phase and says when
 * the jars are set up.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
final class case_teach extends external_api {
    /**
     * Parameters.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'courseid' => new external_value(PARAM_INT, 'The game'),
            'action' => new external_value(PARAM_ALPHA, 'live, propose, teams, move or jars'),
            'data' => new external_value(PARAM_RAW, 'teams: the teams; move: session and phase (JSON object)', VALUE_DEFAULT, '{}'),
        ]);
    }

    /**
     * Does it.
     *
     * @param int $courseid
     * @param string $action
     * @param string $data
     * @return array
     */
    public static function execute(int $courseid, string $action, string $data = '{}'): array {
        $params = self::validate_parameters(self::execute_parameters(), ['courseid' => $courseid, 'action' => $action,
            'data' => $data]);
        $context = \local_oksigeniatesape\local\games::context($params['courseid']);
        self::validate_context($context);
        require_capability('local/oksigeniatesape:award', $context);
        $extra = json_decode($params['data'], true);
        $extra = is_array($extra) ? $extra : [];
        switch ($params['action']) {
            case 'live':
                $out = cases::live($params['courseid']);
                break;
            case 'propose':
                $out = ['teams' => cases::propose($params['courseid'])];
                break;
            case 'teams':
                $out = cases::save_teams($params['courseid'], (array) ($extra['teams'] ?? []));
                break;
            case 'move':
                $out = cases::move($params['courseid'], (int) ($extra['session'] ?? 0), (string) ($extra['phase'] ?? ''));
                break;
            case 'jars':
                $out = cases::jars($params['courseid']);
                break;
            default:
                throw new \invalid_parameter_exception('Unknown action: ' . $params['action']);
        }
        return ['data' => json_encode($out, JSON_UNESCAPED_UNICODE)];
    }

    /**
     * What it returns.
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'data' => new external_value(PARAM_RAW, 'The class and its teams (JSON object)'),
        ]);
    }
}
