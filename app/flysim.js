/**
 * flysim: the rules of «Sin parar» and nothing else. No Phaser, no DOM, no clock, no Math.random.
 *
 * - Whole numbers only. One step is a twentieth of a second.
 * - The same seed gives the same course; the same course and the same touches give the same play, here and in PHP.
 * - Written to be ported line by line to classes/local/flysim.php: plain arrays and objects, idiv(), the 31-bit
 *   generator of rnd(), no closures over state, no floats.
 *
 * The page draws what the state says and what state.ev tells (the events of the last step); it never decides.
 *
 *   var c = FlySim.course('prado', seed);
 *   var s = FlySim.start('prado', c, {first: 1, ease: 0, steps: 0});
 *   FlySim.step(s, [['d']], c);              // one step with what was touched in it
 *   FlySim.replay('prado', seed, log, opts)  // what the server does with the log
 */
(function(root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FlySim = factory();
  }
})(this, function() {
  'use strict';

  /** The version of the rules: it changes when a rule or a number does. */
  var V = 6;

  function idiv(a, b) {
    return (a - a % b) / b;
  }

  function rnd(x) {
    return (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
  }

  /** Steps a second. */
  var TPS = 20;
  /** Sub-pixels a pixel: heights and speeds are kept in sixteenths of a pixel of the 1440 × 810 scene. */
  var SUB = 16;
  /** Where the bird can be: the top of the sky and the grass. */
  var TOP = 70 * SUB, GROUND = 610 * SUB;
  /** Where it starts, and where the beak is from its centre. */
  var STARTY = 420 * SUB, BEAK = 46;
  /** A hexagon of sugar in the chest, in units. */
  var HEX = 120;

  /**
   * The three levels. Distances in pixels of the scene, times in steps.
   * - speed: pixels forward a step; day: pixels of a day; dusk: the last pixels of a day, where the flowers are shut;
   * - lift and sink: how fast the wings change the climb (sub-pixels a step, each step), up to maxup and maxdown;
   * - soft and strong: what a step of flying costs, beating softly (going down) or hard (going up);
   * - night: steps of the night; awake and torpor: what a step of night costs, in units, out of «every» steps;
   *   autotorpor: steps of night after which the bird falls into torpor by itself (0 or none: never);
   * - gap: the room between two flowers; bands: how likely a low, middle or high flower is (out of 10);
   * - empty: per cent of flowers already drunk, by lane; wool, threads and gusts: how many a day, by lane and day.
   */
  var LEVELS = {
    prado: {
      days: 3, speed: 7, day: 6300, dusk: 1100, lift: 24, sink: 14, maxup: 160, maxdown: 112,
      soft: 1, strong: 2, night: 200, awake: 5, torpor: 1, torporevery: 2, warm: HEX, chest: 10, start: 7,
      gap: [400, 540], bands: [4, 4, 2], empty: [10, 15, 20],
      wool: [[0, 1, 1], [1, 1, 2], [1, 2, 3]], threads: [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
      gusts: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], rescue: 1, ground: 16, nectar: [2, 3, 4], mouth: 48, gust: 10,
      hover: [170, 80], mercy: 1, gap1: [340, 440], takeoff: 60, brake: 4, autotorpor: 40
    },
    bosque: {
      days: 3, speed: 7, day: 6300, dusk: 1100, lift: 24, sink: 14, maxup: 160, maxdown: 112,
      soft: 1, strong: 2, night: 240, awake: 3, torpor: 1, torporevery: 2, warm: HEX, chest: 10, start: 7,
      gap: [500, 660], bands: [2, 4, 4], empty: [70, 80, 90],
      wool: [[3, 3, 4], [3, 4, 4], [4, 4, 5]], threads: [[2, 2, 3], [2, 3, 3], [3, 3, 4]],
      gusts: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], rescue: 0, ground: 24, nectar: [1, 2, 4], mouth: 30, gust: 10, hover: [0, 0], mercy: 0, takeoff: 120, brake: 1
    },
    viento: {
      days: 3, speed: 7, day: 6300, dusk: 1100, lift: 24, sink: 14, maxup: 160, maxdown: 112,
      soft: 1, strong: 2, night: 280, awake: 3, torpor: 1, torporevery: 2, warm: HEX, chest: 10, start: 7,
      gap: [480, 640], bands: [2, 4, 4], empty: [85, 90, 95],
      wool: [[4, 4, 4], [4, 5, 5], [5, 5, 5]], threads: [[4, 4, 4], [4, 5, 5], [5, 5, 5]],
      gusts: [[2, 2, 2], [2, 3, 2], [3, 3, 2]], rescue: 0, ground: 24, nectar: [2, 3, 4], mouth: 25, gust: 19, hover: [0, 0], mercy: 0, takeoff: 120, brake: 1
    }
  };

  /** The three height bands of the flowers (pixels of the scene) and the hexagons each gives. */
  var BANDS = [[530, 590, 1], [360, 470, 2], [170, 290, 3]];
  /** In the last PERCHPULL px of a day, letting go, the bird glides to the height of the branch. */
  var PERCHPULL = 560;
  /** What touching wool or a thread holds the bird for, in steps. */
  var STUCK = 30, THREADSTUCK = 14;
  /** Drinking takes this many steps. */
  var DRINK = 14;
  /** The nose: it shows the flowers ahead for «sniff» steps, and can be used again after «sniffwait». */
  var SNIFF = 100, SNIFFWAIT = 160, SNIFFAHEAD = 1300;
  /** The kinds of things on the course. */
  var FLOWER = 1, EMPTY = 2, WOOL = 3, THREAD = 4, GUST = 5, SHUT = 6;

  /**
   * The course: for each day and each of the three lanes (gentle, normal, lively), the things along it, in order of
   * x (pixels from the start of the day), and the height of the perch at the end of each day.
   */
  function course(level, seed) {
    var cfg = LEVELS[level];
    var x = (seed | 0) & 0x7fffffff;
    var days = [];
    for (var d = 0; d < cfg.days; d++) {
      var lanes = [];
      for (var l = 0; l < 3; l++) {
        var items = [];
        var pos = 520;
        var lasty = 420;
        while (pos < cfg.day - cfg.dusk) {
          x = rnd(x);
          var roll = x % 10;
          var band = roll < cfg.bands[0] ? 0 : (roll < cfg.bands[0] + cfg.bands[1] ? 1 : 2);
          x = rnd(x);
          var y = BANDS[band][0] + x % (BANDS[band][1] - BANDS[band][0] + 1);
          // What the bird can climb or drop before it gets there, with room to spare.
          var steps = idiv(pos - (items.length ? items[items.length - 1].x : 0), cfg.speed);
          var reach = idiv(steps * cfg.maxup * 6, SUB * 10);
          if (y < lasty - reach) {
            y = lasty - reach;
          }
          if (y > lasty + reach) {
            y = lasty + reach;
          }
          items.push({x: pos, y: y, kind: FLOWER, nectar: cfg.nectar[band], band: band, used: 0});
          lasty = y;
          x = rnd(x);
          var gap = d === 0 && cfg.gap1 ? cfg.gap1 : cfg.gap;
          pos += gap[0] + x % (gap[1] - gap[0] + 1);
        }
        // Decoys, between two real flowers and at another height: flowers already drunk (empty[l] per cent of the
        // real ones) and wool flowers of the Embrollo. They never take the place of a real one: whoever smells first
        // loses nothing, whoever does not, loses the trip.
        var reals = items.length;
        var decoys = [];
        var ne = idiv(reals * cfg.empty[l] + 50, 100);
        var nw = cfg.wool[d][l];
        for (var q = 0; q < ne + nw; q++) {
          x = rnd(x);
          var at = 1 + x % (reals - 2);
          var a0 = items[at], b0 = items[at + 1];
          x = rnd(x);
          var db = (a0.band + 1 + x % 2) % 3;
          x = rnd(x);
          var dy = BANDS[db][0] + x % (BANDS[db][1] - BANDS[db][0] + 1);
          var dx = idiv(a0.x + b0.x, 2);
          var taken = false;
          for (var u = 0; u < decoys.length; u++) {
            if (decoys[u].x === dx) {
              taken = true;
            }
          }
          if (taken) {
            continue;
          }
          decoys.push({x: dx, y: dy, kind: q < ne ? EMPTY : WOOL, nectar: 0, band: db, used: 0});
        }
        // Threads: across the way between two flowers, at a height between theirs or just off it.
        var extra = [];
        var n = cfg.threads[d][l];
        for (var t = 0; t < n; t++) {
          x = rnd(x);
          var j = 1 + x % (items.length - 2);
          var a = items[j], b = items[j + 1];
          x = rnd(x);
          var ty = idiv(a.y + b.y, 2) + (x % 121) - 60;
          extra.push({x: idiv(a.x + b.x, 2) - 90, x2: idiv(a.x + b.x, 2) + 90, y: ty, kind: THREAD, used: 0});
        }
        n = cfg.gusts[d][l];
        for (var g = 0; g < n; g++) {
          x = rnd(x);
          var gx = 900 + x % (cfg.day - cfg.dusk - 1800);
          extra.push({x: gx, x2: gx + 420, y: 0, kind: GUST, used: 0});
        }
        // The dusk: shut flowers, to be seen and not drunk.
        for (var p = cfg.day - cfg.dusk + 200; p < cfg.day - 150; p += 380) {
          x = rnd(x);
          extra.push({x: p, y: 360 + x % 220, kind: SHUT, used: 1});
        }
        items = items.concat(decoys).concat(extra);
        items.sort(function(u, v) {
          return u.x - v.x || u.kind - v.kind || u.y - v.y;
        });
        lanes.push(items);
      }
      x = rnd(x);
      days.push({lanes: lanes, perch: 280 + x % 200});
    }
    return {level: level, seed: seed, days: days};
  }

  /** A new play. opts: first (the first play of the child), ease (lost plays in a row), steps (the slow way). */
  function start(level, c, opts) {
    var cfg = LEVELS[level];
    opts = opts || {};
    var s = {
      v: V, level: level, t: 0, day: 0, phase: 'day', pos: 0, y: STARTY, vy: 0, hold: 0,
      chest: (cfg.start + (opts.ease >= 2 ? 2 : (opts.ease === 1 && cfg.mercy ? 1 : 0))) * HEX, lane: 1, items: null, perch: c.days[0].perch,
      drinking: 0, drinkleft: 0, drinkfrom: -1, stuck: 0, slow: 0, rest: 0, nightt: 0, torpor: 0, torporat: -1, warm: 0,
      sniff: 0, sniffwait: 0, rescued: 0, over: 0, won: 0, why: '', first: opts.first ? 1 : 0,
      ease: opts.ease | 0, steps: opts.steps ? 1 : 0, acts: 0,
      // What is kept for the teacher and the marks.
      drunk: 0, spent: 0, gift: 0, grounds: 0, tangles: 0, woolhits: 0, emptyhits: 0, sniffs: 0, sniffsaved: 0,
      nightspent: [], torporafter: [], dusksugar: [], ev: []
    };
    s.items = copyitems(c.days[0].lanes[s.lane]);
    s.started = s.chest;
    if (s.ease >= 2 || (s.ease === 1 && cfg.mercy)) {
      s.lane = 0;
      s.items = copyitems(c.days[0].lanes[0]);
    }
    return s;
  }

  function copyitems(list) {
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      out.push({x: it.x, x2: it.x2 || 0, y: it.y, kind: it.kind, nectar: it.nectar || 0, band: it.band || 0,
        used: it.used | 0});
    }
    return out;
  }

  /** The lane of a new day, from how the play goes: that is all it depends on. */
  function lanefor(s, cfg) {
    if (s.ease >= 2 || (s.ease === 1 && cfg.mercy)) {
      return 0;
    }
    var hex = idiv(s.chest, HEX);
    if (s.grounds >= 2 || hex <= 2) {
      return 0;
    }
    if (hex >= 6 && s.grounds === 0 && s.tangles === 0) {
      return 2;
    }
    return 1;
  }

  /** Spends from the chest; at nothing, the play is lost (or the creature brings a flower, once, where it may). */
  function spend(s, cfg, units) {
    s.chest -= units;
    s.spent += units;
    if (cfg.mercy && s.ease >= 2 && s.chest < HEX) {
      // After two lost plays in a row the Prado cannot be lost: the creature keeps a hexagon for it, day and night.
      s.gift += HEX - s.chest;
      s.chest = HEX;
      return;
    }
    if (s.chest <= 0) {
      s.chest = 0;
      // Prado has a net: the creature brings a flower once; after two lost plays in a row, every time.
      if (s.phase === 'day' && cfg.rescue && (!s.rescued || s.ease >= 2)) {
        s.rescued = 1;
        s.gift += 3 * HEX - s.chest;
        s.chest = 3 * HEX;
        s.ev.push(['rescue']);
        return;
      }
      s.over = 1;
      s.won = 0;
      s.why = s.phase === 'night' ? 'night' : 'tired';
      s.ev.push(['lost', s.why]);
    }
  }

  /** The things of the day ahead of the beak, from «from» pixels to «to». */
  function ahead(s, from, to) {
    var out = [];
    for (var i = 0; i < s.items.length; i++) {
      var it = s.items[i];
      if (it.x >= s.pos + from && it.x <= s.pos + to) {
        out.push(i);
      }
    }
    return out;
  }

  /** What is touched in one step: d (press), u (release), o (sniff), l (torpor), and in the slow way h (hard), e (easy). */
  function act(s, cfg, a) {
    var code = a[0];
    s.acts++;
    if (code === 'd' || code === 'u') {
      var hold = code === 'd' ? 1 : 0;
      if (hold !== s.hold) {
        // A hummingbird stops in the air at once: changing the beat brakes three quarters of what it carried.
        s.vy = idiv(s.vy, cfg.brake);
      }
      s.hold = hold;
    } else if (code === 'o') {
      if (s.phase === 'day' && s.sniffwait === 0) {
        s.sniff = SNIFF;
        s.sniffwait = SNIFFWAIT;
        s.sniffs++;
        var seen = ahead(s, 0, SNIFFAHEAD);
        for (var i = 0; i < seen.length; i++) {
          var it = s.items[seen[i]];
          if (it.kind === FLOWER || it.kind === EMPTY || it.kind === WOOL) {
            it.seen = 1;
          }
        }
        s.ev.push(['sniff']);
      }
    } else if (code === 'l') {
      if (s.phase === 'night' && !s.torpor) {
        s.torpor = 1;
        s.torporat = s.nightt;
        s.ev.push(['torpor']);
      }
    }
  }

  /** The flower it would hover to: the nearest one ahead within hover[0] px, at hover[1] px of its height or less. */
  function hoverat(s, cfg) {
    var bx = s.pos + BEAK, y = idiv(s.y, SUB), best = null;
    for (var i = 0; i < s.items.length; i++) {
      var it = s.items[i];
      if (it.used || (it.kind !== FLOWER && it.kind !== EMPTY && it.kind !== WOOL)) {
        continue;
      }
      if (it.x < bx - 20 || it.x > bx + cfg.hover[0]) {
        continue;
      }
      if (Math.abs(it.y - y) <= cfg.hover[1] && (!best || it.x < best.x)) {
        best = it;
      }
    }
    return best;
  }

  /** Whether the beak is at a flower's mouth. */
  function atmouth(s, it, cfg) {
    var bx = s.pos + BEAK;
    return it.x - 26 <= bx && bx <= it.x + 26 && Math.abs(idiv(s.y, SUB) - it.y) <= cfg.mouth;
  }

  /**
   * One step. «actions» are what was touched in it. In the slow way (steps), the world only moves while there are
   * steps left of a touch: h is a hard beat and e an easy one, each worth «STEPLEN» steps.
   */
  var STEPLEN = 10;

  /** In the slow way, whether the world is waiting for a touch: by day between touches, at night until torpor. */
  function waiting(s) {
    if (!s.steps || s.slow > 0 || s.over) {
      return false;
    }
    if (s.phase === 'day') {
      return !s.drinking && !s.stuck && !s.rest;
    }
    return s.phase === 'night' && !s.torpor;
  }

  function step(s, actions, c) {
    var cfg = LEVELS[s.level];
    s.ev = [];
    if (s.over) {
      return s;
    }
    for (var i = 0; i < actions.length; i++) {
      var code = actions[i][0];
      if (s.steps && (code === 'h' || code === 'e')) {
        // The slow way: a touch is worth STEPLEN steps of the world, beating hard (h) or softly (e); at night, both
        // are «stay awake a little».
        if (s.slow <= 0 && (s.phase === 'day' || s.phase === 'night')) {
          s.slow = STEPLEN;
          s.hold = code === 'h' && s.phase === 'day' ? 1 : 0;
        }
        continue;
      }
      act(s, cfg, actions[i]);
    }
    if (waiting(s)) {
      // Nothing moves until the next touch (the nose keeps counting, so it is not a trap).
      if (s.sniff > 0) {
        s.sniff--;
      }
      if (s.sniffwait > 0) {
        s.sniffwait--;
      }
      return s;
    }
    if (s.steps && s.slow > 0) {
      s.slow--;
    }
    s.t++;
    if (s.sniff > 0) {
      s.sniff--;
    }
    if (s.sniffwait > 0) {
      s.sniffwait--;
    }
    if (s.phase === 'night') {
      return nightstep(s, cfg, c);
    }
    if (s.phase === 'dawn') {
      s.warm--;
      if (s.warm <= 0) {
        s.phase = 'day';
        s.ev.push(['day', s.day]);
      }
      return s;
    }
    // Day.
    if (s.rest > 0) {
      // On the grass: it rests, then takes off with a hop that costs.
      s.rest--;
      spend(s, cfg, cfg.soft);
      if (s.rest === 0 && !s.over) {
        spend(s, cfg, cfg.takeoff);
        s.vy = -cfg.maxup;
        s.y = GROUND - 8 * SUB;
        s.ev.push(['takeoff']);
      }
      return s;
    }
    if (s.stuck > 0) {
      s.stuck--;
      spend(s, cfg, cfg.strong);
      if (s.stuck === 0) {
        s.ev.push(['free']);
      }
      return s;
    }
    if (s.drinking > 0) {
      s.drinking--;
      spend(s, cfg, cfg.soft);
      var room = cfg.chest * HEX - s.chest;
      var give = s.drinking === 0 ? s.drinkleft : Math.min(s.drinkleft, idiv(s.drinkleft + s.drinking, s.drinking + 1));
      if (give > room) {
        give = room;
      }
      s.chest += give;
      s.drunk += give;
      s.drinkleft -= give;
      if (s.drinking === 0) {
        s.drinkleft = 0;
        s.ev.push(['drunk', s.drinkfrom]);
      }
      return s;
    }
    // The wings: hard (holding) climbs, soft lets it sink. It never stops beating.
    if (s.hold) {
      s.vy = Math.max(s.vy - cfg.lift, -cfg.maxup);
      spend(s, cfg, cfg.strong);
    } else {
      s.vy = Math.min(s.vy + cfg.sink, cfg.maxdown);
      // Near a flower ahead, beating softly, it hovers to the flower's height instead of sinking past it; and in the
      // last stretch of the day, to the branch's.
      var near = hoverat(s, cfg);
      if (!near && s.pos > cfg.day - PERCHPULL) {
        near = {y: s.perch};
      }
      if (near) {
        var want = idiv(near.y * SUB - s.y, 5);
        s.vy = Math.max(-48, Math.min(48, want));
      }
      spend(s, cfg, cfg.soft);
    }
    if (s.over) {
      return s;
    }
    // A gust pushes it down while it is in one.
    for (var g = 0; g < s.items.length; g++) {
      var gi = s.items[g];
      if (gi.kind === GUST && gi.x <= s.pos + BEAK && s.pos + BEAK <= gi.x2) {
        s.vy = Math.min(s.vy + cfg.gust, cfg.maxdown + 40);
      }
    }
    s.y += s.vy;
    if (s.y < TOP) {
      s.y = TOP;
      s.vy = 0;
    }
    s.pos += cfg.speed;
    if (s.y >= GROUND) {
      s.y = GROUND;
      s.vy = 0;
      s.rest = cfg.ground;
      s.grounds++;
      s.ev.push(['ground']);
      return s;
    }
    // What the beak meets.
    for (var k = 0; k < s.items.length; k++) {
      var it = s.items[k];
      if (it.used) {
        continue;
      }
      if ((it.kind === FLOWER || it.kind === EMPTY || it.kind === WOOL) && atmouth(s, it, cfg)) {
        it.used = 1;
        s.vy = 0;
        if (it.kind === WOOL) {
          s.stuck = STUCK;
          s.tangles++;
          s.woolhits++;
          s.ev.push(['wool', k]);
          // Tearing free of the wool costs on top of the beating.
          spend(s, cfg, idiv(HEX, 2));
        } else if (it.kind === EMPTY) {
          s.drinking = 10;
          s.drinkleft = 0;
          s.drinkfrom = k;
          s.emptyhits++;
          s.ev.push(['empty', k]);
        } else {
          s.drinking = DRINK;
          s.drinkleft = it.nectar * HEX;
          s.drinkfrom = k;
          if (it.seen) {
            s.sniffsaved++;
          }
          s.ev.push(['drink', k, it.nectar]);
        }
        break;
      }
      if (it.kind === THREAD && it.x <= s.pos + BEAK && s.pos + BEAK <= it.x2 &&
          Math.abs(idiv(s.y, SUB) - it.y) <= 14) {
        it.used = 1;
        s.vy = 0;
        s.stuck = THREADSTUCK;
        s.tangles++;
        s.ev.push(['thread', k]);
        break;
      }
    }
    // The end of the day: the perch.
    if (s.pos >= cfg.day) {
      var py = s.perch;
      var off = Math.abs(idiv(s.y, SUB) - py);
      if (off > 130) {
        spend(s, cfg, HEX);
        s.ev.push(['badlanding']);
        if (s.over) {
          return s;
        }
      }
      s.dusksugar.push(s.chest);
      // It lands on the branch, wherever it came: the night is spent there.
      s.y = py * SUB;
      s.vy = 0;
      s.ev.push(['perch', s.day]);
      if (s.day === cfg.days - 1) {
        s.over = 1;
        s.won = 1;
        s.why = 'arrived';
        s.ev.push(['won']);
        return s;
      }
      s.phase = 'night';
      s.nightt = 0;
      s.torpor = 0;
      s.torporat = -1;
      s.hold = 0;
      s.ev.push(['night', s.day]);
    }
    return s;
  }

  function nightstep(s, cfg, c) {
    s.nightt++;
    // On the Prado the bird falls into torpor by itself if nobody puts it to sleep soon after it perches, in the first
    // play of a life and after a lost one (a child who has not found the button yet does not lose the night in three
    // seconds); in any other play the child puts it to sleep, or the night empties it.
    if (!s.torpor && cfg.autotorpor && (s.first || s.ease > 0) && s.nightt >= cfg.autotorpor) {
      s.torpor = 1;
      s.torporat = s.nightt;
      s.ev.push(['torpor', 'auto']);
    }
    var before = s.chest;
    if (s.torpor) {
      if (s.nightt % cfg.torporevery === 0) {
        spend(s, cfg, cfg.torpor);
      }
    } else {
      spend(s, cfg, cfg.awake);
    }
    if (s.over) {
      s.nightspent.push(before - s.chest);
      return s;
    }
    if (s.nightt >= cfg.night) {
      s.nightspent.push(-1);
      s.torporafter.push(s.torporat);
      // Dawn: a new day, on the lane its morning calls for; warming up costs.
      s.day++;
      s.lane = lanefor(s, cfg);
      s.items = copyitems(c.days[s.day].lanes[s.lane]);
      s.perch = c.days[s.day].perch;
      s.pos = 0;
      s.y = (s.perch - 40) * SUB;
      s.vy = 0;
      spend(s, cfg, s.torpor ? cfg.warm : 0);
      // The first time, a new day starts with the strength of the first (the blind player of the third whole path lost
      // the first play to a night that was dragged into the next day, without knowing why).
      if (s.first && !s.over && s.chest < cfg.start * HEX) {
        s.chest = cfg.start * HEX;
      }
      s.phase = 'dawn';
      s.warm = 20;
      s.torpor = 0;
      s.ev.push(['dawn', s.day, s.lane]);
    }
    return s;
  }

  // The log: one entry a touch, «step letter», joined with «;». The step is that of the world (s.t), except in the
  // slow way, where it is the number of the touch.
  function pack(entries) {
    return entries.map(function(e) {
      return e[0] + e[1];
    }).join(';');
  }

  function unpack(text) {
    if (!text) {
      return [];
    }
    return text.split(';').map(function(p) {
      var m = /^(\d+)([duolhe])$/.exec(p);
      return m ? [parseInt(m[1], 10), m[2]] : null;
    }).filter(Boolean);
  }

  /** Plays a log again, as the server does: at most 12 touches a second are taken. */
  function replay(level, seed, log, opts) {
    var c = course(level, seed);
    var s = start(level, c, opts);
    var entries = typeof log === 'string' ? unpack(log) : log;
    var k = 0, guard = 0, lastsec = -1, insec = 0;
    while (!s.over && guard < 40000) {
      guard++;
      var now = [];
      while (k < entries.length && entries[k][0] <= s.t) {
        var sec = idiv(entries[k][0], TPS);
        if (sec !== lastsec) {
          lastsec = sec;
          insec = 0;
        }
        insec++;
        if (insec <= 12) {
          now.push([entries[k][1]]);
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

  /** What is kept: the result, the day reached and the three signals for the teacher. */
  function result(s) {
    // On the end card the sum has to show: started + drunk + gift - spent = chest, in whole hexagons. The spent is
    // what makes it add up (it differs from idiv(spent) by one at most).
    var st = idiv(s.started + idiv(HEX, 2), HEX), dr = idiv(s.drunk + idiv(HEX, 2), HEX);
    var gi = idiv(s.gift + idiv(HEX, 2), HEX), ch = idiv(s.chest, HEX);
    return {
      v: V, won: s.won, why: s.why, day: s.day, chest: ch, drunk: dr, started: st, gift: gi,
      spent: st + dr + gi - ch, grounds: s.grounds, tangles: s.tangles, wool: s.woolhits, empty: s.emptyhits,
      // Signals: «nose» (flowers chosen after smelling), «night» (sugar brought to each night), «torpor» (how soon).
      nose: s.sniffsaved, sniffs: s.sniffs, dusk: s.dusksugar.map(function(u) {
        return idiv(u, HEX);
      }), torpor: s.torporafter
    };
  }

  return {
    V: V, TPS: TPS, SUB: SUB, TOP: TOP, GROUND: GROUND, HEX: HEX, BEAK: BEAK, LEVELS: LEVELS, BANDS: BANDS,
    FLOWER: FLOWER, EMPTY: EMPTY, WOOL: WOOL, THREAD: THREAD, GUST: GUST, SHUT: SHUT, SNIFFAHEAD: SNIFFAHEAD,
    STEPLEN: STEPLEN, waiting: waiting, course: course, start: start, step: step, replay: replay, result: result, pack: pack,
    unpack: unpack, idiv: idiv, rnd: rnd, ahead: ahead
  };
});
