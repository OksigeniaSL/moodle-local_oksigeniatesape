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
 * The climb to the tower: a mission that brings its own path (`climb` in its package) instead of the map. Where the
 * student is on it (the hero, the scenes of the place, its lantern, the gems, the creature) and what they do outside
 * the scenes: choose a hero, light the lantern, name the creature.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
final class climb {
    /** @var string Prefix of the plugin tables. */
    private const T = 'local_oksigeniatesape_';

    /** @var int Gems of a lantern lit, the same for everybody, where the mission does not say how many. */
    private const LANTERN_GEMS = 5;

    /** @var int The most gems a lantern of a mission can give: the first paint of the camp. */
    private const LANTERN_GEMS_MAX = 10;

    /** @var int The escapes of the Embrollo the notebook keeps (the last ones), for its pages of each place. */
    private const ESCAPE_LOG = 60;

    /** @var string[] The verb of each escape, as the notebook writes it (its pages take these codes). */
    private const ESCAPE_VERBS = ['sniff' => 'sniff', 'look' => 'look', 'track' => 'track', 'light' => 'light',
        'call' => 'call', 'stones' => 'look'];


    /** @var string[] What is noted of the student on the path, once each (the script's measures). */
    private const MARKS = ['first', 'heard', 'surprise', 'saved', 'next', 'mute', 'betstart', 'betend', 'secretbird',
        'secretoak', 'secretvale', 'gemsshown', 'campintro', 'surprise2', 'bibfirst', 'bibbetstart', 'bibbetend', 'bibsurprise', 'secretbug',
        'secretseahorse', 'secretmold', 'bibnext', 'bosfirst', 'bosbetstart', 'bosbetend', 'bossurprise', 'secretbutterfly',
        'secretflower', 'secretowl', 'secretsnail', 'bossleeper', 'bosnext', 'bospellet', 'jarfirst', 'jarbetstart',
        'jarbetend', 'jarsurprise', 'secretorchid', 'secretmimosa', 'secretburdock', 'secretflytrap', 'jarsleeper', 'jarnext',
        'jarcucumber', 'lagfirst', 'lagbetstart', 'lagbetend', 'lagsurprise', 'secretriver', 'secretflea', 'secretstrider',
        'secretstickleback', 'lagsleeper', 'lagnext', 'lagspider', 'lagcall', 'torfirst', 'torbetstart', 'torbetend',
        'torsleeper', 'torstones', 'torsurprise', 'torbasket', 'secretjars', 'secretcactus', 'secretbeaks', 'secreteyes',
        'torcreature', 'torname', 'tordance', 'torfinale'];

    /**
     * The mission of the game, if it brings a climb.
     *
     * @param int $courseid
     * @return \stdClass|null
     */
    public static function mission(int $courseid): ?\stdClass {
        $mission = missions::get($courseid);
        return $mission && !empty($mission->data['climb']) && is_array($mission->data['climb']) ? $mission : null;
    }

