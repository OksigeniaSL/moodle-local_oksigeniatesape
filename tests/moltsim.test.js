/**
 * The games recorded in tests/fixtures/moltsim/, played again by app/moltsim.js: each must give what was recorded. The
 * PHPUnit test moltsim_test.php plays the same ones with classes/local/moltsim.php, so the server and the browser agree.
 *
 *   node tests/moltsim.test.js
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
'use strict';
const fs = require('fs');
const path = require('path');
const D = require('../app/moltsim.js');

const dir = path.join(__dirname, 'fixtures', 'moltsim');
let n = 0;
let bad = 0;
fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().forEach((f) => {
  const play = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const s = D.replay(play.level, play.seed, play.log, play.opts);
  const got = JSON.stringify(D.result(s));
  const want = JSON.stringify(play.result);
  n++;
  if (play.v !== D.V || got !== want) {
    bad++;
    console.log('Differs: ' + f + '\n  got  ' + got + '\n  want ' + want);
  }
});
console.log(n + ' games, ' + (bad ? bad + ' differ' : 'all the same'));
process.exitCode = bad || !n ? 1 : 0;
