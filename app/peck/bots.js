/**
 * The automatic players of «Ojo de pájaro»: torpe, medio and fino. They see only what a child would see: the moths on
 * the bark (the more a moth's colour differs from its bark's, the sooner it is noticed), the bird busy eating, the soot
 * cloud and its warning, the creature's smell. They have their own generator, never the simulator's.
 *
 *   var b = PeckBots.make('medio', seed);
 *   var a = b.think(s, c);   // an action for this step, or null
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function(root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../pecksim.js'));
  } else {
    root.PeckBots = factory(root.PeckSim);
  }
})(this, function(M) {
  'use strict';

  // One in N each step that a moth showing this much (index: 0 to 8) is noticed; 0, never.
  var NOTICE = {
    torpe: [0, 0, 250, 60, 25, 25, 10, 10, 10],
    medio: [0, 400, 90, 30, 14, 14, 7, 7, 7],
    fino: [800, 120, 40, 16, 9, 9, 5, 5, 5]
  };
  // Steps from noticing to pecking; one peck in N goes to bare bark; one in N is tried while the bird still eats.
  var REACT = {torpe: 12, medio: 8, fino: 5};
  var MISSES = {torpe: 6, medio: 12, fino: 30};
  var EAGER = {torpe: 4, medio: 0, fino: 0};
  // Steps without anything in sight before asking the creature (0, it does not think of it); how often it shoos the
  // Embrollo while he warns.
  var SNIFF = {torpe: 0, medio: 60, fino: 40};
  var SHOO = {torpe: 0, medio: 2, fino: 1};

  function make(kind, seed) {
    var b = {kind: kind, r: (seed | 0) & 0x7fffffff, seen: {}, aim: -1, wait: 0, idle: 0, sniffed: 0, shoo: -1,
      morn: 0, taught: 0};
    function chance(n) {
      if (!n) {
        return false;
      }
      b.r = M.rnd(b.r);
      return M.idiv(b.r, 256) % n === 0;
    }
    b.think = function(s, c) {
      var i;
      if (s.over) {
        return null;
      }
      if (s.phase === 'w') {
        if (s.morn === M.MORNS - 1 && s.bet < 0) {
          return ['b', bet(s)];
        }
        return ['n'];
      }
      if (b.morn !== s.morn) {
        b.morn = s.morn;
        b.seen = {};
        b.aim = -1;
        b.idle = 0;
      }
      // The soot cloud's warning: shoo the Embrollo away, now and then.
      if (s.warn > 0 && SHOO[kind] && b.shoo !== s.puffi) {
        b.shoo = s.puffi;
        if (chance(SHOO[kind])) {
          return ['e'];
        }
      }
      var cfg = M.LEVELS[s.level];
      for (i = 0; i < s.moths.length; i++) {
        var m = s.moths[i];
        // A trunk down to its last few: the page shows them tucked in, and a child leaves them.
        if (!m[5] || b.seen[i] || M.underCloud(s, i) || M.aliveOn(s, m[0]) <= cfg.left) {
          continue;
        }
        var n = NOTICE[kind][M.shows(m[1], c.trunks[m[0]].bark)];
        if (s.smelled === i || chance(n)) {
          b.seen[i] = 1;
        }
      }
      var ok = function(j) {
        return s.moths[j][5] && !M.underCloud(s, j) && M.aliveOn(s, s.moths[j][0]) > cfg.left;
      };
      if (b.aim >= 0 && !ok(b.aim)) {
        b.aim = -1;
      }
      if (b.aim < 0) {
        for (i = 0; i < s.moths.length; i++) {
          if (b.seen[i] && ok(i)) {
            b.aim = i;
            b.wait = REACT[kind];
            break;
          }
        }
      }
      if (b.aim < 0) {
        b.idle++;
        // Nothing in sight: ask the creature (the torpe one only once it has been shown how, from the second morning).
        var sniff = SNIFF[kind] || (s.morn >= 2 ? 90 : 0);
        if (sniff && b.idle >= sniff && s.smellok) {
          b.idle = 0;
          return ['k'];
        }
        return null;
      }
      b.idle = 0;
      if (s.busy > 0) {
        return EAGER[kind] && chance(EAGER[kind]) ? ['p', b.aim] : null;
      }
      if (b.wait > 0) {
        b.wait--;
        return null;
      }
      var t = b.aim;
      b.aim = -1;
      if (chance(MISSES[kind])) {
        return ['f'];
      }
      return ['p', t];
    };
    // The bet at the third noon: the torpe one guesses; the others count the parents in sight, as the card shows them.
    function bet(s) {
      if (kind === 'torpe') {
        b.r = M.rnd(b.r);
        return M.idiv(b.r, 256) % 3;
      }
      return M.kind(s);
    }
    return b;
  };

  return {make: make};
});
