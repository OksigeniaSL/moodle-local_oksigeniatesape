/**
 * darksim: the rules of «A oscuras» and nothing else. No Phaser, no DOM, no clock, no Math.random.
 *
 * The bat hunts moths at night in a dark forest. Touching shouts: a ring of sound goes out from where the bat is,
 * and every solid thing it reaches sends an echo back. The page draws a thing only when its echo comes back, where it
 * was when the sound reached it: what is near comes back sooner and brighter. Moths that hear drop when a shout reaches
 * them from close by. The Embrollo's wool swallows the echo; the creature's nose finds it.
 *
 * - Whole numbers only. One step is a twentieth of a second. Positions in sixteenths of a pixel of the 1440 × 810 scene.
 * - The same seed gives the same forest; the same forest and the same touches give the same night, here and in PHP.
 * - Written to be ported line by line to classes/local/darksim.php: plain arrays and objects, idiv(), the 31-bit
 *   generator of rnd(), no closures over state, no floats.
 *
 *   var c = DarkSim.course('bosque', seed);
 *   var s = DarkSim.start('bosque', c, {first: 1, ease: 0, steps: 0});
 *   DarkSim.step(s, [['g', 700, 400]], c);   // one step with what was touched in it
 *   DarkSim.replay('bosque', seed, log, opts) // what the server does with the log
 */
