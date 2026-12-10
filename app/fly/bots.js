/**
 * The automatic players of «Sin parar» (gate 1): the clumsy one, the middle one and the fine one. They see only what
 * a child sees on the screen (the flowers ahead, what the nose has shown, the chest) and act with a delay.
 */
(function(root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./flysim.js'));
  } else {
    root.FlyBots = factory(root.FlySim);
  }
})(this, function(F) {
  'use strict';

  /**
   * lag: steps between two looks; noise: how far off its aim can be (px); sniff: per cent of the times it smells when
   * it can; threads: per cent of threads it goes round; night: steps it takes to put the bird to sleep; look: how far
   * ahead it plans (px); greed: it skips a low flower when the chest holds this many hexagons or more.
   */
  var KINDS = {
    // The clumsy one, as a first-time player: it looks every 0.6 s, does not see where its speed takes
    // it (no lead), so it brakes late and goes past the flower (it lets go 32 px beyond), never smells, and is slow to
    // put the bird to sleep (3.5 s).
    torpe: {lag: 12, noise: 50, sniff: 0, threads: 0, gusts: 0, night: 70, look: 700, greed: 99, lead: 0, hyst: 32},
    medio: {lag: 5, noise: 24, sniff: 45, threads: 50, gusts: 50, night: 22, look: 1000, greed: 99, lead: 6, hyst: 10},
    fino: {lag: 2, noise: 8, sniff: 100, threads: 100, gusts: 100, plan: 0, night: 3, look: 1300, greed: 9, lead: 8, hyst: 6}
  };

  function make(kind, seed) {
    var k = KINDS[kind];
    var b = {kind: kind, k: k, x: (seed | 0) & 0x7fffffff, hold: 0, wait: 0, aim: null, aimoff: 0, nightwait: -1};
    b.roll = function(n) {
      b.x = F.rnd(b.x);
      return b.x % n;
    };
    b.think = function(s) {
      return think(b, s);
    };
    // Where it would aim now (px of the scene), for the slow way.
    b.objetivo = function(s) {
      var cfg = F.LEVELS[s.level];
      var it = target(b, s);
      return it ? it.y : (s.pos > cfg.day - cfg.dusk ? s.perch : 430);
    };
    return b;
  }

  /** Whether a flower is one the player knows is no good (the nose showed it). */
  function bad(it) {
    return it.seen && (it.kind === F.EMPTY || it.kind === F.WOOL);
  }

  /** The flower to go for: the first one ahead the player still believes in and can reach. */
  function target(b, s) {
    var cfg = F.LEVELS[s.level];
    var y = F.idiv(s.y, F.SUB);
    var first = null;
    for (var i = 0; i < s.items.length; i++) {
      var it = s.items[i];
      if (it.used || it.x < s.pos + F.BEAK - 10 || it.x > s.pos + b.k.look) {
        continue;
      }
      if (it.kind !== F.FLOWER && it.kind !== F.EMPTY && it.kind !== F.WOOL) {
        continue;
      }
      if (bad(it)) {
        continue;
      }
      var steps = F.idiv(it.x - s.pos - F.BEAK, cfg.speed);
      var can = it.y < y ? F.idiv(steps * cfg.maxup * 7, F.SUB * 10) : F.idiv(steps * cfg.maxdown * 7, F.SUB * 10);
      if (Math.abs(it.y - y) > can + 30) {
        continue;
      }
      if (b.k.greed < 99 && s.chest >= b.k.greed * F.HEX && it.nectar === 1) {
        continue;
      }
      if (b.k.plan && it.seen && !first) {
        first = it;
        continue;
      }
      if (first) {
        // The fine player weighs the next two flowers it has smelt and goes for the richer one.
        return it.seen && it.nectar > first.nectar && s.chest < 8 * F.HEX ? it : first;
      }
      return it;
    }
    return first;
  }

  function think(b, s) {
    if (s.over) {
      return null;
    }
    if (s.phase === 'night') {
      if (s.torpor) {
        return null;
      }
      if (b.nightwait < 0) {
        b.nightwait = b.k.night;
      }
      b.nightwait--;
      if (b.nightwait <= 0) {
        b.nightwait = -1;
        return 'l';
      }
      return null;
    }
    b.nightwait = -1;
    if (s.phase !== 'day') {
      return null;
    }
    // What it holds is what the game says it holds (a night lets go of everything).
    b.hold = s.hold;
    if (b.wait > 0) {
      b.wait--;
      return null;
    }
    b.wait = b.k.lag;
    // The nose, when it can and the player thinks of it.
    if (s.sniffwait === 0 && b.k.sniff && b.roll(100) < b.k.sniff) {
      return 'o';
    }
    var cfg = F.LEVELS[s.level];
    var it = target(b, s);
    if (it !== b.aim) {
      b.aim = it;
      b.aimoff = b.k.noise ? b.roll(2 * b.k.noise + 1) - b.k.noise : 0;
    }
    var aimy;
    if (it) {
      aimy = it.y + b.aimoff;
    } else if (s.pos > cfg.day - cfg.dusk) {
      aimy = s.perch;
    } else {
      aimy = 430;
    }
    // Round a thread that lies on the way, if the player sees it coming.
    for (var i = 0; i < s.items.length; i++) {
      var th = s.items[i];
      if (th.kind === F.THREAD && !th.used && th.x2 > s.pos && th.x < s.pos + 500) {
        if (Math.abs(aimy - th.y) < 60 && b.roll(100) < b.k.threads) {
          aimy = th.y + (aimy < th.y ? -70 : 70);
        }
      }
    }
    // Climb before a gust that is coming, if the player reads the wool wind.
    for (var g = 0; g < s.items.length; g++) {
      var gu = s.items[g];
      if (gu.kind === F.GUST && gu.x2 > s.pos && gu.x < s.pos + 350 && b.roll(100) < b.k.gusts) {
        aimy -= 90;
      }
    }
    var y = F.idiv(s.y + s.vy * b.k.lead, F.SUB);
    var want = y > aimy + b.k.hyst ? 1 : (y < aimy - b.k.hyst ? 0 : b.hold);
    if (want !== b.hold) {
      b.hold = want;
      return want ? 'd' : 'u';
    }
    return null;
  }

  return {make: make, KINDS: KINDS};
});
