/**
 * Tesapé: the drop of water under the microscope of the lab of a case, hour by hour. Algae make oxygen with light and
 * spend it in the dark, water fleas eat them, dead algae rot and spend oxygen too, and fertilizer feeds the algae.
 * Whole numbers only, the same as classes/local/labsim.php, so that the server tells the same night the tablet drew.
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function(root) {
  'use strict';

  var LIGHT = 14;
  var PINCH = 25;
  var FLEAS = 15;
  var NEED = 15;

  var div = function(a, b) {
    return Math.floor(a / b);
  };

  /**
   * One hour of a drop.
   *
   * @param {number[]} s algae, fleas, dead, fertilizer, oxygen.
   * @param {number} hour From the start of the run (six in the morning).
   * @return {number[]}
   */
  function step(s, hour) {
    var algae = s[0], fleas = s[1], dead = s[2], fert = s[3], oxygen = s[4];
    if (hour % 24 < LIGHT) {
      oxygen = Math.min(100, oxygen + div(algae, 20));
      var grow = div(algae * Math.min(fert, 80), 500);
      algae += grow;
      fert -= Math.min(fert, div(grow, 8));
    }
    var eaten = Math.min(div(algae, 8), fleas);
    algae -= eaten;
    if (fleas > 0 && eaten >= fleas && fleas < 200) {
      fleas += Math.max(1, div(fleas, 25));
    }
    var die = div(algae, 40);
    algae -= die;
    dead += die;
    var rot = div(dead, 20);
    dead -= rot;
    fert += div(rot, 4);
    oxygen -= div(algae, 60) + div(fleas, 20) + rot;
    // The air gives oxygen to the water, or takes what is above its share.
    oxygen += div(60 - oxygen, 8);
    return [Math.min(algae, 3000), fleas, Math.min(dead, 3000), Math.min(fert, 200), Math.max(0, Math.min(100, oxygen))];
  }

  /**
   * A run of a drop with what was changed in it.
   *
   * @param {Object} drop algae, daphnia, dead, nutrient, oxygen at the start.
   * @param {number} pinches Of fertilizer added.
   * @param {number} fleas Groups of water fleas added.
   * @param {boolean} filter Whether the dead algae were taken out.
   * @param {number} hours
   * @return {number[][]} The drop after each hour.
   */
  function run(drop, pinches, fleas, filter, hours) {
    var s = [drop.algae, drop.daphnia + FLEAS * (fleas || 0), drop.dead, drop.nutrient + PINCH * (pinches || 0), drop.oxygen];
    if (filter) {
      s[2] = div(s[2], 5);
    }
    var trace = [];
    for (var h = 0; h < (hours || 24); h++) {
      s = step(s, h);
      trace.push(s);
    }
    return trace;
  }

  /**
   * The least oxygen of the first night of a run.
   *
   * @param {number[][]} trace
   * @return {number}
   */
  function night(trace) {
    var least = 100;
    trace.forEach(function(s, h) {
      if (h % 24 >= LIGHT) {
        least = Math.min(least, s[4]);
      }
    });
    return least;
  }

  var api = {step: step, run: run, night: night, LIGHT: LIGHT, NEED: NEED};
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.TesapeLab = api;
  }
})(this);