    /**
     * Where the student is on the climb.
     *
     * @param int $courseid
     * @param int $userid
     * @return array climb (what the package says), chapter (the first place), scenes (code, id, chapter, done, ending, gems,
     *     quest, session) of every place, lantern and paid (of the first place), lanterns (the places lit), sniff, hero,
     *     gems and creature (name, paint).
     */
    public static function state(int $courseid, int $userid): array {
        global $DB;
        $mission = self::mission($courseid);
        if (!$mission) {
            throw new \moodle_exception('nomission', 'local_oksigeniatesape');
        }
        $chapter = self::chapter($mission);
        $char = characters::get($userid);
        $found = [];
        if ($char) {
            $records = $DB->get_records(self::T . 'found', ['charid' => $char->id, 'missionid' => $mission->id], '', 'id, kind, code');
            foreach ($records as $f) {
                $found[$f->kind][$f->code] = true;
            }
        }
        $scenes = [];
        // Every place of the path: the first one (the Claro) and those that open after it (the Library), each its chapter.
        $places = $DB->get_records_menu(self::T . 'chapter', ['missionid' => $mission->id], 'sortorder, id', 'id, code');
        $where = ['missionid' => $mission->id, 'version' => $mission->version];
        $all = array_filter(
            $DB->get_records(self::T . 'scene', $where, 'code', 'id, code, chapterid, quest, definition'),
            fn($s) => isset($places[$s->chapterid])
        );
        $given = 'SELECT COALESCE(SUM(amount), 0) FROM {' . self::T . "ledger}
                   WHERE charid = ? AND courseid = ? AND resource = 'gems' AND reason = 'scene' AND refid = ? AND undoneby = 0";
        foreach ($all as $scene) {
            $last = [];
            $gems = 0;
            if ($char) {
                $last = $DB->get_records(self::T . 'sceneattempt', ['charid' => $char->id, 'sceneid' => $scene->id], 'id DESC', 'id, ending', 0, 1);
                $gems = (int) $DB->get_field_sql($given, [$char->id, $courseid, $scene->id]);
            }
            $definition = json_decode((string) $scene->definition, true) ?: [];
            // A quest (the way up of «Hoja a hoja») is for whoever wants more: the lantern does not wait for it. A scene
            // of the second session (`session: 2`) comes out once the lantern of the place is lit.
            $scenes[] = ['code' => $scene->code, 'id' => (int) $scene->id, 'title' => (string) ($definition['title'] ?? ''),
                'chapter' => (string) $places[$scene->chapterid],
                'done' => !empty($found['scene'][$scene->code]), 'ending' => $last ? (string) reset($last)->ending : '',
                'gems' => $gems, 'quest' => !empty($scene->quest), 'session' => max(1, (int) ($definition['session'] ?? 1))];
        }
        // In the order of the steps of the places on the path (the scenes go by their code): the first place's, then
        // those of each place that opens after it, as the climb has them (the Library, the Bosque).
        $steps = [array_keys((array) ($mission->data['climb']['valley']['steps'] ?? []))];
        foreach ((array) ($mission->data['climb'] ?? []) as $block) {
            if (is_array($block) && isset($block['chapter']) && isset($block['steps'])) {
                $steps[] = array_keys((array) $block['steps']);
            }
        }
        $order = array_flip(array_merge(...$steps));
        usort($scenes, fn($a, $b) => ($order[$a['code']] ?? PHP_INT_MAX) <=> ($order[$b['code']] ?? PHP_INT_MAX) ?:
            strcmp($a['code'], $b['code']));
        // The places whose lantern was lit on the path (its moment came and its gems were given), in the order of the
        // path. Not the lantern found when a chapter is done: the path lights it in its own moment.
        $lanterns = [];
        foreach ($places as $id => $code) {
            if ($char && self::paid($char, $courseid, (object) ['id' => (int) $id])) {
                $lanterns[] = (string) $code;
            }
        }
        $traits = $char ? (json_decode((string) ($char->creature ?? ''), true) ?: []) : [];
        $look = $char ? (json_decode((string) ($char->appearance ?? ''), true) ?: []) : [];
        // The paint it wears, and the paints it has.
        $worn = $char ? market::worn($char) : [];
        $owned = 'charid = ? AND groupid = 0 AND ' . $DB->sql_like('code', '?');
        $paints = $char ? array_values($DB->get_fieldset_select(self::T . 'purchase', 'code', $owned, [$char->id, 'paint-%'])) : [];
        // Who speaks, with their name in the skin of the mission.
        $speakers = [];
        foreach ((array) ($mission->data['speakers'] ?? []) as $who => $names) {
            $speakers[$who] = (string) (((array) $names)[(string) $mission->skin] ?? reset($names) ?: $who);
        }
        return [
            'climb' => $mission->data['climb'],
            'speakers' => $speakers,
            'chapter' => ['id' => (int) $chapter->id, 'code' => $chapter->code],
            'scenes' => $scenes,
            'lantern' => !empty($found['lantern'][$chapter->code]),
            'lanterns' => $lanterns,
            'paid' => $char ? self::paid($char, $courseid, $chapter) : false,
            'sniff' => !empty($found['verb']['sniff']),
            'hero' => $char ? ['role' => $char->role, 'nameform' => $char->nameform, 'skin' => (string) ($look['skin'] ?? '')] : null,
            'gems' => $char ? (int) $char->gems : 0,
            // The name: given, waiting for a teacher, the names offered (a creature that was born) and whether the
            // course lets the student give their own. Its look, as the scenes draw it: its branch (coat) and its colour
            // (the turn of its hue, unless a paint is worn).
            'creature' => ['name' => (string) ($traits['name'] ?? ''), 'pending' => (string) ($traits['pending'] ?? ''),
                'names' => $char && (int) $char->creaturestage > 0 ? names::creature_options($char) : [],
                'own' => (int) (regions::get($courseid)->nicknames ?? 0) === 2, 'paint' => (string) ($worn['paint'] ?? ''),
                'hue' => (int) ($traits['hue'] ?? 0), 'coat' => (string) ($traits['coat'] ?? '')],
            'paints' => $paints,
            // What was noted already (the client does not send it again).
            'marks' => array_values(array_map(fn($code) => strstr($code, '=', true), array_keys($found['mark'] ?? []))),
            // The fact each place's postcard chose (the postcard of the valley gathers them).
            'chosen' => self::chosen(array_keys($found['mark'] ?? [])),
            // The bets kept, by their mark (betstart, bibbetend…): a page opened again after a reload shows them.
            'bets' => self::bets(array_keys($found['mark'] ?? [])),
            // The flags of the mission it carries (the oak of the stream as big as the highest level won, the knots of
            // the duel lost): what the path shows of what was done.
            'flags' => array_values(array_map('strval', array_keys($found['flag'] ?? []))),
        ] + ($char && self::finished($found) ? array_filter(['escape' => self::escape_state($char, $mission, $found)]) : []);
    }

