/**
 * growsim: the rules of «Hoja a hoja» and nothing else. No Phaser, no DOM, no clock, no Math.random.
 *
 * - Whole numbers only. One step is a tenth of a second (a «tick»).
 * - The same seed gives the same script; the same script and the same touches give the same play, here and in PHP.
 * - Written to be ported line by line to classes/local/growsim.php: plain arrays and objects, integer division with
 *   idiv(), the 31-bit generator of rnd(), no closures over state, no floats.
 *
 * The page draws what the state says and what state.ev tells (the events of the last step); it never decides.
 *
 *   var script = GrowSim.script('sendero', seed);
 *   var s = GrowSim.start('sendero', script, {first: 1, ease: 0, steps: 0});
 *   GrowSim.step(s, [['r'], ['c', 0]]);        // one tick with what was touched in it
 *   GrowSim.replay('sendero', seed, log, opts)  // what the server does with the log
 */
(function(root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GrowSim = factory();
  }
})(this, function() {
  'use strict';

  /** The version of the rules: it changes when a rule or a number does (the recorded plays are of one version). */
  var V = 5;

  /** Whole division, as intdiv() in PHP. */
  function idiv(a, b) {
    return (a - a % b) / b;
  }

  /** The next number of a 31-bit sequence: the same in PHP with (x * 1103515245 + 12345) & 0x7fffffff. */
  function rnd(x) {
    return (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
  }

  /** How many leaves each stage of the tree has room for. */
  var BUDS = [0, 2, 4, 6, 9, 9];
  /** Sugar spent in all to reach stages 2, 3 and 4 (the fifth comes with the third acorn). */
  var STAGEAT = [0, 0, 4, 16, 40];
  /** The column of each bud, left to right (0 to 8): a cloud shades the buds of some columns in a row. */
  var BUDX = [3, 5, 2, 6, 1, 7, 4, 0, 8];
  /** What each stretch of root costs, by the length it reaches (the second, in Sendero, is paid by the acorn). */
  var ROOTCOST = [0, 0, 0, 5, 7, 9, 11];
  var ROOTMAX = 6;
  /** A stretch of root in the water gives drink to three leaves. */
  var DRINK = 3;
  /** A leaf keeps up to three sugars. */
  var KEEP = 3;
  /** An acorn takes 6 s to ripen. */
  var RIPEN = 60;

  /** The kinds of the script. */
  var CLOUD = 1, BIGCLOUD = 2, STORM = 3, CAT = 4, FATCAT = 5, THREADS = 6;

  /**
   * The three levels. Times in ticks. «plan» is, for each day, what each of the three lanes (gentle, normal, lively)
   * brings: a list of [kind, how many]. «helper» and «helperwait» are how often the creature picks and how long a
   * leaf has to be full first: in Sendero it is quick (every 1.5 s, after half a second), so a child that touches
   * slowly still wins; in Ladera it picks every 3 s.
   */
  var LEVELS = {
    sendero: {
      days: 5, day: 360, dusk: 80, night: 100,
      leaves: 1, root: 1, sugar: 2, stage: 1, spent: 0,
      water: [2, 2, 2, 2, 2], make: 45, fast: 20, acorn: [16, 18, 20], bite: 30, helper: 15, helperwait: 5, cap: 2,
      bird: 1, lastleaf: 1, waits: 1, freeroot: 1, autoleaf: 1, gather: 1, cloudhp: [0, 2, 3, 5], nightcats: [0, 1, 1, 1, 1],
      plan: [
        [[], [], []],
        [[[CLOUD, 1]], [[CLOUD, 2]], [[CLOUD, 3]]],
        [[[CLOUD, 1], [CAT, 1]], [[CLOUD, 2], [CAT, 2]], [[CLOUD, 2], [CAT, 3]]],
        [[[BIGCLOUD, 1], [CAT, 1]], [[BIGCLOUD, 1], [CLOUD, 1], [CAT, 2]], [[BIGCLOUD, 1], [CLOUD, 2], [CAT, 3]]],
        [[[CLOUD, 2], [CAT, 1]], [[BIGCLOUD, 1], [CLOUD, 1], [CAT, 2]], [[BIGCLOUD, 1], [CLOUD, 2], [CAT, 3]]]
      ],
      group: 1
    },
    ladera: {
      days: 5, day: 360, dusk: 80, night: 100,
      leaves: 2, root: 2, sugar: 8, stage: 2, spent: 4,
      water: [2, 2, 3, 3, 4], make: 45, fast: 25, acorn: [26, 34, 40], bite: 25, helper: 30, helperwait: 30, cap: 3,
      bird: 1, lastleaf: 0, waits: 0, freeroot: 0, cloudhp: [0, 2, 3, 5], nightcats: [1, 1, 2, 2, 2],
      plan: [
        [[[CLOUD, 1]], [[CLOUD, 2]], [[CLOUD, 3]]],
        [[[CLOUD, 1], [BIGCLOUD, 1], [CAT, 2]], [[CLOUD, 2], [BIGCLOUD, 1], [CAT, 2]], [[CLOUD, 2], [BIGCLOUD, 1], [CAT, 4]]],
        [[[CLOUD, 2], [BIGCLOUD, 1], [CAT, 2]], [[CLOUD, 2], [BIGCLOUD, 1], [CAT, 4]], [[CLOUD, 2], [BIGCLOUD, 2], [CAT, 4]]],
        [[[CLOUD, 2], [BIGCLOUD, 1], [CAT, 2]], [[CLOUD, 2], [BIGCLOUD, 2], [CAT, 4]], [[CLOUD, 3], [BIGCLOUD, 2], [CAT, 6]]],
        [[[CLOUD, 2], [BIGCLOUD, 1], [CAT, 4]], [[CLOUD, 2], [BIGCLOUD, 2], [CAT, 4]], [[CLOUD, 3], [BIGCLOUD, 2], [CAT, 6]]]
      ],
      group: 2
    },
    cumbre: {
      days: 5, day: 340, dusk: 70, night: 120,
      leaves: 2, root: 2, sugar: 8, stage: 2, spent: 4,
      water: [2, 3, 3, 4, 4], make: 44, fast: 25, acorn: [14, 18, 22], bite: 20, helper: 60, helperwait: 40, cap: 4,
      bird: 0, lastleaf: 0, waits: 0, freeroot: 0, cloudhp: [0, 2, 3, 5], nightcats: [1, 2, 2, 3, 3],
      plan: [
        [[[CLOUD, 1]], [[CLOUD, 2]], [[CLOUD, 3]]],
        [[[CLOUD, 1], [BIGCLOUD, 1], [CAT, 3], [THREADS, 1]], [[CLOUD, 2], [BIGCLOUD, 1], [CAT, 3], [THREADS, 2]],
          [[CLOUD, 2], [BIGCLOUD, 1], [CAT, 3], [THREADS, 2]]],
        [[[STORM, 1], [CLOUD, 1], [CAT, 3], [THREADS, 2]], [[STORM, 1], [CLOUD, 2], [CAT, 3], [THREADS, 2]],
          [[STORM, 1], [CLOUD, 2], [BIGCLOUD, 1], [CAT, 6], [THREADS, 2]]],
        [[[CLOUD, 2], [BIGCLOUD, 1], [CAT, 3], [THREADS, 2]], [[CLOUD, 2], [BIGCLOUD, 2], [CAT, 6], [THREADS, 2]],
          [[CLOUD, 3], [BIGCLOUD, 2], [CAT, 6], [THREADS, 2]]],
        [[[STORM, 1], [CLOUD, 1], [CAT, 3], [THREADS, 2]], [[STORM, 1], [CLOUD, 2], [CAT, 6], [THREADS, 2]],
          [[STORM, 1], [CLOUD, 2], [BIGCLOUD, 1], [CAT, 6], [THREADS, 2]]]
      ],
      group: 3
    }
  };

  /**
   * The script of a play: for each day and each lane, what comes and when, as [tick of the day, kind, a number to
   * choose where]. Caterpillars come in groups of «group», the fat one last (Cumbre). Nothing comes in the first 3 s
   * of a day nor in its dusk.
   *
   * @param {string} level
   * @param {number} seed
   * @return {Array} script[day - 1][lane] = [[at, kind, r], …], by time
   */
  function script(level, seed) {
    var cfg = LEVELS[level];
    var x = (seed & 0x7fffffff) || 1;
    var out = [];
    var from = 30;
    var to = cfg.day - cfg.dusk - 20;
    for (var d = 0; d < cfg.days; d++) {
      var lanes = [];
      for (var l = 0; l < 3; l++) {
        var want = cfg.plan[d][l];
        // The things of the sky and the things of the leaves go in two rows of their own, each spread over the day.
        var sky = [];
        var bugs = [];
        var i, k;
        for (i = 0; i < want.length; i++) {
          var kind = want[i][0];
          var n = want[i][1];
          if (kind === CAT) {
            for (k = 0; k < idiv(n, cfg.group); k++) {
              bugs.push(CAT);
            }
          } else if (kind === THREADS) {
            for (k = 0; k < n; k++) {
              bugs.push(THREADS);
            }
          } else {
            for (k = 0; k < n; k++) {
              sky.push(kind);
            }
          }
        }
        var list = [];
        var rows = [sky, bugs];
        for (var r = 0; r < 2; r++) {
          var row = rows[r];
          // Shuffled, so each seed brings another order.
          for (i = row.length - 1; i > 0; i--) {
            x = rnd(x);
            var j = (x >> 8) % (i + 1);
            var tmp = row[i];
            row[i] = row[j];
            row[j] = tmp;
          }
          var span = row.length ? idiv(to - from, row.length) : 0;
          for (i = 0; i < row.length; i++) {
            x = rnd(x);
            var at = from + span * i + (r === 1 ? idiv(span, 3) : 0) + (x >> 8) % (idiv(span, 3) + 1);
            x = rnd(x);
            var pick = (x >> 8) % 1000;
            if (row[i] === CAT) {
              for (k = 0; k < cfg.group; k++) {
                list.push([at + k * 12, (k === 2 ? FATCAT : CAT), pick + k * 7]);
              }
            } else {
              list.push([at, row[i], pick]);
            }
          }
        }
        list.sort(function(a, b) {
          return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
        });
        lanes.push(list);
      }
      out.push(lanes);
    }
    return out;
  }

  /**
   * A new play.
   *
   * @param {string} level sendero, ladera or cumbre
   * @param {Array} scr the script
   * @param {Object} opts first: 1 for the first play of a life (the first three sugars come sooner);
   *   ease: 0, 1 (after two lost in a row: one cloud less a day and one leaf more) or 2 (Sendero cannot be lost);
   *   steps: 1 for «sin prisa» (the caterpillar takes two steps to come down)
   * @return {Object} the state
   */
  function start(level, scr, opts) {
    var cfg = LEVELS[level];
    opts = opts || {};
    var s = {
      v: V, level: level, first: opts.first ? 1 : 0, ease: opts.ease || 0, steps: opts.steps ? 1 : 0,
      t: 0, day: 1, tod: 0, lane: 1, at: 0,
      sugar: cfg.sugar, spent: cfg.spent, stage: cfg.stage, root: cfg.root, water: cfg.water[0],
      leaves: [null, null, null, null, null, null, null, null, null], born: 0, made: 0,
      bought: 0, ripe: 0, growing: [],
      clouds: [], cats: [], lassos: [], late: [], ids: 0,
      cost: 0, paid: 0, hunger: 0, lost: 0, hungry: 0, had: 0, helper: 0, bird: cfg.bird, waiting: 0,
      over: 0, cause: '', rate: 0,
      stats: {gestures: 0, dry: [0, 0], nights: [], clear: [], eaten: 0, fallen: 0, saved: 0, winday: 0, first: -1,
        most: 0},
      ev: []
    };
    var n = cfg.leaves + (s.ease >= 1 ? 1 : 0);
    if (s.ease >= 1 && s.stage < 2) {
      // The leaf more of the druid's help is the first one bought: the sprout starts as a seedling.
      s.stage = 2;
      s.spent = STAGEAT[2];
    }
    for (var i = 0; i < n && i < BUDS[s.stage]; i++) {
      s.leaves[i] = {born: s.born++, prog: 0, stored: 0, bites: 0, wrap: 0, full: 0, wet: 0, lit: 0};
    }
    flags(s, cfg);
    return s;
  }

  /** How many leaves there are. */
  function alive(s) {
    var n = 0;
    for (var i = 0; i < 9; i++) {
      n += s.leaves[i] ? 1 : 0;
    }
    return n;
  }

  /** What the next leaf costs: 4, and one more every two leaves. */
  function leafcost(s) {
    var n = alive(s);
    return 4 + (n > 1 ? idiv(n - 1, 2) : 0);
  }

  /** What the next stretch of root costs (-1 when it is whole). */
  function rootcost(s) {
    if (s.root >= ROOTMAX) {
      return -1;
    }
    return ROOTCOST[s.root + 1];
  }

  /** What the next acorn costs (-1 when the three are bought). */
  function acorncost(s) {
    return s.bought >= 3 ? -1 : LEVELS[s.level].acorn[s.bought];
  }

  /** The lowest free bud of the stage (-1 when there is none). */
  function freebud(s) {
    for (var i = 0; i < BUDS[s.stage]; i++) {
      if (!s.leaves[i]) {
        return i;
      }
    }
    return -1;
  }

  /** What tonight costs: half the leaves, rounded up, plus the stage. */
  function nightcost(s) {
    return idiv(alive(s) + 1, 2) + s.stage;
  }

  /** Is it night? */
  function night(s) {
    return s.tod >= LEVELS[s.level].day;
  }

  /** Is it dusk (the end of the day)? */
  function dusk(s) {
    var cfg = LEVELS[s.level];
    return s.tod >= cfg.day - cfg.dusk && s.tod < cfg.day;
  }

  /** Marks on each leaf whether it drinks (wet) and has light (lit), from the root, the water and the clouds. */
  function flags(s, cfg) {
    var drink = (s.root - s.water + 1) * DRINK;
    var order = [];
    var i, j;
    for (i = 0; i < 9; i++) {
      if (s.leaves[i]) {
        order.push(i);
      }
    }
    order.sort(function(a, b) {
      return s.leaves[a].born - s.leaves[b].born;
    });
    var dark = s.tod >= cfg.day;
    for (j = 0; j < order.length; j++) {
      var leaf = s.leaves[order[j]];
      leaf.wet = j < drink ? 1 : 0;
      leaf.lit = dark ? 0 : 1;
    }
    for (i = 0; i < s.clouds.length; i++) {
      var c = s.clouds[i];
      if (c.age < 60) {
        continue;
      }
      for (j = 0; j < 9; j++) {
        if (s.leaves[j] && BUDX[j] >= c.a && BUDX[j] < c.a + c.z) {
          s.leaves[j].lit = 0;
        }
      }
    }
  }

  /** A leaf is gone: by a caterpillar («cat») or for want of sugar at night («night»). */
  function drop(s, slot, why) {
    s.leaves[slot] = null;
    s.lost++;
    if (why === 'cat') {
      s.stats.eaten++;
    } else {
      s.stats.fallen++;
    }
    s.ev.push(['leaflost', slot, why]);
    for (var i = 0; i < s.lassos.length; i++) {
      if (s.lassos[i].slot === slot) {
        s.lassos.splice(i, 1);
        i--;
      }
    }
  }

  /** Spends, and the tree grows a stage when it has been given enough. */
  function spend(s, cost) {
    s.sugar -= cost;
    s.spent += cost;
    while (s.stage < 4 && s.spent >= STAGEAT[s.stage + 1]) {
      s.stage++;
      s.ev.push(['stage', s.stage]);
    }
  }

  /** The leaf nearest to a column that has no caterpillar on it (-1 when none). */
  function nearest(s, col) {
    var best = -1;
    var far = 99;
    for (var i = 0; i < 9; i++) {
      if (!s.leaves[i]) {
        continue;
      }
      var busy = 0;
      for (var j = 0; j < s.cats.length; j++) {
        if (s.cats[j].slot === i) {
          busy = 1;
        }
      }
      var d = BUDX[i] > col ? BUDX[i] - col : col - BUDX[i];
      if (!busy && d < far) {
        far = d;
        best = i;
      }
    }
    return best;
  }

  /** How many things are after the tree right now: clouds, caterpillars, lassos and wrapped leaves. */
  function pressing(s) {
    var n = s.clouds.length + s.cats.length + s.lassos.length;
    for (var i = 0; i < 9; i++) {
      n += s.leaves[i] && s.leaves[i].wrap ? 1 : 0;
    }
    return n;
  }

  /**
   * What the script brings at this tick of the day. Never more at once than the level allows (cfg.cap): what does
   * not fit waits its turn in s.late, in order, and what is still waiting at nightfall does not come.
   */
  function arrive(s, cfg, scr) {
    // Past the last day (Sendero, the third time: autumn does not come), the last day's script comes again.
    var list = scr[(s.day < cfg.days ? s.day : cfg.days) - 1][s.lane];
    var skipped = 0;
    var i;
    for (i = 0; s.tod < cfg.day && i < list.length; i++) {
      // After two plays lost in a row, the first cloud of each day does not come.
      if (s.ease >= 1 && list[i][1] <= STORM && !skipped) {
        skipped = 1;
        continue;
      }
      if (list[i][0] === s.tod) {
        s.late.push([list[i][1], list[i][2]]);
      }
    }
    while (s.late.length && pressing(s) < cfg.cap) {
      var e = [0, s.late[0][0], s.late[0][1]];
      if (s.late[0][2] && s.tod - cfg.day < s.late[0][2]) {
        break;
      }
      // One cloud at a time where the level says one thing of each at a time (Sendero).
      if (cfg.cap <= 2 && ((e[1] <= STORM && s.clouds.length) || (e[1] > STORM && s.cats.length))) {
        break;
      }
      s.late.shift();
      var kind = e[1];
      var j, k;
      if (kind <= STORM) {
        // Over the columns with most leaves; among the best, the one the script's number says.
        var size = kind === CLOUD ? 3 : 5;
        var best = -1;
        var where = [];
        for (j = 0; j + size <= 9; j++) {
          var n = 0;
          for (k = 0; k < 9; k++) {
            n += s.leaves[k] && BUDX[k] >= j && BUDX[k] < j + size ? 1 : 0;
          }
          if (n > best) {
            best = n;
            where = [j];
          } else if (n === best) {
            where.push(j);
          }
        }
        var c = {id: ++s.ids, kind: kind, hp: cfg.cloudhp[kind], age: 0, a: where[e[2] % where.length], z: size, calm: 0,
          shade: 0};
        s.clouds.push(c);
        s.ev.push(['cloud', c.id, kind]);
      } else if (kind === CAT || kind === FATCAT) {
        var free = [];
        for (j = 0; j < 9; j++) {
          if (s.leaves[j] && nearest(s, BUDX[j]) === j) {
            free.push(j);
          }
        }
        if (free.length) {
          var cat = {id: ++s.ids, fat: kind === FATCAT ? 1 : 0, hp: kind === FATCAT ? 2 : 1, slot: free[e[2] % free.length],
            st: 0, k: 0};
          s.cats.push(cat);
          s.ev.push(['cat', cat.id, cat.slot, cat.fat]);
        }
      } else if (kind === THREADS) {
        var open = [];
        for (j = 0; j < 9; j++) {
          if (s.leaves[j] && !s.leaves[j].wrap) {
            open.push(j);
          }
        }
        if (open.length) {
          var slot = open[e[2] % open.length];
          s.lassos.push({slot: slot, k: 0});
          s.ev.push(['lasso', slot]);
        }
      }
    }
  }

  /** One thing the player did. What cannot be done is ignored (and told, for the page to shake the button). */
  function act(s, cfg, a) {
    var code = a[0];
    var arg = a[1];
    var cost, i;
    if (s.rate >= 12) {
      return;
    }
    s.rate++;
    s.stats.gestures++;
    if (s.stats.first < 0 && code !== 'w') {
      s.stats.first = s.t;
    }
    if (code === 'c') {
      var leaf = s.leaves[arg];
      if (leaf && leaf.stored > 0) {
        s.sugar += leaf.stored;
        s.ev.push(['collect', arg, leaf.stored, 0]);
        leaf.stored = 0;
        leaf.full = 0;
        // In Sendero a touch gathers the sugar of the whole tree (the blind player of the third whole path spent
        // sixteen minutes picking it leaf by leaf).
        for (var g = 0; cfg.gather && g < 9; g++) {
          var other = s.leaves[g];
          if (other && other.stored > 0) {
            s.sugar += other.stored;
            s.ev.push(['collect', g, other.stored, 0]);
            other.stored = 0;
            other.full = 0;
          }
        }
      }
    } else if (code === 'h') {
      cost = leafcost(s);
      var bud = freebud(s);
      if (bud < 0) {
        s.ev.push(['nope', 'h', 0]);
      } else if (s.sugar < cost) {
        s.ev.push(['nope', 'h', cost - s.sugar]);
      } else {
        s.leaves[bud] = {born: s.born++, prog: 0, stored: 0, bites: 0, wrap: 0, full: 0, wet: 0, lit: 0};
        spend(s, cost);
        flags(s, cfg);
        if (!s.leaves[bud].wet) {
          s.stats.dry[s.t * 2 < cfg.days * cfg.day + (cfg.days - 1) * cfg.night ? 0 : 1]++;
        }
        s.ev.push(['leaf', bud, s.leaves[bud].wet]);
      }
    } else if (code === 'r') {
      cost = rootcost(s);
      if (cost < 0) {
        s.ev.push(['nope', 'r', 0]);
      } else if (s.sugar < cost) {
        s.ev.push(['nope', 'r', cost - s.sugar]);
      } else {
        s.root++;
        spend(s, cost);
        s.ev.push(['root', s.root, s.root >= s.water ? 1 : 0]);
      }
    } else if (code === 'b') {
      cost = acorncost(s);
      if (cost < 0 || s.stage < 3) {
        s.ev.push(['nope', 'b', 0]);
      } else if (s.sugar < cost) {
        s.ev.push(['nope', 'b', cost - s.sugar]);
      } else {
        s.bought++;
        s.growing.push(RIPEN);
        spend(s, cost);
        s.ev.push(['acorn', s.bought]);
      }
    } else if (code === 'n') {
      for (i = 0; i < s.clouds.length; i++) {
        var c = s.clouds[i];
        if (c.id === arg) {
          c.hp--;
          c.calm = 0;
          if (c.hp <= 0) {
            if (c.age >= 60) {
              s.stats.clear.push(c.shade);
            } else {
              s.stats.clear.push(0);
            }
            s.clouds.splice(i, 1);
            s.ev.push(['cloudgone', c.id, 1]);
          } else {
            s.ev.push(['cloudhit', c.id, c.hp]);
          }
          break;
        }
      }
    } else if (code === 'o') {
      for (i = 0; i < s.cats.length; i++) {
        var cat = s.cats[i];
        if (cat.id === arg) {
          cat.hp--;
          if (cat.hp <= 0) {
            s.cats.splice(i, 1);
            s.ev.push(['catgone', cat.id, 1]);
          } else {
            s.ev.push(['cathit', cat.id]);
          }
          break;
        }
      }
    } else if (code === 'e') {
      var wrapped = s.leaves[arg];
      if (wrapped && wrapped.wrap > 0) {
        wrapped.wrap--;
        s.ev.push([wrapped.wrap ? 'wraphit' : 'unwrap', arg]);
      }
    }
  }

  /**
   * One tick: what the player did in it, and then the world. It changes the state given and returns it; state.ev
   * holds what happened in this tick, for the page.
   *
   * @param {Object} s
   * @param {Array} actions [[code, arg], …]
   * @param {Array} scr the script
   * @return {Object}
   */
  function step(s, actions, scr) {
    var cfg = LEVELS[s.level];
    var i, j, leaf;
    s.ev = [];
    if (s.over) {
      return s;
    }
    if (s.t % 10 === 0) {
      s.rate = 0;
    }
    for (i = 0; actions && i < actions.length; i++) {
      act(s, cfg, actions[i]);
    }

    // --- The hours. With «waiting», the last day holds while an acorn ripens (Sendero).
    if (!s.waiting) {
      s.tod++;
    }
    s.t++;
    if (s.tod === cfg.day - cfg.dusk) {
      s.ev.push(['dusk', nightcost(s)]);
    }
    if (s.tod === cfg.day) {
      if (s.day >= cfg.days && s.ease < 2) {
        // The end of the last day: autumn, unless an acorn already on the branch is about to fall (Sendero).
        if (s.ripe + s.growing.length >= 3 && cfg.waits) {
          s.waiting = 1;
          s.tod--;
        } else {
          s.over = 2;
          s.cause = 'autumn';
          s.ev.push(['lose', 'autumn', s.ripe]);
          return s;
        }
      } else {
        s.cost = nightcost(s);
        s.paid = 0;
        s.hunger = 0;
        s.had = s.sugar;
        // The night is not for waiting: caterpillars come down in the dark too (what was still to come by day does not).
        s.late = [];
        for (i = 0; i < cfg.nightcats[(s.day < cfg.days ? s.day : cfg.days) - 1]; i++) {
          s.late.push([CAT, s.day * 7 + i * 3, 15 + i * 30]);
        }
        s.stats.nights.push(s.sugar >= s.cost ? 1 : 0);
        s.ev.push(['night', s.cost]);
      }
    }
    if (s.tod >= cfg.day + cfg.night) {
      // Dawn: the lane of the day, by how the play goes (and never by the clock).
      s.day++;
      s.tod = 0;
      var lane = 1;
      if (s.lost >= 2 || s.hungry > 0) {
        lane = 0;
      } else if (s.lost === 0 && s.had >= 2 * s.cost) {
        lane = 2;
      }
      if (s.ease >= 1 && lane > 0) {
        lane--;
      }
      s.lane = lane;
      s.lost = 0;
      s.hungry = 0;
      for (i = 0; i < 9; i++) {
        if (s.leaves[i]) {
          s.leaves[i].bites = 0;
        }
      }
      var w = cfg.water[(s.day < cfg.days ? s.day : cfg.days) - 1];
      s.ev.push(['dawn', s.day, lane]);
      if (w !== s.water) {
        s.water = w;
        s.ev.push(['water', w]);
      }
      // In the first place the tree spends what was left in the jar on a new leaf at dawn, as a real oak does in
      // spring: the child who keeps filling the jar sees that sugar is for growing, and the tree reaches its acorns.
      var sproutcost = leafcost(s);
      if (cfg.autoleaf && freebud(s) >= 0 && s.sugar >= sproutcost) {
        var sprout = freebud(s);
        s.leaves[sprout] = {born: s.born++, prog: 0, stored: 0, bites: 0, wrap: 0, full: 0, wet: 0, lit: 0};
        spend(s, sproutcost);
        flags(s, cfg);
        s.ev.push(['autoleaf', sprout, s.leaves[sprout].wet]);
      }
    }
    var dark = s.tod >= cfg.day;

    // --- The night spends what was kept: one sugar at a time, spread over the night.
    if (dark && s.paid < s.cost) {
      var into = s.tod - cfg.day;
      if (into * (s.cost + 1) >= (s.paid + 1) * cfg.night) {
        s.paid++;
        if (s.sugar > 0) {
          s.sugar--;
          s.ev.push(['nightpay', s.sugar]);
        } else {
          s.hunger++;
          s.hungry++;
          s.ev.push(['hunger', s.hunger]);
          if (s.hunger % 2 === 0) {
            // The newest leaf falls; in Sendero, never the last one.
            var newest = -1;
            for (i = 0; i < 9; i++) {
              if (s.leaves[i] && (newest < 0 || s.leaves[i].born > s.leaves[newest].born)) {
                newest = i;
              }
            }
            if (newest >= 0 && !((cfg.lastleaf || s.ease >= 2) && alive(s) <= 1)) {
              drop(s, newest, 'night');
            }
          }
        }
      }
    }

    // --- What the script brings (by day, never at night).
    if (!s.waiting) {
      arrive(s, cfg, scr);
    }

    // --- The clouds.
    for (i = 0; i < s.clouds.length; i++) {
      var c = s.clouds[i];
      c.age++;
      c.calm++;
      if (c.age === 60) {
        s.ev.push(['shade', c.id]);
      }
      if (c.age > 60) {
        c.shade++;
      }
      if (c.kind === STORM && c.calm >= 40 && c.hp < cfg.cloudhp[STORM]) {
        c.hp = cfg.cloudhp[STORM];
        c.calm = 0;
        s.ev.push(['cloudback', c.id, c.hp]);
      }
      if (c.age >= (c.kind === STORM ? 240 : 140) || dark) {
        if (c.age >= 60) {
          s.stats.clear.push(c.shade);
        }
        s.clouds.splice(i, 1);
        i--;
        s.ev.push(['cloudgone', c.id, 0]);
      }
    }

    // --- The lassos of thread (Cumbre): two seconds of warning, and the leaf is wrapped.
    for (i = 0; i < s.lassos.length; i++) {
      var lasso = s.lassos[i];
      lasso.k++;
      if (lasso.k >= 20) {
        if (s.leaves[lasso.slot]) {
          s.leaves[lasso.slot].wrap = 2;
          s.ev.push(['wrap', lasso.slot]);
        }
        s.lassos.splice(i, 1);
        i--;
      }
    }

    // --- The caterpillars: down the thread, a bite every so often, and on to the next leaf.
    for (i = 0; i < s.cats.length; i++) {
      var cat = s.cats[i];
      cat.k++;
      if (cat.st !== 2 && !s.leaves[cat.slot]) {
        cat.st = 2;
        cat.k = 0;
      }
      if (cat.st === 0 && cat.k >= (s.steps ? 40 : 30)) {
        cat.st = 1;
        cat.k = 0;
        s.ev.push(['catland', cat.id, cat.slot]);
      } else if (cat.st === 1 && cat.k >= cfg.bite) {
        cat.k = 0;
        leaf = s.leaves[cat.slot];
        if (leaf.bites >= 2 && (s.bird > 0 || s.ease >= 2)) {
          // The blue tit takes the first caterpillar that was about to finish a leaf.
          s.bird--;
          s.stats.saved++;
          s.cats.splice(i, 1);
          i--;
          s.ev.push(['catgone', cat.id, 2]);
          continue;
        }
        leaf.bites++;
        s.ev.push(['bite', cat.id, cat.slot, leaf.bites]);
        if (leaf.bites >= 3) {
          drop(s, cat.slot, 'cat');
          cat.st = 2;
          cat.k = 0;
        }
      } else if (cat.st === 2 && cat.k >= 40) {
        var next = nearest(s, BUDX[cat.slot]);
        if (next < 0) {
          s.cats.splice(i, 1);
          i--;
          s.ev.push(['catgone', cat.id, 0]);
        } else {
          cat.slot = next;
          cat.st = 1;
          cat.k = 0;
          s.ev.push(['catland', cat.id, next]);
        }
      }
    }

    // --- The leaves make sugar: only with light, water and air, the three at once.
    flags(s, cfg);
    // While it is a sprout or a seedling it still draws on what the acorn kept: its leaves work faster.
    var every = s.stage <= 2 ? cfg.fast : cfg.make;
    for (i = 0; i < 9; i++) {
      leaf = s.leaves[i];
      if (!leaf) {
        continue;
      }
      if (leaf.lit && leaf.wet && !leaf.wrap && leaf.stored < KEEP) {
        leaf.prog++;
        if (leaf.prog >= every) {
          leaf.prog = 0;
          leaf.stored++;
          s.made++;
          s.ev.push(['sugar', i, leaf.stored]);
        }
      }
      leaf.full = leaf.stored >= KEEP ? leaf.full + 1 : 0;
    }

    // --- The creature picks a leaf that has been full for a while (slower than a child).
    if (s.helper > 0) {
      s.helper--;
    } else {
      var pick = -1;
      for (i = 0; i < 9; i++) {
        leaf = s.leaves[i];
        if (leaf && leaf.full >= cfg.helperwait && (pick < 0 || leaf.full > s.leaves[pick].full)) {
          pick = i;
        }
      }
      if (pick >= 0) {
        leaf = s.leaves[pick];
        s.sugar += leaf.stored;
        s.ev.push(['collect', pick, leaf.stored, 1]);
        leaf.stored = 0;
        leaf.full = 0;
        s.helper = cfg.helper;
      }
    }

    // --- The acorns ripen; the third one wins.
    for (i = 0; i < s.growing.length; i++) {
      s.growing[i]--;
      if (s.growing[i] <= 0) {
        s.growing.splice(i, 1);
        i--;
        s.ripe++;
        s.ev.push(['ripe', s.ripe]);
      }
    }
    if (s.ripe >= 3) {
      s.over = 1;
      s.stage = 5;
      s.stats.winday = s.day;
      s.ev.push(['win', s.day]);
      return s;
    }
    if (s.waiting && s.ripe + s.growing.length < 3) {
      s.waiting = 0;
    }

    // --- Nothing left: no leaves, and no sugar on the way for one.
    if (alive(s) === 0 && s.sugar < leafcost(s) && s.ease < 2) {
      s.over = 2;
      s.cause = s.stats.eaten > s.stats.fallen ? 'cats' : 'sugar';
      s.ev.push(['lose', s.cause, s.ripe]);
      return s;
    }
    if (alive(s) === 0 && s.ease >= 2 && s.sugar < leafcost(s)) {
      // Sendero, the third time: the acorn still has a leaf in it.
      s.leaves[0] = {born: s.born++, prog: 0, stored: 0, bites: 0, wrap: 0, full: 0, wet: 0, lit: 0};
      s.ev.push(['leaf', 0, 1]);
    }

    // --- How much is asking for the player at once (for the music and for the measures).
    var urgent = s.cats.length;
    for (i = 0; i < s.clouds.length; i++) {
      urgent += s.clouds[i].age >= 60 ? 1 : 0;
    }
    for (j = 0; j < 9; j++) {
      urgent += s.leaves[j] && s.leaves[j].wrap ? 1 : 0;
    }
    s.urgent = urgent;
    if (urgent > s.stats.most) {
      s.stats.most = urgent;
    }
    return s;
  }

  /** Does this touch make the world go on in «sin prisa»? Picking sugar does not. */
  function advances(code) {
    return code !== 'c';
  }

  /**
   * The log of a play as text, «31r;52c0;118h», and back.
   *
   * @param {Array} entries [[tick, code, arg], …]
   * @return {string}
   */
  function pack(entries) {
    var out = [];
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      out.push(e[0] + e[1] + (e[2] === undefined || e[2] === null ? '' : e[2]));
    }
    return out.join(';');
  }

  function unpack(text) {
    var out = [];
    var parts = text ? text.split(';') : [];
    for (var i = 0; i < parts.length; i++) {
      var m = /^(\d+)([a-z])(\d*)$/.exec(parts[i]);
      if (m) {
        out.push([parseInt(m[1], 10), m[2], m[3] === '' ? undefined : parseInt(m[3], 10)]);
      }
    }
    return out;
  }

  /**
   * Plays a log again from its seed, as the server does, and returns the final state. In real time each entry is
   * done at its tick; in «sin prisa» (opts.steps) each touch that is not picking moves the world two seconds.
   *
   * @param {string} level
   * @param {number} seed
   * @param {string} log
   * @param {Object} opts
   * @return {Object}
   */
  function replay(level, seed, log, opts) {
    var scr = script(level, seed);
    var s = start(level, scr, opts);
    var entries = unpack(log);
    var cfg = LEVELS[level];
    var limit = (cfg.days * (cfg.day + cfg.night) + 600) * (opts && opts.ease >= 2 ? 4 : 1);
    var i = 0;
    var k;
    if (opts && opts.steps) {
      for (i = 0; i < entries.length && !s.over; i++) {
        if (advances(entries[i][1])) {
          step(s, [[entries[i][1], entries[i][2]]], scr);
          for (k = 1; k < 20 && !s.over; k++) {
            step(s, [], scr);
          }
        } else {
          // Picking does not move the world: it is done at once, outside any tick.
          act(s, cfg, [entries[i][1], entries[i][2]]);
          s.rate = 0;
        }
      }
      return s;
    }
    while (!s.over && s.t < limit) {
      var now = [];
      while (i < entries.length && entries[i][0] <= s.t) {
        now.push([entries[i][1], entries[i][2]]);
        i++;
      }
      if (i >= entries.length && !now.length && opts && opts.stop) {
        break;
      }
      step(s, now, scr);
    }
    return s;
  }

  /** What is kept of a play: the result and the three signals for the teacher (water, night and light). */
  function result(s) {
    var clear = s.stats.clear.slice().sort(function(a, b) {
      return a - b;
    });
    return {
      v: V, level: s.level, won: s.over === 1 ? 1 : 0, cause: s.cause, acorns: s.ripe, day: s.day, ticks: s.t,
      eaten: s.stats.eaten, fallen: s.stats.fallen,
      water: s.stats.dry, night: s.stats.nights, light: clear.length ? clear[idiv(clear.length, 2)] : -1
    };
  }

  return {
    V: V, LEVELS: LEVELS, BUDS: BUDS, BUDX: BUDX, STAGEAT: STAGEAT, KEEP: KEEP, RIPEN: RIPEN, ROOTMAX: ROOTMAX, DRINK: DRINK,
    CLOUD: CLOUD, BIGCLOUD: BIGCLOUD, STORM: STORM, CAT: CAT, FATCAT: FATCAT, THREADS: THREADS,
    script: script, start: start, step: step, act: act, replay: replay, pack: pack, unpack: unpack, result: result,
    alive: alive, leafcost: leafcost, rootcost: rootcost, acorncost: acorncost, freebud: freebud, nightcost: nightcost,
    night: night, dusk: dusk, advances: advances, idiv: idiv, rnd: rnd
  };
});
