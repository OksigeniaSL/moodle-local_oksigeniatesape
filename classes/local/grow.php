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
 * «Hoja a hoja» around its plays (the rules are in growsim): the seed of each play, which the server gives and seals so
 * that the browser cannot choose its clouds; what the student's character remembers of the game in a mission (the best
 * day of each level, the plays lost in a row on the first level, the warnings of the druid already heard, the first
 * touches and their settings); and what is kept of each play that a scene sends (a row of the minigames, with the three
 * signals for the teacher, and the gem of a level won again, with the daily cap of the minigames).
 *
 * What is remembered goes in the finds of the mission, as kind «grow»: won.<level>=<day>, loss=<n>, plays=<n>,
 * touch=<n>, seen.<warning> and set.<setting>.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
final class grow {
    /** @var string Prefix of the plugin tables. */
    private const T = 'local_oksigeniatesape_';

    /** @var string Kind of the finds of the game. */
    private const KIND = 'grow';

    /** @var int The most plays of one node in a scene sent at once. */
    public const GAMESMAX = 12;

    /** @var string[] The settings of the game a student may turn on: no hurry, less movement, no sound. */
    public const SETTINGS = ['calm', 'less', 'mute'];

    /** @var int The most warnings remembered. */
    private const SEENMAX = 60;

    /**
     * Whether a scene has the game.
     *
     * @param array $scene
     * @return bool
     */
    public static function in(array $scene): bool {
        foreach ($scene['nodes'] ?? [] as $node) {
            if (($node['type'] ?? '') === 'grow') {
                return true;
            }
        }
        return false;
    }

    /**
     * The secret the seeds are sealed with, made once for the site.
     *
     * @return string
     */
    private static function secret(): string {
        $secret = (string) get_config('local_oksigeniatesape', 'growsecret');
        if (strlen($secret) < 32) {
            $secret = random_string(48);
            set_config('growsecret', $secret, 'local_oksigeniatesape');
        }
        return $secret;
    }

    /**
     * The seal of a seed given to a student for a scene.
     *
     * @param int $userid
     * @param int $sceneid
     * @param int $seed
     * @return string
     */
    public static function seal(int $userid, int $sceneid, int $seed): string {
        return substr(hash_hmac('sha256', 'grow|' . $userid . '|' . $sceneid . '|' . $seed, self::secret()), 0, 24);
    }

    /**
     * Whether a seed was given by this server to this student for this scene.
     *
     * @param int $userid
     * @param int $sceneid
     * @param int $seed
     * @param string $seal
     * @return bool
     */
    public static function sealed(int $userid, int $sceneid, int $seed, string $seal): bool {
        return $seed > 0 && $seal !== '' && hash_equals(self::seal($userid, $sceneid, $seed), $seal);
    }

    /**
     * The seed of the play number $k of a node, from the seed given for the scene: the same in the browser.
     *
     * @param int $base
     * @param int $k
     * @return int
     */
    public static function seed(int $base, int $k): int {
        return (($base + $k * 104729) & 0x7fffffff) ?: 1;
    }

    /**
     * How much the druid helps on a level: on the first one, one nuisance less after two plays lost in a row, and after
     * three it cannot be lost. The other levels have no net.
     *
     * @param string $level
     * @param int $lost Plays lost in a row on it.
     * @return int
     */
    public static function ease(string $level, int $lost): int {
        if ($level !== 'sendero') {
            return 0;
        }
        return $lost >= 3 ? 2 : ($lost >= 2 ? 1 : 0);
    }

    /**
     * What a student gets to play a scene with the game: a new seed with its seal, and what their character remembers.
     *
     * @param int $userid
     * @param int $sceneid
     * @param \stdClass|null $char
     * @param int $missionid
     * @return array seed, seal, memory.
     */
    public static function deal(int $userid, int $sceneid, ?\stdClass $char, int $missionid): array {
        $seed = random_int(1, 0x7ffffffe);
        return ['seed' => $seed, 'seal' => self::seal($userid, $sceneid, $seed),
            'memory' => $char ? self::memory($char, $missionid) : self::memory(null, 0)];
    }

