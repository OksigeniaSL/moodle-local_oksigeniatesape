/**
 * chainsim: the rules of «Eslabón» and nothing else. No Phaser, no DOM, no clock, no Math.random.
 *
 * The lake's beings are joined by arrows that mean «is food of»: each points from the food to the one that eats it, and
 * energy goes along it. The producers take theirs from the sun. Each being has its strength, a ring from 0 to 1000: an
 * eater fills it through the arrows that reach it and spends it living; a food loses some for each eater that eats it.
 * The Embrollo cuts arrows (and turns some round, so that they point to the food and carry nothing), and a being whose
 * strength runs out leaves the lake: those that ate it notice, and so do some that never touched it (without the water
 * fleas the algae fill the water and darken the plants at the bottom). The child ties arrows again, dragging from the
 * food to the one that eats it, and turns round the ones that point the wrong way. A being with two foods keeps one
 * when the Embrollo cuts the other: a web holds more than a chain. In the third place the mud's decomposers eat the
 * remains of all and give the plants back what they need.
 *
 * - Whole numbers only. One step is a twentieth of a second.
 * - The same seed gives the same Embrollo; the same seed and the same touches give the same day, here and in PHP.
 * - Written to be ported line by line to classes/local/chainsim.php: plain arrays, idiv(), the 31-bit generator of
 *   rnd(), no closures over state, no floats.
 *
 *   var c = ChainSim.course('charca', seed);
 *   var s = ChainSim.start('charca', c, {first: 1, ease: 0, steps: 0});
 *   ChainSim.step(s, [['t', 1, 2]], c);   // one step with what was done in it: tie being 1 to being 2
 *   ChainSim.replay('charca', seed, log, opts) // what the server does with the log
 */
