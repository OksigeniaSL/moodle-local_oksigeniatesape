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
 * «Cinco mudas» around its games (the rules are in moltsim): the seed of each game, which the server gives and seals so
 * that the browser cannot choose its plant and its wasps; what the student's character remembers of the game in a
 * mission (the earliest day the chrysalis hung on each level; the games lost in a row on each level; the lines of the
 * druid already heard, the settings and the bet on what comes out of the chrysalis); and what is kept of each game that a
 * scene sends (a row of the minigames, with what says how it was played, and the gem of a level won again, with the
 * daily cap of the minigames).
 *
 * What is remembered goes in the finds of the mission, as kind «molt»: won.<level>=<day>, loss.<level>=<n>, plays=<n>,
 * seen.<line>, set.<setting> and bet=<choice>.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
final class molt {
    /** @var string Prefix of the plugin tables. */
    private const T = 'local_oksigeniatesape_';

    /** @var string Kind of the finds of the game. */
    private const KIND = 'molt';

    /** @var int The most plays of one node in a scene sent at once. */
    public const GAMESMAX = 12;

    /** @var string[] The settings of the game a student may turn on: no hurry, less movement, no sound. */
    public const SETTINGS = ['calm', 'less', 'mute'];

    /** @var string[] What a student may bet comes out of the chrysalis: a bigger caterpillar, a butterfly or nothing. */
    public const BETS = ['oruga', 'mariposa', 'nada'];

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
            if (($node['type'] ?? '') === 'molt') {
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
        $secret = (string) get_config('local_oksigeniatesape', 'moltsecret');
        if (strlen($secret) < 32) {
            $secret = random_string(48);
            set_config('moltsecret', $secret, 'local_oksigeniatesape');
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
        return substr(hash_hmac('sha256', 'molt|' . $userid . '|' . $sceneid . '|' . $seed, self::secret()), 0, 24);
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
     * How much help a game has: after one lost on a level, two days more and slower wasps; after two in a row, the days
     * wait while the caterpillar does nothing. The browser sends the games; the server counts them.
     *
     * @param int $lost Games lost in a row on the level.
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
     * @return array won (level => the earliest day it hung), loss (level => lost in a row), plays, seen (lines heard), set
     *     (setting => bool), bet (what the student bet would come out of the chrysalis, or '').
     */
    public static function memory(?\stdClass $char, int $missionid): array {
        global $DB;
        $memory = ['won' => [], 'loss' => [], 'plays' => 0, 'seen' => [], 'set' => array_fill_keys(self::SETTINGS, false),
            'bet' => ''];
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
            if (preg_match('/^(won|loss)\.([a-z]+)=(\d+)$/', $code, $m) && in_array($m[2], moltsim::NAMES, true)) {
                $memory[$m[1]][$m[2]] = (int) $m[3];
            } else if (preg_match('/^plays=(\d+)$/', $code, $m)) {
                $memory['plays'] = (int) $m[1];
            } else if (preg_match('/^seen\.([a-z0-9_]{1,20})$/', $code, $m)) {
                $memory['seen'][] = $m[1];
            } else if (preg_match('/^set\.([a-z]+)$/', $code, $m) && in_array($m[1], self::SETTINGS, true)) {
                $memory['set'][$m[1]] = true;
            } else if (preg_match('/^bet=([a-z]+)$/', $code, $m) && in_array($m[1], self::BETS, true)) {
                $memory['bet'] = $m[1];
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
     * @param string $name won.<level>, loss.<level> or plays.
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
                $detail = ['level' => $level, 'day' => (int) $game['day'], 'w' => (int) $game['w'],
                    'inst' => (int) $game['inst'], 'molts' => (int) $game['molts'], 'bites' => (int) $game['bites'],
                    'stings' => (int) $game['stings'], 'hidmolts' => (int) $game['hidmolts'], 'puajs' => (int) $game['puajs'],
                    'refusals' => (int) $game['refusals'], 'smells' => (int) $game['smells'],
                    'smellfirst' => (int) $game['smellfirst'], 'walk' => (int) $game['walk'], 'eat' => (int) $game['eat'],
                    't' => (int) $game['t'], 'ease' => (int) $game['ease'], 'steps' => (int) $game['steps'], 'v' => moltsim::V];
                $lastid = $DB->insert_record(self::T . 'minigame', (object) ['charid' => $char->id, 'courseid' => $courseid,
                    'cmid' => 0,
                    'game' => 'molt.' . $level, 'playid' => null, 'success' => (int) $game['won'], 'tries' => $i + 1,
                    'detail' => json_encode($detail), 'timecreated' => $now]);
            }
            self::remember($char, $courseid, $missionid, 'plays', $memory['plays'] + count($games), $now);
            $won = array_values(array_filter($games, fn($game) => !empty($game['won'])));
            // Lost in a row on the level since the last play won.
            $lost = $won ? 0 : ($memory['loss'][$level] ?? 0);
            foreach ($games as $game) {
                $lost = empty($game['won']) ? $lost + 1 : 0;
            }
            self::remember($char, $courseid, $missionid, 'loss.' . $level, $lost, $now);
            if ($won) {
                // The mark is the day the chrysalis hung: the earlier, the better.
                $best = $memory['won'][$level] ?? PHP_INT_MAX;
                $day = (int) min(array_column($won, 'day'));
                if ($day < $best) {
                    self::remember($char, $courseid, $missionid, 'won.' . $level, $day, $now);
                }
                $key = ['charid' => $char->id, 'missionid' => $missionid, 'kind' => 'game', 'code' => 'molt.' . $level];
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
     * is said always), the settings and the bet on the chrysalis (only the first one counts: it is the idea before
     * seeing). Only names of the right shape and only to add lines.
     *
     * @param \stdClass $char
     * @param int $courseid
     * @param int $missionid
     * @param array $notes seen (names), set (setting => bool), bet (oruga, mariposa or nada).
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
        $bet = $notes['bet'] ?? '';
        if ($memory['bet'] === '' && is_string($bet) && in_array($bet, self::BETS, true)) {
            self::mark($char, $courseid, $missionid, 'bet=' . $bet, true, $now);
        }
    }
}