    /**
     * Whether the student has seen the end of the path (the Embrollo in the druid's basket): from then on, he escapes.
     *
     * @param array $found What was found, by kind and code.
     * @return bool
     */
    private static function finished(array $found): bool {
        foreach (array_keys($found['mark'] ?? []) as $code) {
            if (strpos((string) $code, 'torfinale=') === 0) {
                return true;
            }
        }
        return false;
    }

    /**
     * The places of the path where the Embrollo can escape: those whose block of the climb says what he does there
     * (`escape`), in the order of the path. Of each, its code and verb.
     *
     * @param \stdClass $mission
     * @return array code => verb
     */
    private static function escape_places(\stdClass $mission): array {
        global $DB;
        $out = [];
        $chapters = $DB->get_records_menu(self::T . 'chapter', ['missionid' => $mission->id], 'sortorder, id', 'id, code');
        foreach ($chapters as $code) {
            $escape = self::block($mission, (object) ['code' => $code])['escape'] ?? null;
            if (is_array($escape) && isset(self::ESCAPE_VERBS[$escape['verb'] ?? ''])) {
                $out[(string) $code] = self::ESCAPE_VERBS[$escape['verb']];
            }
        }
        return $out;
    }

    /**
     * Today, as the site counts it: the date of the server in the timezone of the site (never the device's), AAAAMMDD.
     *
     * @param int|null $now
     * @return string
     */
    public static function today(?int $now = null): string {
        $date = new \DateTime('@' . ($now ?? time()));
        $date->setTimezone(\core_date::get_server_timezone_object());
        return $date->format('Ymd');
    }

