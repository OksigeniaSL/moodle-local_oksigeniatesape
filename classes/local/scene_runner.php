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
 * Plays a decision scene again on the server with what the student did in the client, so that the path, the points,
 * the result per objective and the ending are decided here and not by the browser.
 *
 * What the student did is a list of events, in order:
 * - {"n": node, "pick": [option ids]} for each answer to a choice;
 * - {"n": node, "item": item id, "bin": bin id} for each try to put an item of a classify in a group;
 * - {"n": node, "step": step id} for each step put in an order, or each place a path goes on to;
 * - {"n": node, "give": [item ids]} for each round of a tend (things given to a being, and «days go by»);
 * - {"n": node, "smell": id}, {"n": node, "dare": id} or {"n": node, "gone": round id} in a rescue: the creature sniffs
 *   one of the things of the round, the student says it is the living one, or the round went by (see rescue()).
 * - {"n": node, "grow": {v, level, steps, log, seed, seal, notes}} for each play of «Hoja a hoja» in a grow node, lost or
 *   won, and before the first one, where the node has the bet, {"n": node, "bet": 0, 1 or 2} (see grow()).
 * - {"n": node, "fly": {v, level, steps, log, seed, seal, notes}} for each play of «Sin parar» in a fly node, lost or
 *   won (see fly()).
 * - {"n": node, "shelf": {v, level, log, seed, seal, calm, notes}} for each play of «Estantes revueltos» in a shelf node,
 *   lost or won (see shelf()).
 * - {"n": node, "dark": {v, level, steps, log, seed, seal, notes}} for each night of «A oscuras» in a dark node, lost or
 *   won (see dark()).
 * - {"n": node, "molt": {v, level, steps, log, seed, seal, notes}} for each game of «Cinco mudas» in a molt node, lost
 *   or won (see molt()).
 * - {"n": node, "pond": {v, level, steps, log, seed, seal, notes}} for each day of «Eslabón» in a pond node, lost or
 *   won (see pond()).
 * - {"n": node, "peck": {v, level, steps, log, seed, seal, notes}} for each game of «Ojo de pájaro» in a peck node, lost
 *   or won (see peck()).
 * - {"n": node, "hint": index} for each hint opened, before answering that node; with "idle": 1, the first, opened
 *   free by the help that comes by itself when the student stays still (it is help all the same).
 * - {"n": node, "look": id} for each option, item or step looked at with its tool, before answering that node.
 * - {"n": node, "sniff": 1} when the creature of the student sniffs a choice before it is answered (see sniffs()).
 * - {"n": node, "verb": id} for each thing looked at with the way of looking of the student's role, in a scene played in
 *   its place (`adventure`: the lens, the ear, the trail, the firm hand), before answering that node; help for that thing.
 *
 * What a character brings changes what can be done: the items they carry, the roles of their team, the flags other
 * scenes of the mission left (what they did there) and their own role. The protector's shield stops the points lost to
 * the first mistake of a play; the result per objective stays as it was, so that the teacher sees it.
 *
 * The rules are those of the client (and of the format of the scenes): an answer of one option may lead back to the
 * same question, a classify asks for each item until it is in its group (unless retry is none), an order or a path
 * asks for each step until it is the right one, and a tend goes on after a good state, the last round or when the
 * student goes on.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
final class scene_runner {
    /** @var int Most nodes visited in one play, against endless loops. */
    private const MAX_VISITS = 500;

    /** @var array The scene. */
    private array $scene;

    /** @var string[] Codes of the items the student carries. */
    private array $items;

    /** @var string[] Roles in the student's team. */
    private array $teamroles;

    /** @var string[] Flags of the mission the character carries, and those set in this play. */
    private array $flags;

    /** @var string The student's own role. */
    private string $role;

    /** @var bool Played by the whole class at the class screen. */
    private bool $wholeclass = false;

    /** @var array Hints opened: node => [index => true]. */
    private array $hints = [];

    /** @var array Nodes whose first hint the help that comes by itself opened, free: node => true. */
    private array $idle = [];

    /** @var bool Played with the aids of the first steps. */
    private bool $aided = false;

    /** @var array Node => [option, item or step looked at => true]. */
    private array $looks = [];

    /** @var array Things looked at with the way of looking of the role, in the place of the scene: node => id => true. */
    private array $verbs = [];

    /** @var array Node => the option the creature struck out sniffing: once a play. */
    private array $sniffed = [];

    /** @var array Nodes already answered once, for the evidence of method. */
    private array $methods = [];

    /** @var string[] Item that each tool needs; the lens is always at hand. */
    private const TOOLS = ['lens' => '', 'net' => 'net', 'lantern' => 'lantern'];

    /** @var int Mistakes the shield still stops in this play: one for the protector (two with «Long shield»). */
    private int $shields;

    /** @var int[] With «Team guard»: who decides in a play as a team, each with their shield for their first mistake. */
    private array $guards = [];

    /** @var string[] The roles teammates lend to the play («Shared trail»). */
    private array $lent = [];

    /** @var string[] The words that describe whoever plays: options that ask for one of them are theirs. */
    private array $natures = [];

    /** @var bool The shield has stopped a mistake in this play. */
    private bool $shielded = false;

    /** @var array Knots of the Embrollo: node => tied (the things a mistake tangled) and undone (those untangled after). */
    private array $knots = [];

    /** @var array The beings looked for: node => clues (how many trails were asked) and misses (names crossed out). */
    private array $hunts = [];

    /** @var array Duels with the Embrollo: node => won, threads (lies caught) and knots (truths touched). */
    private array $duels = [];

    /** @var array Rescues: node => rescued (living beings set free), missed (wrong things dared), gone, smelt. */
    private array $rescues = [];

    /** @var array The plays of «Hoja a hoja»: node => level, games (the result of each play), bet, notes. */
    private array $grows = [];

    /** @var array The plays of «Sin parar»: node => level, games (the result of each play), notes. */
    private array $flies = [];

    /** @var array What each dark node of the scene played: level, games (the result of each night), notes. */
    private array $darks = [];
    /** @var array What each molt node of the scene played: level, games (the result of each game), notes. */
    private array $molts = [];
    /** @var array What each pond node of the scene played: level, games (the result of each day), notes. */
    private array $ponds = [];
    /** @var array What each peck node of the scene played: level, games (the result of each game), notes. */
    private array $pecks = [];
    /** @var array The plays of «Estantes revueltos»: node => level, games (the result of each play), notes. */
    private array $shelves = [];

    /**
     * @var array|null What the plays of «Estantes revueltos» need from the server: loss (the plays of the big room lost
     *     in a row before) and sealed (whether a seed with its seal was given to this student here).
     */
    private ?array $shelving = null;

    /** @var array Seeds woken: node => first (thing tried first), tried (in order), idle (things that did nothing). */
    private array $awakens = [];

    /**
     * @var array|null What the plays of «Hoja a hoja» need from the server: loss (the plays of the first level lost in a
     *     row before), first (never played) and sealed (whether a seed with its seal was given to this student here).
     */
    private ?array $growing = null;

    /**
     * @var array|null What the plays of «Sin parar» need from the server: loss (level => plays lost in a row before),
     *     first (never played) and sealed (whether a seed with its seal was given to this student here).
     */
    private ?array $flying = null;

    /**
     * @var array|null What the nights of «A oscuras» need from the server: loss (level => nights lost in a row before),
     *     won (level => the most moths caught) and sealed (whether a seed with its seal was given to this student here).
     */
    private ?array $darking = null;

    /**
     * @var array|null What the games of «Cinco mudas» need from the server: loss (level => games lost in a row before),
     *     won (level => the earliest day it hung) and sealed (whether a seed with its seal was given to this student here).
     */
    private ?array $molting = null;

    /**
     * @var array|null What the days of «Eslabón» need from the server: loss (level => days lost in a row before), won
     *     (level => 1 or 2, with the star) and sealed (whether a seed with its seal was given to this student here).
     */
    private ?array $ponding = null;

    /**
     * @var array|null What the games of «Ojo de pájaro» need from the server: loss (level => games lost in a row before),
     *     won (level => 1 or 2, with the star) and sealed (whether a seed with its seal was given to this student here).
     */
    private ?array $pecking = null;

    /** @var array Events not yet used. */
    private array $events = [];

    /** @var int Points. */
    private int $points = 0;

    /**
     * @var array Result per objective: code => [ok, total], and how each answer came (see HOW): what the evidence tells
     * beyond right or wrong.
     */
    private array $objectives = [];

    /**
     * @var string[] How an answer came: right at the first try and alone, right with help (the lens, a hint or the
     * creature), right after seeing the consequence of a mistake, and the same mistake again.
     */
    public const HOW = ['first', 'helped', 'after', 'twice'];

    /** @var array Choices already answered once in this play: node => true. */
    private array $answered = [];

    /** @var array Wrong options already chosen in each choice: node => option ids. */
    private array $mistaken = [];

    /** @var array Last answer to each choice: node => option ids. */
    private array $picks = [];

    /** @var array Items put right at the first try in each classify: node => item ids. */
    private array $placed = [];

    /** @var array Effects of the options chosen and the items placed. */
    private array $inline = [];

    /** @var int Extra answers won. */
    private int $extra = 0;

    /** @var array Nodes where an extra answer was used. */
    private array $extraused = [];

    /**
     * Prepares a play.
     *
     * @param array $scene The scene, as in its JSON.
     * @param string[] $items Codes of the items the student carries in the course.
     * @param string[] $teamroles Roles of the characters in the student's team.
     * @param string[] $flags Flags of the mission the character carries (what they did in other scenes).
     * @param string $role The student's own role.
     * @param bool $wholeclass Played by the whole class at the class screen: it has the role of any of its players.
     */
    public function __construct(
        array $scene,
        array $items = [],
        array $teamroles = [],
        array $flags = [],
        string $role = '',
        bool $wholeclass = false
    ) {
        $this->scene = $scene;
        $this->items = $items;
        $this->teamroles = $teamroles;
        $this->flags = $flags;
        $this->role = $role;
        $this->wholeclass = $wholeclass;
        $this->shields = $role === 'protector' ? 1 : 0;
    }

    /**
     * What the plays of «Hoja a hoja» need from the server, for a scene that has the game.
     *
     * @param int $loss Plays of the first level lost in a row before this play.
     * @param bool $first The student never played it.
     * @param callable $sealed fn(int $seed, string $seal): bool, whether this server gave that seed to this student here.
     * @return self
     */
    public function growing(int $loss, bool $first, callable $sealed): self {
        $this->growing = ['loss' => $loss, 'first' => $first, 'sealed' => $sealed];
        return $this;
    }

