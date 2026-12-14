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
 * A case: a mission the class solves in teams over several sessions, with the teacher leading it. Somebody of the world
 * asks the class for help; each team investigates with four instruments and few outings a day, keeps its proofs in a
 * notebook and, in the end, writes its report. What each look, question or test brings comes from the tables of the
 * mission, here on the server: nothing is won sending a made-up result.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
final class cases {
    /** @var string Prefix of the tables. */
    private const T = 'local_oksigeniatesape_';
    /** @var string[] The instruments every team carries, and the voice of a team of five. */
    public const ROLES = ['water', 'chain', 'talk', 'map', 'voice'];
    /** @var string[] The four instruments that are always in a team. */
    public const CORE = ['water', 'chain', 'talk', 'map'];
    /** @var int Questions to a witness in one visit. */
    public const ASKS = 3;

    /**
     * The mission of a game, if it is a case.
     *
     * @param int $courseid The game.
     * @return \stdClass|null
     */
    public static function mission(int $courseid): ?\stdClass {
        $mission = missions::get($courseid);
        return $mission && ($mission->data['kind'] ?? '') === 'case' && is_array($mission->data['case'] ?? null) ? $mission : null;
    }

    /**
     * The case of a game.
     *
     * @param int $courseid
     * @return array
     */
    public static function data(int $courseid): array {
        $mission = self::mission($courseid);
        if (!$mission) {
            throw new \moodle_exception('nocase', 'local_oksigeniatesape');
        }
        return $mission->data['case'];
    }

    /**
     * Where the class is: its session and the phase of it. Made at the first look, at the start of the first session.
     *
     * @param int $courseid
     * @param array $case
     * @param int|null $now
     * @return \stdClass
     */
    public static function klass(int $courseid, array $case, ?int $now = null): \stdClass {
        global $DB;
        $class = $DB->get_record(self::T . 'cclass', ['courseid' => $courseid]);
        if ($class) {
            return $class;
        }
        $now = $now ?? time();
        $class = (object) [
            'courseid' => $courseid,
            'session' => (int) ($case['sessions'][0]['n'] ?? 1),
            'phase' => (string) ($case['sessions'][0]['phases'][0]['id'] ?? ''),
            'phasestart' => $now,
            'jarsat' => 0,
            'data' => null,
            'timemodified' => $now,
        ];
        try {
            $class->id = $DB->insert_record(self::T . 'cclass', $class);
        } catch (\dml_write_exception $e) {
            // Two first looks at once: the other one made it.
            return $DB->get_record(self::T . 'cclass', ['courseid' => $courseid], '*', MUST_EXIST);
        }
        return $class;
    }

    /**
     * A session of the case by its number.
     *
     * @param array $case
     * @param int $n
     * @return array
     */
    public static function session(array $case, int $n): array {
        foreach ($case['sessions'] ?? [] as $session) {
            if ((int) $session['n'] === $n) {
                return $session;
            }
        }
        return ['n' => $n, 'name' => '', 'phases' => []];
    }

    /**
     * The phase the class is in.
     *
     * @param array $case
     * @param \stdClass $class
     * @return array With id, students (what the tablets show) and outings, if the phase has them.
     */
    public static function phase(array $case, \stdClass $class): array {
        foreach (self::session($case, (int) $class->session)['phases'] as $phase) {
            if ($phase['id'] === $class->phase) {
                return $phase;
            }
        }
        return ['id' => (string) $class->phase, 'students' => 'board'];
    }

    /**
     * The student in their team of the case.
     *
     * @param int $courseid
     * @param int $userid
     * @return \stdClass|null The member, with roles as an array.
     */
    public static function member(int $courseid, int $userid): ?\stdClass {
        global $DB;
        $member = $DB->get_record(self::T . 'cmember', ['courseid' => $courseid, 'userid' => $userid]);
        if (!$member) {
            return null;
        }
        $member->roles = self::roles($member->roles);
        return $member;
    }

    /**
     * The roles of a member, from how they are kept.
     *
     * @param string|null $kept
     * @return string[]
     */
    private static function roles(?string $kept): array {
        return array_values(array_intersect(self::ROLES, explode(',', (string) $kept)));
    }

    /**
     * What a student needs of the case, their team and where the class is.
     *
     * @param int $courseid
     * @param int $userid
     * @param int|null $now
     * @return array
     */
    public static function state(int $courseid, int $userid, ?int $now = null): array {
        $mission = self::mission($courseid);
        if (!$mission) {
            throw new \moodle_exception('nocase', 'local_oksigeniatesape');
        }
        $case = $mission->data['case'];
        $class = self::klass($courseid, $case, $now);
        $phase = self::phase($case, $class);
        $member = self::member($courseid, $userid);
        $state = [
            'title' => (string) ($mission->data['title'] ?? ''),
            'case' => self::public_case($case),
            'class' => [
                'session' => (int) $class->session,
                'phase' => (string) $class->phase,
                'students' => (string) ($phase['students'] ?? 'board'),
                'outings' => (int) ($phase['outings'] ?? 0),
            ],
            'me' => ['userid' => $userid, 'roles' => [], 'form' => '', 'covers' => []],
            'team' => null,
        ];
        if ($member) {
            $state['me']['roles'] = $member->roles;
            $state['me']['form'] = (string) $member->form;
            $state['team'] = self::team_state($case, (int) $member->teamid, (int) $class->session, $phase);
            $state['me']['covers'] = $state['team']['covers'][$userid] ?? [];
            unset($state['team']['covers']);
        }
        return $state;
    }

