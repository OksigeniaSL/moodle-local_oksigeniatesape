/**
 * The plays recorded in tests/fixtures/flysim/, played again by app/flysim.js: each must give what was recorded. The
 * PHPUnit test flysim_test.php plays the same ones with classes/local/flysim.php, so the server and the browser agree.
 *
 *   node tests/flysim.test.js
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
'use strict';
const fs = require('fs');
const path = require('path');
const G = require('../app/flysim.js');

const dir = path.join(__dirname, 'fixtures', 'flysim');
let n = 0;
let bad = 0;
fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().forEach((f) => {
  const play = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const s = G.replay(play.level, play.seed, play.log, play.opts);
  const got = JSON.stringify([G.result(s), s.chest, s.spent, s.t]);
  const want = JSON.stringify([play.result, play.chest, play.spent, play.t]);
  n++;
  if (play.v !== G.V || got !== want) {
    bad++;
    console.log('Differs: ' + f + '\n  got  ' + got + '\n  want ' + want);
  }
});
console.log(n + ' plays, ' + (bad ? bad + ' differ' : 'all the same'));
process.exitCode = bad || !n ? 1 : 0;
