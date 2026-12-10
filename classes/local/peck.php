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
 * «Ojo de pájaro» around its games (the rules are in pecksim): the seed of each game, which the server gives and seals
 * so that the browser cannot choose its moths; what the student's character remembers of the game in a mission (the best
 * way each level was won: 1 won, 2 won with the bet of the third noon right, the star; the best time to fill the four
 * nests; the games lost in a row on each level; the lines of the druid already heard and the settings); and what is kept
 * of each game that a scene sends (a row of the minigames, with what says how it was played, and the gem of a level won
 * again, with the daily cap of the minigames).
 *
 * What is remembered goes in the finds of the mission, as kind «peck»: won.<level>=<1|2>, best.<level>=<ticks>,
 * loss.<level>=<n>, plays=<n>, seen.<line> and set.<setting>.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
final class peck {
    /** @var string Prefix of the plugin tables. */
    private const T = 'local_oksigeniatesape_';

    /** @var string Kind of the finds of the game. */
    private const KIND = 'peck';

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
            if (($node['type'] ?? '') === 'peck') {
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
        $secret = (string) get_config('local_oksigeniatesape', 'pecksecret');
        if (strlen($secret) < 32) {
            $secret = random_string(48);
            set_config('pecksecret', $secret, 'local_oksigeniatesape');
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
        return substr(hash_hmac('sha256', 'peck|' . $userid . '|' . $sceneid . '|' . $seed, self::secret()), 0, 24);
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
     * How much help a game has: after one lost on a level, a nest less to fill; after two in a row, the sun waits.
     * The browser sends the games; the server counts them.
     *
     * @param int $lost Days lost in a row on the level.
     * @return int 0, 1 or 2.
     */
    public static function ease(int $lost): int {
        return max(0, min(2, $lost));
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
     * @return array won (level => 1 won, 2 won with the star), best (level => fewest ticks to fill the nests), loss
     *     (level => lost in a row), plays, seen (lines heard), set (setting => bool).
     */
    public static function memory(?\stdClass $char, int $missionid): array {
        global $DB;
        $memory = ['won' => [], 'best' => [], 'loss' => [], 'plays' => 0, 'seen' => [], 'set' => array_fill_keys(self::SETTINGS, false)];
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
            if (preg_match('/^(won|best|loss)\.([a-z]+)=(\d+)$/', $code, $m) && in_array($m[2], pecksim::NAMES, true)) {
                $memory[$m[1]][$m[2]] = (int) $m[3];
            } else if (preg_match('/^plays=(\d+)$/', $code, $m)) {
                $memory['plays'] = (int) $m[1];
            } else if (preg_match('/^seen\.([a-z0-9_]{1,20})$/', $code, $m)) {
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
     * @param string $name won.<level>, best.<level>, loss.<level> or plays.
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
     * Turns on or off a mark of the character (a line heard, a setting).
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
     * minigames for each play (with how it was played) and, for a level won again, a gem, with the daily cap of the
     * minigames won again.
     *
     * @param int $courseid
     * @param \stdClass $char
     * @param \stdClass $member
     * @param int $missionid
     * @param array $plays What the runner said of each node of the game: level, games, notes.
     * @param int $now
     * @return int Gems given.
     */
    public static function keep(int $courseid, \stdClass $char, \stdClass $member, int $missionid, array $plays, int $now): int {
        global $DB;
        $mission = $DB->get_record(self::T . 'mission', ['id' => $missionid], '*', MUST_EXIST);
        $gems = 0;
        foreach ($plays as $play) {
            $memory = self::memory($char, $missionid);
            $level = (string) $play['level'];
            $games = (array) $play['games'];
            $lastid = 0;
            foreach ($games as $i => $game) {
                $detail = ['level' => $level, 't' => (int) $game['t'], 'morn' => (int) $game['morn'],
                    'eaten' => (int) $game['eaten'], 'full' => (int) $game['full'], 'need' => (int) $game['need'],
                    'bet' => (int) $game['bet'], 'betok' => (int) $game['betok'], 'history' => (string) $game['history'],
                    'misses' => (int) $game['misses'], 'smells' => (int) $game['smells'], 'scares' => (int) $game['scares'],
                    'covered' => (int) $game['covered'], 'busy' => (int) $game['busy'], 'hid' => (int) $game['hid'],
                    'queued' => (int) $game['queued'], 'star' => (int) $game['star'], 'ease' => (int) $game['ease'],
                    'steps' => (int) $game['steps'], 'v' => pecksim::V];
                $lastid = $DB->insert_record(self::T . 'minigame', (object) ['charid' => $char->id, 'courseid' => $courseid,
                    'cmid' => 0,
                    'game' => 'peck.' . $level, 'playid' => null, 'success' => (int) $game['won'], 'tries' => $i + 1,
                    'detail' => json_encode($detail), 'timecreated' => $now]);
            }
            self::remember($char, $courseid, $missionid, 'plays', $memory['plays'] + count($games), $now);
            $won = array_values(array_filter($games, fn($game) => !empty($game['won'])));
            // Lost in a row on the level since the last game won.
            $lost = $won ? 0 : ($memory['loss'][$level] ?? 0);
            foreach ($games as $game) {
                $lost = empty($game['won']) ? $lost + 1 : 0;
            }
            self::remember($char, $courseid, $missionid, 'loss.' . $level, $lost, $now);
            if ($won) {
                // The mark is how it was won: with the star is better.
                $best = $memory['won'][$level] ?? 0;
                $mark = max(array_map(fn($game) => empty($game['star']) ? 1 : 2, $won));
                if ($mark > $best) {
                    self::remember($char, $courseid, $missionid, 'won.' . $level, $mark, $now);
                }
                // The record: the fewest ticks to fill the four nests.
                $fastest = min(array_map(fn($game) => (int) $game['t'], $won));
                if (!isset($memory['best'][$level]) || $fastest < $memory['best'][$level]) {
                    self::remember($char, $courseid, $missionid, 'best.' . $level, $fastest, $now);
                }
                $key = ['charid' => $char->id, 'missionid' => $missionid, 'kind' => 'game', 'code' => 'peck.' . $level];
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
            self::notes($char, $courseid, $missionid, (array) ($play['notes'] ?? []), $memory, $now);
        }
        return $gems;
    }

    /**
     * What the browser noted while playing: the lines of the druid heard (each one is said once in a life, unless it
     * is said always) and the settings. Only names of the right shape and only to add lines.
     *
     * @param \stdClass $char
     * @param int $courseid
     * @param int $missionid
     * @param array $notes seen (names), set (setting => bool).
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
            fn($k) => is_string($k) && preg_match('/^[a-z0-9_]{1,20}$/', $k)
        )));
        foreach (array_slice(array_diff($seen, $memory['seen']), 0, max(0, self::SEENMAX - count($memory['seen']))) as $key) {
            self::mark($char, $courseid, $missionid, 'seen.' . $key, true, $now);
        }
        foreach (self::SETTINGS as $setting) {
            if (isset($notes['set'][$setting]) && (bool) $notes['set'][$setting] !== $memory['set'][$setting]) {
                self::mark($char, $courseid, $missionid, 'set.' . $setting, (bool) $notes['set'][$setting], $now);
            }
        }
    }
}