    /**
     * The case as the tablets may know it: no answer before it is asked, no proof before it is found.
     *
     * @param array $case
     * @return array
     */
    private static function public_case(array $case): array {
        $talk = [];
        foreach ($case['talk'] ?? [] as $who => $witness) {
            $talk[$who] = ['place' => $witness['place'], 'asks' => array_map(fn($a) => ['q' => $a['q']], $witness['asks'])];
        }
        $sessions = [];
        foreach ($case['sessions'] ?? [] as $session) {
            $sessions[] = ['n' => (int) $session['n'], 'name' => (string) $session['name'], 'phases' => array_map(
                fn($p) => ['id' => $p['id'], 'name' => $p['name'], 'students' => $p['students'] ?? 'board'],
                $session['phases']
            )];
        }
        $lab = $case['lab'] ?? [];
        return [
            'speakers' => $case['speakers'] ?? [],
            'letter' => $case['letter'] ?? [],
            'roles' => $case['roles'] ?? [],
            'suspicions' => $case['suspicions'] ?? [],
            'kinds' => $case['kinds'] ?? [],
            'canvas' => $case['canvas'] ?? [1440, 810],
            'places' => $case['places'] ?? [],
            'water' => ['points' => $case['water']['points'] ?? [], 'hours' => $case['water']['hours'] ?? []],
            'lab' => ['drops' => $lab['drops'] ?? [], 'album' => $lab['album'] ?? [], 'residents' => $lab['residents'] ?? [],
                'challenges' => $lab['challenges'] ?? [], 'experiments' => array_keys($lab['experiments'] ?? [])],
            'chain' => ['beings' => array_map(function ($b) {
                unset($b['card']);
                return $b;
            }, $case['chain']['beings'] ?? [])],
            'talk' => $talk,
            'map' => ['tasks' => array_keys($case['map'] ?? [])],
            'try' => $case['try'] ?? [],
            'sessions' => $sessions,
        ];
    }

    /**
     * A team, as its members see it: who carries what, the outings left today, its notebook and what it already did.
     *
     * @param array $case
     * @param int $teamid
     * @param int $session
     * @param array $phase
     * @return array
     */
    private static function team_state(array $case, int $teamid, int $session, array $phase): array {
        global $DB;
        $team = $DB->get_record(self::T . 'cteam', ['id' => $teamid], '*', MUST_EXIST);
        $members = [];
        foreach ($DB->get_records(self::T . 'cmember', ['teamid' => $teamid], 'id') as $m) {
            $user = \core_user::get_user((int) $m->userid);
            $members[] = ['userid' => (int) $m->userid, 'name' => $user ? $user->firstname : '', 'roles' => self::roles($m->roles),
                'form' => (string) $m->form];
        }
        $events = $DB->get_records(self::T . 'cevent', ['teamid' => $teamid], 'id');
        $done = ['water' => [], 'lab' => [], 'chain' => [], 'talk' => [], 'map' => [], 'powers' => [], 'tries' => [],
            'drops' => [], 'challenges' => []];
        $covers = [];
        $used = 0;
        foreach ($events as $e) {
            $data = json_decode((string) $e->data, true) ?: [];
            if ((int) $e->session === $session && (int) $e->outing) {
                $used++;
            }
            switch ($e->kind) {
                case 'water':
                    $done['water'][$e->ref] = $data['values'] ?? [];
                    $drop = $case['water']['samples'][$e->ref]['drop'] ?? '';
                    if ($drop && !in_array($drop, $done['drops'], true)) {
                        $done['drops'][] = $drop;
                    }
                    break;
                case 'lab':
                case 'chain':
                    $done[$e->kind][] = $e->ref;
                    break;
                case 'visit':
                    $done['talk'][$e->ref] = $done['talk'][$e->ref] ?? ['visits' => [], 'asked' => []];
                    $done['talk'][$e->ref]['visits'][] = (int) $e->session;
                    $done['talk'][$e->ref]['open'] = (int) $e->session === $session ? 0 : -1;
                    break;
                case 'ask':
                    [$who, $index] = explode('.', $e->ref) + ['', ''];
                    if (isset($done['talk'][$who])) {
                        $done['talk'][$who]['asked'][(int) $index] = (string) ($case['talk'][$who]['asks'][(int) $index]['a'] ?? '');
                        if (($done['talk'][$who]['open'] ?? -1) >= 0) {
                            $done['talk'][$who]['open']++;
                        }
                    }
                    break;
                case 'map':
                    $done['map'][] = $e->ref . ':' . ($e->card ? 1 : 0);
                    break;
                case 'power':
                    $done['powers'][] = $e->ref;
                    break;
                case 'try':
                    $done['tries'][] = $e->userid . ':' . $e->ref;
                    break;
                case 'challenge':
                    if (!empty($data['won'])) {
                        $done['challenges'][] = $e->ref;
                    }
                    break;
                case 'cover':
                    if ((int) $e->session === $session) {
                        $covers[(int) $e->userid][] = $e->ref;
                    }
                    break;
            }
        }
        foreach ($done['talk'] as $who => $t) {
            // Questions left in the visit open today: none if there is no visit today.
            $done['talk'][$who]['left'] = ($t['open'] ?? -1) >= 0 ? max(0, self::ASKS - $t['open']) : 0;
            $done['talk'][$who]['asked'] = (object) $t['asked'];
            unset($done['talk'][$who]['open']);
        }
        $cards = [];
        foreach ($DB->get_records(self::T . 'ccard', ['teamid' => $teamid], 'timecreated, id') as $c) {
            $def = $case['cards'][$c->card] ?? null;
            if ($def) {
                $cards[] = ['card' => $c->card, 'text' => $def['text'], 'kind' => $def['kind'], 'role' => $def['role'],
                    'places' => array_values(array_filter(explode(',', (string) $c->places))), 'by' => (int) $c->userid];
            }
        }
        $outings = (int) ($phase['outings'] ?? 0);
        return [
            'id' => $teamid,
            'name' => (string) $team->name,
            'note' => (string) $team->note,
            'members' => $members,
            'used' => $used,
            'left' => max(0, $outings - $used),
            'cards' => $cards,
            'done' => $done,
            'covers' => $covers,
        ];
    }