    /**
     * Where the Embrollo escapes a day, sealed by the server: a turn of the places of the path for each six days (one
     * order per student and stretch of days, from the student, the stretch and a key of the site), so that he goes to
     * each place once in each stretch and never to the same place two days running. The browser cannot choose it.
     *
     * @param \stdClass $char
     * @param string $day AAAAMMDD
     * @param string[] $places The codes of the places, in the order of the path.
     * @return string The code of the place, or empty with no places.
     */
    public static function escape_place(\stdClass $char, string $day, array $places): string {
        $places = array_values($places);
        $n = count($places);
        if (!$n) {
            return '';
        }
        // Only for a test of the browser in a site of tests: the place of a character, forced (set from the command line).
        $forced = (string) get_config('local_oksigeniatesape', 'escapetest');
        if (
            $forced !== '' && preg_match('/^(\d+)=([a-z0-9-]+)$/', $forced, $m) && (int) $m[1] === (int) $char->id &&
                in_array($m[2], $places, true)
        ) {
            return $m[2];
        }
        $date = \DateTime::createFromFormat('!Ymd', $day, new \DateTimeZone('UTC'));
        $number = $date ? intdiv($date->getTimestamp(), DAYSECS) : 0;
        $stretch = intdiv($number, $n);
        $order = self::escape_order((int) $char->id, $stretch, $n);
        if ($n > 2 && $stretch > 0) {
            // The first day of a stretch is never where the last one of the stretch before was.
            $before = self::escape_order((int) $char->id, $stretch - 1, $n);
            if ($order[0] === $before[$n - 1]) {
                [$order[0], $order[1]] = [$order[1], $order[0]];
            }
        } else if ($n === 2) {
            $order = [$number % 2, 1 - $number % 2];
        }
        return $places[$order[$number % $n]];
    }

    /**
     * The order of the places in a stretch of days for a student: a shuffle sealed with the key of the site.
     *
     * @param int $charid
     * @param int $stretch
     * @param int $n
     * @return int[]
     */
    private static function escape_order(int $charid, int $stretch, int $n): array {
        $secret = (string) get_config('local_oksigeniatesape', 'escapesecret');
        if (strlen($secret) < 32) {
            $secret = random_string(48);
            set_config('escapesecret', $secret, 'local_oksigeniatesape');
        }
        $bytes = hash_hmac('sha256', $charid . '|' . $stretch, $secret, true);
        $order = range(0, $n - 1);
        for ($i = $n - 1; $i > 0; $i--) {
            $j = ord($bytes[$i % strlen($bytes)]) % ($i + 1);
            [$order[$i], $order[$j]] = [$order[$j], $order[$i]];
        }
        return $order;
    }

    /**
     * The escape of today for a student who has seen the end: where, whether he is back in the basket, and the escapes
     * caught (the last ones, oldest first, for the notebook). No total.
     *
     * @param \stdClass $char
     * @param \stdClass $mission
     * @param array $found
     * @param int|null $now
     * @return array|null day, place, caught, log ([day, place, verb]); null where the path has no places for it.
     */
    private static function escape_state(\stdClass $char, \stdClass $mission, array $found, ?int $now = null): ?array {
        global $DB;
        $places = self::escape_places($mission);
        if (!$places) {
            return null;
        }
        $day = self::today($now);
        $place = self::escape_place($char, $day, array_keys($places));
        $caught = false;
        foreach (array_keys($found['escape'] ?? []) as $code) {
            $caught = $caught || strpos((string) $code, $day . '=') === 0;
        }
        $rows = $DB->get_records(
            self::T . 'found',
            ['charid' => $char->id, 'missionid' => $mission->id, 'kind' => 'escape'],
            'code DESC',
            'id, code',
            0,
            self::ESCAPE_LOG
        );
        $log = [];
        foreach (array_reverse($rows) as $row) {
            $parts = explode('=', (string) $row->code, 2);
            if (count($parts) === 2 && preg_match('/^\d{8}$/', $parts[0])) {
                $log[] = ['day' => substr($parts[0], 0, 4) . '-' . substr($parts[0], 4, 2) . '-' . substr($parts[0], 6, 2),
                    'place' => $parts[1], 'verb' => $places[$parts[1]] ?? ''];
            }
        }
        return ['day' => $day, 'place' => $place, 'caught' => $caught, 'log' => $log];
    }

