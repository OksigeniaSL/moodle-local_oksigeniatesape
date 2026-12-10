/**
 * The automatic players of «Cinco mudas» (gate 1): the clumsy one, the middle one and the fine one. They see only what a
 * child sees on the screen: their caterpillar and whether its skin is full, the leaves and their bites, a leaf of
 * another plant only once it is known (spat out or smelled), the wasp and its warning, the big leaves and the twigs;
 * and they act with a delay.
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function(root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../moltsim.js'));
  } else {
    root.MoltBots = factory(root.MoltSim);
  }
})(this, function(M) {
  'use strict';

  /**
   * lag: steps between two looks; noise: how far off its aim can be (px); hide: per cent of the moults it goes to moult
   * under a big leaf when wasps come; flee: per cent of the wasps it hides from; sniff: per cent of the times it smells
   * when it can, before choosing a leaf; big: whether it weighs a leaf's bites against its distance.
   */
  var KINDS = {
    torpe: {lag: 14, noise: 50, hide: 0, flee: 0, sniff: 0, big: 0},
    medio: {lag: 6, noise: 24, hide: 50, flee: 50, sniff: 50, big: 0},
    fino: {lag: 3, noise: 8, hide: 100, flee: 100, sniff: 100, big: 1, smart: 1}
  };

  function rnd(x) {
    return (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
  }

  function make(kind, seed) {
    var k = KINDS[kind];
    var b = {kind: kind, k: k, x: (seed | 0) & 0x7fffffff, wait: 0, leaf: 0, waspid: -1, flee: 0, moltid: -1,
      hidemolt: 0, perchtry: 0};
    b.roll = function(n) {
      b.x = rnd(b.x);
      return ((b.x >> 8) % n + n) % n;
    };
    b.think = function(s, c) {
      return think(b, s, c);
    };
    return b;
  }

  function d2(ax, ay, bx, by) {
    return (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
  }

  function nearest(list, x, y) {
    var best = null, bd = 0;
    for (var i = 0; i < list.length; i++) {
      var d = d2(list[i][0], list[i][1], x, y);
      if (!best || d < bd) {
        best = list[i];
        bd = d;
      }
    }
    return best;
  }

  function aim(b, x, y, noise) {
    if (noise <= 0) {
      return [x, y];
    }
    return [x + b.roll(2 * noise + 1) - noise, y + b.roll(2 * noise + 1) - noise];
  }

  function go(s, p) {
    if (Math.abs(p[0] - s.tx) < 6 && Math.abs(p[1] - s.ty) < 6) {
      return null;
    }
    return ['g', p[0], p[1]];
  }

  function think(b, s, c) {
    if (s.over) {
      return null;
    }
    if (b.wait > 0) {
      b.wait--;
      return null;
    }
    b.wait = b.k.lag;
    if (s.molt > 0 || s.chry > 0 || s.drop > 0 || s.puaj > 0) {
      return null;
    }
    var hx = M.idiv(s.x, M.SUB), hy = M.idiv(s.y, M.SUB);
    var cfg = M.LEVELS[s.level];
    // A wasp coming: some hide under the nearest big leaf until it goes.
    var threat = s.wasp.length > 0 || s.warn.length > 0;
    if (cfg.wasps && threat) {
      if (b.waspid !== s.nextwasp) {
        b.waspid = s.nextwasp;
        b.flee = b.roll(100) < b.k.flee ? 1 : 0;
      }
      // It hides when the wasp is out and near enough; under the leaf it waits.
      if (b.flee && !s.full && s.wasp.length > 0) {
        var wx = M.idiv(s.wasp[0], M.SUB), wy = M.idiv(s.wasp[1], M.SUB);
        var cv = nearest(c.covers, hx, hy);
        var under = M.incover(cv, hx, hy, 14);
        if (under || d2(wx, wy, hx, hy) < 480 * 480) {
          return go(s, [cv[0], cv[1]]);
        }
      }
    }
    if (s.full) {
      if (s.inst < 4) {
        if (b.moltid !== s.inst) {
          b.moltid = s.inst;
          b.hidemolt = cfg.wasps && b.roll(100) < b.k.hide ? 1 : 0;
          // The fine one hides only when a wasp is out, announced or due soon.
          if (b.k.smart && !threat && s.nextwasp - s.t > 2 * M.MOLT + 40) {
            b.hidemolt = 0;
          }
        }
        if (b.hidemolt) {
          var cover = nearest(c.covers, hx, hy);
          if (!M.incover(cover, hx, hy, 14)) {
            return go(s, [cover[0], cover[1]]);
          }
        }
        return go(s, [hx, hy]);
      }
      // The fifth: to a twig.
      var p = nearest(c.perches, hx, hy);
      if (d2(p[0], p[1], hx, hy) <= M.PERCH * M.PERCH) {
        return go(s, [hx, hy]);
      }
      if (!s.moving) {
        b.perchtry++;
      }
      var n = b.k.noise >> (b.perchtry > 3 ? 3 : b.perchtry);
      return go(s, aim(b, p[0], p[1], n > 30 ? 30 : n));
    }
    b.perchtry = 0;
    // The leaf it is on, if it can still eat it.
    var i, l, cur = null;
    for (i = 0; i < s.leaves.length; i++) {
      l = s.leaves[i];
      if (l[0] === b.leaf && l[3] > 0 && !(l[4] === 1 && l[5] === 1)) {
        cur = l;
      }
    }
    var reach = M.LEAFR + M.MOUTH[s.inst];
    if (cur && (s.moving || d2(cur[1], cur[2], hx, hy) <= reach * reach)) {
      return null;
    }
    if (cfg.wrongpm > 0 && s.t >= s.smellnext && b.roll(100) < b.k.sniff) {
      var unknown = 0;
      for (i = 0; i < s.leaves.length; i++) {
        if (s.leaves[i][5] === 0) {
          unknown++;
        }
      }
      if (unknown > 0) {
        return ['o'];
      }
    }
    var best = null, bs = 0;
    for (i = 0; i < s.leaves.length; i++) {
      l = s.leaves[i];
      if (l[3] <= 0 || (l[4] === 1 && l[5] === 1)) {
        continue;
      }
      var sc = Math.sqrt(d2(l[1], l[2], hx, hy)) - (b.k.big ? 24 * l[3] : 0);
      if (!best || sc < bs) {
        best = l;
        bs = sc;
      }
    }
    if (!best) {
      return null;
    }
    b.leaf = best[0];
    return go(s, aim(b, best[1], best[2], b.k.noise));
  }

  return {KINDS: KINDS, make: make};
});