    /**
     * A student does something in the case: chooses, looks, asks, tests or moves a proof in the notebook.
     *
     * @param int $courseid
     * @param int $userid
     * @param string $kind name, role, form, cover, try, water, lab, challenge, chain, being, visit, ask, map, note, notetext.
     * @param string $ref What exactly.
     * @param array $data What else it needs.
     * @param int|null $now
     * @return array result (what it brought) and state (as state() gives it).
     */
    public static function act(int $courseid, int $userid, string $kind, string $ref, array $data = [], ?int $now = null): array {
        global $DB;
        $now = $now ?? time();
        $case = self::data($courseid);
        $class = self::klass($courseid, $case, $now);
        $phase = self::phase($case, $class);
        $member = self::member($courseid, $userid);
        if (!$member) {
            throw new \moodle_exception('casenoteam', 'local_oksigeniatesape');
        }
        $lock = \core\lock\lock_config::get_lock_factory('local_oksigeniatesape')->get_lock('cteam-' . $member->teamid, 10);
        if (!$lock) {
            throw new \moodle_exception('charbusy', 'local_oksigeniatesape');
        }
        try {
            $result = self::do_act($case, $class, $phase, $member, $kind, $ref, $data, $now);
        } finally {
            $lock->release();
        }
        return ['result' => $result, 'state' => self::state($courseid, $userid, $now)];
    }