    /**
     * What the character remembers of the game in a mission.
     *
     * @param \stdClass|null $char
     * @param int $missionid
     * @return array won (level => best day), loss, plays, touch, seen (warnings), set (setting => bool).
     */
    public static function memory(?\stdClass $char, int $missionid): array {
        global $DB;
        $memory = ['won' => [], 'loss' => 0, 'plays' => 0, 'touch' => 0, 'seen' => [],
            'set' => array_fill_keys(self::SETTINGS, false)];
        if (!$char) {
            return $memory;
        }
        $codes = $DB->get_fieldset_select(
            self::T . 'found',
            'code',
            'charid = ? AND missionid = ? AND kind = ?',
            [$char->id, $missionid, self::KIND]
        );
        foreach ($codes as $code) {
            if (preg_match('/^won\.([a-z]+)=(\d+)$/', $code, $m) && in_array($m[1], growsim::NAMES, true)) {
                $memory['won'][$m[1]] = (int) $m[2];
            } else if (preg_match('/^(loss|plays|touch)=(\d+)$/', $code, $m)) {
                $memory[$m[1]] = (int) $m[2];
            } else if (preg_match('/^seen\.([a-z0-9]{1,20})$/', $code, $m)) {
                $memory['seen'][] = $m[1];
            } else if (preg_match('/^set\.([a-z]+)$/', $code, $m) && in_array($m[1], self::SETTINGS, true)) {
                $memory['set'][$m[1]] = true;
            }
        }
        sort($memory['seen']);
        return $memory;
    }

    /**
     * Writes one thing the character remembers, in place of what it remembered of it.
     *
     * @param \stdClass $char
     * @param int $courseid
     * @param int $missionid
     * @param string $name won.<level>, loss, plays or touch.
     * @param int $value
     * @param int $now
     */
    private static function remember(\stdClass $char, int $courseid, int $missionid, string $name, int $value, int $now): void {
        global $DB;
        $where = 'charid = ? AND missionid = ? AND kind = ? AND ' . $DB->sql_like('code', '?');
        $DB->delete_records_select(self::T . 'found', $where, [$char->id, $missionid, self::KIND,
            $DB->sql_like_escape($name) . '=%']);
        $DB->insert_record(self::T . 'found', (object) ['charid' => $char->id, 'courseid' => $courseid,
            'missionid' => $missionid, 'kind' => self::KIND, 'code' => $name . '=' . $value, 'timecreated' => $now]);
    }

    /**
     * Turns on or off a mark of the character (a warning heard, a setting).
     *
     * @param \stdClass $char
     * @param int $courseid
     * @param int $missionid
     * @param string $code
     * @param bool $on
     * @param int $now
     */
    private static function mark(\stdClass $char, int $courseid, int $missionid, string $code, bool $on, int $now): void {
        global $DB;
        $key = ['charid' => $char->id, 'missionid' => $missionid, 'kind' => self::KIND, 'code' => $code];
        $there = $DB->record_exists(self::T . 'found', $key);
        if ($on && !$there) {
            $DB->insert_record(self::T . 'found', (object) ($key + ['courseid' => $courseid, 'timecreated' => $now]));
        } else if (!$on && $there) {
            $DB->delete_records(self::T . 'found', $key);
        }
    }

    /**
     * Keeps the plays of the game a scene brought, and gives what they give: the memory of the character, a row of the
     * minigames for each play (with what it says to the teacher) and, for a level won again, a gem, with the daily cap of
     * the minigames won again.
     *
     * @param int $courseid
     * @param \stdClass $char
     * @param \stdClass $member
     * @param int $missionid
     * @param array $grows What the runner said of each node of the game: level, games, bet, notes.
     * @param int $now
     * @return int Gems given.
     */
    public static function keep(int $courseid, \stdClass $char, \stdClass $member, int $missionid, array $grows, int $now): int {
        global $DB;
        $mission = $DB->get_record(self::T . 'mission', ['id' => $missionid], '*', MUST_EXIST);
        $gems = 0;
        foreach ($grows as $grow) {
            $memory = self::memory($char, $missionid);
            $level = (string) $grow['level'];
            $games = (array) $grow['games'];
            $lastid = 0;
            foreach ($games as $i => $game) {
                $detail = ['level' => $level, 'day' => (int) $game['day'], 'acorns' => (int) $game['acorns'],
                    'cause' => (string) $game['cause'], 'eaten' => (int) $game['eaten'], 'fallen' => (int) $game['fallen'],
                    'water' => $game['water'], 'night' => $game['night'], 'light' => (int) $game['light'],
                    'ease' => (int) $game['ease'], 'steps' => (int) $game['steps'], 'v' => (int) $game['v']];
                if (!$i && $grow['bet'] !== null) {
                    $detail['bet'] = (int) $grow['bet'];
                }
                $lastid = $DB->insert_record(self::T . 'minigame', (object) ['charid' => $char->id, 'courseid' => $courseid,
                    'cmid' => 0,
                    'game' => 'grow.' . $level, 'playid' => null, 'success' => (int) $game['won'], 'tries' => $i + 1,
                    'detail' => json_encode($detail), 'timecreated' => $now]);
            }
            $plays = $memory['plays'] + count($games);
            self::remember($char, $courseid, $missionid, 'plays', $plays, $now);
            $won = array_values(array_filter($games, fn($game) => !empty($game['won'])));
            if ($level === 'sendero') {
                // Lost in a row since the last play won.
                $lost = $won ? 0 : $memory['loss'];
                foreach ($games as $game) {
                    $lost = empty($game['won']) ? $lost + 1 : 0;
                }
                self::remember($char, $courseid, $missionid, 'loss', $lost, $now);
            }
            if ($won) {
                $best = $memory['won'][$level] ?? 0;
                $day = (int) min(array_column($won, 'day'));
                if (!$best || $day < $best) {
                    self::remember($char, $courseid, $missionid, 'won.' . $level, $day, $now);
                }
                $key = ['charid' => $char->id, 'missionid' => $missionid, 'kind' => 'game', 'code' => 'grow.' . $level];
                if (!$DB->record_exists(self::T . 'found', $key)) {
                    $DB->insert_record(self::T . 'found', (object) ($key + ['courseid' => $courseid, 'timecreated' => $now]));
                } else if (minigames::again_today($char, $mission, $courseid, $now) < minigames::TRAINING) {
                    // Won again: a gem, a few times a day, as any minigame won again.
                    $entry = engine::gems($member, minigames::AGAIN_GEMS, 'minigame', 0, 0, 0, $now);
                    if ($entry) {
                        $DB->insert_record(self::T . 'found', (object) ['charid' => $char->id, 'courseid' => $courseid,
                            'missionid' => $missionid, 'kind' => 'again', 'code' => minigames::day($courseid, $now) . ':' . $lastid,
                            'timecreated' => $now]);
                        $gems += (int) $entry->amount;
                    }
                }
            }
            self::notes($char, $courseid, $missionid, (array) ($grow['notes'] ?? []), $memory, $now);
        }
        return $gems;
    }