    /**
     * What the plays of «Sin parar» need from the server, for a scene that has the game.
     *
     * @param array $loss Level => plays lost in a row on it before this play.
     * @param bool $first The student never played it.
     * @param callable $sealed fn(int $seed, string $seal): bool, whether this server gave that seed to this student here.
     * @return self
     */
    public function flying(array $loss, bool $first, callable $sealed): self {
        $this->flying = ['loss' => $loss, 'first' => $first, 'sealed' => $sealed];
        return $this;
    }

    /**
     * What the nights of «A oscuras» need from the server, for a scene that has the game.
     *
     * @param array $loss Level => nights lost in a row on it before this one.
     * @param array $won Level => the most moths caught on it (a level never won nor lost is played the first time).
     * @param callable $sealed fn(int $seed, string $seal): bool, whether this server gave that seed to this student here.
     * @return self
     */
    public function darking(array $loss, array $won, callable $sealed): self {
        $this->darking = ['loss' => $loss, 'won' => $won, 'sealed' => $sealed];
        return $this;
    }

    /**
     * What the games of «Cinco mudas» need from the server, for a scene that has the game.
     *
     * @param array $loss Level => games lost in a row on it before this one.
     * @param array $won Level => the earliest day it hung (a level never won nor lost is played the first time).
     * @param callable $sealed fn(int $seed, string $seal): bool, whether this server gave that seed to this student here.
     * @return self
     */
    public function molting(array $loss, array $won, callable $sealed): self {
        $this->molting = ['loss' => $loss, 'won' => $won, 'sealed' => $sealed];
        return $this;
    }

    /**
     * What the days of «Eslabón» need from the server, for a scene that has the game.
     *
     * @param array $loss Level => days lost in a row on it before this one.
     * @param array $won Level => how it was won (a level never won nor lost is played the first time).
     * @param callable $sealed fn(int $seed, string $seal): bool, whether this server gave that seed to this student here.
     * @return self
     */
    public function ponding(array $loss, array $won, callable $sealed): self {
        $this->ponding = ['loss' => $loss, 'won' => $won, 'sealed' => $sealed];
        return $this;
    }

    /**
     * What the games of «Ojo de pájaro» need from the server, for a scene that has the game.
     *
     * @param array $loss Level => games lost in a row on it before this one.
     * @param array $won Level => how it was won (a level never won nor lost is played the first time).
     * @param callable $sealed fn(int $seed, string $seal): bool, whether this server gave that seed to this student here.
     * @return self
     */
    public function pecking(array $loss, array $won, callable $sealed): self {
        $this->pecking = ['loss' => $loss, 'won' => $won, 'sealed' => $sealed];
        return $this;
    }

    /**
     * What the plays of «Estantes revueltos» need from the server, for a scene that has the game.
     *
     * @param int $loss Plays of the big room lost in a row before this play.
     * @param callable $sealed fn(int $seed, string $seal): bool, whether this server gave that seed to this student here.
     * @return self
     */
    public function shelving(int $loss, callable $sealed): self {
        $this->shelving = ['loss' => $loss, 'sealed' => $sealed];
        return $this;
    }

    /**
     * The shield of this play, by the talents: two mistakes with «Long shield».
     *
     * @param int $shields
     * @return self
     */
    public function shields(int $shields): self {
        $this->shields = max($this->shields, $shields);
        return $this;
    }

    /**
     * «Team guard»: a protector of the team in the play guards the first mistake of each one who decides.
     *
     * @param int[] $userids Who plays.
     * @return self
     */
    public function team_guard(array $userids): self {
        $this->guards = array_fill_keys(array_map('intval', $userids), 1);
        return $this;
    }

    /**
     * Roles that teammates in the play lend to it: their options are there, and they decide them.
     *
     * @param string[] $roles
     * @return self
     */
    public function lend(array $roles): self {
        $this->lent = array_values(array_unique($roles));
        return $this;
    }

    /**
     * The words that describe whoever plays (characters::NATURES): an option that asks for one is there for them.
     *
     * @param string[] $natures
     * @return self
     */
    public function natures(array $natures): self {
        $this->natures = array_values($natures);
        return $this;
    }

    /**
     * A play with the aids of the first steps: a core scene played by who is on the first step, without the hard items.
     *
     * @param bool $aided
     * @return self
     */
    public function aided(bool $aided = true): self {
        $this->aided = $aided;
        return $this;
    }

    /**
     * Whether a requirement is met.
     *
     * @param array|null $requires {item: code}, {teamrole: role}, {role: own role}, {nature: a word of the hero},
     *     {flag: code} or {any: [...]}.
     * @return bool
     */
    public function has(?array $requires): bool {
        if (!$requires) {
            return true;
        }
        if (isset($requires['item'])) {
            return in_array($requires['item'], $this->items, true);
        }
        if (isset($requires['flag'])) {
            return in_array($requires['flag'], $this->flags, true);
        }
        if (isset($requires['role'])) {
            // The whole class, at the class screen, has the role of any of its players.
            return $requires['role'] === $this->role || in_array($requires['role'], $this->lent, true)
                || ($this->wholeclass && in_array($requires['role'], $this->teamroles, true));
        }
        if (isset($requires['teamrole'])) {
            return in_array($requires['teamrole'], $this->teamroles, true);
        }
        if (isset($requires['nature'])) {
            return in_array($requires['nature'], $this->natures, true);
        }
        if (isset($requires['any']) && is_array($requires['any'])) {
            foreach ($requires['any'] as $one) {
                if (is_array($one) && $this->has($one)) {
                    return true;
                }
            }
        }
        return false;
    }

    /**
     * The nodes where a play can start: the start of the scene and those where a retry ending sends back.
     *
     * @return string[]
     */
    public function starts(): array {
        $starts = [$this->scene['start']];
        foreach ($this->scene['nodes'] as $node) {
            if (($node['type'] ?? '') === 'ending' && !empty($node['retry'])) {
                $starts[] = $node['retry'];
            }
        }
        return array_values(array_unique($starts));
    }

    /**
     * Plays the scene with the events of the student.
     *
     * @param array $events
     * @param string|null $from Node to start at (the start, or where a retry ending sent back).
     * @return array ending, outcome, effects (of the ending), inline (effects won on the way), points, objectives, path.
     */
    public function run(array $events, ?string $from = null): array {
        $nodes = $this->scene['nodes'];
        $node = $from ?? $this->scene['start'];
        if (!in_array($node, $this->starts(), true)) {
            $this->fail('cannot start at ' . $node);
        }
        $this->events = array_values($events);
        $path = [];
        for ($visits = 0; $visits < self::MAX_VISITS; $visits++) {
            if (!isset($nodes[$node])) {
                $this->fail('unknown node ' . $node);
            }
            $n = $nodes[$node];
            $path[] = $node;
            switch ($n['type']) {
                case 'story':
                    // What a part told gives on the way (the knots of a duel lost, on the lantern).
                    foreach ($n['effects'] ?? [] as $effect) {
                        $this->effect((array) $effect);
                    }
                    $node = $n['next'];
                    break;
                case 'branch':
                    $node = $this->branch($node, $n);
                    break;
                case 'choice':
                case 'use':
                case 'justify':
                    // Using something from the backpack and saying why are choices, told otherwise.
                    $before = $this->objectives;
                    $next = $this->choice($node, $this->as_choice($n));
                    $this->method($node, $before);
                    $node = $next;
                    break;
                case 'find':
                    $before = $this->objectives;
                    $this->find($node, $n);
                    $this->method($node, $before);
                    $node = $n['next'];
                    break;
                case 'classify':
                    $before = $this->objectives;
                    $this->classify($node, $n);
                    $this->method($node, $before);
                    $node = $n['next'];
                    break;
                case 'order':
                case 'path':
                    // A path is an order told as someone who goes along it on a picture.
                    $before = $this->objectives;
                    $this->order($node, $n);
                    $this->method($node, $before);
                    $node = $n['next'];
                    break;
                case 'tend':
                    $before = $this->objectives;
                    $next = $this->tend($node, $n);
                    $this->method($node, $before);
                    $node = $next;
                    break;
                case 'nest':
                    $before = $this->objectives;
                    $this->nest($node, $n);
                    $this->method($node, $before);
                    $node = $n['next'];
                    break;
                case 'hunt':
                    $this->hunt($node, $n);
                    $node = $n['next'];
                    break;
                case 'duel':
                    $node = $this->duel($node, $n);
                    break;
                case 'rescue':
                    $node = $this->rescue($node, $n);
                    break;
                case 'grow':
                    $node = $this->grow($node, $n);
                    break;
                case 'fly':
                    $node = $this->fly($node, $n);
                    break;
                case 'dark':
                    $node = $this->dark($node, $n);
                    break;
                case 'molt':
                    $node = $this->molt($node, $n);
                    break;
                case 'pond':
                    $node = $this->pond($node, $n);
                    break;
                case 'peck':
                    $node = $this->peck($node, $n);
                    break;
                case 'shelf':
                    $node = $this->shelf($node, $n);
                    break;
                case 'ending':
                    if ($this->events) {
                        $this->fail('events left after the ending');
                    }
                    return [
                        'ending' => $node,
                        'outcome' => $n['outcome'] ?? 'success',
                        'effects' => $n['effects'] ?? [],
                        'inline' => $this->inline,
                        'retry' => $n['retry'] ?? null,
                        'points' => $this->points,
                        'objectives' => $this->objectives,
                        'path' => $path,
                        // Looking with a tool costs as a hint does; the note the help that comes by itself opened does not.
                        'hints' => array_sum(array_map('count', $this->hints)) - count($this->idle) +
                            array_sum(array_map('count', $this->looks)),
                        'shielded' => $this->shielded,
                        // The creature sniffing is free: it is not a hint.
                        'sniffed' => count($this->sniffed),
                        'knots' => $this->knots,
                        'hunts' => $this->hunts,
                        'duels' => $this->duels,
                        'rescues' => $this->rescues,
                        'grows' => $this->grows,
                        'flies' => $this->flies,
                        'darks' => $this->darks,
                        'molts' => $this->molts,
                        'ponds' => $this->ponds,
                        'pecks' => $this->pecks,
                        'shelves' => $this->shelves,
                        'awakens' => $this->awakens,
                    ];
                default:
                    $this->fail('unknown type ' . $n['type']);
            }
        }
        $this->fail('too long');
    }