    /**
     * Does it, with the team held.
     *
     * @param array $case
     * @param \stdClass $class
     * @param array $phase
     * @param \stdClass $member
     * @param string $kind
     * @param string $ref
     * @param array $data
     * @param int $now
     * @return array What it brought: ok, and card, values, answer, series or trace, or why not.
     */
    private static function do_act(
        array $case,
        \stdClass $class,
        array $phase,
        \stdClass $member,
        string $kind,
        string $ref,
        array $data,
        int $now
    ): array {
        global $DB;
        $teamid = (int) $member->teamid;
        $userid = (int) $member->userid;
        $session = (int) $class->session;
        $mode = (string) ($phase['students'] ?? 'board');
        $investigating = !empty($phase['outings']);
        switch ($kind) {
            case 'name':
                $name = trim(clean_param(\core_text::substr((string) ($data['name'] ?? ''), 0, 40), PARAM_TEXT));
                if ($name === '') {
                    return ['ok' => false, 'why' => 'empty'];
                }
                $DB->update_record(self::T . 'cteam', (object) ['id' => $teamid, 'name' => $name, 'timemodified' => $now]);
                return ['ok' => true];
            case 'role':
                return self::take_role($member, $ref, $now);
            case 'form':
                if (!in_array($ref, ['m', 'f'], true)) {
                    return ['ok' => false, 'why' => 'form'];
                }
                $DB->set_field(self::T . 'cmember', 'form', $ref, ['id' => $member->id]);
                return ['ok' => true];
            case 'cover':
                if (!in_array($ref, self::CORE, true) || in_array($ref, $member->roles, true)) {
                    return ['ok' => false, 'why' => 'role'];
                }
                self::log($teamid, $userid, $session, 'cover', $ref, false, null, [], $now);
                return ['ok' => true];
            case 'note':
                return self::note($case, $teamid, $userid, $ref, (array) ($data['places'] ?? []), $now);
            case 'notetext':
                $text = clean_param(\core_text::substr((string) ($data['text'] ?? ''), 0, 400), PARAM_TEXT);
                $DB->update_record(self::T . 'cteam', (object) ['id' => $teamid, 'note' => $text, 'timemodified' => $now]);
                return ['ok' => true];
            case 'try':
                if ($mode !== 'try' || !in_array($ref, self::CORE, true)) {
                    return ['ok' => false, 'why' => 'phase'];
                }
                if (!$DB->record_exists(self::T . 'cevent', ['teamid' => $teamid, 'userid' => $userid, 'kind' => 'try', 'ref' => $ref])) {
                    self::log($teamid, $userid, $session, 'try', $ref, false, null, [], $now);
                }
                return ['ok' => true, 'try' => $case['try'][$ref] ?? []];
        }
        // Everything else is investigating: in a phase with outings, with the instrument of the student.
        if (!$investigating) {
            return ['ok' => false, 'why' => 'phase'];
        }
        $roles = array_merge($member->roles, self::covering($teamid, $userid, $session));
        $role = ['water' => 'water', 'lab' => 'water', 'challenge' => 'water', 'chain' => 'chain', 'being' => 'chain',
            'visit' => 'talk', 'ask' => 'talk', 'map' => 'map'][$kind] ?? '';
        if ($role === '') {
            throw new \invalid_parameter_exception('Unknown action: ' . $kind);
        }
        if (!in_array($role, $roles, true)) {
            return ['ok' => false, 'why' => 'role'];
        }
        $left = (int) $phase['outings'] - self::used($teamid, $session);
        switch ($kind) {
            case 'water':
                $sample = $case['water']['samples'][$ref] ?? null;
                if (!$sample) {
                    throw new \invalid_parameter_exception('Unknown sample');
                }
                if ($DB->record_exists(self::T . 'cevent', ['teamid' => $teamid, 'kind' => 'water', 'ref' => $ref])) {
                    return ['ok' => false, 'why' => 'again'];
                }
                $power = !empty($data['power']) && !self::power_used($teamid, 'sample');
                if (!$power && $left <= 0) {
                    return ['ok' => false, 'why' => 'outings'];
                }
                if ($power) {
                    self::log($teamid, $userid, $session, 'power', 'sample', false, null, [], $now);
                }
                $values = array_intersect_key($sample, array_flip(['secchi', 'temp', 'oxygen', 'fertilizer']));
                $card = self::find($teamid, $userid, (string) $sample['card'], $now);
                self::log($teamid, $userid, $session, 'water', $ref, !$power, $sample['card'], ['values' => $values], $now);
                return ['ok' => true, 'values' => $values, 'says' => $sample['says'] ?? '', 'card' => $card,
                    'drop' => $sample['drop'] ?? ''];
            case 'lab':
                $cardkey = $case['lab']['experiments'][$ref] ?? null;
                if (!$cardkey) {
                    return ['ok' => false, 'why' => 'unknown'];
                }
                [$drop] = explode('.', $ref);
                $drops = self::drops($case, $teamid);
                if ($drop === 'both' ? count(array_intersect(['pond', 'pool'], $drops)) < 2 : !in_array($drop, $drops, true)) {
                    return ['ok' => false, 'why' => 'nodrop'];
                }
                if ($DB->record_exists(self::T . 'cevent', ['teamid' => $teamid, 'kind' => 'lab', 'ref' => $ref])) {
                    return ['ok' => false, 'why' => 'again'];
                }
                if ($left <= 0) {
                    return ['ok' => false, 'why' => 'outings'];
                }
                $card = self::find($teamid, $userid, $cardkey, $now);
                self::log($teamid, $userid, $session, 'lab', $ref, true, $cardkey, [], $now);
                return ['ok' => true, 'card' => $card];
            case 'challenge':
                $challenge = $case['lab']['challenges'][$ref] ?? null;
                if (!$challenge) {
                    return ['ok' => false, 'why' => 'unknown'];
                }
                $pinches = max(0, min(3, (int) ($data['pinches'] ?? 0)));
                $fleas = max(0, min(3, (int) ($data['fleas'] ?? 0)));
                $filter = !empty($data['filter']);
                $trace = labsim::run($case['lab']['drops'][$challenge['drop']], $pinches, $fleas, $filter);
                $won = labsim::night($trace) >= (int) ($challenge['need'] ?? labsim::NEED);
                self::log(
                    $teamid,
                    $userid,
                    $session,
                    'challenge',
                    $ref,
                    false,
                    null,
                    ['pinches' => $pinches, 'fleas' => $fleas, 'filter' => $filter, 'won' => $won],
                    $now
                );
                return ['ok' => true, 'won' => $won, 'least' => labsim::night($trace)];
            case 'chain':
                $test = $case['chain']['tests'][$ref] ?? null;
                if (!$test) {
                    throw new \invalid_parameter_exception('Unknown test');
                }
                if ($DB->record_exists(self::T . 'cevent', ['teamid' => $teamid, 'kind' => 'chain', 'ref' => $ref])) {
                    return ['ok' => true, 'series' => $test['series'], 'card' => null, 'again' => true];
                }
                if ($left <= 0) {
                    return ['ok' => false, 'why' => 'outings'];
                }
                $card = self::find($teamid, $userid, (string) $test['card'], $now);
                self::log($teamid, $userid, $session, 'chain', $ref, true, $test['card'], [], $now);
                return ['ok' => true, 'series' => $test['series'], 'card' => $card];
            case 'being':
                $being = $case['chain']['beings'][$ref] ?? null;
                if (!$being) {
                    return ['ok' => false, 'why' => 'unknown'];
                }
                // Reading a card of the guard is free; the one that says something of the case goes to the notebook.
                $card = empty($being['card']) ? null : self::find($teamid, $userid, (string) $being['card'], $now);
                return ['ok' => true, 'card' => $card];
            case 'visit':
                if (!isset($case['talk'][$ref])) {
                    throw new \invalid_parameter_exception('Unknown witness');
                }
                $today = $DB->record_exists(self::T . 'cevent', ['teamid' => $teamid, 'kind' => 'visit', 'ref' => $ref,
                    'session' => $session]);
                $power = false;
                if ($today) {
                    if (empty($data['power']) || self::power_used($teamid, 'visit')) {
                        return ['ok' => false, 'why' => 'visited'];
                    }
                    $power = true;
                    self::log($teamid, $userid, $session, 'power', 'visit', false, null, [], $now);
                } else if ($left <= 0) {
                    return ['ok' => false, 'why' => 'outings'];
                }
                self::log($teamid, $userid, $session, 'visit', $ref, !$power, null, [], $now);
                return ['ok' => true];
            case 'ask':
                [$who, $index] = explode('.', $ref) + ['', ''];
                $ask = $case['talk'][$who]['asks'][(int) $index] ?? null;
                if (!$ask || !ctype_digit((string) $index)) {
                    throw new \invalid_parameter_exception('Unknown question');
                }
                $visit = $DB->get_records(self::T . 'cevent', ['teamid' => $teamid, 'kind' => 'visit', 'ref' => $who,
                    'session' => $session], 'id DESC', 'id', 0, 1);
                $visit = reset($visit);
                if (!$visit) {
                    return ['ok' => false, 'why' => 'novisit'];
                }
                if ($DB->record_exists(self::T . 'cevent', ['teamid' => $teamid, 'kind' => 'ask', 'ref' => $ref])) {
                    return ['ok' => false, 'why' => 'asked'];
                }
                $asked = $DB->count_records_select(self::T . 'cevent', 'teamid = ? AND kind = ? AND id > ? AND ' .
                    $DB->sql_like('ref', '?'), [$teamid, 'ask', $visit->id, $who . '.%']);
                if ($asked >= self::ASKS) {
                    return ['ok' => false, 'why' => 'noasks'];
                }
                $card = $ask['card'] ? self::find($teamid, $userid, (string) $ask['card'], $now) : null;
                self::log($teamid, $userid, $session, 'ask', $ref, false, $ask['card'] ?: null, [], $now);
                return ['ok' => true, 'answer' => $ask['a'], 'card' => $card];
            case 'map':
                return self::map($case, $teamid, $userid, $session, $ref, $data, $left, $now);
        }
        throw new \invalid_parameter_exception('Unknown action: ' . $kind);
    }

