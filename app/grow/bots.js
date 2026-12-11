/**
 * The automatic players of «Hoja a hoja»: the clumsy one (torpe), the average one (medio) and the fine one (fino).
 * They only read the state and answer with a touch, as a child would; they have their own seed, so a thousand plays
 * are a thousand different children and still repeat. The same file plays in Node and in the browser, where the tests
 * ask for it (window.TESAPE_GROW_TEST = {bot: 'torpe'}).
 *
 *   var bot = Bots.make('medio', seed);
 *   var touch = bot.think(state);      // null, or ['c', 3], ['h'], ['n', id]…  once a tick
 */
(function(root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./growsim.js'));
  } else {
    root.TesapeGrowBots = factory(root.GrowSim);
  }
})(this, function(G) {
  'use strict';

  /**
   * Ticks between two touches of each player. The «niño» is a child who has not understood the plan yet (as the blind
   * player of the whole path, who lost the first place twice with the jar full and two leaves): slow, he fills the
   * jar and waits for the acorn, buys a leaf or a root only now and then, never keeps for the night. The first place
   * has to be won by him at the first try.
   */
  var PACE = {nino: 25, torpe: 15, medio: 10, fino: 5};

  function best(s, least) {
    var pick = -1;
    for (var i = 0; i < 9; i++) {
      var l = s.leaves[i];
      if (l && l.stored >= least && (pick < 0 || l.stored > s.leaves[pick].stored)) {
        pick = i;
      }
    }
    return pick;
  }

  function dry(s) {
    for (var i = 0; i < 9; i++) {
      if (s.leaves[i] && !s.leaves[i].wet) {
        return true;
      }
    }
    return false;
  }

  /** How many leaves the root can give drink to today. */
  function drink(s, water) {
    return Math.max(0, s.root - (water || s.water) + 1) * G.DRINK;
  }

  /** What can be bought now with sense: [code, cost] for each. */
  function shop(s) {
    var out = [];
    var c = G.rootcost(s);
    if (c >= 0) {
      out.push(['r', c]);
    }
    if (G.freebud(s) >= 0) {
      out.push(['h', G.leafcost(s)]);
    }
    c = G.acorncost(s);
    if (c >= 0 && s.stage >= 3) {
      out.push(['b', c]);
    }
    return out;
  }

  /** The touch against what is hurting now (a cloud over leaves, a caterpillar on one, threads); early, also what comes. */
  function defend(s, early) {
    var i;
    for (i = 0; i < s.cats.length; i++) {
      if (s.cats[i].st === 1 || early) {
        return ['o', s.cats[i].id];
      }
    }
    for (i = 0; i < s.clouds.length; i++) {
      if (s.clouds[i].age >= 60 || early) {
        return ['n', s.clouds[i].id];
      }
    }
    for (i = 0; i < 9; i++) {
      if (s.leaves[i] && s.leaves[i].wrap) {
        return ['e', i];
      }
    }
    return null;
  }

  /**
   * Is there anything useful to do right now? For the measure «time of day with nothing to do».
   *
   * @param {Object} s
   * @return {boolean}
   */
  function useful(s) {
    if (best(s, 1) >= 0 || defend(s, true)) {
      return true;
    }
    var buy = shop(s);
    for (var i = 0; i < buy.length; i++) {
      if (buy[i][1] <= s.sugar) {
        return true;
      }
    }
    return false;
  }

  /**
   * @param {string} kind torpe, medio or fino
   * @param {number} seed
   * @param {Object} opts pasa: how many leaves it picks with one gesture (a finger passed over them); 1 if not said
   * @return {Object}
   */
  function make(kind, seed, opts) {
    var x = (seed & 0x7fffffff) || 7;
    var wait = 0;
    var pasa = (opts && opts.pasa) || 1;
    var more = [];
    var saves = true;
    var day = 0;
    var chance = function(n) {
      x = G.rnd(x);
      return (x >> 8) % n === 0;
    };
    var think = function(s) {
      // The rest of a pass of the finger: one leaf a tick, without waiting.
      while (more.length) {
        var slot = more.shift();
        if (s.leaves[slot] && s.leaves[slot].stored > 0) {
          if (wait > 0) {
            wait--;
          }
          return ['c', slot];
        }
      }
      if (wait > 0) {
        wait--;
        return null;
      }
      var cfg = G.LEVELS[s.level];
      if (s.day !== day) {
        day = s.day;
        // The average player keeps sugar for the night half of the days.
        saves = chance(2);
      }
      var buy = shop(s);
      var touch = null;
      var i, pick;
      var night = G.nightcost(s);
      var late = s.tod >= cfg.day - cfg.dusk - 60 && s.tod < cfg.day && s.day < cfg.days;

      if (kind === 'nino') {
        var can2 = function(code) {
          for (var k = 0; k < buy.length; k++) {
            if (buy[k][0] === code && buy[k][1] <= s.sugar) {
              return true;
            }
          }
          return false;
        };
        // He fills the jar and waits for the acorn: a leaf or a root only now and then, as by chance.
        if (can2('b')) {
          touch = ['b'];
        } else if (dry(s) && can2('r') && chance(12)) {
          touch = ['r'];
        } else if (can2('h') && chance(12)) {
          touch = ['h'];
        } else if (chance(3) && defend(s, false)) {
          touch = defend(s, false);
        } else if (chance(2)) {
          pick = best(s, 1);
          touch = pick >= 0 ? ['c', pick] : null;
        }
      } else if (kind === 'torpe') {
        // Buys the first thing that lights up (the cheapest), now and then pokes at what bothers, and picks.
        var cheap = null;
        for (i = 0; i < buy.length; i++) {
          if (buy[i][1] <= s.sugar && (!cheap || buy[i][1] < cheap[1])) {
            cheap = buy[i];
          }
        }
        if (cheap) {
          touch = [cheap[0]];
        } else if (chance(2) && defend(s, false)) {
          touch = defend(s, false);
        } else {
          pick = best(s, 1);
          touch = pick >= 0 ? ['c', pick] : null;
        }
      } else if (kind === 'medio') {
        touch = defend(s, false);
        if (!touch) {
          pick = best(s, 2);
          if (pick >= 0) {
            touch = ['c', pick];
          }
        }
        if (!touch) {
          var keep = saves && late ? night : 0;
          var can = function(code) {
            for (var k = 0; k < buy.length; k++) {
              if (buy[k][0] === code && s.sugar - buy[k][1] >= keep) {
                return true;
              }
            }
            return false;
          };
          if (dry(s) && can('r')) {
            touch = ['r'];
          } else if (can('b') && G.alive(s) >= 4) {
            touch = ['b'];
          } else if (can('h') && G.alive(s) < drink(s)) {
            touch = ['h'];
          } else if (can('r') && G.alive(s) >= drink(s) && G.freebud(s) >= 0) {
            touch = ['r'];
          } else if (can('h') && chance(4)) {
            // Now and then, a leaf too many: it comes out limp, and the root follows.
            touch = ['h'];
          }
        }
        if (!touch) {
          pick = best(s, 1);
          touch = pick >= 0 ? ['c', pick] : null;
        }
      } else {
        touch = defend(s, true);
        if (!touch) {
          var hold = late || G.night(s) ? night - (G.night(s) ? s.paid : 0) : 0;
          var has = function(code) {
            for (var k = 0; k < buy.length; k++) {
              if (buy[k][0] === code && s.sugar - buy[k][1] >= (G.night(s) ? Math.max(0, s.cost - s.paid) : hold)) {
                return true;
              }
            }
            return false;
          };
          // Tomorrow's water: the root goes first when the water is about to go down.
          var tomorrow = cfg.water[Math.min(s.day, cfg.days - 1)];
          var room = drink(s, late || G.night(s) ? tomorrow : s.water);
          if ((dry(s) || G.alive(s) > room) && has('r')) {
            touch = ['r'];
          } else if (has('b') && (G.alive(s) >= 5 || s.day >= 3)) {
            touch = ['b'];
          } else if (G.alive(s) < room && G.freebud(s) >= 0 && has('h') && (s.stage < 3 || G.alive(s) < 6 || s.bought >= 3)) {
            touch = ['h'];
          } else if (G.alive(s) >= room && G.freebud(s) >= 0 && G.rootcost(s) >= 0 && has('r') && (s.stage < 3 || G.alive(s) < 6)) {
            touch = ['r'];
          }
        }
        if (!touch) {
          pick = best(s, 1);
          touch = pick >= 0 ? ['c', pick] : null;
        }
      }
      if (touch) {
        wait = PACE[kind] - 1;
        if (touch[0] === 'c' && pasa > 1) {
          // The neighbours with sugar, by how much they keep, go in the same gesture.
          var others = [];
          for (i = 0; i < 9; i++) {
            if (i !== touch[1] && s.leaves[i] && s.leaves[i].stored > 0) {
              others.push(i);
            }
          }
          others.sort(function(a, b) {
            return s.leaves[b].stored - s.leaves[a].stored || a - b;
          });
          more = others.slice(0, pasa - 1);
        }
      }
      return touch;
    };
    return {kind: kind, think: think};
  }

  return {make: make, useful: useful, PACE: PACE};
});