    /**
     * A branch: one of its ways at random (`pick`, as the tablet drew it), or the first rule that holds, or else.
     *
     * @param string $node
     * @param array $n
     * @return string Next node.
     */
    private function branch(string $node, array $n): string {
        if (!empty($n['pick'])) {
            // One of its ways at random, drawn on the tablet: the event says which one, and it has to be one of them.
            $to = (string) ($this->take($node)['to'] ?? '');
            if (!in_array($to, array_map('strval', (array) $n['pick']), true)) {
                $this->fail('not a way of ' . $node);
            }
            return $to;
        }
        foreach ($n['rules'] ?? [] as $rule) {
            $if = $rule['if'] ?? [];
            if (isset($if['flag'])) {
                if (in_array($if['flag'], $this->flags, true)) {
                    return $rule['next'];
                }
                continue;
            }
            if (isset($if['correct_at_least'], $if['in'])) {
                // One node, or several (the right answers of all of them are added up).
                $count = 0;
                foreach ((array) $if['in'] as $in) {
                    $count += $this->correct_in((string) $in);
                }
                $need = (int) $if['correct_at_least'];
                if ($this->aided) {
                    // With the aids, the hard things were never asked: the ending counts what could be tried.
                    $need = min($need, $this->most_in((array) $if['in']));
                }
                if ($count >= $need) {
                    return $rule['next'];
                }
            }
        }
        return $n['else'];
    }

    /**
     * The most right answers the student could give in some nodes: the items of a classify they could try, and the
     * options, things or spots marked correct in the others.
     *
     * @param array $nodes
     * @return int
     */
    private function most_in(array $nodes): int {
        $most = 0;
        foreach ($nodes as $node) {
            $n = $this->scene['nodes'][(string) $node] ?? [];
            if (($n['type'] ?? '') === 'classify') {
                $most += count(array_filter($n['items'] ?? [], fn($item) => $this->tryable($item)));
                continue;
            }
            $list = ['tend' => 'items', 'find' => 'spots'][$n['type'] ?? ''] ?? 'options';
            $most += count(array_filter($n[$list] ?? [], fn($option) => !empty($option['correct'])));
        }
        return $most;
    }

    /**
     * Whether the student can try an item of a classify: not locked, and not left out by the aids.
     *
     * @param array $item
     * @return bool
     */
    private function tryable(array $item): bool {
        return $this->has($item['requires'] ?? null) && !($this->aided && !empty($item['hard']));
    }

    /**
     * How many right answers there were in a node: options marked correct in a choice, items placed at the first try
     * in a classify, things marked correct given in the last round of a tend.
     *
     * @param string $node
     * @return int
     */
    private function correct_in(string $node): int {
        if (isset($this->placed[$node])) {
            return count($this->placed[$node]);
        }
        $options = [];
        $n = $this->scene['nodes'][$node] ?? [];
        $list = ['tend' => 'items', 'find' => 'spots'][$n['type'] ?? ''] ?? 'options';
        foreach ($n[$list] ?? [] as $option) {
            $options[$option['id']] = $option;
        }
        $count = 0;
        foreach ($this->picks[$node] ?? [] as $id) {
            if (!empty($options[$id]['correct'])) {
                $count++;
            }
        }
        return $count;
    }

    /**
     * A choice: one answer (one event).
     *
     * @param string $node
     * @param array $n
     * @return string Next node (the same one if the answer leads back to the question).
     */
    private function choice(string $node, array $n): string {
        $event = $this->take($node);
        if (!isset($event['pick']) || !is_array($event['pick'])) {
            $this->fail('a choice needs pick');
        }
        $options = [];
        foreach ($n['options'] as $option) {
            $options[$option['id']] = $option;
        }
        $picked = array_values(array_unique(array_map('strval', $event['pick'])));
        $max = (int) ($n['select']['max'] ?? 1);
        $min = (int) ($n['select']['min'] ?? $max);
        if (count($picked) < $min || count($picked) > $max || count($picked) != count($event['pick'])) {
            $this->fail('wrong number of options in ' . $node);
        }
        foreach ($picked as $id) {
            if (!isset($options[$id]) || !$this->has($options[$id]['requires'] ?? null)) {
                $this->fail('option not available: ' . $id);
            }
            if (($this->sniffed[$node] ?? null) === $id && empty($n['sniff_wrong'])) {
                $this->fail('the creature struck out ' . $id);
            }
            $option = $options[$id];
            $this->points += (int) ($option['points'] ?? 0);
            $correct = $option['correct'] ?? null;
            // The objective of the option, or that of the question when the options do not say. A dilemma has no right
            // answer: it is a decision of the story, not evidence of any objective.
            $objective = $option['objective'] ?? $n['objective'] ?? null;
            if (empty($n['dilemma'])) {
                $ok = $correct !== false && ($correct === true || ($option['points'] ?? 0) > 0);
                $how = $ok ? (empty($this->answered[$node]) ? ($this->helped($node) ? 'helped' : 'first') : 'after') :
                    (in_array($id, $this->mistaken[$node] ?? [], true) ? 'twice' : '');
                $this->tally($objective, $ok, $how);
                if (!$ok) {
                    $this->mistaken[$node][] = $id;
                }
                if ($objective && isset($this->sniffed[$node])) {
                    // Answered after the creature sniffed: the evidence says so, so that it is not read as a first try.
                    $this->objectives[$objective]['sniffed'] = ($this->objectives[$objective]['sniffed'] ?? 0) + 1;
                }
            }
            foreach ($option['effects'] ?? [] as $effect) {
                if (isset($effect['extraquestion'])) {
                    $this->extra += (int) $effect['extraquestion'];
                } else {
                    $this->effect($effect);
                }
            }
        }
        $this->picks[$node] = $picked;
        $this->answered[$node] = true;
        if ($max > 1) {
            return $n['next'];
        }
        $target = $options[$picked[0]]['next'] ?? $n['next'];
        if ($target === $node) {
            return $node;
        }
        if ($this->extra > 0 && !empty($n['extra']) && empty($this->extraused[$node])) {
            $this->extra--;
            $this->extraused[$node] = true;
            return $node;
        }
        return $target;
    }

    /**
     * A use or a justify, as the choice it is. Using: each option is a thing of the backpack (`item`), there only if it
     * is carried; an option without a thing is always there. Justifying: the reasons for what was decided in `about`
     * (those with `for` only if one of those options was picked), two to mark by default, and evidence of the objective
     * of method of the mission if the node does not name another.
     *
     * @param array $n
     * @param string[]|null $picked For a justify, what was picked in `about` (null: as this play went).
     * @return array The node, as a choice.
     */
    public function as_choice(array $n, ?array $picked = null): array {
        if (($n['type'] ?? '') === 'use') {
            $n['options'] = array_map(fn($o) => isset($o['item']) && !isset($o['requires']) ?
                $o + ['requires' => ['item' => (string) $o['item']]] : $o, $n['options'] ?? []);
        } else if (($n['type'] ?? '') === 'justify') {
            $picked = $picked ?? $this->picks[$n['about'] ?? ''] ?? [];
            $n['options'] = array_values(array_filter($n['options'] ?? [], fn($o) => empty($o['for']) ||
                array_intersect((array) $o['for'], $picked)));
            $n['select'] = $n['select'] ?? ['min' => 2, 'max' => 2];
            $n['objective'] = $n['objective'] ?? $this->scene['method'] ?? null;
        }
        return $n;
    }

    /**
     * A find: the things to find on a picture, touched one by one; touching something that is not one of them says
     * why, once each. It counts as an answer: at the first try if nothing wrong was touched.
     *
     * @param string $node
     * @param array $n
     */
    private function find(string $node, array $n): void {
        $spots = [];
        foreach ($n['spots'] as $spot) {
            $spots[(string) $spot['id']] = $spot;
        }
        $wanted = array_keys(array_filter($spots, fn($s) => !empty($s['correct'])));
        $need = min(count($wanted), (int) ($n['find'] ?? count($wanted)));
        $found = [];
        $first = true;
        $saved = false;
        while (count($found) < $need) {
            $event = $this->take($node);
            $id = (string) ($event['spot'] ?? '');
            if (!isset($spots[$id]) || in_array($id, $found, true) || in_array($id, $this->mistaken[$node] ?? [], true)) {
                $this->fail('spot not available: ' . $id);
            }
            if (!empty($spots[$id]['correct'])) {
                $found[] = $id;
                foreach ($spots[$id]['effects'] ?? [] as $effect) {
                    $this->effect($effect);
                }
                continue;
            }
            $this->mistaken[$node][] = $id;
            if ($first) {
                $saved = $this->guard($event);
            }
            $first = false;
        }
        $this->picks[$node] = $found;
        $this->points += $first || $saved ? 6 : 3;
        $this->tally($n['objective'] ?? null, $first, $first ? ($this->helped($node) ? 'helped' : 'first') : 'after');
    }

    /**
     * A classify: each item available, until it is in its group.
     *
     * @param string $node
     * @param array $n
     */
    private function classify(string $node, array $n): void {
        $bins = array_map(fn($b) => $b['id'], $n['bins']);
        $once = ($n['retry'] ?? 'item') === 'none';
        $this->placed[$node] = [];
        // All the placements of the node, each item with its own in order: one after the other, or all at once and
        // then a second trip with those that were not in their place.
        $byitem = [];
        while ($this->events && ($this->events[0]['n'] ?? null) === $node) {
            $event = $this->take($node);
            if (!isset($event['item']) || !in_array($event['bin'] ?? null, $bins, true)) {
                $this->fail('expected an item in a group of ' . $node);
            }
            $byitem[(string) $event['item']][] = $event;
        }
        $known = [];
        foreach ($n['items'] as $item) {
            $known[(string) $item['id']] = true;
            if (!$this->tryable($item)) {
                // Locked, or left out by the aids: they could not try it, so it does not count against the objective.
                continue;
            }
            $first = true;
            $saved = false;
            $wrong = [];
            $mine = $byitem[(string) $item['id']] ?? [];
            // Tapping the same wrong group again does not count: each wrong group once, then the right one.
            for ($tries = 0; $tries <= 4 * count($bins); $tries++) {
                $event = array_shift($mine);
                if (!$event) {
                    $this->fail('expected ' . $item['id'] . ' in a group of ' . $node);
                }
                if ($event['bin'] !== $item['bin'] && !$once && in_array($event['bin'], $wrong, true)) {
                    continue;
                }
                if ($event['bin'] === $item['bin']) {
                    $this->points += $first || $saved ? 2 : 1;
                    $how = $first ? ($this->helped($node, (string) $item['id']) ? 'helped' : 'first') : 'after';
                    $this->tally($item['objective'] ?? $n['objective'] ?? null, $first, $how);
                    if ($first) {
                        $this->placed[$node][] = $item['id'];
                    }
                    foreach ($item['effects'] ?? [] as $effect) {
                        $this->effect($effect);
                    }
                    continue 2;
                }
                if ($once) {
                    $this->tally($item['objective'] ?? $n['objective'] ?? null, false);
                    continue 2;
                }
                $wrong[] = $event['bin'];
                if ($first) {
                    $saved = $this->guard($event);
                }
                $first = false;
            }
            $this->fail('too many tries for ' . $item['id']);
        }
        if (array_diff_key($byitem, $known)) {
            $this->fail('an item that is not in ' . $node);
        }
    }