    /**
     * The student finds the Embrollo where he escaped today and puts him back in the basket: noted once a day, only in
     * the place sealed for today and only after the end of the path. Anything else does nothing.
     *
     * @param int $courseid
     * @param int $userid
     * @param string $place The code of the chapter.
     * @param int|null $now
     * @return array The state.
     */
    public static function escape(int $courseid, int $userid, string $place, ?int $now = null): array {
        global $DB;
        $now = $now ?? time();
        $mission = self::mission($courseid);
        $char = characters::get($userid);
        if (!$mission || !$char) {
            throw new \moodle_exception('nocharacter', 'local_oksigeniatesape');
        }
        engine::one_at_a_time((int) $char->id, function () use ($DB, $char, $courseid, $mission, $place, $now) {
            $found = [];
            $records = $DB->get_records(
                self::T . 'found',
                ['charid' => $char->id, 'missionid' => $mission->id],
                '',
                'id, kind, code'
            );
            foreach ($records as $f) {
                $found[$f->kind][$f->code] = true;
            }
            if (!self::finished($found)) {
                return;
            }
            $today = self::escape_state($char, $mission, $found, $now);
            if (!$today || $today['caught'] || $today['place'] !== $place) {
                return;
            }
            $DB->insert_record(self::T . 'found', (object) ['charid' => $char->id, 'courseid' => $courseid,
                'missionid' => $mission->id, 'kind' => 'escape', 'code' => $today['day'] . '=' . $place, 'timecreated' => $now]);
        });
        return self::state($courseid, $userid);
    }

    /**
     * The student chooses their hero on the first minute: made if they have none, else their role and form change.
     *
     * @param int $courseid
     * @param int $userid
     * @param string $role
     * @param string $nameform
     * @return array The state.
     */
    public static function hero(int $courseid, int $userid, string $role, string $nameform): array {
        global $DB;
        $char = characters::get($userid);
        if (!$char) {
            $char = characters::create($userid, $role, $nameform);
        } else {
            // Chosen again on the first minute: the role, before anything was played anywhere (afterwards, only the
            // teacher or a promotion change it), and the figure.
            $played = $DB->record_exists(self::T . 'found', ['charid' => $char->id, 'kind' => 'scene']);
            if ($char->role !== $role && !$played && characters::can_change_role($char)) {
                $char = characters::change_role($char, $role);
            }
            if ($char->nameform !== $nameform) {
                $look = json_decode((string) ($char->appearance ?? ''), true) ?: [];
                $char = characters::update_look($char, $look, $char->lineage ?? null, $nameform);
            }
        }
        engine::member($char, $courseid);
        return self::state($courseid, $userid);
    }

