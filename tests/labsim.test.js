/**
 * The runs recorded in tests/fixtures/labsim/runs.json, played again by app/labsim.js: each must give what was recorded.
 * The PHPUnit test labsim_test.php plays the same ones with classes/local/labsim.php, so the tablet and the server tell
 * the same night.
 *
 *   node tests/labsim.test.js
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const L = require('../app/labsim.js');

const runs = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'labsim', 'runs.json'), 'utf8'));
let bad = 0;
runs.forEach((r) => {
  const trace = L.run(r.drop, r.pinches, r.fleas, r.filter, r.hours);
  const md5 = crypto.createHash('md5').update(JSON.stringify(trace)).digest('hex');
  if (md5 !== r.md5 || L.night(trace.slice(0, 24)) !== r.night) {
    bad++;
    console.log('Differs: ' + [r.name, r.pinches, r.fleas, r.filter].join(' '));
  }
});
console.log(runs.length + ' runs, ' + (bad ? bad + ' differ' : 'all the same'));
process.exitCode = bad || !runs.length ? 1 : 0;