    /**
     * A nest: find out by trying what the seed wants, and put each thing in its site: next to the seed (`seed`) if it is
     * alive, aside (`aside`) if not. Bringing a thing near the seed is free (it beats or stays cold), a few times only
     * (`probes`). Each thing has one clean try: in its site, it counts; in the wrong one, the Embrollo ties a knot on it
     * and it waits apart. A knot is undone going back to the thing, hearing why and choosing its site again; if that is
     * wrong too, the site is crossed out and the thing goes by itself to the right one: undone all the same. With the
     * aids of the first steps, the first mistake is only a warning of the creature, and the thing goes back to its place.
     * It ends with every living thing next to the seed; a knot on a thing that is not alive may stay. Where the first
     * plays go by the hand (`guided`), their tries are given on top of the others, and are not counted as spent.
     *
     * @param string $node
     * @param array $n items (id, alive, objective), probes (4), guided (0), objective.
     */
    private function nest(string $node, array $n): void {
        if (!empty($n['awaken'])) {
            $this->awaken($node, $n);
            return;
        }
        $items = [];
        foreach ($n['items'] ?? [] as $item) {
            $items[(string) $item['id']] = $item;
        }
        $probes = (int) ($n['probes'] ?? 4);
        $guided = max(0, (int) ($n['guided'] ?? 0));
        $probed = 0;
        $placed = [];
        $tied = [];
        $undone = [];
        $crossed = [];
        $warned = false;
        $right = fn($id, $to) => $to === (!empty($items[$id]['alive']) ? 'seed' : 'aside');
        while ($this->more($node)) {
            $event = $this->take($node);
            $id = (string) ($event['probe'] ?? $event['leave'] ?? $event['untangle'] ?? '');
            $to = (string) ($event['to'] ?? '');
            if (isset($event['untangle'])) {
                if (!isset($tied[$id]) || isset($undone[$id]) || !in_array($to, ['seed', 'aside'], true)) {
                    $this->fail('no knot to undo on ' . $id . ' in ' . $node);
                }
                // Right or wrong, the knot is undone: a wrong site is crossed out and the thing goes to the good one.
                if (!$right($id, $to)) {
                    $crossed[$id] = true;
                }
                $undone[$id] = true;
                $placed[$id] = true;
                continue;
            }
            if (!isset($items[$id]) || isset($placed[$id]) || isset($tied[$id])) {
                $this->fail('not a thing at hand in ' . $node);
            }
            if (isset($event['probe'])) {
                if (++$probed > $probes + $guided) {
                    $this->fail('no more tries in ' . $node);
                }
                continue;
            }
            if (!isset($event['leave']) || !in_array($to, ['seed', 'aside'], true)) {
                $this->fail('expected a try, a thing put in a site or a knot undone in ' . $node);
            }
            $objective = $items[$id]['objective'] ?? $n['objective'] ?? null;
            if ($right($id, $to)) {
                $placed[$id] = true;
                $this->points += 2;
                $this->tally($objective, true, $this->helped($node, $id) ? 'helped' : 'first');
                continue;
            }
            if ($this->aided && !$warned) {
                // The creature warns, and the thing goes back where it was.
                $warned = true;
                continue;
            }
            $tied[$id] = true;
            $this->tally($objective, false);
        }
        foreach ($items as $id => $item) {
            if (!empty($item['alive']) && !isset($placed[$id])) {
                $this->fail('the seed of ' . $node . ' cannot open yet');
            }
        }
        $this->knots[$node] = ['tied' => array_keys($tied), 'undone' => array_keys($undone), 'crossed' => array_keys($crossed),
            'probes' => max(0, $probed - $guided)];
    }

    /**
     * Someone hides: the student opens its trails in order, each with a clue (a trail may be for one role: each reads
     * the first one their way), and says who it is when they dare. A wrong name is crossed out and the being runs to
     * another bush: it is never lost. The fewer trails, the more the find shines: 2 gems with one trail and no name
     * crossed out, 1 with none crossed out, else none.
     *
     * @param string $node
     * @param array $n clues (id, requires), names (id), answer, objective.
     */
    private function hunt(string $node, array $n): void {
        // The trails this student can open, in order: those for their role, and those for everybody.
        $mine = array_filter($n['clues'] ?? [], fn($c) => $this->has($c['requires'] ?? null));
        $clues = array_values(array_map(fn($c) => (string) $c['id'], $mine));
        $names = array_map(fn($c) => (string) $c['id'], $n['names'] ?? []);
        $answer = (string) ($n['answer'] ?? '');
        $asked = 0;
        $crossed = [];
        $found = false;
        while (!$found) {
            $event = $this->take($node);
            if (isset($event['clue'])) {
                if ((string) $event['clue'] !== ($clues[$asked] ?? null)) {
                    $this->fail('not the next trail of ' . $node);
                }
                $asked++;
                continue;
            }
            $id = (string) ($event['guess'] ?? '');
            if (!$asked || !in_array($id, $names, true) || in_array($id, $crossed, true)) {
                $this->fail('not a name to say in ' . $node);
            }
            if ($id === $answer) {
                $found = true;
                continue;
            }
            $crossed[] = $id;
        }
        $objective = $n['objective'] ?? null;
        $this->tally($objective, !$crossed, $crossed ? 'after' : ($this->helped($node) ? 'helped' : 'first'));
        $gems = $asked <= 1 && !$crossed ? 2 : (!$crossed ? 1 : 0);
        if ($gems) {
            $this->effect(['gems' => $gems]);
        }
        $this->points += $crossed ? 2 : 4;
        $this->hunts[$node] = ['clues' => $asked, 'misses' => count($crossed)];
    }

    /**
     * The duel: the Embrollo reads the notebook where it changed a few words. Touching a line that is a lie makes it
     * lose a thread; touching a true one ties a knot in the lantern (with the aids, the first one is only a warning).
     * Catching every lie wins (`won`); as many knots as `lose` loses (`lost`), and the lantern lights all the same. A
     * rematch (`of`: the duel it goes on) keeps what was solved, reads what is left and cannot be lost: a true line
     * touched there only makes the Embrollo laugh.
     *
     * @param string $node
     * @param array $n lines (id, lie), lose (2), won, lost, of, objective.
     * @return string Next node.
     */
    private function duel(string $node, array $n): string {
        $of = isset($n['of']) ? (string) $n['of'] : null;
        if (!empty($n['proof']) || ($of !== null && !empty($this->scene['nodes'][$of]['proof']))) {
            return $this->proof($node, $n);
        }
        $before = $of !== null ? ($this->duels[$of] ?? null) : null;
        if ($of !== null && !$before) {
            $this->fail('a rematch of a duel not played: ' . $node);
        }
        $nodes = $this->scene['nodes'];
        $lines = [];
        foreach (($of !== null ? $nodes[$of]['lines'] : $n['lines']) ?? [] as $line) {
            $lines[(string) $line['id']] = !empty($line['lie']);
        }
        $touched = array_fill_keys($before['touched'] ?? [], true);
        $threads = (int) ($before['threads'] ?? 0);
        $knots = (int) ($before['knots'] ?? 0);
        $lies = count(array_filter($lines));
        $lose = $of !== null ? PHP_INT_MAX : max(1, (int) ($n['lose'] ?? 2));
        $tied = 0;
        $warned = false;
        $objective = $n['objective'] ?? ($of !== null ? ($nodes[$of]['objective'] ?? null) : null);
        while ($threads < $lies && $tied < $lose) {
            $event = $this->take($node);
            $id = (string) ($event['touch'] ?? '');
            if (!isset($lines[$id]) || isset($touched[$id])) {
                $this->fail('not a line to touch in ' . $node);
            }
            $touched[$id] = true;
            if ($lines[$id]) {
                $threads++;
                $this->points += 2;
                $this->tally($objective, true, $this->helped($node, $id) ? 'helped' : 'first');
                continue;
            }
            if ($of !== null || ($this->aided && !$warned)) {
                // In the rematch it only laughs; with the aids, the first true line touched is a warning.
                $warned = true;
                continue;
            }
            $tied++;
            $knots++;
            $this->tally($objective, false);
        }
        $won = $threads >= $lies;
        // Won in the rematch, the Embrollo takes its knots with it: the lantern is clean.
        $knots = $of !== null && $won ? 0 : $knots;
        $this->duels[$node] = ['won' => $won, 'threads' => $threads, 'knots' => $knots, 'touched' => array_keys($touched)];
        return (string) ($won ? $n['won'] : $n['lost']);
    }

    /**
     * A seed that does not wake (the Nest of the energy): the student tries the things of the place on it, one at a
     * time, in any order, and nothing punishes. What a thing `does`: water (it swells, but the nest floods and it gets no
     * air), air (only with the nest flooded: the water runs off and the seed breathes), warm (the frost goes); light,
     * soil and feed do nothing (it snores). It wakes once it has had water, warmth and air, with the nest drained.
     *
     * @param string $node
     * @param array $n items (id, does), objective.
     */
    private function awaken(string $node, array $n): void {
        $does = [];
        foreach ($n['items'] ?? [] as $item) {
            $does[(string) $item['id']] = (string) ($item['does'] ?? '');
        }
        $had = ['water' => false, 'air' => false, 'warm' => false];
        $flooded = false;
        $tried = [];
        $idle = [];
        while (!($had['water'] && $had['air'] && $had['warm'] && !$flooded)) {
            if (count($tried) >= 60) {
                $this->fail('too many tries in ' . $node);
            }
            $event = $this->take($node);
            $id = (string) ($event['try'] ?? '');
            if (!isset($does[$id])) {
                $this->fail('not a thing to try in ' . $node);
            }
            $what = $does[$id];
            if ($what === 'air' && !$flooded) {
                $this->fail('the edge opens only with the nest flooded in ' . $node);
            }
            $tried[] = $id;
            if ($what === 'water') {
                $had['water'] = true;
                $flooded = true;
            } else if ($what === 'air') {
                $had['air'] = true;
                $flooded = false;
            } else if ($what === 'warm') {
                $had['warm'] = true;
            } else if (!in_array($id, $idle, true)) {
                $idle[] = $id;
            }
        }
        // Trying is investigating: right at the first go if nothing that does nothing was tried.
        $this->tally($n['objective'] ?? null, !$idle, $idle ? 'after' : ($this->helped($node) ? 'helped' : 'first'));
        $this->points += $idle ? 3 : 4;
        $this->awakens[$node] = ['first' => $tried[0], 'tried' => $tried, 'idle' => $idle];
    }

