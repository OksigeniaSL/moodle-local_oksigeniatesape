/**
 * The automatic players of «A oscuras» (gate 1): the clumsy one, the middle one and the fine one. They see only what a
 * child sees on the screen: their own bat, the echoes that have come back (where a thing was when the sound reached
 * it), the branches under the moon where there is a moon, the wool while the nose shows it, and they act with a delay.
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function(root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../darksim.js'));
  } else {
    root.DarkBots = factory(root.DarkSim);
  }
})(this, function(D) {
  'use strict';

  /**
   * lag: steps between two looks; noise: how far off its aim can be (px); lead: per cent of the times it aims where
   * the moth is going, not where the echo drew it; stale: it shouts again when what it knows of its moth is older than
   * this (steps); avoid: per cent of the times it goes round a branch it knows; sniff: per cent of the times it smells
   * when it can; quiet: per cent of the times it stops shouting near a moth that hears; fresh: steps an echo is worth.
   */
  var KINDS = {
    torpe: {lag: 14, noise: 60, lead: 0, stale: 0, avoid: 0, sniff: 0, quiet: 0, fresh: 40},
    medio: {lag: 6, noise: 24, lead: 50, stale: 12, avoid: 40, sniff: 50, quiet: 50, fresh: 30},
    fino: {lag: 3, noise: 8, lead: 100, stale: 6, avoid: 70, sniff: 100, quiet: 100, fresh: 24}
  };

  function rnd(x) {
    return (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
  }

  function make(kind, seed) {
    var k = KINDS[kind];
    var b = {kind: kind, k: k, x: (seed | 0) & 0x7fffffff, wait: 0, seen: {}, known: {}, wool: {}, smelled: 0,
      lastaim: null};
    b.roll = function(n) {
      b.x = rnd(b.x);
      return ((b.x >> 8) % n + n) % n;
    };
    b.think = function(s, c) {
      return think(b, s, c);
    };
    return b;
  }

  /** What it can see of the branches and rocks: under the moon, all of them; in the cave, those an echo showed. */
  function learn(b, s, c) {
    var moon = D.LEVELS[s.level].moon;
    var i;
    for (i = 0; i < s.ev.length; i++) {
      if (s.ev[i][0] === 'caza') {
        delete b.seen[s.ev[i][1]];
      }
    }
    for (i = 0; i < s.reveals.length; i++) {
      var r = s.reveals[i];
      if (r[4] > s.t) {
        continue;
      }
      if (r[0] === 1) {
        var old = b.seen[r[1]];
        if (!old || old[2] < r[4]) {
          b.seen[r[1]] = [r[2], r[3], r[4], old ? old[0] : r[2], old ? old[1] : r[3], old ? old[2] : r[4], r[6]];
        }
      } else {
        b.known[r[1]] = 1;
      }
    }
    for (i = 0; i < c.obst.length; i++) {
      var kind = c.obst[i][5];
      if (kind === 4) {
        if (s.smellto >= s.t && s.wool[i]) {
          b.wool[i] = 1;
        }
        if (!s.wool[i]) {
          b.wool[i] = 0;
        }
      } else if (moon) {
        b.known[i] = 1;
      }
    }
  }

  /** Whether the straight way from the bat to (x, y) touches something it knows. */
  function blocked(b, s, c, x, y) {
    var bx = D.idiv(s.x, D.SUB), by = D.idiv(s.y, D.SUB);
    for (var i = 0; i < c.obst.length; i++) {
      var o = c.obst[i];
      var knows = o[5] === 4 ? b.wool[i] : b.known[i];
      if (!knows) {
        continue;
      }
      for (var j = 1; j <= 8; j++) {
        var px = bx + D.idiv((x - bx) * j, 8), py = by + D.idiv((y - by) * j, 8);
        if (D.segdist(px, py, o) <= o[4] + 30) {
          return true;
        }
      }
    }
    return false;
  }

  function think(b, s, c) {
    var k = b.k;
    learn(b, s, c);
    if (b.wait > 0) {
      b.wait--;
      return null;
    }
    b.wait = k.lag - 1;
    var cfg = D.LEVELS[s.level];
    var bx = D.idiv(s.x, D.SUB), by = D.idiv(s.y, D.SUB);
    // The nose, in the wool.
    if (cfg.wool && s.t >= s.smellnext && b.roll(100) < k.sniff && s.smellto < s.t) {
      return ['o'];
    }
    // The moth it goes for: the nearest whose echo is still fresh.
    var best = null, bestd = 1e9;
    for (var id in b.seen) {
      var m = b.seen[id];
      if (m[2] + k.fresh < s.t) {
        continue;
      }
      var d = Math.abs(m[0] - bx) + Math.abs(m[1] - by);
      if (d < bestd) {
        bestd = d;
        best = m;
      }
    }
    var x, y, shout;
    if (!best) {
      // Nothing known: shout towards the middle of the clearing.
      x = 380 + b.roll(700);
      y = 160 + b.roll(380);
      shout = s.t - s.lastshout >= 6;
    } else {
      x = best[0];
      y = best[1];
      if (b.roll(100) < k.lead && best[5] < best[2]) {
        var gap = best[2] - best[5];
        var ahead = s.t - best[2] + 6;
        x += D.idiv((best[0] - best[3]) * ahead, gap);
        y += D.idiv((best[1] - best[4]) * ahead, gap);
      }
      var age = s.t - best[2];
      shout = k.stale === 0 ? true : age > k.stale;
      // A moth that hears: from outside its hearing, shout; inside it, fly quietly and shout only once on top of it.
      if (best[6] === 1 && bestd < cfg.hear + 60 && b.roll(100) < k.quiet) {
        shout = bestd < 50;
      }
    }
    x += b.roll(2 * k.noise + 1) - k.noise;
    y += b.roll(2 * k.noise + 1) - k.noise;
    // Going round: it looks a quarter of a second ahead, then turns the way that is clear.
    var hx = x - bx, hy = y - by;
    var hl = Math.abs(hx) + Math.abs(hy);
    if (hl > 0 && b.roll(100) < k.avoid) {
      var sx = bx + D.idiv(hx * 150, hl), sy = by + D.idiv(hy * 150, hl);
      if (blocked(b, s, c, sx, sy)) {
        var turns = [[707, 707], [707, -707], [0, 1000], [0, -1000], [-707, 707], [-707, -707], [-1000, 0]];
        for (var i = 0; i < turns.length; i++) {
          var cx = D.idiv(hx * turns[i][0] - hy * turns[i][1], 1000), cy = D.idiv(hx * turns[i][1] + hy * turns[i][0], 1000);
          var ax = bx + D.idiv(cx * 150, hl), ay = by + D.idiv(cy * 150, hl);
          if (ax > D.MINX && ax < D.MAXX && ay > D.MINY && ay < D.MAXY && !blocked(b, s, c, ax, ay)) {
            x = ax;
            y = ay;
            break;
          }
        }
      }
    }
    x = x < D.MINX ? D.MINX : (x > D.MAXX ? D.MAXX : x);
    y = y < D.MINY ? D.MINY : (y > D.MAXY ? D.MAXY : y);
    b.lastaim = [x, y];
    return [shout ? 'g' : 'm', x, y];
  }

  return {KINDS: KINDS, make: make};
});
