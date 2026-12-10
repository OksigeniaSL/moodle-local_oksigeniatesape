/**
 * The three automatic players of «Estantes revueltos» (gate 1). They see only what a child would see: the shelf, the
 * hanging being, the two that come, and the trait printed on the being when the room prints it. What a child believes a
 * being to be is decided once per being: the trait printed helps; without it, a being that fools is taken for the class
 * of those that move like it (the bat for a bird), as the Embrollo says.
 *
 *   var bot = Bots.make('medio', seed);
 *   var d = bot.decide(state);   // {wait: tenths of a second thinking, col: column, look: 1 if it looked closer}
 */
(function(root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../shelfsim.js'));
  } else {
    root.TesapeShelfBots = factory(root.ShelfSim);
  }
})(this, function(E) {
  'use strict';

  /** A being of each class that fools no one, to stand for what the player believes. */
  var STANDS = {mam: 'ardilla', ave: 'gorrion', pez: 'trucha', anf: 'rana', rep: 'lagartija', ins: 'abeja',
    ara: 'arana', mol: 'caracol', cru: 'cangrejo', gus: 'lombriz'};
  /** What a being that moves so is taken for, by whoever goes by how it moves. */
  var BY_MOVING = {vuela: 'ave', nada: 'pez', anda: 'mam', salta: 'anf', repta: 'rep'};

  /**
   * How each player plays. wrongShown/wrongHidden: thousandths of beings that fool taken for the class of how they
   * move, with the trait printed or not; slipShown/slipHidden: the same for the others; random: thousandths of drops in
   * any open column; think: tenths of a second before dropping (from, to); look: whether it looks closer when the trait
   * is not printed; ahead: 2 if it thinks of the next being too.
   */
  var KINDS = {
    torpe: {wrongShown: 450, wrongHidden: 850, slipShown: 120, slipHidden: 300, random: 250, think: [18, 75],
      look: 0, ahead: 1, care: 0},
    medio: {wrongShown: 200, wrongHidden: 450, slipShown: 50, slipHidden: 80, random: 80, think: [10, 45],
      look: 1, ahead: 1, care: 1},
    fino: {wrongShown: 0, wrongHidden: 0, slipShown: 0, slipHidden: 0, random: 0, think: [5, 20], look: 1,
      ahead: 2, care: 1}
  };

  function make(kind, seed) {
    var K = KINDS[kind];
    var x = E.rnd((seed | 0) + 31);
    function r1000() {
      x = E.rnd(x);
      return (x >>> 8) % 1000;
    }
    function believe(state, b) {
      var info = E.BEINGS[b];
      var shown = state.badge;
      var lookNow = !shown && K.look;
      if (lookNow) {
        // Looking closer shows the trait: as if it were printed, but it takes a second.
        shown = 1;
      }
      var fools = info[2];
      var wrong = fools ? (shown ? K.wrongShown : K.wrongHidden) : (shown ? K.slipShown : K.slipHidden);
      var cls = info[0];
      if (r1000() < wrong) {
        cls = BY_MOVING[info[1]] || cls;
        if (cls === info[0]) {
          // Moves like its own class: a slip takes it for a neighbour class.
          var all = E.LEVELS[state.level].classes;
          cls = all[(all.indexOf(info[0]) + 1) % all.length];
        }
      }
      return {cls: cls, looked: lookNow ? 1 : 0};
    }
    function value(s) {
      var v = s.books * 1000 + s.score * 3;
      var tall = 0, sum = 0;
      for (var c = 0; c < E.COLS; c++) {
        var h = s.grid[c].length;
        sum += h;
        if (h > tall) {
          tall = h;
        }
      }
      v -= sum * 6 + (K.care ? tall * tall * 4 : 0);
      if (s.over && !s.won) {
        v -= 100000;
      }
      if (s.won) {
        v += 100000;
      }
      return v;
    }
    function tryCol(state, col, stand) {
      var t = E.clone(state);
      var sk = t.sack.slice();
      sk[t.next] = stand;
      t.sack = sk;
      if (!E.drop(t, col, 's')) {
        return null;
      }
      return t;
    }
    function decide(state) {
      var b = E.hanging(state);
      var bel = believe(state, b);
      var stand = E.BEINGS[b][0] === bel.cls ? b : STANDS[bel.cls];
      var cols = E.open(state);
      var lo = K.think[0], hi = K.think[1];
      var wait = lo + (r1000() % (hi - lo + 1)) + (bel.looked ? 10 : 0);
      if (!cols.length) {
        return {wait: wait, col: 0, look: bel.looked};
      }
      if (r1000() < K.random) {
        return {wait: wait, col: cols[r1000() % cols.length], look: bel.looked};
      }
      var best = cols[0], bestV = -1e12;
      for (var i = 0; i < cols.length; i++) {
        var t = tryCol(state, cols[i], stand);
        if (!t) {
          continue;
        }
        var v = value(t);
        if (K.ahead === 2 && !t.over) {
          var nb = E.hanging(t);
          if (nb) {
            var bestNext = -1e12;
            var ncols = E.open(t);
            for (var j = 0; j < ncols.length; j++) {
              var t2 = E.clone(t);
              if (E.drop(t2, ncols[j], 's')) {
                var v2 = value(t2);
                if (v2 > bestNext) {
                  bestNext = v2;
                }
              }
            }
            if (bestNext > -1e12) {
              v = Math.floor((v + bestNext) / 2);
            }
          }
        }
        // Ties go to the lower column, then to the left.
        if (v > bestV || (v === bestV && state.grid[cols[i]].length < state.grid[best].length)) {
          bestV = v;
          best = cols[i];
        }
      }
      return {wait: wait, col: best, look: bel.looked};
    }
    return {decide: decide, kind: kind};
  }

  return {make: make, KINDS: KINDS};
});
