/**
 * pecksim: the rules of «Ojo de pájaro» and nothing else. No Phaser, no DOM, no clock, no Math.random.
 *
 * The child is a blue tit that feeds its chicks with the moths resting on the bark. Each moth has a colour from 0
 * (pale, speckled) to 8 (black) and never changes it; the bark has one too. The further a moth's colour is from its
 * bark's, the more it shows. Every morning the bird pecks the moths it finds; at noon the ones left lay their eggs, and
 * the young look like their parents (now and then a shade lighter or darker). Morning after morning the moths on the
 * bark look more and more like it: none changed, but the ones that showed were eaten. In the second place the Embrollo
 * has blackened the trunks with soot, and the rare dark moths are the ones that hide; in the third there are two
 * trunks, one clean and one sooty, and only that changes between them.
 *
 * The goal is the chicks' food: each morning the nest asks its ration, and the morning is over when it is full; the
 * four nests full feed the chicks (three after a loss), and the bets have to be right: at the third noon, what the young
 * of the moths left will look like (on the sooty trunk, also at the first, when the moths left are not yet like their
 * bark: who thinks they paint themselves like the trunk loses there). The star is a game won. The Embrollo blows soot clouds that hide a band of the trunk (a touch while he
 * swells makes him sneeze it away, once a cloud); the creature smells the best hidden moth, once a morning, and the
 * bird goes for it. A touch while the bird eats waits its turn. On the third morning one moth flies to another place.
 *
 * - Whole numbers only. One step is a twentieth of a second.
 * - The same seed gives the same moths, the same young and the same Embrollo; with the same touches, the same game,
 *   here and in PHP.
 * - Written to be ported line by line to classes/local/pecksim.php: plain arrays, idiv(), the 31-bit generator of
 *   rnd(), no closures over state, no floats.
 *
 *   var c = PeckSim.course('abedul', seed);
 *   var s = PeckSim.start('abedul', c, {first: 1, ease: 0, steps: 0});
 *   PeckSim.step(s, [['n']], c);       // the first morning
 *   PeckSim.step(s, [['p', 3]], c);    // peck moth 3
 *   PeckSim.replay('abedul', seed, log, opts) // what the server does with the log
 */