    /**
     * The map: following the stream with a finger, the notebook of the guard, the samples on the map or the cliff.
     *
     * @param array $case
     * @param int $teamid
     * @param int $userid
     * @param int $session
     * @param string $ref
     * @param array $data trace, for the stream: the points of the finger, in pixels of the valley.
     * @param int $left Outings left.
     * @param int $now
     * @return array
     */
    private static function map(
        array $case,
        int $teamid,
        int $userid,
        int $session,
        string $ref,
        array $data,
        int $left,
        int $now
    ): array {
        global $DB;
        $task = $case['map'][$ref] ?? null;
        if (!$task) {
            throw new \invalid_parameter_exception('Unknown task of the map');
        }
        $had = $DB->record_exists_select(
            self::T . 'cevent',
            'teamid = ? AND kind = ? AND ref = ? AND card IS NOT NULL',
            [$teamid, 'map', $ref]
        );
        if ($had) {
            return ['ok' => false, 'why' => 'again'];
        }
        switch ($ref) {
            case 'samples':
                // Free: the samples of the analyst put where they were taken; it says something with two places or more.
                $points = [];
                foreach ($DB->get_records(self::T . 'cevent', ['teamid' => $teamid, 'kind' => 'water'], '', 'id, ref') as $e) {
                    $point = explode('.', $e->ref)[0];
                    if (($case['water']['points'][$point]['place'] ?? '') === 'pond') {
                        $points[$point] = true;
                    }
                }
                if (count($points) < (int) ($task['needs'] ?? 2)) {
                    return ['ok' => false, 'why' => 'fewsamples'];
                }
                $card = self::find($teamid, $userid, (string) $task['card'], $now);
                self::log($teamid, $userid, $session, 'map', $ref, false, $task['card'], [], $now);
                return ['ok' => true, 'card' => $card];
            case 'cliff':
                if (self::power_used($teamid, 'cliff')) {
                    return ['ok' => false, 'why' => 'power'];
                }
                self::log($teamid, $userid, $session, 'power', 'cliff', false, null, [], $now);
                $card = self::find($teamid, $userid, (string) $task['card'], $now);
                self::log($teamid, $userid, $session, 'map', $ref, false, $task['card'], [], $now);
                return ['ok' => true, 'card' => $card];
        }
        if ($left <= 0) {
            return ['ok' => false, 'why' => 'outings'];
        }
        $found = true;
        if ($ref === 'stream') {
            $found = self::follows(
                (array) ($data['trace'] ?? []),
                $task['path'],
                (int) ($task['tolerance'] ?? 45),
                (int) ($task['ends'] ?? 70)
            );
        }
        $card = $found ? self::find($teamid, $userid, (string) $task['card'], $now) : null;
        self::log($teamid, $userid, $session, 'map', $ref, true, $found ? $task['card'] : null, [], $now);
        return ['ok' => true, 'card' => $card, 'followed' => $found];
    }

    /**
     * Whether a finger went along a path: it starts and ends near its two ends (either way), and almost all of it is near
     * the path. A scribble does not.
     *
     * @param array $trace Points [x, y] of the finger.
     * @param array $path Points [x, y] of the path.
     * @param int $tolerance How far from the path a point may be.
     * @param int $ends How far from each end the finger may start and finish.
     * @return bool
     */
    public static function follows(array $trace, array $path, int $tolerance, int $ends): bool {
        $points = [];
        foreach (array_slice($trace, 0, 400) as $p) {
            if (is_array($p) && count($p) >= 2) {
                $points[] = [(float) $p[0], (float) $p[1]];
            }
        }
        if (count($points) < 4 || count($path) < 2) {
            return false;
        }
        $first = $points[0];
        $last = end($points);
        $a = $path[0];
        $b = end($path);
        $near = fn($p, $q) => hypot($p[0] - $q[0], $p[1] - $q[1]) <= $ends;
        if (!(($near($first, $a) && $near($last, $b)) || ($near($first, $b) && $near($last, $a)))) {
            return false;
        }
        $close = 0;
        foreach ($points as $p) {
            $best = INF;
            for ($i = 1; $i < count($path); $i++) {
                $best = min($best, self::to_segment($p, $path[$i - 1], $path[$i]));
            }
            if ($best <= $tolerance) {
                $close++;
            }
        }
        return $close >= 0.8 * count($points);
    }

    /**
     * Distance from a point to a segment.
     *
     * @param array $p
     * @param array $a
     * @param array $b
     * @return float
     */
    private static function to_segment(array $p, array $a, array $b): float {
        $dx = $b[0] - $a[0];
        $dy = $b[1] - $a[1];
        $len = $dx * $dx + $dy * $dy;
        $t = $len > 0 ? max(0, min(1, (($p[0] - $a[0]) * $dx + ($p[1] - $a[1]) * $dy) / $len)) : 0;
        return hypot($p[0] - ($a[0] + $t * $dx), $p[1] - ($a[1] + $t * $dy));
    }