    /**
     * The lantern of the place lights once its scenes are done: its gems, once, and the creature learns its sense. The
     * first place, or another by the code of its chapter (the Library), with the verb of its block of the climb.
     *
     * @param int $courseid
     * @param int $userid
     * @param int|null $now
     * @param string $place The code of the chapter; empty, the first one.
     * @return array The state.
     */
    public static function light(int $courseid, int $userid, ?int $now = null, string $place = ''): array {
        global $DB;
        $now = $now ?? time();
        $mission = self::mission($courseid);
        $char = characters::get($userid);
        if (!$mission || !$char) {
            throw new \moodle_exception('nocharacter', 'local_oksigeniatesape');
        }
        $chapter = $place !== '' ? $DB->get_record(self::T . 'chapter', ['missionid' => $mission->id, 'code' => $place]) :
            self::chapter($mission);
        if (!$chapter) {
            throw new \moodle_exception('nomission', 'local_oksigeniatesape');
        }
        $member = engine::member($char, $courseid);
        if (!scenes::chapter_done($char, (int) $member->step, $chapter)) {
            return self::state($courseid, $userid);
        }
        // Under the lock of the character, as the purchases: the gems of the lantern and a paint at once add up right.
        engine::one_at_a_time((int) $char->id, function () use ($DB, $char, $courseid, $chapter, $member, $mission, $now) {
            $transaction = $DB->start_delegated_transaction();
            if (!self::paid($char, $courseid, $chapter)) {
                engine::gems($member, self::lantern_gems($mission), 'lantern', 0, 0, (int) $chapter->id, $now);
            }
            $verb = (string) (self::block($mission, $chapter)['lantern']['verb'] ?? '');
            foreach (array_filter(['lantern' => $chapter->code, 'verb' => $verb]) as $kind => $code) {
                $key = ['charid' => $char->id, 'missionid' => $mission->id, 'kind' => $kind, 'code' => $code];
                if (!$DB->record_exists(self::T . 'found', $key)) {
                    $DB->insert_record(self::T . 'found', (object) ($key + ['courseid' => $courseid, 'timecreated' => $now]));
                }
            }
            $transaction->allow_commit();
        });
        return self::state($courseid, $userid);
    }

    /**
     * The student names their creature, as anywhere in the game (names::choose): one of the names offered, which counts
     * at once, or their own where the course allows it, which waits for a teacher. Only a creature that was born.
     *
     * @param int $courseid
     * @param int $userid
     * @param int $option Index in the names offered; -1 for their own name.
     * @param string $own Their own name.
     * @return array The state.
     */
    public static function name(int $courseid, int $userid, int $option, string $own = ''): array {
        if ($option >= 0 || trim($own) !== '') {
            names::choose($courseid, $userid, 'creature', $option, $own);
        }
        return self::state($courseid, $userid);
    }

    /**
     * Notes something of the student on the path, the first time only: the second of their first touch, the heroes heard,
     * the surprise of the postcard and whether it was saved, whether the next place was touched (and after how many
     * seconds), whether it was played with no sound.
     *
     * @param int $courseid
     * @param int $userid
     * @param string $what One of MARKS.
     * @param string $value
     * @return array The state.
     */
    public static function mark(int $courseid, int $userid, string $what, string $value): array {
        global $DB;
        $mission = self::mission($courseid);
        $char = characters::get($userid);
        $value = substr(preg_replace('/[^a-z0-9-]/', '', strtolower($value)), 0, 20);
        if ($mission && $char && in_array($what, self::MARKS, true) && $value !== '') {
            $where = "charid = ? AND missionid = ? AND kind = 'mark' AND " . $DB->sql_like('code', '?');
            $known = $DB->record_exists_select(self::T . 'found', $where, [$char->id, $mission->id, $what . '=%']);
            if (!$known) {
                $DB->insert_record(self::T . 'found', (object) ['charid' => $char->id, 'courseid' => $courseid,
                    'missionid' => $mission->id, 'kind' => 'mark', 'code' => $what . '=' . $value, 'timecreated' => time()]);
            }
        }
        return self::state($courseid, $userid);
    }

    /**
     * The student paints their creature at the camp: a paint they have, or one bought now.
     *
     * @param int $courseid
     * @param int $userid
     * @param string $code A paint of the market (paint-gold…), or empty to take it off.
     * @return array The state.
     */
    public static function paint(int $courseid, int $userid, string $code): array {
        global $DB;
        $char = characters::get($userid);
        if (!$char) {
            throw new \moodle_exception('nocharacter', 'local_oksigeniatesape');
        }
        if ($code === '') {
            market::wear($userid, 'paint');
        } else {
            if (strpos($code, 'paint-') !== 0) {
                throw new \moodle_exception('nomarket', 'local_oksigeniatesape');
            }
            if (!$DB->record_exists(self::T . 'purchase', ['charid' => $char->id, 'code' => $code, 'groupid' => 0])) {
                market::buy($courseid, $userid, $code);
            }
            market::wear($userid, $code);
        }
        return self::state($courseid, $userid);
    }