(function(root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DarkSim = factory();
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

  function isqrt(n) {
    return n > 0 ? Math.floor(Math.sqrt(n)) : 0;
  }

  /** Steps a second. */
  var TPS = 20;
  /** Sub-pixels a pixel. */
  var SUB = 16;
  /** Where the bat can fly, in pixels. */
  var MINX = 40, MAXX = 1400, MINY = 60, MAXY = 650;
  /** Where moths flutter, in pixels. */
  var MMINX = 100, MMAXX = 1340, MMINY = 90, MMAXY = 600;
  /** Where the bat starts, in pixels. */
  var STARTX = 220, STARTY = 380;
  /** The bat: top speed and how fast it turns (sub-pixels a step), the radius where it slows down to arrive (px), its
   *  own radius for knocks (px). */
  var VMAX = 240, ACC = 30, ARRIVE = 24, BATR = 16;
  /** The sound: pixels a step, and how far a ring lives. */
  var SOUND = 60, RINGMAX = 1700;
  /** Steps between two shouts, at least. */
  var SHOUTGAP = 3;
  /** Knocked against a branch, tangled in wool: steps without steering; after a knock, steps it cannot knock again. */
  var STUN = 14, TANGLE = 30, KNOCKCOOL = 8;
  /** The nose: steps it shows the wool, and steps until it can smell again. */
  var SMELL = 100, SMELLGAP = 160;
  /** A moth that hears drops for these steps, this many sub-pixels a step, a little after the shout reaches it (the
   *  steps it takes to react: a bat already on top of it still gets it). */
  var DIVE = 18, DIVESPEED = 220, ALERT = 3;
  /** Moths keep this far (px) from branches, rocks and wool, beyond the obstacle's own radius. */
  var KEEP = 40;
  /** The radius at the tip of each kind of obstacle (px): a branch, a rock and a vine get thinner to their tip, as
   *  the painted pieces do, and the knock follows the drawing. Index: the kind (2 branch, 3 rock, 4 wool, 5 vine). */
  var TIP = [0, 0, 5, 4, 6, 8];
  /** The third night in a row: the dinner is this small, and the creature helps from the start. */
  var EASYQUOTA = 3;
  /** Sixteen directions, cos and sin times 1000. */
  var DIRS = [[1000, 0], [924, 383], [707, 707], [383, 924], [0, 1000], [-383, 924], [-707, 707], [-924, 383],
    [-1000, 0], [-924, -383], [-707, -707], [-383, -924], [0, -1000], [383, -924], [707, -707], [924, -383]];
  /** The flutter of a moth, up and down, sub-pixels a step. */
  var BOB = [0, 10, 16, 10, 0, -10, -16, -10];

  /**
   * The three levels.
   * - night: steps until dawn; quota: moths it needs before dawn; maxm: moths in the air at once; spd: px a step;
   * - catch: px from the bat's centre to the moth's to catch it; hear: per mille of moths that hear, and from how many
   *   px they hear a shout; respawn: steps until a new moth after one is caught;
   * - first: what changes the first time (night, quota, spd, catch); wool: threads of the Embrollo; inwool: per mille of
   *   moths the Embrollo has covered in wool, that give no echo: only the creature's nose shows them.
   */
  var LEVELS = {
    bosque: {
      night: 1400, quota: 8, maxm: 2, spd: 8, catch: 44, hearpm: 0, hear: 0, respawn: 24, wool: 0, moon: 1,
      first: [1500, 6, 6, 52]
    },
    cueva: {
      night: 1500, quota: 7, maxm: 2, spd: 9, catch: 42, hearpm: 400, hear: 180, respawn: 24, wool: 0, moon: 0,
      first: [1500, 7, 9, 42]
    },
    marana: {
      night: 1500, quota: 6, maxm: 2, spd: 9, catch: 42, hearpm: 0, hear: 0, respawn: 24, wool: 4, moon: 1,
      inwool: 500, first: [1500, 6, 9, 42]
    }
  };

  /** Pulls a number from 0 to n - 1 off the generator in c (an object with r). */
  function pick(c, n) {
    c.r = rnd(c.r);
    return idiv(c.r, 256) % n;
  }

  /**
   * The forest: its obstacles, each [x1, y1, x2, y2, radius, kind], in pixels. Kinds: 2 branch, 3 rock (stalactite,
   * stalagmite), 4 wool (the echo does not see it), 5 hanging vine. The trunks behind (deco, their x) are only drawn:
   * the scene is seen from the side, and the bat flies between them. The generator goes on from where it leaves it.
   */
  function course(level, seed) {
    var cfg = LEVELS[level];
    var c = {level: level, seed: seed, r: seed & 0x7fffffff, obst: [], deco: []};
    var i, x, y, len;
    pick(c, 7);
    if (level === 'cueva') {
      // Stalactites from the roof and stalagmites from the floor, never two in the same column.
      for (i = 0; i < 6; i++) {
        x = 330 + i * 180 + pick(c, 90);
        len = 200 + pick(c, 180);
        c.obst.push([x, -20, x, len, 24, 3]);
      }
      for (i = 0; i < 4; i++) {
        x = 420 + i * 250 + pick(c, 80);
        len = 220 + pick(c, 130);
        c.obst.push([x, 830, x, 810 - len, 28, 3]);
      }
      return c;
    }
    // The trunks behind; a branch or two off them, out over the clearing; vines hanging from the leaves.
    var trunks = level === 'marana' ? 4 : 5;
    var gap = idiv(1060, trunks);
    for (i = 0; i < trunks; i++) {
      x = 360 + i * gap + pick(c, idiv(gap, 3));
      c.deco.push(x);
    }
    for (i = 0; i < trunks; i++) {
      var nb = pick(c, 3) === 0 ? 2 : 1;
      for (var b = 0; b < nb; b++) {
        y = 150 + pick(c, 380);
        len = 130 + pick(c, 110);
        var dir = pick(c, 2) === 0 ? -1 : 1;
        c.obst.push([c.deco[i], y, c.deco[i] + dir * len, y - 50 + pick(c, 40), 12, 2]);
      }
    }
    for (i = 0; i < 2; i++) {
      x = 300 + i * 560 + pick(c, 300);
      c.obst.push([x, -20, x + pick(c, 40) - 20, 140 + pick(c, 160), 10, 5]);
    }
    // The wool: threads of the Embrollo across from trunk to trunk, at the heights moths fly.
    for (i = 0; i < cfg.wool; i++) {
      var a = i % (trunks - 1);
      var y1 = (idiv(i, trunks - 1) % 2 === 0 ? 130 : 370) + pick(c, 200);
      var y2 = y1 - 90 + pick(c, 180);
      if (y2 < 110) {
        y2 = 110;
      }
      if (y2 > 590) {
        y2 = 590;
      }
      c.obst.push([c.deco[a] + 24, y1, c.deco[a + 1] - 24, y2, 6, 4]);
    }
    return c;
  }

  /**
   * The state at the start. opts: first (1 the first time at this level), ease (0, or lost once, or lost twice or more
   * in a row), steps (1 «Sin prisa»: the world moves only when told).
   */
  function start(level, c, opts) {
    var cfg = LEVELS[level];
    opts = opts || {};
    var first = opts.first ? 1 : 0, ease = opts.ease || 0;
    var s = {
      level: level, t: 0, x: STARTX * SUB, y: STARTY * SUB, vx: 0, vy: 0, tx: STARTX + 200, ty: STARTY,
      r: (c.seed * 7 + 3) & 0x7fffffff, moths: [], nextid: 1, nextspawn: 10, rings: [], reveals: [], wool: [],
      got: 0, shouts: 0, lastshout: -100, stun: 0, tangle: 0, smellto: -1, smellnext: 0, smells: 0, dives: 0,
      knocks: 0, knockcool: 0, tangles: 0, smellfirst: -1, buzz: 0, over: 0, won: 0, ev: [], steps: opts.steps ? 1 : 0, budget: 0,
      first: first, ease: ease > 2 ? 2 : ease, night: cfg.night, quota: cfg.quota, spd: cfg.spd, catch: cfg.catch,
      mercy: 0
    };
    // The first time, and after a loss: never harder than the first time (the blind player of the third whole path
    // was asked 8 moths after losing a night of 6).
    if (first || s.ease >= 1) {
      s.night = cfg.first[0];
      s.quota = cfg.first[1] < cfg.quota ? cfg.first[1] : cfg.quota;
      s.spd = cfg.first[2] < cfg.spd ? cfg.first[2] : cfg.spd;
      s.catch = cfg.first[3] > cfg.catch ? cfg.first[3] : cfg.catch;
    }
    if (s.ease >= 1) {
      s.night += 200;
      s.spd -= 1;
    }
    if (s.ease >= 2) {
      s.quota = s.quota < EASYQUOTA ? s.quota : EASYQUOTA;
      s.mercy = 1;
    }
    var i;
    for (i = 0; i < c.obst.length; i++) {
      s.wool.push(c.obst[i][5] === 4 ? 1 : 0);
    }
    // The bat never starts on a branch: the first height of these that is clear.
    var ys = [380, 330, 430, 280, 480, 230, 530, 180, 580];
    for (var j = 0; j < ys.length; j++) {
      var libre = true;
      for (i = 0; i < c.obst.length; i++) {
        if (segdist(STARTX, ys[j], c.obst[i]) <= c.obst[i][4] + BATR + 30) {
          libre = false;
          break;
        }
      }
      if (libre) {
        s.y = ys[j] * SUB;
        s.ty = ys[j];
        break;
      }
    }
    return s;
  }

  /** Distance in pixels from the point (px, py) to the obstacle o; all in pixels. */
  function segdist(px, py, o) {
    var ex = o[2] - o[0], ey = o[3] - o[1];
    var l2 = ex * ex + ey * ey;
    var k = (px - o[0]) * ex + (py - o[1]) * ey;
    if (k < 0) {
      k = 0;
    }
    if (k > l2) {
      k = l2;
    }
    var cx = o[0] + (l2 ? idiv(ex * k, l2) : 0), cy = o[1] + (l2 ? idiv(ey * k, l2) : 0);
    return isqrt((px - cx) * (px - cx) + (py - cy) * (py - cy));
  }

  /** The obstacle's radius at the point of it nearest to (px, py): from o[4] at its start to its tip's. */
  function radio(px, py, o) {
    var ex = o[2] - o[0], ey = o[3] - o[1];
    var l2 = ex * ex + ey * ey;
    var k = (px - o[0]) * ex + (py - o[1]) * ey;
    if (k < 0 || !l2) {
      k = 0;
    }
    if (k > l2) {
      k = l2;
    }
    var tip = TIP[o[5]] < o[4] ? TIP[o[5]] : o[4];
    return l2 ? o[4] - idiv((o[4] - tip) * idiv(k * 64, l2), 64) : o[4];
  }

  /** Whether (x, y), in pixels, is too near a branch, a rock or a thread of wool still there, for a moth. */
  function cerca(s, c, x, y) {
    for (var i = 0; i < c.obst.length; i++) {
      var o = c.obst[i];
      if (o[5] === 4 && !s.wool[i]) {
        continue;
      }
      if (segdist(x, y, o) < o[4] + KEEP) {
        return true;
      }
    }
    return false;
  }

  /** Puts a new moth in the air, away from the bat (or near it, when the night is helping). */
  function spawn(s, cfg, c) {
    var x = 0, y = 0, tries = 0;
    var bx = idiv(s.x, SUB), by = idiv(s.y, SUB);
    while (tries < 5) {
      x = MMINX + 20 + pick(s, MMAXX - MMINX - 40);
      y = MMINY + 20 + pick(s, MMAXY - MMINY - 40);
      var d = isqrt((x - bx) * (x - bx) + (y - by) * (y - by));
      if ((s.mercy ? d >= 160 && d <= 320 : d >= 320) && !cerca(s, c, x, y)) {
        break;
      }
      tries++;
    }
    // k: 0 a brown moth, 1 one that hears (a tiger moth), 2 one covered in wool (no echo).
    var k = pick(s, 1000) < cfg.hearpm ? 1 : (cfg.inwool && pick(s, 1000) < cfg.inwool ? 2 : 0);
    var m = {id: s.nextid, k: k, x: x * SUB, y: y * SUB, vx: 0, vy: 0, turn: 0, dive: 0, alert: 0, ph: pick(s, 8)};
    s.nextid++;
    heading(s, m);
    s.moths.push(m);
    s.ev.push(['nace', m.id]);
  }

  /** A new heading for a moth, and how long it keeps it. */
  function heading(s, m) {
    var d = DIRS[pick(s, 16)];
    // The one that hears, a tiger moth, is heavier and slower.
    var sp = m.k === 1 ? idiv(s.spd * 6, 10) : s.spd;
    m.vx = idiv(d[0] * sp * SUB, 1000);
    m.vy = idiv(d[1] * sp * SUB, 1000);
    m.turn = 6 + pick(s, 16);
  }

  /** What a touch does. a: ['g', x, y] shout and fly there; ['m', x, y] fly there quietly; ['o'] smell;
   *  in «Sin prisa», ['f', x, y] fly there half a second, ['h'] shout and wait a little. */
  function act(s, a) {
    var w = a[0];
    if (w === 'g' || w === 'm' || w === 'f') {
      var x = a[1], y = a[2];
      s.tx = x < MINX ? MINX : (x > MAXX ? MAXX : x);
      s.ty = y < MINY ? MINY : (y > MAXY ? MAXY : y);
      if (w === 'f') {
        s.budget += 10;
      }
    }
    if ((w === 'g' || w === 'h') && s.t - s.lastshout >= SHOUTGAP) {
      s.rings.push([s.x, s.y, s.t]);
      s.lastshout = s.t;
      s.shouts++;
      s.ev.push(['grito']);
    }
    if (w === 'h') {
      s.budget += 6;
    }
    if (w === 's') {
      // «Sin prisa» switched on or off in the middle of a night.
      s.steps = s.steps === 1 ? 0 : 1;
      s.budget = 0;
    }
    if (w === 'o' && s.t >= s.smellnext) {
      s.smellto = s.t + SMELL;
      s.smellnext = s.t + SMELLGAP;
      s.smells++;
      if (s.smellfirst < 0 && s.tangles === 0) {
        s.smellfirst = s.t;
      }
      s.ev.push(['olfato']);
    }
  }

  /** In «Sin prisa», whether the world is waiting for a touch. */
  function waiting(s) {
    return s.steps === 1 && s.budget <= 0 && s.stun === 0 && s.tangle === 0 && !s.over;
  }

  /** One step: what was touched in it, then the world. */
  function step(s, actions, c) {
    var cfg = LEVELS[s.level];
    var i, j, m, o, d;
    s.ev = [];
    if (s.over) {
      return;
    }
    for (i = 0; i < actions.length; i++) {
      act(s, actions[i]);
    }
    if (s.steps === 1) {
      // In «Sin prisa», a knock or the wool never leaves the bat waiting for touches: those steps go by alone.
      if (s.budget <= 0 && s.stun === 0 && s.tangle === 0) {
        return;
      }
      if (s.budget > 0) {
        s.budget--;
      }
    }
    s.t++;
    // The bat: steers towards the touch unless knocked or tangled.
    if (s.tangle > 0) {
      s.tangle--;
      s.vx = 0;
      s.vy = 0;
    } else if (s.stun > 0) {
      s.stun--;
      s.vx = idiv(s.vx * 7, 8);
      s.vy = idiv(s.vy * 7, 8);
    } else {
      var dx = s.tx * SUB - s.x, dy = s.ty * SUB - s.y;
      var dist = isqrt(dx * dx + dy * dy);
      var wx = 0, wy = 0;
      if (dist > 0) {
        if (dist < ARRIVE * SUB) {
          wx = idiv(dx * VMAX, ARRIVE * SUB);
          wy = idiv(dy * VMAX, ARRIVE * SUB);
        } else {
          wx = idiv(dx * VMAX, dist);
          wy = idiv(dy * VMAX, dist);
        }
      }
      var ax = wx - s.vx, ay = wy - s.vy;
      s.vx += ax > ACC ? ACC : (ax < -ACC ? -ACC : ax);
      s.vy += ay > ACC ? ACC : (ay < -ACC ? -ACC : ay);
    }
    if (s.knockcool > 0) {
      s.knockcool--;
    }
    var ox = s.x, oy = s.y;
    s.x += s.vx;
    s.y += s.vy;
    if (s.x < MINX * SUB) {
      s.x = MINX * SUB;
      s.vx = 0;
    }
    if (s.x > MAXX * SUB) {
      s.x = MAXX * SUB;
      s.vx = 0;
    }
    if (s.y < MINY * SUB) {
      s.y = MINY * SUB;
      s.vy = 0;
    }
    if (s.y > MAXY * SUB) {
      s.y = MAXY * SUB;
      s.vy = 0;
    }
    var bx = idiv(s.x, SUB), by = idiv(s.y, SUB);
    // Knocks and wool.
    for (i = 0; i < c.obst.length; i++) {
      o = c.obst[i];
      if (o[5] === 4 && !s.wool[i]) {
        continue;
      }
      d = segdist(bx, by, o);
      if (d > radio(bx, by, o) + BATR) {
        continue;
      }
      if (o[5] === 4) {
        s.wool[i] = 0;
        s.tangle = TANGLE;
        s.tangles++;
        s.ev.push(['lana', i]);
      } else if (s.stun === 0 && s.knockcool === 0) {
        s.x = ox;
        s.y = oy;
        s.vx = idiv(-s.vx, 2);
        s.vy = idiv(-s.vy, 2);
        s.stun = STUN;
        s.knockcool = STUN + KNOCKCOOL;
        s.knocks++;
        s.ev.push(['golpe', i]);
        bx = idiv(s.x, SUB);
        by = idiv(s.y, SUB);
      }
    }
    // The moths flutter; one that heard drops after it reacts; none goes near a branch, a rock or the wool.
    for (i = 0; i < s.moths.length; i++) {
      m = s.moths[i];
      var px = m.x, py = m.y;
      if (m.alert > 0) {
        m.alert--;
        if (m.alert === 0) {
          m.dive = DIVE;
          s.dives++;
          s.ev.push(['oye', m.id]);
        }
      }
      if (m.dive > 0) {
        m.dive--;
        m.y += DIVESPEED;
        m.x += idiv(m.vx, 2);
        if (m.dive === 0) {
          heading(s, m);
        }
      } else {
        m.turn--;
        if (m.turn <= 0) {
          heading(s, m);
        }
        m.x += m.vx;
        m.y += m.vy + BOB[(s.t + m.ph) % 8];
      }
      if (m.x < MMINX * SUB) {
        m.x = MMINX * SUB;
        m.vx = -m.vx;
      }
      if (m.x > MMAXX * SUB) {
        m.x = MMAXX * SUB;
        m.vx = -m.vx;
      }
      if (m.y < MMINY * SUB) {
        m.y = MMINY * SUB;
        m.vy = -m.vy;
      }
      if (m.y > MMAXY * SUB) {
        m.y = MMAXY * SUB;
        m.vy = -m.vy;
        if (m.dive > 0) {
          m.dive = 0;
          heading(s, m);
        }
      }
      if (cerca(s, c, idiv(m.x, SUB), idiv(m.y, SUB))) {
        m.x = px;
        m.y = py;
        m.dive = 0;
        heading(s, m);
      }
    }
    // The rings of sound: what each reaches this step sends its echo back, and a moth that hears it near drops.
    var keep = [];
    for (j = 0; j < s.rings.length; j++) {
      var ring = s.rings[j];
      var r1 = (s.t - 1 - ring[2]) * SOUND, r2 = (s.t - ring[2]) * SOUND;
      var rx = idiv(ring[0], SUB), ry = idiv(ring[1], SUB);
      for (i = 0; i < s.moths.length; i++) {
        m = s.moths[i];
        var mx = idiv(m.x, SUB), my = idiv(m.y, SUB);
        d = isqrt((mx - rx) * (mx - rx) + (my - ry) * (my - ry));
        // One covered in wool sends no echo back.
        if (d > r1 && d <= r2 && m.k !== 2) {
          s.reveals.push([1, m.id, mx, my, s.t + idiv(d + SOUND - 1, SOUND), d, m.k]);
          if (m.k === 1 && d <= cfg.hear && m.dive === 0 && m.alert === 0) {
            m.alert = ALERT;
          }
        }
      }
      for (i = 0; i < c.obst.length; i++) {
        o = c.obst[i];
        if (o[5] === 4) {
          continue;
        }
        d = segdist(rx, ry, o);
        if (d > r1 && d <= r2) {
          s.reveals.push([2, i, rx, ry, s.t + idiv(d + SOUND - 1, SOUND), d, 0]);
        }
      }
      if (r2 < RINGMAX) {
        keep.push(ring);
      }
    }
    s.rings = keep;
    // The nose: while it smells, the moths covered in wool are shown where they are, each step.
    if (s.smellto >= s.t) {
      for (i = 0; i < s.moths.length; i++) {
        m = s.moths[i];
        if (m.k === 2) {
          s.reveals.push([1, m.id, idiv(m.x, SUB), idiv(m.y, SUB), s.t, 0, 2]);
        }
      }
    }
    var fresh = [];
    for (i = 0; i < s.reveals.length; i++) {
      // Kept long enough for the longer echo of the first night (the page draws it).
      if (s.reveals[i][4] + 70 >= s.t) {
        fresh.push(s.reveals[i]);
      }
    }
    s.reveals = fresh;
    // Catches.
    var reach = s.catch + (s.mercy ? 20 : 0);
    var left = [];
    for (i = 0; i < s.moths.length; i++) {
      m = s.moths[i];
      var cx = idiv(m.x, SUB) - bx, cy = idiv(m.y, SUB) - by;
      if (isqrt(cx * cx + cy * cy) <= reach) {
        s.got++;
        if (s.t - s.lastshout <= 10 && s.shouts >= 2) {
          s.buzz++;
        }
        s.ev.push(['caza', m.id, idiv(m.x, SUB), idiv(m.y, SUB), m.k]);
        if (s.got === s.quota) {
          s.ev.push(['cena']);
        }
        s.nextspawn = s.t + cfg.respawn;
      } else {
        left.push(m);
      }
    }
    s.moths = left;
    // The dinner complete: the night ends there (the blind player of the third whole path waited for dawn with three of
    // three, and with «Sin prisa» the night hardly moved).
    if (s.got >= s.quota) {
      s.over = 1;
      s.won = 1;
      s.ev.push(['alba', 1]);
      return;
    }
    if (s.moths.length < cfg.maxm && s.t >= s.nextspawn) {
      spawn(s, cfg, c);
      s.nextspawn = s.t + 8;
    }
    // Dawn.
    if (s.t === s.night - 300) {
      s.ev.push(['clarea']);
    }
    if (s.t >= s.night) {
      if (s.got >= s.quota) {
        s.over = 1;
        s.won = 1;
        s.ev.push(['alba', 1]);
      } else {
        s.over = 1;
        s.won = 0;
        s.ev.push(['alba', 0]);
      }
    }
  }

  function pack(entries) {
    var out = [];
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      out.push(e[0] + e[1] + (e.length > 2 ? e[2] + '.' + e[3] : ''));
    }
    return out.join(';');
  }

  /** «12g700.400;15m720.410;30o» into [[12, 'g', 700, 400], [15, 'm', 720, 410], [30, 'o']]. */
  function unpack(text) {
    var out = [];
    if (!text) {
      return out;
    }
    var parts = text.split(';');
    for (var i = 0; i < parts.length; i++) {
      var m = /^(\d+)([gmofhs])(?:(\d+)\.(\d+))?$/.exec(parts[i]);
      if (!m) {
        continue;
      }
      var e = [parseInt(m[1], 10), m[2]];
      if (m[2] === 'g' || m[2] === 'm' || m[2] === 'f') {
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

  /** The server's way: the night again from the seed and the log, with at most 14 touches in a second. */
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

  /** What the server keeps of a night. */
  function result(s) {
    return {
      won: s.won, got: s.got, quota: s.quota, shouts: s.shouts, dives: s.dives, knocks: s.knocks, tangles: s.tangles,
      smells: s.smells, smellfirst: s.smellfirst, buzz: s.buzz, t: s.t
    };
  }

  return {
    V: V, TPS: TPS, SUB: SUB, SOUND: SOUND, LEVELS: LEVELS, SMELL: SMELL, SMELLGAP: SMELLGAP, SHOUTGAP: SHOUTGAP,
    MINX: MINX, MAXX: MAXX, MINY: MINY, MAXY: MAXY, RINGMAX: RINGMAX, isqrt: isqrt, idiv: idiv, segdist: segdist,
    course: course, start: start, step: step, waiting: waiting, pack: pack, unpack: unpack, replay: replay,
    result: result
  };
});