    /**
     * The duel of proofs: the Embrollo says a lie, one of the claims of the node, and a thread crawls to the lantern; the
     * student touches the proof of the place that gives the lie (the moss on the bare rock, the pot left in the dark, the
     * stake): its thread goes back like a whip. The proof of another claim only trembles. The sack of the Embrollo, or
     * the thread that gets there (`late`), ties a knot (with the aids, the first one does not). Every claim given the lie
     * wins (`won`); as many knots as `lose` loses (`lost`), and the lantern lights all the same. A rematch (`of`) keeps
     * what was given the lie, plays what is left and cannot be lost.
     *
     * With `intruder` (El impostor, in the library): each claim is a case of three beings, one of them an intruder that
     * is not of the family the Embrollo says. The student first picks the intruder ({"pick": being}; another being of
     * the case only trembles), and then touches one of its two bubbles: its trait (`proof`) whips the thread back, how it
     * moves (`lie`, the Embrollo's way) ties a knot, as the thread that arrives does.
     *
     * @param string $node
     * @param array $n claims (id, proof; with intruder: beings, intruder, lie), decoy, intruder, lose (2), won, lost, of,
     *     objective.
     * @return string Next node.
     */
    private function proof(string $node, array $n): string {
        $of = isset($n['of']) ? (string) $n['of'] : null;
        $before = $of !== null ? ($this->duels[$of] ?? null) : null;
        if ($of !== null && !$before) {
            $this->fail('a rematch of a duel not played: ' . $node);
        }
        $base = $of !== null ? $this->scene['nodes'][$of] : $n;
        $claims = [];
        $cases = [];
        foreach ($base['claims'] ?? [] as $claim) {
            $claims[(string) $claim['id']] = (string) $claim['proof'];
            if (!empty($base['intruder'])) {
                $cases[(string) $claim['id']] = ['beings' => array_map('strval', (array) ($claim['beings'] ?? [])),
                    'intruder' => (string) ($claim['intruder'] ?? ''), 'lie' => (string) ($claim['lie'] ?? '')];
            }
        }
        $opened = [];
        $decoy = (string) ($base['decoy'] ?? '');
        $cut = array_fill_keys($before['touched'] ?? [], true);
        $threads = (int) ($before['threads'] ?? 0);
        $knots = (int) ($before['knots'] ?? 0);
        $lose = $of !== null ? PHP_INT_MAX : max(1, (int) ($n['lose'] ?? 2));
        $tied = 0;
        $warned = false;
        $tries = 0;
        $objective = $base['objective'] ?? null;
        while (count($cut) < count($claims) && $tied < $lose) {
            if (++$tries > 40) {
                $this->fail('too many tries in ' . $node);
            }
            $event = $this->take($node);
            $claim = (string) ($event['claim'] ?? '');
            if (!isset($claims[$claim]) || isset($cut[$claim])) {
                $this->fail('not a claim to answer in ' . $node);
            }
            if ($cases) {
                // El impostor: the intruder is picked first; another being of the case only trembles.
                if (array_key_exists('pick', $event)) {
                    $being = (string) $event['pick'];
                    if (!in_array($being, $cases[$claim]['beings'], true)) {
                        $this->fail('not a being of the case in ' . $node);
                    }
                    if ($being === $cases[$claim]['intruder']) {
                        $opened[$claim] = true;
                    }
                    continue;
                }
                $touch = (string) ($event['touch'] ?? '');
                if ($touch !== '' && empty($opened[$claim])) {
                    $this->fail('a bubble before its intruder in ' . $node);
                }
                if ($touch !== '' && $touch !== $claims[$claim] && $touch !== $cases[$claim]['lie']) {
                    $this->fail('not a bubble of the intruder in ' . $node);
                }
                if ($touch === $cases[$claim]['lie']) {
                    // How it moves: the Embrollo's way, a knot (as his sack in the proofs of the Claro).
                    $event = ['claim' => $claim, 'touch' => $decoy !== '' ? $decoy : '', 'late' => 1];
                }
            }
            $touch = (string) ($event['touch'] ?? '');
            if ($touch === $claims[$claim]) {
                $cut[$claim] = true;
                $threads++;
                $this->points += 2;
                $this->tally($objective, true, $this->helped($node, $claim) ? 'helped' : 'first');
                continue;
            }
            if ($touch !== '' && $touch !== $decoy) {
                if (!in_array($touch, $claims, true)) {
                    $this->fail('not a proof of the place in ' . $node);
                }
                // The proof of another claim: it trembles, and the thread goes on crawling.
                continue;
            }
            if ($touch === '' && empty($event['late'])) {
                $this->fail('neither a touch nor the thread arriving in ' . $node);
            }
            // The first one is a warning for everyone (the place says why); in the rematch it only laughs.
            if ($of !== null || !$warned) {
                $warned = true;
                continue;
            }
            $tied++;
            $knots++;
            $this->tally($objective, false);
        }
        $won = count($cut) >= count($claims);
        $knots = $of !== null && $won ? 0 : $knots;
        $this->duels[$node] = ['won' => $won, 'threads' => $threads, 'knots' => $knots, 'touched' => array_keys($cut)];
        return (string) ($won ? $n['won'] : $n['lost']);
    }

    /**
     * The rescue of a place: in each round a living being keeps still, quiet with fear, among things with no life that
     * move across the place. The creature may sniff any of them (it takes time, never a try), and the student dares to
     * say which one is alive: right, it is set free and stays in the place (a flag of the mission, `<flag>.<id>`, for the
     * rest of it); wrong, it hides. A round may also go by while the things cross (`gone`). A round whose being was set
     * free in an earlier play is not played again: the ones left wait. With `win` set free, of all the rounds, it ends in
     * `won`; with fewer, in `short`, which can be played again for those left. Nothing here gives gems.
     *
     * @param string $node
     * @param array $n rounds (id, things with id and alive, one alive), win (most of them), flag, won, short, objective.
     * @return string Next node.
     */
    private function rescue(string $node, array $n): string {
        $prefix = (string) ($n['flag'] ?? 'rescued');
        $rounds = array_values($n['rounds'] ?? []);
        $win = max(1, (int) ($n['win'] ?? intdiv(count($rounds), 2) + 1));
        $objective = $n['objective'] ?? null;
        $free = 0;
        $rescued = [];
        $missed = [];
        $gone = [];
        $smelt = 0;
        foreach ($rounds as $round) {
            $things = [];
            $alive = [];
            foreach ($round['things'] ?? [] as $thing) {
                $things[(string) $thing['id']] = !empty($thing['alive']);
                if (!empty($thing['alive'])) {
                    $alive[] = (string) $thing['id'];
                }
            }
            if (count($alive) !== 1) {
                $this->fail('a round of ' . $node . ' without one living being');
            }
            if (in_array($prefix . '.' . $alive[0], $this->flags, true)) {
                // Set free in an earlier play: it lives in the place already.
                $free++;
                continue;
            }
            $helped = false;
            while (true) {
                $event = $this->take($node);
                if (isset($event['smell'])) {
                    if (!isset($things[(string) $event['smell']])) {
                        $this->fail('nothing to sniff in ' . $node);
                    }
                    $smelt++;
                    $helped = true;
                    continue;
                }
                if (isset($event['gone'])) {
                    if ((string) $event['gone'] !== (string) ($round['id'] ?? '')) {
                        $this->fail('not the round of now in ' . $node);
                    }
                    $gone[] = $alive[0];
                    break;
                }
                $id = (string) ($event['dare'] ?? '');
                if (!isset($things[$id])) {
                    $this->fail('not a thing of the round in ' . $node);
                }
                if ($things[$id]) {
                    $rescued[] = $id;
                    $free++;
                    $this->points += 2;
                    $this->tally($objective, true, $helped ? 'helped' : 'first');
                    $this->effect(['flag' => $prefix . '.' . $id]);
                } else {
                    $missed[] = $id;
                    $this->tally($objective, false);
                }
                break;
            }
        }
        $won = $free >= $win;
        $this->rescues[$node] = ['rescued' => $rescued, 'missed' => $missed, 'gone' => $gone, 'smelt' => $smelt,
            'free' => $free, 'won' => $won];
        return (string) ($won ? $n['won'] : ($n['short'] ?? $n['won']));
    }

