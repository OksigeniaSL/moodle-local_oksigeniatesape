/**
 * The games recorded in tests/fixtures/pecksim/, played again by app/pecksim.js: each must give what was recorded. The
 * PHPUnit test pecksim_test.php plays the same ones with classes/local/pecksim.php, so the server and the browser agree.
 *
 *   node tests/pecksim.test.js
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
'use strict';
const fs = require('fs');
const path = require('path');
const D = require('../app/pecksim.js');

const dir = path.join(__dirname, 'fixtures', 'pecksim');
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
// Every noon: the young come from the parents in sight, each parent with as many young as the others (or one more),
// each young with its parent's colour or a shade next to it.
let noons = 0, wrong = 0;
fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().forEach((f) => {
  const play = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const c = D.course(play.level, play.seed), s = D.start(play.level, c, play.opts), entries = D.unpack(play.log);
  let k = 0, guard = 0;
  while (!s.over && guard < 60000) {
    guard++;
    const now = [];
    while (k < entries.length && entries[k][0] <= s.t) {
      now.push(entries[k].slice(1));
      k++;
    }
    if (k >= entries.length && !now.length && D.waiting(s)) {
      break;
    }
    D.step(s, now, c);
    if (!s.ev.some((e) => e[0] === 'mediodia')) {
      continue;
    }
    noons++;
    s.lineage.forEach((line, ti) => {
      const parents = s.parents[ti], n = line.length, p = parents.length, per = {};
      line.forEach((l) => {
        per[l[0]] = (per[l[0]] || 0) + 1;
        if (parents.indexOf(l[1]) < 0 || Math.abs(l[2] - l[1]) > 1) {
          wrong++;
        }
      });
      Object.keys(per).forEach((q) => {
        if (per[q] !== Math.floor(n / p) && per[q] !== Math.ceil(n / p)) {
          wrong++;
        }
      });
      if (Object.keys(per).length !== Math.min(p, n)) {
        wrong++;
      }
    });
  }
});
console.log(n + ' games, ' + (bad ? bad + ' differ' : 'all the same') + '; ' + noons + ' noons, ' +
  (wrong ? wrong + ' with young not like their parents' : 'all the young like their parents'));
if (wrong) {
  bad++;
}
process.exitCode = bad || !n ? 1 : 0;
