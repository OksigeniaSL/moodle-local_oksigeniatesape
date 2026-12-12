/**
 * moltsim: the rules of «Cinco mudas» and nothing else. No Phaser, no DOM, no clock, no Math.random.
 *
 * A monarch caterpillar eats milkweed leaves and grows. Its skin does not grow: when it is full the caterpillar can eat
 * no more and goes slower, and it has to stop to moult. While it moults it cannot move. Five moults: the fifth is the
 * chrysalis, and for that it has to hang from a twig. The days go by (fourteen, about two weeks, as a real one): the
 * chrysalis has to be made before they run out. In the second place paper wasps come, and a caterpillar under a big
 * leaf is not seen; in the third the Embrollo mixes leaves of other plants among the milkweed, and only the creature's
 * nose tells them apart.
 *
 * - Whole numbers only. One step is a twentieth of a second. Positions in sixteenths of a pixel of the 1440 × 810 scene.
 * - The same seed gives the same plant; the same plant and the same touches give the same weeks, here and in PHP.
 * - Written to be ported line by line to classes/local/moltsim.php: plain arrays, idiv(), the 31-bit generator of rnd(),
 *   no closures over state, no floats.
 *
 *   var c = MoltSim.course('algodoncillo', seed);
 *   var s = MoltSim.start('algodoncillo', c, {first: 1, ease: 0, steps: 0});
 *   MoltSim.step(s, [['g', 700, 400]], c);   // one step with what was touched in it
 *   MoltSim.replay('algodoncillo', seed, log, opts) // what the server does with the log
 */