    /**
     * «Hoja a hoja»: the student grows an oak to three acorns, in real time, on a level of the node (sendero, ladera or
     * cumbre). Each play the browser sends is played again here from its log (growsim), with the seed this server gave
     * for the scene, the plays before it in the node (the k-th play has its own seed) and the help of the first level
     * after plays lost in a row; the browser does not say who won. The node goes on to `next` once a play is won; the
     * plays lost before it are kept too, and so are those played again after it, to better the mark. Before the first play, where the node has `bet`, the student may bet on how
     * much earth the oak will eat (0: much, 1: a little, 2: none): it is noted, never marked. With `acorns` (up to three
     * destinations), each acorn won leaves a flag, acorn.<destination>. `creaturecheers` is the client's: in the first
     * play the creature cheers instead of the druid.
     *
     * @param string $node
     * @param array $n level, next, bet, acorns, objective.
     * @return string Next node.
     */
    private function grow(string $node, array $n): string {
        $level = (string) ($n['level'] ?? '');
        if (!in_array($level, growsim::NAMES, true) || $this->growing === null) {
            $this->fail('no game to grow in ' . $node);
        }
        $lost = $this->growing['loss'];
        $games = [];
        $bet = null;
        $notes = [];
        $won = 0;
        // Until the first play won; after it, the plays the student wanted to play again in the same node («Otra»).
        while (!$won || ($this->events && ($this->events[0]['n'] ?? null) === $node)) {
            $event = $this->take($node);
            if (array_key_exists('bet', $event)) {
                if (empty($n['bet']) || $bet !== null || $games || !in_array($event['bet'], [0, 1, 2], true)) {
                    $this->fail('no bet now in ' . $node);
                }
                $bet = (int) $event['bet'];
                continue;
            }
            $play = $event['grow'] ?? null;
            $log = is_array($play) ? ($play['log'] ?? null) : null;
            if (!is_string($log) || strlen($log) > growsim::LOGMAX || count($games) >= grow::GAMESMAX) {
                $this->fail('not a play of ' . $node);
            }
            if ((int) ($play['v'] ?? 0) !== growsim::V || ($play['level'] ?? '') !== $level) {
                $this->fail('a play of another game in ' . $node);
            }
            $seed = (int) ($play['seed'] ?? 0);
            if (!($this->growing['sealed'])($seed, (string) ($play['seal'] ?? ''))) {
                $this->fail('a seed not given in ' . $node);
            }
            $steps = empty($play['steps']) ? 0 : 1;
            $ease = grow::ease($level, $lost);
            $state = growsim::replay($level, grow::seed($seed, count($games)), $log, ['ease' => $ease, 'steps' => $steps,
                'first' => $this->growing['first'] && !$games ? 1 : 0]);
            $games[] = growsim::result($state) + ['ease' => $ease, 'steps' => $steps];
            if (isset($play['notes']) && is_array($play['notes'])) {
                $notes = $play['notes'];
            }
            if ($state['over'] === 1) {
                $won = $won ?: count($games);
                $lost = 0;
            } else if (!$won) {
                $lost++;
            }
        }
        $this->points += 2;
        $this->tally($n['objective'] ?? null, true, $won === 1 ? 'first' : 'after');
        // Where each of the three acorns goes, where the node says (`acorns`: planted on the slope, on the crest, kept for
        // the garden…): a flag of the mission for each, acorn.<where>.
        foreach (array_slice(array_values((array) ($n['acorns'] ?? [])), 0, 3) as $where) {
            if (is_string($where) && preg_match('/^[a-z0-9-]{1,20}$/', $where)) {
                $this->effect(['flag' => 'acorn.' . $where]);
            }
        }
        $this->grows[$node] = ['level' => $level, 'games' => $games, 'bet' => $bet, 'notes' => $notes];
        return (string) $n['next'];
    }

    /**
     * «Sin parar»: the student takes the hummingbird from flower to flower through three days and their nights, on a
     * level of the node (prado, bosque or viento). Each play the browser sends is played again here from its log
     * (flysim), with the seed this server gave for the scene, the plays before it in the node (the k-th play has its own
     * seed) and the help after plays lost in a row on the level; the browser does not say who won. The node goes on to
     * `next` once a play is won; the plays lost before it are kept too, and so are those played again after it, to
     * better the mark. `creaturecheers` and `presented` are the client's: in the first play the creature cheers instead
     * of the druid, and the Embrollo's first line was said before the game.
     *
     * @param string $node
     * @param array $n level, next, objective.
     * @return string Next node.
     */
    private function fly(string $node, array $n): string {
        $level = (string) ($n['level'] ?? '');
        if (!in_array($level, flysim::NAMES, true) || $this->flying === null) {
            $this->fail('no game to fly in ' . $node);
        }
        $lost = (int) ($this->flying['loss'][$level] ?? 0);
        $games = [];
        $notes = [];
        $won = 0;
        // Until the first play won; after it, the plays the student wanted to play again in the same node.
        while (!$won || ($this->events && ($this->events[0]['n'] ?? null) === $node)) {
            $event = $this->take($node);
            $play = $event['fly'] ?? null;
            $log = is_array($play) ? ($play['log'] ?? null) : null;
            if (!is_string($log) || strlen($log) > flysim::LOGMAX || count($games) >= fly::GAMESMAX) {
                $this->fail('not a play of ' . $node);
            }
            if ((int) ($play['v'] ?? 0) !== flysim::V || ($play['level'] ?? '') !== $level) {
                $this->fail('a play of another game in ' . $node);
            }
            $seed = (int) ($play['seed'] ?? 0);
            if (!($this->flying['sealed'])($seed, (string) ($play['seal'] ?? ''))) {
                $this->fail('a seed not given in ' . $node);
            }
            $steps = empty($play['steps']) ? 0 : 1;
            $ease = fly::ease($lost);
            $state = flysim::replay($level, fly::seed($seed, count($games)), $log, ['ease' => $ease, 'steps' => $steps,
                'first' => $this->flying['first'] && !$games ? 1 : 0]);
            $games[] = flysim::result($state) + ['ease' => $ease, 'steps' => $steps];
            if (isset($play['notes']) && is_array($play['notes'])) {
                $notes = $play['notes'];
            }
            if ($state['won'] === 1) {
                $won = $won ?: count($games);
                $lost = 0;
            } else if (!$won) {
                $lost++;
            }
        }
        $this->points += 2;
        $this->tally($n['objective'] ?? null, true, $won === 1 ? 'first' : 'after');
        $this->flies[$node] = ['level' => $level, 'games' => $games, 'notes' => $notes];
        return (string) $n['next'];
    }

    /**
     * «A oscuras»: the bat hunts moths by its echo before dawn, on a level of the node (bosque, cueva or marana). Each
     * night the browser sends is played again here from its log (darksim), with the seed this server gave for the scene,
     * the nights before it in the node (the k-th has its own seed) and the help after nights lost in a row on the level;
     * the browser does not say who won. A level never won nor lost is played the first time (a gentler night). The node
     * goes on to `next` once a night is won; the nights lost before it are kept too, and so are those played again after
     * it, to better the mark.
     *
     * @param string $node
     * @param array $n level, next, objective.
     * @return string Next node.
     */
    private function dark(string $node, array $n): string {
        $level = (string) ($n['level'] ?? '');
        if (!in_array($level, darksim::NAMES, true) || $this->darking === null) {
            $this->fail('no night in ' . $node);
        }
        $lost = (int) ($this->darking['loss'][$level] ?? 0);
        $first = !$lost && !isset($this->darking['won'][$level]);
        $games = [];
        $notes = [];
        $won = 0;
        // Until the first night won; after it, the nights the student wanted to play again in the same node.
        while (!$won || ($this->events && ($this->events[0]['n'] ?? null) === $node)) {
            $event = $this->take($node);
            $play = $event['dark'] ?? null;
            $log = is_array($play) ? ($play['log'] ?? null) : null;
            if (!is_string($log) || strlen($log) > darksim::LOGMAX || count($games) >= dark::GAMESMAX) {
                $this->fail('not a night of ' . $node);
            }
            if ((int) ($play['v'] ?? 0) !== darksim::V || ($play['level'] ?? '') !== $level) {
                $this->fail('a night of another game in ' . $node);
            }
            $seed = (int) ($play['seed'] ?? 0);
            if (!($this->darking['sealed'])($seed, (string) ($play['seal'] ?? ''))) {
                $this->fail('a seed not given in ' . $node);
            }
            $steps = empty($play['steps']) ? 0 : 1;
            $ease = dark::ease($lost);
            $state = darksim::replay($level, dark::seed($seed, count($games)), $log, ['ease' => $ease, 'steps' => $steps,
                'first' => $first && !$games ? 1 : 0]);
            $games[] = darksim::result($state) + ['ease' => $ease, 'steps' => $steps];
            if (isset($play['notes']) && is_array($play['notes'])) {
                $notes = $play['notes'];
            }
            if ($state['won'] === 1) {
                $won = $won ?: count($games);
                $lost = 0;
            } else if (!$won) {
                $lost++;
            }
        }
        $this->points += 2;
        $this->tally($n['objective'] ?? null, true, $won === 1 ? 'first' : 'after');
        $this->darks[$node] = ['level' => $level, 'games' => $games, 'notes' => $notes];
        return (string) $n['next'];
    }

    /**
     * «Cinco mudas»: the caterpillar of a monarch eats, moults and hangs its chrysalis before the days run out, on a level
     * of the node (algodoncillo, avispas or cambiadas). Each game the browser sends is played again here from its log
     * (moltsim), with the seed this server gave for the scene, the games before it in the node (the k-th has its own
     * seed) and the help after games lost in a row on the level; the browser does not say who won. A level never won nor
     * lost is played the first time (a gentler game). The node goes on to `next` once a game is won; the games lost
     * before it are kept too, and so are those played again after it, to better the mark.
     *
     * @param string $node
     * @param array $n level, next, objective.
     * @return string Next node.
     */
    private function molt(string $node, array $n): string {
        $level = (string) ($n['level'] ?? '');
        if (!in_array($level, moltsim::NAMES, true) || $this->molting === null) {
            $this->fail('no game of moults in ' . $node);
        }
        $lost = (int) ($this->molting['loss'][$level] ?? 0);
        $first = !$lost && !isset($this->molting['won'][$level]);
        $games = [];
        $notes = [];
        $won = 0;
        // Until the first game won; after it, the games the student wanted to play again in the same node.
        while (!$won || ($this->events && ($this->events[0]['n'] ?? null) === $node)) {
            $event = $this->take($node);
            $play = $event['molt'] ?? null;
            $log = is_array($play) ? ($play['log'] ?? null) : null;
            if (!is_string($log) || strlen($log) > moltsim::LOGMAX || count($games) >= molt::GAMESMAX) {
                $this->fail('not a game of ' . $node);
            }
            if ((int) ($play['v'] ?? 0) !== moltsim::V || ($play['level'] ?? '') !== $level) {
                $this->fail('a game of another kind in ' . $node);
            }
            $seed = (int) ($play['seed'] ?? 0);
            if (!($this->molting['sealed'])($seed, (string) ($play['seal'] ?? ''))) {
                $this->fail('a seed not given in ' . $node);
            }
            $steps = empty($play['steps']) ? 0 : 1;
            $ease = molt::ease($lost);
            $state = moltsim::replay($level, molt::seed($seed, count($games)), $log, ['ease' => $ease, 'steps' => $steps,
                'first' => $first && !$games ? 1 : 0]);
            $games[] = moltsim::result($state) + ['ease' => $ease, 'steps' => $steps];
            if (isset($play['notes']) && is_array($play['notes'])) {
                $notes = $play['notes'];
            }
            if ($state['won'] === 1) {
                $won = $won ?: count($games);
                $lost = 0;
            } else if (!$won) {
                $lost++;
            }
        }
        $this->points += 2;
        $this->tally($n['objective'] ?? null, true, $won === 1 ? 'first' : 'after');
        $this->molts[$node] = ['level' => $level, 'games' => $games, 'notes' => $notes];
        return (string) $n['next'];
    }