    /**
     * A student takes an instrument of their team: the one who had it gets theirs.
     *
     * @param \stdClass $member
     * @param string $role
     * @param int $now
     * @return array
     */
    private static function take_role(\stdClass $member, string $role, int $now): array {
        global $DB;
        // The voice of a team of five is given, not taken: only the four instruments change hands.
        if (!in_array($role, self::CORE, true) || in_array($role, $member->roles, true)) {
            return ['ok' => false, 'why' => 'role'];
        }
        $holder = null;
        foreach ($DB->get_records(self::T . 'cmember', ['teamid' => $member->teamid]) as $m) {
            if ((int) $m->id !== (int) $member->id && in_array($role, self::roles($m->roles), true)) {
                $holder = $m;
            }
        }
        $mine = $member->roles;
        if ($holder) {
            // A swap: who had it gets the first instrument of who takes it.
            $given = $mine[0] ?? null;
            $theirs = array_values(array_diff(self::roles($holder->roles), [$role]));
            if ($given) {
                $theirs[] = $given;
                $mine = array_values(array_diff($mine, [$given]));
            }
            $DB->update_record(self::T . 'cmember', (object) ['id' => $holder->id,
                'roles' => implode(',', array_values(array_intersect(self::ROLES, $theirs ?: ['voice']))), 'timemodified' => $now]);
        }
        $mine[] = $role;
        $DB->update_record(self::T . 'cmember', (object) ['id' => $member->id,
            'roles' => implode(',', array_values(array_intersect(self::ROLES, $mine))), 'timemodified' => $now]);
        return ['ok' => true];
    }

    /**
     * A proof moved in the notebook: under which suspicions it goes, for or against. Nobody says right or wrong.
     *
     * @param array $case
     * @param int $teamid
     * @param int $userid
     * @param string $card
     * @param array $places suspicion:for or suspicion:against.
     * @param int $now
     * @return array
     */
    private static function note(array $case, int $teamid, int $userid, string $card, array $places, int $now): array {
        global $DB;
        $record = $DB->get_record(self::T . 'ccard', ['teamid' => $teamid, 'card' => $card]);
        if (!$record) {
            return ['ok' => false, 'why' => 'unknown'];
        }
        $clean = [];
        foreach ($places as $place) {
            [$suspicion, $side] = explode(':', (string) $place) + ['', ''];
            if (isset($case['suspicions'][$suspicion]) && in_array($side, ['for', 'against'], true)) {
                $clean[$suspicion] = $suspicion . ':' . $side;
            }
        }
        $DB->update_record(self::T . 'ccard', (object) ['id' => $record->id, 'places' => implode(',', $clean),
            'movedby' => $userid, 'timemodified' => $now]);
        return ['ok' => true];
    }

    /**
     * A proof for the notebook of the team, if it did not have it.
     *
     * @param int $teamid
     * @param int $userid
     * @param string $card
     * @param int $now
     * @return array|null The proof, with new if it was not there yet.
     */
    private static function find(int $teamid, int $userid, string $card, int $now): ?array {
        global $DB;
        if ($card === '') {
            return null;
        }
        $had = $DB->record_exists(self::T . 'ccard', ['teamid' => $teamid, 'card' => $card]);
        if (!$had) {
            $DB->insert_record(self::T . 'ccard', (object) ['teamid' => $teamid, 'card' => $card, 'userid' => $userid,
                'places' => '', 'timecreated' => $now, 'timemodified' => $now]);
        }
        return ['card' => $card, 'new' => !$had];
    }

    /**
     * What the team did, written down.
     *
     * @param int $teamid
     * @param int $userid
     * @param int $session
     * @param string $kind
     * @param string $ref
     * @param bool $outing Whether it spent an outing.
     * @param string|null $card
     * @param array $data
     * @param int $now
     */
    private static function log(
        int $teamid,
        int $userid,
        int $session,
        string $kind,
        string $ref,
        bool $outing,
        ?string $card,
        array $data,
        int $now
    ): void {
        global $DB;
        $DB->insert_record(self::T . 'cevent', (object) ['teamid' => $teamid, 'userid' => $userid, 'session' => $session,
            'kind' => $kind, 'ref' => \core_text::substr($ref, 0, 80), 'outing' => $outing ? 1 : 0, 'card' => $card,
            'data' => $data ? json_encode($data) : null, 'timecreated' => $now]);
    }

    /**
     * Outings a team spent in a session.
     *
     * @param int $teamid
     * @param int $session
     * @return int
     */
    private static function used(int $teamid, int $session): int {
        global $DB;
        return $DB->count_records(self::T . 'cevent', ['teamid' => $teamid, 'session' => $session, 'outing' => 1]);
    }

    /**
     * Whether a team already used a power, once in the case.
     *
     * @param int $teamid
     * @param string $code
     * @return bool
     */
    private static function power_used(int $teamid, string $code): bool {
        global $DB;
        return $DB->record_exists(self::T . 'cevent', ['teamid' => $teamid, 'kind' => 'power', 'ref' => $code]);
    }

    /**
     * The instruments a student carries today for somebody who is not there.
     *
     * @param int $teamid
     * @param int $userid
     * @param int $session
     * @return string[]
     */
    private static function covering(int $teamid, int $userid, int $session): array {
        global $DB;
        return array_values(array_map(fn($e) => $e->ref, $DB->get_records(self::T . 'cevent', ['teamid' => $teamid,
            'userid' => $userid, 'session' => $session, 'kind' => 'cover'], '', 'id, ref')));
    }

    /**
     * The drops a team brought to the lab: one of each water it took a sample of.
     *
     * @param array $case
     * @param int $teamid
     * @return string[]
     */
    private static function drops(array $case, int $teamid): array {
        global $DB;
        $drops = [];
        foreach ($DB->get_records(self::T . 'cevent', ['teamid' => $teamid, 'kind' => 'water'], '', 'id, ref') as $e) {
            $drop = (string) ($case['water']['samples'][$e->ref]['drop'] ?? '');
            if ($drop !== '') {
                $drops[$drop] = $drop;
            }
        }
        return array_values($drops);
    }

    /**
     * The students of the game, by name.
     *
     * @param int $courseid
     * @return array userid => first name and last name.
     */
    public static function students(int $courseid): array {
        $names = [];
        foreach (view::students($courseid) as $user) {
            $names[(int) $user->id] = fullname($user);
        }
        return $names;
    }

