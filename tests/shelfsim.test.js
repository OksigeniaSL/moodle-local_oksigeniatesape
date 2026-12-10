/**
 * The plays recorded in tests/fixtures/shelfsim/, played again by app/shelfsim.js: each must give what was recorded. The
 * PHPUnit test shelfsim_test.php plays the same ones with classes/local/shelfsim.php, so the server and the browser
 * agree.
 *
 *   node tests/shelfsim.test.js
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
'use strict';
const fs = require('fs');
const path = require('path');
const S = require('../app/shelfsim.js');

const dir = path.join(__dirname, 'fixtures', 'shelfsim');
let n = 0;
let bad = 0;
fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().forEach((f) => {
  const play = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const got = JSON.stringify(S.replay(play.level, play.seed, play.log, play.opts));
  const want = JSON.stringify(play.result);
  n++;
  if (play.v !== S.V || got !== want) {
    bad++;
    console.log('Differs: ' + f + '\n  got  ' + got + '\n  want ' + want);
  }
});
console.log(n + ' plays, ' + (bad ? bad + ' differ' : 'all the same'));
process.exitCode = bad || !n ? 1 : 0;