    /**
     * «Eslabón»: the student ties again the arrows of the lake's food web that the Embrollo cuts, until the evening, on a
     * level of the node (charca, carrizal or fondo). Each day the browser sends is played again here from its log
     * (chainsim), with the seed this server gave for the scene, the days before it in the node (the k-th has its own
     * seed) and the help after days lost in a row on the level; the browser does not say who won nor whether the star was
     * kept. A level never won nor lost is played the first time (the practice cut, a gentler day). The node goes on to
     * `next` once a day is won; the days lost before it are kept too, and so are those played again after it, to win the
     * star.
     *
     * @param string $node
     * @param array $n level, next, objective.
     * @return string Next node.
     */
    private function pond(string $node, array $n): string {
        $level = (string) ($n['level'] ?? '');
        if (!in_array($level, chainsim::NAMES, true) || $this->ponding === null) {
            $this->fail('no game of links in ' . $node);
        }
        $lost = (int) ($this->ponding['loss'][$level] ?? 0);
        $first = !$lost && !isset($this->ponding['won'][$level]);
        $games = [];
        $notes = [];
        $won = 0;
        // Until the first day won; after it, the days the student wanted to play again in the same node.
        while (!$won || ($this->events && ($this->events[0]['n'] ?? null) === $node)) {
            $event = $this->take($node);
            $play = $event['pond'] ?? null;
            $log = is_array($play) ? ($play['log'] ?? null) : null;
            if (!is_string($log) || strlen($log) > chainsim::LOGMAX || count($games) >= pond::GAMESMAX) {
                $this->fail('not a day of ' . $node);
            }
            if ((int) ($play['v'] ?? 0) !== chainsim::V || ($play['level'] ?? '') !== $level) {
                $this->fail('a day of another kind in ' . $node);
            }
            $seed = (int) ($play['seed'] ?? 0);
            if (!($this->ponding['sealed'])($seed, (string) ($play['seal'] ?? ''))) {
                $this->fail('a seed not given in ' . $node);
            }
            $steps = empty($play['steps']) ? 0 : 1;
            $ease = pond::ease($lost);
            $state = chainsim::replay($level, pond::seed($seed, count($games)), $log, ['ease' => $ease, 'steps' => $steps,
                'first' => $first && !$games ? 1 : 0]);
            $games[] = chainsim::result($state) + ['star' => chainsim::star($state), 'ease' => $ease, 'steps' => $steps];
            if (isset($play['notes']) && is_array($play['notes'])) {
                $notes = $play['notes'];
            }
            if ($state['won'] === 1) {
                $won = $won ?: count($games);
                $lost = 0;
            } else if (!$won) {
                $lost++;
            }
        }
        $this->points += 2;
        $this->tally($n['objective'] ?? null, true, $won === 1 ? 'first' : 'after');
        $this->ponds[$node] = ['level' => $level, 'games' => $games, 'notes' => $notes];
        return (string) $n['next'];
    }

    /**
     * «Ojo de pájaro»: the student, a blue tit, feeds four nests with the moths that show on the bark, on a level of the
     * node (abedul, hollin or troncos), and the moths left have young like them. Each game the browser sends is played
     * again here from its log (pecksim), with the seed this server gave for the scene, the games before it in the node
     * (the k-th has its own seed) and the help after games lost in a row on the level; the browser does not say who won
     * nor whether the bet was right. A level never won nor lost is played the first time (gentler rations). The node goes
     * on to `next` once a game is won; the games lost before it are kept too, and so are those played again after it, to
     * win the star.
     *
     * @param string $node
     * @param array $n level, next, objective.
     * @return string Next node.
     */
    private function peck(string $node, array $n): string {
        $level = (string) ($n['level'] ?? '');
        if (!in_array($level, pecksim::NAMES, true) || $this->pecking === null) {
            $this->fail('no game of moths in ' . $node);
        }
        $lost = (int) ($this->pecking['loss'][$level] ?? 0);
        $first = !$lost && !isset($this->pecking['won'][$level]);
        $games = [];
        $notes = [];
        $won = 0;
        // Until the first game won; after it, the games the student wanted to play again in the same node.
        while (!$won || ($this->events && ($this->events[0]['n'] ?? null) === $node)) {
            $event = $this->take($node);
            $play = $event['peck'] ?? null;
            $log = is_array($play) ? ($play['log'] ?? null) : null;
            if (!is_string($log) || strlen($log) > pecksim::LOGMAX || count($games) >= peck::GAMESMAX) {
                $this->fail('not a game of ' . $node);
            }
            if ((int) ($play['v'] ?? 0) !== pecksim::V || ($play['level'] ?? '') !== $level) {
                $this->fail('a game of another kind in ' . $node);
            }
            $seed = (int) ($play['seed'] ?? 0);
            if (!($this->pecking['sealed'])($seed, (string) ($play['seal'] ?? ''))) {
                $this->fail('a seed not given in ' . $node);
            }
            $steps = empty($play['steps']) ? 0 : 1;
            $ease = peck::ease($lost);
            $state = pecksim::replay($level, peck::seed($seed, count($games)), $log, ['ease' => $ease, 'steps' => $steps,
                'first' => $first && !$games ? 1 : 0]);
            $games[] = pecksim::result($state) + ['star' => pecksim::star($state), 'ease' => $ease, 'steps' => $steps];
            if (isset($play['notes']) && is_array($play['notes'])) {
                $notes = $play['notes'];
            }
            if ($state['won'] === 1) {
                $won = $won ?: count($games);
                $lost = 0;
            } else if (!$won) {
                $lost++;
            }
        }
        $this->points += 2;
        $this->tally($n['objective'] ?? null, true, $won === 1 ? 'first' : 'after');
        $this->pecks[$node] = ['level' => $level, 'games' => $games, 'notes' => $notes];
        return (string) $n['next'];
    }

    /**
     * «Estantes revueltos»: the student drops each being of a sack next to its kin, in a room of the library of the node
     * (sala, sotano or atico). Each play the browser sends is played again here from its log (shelfsim), with the seed
     * this server gave for the scene, the plays before it in the node (the k-th play has its own seed) and the help of
     * the big room after plays lost in a row; the browser does not say who won. «Sin prisa» (calm) is the student's
     * setting and goes with the play. The node goes on to `next` once a play is won; the plays lost before it are kept
     * too, and so are those played again after it, to better the mark. `creaturecheers` is the client's: in the first
     * play the creature cheers the chains instead of the druid.
     *
     * @param string $node
     * @param array $n level, next, objective.
     * @return string Next node.
     */
    private function shelf(string $node, array $n): string {
        $level = (string) ($n['level'] ?? '');
        if (!in_array($level, shelfsim::NAMES, true) || $this->shelving === null) {
            $this->fail('no game of shelves in ' . $node);
        }
        $lost = $this->shelving['loss'];
        $games = [];
        $notes = [];
        $won = 0;
        while (!$won || ($this->events && ($this->events[0]['n'] ?? null) === $node)) {
            $event = $this->take($node);
            $play = $event['shelf'] ?? null;
            $log = is_array($play) ? ($play['log'] ?? null) : null;
            if (!is_string($log) || strlen($log) > shelfsim::LOGMAX || count($games) >= shelf::GAMESMAX) {
                $this->fail('not a play of ' . $node);
            }
            if ((int) ($play['v'] ?? 0) !== shelfsim::V || ($play['level'] ?? '') !== $level) {
                $this->fail('a play of another game in ' . $node);
            }
            $seed = (int) ($play['seed'] ?? 0);
            if (!($this->shelving['sealed'])($seed, (string) ($play['seal'] ?? ''))) {
                $this->fail('a seed not given in ' . $node);
            }
            $calm = empty($play['calm']) ? 0 : 1;
            $ease = shelf::ease($level, $lost);
            $result = shelfsim::replay($level, shelf::seed($seed, count($games)), $log, ['ease' => $ease, 'calm' => $calm]);
            $games[] = $result + ['ease' => $ease, 'calm' => $calm];
            if (isset($play['notes']) && is_array($play['notes'])) {
                $notes = $play['notes'];
            }
            if ($result['won'] === 1) {
                $won = $won ?: count($games);
                $lost = 0;
            } else if (!$won) {
                $lost++;
            }
        }
        $this->points += 2;
        $this->tally($n['objective'] ?? null, true, $won === 1 ? 'first' : 'after');
        $this->shelves[$node] = ['level' => $level, 'games' => $games, 'notes' => $notes];
        return (string) $n['next'];
    }

    /**
     * Tending a being: the student gives it some of the things at hand and days go by; what they gave makes a state of
     * the being, the first of its states whose condition holds. They may try another round, changing something, up to
     * the rounds of the node; it goes on after a good state, after the last round, or when they go on. Each round counts
     * as an answer: right the first time, or after the consequence.
     *
     * @param string $node
     * @param array $n
     * @return string Next node.
     */
    private function tend(string $node, array $n): string {
        $items = [];
        foreach ($n['items'] ?? [] as $item) {
            $items[(string) $item['id']] = $item;
        }
        $give = max(1, (int) ($n['give'] ?? 1));
        $rounds = max(1, (int) ($n['rounds'] ?? 1));
        $seen = [];
        for ($round = 0; $round < $rounds; $round++) {
            if ($round > 0 && !$this->more($node)) {
                break;
            }
            $event = $this->take($node);
            $raw = (array) ($event['give'] ?? []);
            $given = array_values(array_unique(array_map('strval', $raw)));
            if (count($given) !== $give || count($given) !== count($raw)) {
                $this->fail('wrong number of things given in ' . $node);
            }
            foreach ($given as $id) {
                if (!isset($items[$id]) || !$this->has($items[$id]['requires'] ?? null)) {
                    $this->fail('thing not available: ' . $id);
                }
            }
            $state = self::tend_state($n, $given);
            if (!$state) {
                $this->fail('no state of ' . $node . ' for what was given');
            }
            $ok = !empty($state['correct']);
            $this->picks[$node] = $given;
            sort($given);
            $again = in_array(implode(',', $given), $seen, true);
            $seen[] = implode(',', $given);
            $how = $ok ? ($round === 0 ? ($this->helped($node) ? 'helped' : 'first') : 'after') : ($again ? 'twice' : '');
            $this->tally($state['objective'] ?? $n['objective'] ?? null, $ok, $how);
            $this->points += $round === 0 ? (int) ($state['points'] ?? ($ok ? 3 : 0)) : 0;
            foreach ($state['effects'] ?? [] as $effect) {
                $this->effect($effect);
            }
            if ($ok) {
                return $state['next'] ?? $n['next'];
            }
        }
        return $n['next'];
    }