    /**
     * Teams the game proposes for the class: of four where it can, of three or five where the class does not divide.
     *
     * @param int $courseid
     * @return array Teams: name and members (userid and name).
     */
    public static function propose(int $courseid): array {
        $students = self::students($courseid);
        $ids = array_keys($students);
        // Mixed, but the same each time for the same class: the teacher sees a proposal, not a lottery.
        usort($ids, fn($a, $b) => strcmp(md5($courseid . ':' . $a), md5($courseid . ':' . $b)));
        $sizes = self::sizes(count($ids));
        $teams = [];
        $at = 0;
        foreach ($sizes as $i => $size) {
            $members = [];
            foreach (array_slice($ids, $at, $size) as $id) {
                $members[] = ['userid' => $id, 'name' => $students[$id]];
            }
            $at += $size;
            $teams[] = ['name' => get_string('case_teamname', 'local_oksigeniatesape', $i + 1), 'members' => $members];
        }
        return $teams;
    }

    /**
     * The sizes of the teams of a class: as many as fours fit, and the rest spread out (three to five each).
     *
     * @param int $n Students.
     * @return int[]
     */
    public static function sizes(int $n): array {
        if ($n <= 0) {
            return [];
        }
        $k = max(1, (int) round($n / 4));
        while ($k > 1 && intdiv($n, $k) < 3) {
            $k--;
        }
        while ((int) ceil($n / $k) > 5) {
            $k++;
        }
        $sizes = array_fill(0, $k, intdiv($n, $k));
        for ($i = 0; $i < $n % $k; $i++) {
            $sizes[$i]++;
        }
        return $sizes;
    }

    /**
     * The teams of the class as the teacher left them. A team that already did something keeps it: its outings and its
     * notebook go with its name. Each student gets the instruments that were missing in their team.
     *
     * @param int $courseid
     * @param array $teams Each with id (0 for a new one), name and members (userids).
     * @param int|null $now
     * @return array The teams, as live() gives them.
     */
    public static function save_teams(int $courseid, array $teams, ?int $now = null): array {
        global $DB;
        $now = $now ?? time();
        self::data($courseid);
        $students = self::students($courseid);
        $seen = [];
        $transaction = $DB->start_delegated_transaction();
        $kept = [];
        foreach (array_values($teams) as $i => $team) {
            $members = array_values(array_unique(array_map('intval', (array) ($team['members'] ?? []))));
            $members = array_values(array_filter($members, fn($u) => isset($students[$u]) && !isset($seen[$u])));
            foreach ($members as $u) {
                $seen[$u] = true;
            }
            $name = trim(clean_param(\core_text::substr((string) ($team['name'] ?? ''), 0, 40), PARAM_TEXT));
            $name = $name !== '' ? $name : get_string('case_teamname', 'local_oksigeniatesape', $i + 1);
            $id = (int) ($team['id'] ?? 0);
            $record = $id ? $DB->get_record(self::T . 'cteam', ['id' => $id, 'courseid' => $courseid]) : null;
            if ($record) {
                $DB->update_record(self::T . 'cteam', (object) ['id' => $id, 'name' => $name, 'sortorder' => $i,
                    'timemodified' => $now]);
            } else {
                $id = $DB->insert_record(self::T . 'cteam', (object) ['courseid' => $courseid, 'name' => $name, 'sortorder' => $i,
                    'note' => '', 'timecreated' => $now, 'timemodified' => $now]);
            }
            $kept[$id] = $members;
        }
        // A team that is no longer there goes, unless it did something: then it stays, empty, with what it did.
        foreach ($DB->get_records(self::T . 'cteam', ['courseid' => $courseid]) as $team) {
            if (
                !isset($kept[(int) $team->id]) && !$DB->record_exists(self::T . 'cevent', ['teamid' => $team->id])
                    && !$DB->record_exists(self::T . 'ccard', ['teamid' => $team->id])
            ) {
                $DB->delete_records(self::T . 'cteam', ['id' => $team->id]);
            }
        }
        $old = [];
        foreach ($DB->get_records(self::T . 'cmember', ['courseid' => $courseid]) as $m) {
            $old[(int) $m->userid] = $m;
        }
        $DB->delete_records(self::T . 'cmember', ['courseid' => $courseid]);
        foreach ($kept as $teamid => $members) {
            $roles = [];
            foreach ($members as $u) {
                // Who stays in their team keeps their instruments and the voice they chose.
                $roles[$u] = isset($old[$u]) && (int) $old[$u]->teamid === $teamid ? self::roles($old[$u]->roles) : [];
            }
            $roles = self::share_roles($roles);
            foreach ($members as $u) {
                $DB->insert_record(self::T . 'cmember', (object) ['teamid' => $teamid, 'courseid' => $courseid, 'userid' => $u,
                    'roles' => implode(',', $roles[$u]), 'form' => isset($old[$u]) ? $old[$u]->form : null,
                    'timemodified' => $now]);
            }
        }
        $transaction->allow_commit();
        return self::live($courseid, $now);
    }

    /**
     * The four instruments spread over the members of a team: each one has one before anyone has two; a fifth member is the
     * voice of the team.
     *
     * @param array $roles userid => the instruments they keep.
     * @return array userid => their instruments.
     */
    public static function share_roles(array $roles): array {
        if (!$roles) {
            return [];
        }
        $held = [];
        foreach ($roles as $u => $list) {
            $roles[$u] = array_values(array_intersect(self::ROLES, $list));
            foreach ($roles[$u] as $r) {
                if (isset($held[$r])) {
                    $roles[$u] = array_values(array_diff($roles[$u], [$r]));
                } else {
                    $held[$r] = $u;
                }
            }
        }
        foreach (self::CORE as $r) {
            if (isset($held[$r])) {
                continue;
            }
            // To who carries least, the first of them.
            $least = null;
            foreach ($roles as $u => $list) {
                if ($least === null || count($list) < count($roles[$least])) {
                    $least = $u;
                }
            }
            $roles[$least][] = $r;
            $held[$r] = $least;
        }
        foreach ($roles as $u => $list) {
            if (!$list) {
                $roles[$u] = ['voice'];
            }
        }
        return $roles;
    }