    /**
     * The student changes the skin of their hero at the camp, for free.
     *
     * @param int $courseid
     * @param int $userid
     * @param string $skin One of the skins of the game (a colour).
     * @return array The state.
     */
    public static function skin(int $courseid, int $userid, string $skin): array {
        $char = characters::get($userid);
        if (!$char) {
            throw new \moodle_exception('nocharacter', 'local_oksigeniatesape');
        }
        $look = json_decode((string) ($char->appearance ?? ''), true) ?: [];
        $look['skin'] = $skin;
        characters::update_look($char, $look, $char->lineage ?? null);
        return self::state($courseid, $userid);
    }

    /**
     * The gems a lantern lit gives: what the mission says (`climb.gems.from.lantern`), up to the first paint of the camp
     * (a place with fewer plays gives them here, so that everybody can paint on the first day), or else the usual ones.
     *
     * @param \stdClass $mission
     * @return int
     */
    public static function lantern_gems(\stdClass $mission): int {
        $said = $mission->data['climb']['gems']['from']['lantern'] ?? null;
        return is_numeric($said) ? max(0, min(self::LANTERN_GEMS_MAX, (int) $said)) : self::LANTERN_GEMS;
    }

    /**
     * What the climb says of a place: the block of the Library (`library`, with its chapter), or the climb itself for the
     * first place.
     *
     * @param \stdClass $mission
     * @param \stdClass $chapter
     * @return array
     */
    private static function block(\stdClass $mission, \stdClass $chapter): array {
        $climb = (array) ($mission->data['climb'] ?? []);
        foreach ($climb as $block) {
            if (is_array($block) && ($block['chapter'] ?? null) === $chapter->code) {
                return $block;
            }
        }
        return $climb;
    }

    /**
     * The place of the climb: the first chapter of the mission.
     *
     * @param \stdClass $mission
     * @return \stdClass
     */
    private static function chapter(\stdClass $mission): \stdClass {
        global $DB;
        $chapters = $DB->get_records(self::T . 'chapter', ['missionid' => $mission->id], 'sortorder, id', '*', 0, 1);
        if (!$chapters) {
            throw new \moodle_exception('nomission', 'local_oksigeniatesape');
        }
        return reset($chapters);
    }

    /**
     * Whether the gems of the lantern of a place were given.
     *
     * @param \stdClass $char
     * @param int $courseid
     * @param \stdClass $chapter
     * @return bool
     */
    private static function paid(\stdClass $char, int $courseid, \stdClass $chapter): bool {
        global $DB;
        return $DB->record_exists_select(self::T . 'ledger', "charid = ? AND courseid = ? AND resource = 'gems'
            AND reason = 'lantern' AND refid = ? AND undoneby = 0", [$char->id, $courseid, $chapter->id]);
    }

    /**
     * The bets kept, from the marks noted (code=value): the first and the second of each place.
     *
     * @param string[] $marks
     * @return array mark => value
     */
    private static function bets(array $marks): array {
        $out = [];
        foreach ($marks as $code) {
            $parts = explode('=', (string) $code, 2);
            if (count($parts) === 2 && preg_match('/bet(start|end)$/', $parts[0])) {
                $out[$parts[0]] = $parts[1];
            }
        }
        return $out;
    }

    /**
     * The fact chosen in the postcard of each place, from the marks noted (code=value): the last one noted of each.
     *
     * @param string[] $marks
     * @return array mark => value
     */
    private static function chosen(array $marks): array {
        $out = [];
        foreach ($marks as $code) {
            $parts = explode('=', (string) $code, 2);
            $places = ['surprise', 'bibsurprise', 'bossurprise', 'jarsurprise', 'lagsurprise', 'torsurprise'];
            if (count($parts) === 2 && in_array($parts[0], $places, true)) {
                $out[$parts[0]] = $parts[1];
            }
        }
        return $out;
    }
}