(function(root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ChainSim = factory();
  }
})(this, function() {
  'use strict';

  /** The version of the rules: it changes when a rule or a number does. */
  var V = 5;

  function idiv(a, b) {
    return (a - a % b) / b;
  }

  function rnd(x) {
    return (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
  }

  /** Steps a second. */
  var TPS = 20;
  /** A full ring. */
  var CAP = 1000;
  /** What a producer takes from the sun each step; without the mud's nutrients, or darkened, nothing: a plant needs
   *  the sun and what the mud gives back. */
  var SUN = 9, SUNLOW = 0;
  /** What an eater takes through each arrow each step, and what the food loses to each eater. */
  var FEED = 10, EATEN = 2;
  /** What the mud takes from each arrow of remains each step. */
  var REMAINS = 6;
  /** What living spends each step, by tier (the mud is tier 1). */
  var BURN = [0, 3, 4, 5];
  /** Steps of warning before the Embrollo cuts or turns an arrow. */
  var WARN = 30;
  /** Algae full and uneaten this many steps fill the water (bloom); eaten this many, it clears. */
  var BLOOMT = 100, CLEART = 60;
  /** Below this a being is hungry (it says so once, until it is over AGAIN). */
  var HUNGRY = 350, AGAIN = 500;
  /** In «Sin prisa», the Embrollo's least breather after he has waited for everyone to be fed again. */
  var BREATHER = 40;
  /** A touch on the Embrollo while he warns holds his cut back this many steps, once a cut. */
  var HOLD = 10;
  /** Strength at the start: producers, the rest. */
  var START_P = 800, START_C = 700;

  /**
   * The three places. Each being: [code, kind, tier, x, y, foods (codes), role]. Kind p (producer), c (consumer), d
   * (decomposer, the mud); the role of a producer is agua (algae floating in the water, they bloom) or fondo (the plants
   * at the bottom, darkened by a bloom). Positions in pixels of the 1440 × 810 scene. links: the arrows at the start,
   * [food, eater]. miss: beings that may be missing at the end of the day and still win. g0, g1: steps between the
   * Embrollo's moves at the start and at the end of the day. flips: from which step he also turns arrows round (-1,
   * never). doble: from which step every other cut takes two arrows at once (-1, never). fray: steps a cut arrow
   * cannot be tied again if its eater has another food in the lake (0, never): a being with two foods holds a cut.
   */
  var LEVELS = {
    charca: {
      day: 1000, miss: 0, g0: 170, g1: 100, flips: 300, doble: 450, calm: 7,
      beings: [
        ['algas', 'p', 0, 430, 600, [], 'agua'],
        ['pulga', 'c', 1, 690, 480, ['algas'], ''],
        ['alevin', 'c', 2, 960, 370, ['pulga'], ''],
        ['garza', 'c', 3, 1210, 250, ['alevin'], '']
      ],
      links: [['algas', 'pulga'], ['pulga', 'alevin'], ['alevin', 'garza']]
    },
    carrizal: {
      day: 1500, miss: 1, g0: 150, g1: 75, flips: 400, doble: 900, fray: 200,
      beings: [
        ['algas', 'p', 0, 300, 610, [], 'agua'],
        ['ovas', 'p', 0, 1110, 610, [], 'fondo'],
        ['pulga', 'c', 1, 230, 400, ['algas'], ''],
        ['caracol', 'c', 1, 1300, 480, ['ovas', 'algas'], ''],
        ['renacuajo', 'c', 1, 700, 560, ['algas', 'ovas'], ''],
        ['alevin', 'c', 2, 470, 290, ['pulga', 'larva'], ''],
        ['larva', 'c', 2, 900, 360, ['pulga', 'renacuajo'], ''],
        ['garza', 'c', 3, 1110, 220, ['alevin', 'renacuajo'], '']
      ],
      links: [['algas', 'pulga'], ['ovas', 'caracol'], ['algas', 'renacuajo'], ['pulga', 'alevin'],
        ['renacuajo', 'larva'], ['alevin', 'garza']]
    },
    fondo: {
      day: 1500, miss: 1, g0: 150, g1: 75, flips: 600, doble: 900,
      beings: [
        ['algas', 'p', 0, 330, 600, [], 'agua'],
        ['ovas', 'p', 0, 1110, 600, [], 'fondo'],
        ['pulga', 'c', 1, 250, 380, ['algas'], ''],
        ['caracol', 'c', 1, 1280, 400, ['ovas', 'algas'], ''],
        ['alevin', 'c', 2, 560, 300, ['pulga'], ''],
        ['garza', 'c', 3, 1000, 300, ['alevin'], ''],
        ['cieno', 'd', 1, 720, 630, [], '']
      ],
      links: [['algas', 'pulga'], ['ovas', 'caracol'], ['pulga', 'alevin'], ['alevin', 'garza'],
        ['garza', 'cieno'], ['caracol', 'cieno'], ['cieno', 'algas'], ['cieno', 'ovas']]
    }
  };

  /** Pulls a number from 0 to n - 1 off the generator in g (an object with r). */
  function pick(g, n) {
    g.r = rnd(g.r);
    return idiv(g.r, 256) % n;
  }

  /** The index of a being by its code, or -1. */
  function find(c, code) {
    for (var i = 0; i < c.beings.length; i++) {
      if (c.beings[i].code === code) {
        return i;
      }
    }
    return -1;
  }

  /** The lake of a place: its beings (with their foods as indices) and the arrows at the start. */
  function course(level, seed) {
    var cfg = LEVELS[level];
    var c = {level: level, seed: seed, beings: [], links: [], decomposer: -1};
    var i, k;
    for (i = 0; i < cfg.beings.length; i++) {
      var b = cfg.beings[i];
      c.beings.push({code: b[0], k: b[1], tier: b[2], x: b[3], y: b[4], foods: [], role: b[6]});
      if (b[1] === 'd') {
        c.decomposer = i;
      }
    }
    for (i = 0; i < cfg.beings.length; i++) {
      for (k = 0; k < cfg.beings[i][5].length; k++) {
        c.beings[i].foods.push(find(c, cfg.beings[i][5][k]));
      }
    }
    for (i = 0; i < cfg.links.length; i++) {
      c.links.push([find(c, cfg.links[i][0]), find(c, cfg.links[i][1])]);
    }
    return c;
  }

  /**
   * What an arrow from a to b would be: f (a is food of b), r (the remains of a are food of the mud b), n (the mud a
   * gives the plant b what it needs), or '' (it is not an arrow of this lake).
   */
  function kindOf(c, a, b) {
    if (a < 0 || b < 0 || a === b || a >= c.beings.length || b >= c.beings.length) {
      return '';
    }
    var ba = c.beings[a], bb = c.beings[b];
    if (bb.k === 'c' && bb.foods.indexOf(a) >= 0) {
      return 'f';
    }
    if (bb.k === 'd' && ba.k !== 'd') {
      return 'r';
    }
    if (ba.k === 'd' && bb.k === 'p') {
      return 'n';
    }
    return '';
  }

  /**
   * opts: first (1 the first time this place is played: the Embrollo starts later, and on a known arrow), ease (0, 1
   * after a loss: slower; 2 after two: no being leaves), steps (1, «Sin prisa»: the Embrollo waits until every being has
   * something to eat before his next move; the page also runs the lake slower).
   */
  function start(level, c, opts) {
    var cfg = LEVELS[level];
    var s = {
      level: level, t: 0, r: (c.seed ^ 0x5bd1e995) & 0x7fffffff, over: 0, won: 0, started: 0,
      first: opts.first ? 1 : 0, ease: opts.ease ? Math.min(2, opts.ease | 0) : 0, steps: opts.steps ? 1 : 0,
      e: [], gone: [], hung: [], links: [], warnk: -1, warnk2: -1, warnmode: '', warnuntil: 0, warnhit: 0, acts: 0,
      nextcut: 0, nextk: -1, practice: 0, scares: 0,
      bloom: 0, bloomc: 0, clearc: 0, blooms: 0, missing: 0,
      cuts: 0, flips: 0, ties: 0, news: 0, reverses: 0, wrongs: 0, fixes: 0, frays: 0, goneties: 0, noticed: 0, reds: 0,
      lost: [], ev: []
    };
    var i;
    pick(s, 7);
    for (i = 0; i < c.beings.length; i++) {
      s.e.push(c.beings[i].k === 'p' ? START_P : START_C);
      s.gone.push(0);
      s.hung.push(0);
    }
    for (i = 0; i < c.links.length; i++) {
      s.links.push([c.links[i][0], c.links[i][1], kindOf(c, c.links[i][0], c.links[i][1]), 1]);
    }
    s.nextcut = s.first ? 120 : 70;
    if (s.ease) {
      s.nextcut += 40;
    }
    return s;
  }

  /** Whether the lake waits: before the first thing done, and during the first day's practice cut (from the cut until
   *  the child ties that arrow again, nothing is spent and the day stands still: the hand is teaching). */
  function waiting(s) {
    return !s.over && (!s.started || s.practice > 0);
  }

  /** Steps until the Embrollo's next move, at step t: from g0 at the start of the day to g1 at its end. */
  function gap(s, t) {
    var cfg = LEVELS[s.level];
    var g = cfg.g0 - idiv((cfg.g0 - cfg.g1) * Math.min(t, cfg.day), cfg.day);
    if (s.ease) {
      g = idiv(g * 7, 5);
    } else if (s.first && cfg.calm) {
      // The first time at the place of the path, the Embrollo goes slower (calm, in fifths).
      g = idiv(g * cfg.calm, 5);
    }
    return g;
  }

  /** The index of the arrow from a to b, or -1. */
  function linkOf(s, a, b) {
    for (var k = 0; k < s.links.length; k++) {
      if (s.links[k][0] === a && s.links[k][1] === b) {
        return k;
      }
    }
    return -1;
  }

  /** How many arrows of food reach the being i alive (from a being still in the lake). */
  function fed(s, i) {
    var n = 0;
    for (var k = 0; k < s.links.length; k++) {
      var l = s.links[k];
      if (l[1] === i && l[3] === 1 && l[2] === 'f' && !s.gone[l[0]]) {
        n++;
      }
    }
    return n;
  }

  /** Whether the plant i gets what it needs from the mud (always, where there is no mud). */
  function nourished(s, c, i) {
    if (c.decomposer < 0) {
      return 1;
    }
    for (var k = 0; k < s.links.length; k++) {
      var l = s.links[k];
      if (l[1] === i && l[3] === 1 && l[2] === 'n' && !s.gone[l[0]]) {
        return 1;
      }
    }
    return 0;
  }

  /** Whether some being has nothing to eat now: an eater without arrows of food, the mud without remains, a plant
   *  without the mud (where there is mud). In «Sin prisa» the Embrollo waits until nobody does. */
  function needs(s, c) {
    for (var i = 0; i < c.beings.length; i++) {
      var b = c.beings[i];
      if (s.gone[i]) {
        continue;
      }
      if (b.k === 'c' && !fed(s, i)) {
        return 1;
      }
      if (b.k === 'd' || (b.k === 'p' && c.decomposer >= 0 && !s.gone[c.decomposer])) {
        var kind = b.k === 'd' ? 'r' : 'n', has = 0;
        for (var k = 0; k < s.links.length; k++) {
          var l = s.links[k];
          if (l[1] === i && l[2] === kind && l[3] === 1 && !s.gone[l[0]]) {
            has = 1;
          }
        }
        if (!has) {
          return 1;
        }
      }
    }
    return 0;
  }

  /** Something the child did. */
  function act(s, a, c) {
    var kind = a[0];
    if (kind === 'g') {
      return;
    }
    if (kind === 's') {
      // «Sin prisa» on (1, or nothing: the logs of before) or off (0), at once.
      s.steps = a.length > 1 && !a[1] ? 0 : 1;
      return;
    }
    if (kind === 'w') {
      return;
    }
    if (kind === 'e') {
      // A touch on the Embrollo: while he warns, his cut waits half a second more, once a cut, and he gets cross.
      if (s.warnk >= 0 && !s.warnhit) {
        s.warnhit = 1;
        s.warnuntil += HOLD;
        s.scares++;
        s.ev.push(['enfada']);
      } else {
        s.ev.push(['esquiva']);
      }
      return;
    }
    if (kind === 'v') {
      var j = a[1] | 0;
      if (j >= 0 && j < s.links.length && s.links[j][3] === 2) {
        s.links[j][3] = 1;
        s.fixes++;
        s.ev.push(['arregla', j]);
      } else {
        s.ev.push(['nada']);
      }
      return;
    }
    if (kind !== 't') {
      return;
    }
    var x = a[1] | 0, y = a[2] | 0;
    if (x < 0 || y < 0 || x >= c.beings.length || y >= c.beings.length || x === y) {
      s.ev.push(['nada']);
      return;
    }
    if (s.gone[x] || s.gone[y]) {
      s.goneties++;
      s.ev.push(['sefue', s.gone[x] ? x : y]);
      return;
    }
    var k = kindOf(c, x, y);
    if (k === '') {
      if (kindOf(c, y, x) !== '') {
        s.reverses++;
        s.ev.push(['reves', x, y]);
      } else {
        s.wrongs++;
        s.ev.push(['nocome', x, y]);
      }
      return;
    }
    var at = linkOf(s, x, y);
    if (at >= 0 && s.links[at][3] === 1) {
      s.ev.push(['ya', at]);
      return;
    }
    var fray = LEVELS[s.level].fray | 0;
    if (at >= 0 && s.links[at][3] === 0 && fray && s.t - s.links[at][4] < fray && s.practice !== at + 1 &&
        otherFood(s, c, x, y)) {
      // A cut thread is frayed for a while: it cannot be tied again yet, but the other food can.
      s.frays++;
      s.ev.push(['deshilachado', at]);
      return;
    }
    if (at >= 0) {
      if (s.links[at][3] === 2) {
        s.fixes++;
      }
      s.links[at][3] = 1;
      s.ties++;
      s.ev.push(['ata', at, 0]);
      if (s.practice && at === s.practice - 1) {
        s.practice = 0;
        s.ev.push(['practica']);
      }
    } else {
      s.links.push([x, y, k, 1]);
      s.ties++;
      s.news++;
      s.ev.push(['ata', s.links.length - 1, 1]);
    }
  }

  /** Whether the eater y has a food in the lake other than x. */
  function otherFood(s, c, x, y) {
    var f = c.beings[y].foods;
    for (var i = 0; i < f.length; i++) {
      if (f[i] !== x && !s.gone[f[i]]) {
        return 1;
      }
    }
    return 0;
  }

  /** The Embrollo: picks an arrow, warns, and cuts it or turns it round. */
  function embrollo(s, c) {
    var cfg = LEVELS[s.level];
    var k, n;
    if (s.warnk >= 0 && s.t >= s.warnuntil) {
      var both = [s.warnk, s.warnk2];
      for (var q = 0; q < 2; q++) {
        if (both[q] < 0) {
          continue;
        }
        var l = s.links[both[q]];
        if (l[3] === 1 && !s.gone[l[0]] && !s.gone[l[1]]) {
          if (s.warnmode === 'gira') {
            l[3] = 2;
            s.flips++;
            s.ev.push(['gira', both[q]]);
          } else {
            l[3] = 0;
            l[4] = s.t;
            s.cuts++;
            s.ev.push(['corta', both[q]]);
            if (s.first && s.cuts === 1) {
              s.practice = both[q] + 1;
            }
          }
        }
      }
      s.warnk = -1;
      s.warnk2 = -1;
      if (s.practice) {
        return;
      }
    }
    if (s.warnk >= 0 || s.t < s.nextcut) {
      return;
    }
    // In «Sin prisa» he waits until every being has something to eat, and then a breather more.
    if (s.steps && needs(s, c)) {
      s.nextcut = Math.max(s.nextcut, s.t + BREATHER);
      return;
    }
    var mode = cfg.flips >= 0 && s.t >= cfg.flips + (s.first ? 200 : 0) && s.acts % 3 === 2 ? 'gira' : 'corta';
    // The arrows he can take: alive, between beings still in the lake; to turn round, only arrows of food.
    var can = [];
    for (k = 0; k < s.links.length; k++) {
      var m = s.links[k];
      if (m[3] === 1 && !s.gone[m[0]] && !s.gone[m[1]] && (mode === 'corta' || m[2] === 'f')) {
        can.push(k);
      }
    }
    s.nextcut = s.t + gap(s, s.t);
    if (!can.length) {
      return;
    }
    // The first time, the first cut is the arrow into the second eater of the chain: the one the hand teaches. Then
    // the arrow he had in mind (the one the creature can smell), if it is still there; if not, another.
    if (s.first && s.acts === 0 && can.indexOf(1) >= 0) {
      k = 1;
    } else if (s.nextk >= 0 && can.indexOf(s.nextk) >= 0) {
      k = s.nextk;
    } else {
      n = pick(s, can.length);
      k = can[n];
    }
    // Later in the day, every other cut takes two arrows at once.
    var k2 = -1;
    if (mode === 'corta' && cfg.doble >= 0 && s.t >= cfg.doble + (s.first ? 200 : 0) && s.acts % 2 === 1 &&
        can.length >= 2) {
      var rest = [];
      for (n = 0; n < can.length; n++) {
        if (can[n] !== k) {
          rest.push(can[n]);
        }
      }
      k2 = rest[pick(s, rest.length)];
    }
    s.acts++;
    s.warnk = k;
    s.warnk2 = k2;
    s.warnmode = mode;
    s.warnuntil = s.t + WARN;
    s.warnhit = 0;
    // The arrow he will go for next: chosen now, among those he could take now for the move he will make.
    var next = cfg.flips >= 0 && s.nextcut >= cfg.flips + (s.first ? 200 : 0) && s.acts % 3 === 2 ? 'gira' : 'corta';
    var later = [];
    for (n = 0; n < s.links.length; n++) {
      var ln = s.links[n];
      if (n !== k && n !== k2 && ln[3] === 1 && !s.gone[ln[0]] && !s.gone[ln[1]] && (next === 'corta' || ln[2] === 'f')) {
        later.push(n);
      }
    }
    s.nextk = later.length ? later[pick(s, later.length)] : -1;
    s.ev.push(['aviso', k, mode]);
    if (k2 >= 0) {
      s.ev.push(['aviso', k2, mode]);
    }
  }

  /** The strength of every being, one step: all from what each had at the start of the step. */
  function live(s, c) {
    var n = c.beings.length, d = [], fl = [], i, k;
    for (i = 0; i < n; i++) {
      d.push(0);
      fl.push(nourished(s, c, i));
    }
    for (k = 0; k < s.links.length; k++) {
      var l = s.links[k], a = l[0], b = l[1];
      if (l[3] !== 1 || s.gone[a] || s.gone[b]) {
        continue;
      }
      if (l[2] === 'f' && s.e[b] < CAP && s.e[a] > 0) {
        d[b] += FEED;
        d[a] -= EATEN;
      } else if (l[2] === 'r' && s.e[b] < CAP) {
        d[b] += REMAINS;
      }
    }
    for (i = 0; i < n; i++) {
      var be = c.beings[i];
      if (s.gone[i]) {
        continue;
      }
      if (be.k === 'p') {
        var g = fl[i] ? SUN : SUNLOW;
        if (be.role === 'fondo' && s.bloom) {
          g = idiv(g, 3);
        }
        d[i] += g;
      } else {
        var burn = BURN[be.tier];
        // The first time and after a loss, living spends a little less.
        if (s.ease || s.first) {
          burn = burn - 1;
        }
        d[i] -= burn;
      }
    }
    for (i = 0; i < n; i++) {
      if (s.gone[i]) {
        continue;
      }
      var was = s.e[i];
      var e = was + d[i];
      if (e > CAP) {
        e = CAP;
      }
      if (e < 0) {
        e = 0;
      }
      if (s.ease >= 2 && e < 1) {
        e = 1;
      }
      s.e[i] = e;
      if (c.beings[i].k !== 'p') {
        if (!s.hung[i] && e < HUNGRY && was >= HUNGRY) {
          s.hung[i] = 1;
          s.reds++;
          s.ev.push(['hambre', i]);
        } else if (s.hung[i] && e >= AGAIN) {
          s.hung[i] = 0;
        }
      }
    }
    for (i = 0; i < n; i++) {
      if (!s.gone[i] && s.e[i] <= 0) {
        leaves(s, c, i);
      }
    }
  }

  /** The being i leaves the lake: why, and who notices (those that ate it through an arrow still alive). */
  function leaves(s, c, i) {
    var be = c.beings[i], why = 2, k, who = [];
    if (be.k !== 'p') {
      why = fed(s, i) ? 1 : 0;
    }
    for (k = 0; k < s.links.length; k++) {
      var l = s.links[k];
      if (l[0] === i && l[3] === 1 && !s.gone[l[1]] && l[2] !== 'r') {
        who.push(l[1]);
      }
    }
    s.gone[i] = 1;
    s.missing++;
    s.noticed += who.length;
    s.lost.push(be.code);
    s.ev.push(['falta', i, why, who]);
    if (s.warnk2 >= 0 && (s.links[s.warnk2][0] === i || s.links[s.warnk2][1] === i)) {
      s.warnk2 = -1;
    }
    if (s.warnk >= 0 && (s.links[s.warnk][0] === i || s.links[s.warnk][1] === i)) {
      s.warnk = s.warnk2;
      s.warnk2 = -1;
    }
  }

  /** The water: algae full and uneaten fill it green and darken the bottom; eaten again, it clears. */
  function water(s, c) {
    var i, agua = -1, fondo = -1;
    for (i = 0; i < c.beings.length; i++) {
      if (c.beings[i].role === 'agua') {
        agua = i;
      }
      if (c.beings[i].role === 'fondo') {
        fondo = i;
      }
    }
    if (agua < 0 || fondo < 0 || s.gone[agua]) {
      return;
    }
    var eaten = 0;
    for (var k = 0; k < s.links.length; k++) {
      var l = s.links[k];
      if (l[0] === agua && l[2] === 'f' && l[3] === 1 && !s.gone[l[1]] && s.e[l[1]] < CAP) {
        eaten = 1;
      }
    }
    if (!s.bloom) {
      if (!eaten && s.e[agua] >= CAP - 50) {
        s.bloomc++;
        if (s.bloomc >= BLOOMT) {
          s.bloom = 1;
          s.blooms++;
          s.clearc = 0;
          s.ev.push(['flor']);
        }
      } else if (s.bloomc > 0) {
        s.bloomc = Math.max(0, s.bloomc - 2);
      }
    } else if (eaten) {
      s.clearc++;
      if (s.clearc >= CLEART) {
        s.bloom = 0;
        s.bloomc = 0;
        s.ev.push(['clara']);
      }
    } else if (s.clearc > 0) {
      s.clearc--;
    }
  }

  /**
   * One step. actions: what was done in it, each [kind, ...]: g (start), t (tie a to b), v (turn arrow k round), e (a
   * touch on the Embrollo), s («Sin prisa» on, with 1, or off, with 0: it does not start the day), w (nothing: the
   * logs of before). The events for the page go in s.ev.
   */
  function step(s, actions, c) {
    s.ev = [];
    if (s.over) {
      return;
    }
    for (var i = 0; i < actions.length; i++) {
      if (actions[i][0] !== 's') {
        s.started = 1;
      }
      act(s, actions[i], c);
    }
    if (waiting(s)) {
      return;
    }
    s.t++;
    embrollo(s, c);
    live(s, c);
    water(s, c);
    var cfg = LEVELS[s.level];
    if (s.missing > cfg.miss) {
      s.over = 1;
      s.ev.push(['pierde']);
      return;
    }
    if (s.t >= cfg.day) {
      s.over = 1;
      s.won = 1;
      s.ev.push(['gana']);
    }
  }

  function pack(entries) {
    var out = [];
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      out.push(e[0] + e[1] + (e.length > 3 ? e[2] + '.' + e[3] : (e.length > 2 ? '' + e[2] : '')));
    }
    return out.join(';');
  }

  function unpack(text) {
    var out = [];
    if (!text) {
      return out;
    }
    var parts = text.split(';');
    for (var i = 0; i < parts.length; i++) {
      var m = /^(\d+)([gtvwse])(?:(\d+)(?:\.(\d+))?)?$/.exec(parts[i]);
      if (!m) {
        continue;
      }
      var e = [parseInt(m[1], 10), m[2]];
      if (m[2] === 't') {
        if (m[3] === undefined || m[4] === undefined) {
          continue;
        }
        e.push(parseInt(m[3], 10));
        e.push(parseInt(m[4], 10));
      } else if (m[2] === 'v') {
        if (m[3] === undefined || m[4] !== undefined) {
          continue;
        }
        e.push(parseInt(m[3], 10));
      } else if (m[2] === 's' && m[3] !== undefined && m[4] === undefined) {
        e.push(parseInt(m[3], 10) ? 1 : 0);
      } else if (m[3] !== undefined) {
        continue;
      }
      out.push(e);
    }
    return out;
  }

  /** The server's way: the day again from the seed and the log, with at most 14 things done in a second. */
  function replay(level, seed, log, opts) {
    var c = course(level, seed);
    var s = start(level, c, opts);
    var entries = typeof log === 'string' ? unpack(log) : log;
    var k = 0, guard = 0, lastsec = -1, insec = 0;
    while (!s.over && guard < 60000) {
      guard++;
      var now = [];
      while (k < entries.length && entries[k][0] <= s.t) {
        var sec = idiv(entries[k][0], TPS);
        if (sec !== lastsec) {
          lastsec = sec;
          insec = 0;
        }
        insec++;
        if (insec <= 14) {
          now.push(entries[k].slice(1));
        }
        k++;
      }
      if (k >= entries.length && !now.length && waiting(s)) {
        break;
      }
      step(s, now, c);
    }
    return s;
  }

  /** What the server keeps of a day. */
  function result(s) {
    return {
      won: s.won, t: s.t, missing: s.missing, lost: s.lost.join(','), noticed: s.noticed, cuts: s.cuts,
      flips: s.flips, ties: s.ties, news: s.news, reverses: s.reverses, wrongs: s.wrongs, fixes: s.fixes,
      blooms: s.blooms, reds: s.reds, scares: s.scares
    };
  }

  return {
    V: V, TPS: TPS, CAP: CAP, WARN: WARN, HUNGRY: HUNGRY, LEVELS: LEVELS, FEED: FEED, BURN: BURN,
    idiv: idiv, rnd: rnd, course: course, start: start, step: step, waiting: waiting, kindOf: kindOf, linkOf: linkOf,
    fed: fed, nourished: nourished, needs: needs, find: find, pack: pack, unpack: unpack, replay: replay, result: result
  };
});
