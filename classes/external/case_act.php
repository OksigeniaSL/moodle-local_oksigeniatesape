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
 * A student does something in the case: chooses their instrument, looks at the water, asks a witness, tests the chain,
 * follows the stream on the map or moves a proof in the notebook of the team.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
final class case_act extends external_api {
    /**
     * Parameters.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'courseid' => new external_value(PARAM_INT, 'The game'),
            'kind' => new external_value(PARAM_ALPHA, 'name, role, form, cover, try, water, lab, challenge, chain, being, visit, ask, map, note or notetext'),
            'ref' => new external_value(PARAM_RAW_TRIMMED, 'What exactly: a sample, a witness, a test, a proof', VALUE_DEFAULT, ''),
            'data' => new external_value(PARAM_RAW, 'What else it needs (JSON object)', VALUE_DEFAULT, '{}'),
        ]);
    }

    /**
     * Does it.
     *
     * @param int $courseid
     * @param string $kind
     * @param string $ref
     * @param string $data
     * @return array
     */
    public static function execute(int $courseid, string $kind, string $ref = '', string $data = '{}'): array {
        global $USER;
        $params = self::validate_parameters(self::execute_parameters(), ['courseid' => $courseid, 'kind' => $kind,
            'ref' => $ref, 'data' => $data]);
        $context = \local_oksigeniatesape\local\games::require_enter($params['courseid']);
        self::validate_context($context);
        require_capability('local/oksigeniatesape:play', $context);
        if (!preg_match('/^[a-z0-9.:_-]{0,80}$/', $params['ref'])) {
            throw new \invalid_parameter_exception('Bad reference');
        }
        $extra = json_decode($params['data'], true);
        $done = cases::act($params['courseid'], (int) $USER->id, $params['kind'], $params['ref'], is_array($extra) ? $extra : []);
        return ['data' => json_encode($done, JSON_UNESCAPED_UNICODE)];
    }

    /**
     * What it returns.
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'data' => new external_value(PARAM_RAW, 'What it brought and the new state (JSON object)'),
        ]);
    }
}