    /**
     * The state of a being tended with some things: the first whose condition holds (all of them given, any of them
     * given, none of them given); one without a condition holds always.
     *
     * @param array $n The tend node.
     * @param string[] $given
     * @return array|null
     */
    public static function tend_state(array $n, array $given): ?array {
        foreach ($n['states'] ?? [] as $state) {
            $when = $state['when'] ?? [];
            $any = array_map('strval', (array) ($when['any'] ?? []));
            if (
                array_diff(array_map('strval', (array) ($when['all'] ?? [])), $given)
                || ($any && !array_intersect($any, $given))
                || array_intersect(array_map('strval', (array) ($when['none'] ?? [])), $given)
            ) {
                continue;
            }
            return $state;
        }
        return null;
    }

    /**
     * Whether the next event is for this node (hints, looks and sniffs of it included).
     *
     * @param string $node
     * @return bool
     */
    private function more(string $node): bool {
        return isset($this->events[0]) && is_array($this->events[0]) && ($this->events[0]['n'] ?? null) === $node;
    }

    /**
     * An order: each step until it is the one that comes.
     *
     * @param string $node
     * @param array $n
     */
    private function order(string $node, array $n): void {
        $steps = array_map(fn($s) => $s['id'], $n['steps']);
        $built = 0;
        $first = true;
        $saved = false;
        $tries = 0;
        while ($built < count($steps)) {
            if (++$tries > count($steps) * count($steps)) {
                $this->fail('too many tries in ' . $node);
            }
            $event = $this->take($node);
            $step = $event['step'] ?? null;
            if (!in_array($step, array_slice($steps, $built), true)) {
                $this->fail('step not available: ' . $step);
            }
            if ($step === $steps[$built]) {
                $built++;
            } else {
                if ($first) {
                    $saved = $this->guard($event);
                }
                $first = false;
            }
        }
        $this->points += $first || $saved ? 6 : 3;
        $this->tally($n['objective'] ?? null, $first, $first ? ($this->helped($node) ? 'helped' : 'first') : 'after');
    }

    /**
     * The next event, which has to be for this node.
     *
     * @param string $node
     * @return array
     */
    private function take(string $node): array {
        $event = array_shift($this->events);
        // The hints opened and what was looked at before answering: each one of the node, once.
        $aside = fn($e) => is_array($e) && (isset($e['hint']) || isset($e['look']) || isset($e['sniff']) || isset($e['verb']));
        while ($aside($event)) {
            if (isset($event['verb'])) {
                $this->verb($node, $event);
                $event = array_shift($this->events);
                continue;
            }
            if (isset($event['look'])) {
                $this->look($node, $event);
                $event = array_shift($this->events);
                continue;
            }
            if (isset($event['sniff'])) {
                $this->sniff($node, $event);
                $event = array_shift($this->events);
                continue;
            }
            $hints = $this->scene['nodes'][$node]['hints'] ?? [];
            $index = (int) $event['hint'];
            if (($event['n'] ?? null) !== $node || !isset($hints[$index]) || isset($this->hints[$node][$index])) {
                $this->fail('hint not available in ' . $node);
            }
            // The help that comes by itself, when the student stays still, opens the first note of a node free.
            if (!empty($event['idle'])) {
                if ($index !== 0 || !empty($this->hints[$node])) {
                    $this->fail('hint not available in ' . $node);
                }
                $this->idle[$node] = true;
            }
            $this->hints[$node][$index] = true;
            $event = array_shift($this->events);
        }
        if (!is_array($event) || ($event['n'] ?? null) !== $node) {
            $this->fail('expected an event for ' . $node);
        }
        return $event;
    }

    /**
     * Looking at an option, an item or a step of the node with its tool (the lens, or the net or the lantern if they are
     * carried): once each.
     *
     * @param string $node
     * @param array $event
     */
    private function look(string $node, array $event): void {
        $n = $this->scene['nodes'][$node];
        $id = (string) $event['look'];
        $found = null;
        foreach (array_merge($n['options'] ?? [], $n['items'] ?? [], $n['steps'] ?? []) as $thing) {
            if ((string) ($thing['id'] ?? '') === $id && !empty($thing['look'])) {
                $found = $thing;
            }
        }
        $tool = is_array($found['look'] ?? null) ? (string) ($found['look']['tool'] ?? 'lens') : 'lens';
        $needs = self::TOOLS[$tool] ?? null;
        $carried = $needs === '' || ($needs !== null && $this->has(['item' => $needs]));
        if (($event['n'] ?? null) !== $node || !$found || !$carried || isset($this->looks[$node][$id])) {
            $this->fail('nothing to look at in ' . $node);
        }
        $this->looks[$node][$id] = true;
    }

    /**
     * A thing of the node looked at with the way of looking of the student's role, in the place of the scene: what it
     * finds is a clue of the role for that thing, so it counts as help for it, as the lens does, but it costs no breath:
     * it is how that role plays. Once each, and only what the scene has a clue of for that role.
     *
     * @param string $node
     * @param array $event
     */
    private function verb(string $node, array $event): void {
        $id = (string) $event['verb'];
        $clues = $this->scene['adventure']['nodes'][$node]['verbs'][$this->role] ?? null;
        if (($event['n'] ?? null) !== $node || !is_array($clues) || !isset($clues[$id]) || isset($this->verbs[$node][$id])) {
            $this->fail('nothing to look at in ' . $node);
        }
        $this->verbs[$node][$id] = true;
    }

    /**
     * The creature of the student sniffs a choice before it is answered: it strikes out one option that is clearly not
     * it. Once a play, only with the creature hatched, and only where the scene lets it.
     *
     * @param string $node
     * @param array $event
     */
    private function sniff(string $node, array $event): void {
        $struck = ($this->scene['sniff'] ?? true) ? self::sniffs($this->scene['nodes'][$node]) : null;
        if (($event['n'] ?? null) !== $node || $struck === null || $this->sniffed || !$this->has(['item' => 'creature'])) {
            $this->fail('nothing to sniff in ' . $node);
        }
        $this->sniffed[$node] = $struck;
    }

    /**
     * The option the creature strikes out in a choice: the first one the scene marks as clearly not it (obvious), or
     * else the last that is not right. Only in a question of one answer with three options or more that has a right one;
     * never in a decision without a right answer. The client strikes out the same one.
     *
     * @param array $n The node.
     * @return string|null The option, or null if the creature cannot sniff here.
     */
    public static function sniffs(array $n): ?string {
        if (($n['type'] ?? '') === 'choice' && !empty($n['sniff_wrong']['option'])) {
            // Where its scent goes wrong (the feather smells of bird), it points at that option instead of striking one.
            return (string) $n['sniff_wrong']['option'];
        }
        $options = $n['options'] ?? [];
        $one = ($n['type'] ?? '') === 'choice' && empty($n['dilemma']) && (int) ($n['select']['max'] ?? 1) === 1;
        if (!$one || count($options) < 3) {
            return null;
        }
        $wrong = array_values(array_filter($options, fn($o) => ($o['correct'] ?? null) === false && empty($o['requires'])));
        if (!$wrong) {
            return null;
        }
        $obvious = array_values(array_filter($wrong, fn($o) => !empty($o['obvious'])));
        return (string) ($obvious ? $obvious[0]['id'] : end($wrong)['id']);
    }

    /**
     * Looking before deciding, and then deciding well at the first try, is working as a scientist does: evidence for the
     * objective of method of the scene (`method`), once for each node.
     *
     * @param string $node
     * @param array $before The objectives before the node.
     */
    private function method(string $node, array $before): void {
        $objective = $this->scene['method'] ?? null;
        // Only the first time the node is answered: what comes back to it is not a first try.
        if (!$objective || isset($this->methods[$node])) {
            return;
        }
        $this->methods[$node] = false;
        if (empty($this->looks[$node]) && empty($this->verbs[$node])) {
            return;
        }
        $ok = 0;
        $total = 0;
        foreach ($this->objectives as $code => $o) {
            $ok += $o['ok'] - ($before[$code]['ok'] ?? 0);
            $total += $o['total'] - ($before[$code]['total'] ?? 0);
        }
        if ($total > 0 && $ok === $total) {
            $this->tally((string) $objective, true);
        }
    }

    /**
     * An effect won on the way: a flag counts at once for the rest of the play.
     *
     * @param array $effect
     */
    private function effect(array $effect): void {
        if (isset($effect['unflag'])) {
            $this->flags = array_values(array_diff($this->flags, [(string) $effect['unflag']]));
        }
        if (isset($effect['flag'])) {
            $this->flags[] = (string) $effect['flag'];
        }
        $this->inline[] = $effect;
    }

    /**
     * A mistake: the protector's shield stops the points it would cost, once a play (twice with «Long shield»); with
     * «Team guard», the first mistake of each one who decides.
     *
     * @param array $event The event of the mistake.
     * @return bool The shield stopped it.
     */
    private function guard(array $event): bool {
        $by = (int) ($event['by'] ?? 0);
        if ($by && !empty($this->guards[$by])) {
            $this->guards[$by] = 0;
        } else if ($this->shields > 0) {
            $this->shields--;
        } else {
            return false;
        }
        $this->shielded = true;
        return true;
    }

    /**
     * Counts an answer for an objective, and how it came.
     *
     * @param string|null $objective
     * @param bool $ok
     * @param string $how One of HOW, or empty.
     */
    private function tally(?string $objective, bool $ok, string $how = ''): void {
        if (!$objective) {
            return;
        }
        $this->objectives[$objective] = $this->objectives[$objective] ?? ['ok' => 0, 'total' => 0];
        $this->objectives[$objective]['total']++;
        if ($ok) {
            $this->objectives[$objective]['ok']++;
        }
        if ($how !== '') {
            $this->objectives[$objective][$how] = ($this->objectives[$objective][$how] ?? 0) + 1;
        }
    }

    /**
     * Whether the student had help in a node before answering: a hint, the creature sniffing, or a look with their
     * tool (at that item, if one is said; at anything of the node, if not).
     *
     * @param string $node
     * @param string $thing
     * @return bool
     */
    private function helped(string $node, string $thing = ''): bool {
        return !empty($this->hints[$node]) || isset($this->sniffed[$node]) ||
            ($thing !== '' ? isset($this->looks[$node][$thing]) || isset($this->verbs[$node][$thing]) :
            !empty($this->looks[$node]) || !empty($this->verbs[$node]));
    }

    /**
     * Stops: what the client sent does not fit the scene.
     *
     * @param string $why
     */
    private function fail(string $why): never {
        throw new \moodle_exception('invalidscenepath', 'local_oksigeniatesape', '', null, $why);
    }
}
