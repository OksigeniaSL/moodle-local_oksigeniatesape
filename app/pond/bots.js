/**
 * The automatic players of «Eslabón» (gate 1): the clumsy one, the middle one and the fine one. They see only what a
 * child sees on the screen: the beings and their rings, which arrows are alive, cut or turned round, the Embrollo's
 * scissors over the arrow he is about to cut, and the bubble of a being with nothing to eat, which shows its foods.
 * They act with a delay: they look every so often, and dragging an arrow takes them a while.
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function(root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../chainsim.js'));
  } else {
    root.ChainBots = factory(root.ChainSim);
  }
})(this, function(M) {
  'use strict';

  /**
   * lag: steps between two looks; drag: steps a drag takes; wrong: per cent of the drags it makes the wrong way round
   * (from the eater to its food); calm: it only helps a being whose ring is already low (below this); web: per cent of
   * the idle looks it ties a second food to a being that has one; guard: whether it ties another food to a being whose
   * only arrow the Embrollo is about to cut.
   */
  var KINDS = {
    torpe: {lag: 16, drag: 26, wrong: 30, calm: 450, web: 0, guard: 0},
    medio: {lag: 8, drag: 18, wrong: 12, calm: 1001, web: 30, guard: 0},
    fino: {lag: 4, drag: 12, wrong: 3, calm: 1001, web: 100, guard: 1}
  };

  function rnd(x) {
    return (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
  }

  function make(kind, seed) {
    var k = KINDS[kind];
    var b = {kind: kind, k: k, x: (seed | 0) & 0x7fffffff, busy: 0, plan: null, look: 0, started: 0, wait: 0};
    b.roll = function(n) {
      b.x = rnd(b.x);
      return ((b.x >> 8) % n + n) % n;
    };
    b.think = function(s, c) {
      return think(b, s, c);
    };
    return b;
  }

  /** The foods of i that are still in the lake, the one with most strength first. */
  function foods(s, c, i) {
    var out = [];
    var f = c.beings[i].foods;
    for (var j = 0; j < f.length; j++) {
      if (!s.gone[f[j]]) {
        out.push(f[j]);
      }
    }
    out.sort(function(a, b) {
      return s.e[b] - s.e[a] || a - b;
    });
    return out;
  }

  /** Whether i already gets something through an arrow of this kind (r for the mud, n for a plant). */
  function has(s, i, kind) {
    for (var k = 0; k < s.links.length; k++) {
      var l = s.links[k];
      if (l[1] === i && l[2] === kind && l[3] === 1 && !s.gone[l[0]]) {
        return 1;
      }
    }
    return 0;
  }

  function decide(b, s, c) {
    var k = b.k, n = c.beings.length, i, j, best = -1, l;
    // The first day's practice cut: the hand shows which arrow to tie again, and every player follows it.
    if (s.practice) {
      l = s.links[s.practice - 1];
      return ['t', l[0], l[1]];
    }
    // An arrow turned round: put it right (the clumsy one only once the being it feeds is low).
    for (j = 0; j < s.links.length; j++) {
      l = s.links[j];
      if (l[3] === 2 && !s.gone[l[0]] && !s.gone[l[1]] && s.e[l[1]] < k.calm) {
        return ['v', j];
      }
    }
    // A being with nothing to eat, the lowest ring first.
    for (i = 0; i < n; i++) {
      var be = c.beings[i];
      if (s.gone[i] || s.e[i] >= k.calm) {
        continue;
      }
      var needs = 0;
      if (be.k === 'c') {
        needs = M.fed(s, i) ? 0 : 1;
      } else if (be.k === 'd') {
        needs = has(s, i, 'r') ? 0 : 1;
      } else if (c.decomposer >= 0 && !s.gone[c.decomposer]) {
        needs = has(s, i, 'n') ? 0 : 1;
      }
      if (needs && (best < 0 || s.e[i] < s.e[best])) {
        best = i;
      }
    }
    if (best >= 0) {
      return tieFor(b, s, c, best);
    }
    // The fine one sees the scissors over the only arrow of a being, and ties it another food first.
    if (k.guard && s.warnk >= 0 && s.warnmode === 'corta') {
      l = s.links[s.warnk];
      if (l[2] === 'f' && M.fed(s, l[1]) === 1) {
        var other = foods(s, c, l[1]).filter(function(f) {
          return f !== l[0];
        });
        if (other.length) {
          return ['t', other[0], l[1]];
        }
      }
    }
    // Idle: a second food to a being that has one.
    if (k.web && b.roll(100) < k.web) {
      for (i = 0; i < n; i++) {
        if (s.gone[i] || c.beings[i].k !== 'c' || M.fed(s, i) !== 1) {
          continue;
        }
        var fs = foods(s, c, i);
        for (j = 0; j < fs.length; j++) {
          var at = M.linkOf(s, fs[j], i);
          if (at < 0 || s.links[at][3] !== 1) {
            return ['t', fs[j], i];
          }
        }
      }
      // And a second arrow of remains into the mud.
      if (c.decomposer >= 0 && !s.gone[c.decomposer]) {
        var into = 0;
        for (j = 0; j < s.links.length; j++) {
          l = s.links[j];
          if (l[1] === c.decomposer && l[3] === 1 && !s.gone[l[0]]) {
            into++;
          }
        }
        if (into < 2) {
          for (i = n - 1; i >= 0; i--) {
            if (!s.gone[i] && i !== c.decomposer) {
              var a2 = M.linkOf(s, i, c.decomposer);
              if (a2 < 0 || s.links[a2][3] !== 1) {
                return ['t', i, c.decomposer];
              }
            }
          }
        }
      }
    }
    return null;
  }

  /** The arrow that feeds the being i: from its food, from some being to the mud, from the mud to the plant. */
  /** Whether the arrow from f to i was cut a moment ago and is frayed (it cannot be tied again yet). */
  function frayed(s, f, i) {
    var fray = M.LEVELS[s.level].fray | 0;
    for (var k = 0; k < s.links.length; k++) {
      var l = s.links[k];
      if (l[0] === f && l[1] === i && l[3] === 0 && fray && s.t - l[4] < fray) {
        return true;
      }
    }
    return false;
  }

  function tieFor(b, s, c, i) {
    var be = c.beings[i], from = -1;
    if (be.k === 'c') {
      // A frayed thread is not tied again: another food is (with none other left, it waits).
      var fs = foods(s, c, i).filter(function(f) {
        return !frayed(s, f, i);
      });
      if (!fs.length) {
        return null;
      }
      // The clumsy one takes the first food in the bubble; the others, the strongest.
      from = b.kind === 'torpe' ? c.beings[i].foods.filter(function(f) {
        return !s.gone[f] && !frayed(s, f, i);
      })[0] : fs[0];
    } else if (be.k === 'd') {
      for (var j = c.beings.length - 1; j >= 0; j--) {
        if (!s.gone[j] && j !== i) {
          from = j;
          break;
        }
      }
    } else {
      from = c.decomposer;
    }
    if (from < 0) {
      return null;
    }
    return ['t', from, i];
  }

  function think(b, s, c) {
    if (!b.started) {
      b.started = 1;
      return ['g'];
    }
    if (b.busy > 0) {
      b.busy--;
      if (b.busy === 0 && b.plan) {
        var p = b.plan;
        b.plan = null;
        return p;
      }
      return null;
    }
    if (b.look > 0) {
      b.look--;
      return null;
    }
    b.look = b.k.lag;
    var a = decide(b, s, c);
    if (!a) {
      return null;
    }
    // Some drags go the wrong way round, from the eater to its food: the lake says so, and the next look mends it.
    if (a[0] === 't' && b.roll(100) < b.k.wrong) {
      a = ['t', a[2], a[1]];
    }
    b.plan = a;
    b.busy = b.k.drag;
    return null;
  }

  return {make: make, KINDS: KINDS};
});