(function(root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MoltSim = factory();
  }
})(this, function() {
  'use strict';

  /** The version of the rules: it changes when a rule or a number does. */
  var V = 3;

  function idiv(a, b) {
    return (a - a % b) / b;
  }

  function rnd(x) {
    return (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
  }

  function isqrt(n) {
    return n > 0 ? Math.floor(Math.sqrt(n)) : 0;
  }

  /** Steps a second. */
  var TPS = 20;
  /** Sub-pixels a pixel. */
  var SUB = 16;
  /** Where the caterpillar can crawl, in pixels (the creature sits low on the left, the bars go on top). */
  var MINX = 150, MAXX = 1390, MINY = 110, MAXY = 640;
  /** Where it starts, in pixels. */
  var STARTX = 330, STARTY = 470;
  /** Steps a day. */
  var DAY = 100;
  /** Each skin, from the first to the fifth: speed (sub-pixels a step), the mouth's reach (px), steps a bite takes,
   *  bites until the skin is full, and what a bite adds to the weight (the first caterpillar weighs 1). */
  var SPD = [80, 90, 100, 110, 120];
  var MOUTH = [12, 15, 18, 21, 24];
  var BITE = [10, 9, 8, 7, 6];
  var CAP = [5, 7, 9, 11, 13];
  var WT = [3, 8, 22, 50, 92];
  /** A full skin slows it down to this many tenths. */
  var TIGHT = 6;
  /** Steps it has to stay still, full, before it moults; the moult; the chrysalis. */
  var STILL = 16, MOLT = 36, CHRY = 40;
  /** A leaf's radius (px) and the bites it has at least (and up to two more). */
  var LEAFR = 34, LEAFB = 3;
  /** Leaves on the plant at once; places where leaves grow; steps until an eaten leaf grows again somewhere else. */
  var NLEAF = 5, NSLOT = 14, REGROW = 40;
  /** A twig to hang the chrysalis from: how near it has to stop (px). */
  var PERCH = 44;
  /** Leaves of other plants: steps spitting one out. */
  var PUAJ = 250;
  /** The nose: steps the smell shows, and steps until it can smell again. */
  var SMELL = 100, SMELLGAP = 160;
  /** Days that run out with the caterpillar already on its way to a twig, full in its last skin: it may still arrive
   *  for this many steps more. */
  var GRACE = 200;
  /** Paper wasps: steps of warning before one comes, steps it stays, its speed (sub-pixels a step), how near it stings
   *  (px), steps between one and the next (and up to more), steps the caterpillar hangs from its silk after a sting. */
  var WARN = 40, WLIFE = 140, WSPD = 150, STING = 34, WGAP = 240, WGAPR = 80, DROP = 160;
  /** A wasp that does not see the caterpillar gives up this many times faster. */
  var LOST = 4;
  /** A big leaf hides the caterpillar when its head is inside the leaf: an ellipse of these half-axes (px), the size of
   *  the drawn leaf, about 190 × 100. */
  var COVERX = 95, COVERY = 50;

  /**
   * The three places.
   * - days: days before the chrysalis has to be made; first: days the first time;
   * - wasps: whether wasps come (and the big leaves that hide); wrongpm: per mille of new leaves from other plants.
   */
  var LEVELS = {
    algodoncillo: {days: 14, first: 14, wasps: 0, wrongpm: 0},
    avispas: {days: 17, first: 17, wasps: 1, wrongpm: 0},
    cambiadas: {days: 16, first: 16, wasps: 0, wrongpm: 450}
  };

  /** Pulls a number from 0 to n - 1 off the generator in g (an object with r). */
  function pick(g, n) {
    g.r = rnd(g.r);
    return idiv(g.r, 256) % n;
  }

  function dist2(ax, ay, bx, by) {
    return (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
  }

  /**
   * The plant: the places where leaves grow (slots, [x, y]), the big leaves that hide (covers, [x, y, half-width,
   * half-height], only where wasps come) and the two twigs for the chrysalis (perches, [x, y]), all in pixels.
   */
  function course(level, seed) {
    var cfg = LEVELS[level];
    var c = {level: level, seed: seed, r: seed & 0x7fffffff, slots: [], covers: [], perches: []};
    var i, k, x, y, ok;
    pick(c, 7);
    c.perches.push([250 + pick(c, 220), 150 + pick(c, 70)]);
    c.perches.push([1010 + pick(c, 260), 150 + pick(c, 70)]);
    if (cfg.wasps) {
      for (k = 0; k < 200 && c.covers.length < 3; k++) {
        x = 300 + idiv(c.covers.length * 1000, 3) + pick(c, 200);
        y = 300 + pick(c, 250);
        ok = 1;
        for (i = 0; i < c.perches.length; i++) {
          if (dist2(x, y, c.perches[i][0], c.perches[i][1]) < 170 * 170) {
            ok = 0;
          }
        }
        if (ok) {
          c.covers.push([x, y, COVERX, COVERY]);
        }
      }
    }
    for (k = 0; k < 600 && c.slots.length < NSLOT; k++) {
      x = 220 + pick(c, 1120);
      y = 140 + pick(c, 480);
      ok = 1;
      for (i = 0; i < c.slots.length; i++) {
        if (dist2(x, y, c.slots[i][0], c.slots[i][1]) < 118 * 118) {
          ok = 0;
        }
      }
      for (i = 0; i < c.covers.length; i++) {
        if (dist2(x, y, c.covers[i][0], c.covers[i][1]) < (c.covers[i][2] + 30) * (c.covers[i][2] + 30)) {
          ok = 0;
        }
      }
      for (i = 0; i < c.perches.length; i++) {
        if (dist2(x, y, c.perches[i][0], c.perches[i][1]) < 90 * 90) {
          ok = 0;
        }
      }
      if (ok) {
        c.slots.push([x, y]);
      }
    }
    return c;
  }

  /** A new leaf on slot j: [id, x, y, bites, kind (0 milkweed, 1 another plant), known, slot]. */
  function grow(s, c, j, cfg) {
    var k = 0, good = 0, i;
    for (i = 0; i < s.leaves.length; i++) {
      if (s.leaves[i][4] === 0) {
        good++;
      }
    }
    var r = pick(s, 1000);
    if (cfg.wrongpm > 0 && r < cfg.wrongpm && good >= 3) {
      k = 1;
    }
    var known = k === 1 && s.smellto > s.t ? 1 : 0;
    s.leaves.push([s.nextid, c.slots[j][0], c.slots[j][1], LEAFB + pick(s, 3), k, known, j]);
    s.ev.push(['brota', s.nextid]);
    s.nextid++;
  }

  function slotfree(s, j) {
    for (var i = 0; i < s.leaves.length; i++) {
      if (s.leaves[i][6] === j) {
        return false;
      }
    }
    return true;
  }

  function start(level, c, opts) {
    var cfg = LEVELS[level];
    opts = opts || {};
    var first = opts.first ? 1 : 0, ease = opts.ease || 0;
    var s = {
      level: level, t: 0, x: STARTX * SUB, y: STARTY * SUB, tx: STARTX, ty: STARTY, r: (c.seed * 7 + 3) & 0x7fffffff,
      inst: 0, eaten: 0, w: 1, full: 0, bt: 0, bl: 0, still: 0, molt: 0, chry: 0, drop: 0, puaj: 0, moving: 0,
      leaves: [], nextid: 1, sprouts: [], wasp: [], nextwasp: 0, warn: [], stings: 0, puajs: 0, smells: 0,
      smellnext: 0, smellto: -1, smellfirst: -1, molts: 0, hidmolts: 0, bites: 0, seek: 0, over: 0, won: 0, day: 0,
      ev: [], steps: opts.steps ? 1 : 0, busy: 0, refused: 0, refusals: 0, queued: 0, walk: 0, eat: 0, grace: 0,
      first: first, ease: ease > 2 ? 2 : ease, mercy: 0,
      end: (first ? cfg.first : cfg.days) * DAY
    };
    if (s.ease >= 1) {
      s.end += 2 * DAY;
    }
    if (cfg.wasps) {
      s.nextwasp = 140;
    }
    var j, n = 0;
    for (j = 0; j < c.slots.length && n < NLEAF; j++) {
      if (dist2(c.slots[j][0], c.slots[j][1], STARTX, STARTY) >= 150 * 150) {
        grow(s, c, j, cfg);
        n++;
      }
    }
    s.ev = [];
    return s;
  }

  /** Whether a point (px) is inside a big leaf, its ellipse shrunk by «m» pixels. */
  function incover(cv, x, y, m) {
    var rx = cv[2] - m, ry = cv[3] - m, dx = x - cv[0], dy = y - cv[1];
    return dx * dx * ry * ry + dy * dy * rx * rx <= rx * rx * ry * ry;
  }

  /** Whether the caterpillar is under a big leaf. */
  function hidden(s, c) {
    var hx = idiv(s.x, SUB), hy = idiv(s.y, SUB);
    for (var i = 0; i < c.covers.length; i++) {
      if (incover(c.covers[i], hx, hy, 0)) {
        return true;
      }
    }
    return false;
  }

  /** Whether it is at a twig. */
  function atperch(s, c) {
    var hx = idiv(s.x, SUB), hy = idiv(s.y, SUB);
    for (var i = 0; i < c.perches.length; i++) {
      if (dist2(hx, hy, c.perches[i][0], c.perches[i][1]) <= PERCH * PERCH) {
        return true;
      }
    }
    return false;
  }

  /** What a touch does. a: ['g', x, y] crawl there ('f' is the same, from «Sin prisa»); ['q'] stop where it is; ['o']
   *  smell; ['s'] «Sin prisa» switched on or off in the middle of a game. Any touch wakes the world of «Sin prisa». */
  function act(s, a, c) {
    var w = a[0];
    s.busy = 1;
    if (w === 's') {
      s.steps = s.steps ? 0 : 1;
    }
    if (w === 'g' || w === 'f') {
      var x = a[1], y = a[2];
      s.tx = x < MINX ? MINX : (x > MAXX ? MAXX : x);
      s.ty = y < MINY ? MINY : (y > MAXY ? MAXY : y);
      // While it moults or hangs from its silk it cannot go: the touch waits, and it goes there after.
      s.queued = s.molt > 0 || s.drop > 0 ? 1 : 0;
    }
    if (w === 'q') {
      s.tx = idiv(s.x, SUB);
      s.ty = idiv(s.y, SUB);
    }
    if (w === 'o' && LEVELS[s.level].wrongpm > 0 && s.t >= s.smellnext) {
      s.smellto = s.t + SMELL;
      s.smellnext = s.t + SMELLGAP;
      s.smells++;
      if (s.smellfirst < 0 && s.puajs === 0) {
        s.smellfirst = s.t;
      }
      for (var i = 0; i < s.leaves.length; i++) {
        if (s.leaves[i][4] === 1) {
          s.leaves[i][5] = 1;
        }
      }
      s.ev.push(['olfato']);
    }
  }

  /** In «Sin prisa», whether the world is waiting for a touch: the days only go by while the caterpillar does
   *  something, or while a wasp (or its warning) is about: a caterpillar hidden and still under a big leaf waits for
   *  the wasp to give up, and the wasp does not wait for it. */
  function waiting(s) {
    return s.steps === 1 && !s.busy && !s.over && s.wasp.length === 0 && s.warn.length === 0;
  }

  /** The nearest leaf it can eat within reach of its mouth, or -1. */
  function reachable(s) {
    var best = -1, bd = 0, reach = (LEAFR + MOUTH[s.inst]) * SUB;
    for (var i = 0; i < s.leaves.length; i++) {
      var l = s.leaves[i];
      if (l[3] <= 0 || (l[4] === 1 && l[5] === 1)) {
        continue;
      }
      var ld = dist2(l[1] * SUB, l[2] * SUB, s.x, s.y);
      if (ld <= reach * reach && (best < 0 || ld < bd)) {
        best = i;
        bd = ld;
      }
    }
    return best;
  }

  /** Whether the caterpillar is doing something: on its way, eating, about to moult or moulting, hanging from its
   *  silk, spitting, making its chrysalis. */
  function busy(s, c) {
    if (s.molt > 0 || s.chry > 0 || s.drop > 0 || s.puaj > 0) {
      return true;
    }
    if (s.x !== s.tx * SUB || s.y !== s.ty * SUB) {
      return true;
    }
    if (s.full) {
      return s.inst < 4 || atperch(s, c);
    }
    return reachable(s) >= 0;
  }

  /** Whether the touch it goes to is at a twig. */
  function aimsperch(s, c) {
    for (var i = 0; i < c.perches.length; i++) {
      if (dist2(s.tx, s.ty, c.perches[i][0], c.perches[i][1]) <= PERCH * PERCH) {
        return true;
      }
    }
    return false;
  }

  /** The wasp: comes after its warning, goes for the caterpillar it sees, wanders when it does not, and leaves. */
  function wasps(s, c) {
    if (s.wasp.length === 0 && s.warn.length === 0 && s.t === s.nextwasp - WARN) {
      var side = pick(s, 3), x, y;
      if (side === 0) {
        x = -40;
        y = 180 + pick(s, 400);
      } else if (side === 1) {
        x = 1480;
        y = 180 + pick(s, 400);
      } else {
        x = 300 + pick(s, 840);
        y = -40;
      }
      s.warn = [x, y];
      s.ev.push(['aviso', x, y]);
    }
    if (s.wasp.length === 0 && s.warn.length > 0 && s.t >= s.nextwasp) {
      s.wasp = [s.warn[0] * SUB, s.warn[1] * SUB, WLIFE, 720, 400, 0];
      s.warn = [];
      s.ev.push(['avispa']);
    }
    if (s.wasp.length === 0) {
      return;
    }
    var wp = s.wasp;
    var unseen = s.drop > 0 || s.chry > 0 || hidden(s, c);
    wp[2] -= unseen ? LOST : 1;
    var tx, ty;
    if (!unseen) {
      tx = s.x;
      ty = s.y;
    } else {
      wp[5]--;
      if (wp[5] <= 0) {
        wp[3] = 200 + pick(s, 1040);
        wp[4] = 120 + pick(s, 480);
        wp[5] = 24;
      }
      tx = wp[3] * SUB;
      ty = wp[4] * SUB;
    }
    var dx = tx - wp[0], dy = ty - wp[1];
    var d = isqrt(dx * dx + dy * dy);
    var sp = WSPD - (s.ease >= 1 ? 24 : 0);
    if (d <= sp) {
      wp[0] = tx;
      wp[1] = ty;
    } else {
      wp[0] += idiv(dx * sp, d);
      wp[1] += idiv(dy * sp, d);
    }
    if (!unseen && dist2(wp[0], wp[1], s.x, s.y) <= STING * SUB * STING * SUB) {
      s.drop = DROP;
      if (s.molt > 0) {
        s.molt = 0;
      }
      s.still = 0;
      s.stings++;
      s.ev.push(['pica']);
      s.wasp = [];
      s.nextwasp = s.t + WGAP + pick(s, WGAPR) + (s.ease >= 1 ? 60 : 0);
      return;
    }
    if (wp[2] <= 0) {
      s.ev.push(['escapa']);
      s.wasp = [];
      s.nextwasp = s.t + WGAP + pick(s, WGAPR) + (s.ease >= 1 ? 60 : 0);
    }
  }

  /** Next to a leaf of another plant it already knows: it turns its head away, once a stop. On its way (going), only
   *  for the leaf it was sent to, and it stops there. */
  function refuse(s, going) {
    var reach = (LEAFR + MOUTH[s.inst]) * SUB;
    for (var i = 0; i < s.leaves.length; i++) {
      var l = s.leaves[i];
      var near = dist2(l[1] * SUB, l[2] * SUB, s.x, s.y) <= reach * reach;
      var sent = dist2(l[1], l[2], s.tx, s.ty) <= LEAFR * LEAFR;
      if (l[4] === 1 && l[5] === 1 && s.refused !== l[0] && near && (!going || sent)) {
        s.refused = l[0];
        s.refusals++;
        s.ev.push(['rechaza', l[0]]);
        if (going) {
          s.tx = idiv(s.x, SUB);
          s.ty = idiv(s.y, SUB);
        }
        return;
      }
    }
  }

  /** One step: what was touched in it, then the world. */
  function step(s, actions, c) {
    var cfg = LEVELS[s.level];
    var i, l;
    s.ev = [];
    if (s.over) {
      return;
    }
    for (i = 0; i < actions.length; i++) {
      act(s, actions[i], c);
    }
    if (waiting(s)) {
      return;
    }
    s.t++;
    if (s.t % DAY === 0) {
      s.ev.push(['dia', idiv(s.t, DAY)]);
    }
    if (s.drop > 0) {
      s.drop--;
      if (s.drop === 0) {
        s.ev.push(['vuelve']);
        if (!s.queued) {
          s.tx = idiv(s.x, SUB);
          s.ty = idiv(s.y, SUB);
        }
        s.queued = 0;
      }
    } else if (s.puaj > 0) {
      s.puaj--;
    } else if (s.chry > 0) {
      s.chry--;
      if (s.chry === 0) {
        s.won = 1;
        s.over = 1;
        s.day = idiv(s.t, DAY) + 1;
        s.ev.push(['gana']);
        return;
      }
    } else if (s.molt > 0) {
      s.molt--;
      if (s.molt === 0) {
        s.inst++;
        s.eaten = 0;
        s.full = 0;
        s.molts++;
        s.still = 0;
        if (!s.queued) {
          s.tx = idiv(s.x, SUB);
          s.ty = idiv(s.y, SUB);
        }
        s.queued = 0;
        s.ev.push(['muda', s.inst]);
      }
    } else {
      // Crawls towards the touch.
      var dx = s.tx * SUB - s.x, dy = s.ty * SUB - s.y;
      var d = isqrt(dx * dx + dy * dy);
      var sp = SPD[s.inst];
      if (s.full) {
        sp = idiv(sp * TIGHT, 10);
      }
      if (d <= sp) {
        s.moving = d > 0 ? 1 : 0;
        s.x = s.tx * SUB;
        s.y = s.ty * SUB;
      } else {
        s.moving = 1;
        s.x += idiv(dx * sp, d);
        s.y += idiv(dy * sp, d);
      }
      if (s.moving) {
        s.still = 0;
      } else {
        s.still++;
      }
      if (s.full && s.still >= STILL) {
        if (s.inst < 4) {
          // A moult counts as hidden when it starts under a big leaf: it cannot move until it ends.
          if (hidden(s, c)) {
            s.hidmolts++;
          }
          s.molt = MOLT;
          s.ev.push(['quieta']);
        } else if (atperch(s, c)) {
          s.chry = CHRY;
          s.ev.push(['cri']);
        } else if (s.still === STILL) {
          s.seek++;
          s.ev.push(['busca']);
        }
      }
      if (s.moving) {
        s.refused = 0;
        s.walk++;
        // Sent to a leaf of another plant it already knows: it stops as soon as it reaches it, and turns away.
        refuse(s, 1);
      }
      // Eats the nearest leaf it can reach.
      if (!s.full) {
        var best = reachable(s);
        if (best < 0) {
          s.bl = 0;
          s.bt = 0;
          if (!s.moving) {
            refuse(s);
          }
        } else {
          l = s.leaves[best];
          if (s.bl !== l[0]) {
            s.bl = l[0];
            s.bt = 0;
          }
          s.bt++;
          s.eat++;
          if (s.bt >= BITE[s.inst]) {
            s.bt = 0;
            if (l[4] === 1) {
              l[5] = 1;
              s.refused = l[0];
              s.puaj = PUAJ;
              s.puajs++;
              s.ev.push(['puaj', l[0]]);
            } else {
              l[3]--;
              s.eaten++;
              s.bites++;
              s.w += WT[s.inst];
              s.ev.push(['bocado', l[0]]);
              if (l[3] === 0) {
                s.ev.push(['comida', l[0]]);
                s.leaves.splice(best, 1);
                s.sprouts.push(s.t + REGROW);
                s.bl = 0;
              }
              if (s.eaten >= CAP[s.inst]) {
                s.full = 1;
                s.still = 0;
                s.ev.push(['llena', s.inst]);
              }
            }
          }
        }
      }
    }
    // Leaves grow again somewhere else on the plant.
    for (i = 0; i < s.sprouts.length; i++) {
      if (s.sprouts[i] <= s.t) {
        var j = -1, k;
        for (k = 0; k < NSLOT && j < 0; k++) {
          var tryj = pick(s, c.slots.length);
          if (slotfree(s, tryj) &&
              dist2(c.slots[tryj][0], c.slots[tryj][1], idiv(s.x, SUB), idiv(s.y, SUB)) >= 140 * 140) {
            j = tryj;
          }
        }
        if (j >= 0) {
          grow(s, c, j, cfg);
          s.sprouts.splice(i, 1);
          i--;
        } else {
          s.sprouts[i] = s.t + 10;
        }
      }
    }
    if (cfg.wasps) {
      wasps(s, c);
    }
    if (s.t >= s.end && !s.won && s.chry === 0) {
      if (s.full && s.inst === 4 && s.t < s.end + GRACE && aimsperch(s, c)) {
        // On its way to a twig when the days run out: it may still arrive.
        if (!s.grace) {
          s.grace = 1;
          s.ev.push(['llega']);
        }
      } else if (s.ease >= 2) {
        if (!s.mercy) {
          s.mercy = 1;
          s.ev.push(['espera']);
        }
      } else {
        s.over = 1;
        s.ev.push(['pierde']);
      }
    }
    s.busy = busy(s, c) ? 1 : 0;
  }

  function pack(entries) {
    var out = [];
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      out.push(e[0] + e[1] + (e.length > 2 ? e[2] + '.' + e[3] : ''));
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
      var m = /^(\d+)([gofqs])(?:(\d+)\.(\d+))?$/.exec(parts[i]);
      if (!m) {
        continue;
      }
      var e = [parseInt(m[1], 10), m[2]];
      if (m[2] === 'g' || m[2] === 'f') {
        if (m[3] === undefined) {
          continue;
        }
        e.push(parseInt(m[3], 10));
        e.push(parseInt(m[4], 10));
      }
      out.push(e);
    }
    return out;
  }

  /** The server's way: the weeks again from the seed and the log, with at most 14 touches in a second. */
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

  /** What the server keeps of a game. */
  function result(s) {
    return {
      won: s.won, day: s.day, w: s.w, inst: s.inst, molts: s.molts, bites: s.bites, stings: s.stings,
      hidmolts: s.hidmolts, puajs: s.puajs, refusals: s.refusals, smells: s.smells, smellfirst: s.smellfirst,
      seek: s.seek, walk: s.walk, eat: s.eat, t: s.t
    };
  }

  return {
    V: V, TPS: TPS, SUB: SUB, DAY: DAY, LEVELS: LEVELS, SMELL: SMELL, SMELLGAP: SMELLGAP, CAP: CAP, WT: WT,
    SPD: SPD, MOUTH: MOUTH, LEAFR: LEAFR, PERCH: PERCH, MOLT: MOLT, CHRY: CHRY, STILL: STILL, DROP: DROP, WARN: WARN, PUAJ: PUAJ,
    MINX: MINX, MAXX: MAXX, MINY: MINY, MAXY: MAXY, STARTX: STARTX, STARTY: STARTY, COVERX: COVERX, COVERY: COVERY,
    isqrt: isqrt, idiv: idiv, hidden: hidden, incover: incover, atperch: atperch,
    course: course, start: start, step: step, waiting: waiting, pack: pack, unpack: unpack, replay: replay,
    result: result
  };
});