    /**
     * The teacher moves the class to a session and a phase.
     *
     * @param int $courseid
     * @param int $session
     * @param string $phase
     * @param int|null $now
     * @return array As live() gives it.
     */
    public static function move(int $courseid, int $session, string $phase, ?int $now = null): array {
        global $DB;
        $now = $now ?? time();
        $case = self::data($courseid);
        $ids = array_column(self::session($case, $session)['phases'], 'id');
        if (!in_array($phase, $ids, true)) {
            throw new \invalid_parameter_exception('Unknown phase');
        }
        $class = self::klass($courseid, $case, $now);
        $DB->update_record(self::T . 'cclass', (object) ['id' => $class->id, 'session' => $session, 'phase' => $phase,
            'phasestart' => $now, 'timemodified' => $now]);
        return self::live($courseid, $now);
    }

    /**
     * The teacher says the jars are set up: the days to look at them count from now.
     *
     * @param int $courseid
     * @param int|null $now
     * @return array As live() gives it.
     */
    public static function jars(int $courseid, ?int $now = null): array {
        global $DB;
        $now = $now ?? time();
        $class = self::klass($courseid, self::data($courseid), $now);
        $DB->update_record(self::T . 'cclass', (object) ['id' => $class->id, 'jarsat' => $now, 'timemodified' => $now]);
        return self::live($courseid, $now);
    }

    /**
     * What the teacher sees while the class plays: each team, its outings, its proofs by suspicion, who has been still a
     * while, and the ideas that show in its notebook, with a question to ask (never the answer).
     *
     * @param int $courseid
     * @param int|null $now
     * @return array
     */
    public static function live(int $courseid, ?int $now = null): array {
        global $DB;
        $now = $now ?? time();
        $mission = self::mission($courseid);
        if (!$mission) {
            throw new \moodle_exception('nocase', 'local_oksigeniatesape');
        }
        $case = $mission->data['case'];
        $class = self::klass($courseid, $case, $now);
        $phase = self::phase($case, $class);
        $students = self::students($courseid);
        $teams = [];
        $inteam = [];
        foreach ($DB->get_records(self::T . 'cteam', ['courseid' => $courseid], 'sortorder, id') as $team) {
            $members = [];
            foreach ($DB->get_records(self::T . 'cmember', ['teamid' => $team->id], 'id') as $m) {
                $inteam[(int) $m->userid] = true;
                $members[] = ['userid' => (int) $m->userid, 'name' => $students[(int) $m->userid] ?? '',
                    'roles' => self::roles($m->roles)];
            }
            $last = (int) $DB->get_field_sql('SELECT MAX(timecreated) FROM {' . self::T . 'cevent} WHERE teamid = ?', [$team->id]);
            $cards = $DB->get_records(self::T . 'ccard', ['teamid' => $team->id]);
            $by = array_fill_keys(array_keys($case['suspicions'] ?? []), ['for' => 0, 'against' => 0, 'found' => 0]);
            foreach ($cards as $c) {
                foreach (array_keys($case['cards'][$c->card]['leans'] ?? []) as $s) {
                    if (isset($by[$s])) {
                        $by[$s]['found']++;
                    }
                }
                foreach (array_filter(explode(',', (string) $c->places)) as $place) {
                    [$s, $side] = explode(':', $place) + ['', ''];
                    if (isset($by[$s][$side])) {
                        $by[$s][$side]++;
                    }
                }
            }
            $teams[] = [
                'id' => (int) $team->id,
                'name' => (string) $team->name,
                'note' => (string) $team->note,
                'members' => $members,
                'used' => self::used((int) $team->id, (int) $class->session),
                'cards' => count($cards),
                'by' => $by,
                'still' => $last ? $now - $last : null,
                'ideas' => self::ideas($case, $cards),
            ];
        }
        $loose = [];
        foreach ($students as $id => $name) {
            if (!isset($inteam[$id])) {
                $loose[] = ['userid' => $id, 'name' => $name];
            }
        }
        return [
            'title' => (string) ($mission->data['title'] ?? ''),
            'class' => ['session' => (int) $class->session, 'phase' => (string) $class->phase,
                'since' => $now - (int) $class->phasestart, 'jarsat' => (int) $class->jarsat],
            'outings' => (int) ($phase['outings'] ?? 0),
            'sessions' => $case['sessions'] ?? [],
            'suspicions' => $case['suspicions'] ?? [],
            'letter' => $case['letter'] ?? [],
            'letterby' => (string) ($case['letterby'] ?? ''),
            'teams' => $teams,
            'loose' => $loose,
        ];
    }

    /**
     * The ideas that show in a notebook, as the case writes them: a proof put where it says the opposite.
     *
     * @param array $case
     * @param array $cards The records of the notebook of a team.
     * @return array Each with id and what to ask.
     */
    public static function ideas(array $case, array $cards): array {
        $at = [];
        foreach ($cards as $c) {
            foreach (array_filter(explode(',', (string) $c->places)) as $place) {
                $at[$place][] = $c->card;
            }
        }
        $ideas = [];
        foreach ($case['ideas'] ?? [] as $idea) {
            $place = $idea['column'] . ':' . $idea['side'];
            $there = $at[$place] ?? [];
            if (in_array($idea['card'], $there, true) && (empty($idea['only']) || count($there) === 1)) {
                $ideas[] = ['id' => $idea['id'], 'say' => $idea['say']];
            }
        }
        return $ideas;
    }
}