    /**
     * What the browser noted while playing: the warnings of the druid heard (each one is said once in a life), the first
     * touches on the sugar, and the settings. Only names of the right shape and only to add warnings.
     *
     * @param \stdClass $char
     * @param int $courseid
     * @param int $missionid
     * @param array $notes seen (names), touch (0 to 3), set (setting => bool).
     * @param array $memory What it remembered before.
     * @param int $now
     */
    private static function notes(
        \stdClass $char,
        int $courseid,
        int $missionid,
        array $notes,
        array $memory,
        int $now
    ): void {
        $seen = array_values(array_unique(array_filter(
            (array) ($notes['seen'] ?? []),
            fn($k) => is_string($k) && preg_match('/^[a-z0-9]{1,20}$/', $k)
        )));
        foreach (array_slice(array_diff($seen, $memory['seen']), 0, max(0, self::SEENMAX - count($memory['seen']))) as $key) {
            self::mark($char, $courseid, $missionid, 'seen.' . $key, true, $now);
        }
        if (isset($notes['touch'])) {
            $touch = max(0, min(3, (int) $notes['touch']));
            if ($touch > $memory['touch']) {
                self::remember($char, $courseid, $missionid, 'touch', $touch, $now);
            }
        }
        foreach (self::SETTINGS as $setting) {
            if (isset($notes['set'][$setting]) && (bool) $notes['set'][$setting] !== $memory['set'][$setting]) {
                self::mark($char, $courseid, $missionid, 'set.' . $setting, (bool) $notes['set'][$setting], $now);
            }
        }
    }

    /**
     * The line the teacher reads of the plays of a level: how it was won, and the three signals (water: leaves bought
     * with no water to drink; night: nights reached with enough sugar kept; light: tenths of a second a cloud shaded
     * leaves before it was undone).
     *
     * @param array $games The results of the plays, in order.
     * @return array won (at which play, 0 if not), water (dry leaves in the first and second half), nights (with enough,
     *     of all), light (the middle time, in seconds, or -1).
     */
    public static function signals(array $games): array {
        $won = 0;
        $water = [0, 0];
        $nights = [0, 0];
        $light = [];
        foreach (array_values($games) as $i => $game) {
            if (!$won && !empty($game['won'])) {
                $won = $i + 1;
            }
            $water[0] += (int) ($game['water'][0] ?? 0);
            $water[1] += (int) ($game['water'][1] ?? 0);
            foreach ((array) ($game['night'] ?? []) as $night) {
                $nights[0] += (int) $night;
                $nights[1]++;
            }
            if ((int) ($game['light'] ?? -1) >= 0) {
                $light[] = (int) $game['light'];
            }
        }
        sort($light);
        return ['won' => $won, 'water' => $water, 'nights' => $nights,
            'light' => $light ? round($light[intdiv(count($light), 2)] / 10, 1) : -1];
    }
}