(function(root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PeckSim = factory();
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
  /** The darkest colour (0 is the palest). */
  var CMAX = 8;
  /** A morning: the sun goes from 0 to SUN, two a step (one in «Sin prisa»). 16 s, or 32. */
  var SUN = 640;
  /** Mornings in a place. */
  var MORNS = 4;
  /** After a peck the bird eats this many steps; after a peck at nothing it looks again this many. */
  var EAT = 8, MISS = 14;
  /** A soot cloud: steps of warning (the Embrollo swells: the time to shoo him), and steps it hides its band. */
  var WARN = 40, CLOUD = 70;
  /** The sun at which, on the third morning, one moth flies off and lands elsewhere (on the other trunk, if two). */
  var FLYAT = 300;
  /** The creature's smell shows the best hidden moth this many steps; with the help of two losses it comes back. */
  var SMELL = 50, SMELLBACK = 200;
  /** With the help of two losses the sun waits before noon, at most this many steps a morning. */
  var HOLDMAX = 600;
  /** One young in this many takes a shade lighter or darker than its parent. */
  var MUTATE = 8;
  /** Steps between the creature's smell and the bird going there, so the trail is seen first. */
  var SMELLGO = 16;
  /** Touches that can wait their turn while the bird eats. */
  var QUEUEMAX = 6;
  /** Rows of resting places on every trunk, and their top and bottom. */
  var ROWS = 6, TOP = 150, BOTTOM = 690;

  /**
   * The three places. trunks: [x0, x1, bark colour, columns]. pop: the colours of the first moths of each trunk (all
   * the trunks start alike). left: how many moths a trunk keeps (the others it has, it hides). ration: what the nest
   * asks each morning; when it is full, the morning is over. need: the mornings with a full nest that feed the
   * chicks.
   */
  var LEVELS = {
    abedul: {
      trunks: [[470, 970, 1, 5]], left: 8, ration: [7, 4, 2, 2], need: 4, bets: [3],
      pop: [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 7, 8]
    },
    hollin: {
      trunks: [[470, 970, 7, 5]], left: 8, ration: [8, 8, 7, 3], need: 4, bets: [1, 3],
      pop: [0, 1, 1, 1, 1, 2, 2, 2, 0, 1, 2, 3, 3, 4, 7, 8]
    },
    troncos: {
      trunks: [[190, 610, 1, 4], [830, 1250, 7, 4]], left: 5, ration: [9, 5, 2, 2], need: 4, bets: [3],
      pop: [0, 1, 2, 3, 2, 5, 6, 7, 8, 6]
    }
  };

  /** Pulls a number from 0 to n - 1 off the generator in g (an object with r). */
  function pick(g, n) {
    g.r = rnd(g.r);
    return idiv(g.r, 256) % n;
  }

  /** The place's trunks, and the generator of everything that comes from the seed. */
  function course(level, seed) {
    var cfg = LEVELS[level];
    var c = {level: level, seed: seed, trunks: []};
    for (var i = 0; i < cfg.trunks.length; i++) {
      var t = cfg.trunks[i];
      c.trunks.push({x0: t[0], x1: t[1], bark: t[2], cols: t[3]});
    }
    return c;
  }

  /** How much a moth of colour m shows on a bark of colour b: 0 (it is the bark) to 8. */
  function shows(m, b) {
    return m > b ? m - b : b - m;
  }

  /**
   * The moths of a generation take their places: on each trunk, a shuffled grid of resting places with a little give,
   * so that no two touch. s.moths: [trunk, colour, x, y, row, alive, slot].
   */
  function settle(s, c, colours) {
    var g = s.g, out = [], ti, k;
    for (ti = 0; ti < c.trunks.length; ti++) {
      var tr = c.trunks[ti], slots = [], r, col;
      for (r = 0; r < ROWS; r++) {
        for (col = 0; col < tr.cols; col++) {
          slots.push(r * tr.cols + col);
        }
      }
      // Fisher–Yates, off the place's generator.
      for (k = slots.length - 1; k > 0; k--) {
        var j = pick(g, k + 1), tmp = slots[k];
        slots[k] = slots[j];
        slots[j] = tmp;
      }
      var w = tr.x1 - tr.x0, dx = idiv(w, tr.cols), dy = idiv(BOTTOM - TOP, ROWS);
      for (k = 0; k < colours[ti].length; k++) {
        var slot = slots[k], row = idiv(slot, tr.cols), cc = slot % tr.cols;
        var x = tr.x0 + cc * dx + idiv(dx, 2) + pick(g, 25) - 12;
        var y = TOP + row * dy + idiv(dy, 2) + pick(g, 21) - 10;
        out.push([ti, colours[ti][k], x, y, row, 1, slot]);
      }
    }
    s.moths = out;
  }

  /**
   * opts: first (1 the first time this place is played: the first morning waits for the first peck, and the bird
   * does not lose time on a miss until then), ease (0, 1 after a loss: one full nest less is enough, 2 after two: also
   * the sun waits before noon until the nest is full), steps (1, «Sin prisa»: the sun goes at half pace).
   */
  function start(level, c, opts) {
    var cfg = LEVELS[level];
    var s = {
      level: level, t: 0, morn: 0, phase: 'w', sun: 0, over: 0, won: 0, started: 0,
      first: opts.first ? 1 : 0, ease: opts.ease ? Math.min(2, opts.ease | 0) : 0, steps: opts.steps ? 1 : 0,
      g: {r: (c.seed | 0) & 0x7fffffff}, moths: [], busy: 0, eaten: 0, today: 0, need: cfg.need, full: 0, left: [],
      parents: [], lineage: [], held: 0, gofor: -1, goat: 0,
      misses: 0, smells: 0, smelled: -1, smellt: 0, smellok: 1, smellnext: 0, scares: 0, covered: 0, busyhits: 0,
      hid: 0, warn: 0, wband: -1, cloud: 0, cband: -1, scared: 0, puffs: [], puffi: 0, bet: -1, betok: 0, betmorn: 0, betn: 0, lastok: 0,
      history: [],
      queue: [], queued: 0, flown: -1, ev: []
    };
    if (s.ease >= 1) {
      s.need = cfg.need - 1;
    }
    var colours = [];
    for (var ti = 0; ti < c.trunks.length; ti++) {
      colours.push(cfg.pop.slice());
    }
    settle(s, c, colours);
    s.history.push(darkCount(s));
    return s;
  }

  /** How many moths are dark (5 or more), per trunk, as a string: «7» or «5-5». */
  function darkCount(s) {
    var per = [], i;
    for (i = 0; i < s.moths.length; i++) {
      var tr = s.moths[i][0];
      while (per.length <= tr) {
        per.push(0);
      }
      if (s.moths[i][1] >= 5) {
        per[tr]++;
      }
    }
    return per.join('-');
  }

  /** Whether the game waits: between mornings, and on the first morning of the first time until the first peck. */
  function waiting(s) {
    return s.phase === 'w' || (s.first && s.morn === 1 && !s.started);
  }

  /** The moths of a trunk still on the bark. */
  function aliveOn(s, ti) {
    var n = 0;
    for (var i = 0; i < s.moths.length; i++) {
      if (s.moths[i][0] === ti && s.moths[i][5]) {
        n++;
      }
    }
    return n;
  }

  /** What the nest asks this morning. */
  function ration(s) {
    return LEVELS[s.level].ration[s.morn > 0 ? s.morn - 1 : 0];
  }

  /** Whether moth i is under the soot cloud now. */
  function underCloud(s, i) {
    if (!s.cloud) {
      return 0;
    }
    var band = idiv(s.moths[i][4] * 3, ROWS);
    return band === s.cband ? 1 : 0;
  }

  /** The best hidden moth on the bark: the one that shows least (the first of them). */
  function hidden(s, c) {
    var best = -1, bv = 99;
    for (var i = 0; i < s.moths.length; i++) {
      var m = s.moths[i];
      if (!m[5]) {
        continue;
      }
      var v = shows(m[1], c.trunks[m[0]].bark);
      if (v < bv) {
        bv = v;
        best = i;
      }
    }
    return best;
  }

  /** A morning begins: its soot clouds chosen from the seed (none on the first morning). */
  function morning(s, c) {
    s.morn++;
    s.phase = 'm';
    s.sun = 0;
    s.today = 0;
    s.busy = 0;
    s.warn = 0;
    s.cloud = 0;
    s.wband = -1;
    s.cband = -1;
    s.smellok = 1;
    s.smellnext = 0;
    s.held = 0;
    s.queue = [];
    s.gofor = -1;
    s.flown = -1;
    s.puffs = [];
    s.puffi = 0;
    if (s.morn > 1) {
      // Two clouds, at about a third and two thirds of the morning (in suns), each over a band of the trunk.
      s.puffs.push([140 + pick(s.g, 80), pick(s.g, 3)]);
      s.puffs.push([380 + pick(s.g, 80), pick(s.g, 3)]);
    }
    s.ev.push(['manana', s.morn]);
  }

  /**
   * Noon: the moths left lay their eggs and the young take their places. Each parent has as many young as the others
   * (one more for some, when they do not share out evenly), in an order from the seed, and each young has its parent's
   * colour (now and then a shade lighter or darker). s.parents keeps exactly who the parents were, for the page.
   */
  function noon(s, c) {
    var cfg = LEVELS[s.level], ti, k;
    s.phase = 'w';
    s.warn = 0;
    s.cloud = 0;
    s.queue = [];
    s.gofor = -1;
    if (s.today >= ration(s)) {
      s.full++;
    }
    var colours = [];
    s.left = [];
    s.parents = [];
    s.lineage = [];
    for (ti = 0; ti < c.trunks.length; ti++) {
      var parents = [], pale = 0;
      for (k = 0; k < s.moths.length; k++) {
        if (s.moths[k][0] === ti && s.moths[k][5]) {
          parents.push(s.moths[k][1]);
          if (s.moths[k][1] < 5) {
            pale++;
          }
        }
      }
      s.left.push([pale, parents.length - pale]);
      s.parents.push(parents.slice());
      // The parents in an order from the seed (Fisher–Yates), then the young taken from them in turn.
      for (k = parents.length - 1; k > 0; k--) {
        var j = pick(s.g, k + 1), tmp = parents[k];
        parents[k] = parents[j];
        parents[j] = tmp;
      }
      var young = [], line = [];
      for (k = 0; k < cfg.pop.length; k++) {
        var from = parents[k % parents.length], col = from;
        if (pick(s.g, MUTATE) === 0) {
          col = pick(s.g, 2) ? col + 1 : col - 1;
          col = col < 0 ? 0 : (col > CMAX ? CMAX : col);
          // A shade, never across: a pale moth's young is pale, a dark one's is dark («none changed colour»).
          if ((col < 5) !== (from < 5)) {
            col = from;
          }
        }
        young.push(col);
        // Who each young comes from (which parent, its colour, and the young's), for the checks.
        line.push([k % parents.length, from, col]);
      }
      colours.push(young);
      s.lineage.push(line);
    }
    s.ev.push(['mediodia', s.morn]);
    settle(s, c, colours);
    s.history.push(darkCount(s));
    if (s.morn >= MORNS) {
      s.over = 1;
      if (s.full >= s.need && s.betok) {
        s.won = 1;
        s.ev.push(['gana']);
      } else {
        s.ev.push(['pierde']);
      }
    }
  }

  /**
   * The answer to the bet: how the young are, counted on the young themselves, the ones the page draws (the blind
   * player of the third whole path was told he was right with young that said otherwise). One trunk: 0 more pale than
   * dark, 2 more dark than pale, 1 about as many (two apart or fewer). Two trunks: 0 more dark young on the clean trunk,
   * 2 more on the sooty one, 1 about as many (one apart or fewer).
   */
  function kind(s) {
    var Y = young(s);
    if (Y.length > 1) {
      var a = Y[0][1], b = Y[1][1];
      return a > b + 1 ? 0 : (b > a + 1 ? 2 : 1);
    }
    return Y[0][0] > Y[0][1] + 2 ? 0 : (Y[0][1] > Y[0][0] + 2 ? 2 : 1);
  }

  /** Whether a bet is due now: a noon of the place's bets, not bet yet. */
  function betDue(s) {
    return s.phase === 'w' && !s.over && LEVELS[s.level].bets.indexOf(s.morn) >= 0 && s.betmorn !== s.morn ? 1 : 0;
  }

  /** The young on each trunk now, [pale, dark]. */
  function young(s) {
    var Y = [], k;
    for (k = 0; k < s.left.length; k++) {
      Y.push([0, 0]);
    }
    for (k = 0; k < s.moths.length; k++) {
      var m = s.moths[k];
      if (m[0] < Y.length) {
        Y[m[0]][m[1] < 5 ? 0 : 1]++;
      }
    }
    return Y;
  }

  /** One thing done. */
  function act(s, a, c) {
    var cfg = LEVELS[s.level];
    if (a[0] === 's') {
      // «Sin prisa» on (1) or off (0), at once.
      s.steps = a.length > 1 && !a[1] ? 0 : 1;
      return;
    }
    if (a[0] === 'n') {
      if (s.phase === 'w' && !s.over) {
        morning(s, c);
      }
      return;
    }
    if (a[0] === 'b') {
      // A bet, at a noon of the place's: what the young of the moths left will look like. Its answer is counted from
      // the young themselves (the page shows them after it); betok, all of the place's bets right.
      if (s.phase === 'w' && betDue(s) && a.length > 1 && a[1] >= 0 && a[1] <= 2) {
        s.betmorn = s.morn;
        s.bet = a[1];
        s.lastok = a[1] === kind(s) ? 1 : 0;
        s.betn += s.lastok;
        s.betok = s.betn === cfg.bets.length ? 1 : 0;
        s.ev.push(['apuesta', a[1], s.lastok]);
      }
      return;
    }
    if (s.phase !== 'm') {
      return;
    }
    if (a[0] === 'k') {
      // The creature smells the best hidden moth, once a morning (with the help of two losses, again after a while).
      if (s.smellok) {
        var h = hidden(s, c);
        s.smellok = 0;
        s.smellnext = s.t + SMELLBACK;
        s.smells++;
        s.smelled = h;
        s.smellt = SMELL;
        // The creature shows it, and a moment later the bird goes for it.
        if (h >= 0) {
          s.gofor = h;
          s.goat = s.t + SMELLGO;
        }
        s.ev.push(['huele', h]);
      } else {
        s.ev.push(['ya_olio']);
      }
      return;
    }
    if (a[0] === 'e') {
      // A touch on the Embrollo while he warns makes him sneeze his cloud away, once a cloud; otherwise he dodges.
      if (s.warn > 0 && !s.scared) {
        s.scared = 1;
        s.warn = 0;
        s.wband = -1;
        s.scares++;
        s.ev.push(['espanta']);
      } else {
        // Too late (he has blown) or too soon (he is not swelling): the page says which.
        s.ev.push([s.cloud > 0 ? 'tarde' : 'esquiva']);
      }
      return;
    }
    if (a[0] === 'f') {
      // A peck at bare bark: the bird looks again a moment (not before the first peck of the first time).
      if (s.busy > 0) {
        // While the bird eats, a touch on bare bark only says there is nothing there.
        s.busyhits++;
        s.ev.push(['fallo_ocupado']);
        return;
      }
      if (s.first && s.morn === 1 && !s.started) {
        s.ev.push(['fallo_libre']);
        return;
      }
      s.misses++;
      s.busy = MISS;
      s.ev.push(['fallo']);
      return;
    }
    if (a[0] === 'p' && a.length > 1) {
      var i = a[1];
      if (i < 0 || i >= s.moths.length || !s.moths[i][5]) {
        s.ev.push(['nada', i]);
        return;
      }
      if (s.busy > 0 || s.queue.length || s.gofor >= 0) {
        // While the bird eats, every touch waits its turn, in order; the bird goes to each after the one before.
        if (s.queue.indexOf(i) >= 0 || s.gofor === i) {
          s.ev.push(['ya_cola', i]);
        } else if (s.queue.length >= QUEUEMAX) {
          s.ev.push(['cola_llena', i]);
        } else {
          s.queue.push(i);
          s.queued++;
          s.ev.push(['cola', i]);
        }
        return;
      }
      peck(s, c, i);
    }
  }

  /** The bird pecks moth i, if it can: not under the cloud, not on a trunk down to its last few. */
  function peck(s, c, i) {
    var cfg = LEVELS[s.level];
    if (!s.moths[i][5]) {
      s.ev.push(['nada', i]);
      return;
    }
    if (underCloud(s, i)) {
      s.covered++;
      s.ev.push(['tapada', i]);
      return;
    }
    // A trunk down to its last few: those hide for the rest of the morning.
    if (aliveOn(s, s.moths[i][0]) <= cfg.left) {
      s.hid++;
      s.ev.push(['escondida', i]);
      return;
    }
    s.started = 1;
    s.moths[i][5] = 0;
    s.eaten++;
    s.today++;
    s.busy = EAT;
    if (s.smelled === i) {
      s.smelled = -1;
      s.smellt = 0;
    }
    s.ev.push(['come', i]);
    // The nest full for today: the morning is over. Or every trunk down to its last few: the rest hide.
    if (s.today >= ration(s)) {
      s.ev.push(['llenos']);
      noon(s, c);
      return;
    }
    var done = 1;
    for (var ti = 0; ti < c.trunks.length; ti++) {
      if (aliveOn(s, ti) > cfg.left) {
        done = 0;
      }
    }
    if (done) {
      s.ev.push(['escondidas']);
      noon(s, c);
    }
  }

  /** On the third morning, one moth flies off and lands on a free place (on the other trunk when there are two). */
  function flight(s, c) {
    var alive = [], k;
    for (k = 0; k < s.moths.length; k++) {
      if (s.moths[k][5] && s.queue.indexOf(k) < 0 && s.gofor !== k) {
        alive.push(k);
      }
    }
    if (!alive.length) {
      return;
    }
    var i = alive[pick(s.g, alive.length)], m = s.moths[i];
    var ti = c.trunks.length > 1 ? 1 - m[0] : m[0], tr = c.trunks[ti], used = {}, free = [];
    for (k = 0; k < s.moths.length; k++) {
      if (s.moths[k][0] === ti && s.moths[k][5]) {
        used[s.moths[k][6]] = 1;
      }
    }
    for (k = 0; k < ROWS * tr.cols; k++) {
      if (!used[k]) {
        free.push(k);
      }
    }
    if (!free.length) {
      return;
    }
    var slot = free[pick(s.g, free.length)], row = idiv(slot, tr.cols), cc = slot % tr.cols;
    var dx = idiv(tr.x1 - tr.x0, tr.cols), dy = idiv(BOTTOM - TOP, ROWS);
    var ox = m[2], oy = m[3];
    m[0] = ti;
    m[2] = tr.x0 + cc * dx + idiv(dx, 2) + pick(s.g, 25) - 12;
    m[3] = TOP + row * dy + idiv(dy, 2) + pick(s.g, 21) - 10;
    m[4] = row;
    m[6] = slot;
    s.flown = i;
    s.ev.push(['revuela', i, ox, oy]);
  }

  /** The Embrollo's clouds: the warning, then the cloud over its band. */
  function embrollo(s) {
    if (s.cloud > 0) {
      s.cloud--;
      if (!s.cloud) {
        s.cband = -1;
        s.ev.push(['despeja']);
      }
    }
    if (s.warn > 0) {
      s.warn--;
      if (!s.warn) {
        s.cloud = CLOUD;
        s.cband = s.wband;
        s.wband = -1;
        s.ev.push(['humo', s.cband]);
      }
      return;
    }
    if (s.puffi < s.puffs.length && s.sun >= s.puffs[s.puffi][0]) {
      s.wband = s.puffs[s.puffi][1];
      s.warn = WARN;
      s.scared = 0;
      s.puffi++;
      s.ev.push(['aviso', s.wband]);
    }
  }

  /**
   * One step with what was done in it (actions: [['p', i]], [['f']], [['k']], [['e']], [['n']], [['b', 0..2]],
   * [['s', 0|1]]). The events for the page go in s.ev.
   */
  function step(s, actions, c) {
    s.ev = [];
    if (s.over) {
      return;
    }
    for (var i = 0; i < actions.length; i++) {
      act(s, actions[i], c);
      if (s.over) {
        return;
      }
    }
    if (waiting(s)) {
      return;
    }
    s.t++;
    if (s.busy > 0) {
      s.busy--;
    }
    // The creature's moth first, once its trail has been seen; then the touches that waited, in order.
    if (!s.busy && s.gofor >= 0 && s.t >= s.goat) {
      var gf = s.gofor;
      s.gofor = -1;
      peck(s, c, gf);
      if (s.phase !== 'm') {
        return;
      }
    } else if (!s.busy && s.gofor < 0 && s.queue.length) {
      var q = s.queue.shift();
      peck(s, c, q);
      if (s.phase !== 'm') {
        return;
      }
    }
    if (s.smellt > 0) {
      s.smellt--;
      if (!s.smellt) {
        s.smelled = -1;
      }
    }
    if (!s.smellok && s.ease >= 2 && s.t >= s.smellnext) {
      s.smellok = 1;
    }
    embrollo(s);
    if (s.morn === 3 && s.flown < 0 && s.sun >= FLYAT) {
      flight(s, c);
    }
    // The sun: two a step, one in «Sin prisa». With the help of two losses it waits before noon until the morning's
    // share is eaten (while there are moths to eat).
    var holds = s.ease >= 2 && s.today < ration(s) && s.sun >= SUN - 64 && s.held < HOLDMAX;
    if (holds) {
      s.held++;
    } else {
      s.sun += s.steps ? 1 : 2;
    }
    if (s.sun >= SUN) {
      s.sun = SUN;
      noon(s, c);
    }
  }

  function pack(entries) {
    var out = [];
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      out.push(e[0] + e[1] + (e.length > 2 ? '' + e[2] : ''));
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
      var m = /^(\d+)([pfkenbs])(\d+)?$/.exec(parts[i]);
      if (!m) {
        continue;
      }
      var e = [parseInt(m[1], 10), m[2]];
      if (m[2] === 'p' || m[2] === 'b' || m[2] === 's') {
        if (m[3] === undefined) {
          continue;
        }
        e.push(parseInt(m[3], 10));
      } else if (m[3] !== undefined) {
        continue;
      }
      out.push(e);
    }
    return out;
  }

  /** The server's way: the game again from the seed and the log, with at most 14 things done in a second. */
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

  /** Whether a game won keeps the star: the bets right (a game is won only with them, since rules 5). */
  function star(s) {
    return s.won && s.betok ? 1 : 0;
  }

  /** What the server keeps of a game. */
  function result(s) {
    return {
      won: s.won, morn: s.morn, eaten: s.eaten, full: s.full, need: s.need, bet: s.bet, betok: s.betok,
      history: s.history.join(','),
      misses: s.misses, smells: s.smells, scares: s.scares, covered: s.covered, busy: s.busyhits, hid: s.hid,
      queued: s.queued, t: s.t
    };
  }

  return {
    V: V, TPS: TPS, CMAX: CMAX, SUN: SUN, MORNS: MORNS, WARN: WARN, CLOUD: CLOUD, SMELL: SMELL, ROWS: ROWS, TOP: TOP,
    FLYAT: FLYAT,
    BOTTOM: BOTTOM, LEVELS: LEVELS, idiv: idiv, rnd: rnd, course: course, start: start, step: step, waiting: waiting,
    shows: shows, hidden: hidden, underCloud: underCloud, aliveOn: aliveOn, ration: ration, kind: kind, betDue: betDue, pack: pack,
    unpack: unpack, replay: replay, result: result, star: star, NAMES: ['abedul', 'hollin', 'troncos'], LOGMAX: 32000
  };
});
