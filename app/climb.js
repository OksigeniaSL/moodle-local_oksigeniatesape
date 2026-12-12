// This file is part of Moodle - https://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

/**
 * The climb to the tower: the path of a mission that brings one (its package's `climb`), instead of the map. The way
 * in, the valley with its six lanterns and the line of light of the path, the place of now with its steps as stones
 * (each one a scene played in its place), the lantern that lights when they are done and the gems it brings.
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function() {
  'use strict';
  var T = window.Tesape;
  var cfg = T.cfg;
  var t = T.t;
  var esc = T.esc;
  var app = document.getElementById('app');
  // A postcard open in the page (any place's): the counter and the way out step aside (climb.css, pl-con-postal).
  if (app && window.MutationObserver) {
    new window.MutationObserver(function() {
      document.body.classList.toggle('pl-con-postal', !!app.querySelector(':scope > .pl-postal'));
      // What is being said moves out of its way.
      var said = document.querySelector('.pl-subtitulos');
      if (said) {
        placeSubtitles(said);
      }
    }).observe(app, {childList: true});
  }
  document.body.classList.add('climb');

  /** @var {Object|null} Where the student is (get_climb): climb, speakers, chapter, scenes, lantern, hero, gems… */
  var state = null;

  /** @var {number} The camp is presented a moment after the path is drawn, if nothing is over it then. */
  var campIntroAt = 0;
  /** @var {Object} The world of the student, for the scenes played in their place (their hero and creature). */
  var world = {};
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** @var {number} Lines being said now: the end of a line that a new one cut does not clear the new subtitle. */
  var speaking = 0;
  /** @var {boolean} A scene is opening or open: a second touch on its stone does not open another one. */
  var playing = false;

  var SVG = {
    lantern: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" ' +
      'aria-hidden="true"><path d="M16 2v4M11 6h10l-1 3H12z"/><path d="M10 9h12l-1 15H11z"/><path d="M12 28h8M14 24v4M18 24v4"/>' +
      '<path d="M16 13c2 2 2 5 0 7-2-2-2-5 0-7z" fill="currentColor" stroke="none"/></svg>',
    little: '<svg viewBox="0 0 14 20" aria-hidden="true"><path d="M4.5 4.5a2.5 2.5 0 0 1 5 0" fill="none" ' +
      'stroke-width="1.6"/><path d="M3 5h8l-.6 1.5H3.6z"/><path d="M3.4 6.5h7.2l-.8 9.5H4.2z"/><path d="M2.6 16h8.8v2.2H2.6z"/>' +
      '</svg>',
    gem: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12l4 6-10 12L2 9z" fill="currentColor"/>' +
      '<path d="M2 9h20M9 3 7 9l5 12 5-12-2-6" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.2"/></svg>',
    // The sign cut in each stone of the place, by the kind of play of its scene.
    nest: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' +
      '<path d="M3 13c2 5 16 5 18 0"/><path d="M4 13c3-2 13-2 16 0M5 16c3-1 11-1 14 0"/>' +
      '<ellipse cx="12" cy="10.5" rx="3" ry="3.6" fill="currentColor" stroke="none"/></svg>',
    hunt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
      'stroke-linejoin="round"><path d="M4 19c-1-3 1-6 4-6 0-3 3-5 5-3 2-2 6-1 6 3 2 0 3 3 2 6z" fill="currentColor" ' +
      'fill-opacity=".35"/><path d="M3 9c1-1.5 2-1.5 3 0M18 7c1-1.5 2-1.5 3 0M10 5c1-1.5 2-1.5 3 0"/></svg>',
    duel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">' +
      '<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1z"/><path d="M12 6v14M6 9h3M6 12h3M15 9h3M15 12h3"/>' +
      '</svg>',
    // The rescue: a sprout set free, between two bits of junk.
    rescue: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
      'stroke-linejoin="round"><path d="M12 21v-8"/><path d="M12 13c0-4 3-6 6-6 0 4-3 6-6 6zM12 15c0-3-2-5-5-5 0 3 2 5 5 5z" ' +
      'fill="currentColor" fill-opacity=".35"/><path d="M3 20l3-2M21 20l-3-2"/></svg>',
    // The oak of «Hoja a hoja»: an acorn in its cup.
    oak: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
      'stroke-linejoin="round"><path d="M7 10c0-3 2.2-5 5-5s5 2 5 5z" fill="currentColor" fill-opacity=".35"/>' +
      '<path d="M8 10c0 5 1.8 9 4 9s4-4 4-9"/><path d="M12 5V2.5"/></svg>'
  };

  /** @var {string} The drawn hand that shows where to touch. */
  var HAND = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M20 44c-6-3-11-10-12-16-1-3 2-5 4-3l4 4V9a3 3 0 0 1 6 0v12' +
    'V6a3 3 0 0 1 6 0v15V8a3 3 0 0 1 6 0v14-9a3 3 0 0 1 6 0v17c0 8-5 14-12 15z"/></svg>';

  /**
   * The size of the painting of the valley.
   *
   * @return {number[]}
   */
  function master() {
    return ((state.climb.valley || {}).size) || [1920, 1080];
  }

  /**
   * A mark on the valley, at the pixels of its painting, as a share: it follows the painting at any width.
   *
   * @param {HTMLElement} el
   * @param {number[]} xy
   * @return {HTMLElement}
   */
  function at(el, xy) {
    var m = master();
    el.style.left = (xy[0] / m[0] * 100) + '%';
    el.style.top = (xy[1] / m[1] * 100) + '%';
    return el;
  }

  /**
   * Calls a service of the climb and keeps what it says of where the student is.
   *
   * @param {string} name
   * @param {Object} [args]
   * @return {Promise}
   */
  function call(name, args) {
    return T.api(name, Object.assign({courseid: cfg.courseid}, args || {})).then(function(r) {
      state = JSON.parse(r.data);
      return state;
    });
  }

  /**
   * A call that has to get through (the hero chosen on the first minute): if the network fails, it is said and tried
   * again when the connection comes back, or in a few seconds; the minute goes on then.
   *
   * @param {string} name
   * @param {Object} [args]
   * @return {Promise}
   */
  function keep(name, args) {
    return call(name, args).catch(function(e) {
      failed(e);
      return new Promise(function(again) {
        var timer;
        var go = function() {
          window.removeEventListener('online', go);
          clearTimeout(timer);
          again();
        };
        timer = setTimeout(go, 6000);
        window.addEventListener('online', go);
      }).then(function() {
        return keep(name, args);
      });
    });
  }

  /** @var {boolean} The plays kept on the device without a connection are being sent. */
  var sendingPlays = false;

  /**
   * The plays of a scene kept on this device while there was no connection go by themselves, as in the game: when the
   * page opens, when the connection comes back and every minute and a half while some wait.
   */
  function sendPlays() {
    if (sendingPlays || !T.sendPlays || !T.waitingPlays || !T.waitingPlays().length) {
      return;
    }
    sendingPlays = true;
    T.sendPlays(function(title) {
      T.toast(esc(t('app_offline_sent', title)));
    }).then(function(count) {
      sendingPlays = false;
      if (count) {
        // What the path knows is asked again: the scene is done now.
        call('get_climb').catch(function() {
          return null;
        });
      }
    }, function() {
      sendingPlays = false;
    });
  }
  window.addEventListener('online', sendPlays);
  setInterval(sendPlays, 90000);

  /**
   * Notes a measure of the script, once (the server keeps only the first): what, and its value.
   *
   * @param {string} what
   * @param {string|number} value
   */
  function note(what, value) {
    if (state && state.marks && state.marks.indexOf(what) < 0) {
      state.marks.push(what);
      if (!state.hero || state.hero.trying) {
        // Before there is a hero (the first minute), kept until there is one.
        waiting.push([what, value]);
        return;
      }
      T.api('climb_act', {courseid: cfg.courseid, action: 'mark', mark: what, value: String(value)}).catch(function() {
        return null;
      });
    }
  }

  /** @var {Array} What was noted before the student had a hero. */
  var waiting = [];

  /**
   * Sends what was noted before the student had a hero.
   */
  function sendWaiting() {
    var all = waiting;
    waiting = [];
    all.forEach(function(one) {
      T.api('climb_act', {courseid: cfg.courseid, action: 'mark', mark: one[0], value: String(one[1])}).catch(function() {
        return null;
      });
    });
  }

  /** @var {boolean} The camp was seen already on this page (what the nose does is said the first time). */
  var campSeen = false;

  /** @var {number} When the valley was entered (for the second of the first touch). */
  var enteredAt = 0;
  /** @var {number} When the path came back after the next place showed itself (for whether it is touched, and when). */
  var invitedAt = 0;

  /**
   * The voice of a line: the hero speaks with the voice of their role and figure; anyone else, with theirs.
   *
   * @param {string} who
   * @param {string} text
   * @return {string|null}
   */
  function voiceOf(who, text) {
    var hash = T.lineKey(text).replace(/^voice\.line\./, '');
    var key;
    if (who === 'heroe' || who === 'hero') {
      var hero = state.hero || {};
      key = 'voice.hero.' + (hero.nameform === 'f' ? 'f' : 'm') + (['healer', 'scout'].indexOf(hero.role) >= 0 ? '1' : '2') +
        '.' + hash;
    } else {
      key = 'voice.say.' + who + '.' + hash;
    }
    return T.artUrl([key]) ? key : null;
  }

  /**
   * Where what is said goes: at the foot, up on the path, or beside the «Apostado» of an open notebook.
   *
   * @param {Element} place The box of the subtitles.
   */
  function placeSubtitles(place) {
    // Over an open notebook with «Apostado» at its foot, what is said goes beside the button (it covered it); where
    // there is no room beside it (an upright phone), up, as on the path.
    // The second bet seen: beside its stamp, which takes the place of «Apostado».
    var foot = Array.prototype.filter.call(document.querySelectorAll('.cl-cuaderno:not([hidden]) .cl-apostado, ' +
      '.cl-cuaderno:not([hidden]) .cl-sauce-boton, .cl-cuaderno:not([hidden]) .cl-sello'), function(el) {
      return el.getClientRects().length > 0;
    })[0] || null;
    var fr = foot ? foot.getBoundingClientRect() : null;
    var beside = !!fr && window.innerWidth - fr.right - 30 >= 220;
    place.classList.toggle('pl-junto-pie', beside);
    place.style.left = beside ? Math.round(fr.right + 16) + 'px' : '';
    place.style.bottom = beside ? Math.max(18, Math.round(window.innerHeight - fr.bottom)) + 'px' : '';
    // Over a postcard, at the foot, under its buttons: up, it covered its title (the blind player of the fourth whole
    // path).
    var card = !!(app && app.querySelector(':scope > .pl-postal'));
    place.classList.toggle('pl-arriba', !beside && !card && (!!fr || !!document.querySelector('.pl-mapa') &&
      !document.querySelector('.op-claro') && !document.body.classList.contains('stage-open') &&
      !document.body.classList.contains('pl-en-campa')));
  }
  // A notebook that opens or closes while a line is said moves it (cuaderno.js).
  window.addEventListener('cl-cuaderno', function() {
    var place = document.querySelector('.pl-subtitulos');
    if (place) {
      placeSubtitles(place);
    }
  });

  /**
   * What is said, written the same under: who says it and the line. Empty clears it.
   *
   * @param {string} who
   * @param {string} text
   */
  function subtitle(who, text) {
    if (!text && speaking > 0) {
      return;
    }
    var place = document.querySelector('.pl-subtitulos');
    if (!place) {
      place = document.body.appendChild(document.createElement('div'));
      place.className = 'pl-subtitulos';
      place.setAttribute('aria-live', 'polite');
      place.innerHTML = '<p class="pl-subtitulo"></p>';
    }
    // On the path with nothing over it (a scene, the painting of a place, the camp), what is said goes up (claro.css):
    // at the foot it covered the stone it names on a short window.
    placeSubtitles(place);
    var p = place.firstChild;
    var hero = who === 'heroe' || who === 'hero';
    var name = hero ? t('app_climb_hero') : (state.speakers || {})[who] || '';
    p.setAttribute('data-quien', hero ? 'heroe' : who === 'druida-mayor' ? 'druida' : who);
    p.innerHTML = text ? (name ? '<small>' + esc(name) + '</small>' : '') + '<span>' + esc(text) + '</span>' : '';
  }

  /**
   * Says a line, [who, text], with its voice and its subtitle; it ends when the voice ends (or after time to read it).
   *
   * @param {Array} pair
   * @return {Promise}
   */
  function say(pair) {
    return new Promise(function(done) {
      if (!pair || !pair[1]) {
        done();
        return;
      }
      speaking++;
      subtitle(pair[0], pair[1]);
      var over = false;
      var end = function() {
        if (!over) {
          over = true;
          speaking--;
          done();
        }
      };
      var key = voiceOf(pair[0], pair[2] || pair[1]);
      var read = Math.max(1600, pair[1].length * 55);
      var asked = Date.now();
      var sounded = false;
      // A voice that does not come in time is not said; its words stay up as long as it takes to read them.
      var spoke = !!(key && T.fx && T.fx.voice(key, function() {
        if (sounded) {
          end();
        } else {
          setTimeout(end, Math.max(0, read - (Date.now() - asked)));
        }
      }, function() {
        sounded = true;
      }));
      if (!spoke) {
        setTimeout(end, read);
      }
    });
  }

  /**
   * The second form of the guide: a line said if nothing is touched for a while (16 seconds). The function it gives
   * back stops it (when the thing is touched).
   *
   * @param {Array} pair
   * @param {number} [ms]
   * @return {Function}
   */
  function nudge(pair, ms) {
    var stopped = false;
    var timer = 0;
    var fire = function() {
      // Never over another voice, nor over a place that is open: it waits for the quiet, and is not said if what it
      // asks for was done meanwhile.
      if (stopped || playing) {
        return;
      }
      if (T.fx.speaking()) {
        timer = setTimeout(fire, 1500);
        return;
      }
      say(pair).then(function() {
        subtitle('', '');
      });
    };
    timer = pair ? setTimeout(fire, ms || 16000) : 0;
    return function() {
      stopped = true;
      clearTimeout(timer);
    };
  }

  /**
   * Says several lines, one after another.
   *
   * @param {Array} lines
   * @return {Promise}
   */
  function chain(lines) {
    return (lines || []).reduce(function(p, pair) {
      return p.then(function() {
        return say(pair);
      });
    }, Promise.resolve()).then(function() {
      subtitle('', '');
    });
  }

  /**
   * «Your path: n of 6», up on the left, with six little lanterns.
   *
   * @param {number} n
   */
  function counter(n) {
    var all = ((state.climb.valley || {}).lanterns || []).length || 6;
    var el = document.querySelector('.pl-contador') || document.body.appendChild(document.createElement('div'));
    el.className = 'pl-contador';
    el.setAttribute('role', 'status');
    var pips = '';
    for (var i = 0; i < all; i++) {
      pips += '<i class="' + (i < n ? 'on' : '') + '">' + SVG.little + '</i>';
    }
    el.innerHTML = '<span class="pl-contador-farol">' + SVG.lantern + '</span><span class="pl-contador-texto">' +
      '<span class="pl-contador-linea"><span>' + esc(t('app_climb_way')) + '</span><b>' +
      esc(t('app_climb_count', {n: n, of: all})) + '</b></span><span class="pl-contador-pips" aria-hidden="true">' + pips +
      '</span></span>';
  }

  /**
   * How many lanterns of the path the student has lit: on the path, once its moment came (its gems are given then).
   *
   * @return {number}
   */
  function lit() {
    return Math.max(state.paid ? 1 : 0, (state.lanterns || []).length);
  }

  /**
   * The places that open after the first one, in the order of the path, where the mission has them in its climb and
   * their module is on the page: the Library (`library`, app/library.js), the Bosque (`forest`, app/forest.js) and the
   * Jardín (`garden`, app/garden.js), the Lago (`lake`, app/lake.js) and the Torre (`tower`, app/tower.js), the last. Each
   * with the mark of its first bet (the child has been in), the words of its close, its mark of the next place and
   * where its door is when the place before it is lit.
   *
   * @var {Object[]}
   */
  var PLACES = [
    {key: 'biblioteca', block: 'library', mod: 'library', first: 'bibbetstart', stay: 'app_biblio_stay', next: 'bibnext',
      end: 'bibbetend'},
    {key: 'bosque', block: 'forest', mod: 'forest', first: 'bosbetstart', stay: 'app_bosque_stay', next: 'bosnext',
      end: 'bosbetend'},
    {key: 'jardin', block: 'garden', mod: 'garden', first: 'jarbetstart', stay: 'app_jardin_stay', next: 'jarnext',
      end: 'jarbetend'},
    {key: 'lago', block: 'lake', mod: 'lake', first: 'lagbetstart', stay: 'app_lago_stay', next: 'lagnext',
      end: 'lagbetend'},
    {key: 'torre', block: 'tower', mod: 'tower', first: 'torbetstart', stay: 'app_torre_stay', next: '', end: 'torfinale'}
  ];

  /**
   * The places of the path after the first one that this mission has.
   *
   * @return {Object[]}
   */
  function places() {
    return claro() ? PLACES.filter(function(p) {
      return (state.climb || {})[p.block] && T[p.mod];
    }) : [];
  }

  /**
   * What the climb says of a place (its block).
   *
   * @param {Object|null} p
   * @return {Object}
   */
  function blockOf(p) {
    return p ? state.climb[p.block] || {} : {};
  }

  /**
   * The place of a step (by its chapter), or null for one of the first place.
   *
   * @param {Object} s
   * @return {Object|null}
   */
  function placeOfStep(s) {
    return places().filter(function(p) {
      return blockOf(p).chapter === s.chapter;
    })[0] || null;
  }

  /**
   * Whether a place is open: the flag its block names (the meadow won, for the Library; also that day done), or the
   * lantern of another place lit (`lit:<chapter>`, for the Bosque).
   *
   * @param {Object} p
   * @return {boolean}
   */
  function placeOpen(p) {
    var o = String(blockOf(p).opens || '');
    if (/^lit:/.test(o)) {
      return (state.lanterns || []).indexOf(o.slice(4)) >= 0;
    }
    return (state.flags || []).indexOf(o) >= 0 || (p.key === 'biblioteca' && secondDone());
  }

  /**
   * Whether the child has been into a place: its arrival and first bet, or a step of it done.
   *
   * @param {Object} p
   * @return {boolean}
   */
  function placeIn(p) {
    return (state.marks || []).indexOf(p.first) >= 0 || state.scenes.some(function(x) {
      return placeOfStep(x) === p && x.done;
    });
  }

  /**
   * Whether the lantern of a place is lit.
   *
   * @param {Object} p
   * @return {boolean}
   */
  function placeLit(p) {
    return (state.lanterns || []).indexOf(blockOf(p).chapter) >= 0;
  }

  /**
   * Whether the end of a place was seen: its second bet answered (the Torre, its finale). A lantern lit whose end was
   * cut (the page reloaded, the browser closed) plays its end again on the way back: the blind player of the fourth
   * whole path reloaded at the lantern of the Lago and lost its bet and its postcard.
   *
   * @param {Object} p
   * @return {boolean}
   */
  function placeEnded(p) {
    return !p.end || (state.marks || []).indexOf(p.end) >= 0;
  }

  /**
   * A step of a place by its code.
   *
   * @param {Object} p
   * @param {string} code
   * @return {Object|null}
   */
  function placeStep(p, code) {
    return state.scenes.filter(function(x) {
      return placeOfStep(x) === p && x.code === code;
    })[0] || null;
  }

  /**
   * The place the child is in now: the last one of the path they have been into (null: the first place).
   *
   * @return {Object|null}
   */
  function placeHere() {
    return places().filter(placeIn).pop() || null;
  }

  /**
   * The Library, the second place of the path, where the mission has it (`library` of the climb, with its chapter).
   *
   * @return {Object|null}
   */
  function lib() {
    return claro() && (state.climb || {}).library && T.library ? state.climb.library : null;
  }

  /**
   * The Library as a place of the list.
   *
   * @return {Object|null}
   */
  function libPlace() {
    return places().filter(function(p) {
      return p.key === 'biblioteca';
    })[0] || null;
  }

  /**
   * Whether a step is of the Library (its chapter).
   *
   * @param {Object} s
   * @return {boolean}
   */
  function ofLibrary(s) {
    return !!lib() && s.chapter === lib().chapter;
  }

  /**
   * Whether the Library is open: the meadow of the Claro's second day won (its flag), or that day done.
   *
   * @return {boolean}
   */
  function libraryOpen() {
    return !!libPlace() && placeOpen(libPlace());
  }

  /**
   * Whether the child has been into the Library.
   *
   * @return {boolean}
   */
  function libraryIn() {
    return !!libPlace() && placeIn(libPlace());
  }

  /**
   * Whether the lantern of the Library is lit.
   *
   * @return {boolean}
   */
  function libraryLit() {
    return !!libPlace() && placeLit(libPlace());
  }

  /**
   * A step of the Library by its code.
   *
   * @param {string} code
   * @return {Object|null}
   */
  function libraryStep(code) {
    return libPlace() ? placeStep(libPlace(), code) : null;
  }

  /**
   * Into a place (the Library, biblioteca.md 2.1 to 2.3; the Bosque, bosque-sesion.md 2.1 to 2.3): its arrival, the
   * hook and the first bet, and what happens before its first play; then its first step is played.
   *
   * @param {Object} p
   */
  function enterPlace(p) {
    stopPath();
    clearTimeout(pointing);
    libraryBusy = true;
    unfolded = null;
    T[p.mod].arrive(kit(p)).then(function() {
      return call('get_climb');
    }).then(function() {
      var first = state.scenes.filter(function(x) {
        return placeOfStep(x) === p && !x.done && !x.quest;
      })[0];
      if (first) {
        // The path is drawn under the first step still as a moment of the place: it says nothing over it.
        path();
        libraryBusy = false;
        play(first);
      } else {
        libraryBusy = false;
        path();
      }
    }).catch(failed);
  }

  /**
   * Into the Library.
   */
  function enterLibrary() {
    enterPlace(libPlace());
  }

  /**
   * The lantern of a place (the Library, 2.7 to 2.9; the Bosque, the same), once its steps are done: the light and what
   * the creature learns, the secrets, the second bet, the postcard and the close.
   *
   * @param {Object} p
   */
  function placeLantern(p) {
    var K = kit(p);
    var mod = T[p.mod];
    libraryBusy = true;
    // The last place ends on its stone with the child's name: its second bet comes before (the blind player of the second
    // whole path found the bet, the cards and a line about a cactus after the end, and the end lost its weight).
    var first = mod.betFirst ? mod.betAgain : mod.lantern;
    var then = mod.betFirst ? mod.lantern : mod.betAgain;
    K.call('climb_act', {action: 'light', chapter: blockOf(p).chapter}).then(function() {
      return first(K);
    }).then(function() {
      return then(K);
    }).then(function() {
      mod.postcard(K, function() {
        libraryBusy = false;
        path();
        dayEnds(t(p.stay));
      });
    }).catch(function(e) {
      libraryBusy = false;
      failed(e);
      path();
    });
  }


  /**
   * The valley, at the size of the screen (or sliding sideways on a phone held upright), with its lanterns lit and every
   * lantern a target that trembles before its time.
   *
   * @return {Object} scene and map (the elements).
   */
  function valley() {
    app.innerHTML = '';
    var scene = document.createElement('main');
    scene.className = 'pl-escena pl-desliza';
    var map = document.createElement('div');
    map.className = 'pl-mapa';
    map.innerHTML = '<img class="pl-fondo" src="' + esc(T.artUrl([valleyAwake() ? 'scene.valle.despierto.noche' : 'scene.valle']) ||
      '') + '" alt="' + esc(t('app_climb_valley')) + '" draggable="false">';
    scene.appendChild(map);
    app.appendChild(scene);
    var v = state.climb.valley || {};
    for (var i = 0; i < lit(); i++) {
      layer(map, i, false);
    }
    (v.lanterns || []).forEach(function(xy, i) {
      var b = mark(map, 'pl-farol', xy, t('app_climb_lantern', i + 1) + (i < lit() ? t('app_climb_lit') : t('app_climb_out')));
      b.onclick = function() {
        if (i >= lit()) {
          b.classList.remove('tiembla');
          void b.offsetWidth;
          b.classList.add('tiembla');
        } else if (i === (v.lanterns || []).length - 1 && loose() && !playing) {
          // The lantern of the Torre, while the Embrollo is loose: his basket is empty, and the druid says where he is.
          chain([loose().data.basket]);
        }
      };
    });
    counter(lit());
    return {scene: scene, map: map};
  }

  /**
   * The knots of a lantern lit after a duel lost come undone: a moment after the light, they slip and fall out of the
   * painting, with a sound (they stayed on, as if nothing had been won).
   *
   * @param {HTMLElement} box
   */
  function untie(box) {
    var knots = box.querySelectorAll('.cl-nudo');
    if (!knots.length) {
      return;
    }
    setTimeout(function() {
      Array.prototype.forEach.call(knots, function(k, i) {
        setTimeout(function() {
          k.classList.add('cl-cae');
          T.fx.sound(i ? 'tap' : 'chime');
        }, still ? 0 : i * 350);
      });
    }, still ? 0 : 1400);
  }

  /** @var {boolean} The postcard open now carries the end of the day (its way out and its way on). */
  var dayInPostcard = false;

  /**
   * The end of the day on the postcard itself: next to «Guardar la postal», the way out to the area of the student and
   * the way on, «Seguir en …», instead of «Seguir» and then a card with both (two in a row, counted in the round).
   *
   * @param {HTMLElement} main The postcard.
   * @param {string} [stay] The words of the way on.
   */
  function postcardEnds(main, stay) {
    var close = main.querySelector('.pl-acciones .pl-cerrar');
    if (!close || !((state.climb.next || {}).close || claro())) {
      return;
    }
    var home = /\/my\/?$/.test(cfg.courseurl);
    var exit = document.createElement('a');
    exit.className = 'btn pl-salir-dia';
    exit.href = cfg.courseurl;
    exit.innerHTML = T.icon('exit') + '<span>' + esc(t(home ? 'app_exit_my' : 'app_exit')) + '</span>';
    close.parentNode.insertBefore(exit, close);
    close.textContent = stay || t('app_climb_stay');
    dayInPostcard = true;
  }

  /**
   * The name of a stone of the path: the language strings' own (app_climb_stone_<code>), else the one given.
   *
   * @param {string} code
   * @param {string} name
   * @return {string}
   */
  function stoneName(code, name) {
    var own = t('app_climb_stone_' + String(code).toLowerCase().replace(/-/g, '_'));
    return own.charAt(0) === '[' ? name : own;
  }

  /**
   * After the end, a lantern already lit: it shines, the Embrollo is in his basket up in the tower, and a rematch only
   * if it is wanted, with the Embrollo out of the basket for a moment (the blind player of the third whole path went
   * back to the showcases after the end and had the whole duel again, as if nothing had been won).
   *
   * @param {Object} s The scene of the duel.
   */
  function litAfterEnd(s) {
    var card = document.createElement('div');
    card.className = 'pl-fin-dia pl-ya-alumbra';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', t('app_climb_lit_after_end'));
    var basket = T.artUrl(['thing.torre.cesto']);
    card.innerHTML = (basket ? '<img class="pl-cesto" src="' + esc(basket) + '" alt="">' : '') + '<p>' +
      esc(t('app_climb_lit_after_end')) + '</p><div class="pl-fin-botones"><button type="button" class="btn btn-soft" ' +
      'data-revancha>' + esc(t('app_climb_rematch')) + '</button><button type="button" class="btn btn-main" data-quedar>' +
      esc(t('app_torre_stay')) + '</button></div>';
    document.body.appendChild(card);
    say(['druida-mayor', t('app_climb_lit_after_end')]);
    card.querySelector('[data-quedar]').onclick = function() {
      card.remove();
    };
    card.querySelector('[data-revancha]').onclick = function() {
      card.remove();
      say(['embrollo', t('app_climb_rematch_out')]).then(function() {
        play(s);
      });
    };
    card.querySelector('[data-quedar]').focus();
  }

  /**
   * After a game won in a place, its way on (the gate open, the path, the stairs) goes by itself: no «go on» right after
   * the game's own «Seguir» (the round counted them two in a row). For three seconds a small «Otra» stays, for who wants
   * to play the game again first.
   *
   * @param {HTMLElement} stage
   * @param {string} cls The class of the place's buttons.
   * @param {string} again The words of «Otra».
   * @return {Promise} With true if «Otra» was touched.
   */
  function onward(stage, cls, again) {
    var c = document.createElement('div');
    c.className = 'adventure-choices adventure-seguir cl-seguir cl-sigue-solo ' + cls;
    c.innerHTML = '<button type="button" class="btn pl-otra">' + esc(again) + '</button>';
    stage.appendChild(c);
    return new Promise(function(done) {
      var timer = setTimeout(function() {
        c.remove();
        done(false);
      }, still ? 1500 : 3200);
      c.querySelector('.pl-otra').onclick = function() {
        clearTimeout(timer);
        c.remove();
        done(true);
      };
    });
  }

  /**
   * Whether the valley is awake: the end was seen (the Embrollo in the basket), and the painting of the valley awake at
   * night is there. Then the map is that one, with the tower clean (the blind player of the second whole path came back
   * from the end to a tower still wrapped in wool).
   *
   * @return {boolean}
   */
  function valleyAwake() {
    return (state.marks || []).indexOf('torfinale') >= 0 && !!T.artUrl(['scene.valle.despierto.noche']);
  }

  /**
   * The painted layer of a lantern lit, on its box; it may come in slowly.
   *
   * @param {HTMLElement} map
   * @param {number} i
   * @param {boolean} fade
   * @return {HTMLElement|null}
   */
  function layer(map, i, fade) {
    var box = ((state.climb.valley || {}).lit || [])[i];
    // After the end, the valley awake: its lights are whole paintings over it (the same size), not boxes.
    var whole = valleyAwake() ? T.artUrl(['scene.valle.despierto.luz-' + (i + 1)]) : '';
    var url = whole || T.artUrl(['scene.valle.luz-' + (i + 1)]);
    if (!url || (!box && !whole)) {
      return null;
    }
    var m = master();
    var img = document.createElement('img');
    img.className = 'pl-capa';
    img.alt = '';
    img.src = url;
    img.style.left = whole ? '0' : (box[0] / m[0] * 100) + '%';
    img.style.top = whole ? '0' : (box[1] / m[1] * 100) + '%';
    img.style.width = whole ? '100%' : ((box[2] - box[0]) / m[0] * 100) + '%';
    img.style.height = whole ? '100%' : ((box[3] - box[1]) / m[1] * 100) + '%';
    if (fade && !still) {
      img.style.opacity = '0';
      img.style.transition = 'opacity 2.4s ease';
      setTimeout(function() {
        img.style.opacity = '1';
      }, 60);
    }
    map.insertBefore(img, map.children[1] || null);
    return img;
  }

  /**
   * A button on the valley.
   *
   * @param {HTMLElement} map
   * @param {string} cls
   * @param {number[]} xy
   * @param {string} label
   * @param {string} [html]
   * @return {HTMLElement}
   */
  function mark(map, cls, xy, label, html) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'pl-marca ' + cls;
    b.setAttribute('aria-label', label);
    b.innerHTML = html || '';
    map.appendChild(at(b, xy));
    return b;
  }

  /**
   * On a phone held upright the valley slides: the point of the painting given, in the middle.
   *
   * @param {HTMLElement} scene
   * @param {number} x
   */
  function centre(scene, x) {
    if (window.innerWidth > window.innerHeight) {
      return;
    }
    var map = scene.querySelector('.pl-mapa');
    scene.scrollLeft = Math.max(0, map.offsetWidth * x / master()[0] - window.innerWidth / 2);
  }

  /**
   * The painting of the clearing behind a moment of the first minute: the moment waits for it to come (five seconds at
   * most) instead of showing a black screen.
   *
   * @param {HTMLElement} stage
   */
  function paintClearing(stage) {
    var url = T.artUrl(['scene.claro-abierto']) || '';
    stage.style.backgroundImage = 'url("' + url + '")';
    var pic = new Image();
    pic.src = url;
    if (url && !pic.complete) {
      stage.classList.add('op-espera');
      var ready = function() {
        stage.classList.remove('op-espera');
      };
      pic.onload = ready;
      pic.onerror = ready;
      setTimeout(ready, 5000);
    }
  }

  /**
   * What the first minute needs, asked for while the valley waits for its first touch (the browser keeps it): its
   * voices, the painting of the clearing, the heroes, the engines and the models of the druid and the seed. On a server
   * that sends each file through the platform, they came too late and the minute was black and silent.
   */
  function warm() {
    var urls = [];
    (state.climb.opening || []).forEach(function(b) {
      var lines = Array.isArray(b.say) ? b.say : Object.keys(b.say || {}).map(function(k) {
        return b.say[k];
      });
      lines.forEach(function(pair) {
        var key = pair && pair[1] && pair[0] !== 'heroe' ? voiceOf(pair[0], pair[1]) : null;
        if (key) {
          urls.push(T.artUrl([key]));
        }
      });
    });
    urls.push(T.artUrl(['scene.claro-abierto']));
    ['sage', 'healer', 'scout', 'protector'].forEach(function(role) {
      ['m', 'f'].forEach(function(form) {
        urls.push(T.artUrl(heroKeys(role, form)));
      });
    });
    if (T.model && T.model.find) {
      ['figure.druida-mayor', 'creature.seed'].forEach(function(id) {
        var m = T.model.find(id);
        urls.push(m && m.glb);
      });
    }
    urls.filter(Boolean).forEach(function(u) {
      window.fetch(u, {credentials: 'same-origin'}).catch(function() {
        return null;
      });
    });
    if (T.stage && T.stage.load) {
      T.stage.load().catch(function() {
        return null;
      });
    }
    if (T.model && T.model.wanted && T.model.wanted()) {
      T.model.load().catch(function() {
        return null;
      });
    }
  }

  /**
   * The way in: the valley at dusk, the tower lit up there, and one button. Nothing sounds before it is touched.
   */
  function entrance() {
    warm();
    var v = valley();
    var beacon = document.createElement('i');
    beacon.className = 'pl-marca pl-faro';
    v.map.appendChild(at(beacon, (state.climb.valley || {}).beacon || [1342, 152]));
    var veil = document.createElement('div');
    veil.className = 'pl-velo';
    v.scene.appendChild(veil);
    document.querySelector('.pl-contador').remove();
    var first = (state.climb.opening || [])[0] || {};
    // Back with a place open and not entered yet (the Library, the Bosque): the way in is that place's (2.1).
    var into = places().filter(function(p) {
      return placeOpen(p) && !placeIn(p);
    })[0] || null;
    var library = !!into;
    var place = document.createElement('div');
    place.className = 'pl-entrar-sitio';
    place.innerHTML = '<button type="button" class="btn btn-main pl-entrar">' + esc(library ? blockOf(into).enter ||
      t('app_climb_enter') : first.button || t('app_climb_enter')) + '</button>';
    app.appendChild(place);
    centre(v.scene, 1230);
    place.querySelector('button').onclick = function() {
      this.classList.add('pl-fuera');
      v.scene.classList.add('pl-dentro');
      enteredAt = Date.now();
      T.fx.ambient('night', library ? into.key : 'claro');
      // The voices of the first minute, asked for now, before the short sounds of the page: on the network of a
      // classroom the first ones would come too late and not be said.
      setTimeout(function() {
        var ahead = [];
        (state.climb.opening || []).forEach(function(b) {
          var lines = Array.isArray(b.say) ? b.say : Object.keys(b.say || {}).map(function(k) {
            return b.say[k];
          });
          lines.forEach(function(pair) {
            var key = pair && pair[1] && pair[0] !== 'heroe' ? voiceOf(pair[0], pair[1]) : null;
            if (key) {
              ahead.push(key);
            }
          });
        });
        if (T.fx.preload) {
          T.fx.preload(ahead);
        }
      }, 50);
      setTimeout(function() {
        place.remove();
        if (library && state.hero) {
          path();
          enterPlace(into);
        } else if (state.hero) {
          path();
        } else if (claro()) {
          openingClaro(v);
        } else {
          opening(v);
        }
      }, still ? 0 : 900);
    };
  }

  /**
   * Waits a while (none without movement).
   *
   * @param {number} ms
   * @return {Promise}
   */
  function wait(ms) {
    return new Promise(function(done) {
      setTimeout(done, still ? 0 : ms);
    });
  }

  /**
   * Waits for a touch on an element.
   *
   * @param {HTMLElement} el
   * @return {Promise}
   */
  function touched(el) {
    return new Promise(function(done) {
      el.onclick = function() {
        el.onclick = null;
        done();
      };
    });
  }

  /**
   * A picture of the pack on the screen, where the class says.
   *
   * @param {HTMLElement} host
   * @param {string} cls
   * @param {string|string[]} key The key of its picture, or several, best first.
   * @param {string} [tag] img (default) or button.
   * @param {string} [label]
   * @return {HTMLElement}
   */
  function figure(host, cls, key, tag, label) {
    var el = document.createElement(tag || 'img');
    el.className = cls;
    var url = T.artUrl([].concat(key)) || '';
    if (tag === 'button') {
      el.type = 'button';
      el.setAttribute('aria-label', label || '');
      el.innerHTML = '<img src="' + esc(url) + '" alt="">';
    } else {
      el.src = url;
      el.alt = '';
    }
    // A picture that does not come (a busy server, a cut network) is asked for once more; if it still does not, it is
    // not shown as a broken box: what it was for stays touchable, with its words for who listens.
    var img = tag === 'button' ? el.querySelector('img') : el;
    img.onerror = function() {
      if (!img.dataset.again && url) {
        img.dataset.again = '1';
        setTimeout(function() {
          img.src = url + (url.indexOf('?') < 0 ? '?' : '&') + 'again=1';
        }, 1500);
      } else {
        img.style.visibility = 'hidden';
      }
    };
    host.appendChild(el);
    return el;
  }

  /**
   * The druid of the first minute in live 3D, where the packs bring her model and the seed's and the device can move
   * them: she comes in with the seed on her arm (`walk.seed`) and holds it out (`offer`); at its `release` the seed
   * leaves her hands, and the page takes it over from that point of the screen. Null where she cannot (no model, less
   * movement, a device without WebGL, a model that does not come in eight seconds): then her drawing, as before.
   *
   * @param {HTMLElement} stage The clearing of the first minute.
   * @param {Object} cl Its painting: size, druid (where she stands, at her feet) and druidTall.
   * @return {Promise} enter() and offer() (each a promise; offer gives the point of the screen where the seed leaves
   *   her hands, in pixels of the page), state() and close(); or null.
   */
  function liveDruid(stage, cl) {
    var rig = cl.druid && !still && T.stage && T.cast && T.stage.available() && T.puppet ?
      T.puppet.find('figure.druida-mayor', 'speaker') : null;
    var seedRig = rig && rig.model ? T.puppet.find('creature.seed', 'creature') : null;
    if (!rig || !rig.model || !seedRig || !seedRig.model) {
      return Promise.resolve(null);
    }
    var holder = document.createElement('div');
    holder.className = 'op-vivo';
    holder.setAttribute('aria-hidden', 'true');
    stage.appendChild(holder);
    // The scene counts in pixels of the device, as the stage draws it.
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var S = null;
    var handle = null;
    var who = null;
    var seed = null;
    var phase = 'loading';
    var closed = false;
    var spot = function() {
      var size = cl.size || [1440, 810];
      var k = Math.max(window.innerWidth / size[0], window.innerHeight / size[1]);
      return {x: ((window.innerWidth - size[0] * k) / 2 + cl.druid[0] * k) * dpr,
        y: ((window.innerHeight - size[1] * k) / 2 + cl.druid[1] * k) * dpr, tall: (cl.druidTall || 170) * k * dpr,
        px: k * dpr, bottom: window.innerHeight * dpr};
    };
    var close = function() {
      closed = true;
      if (handle) {
        handle.close();
      }
      holder.remove();
    };
    var clip = function(name, key, fallback) {
      var v = ((who.puppet.info || {})[name] || {})[key];
      return typeof v === 'number' ? v : fallback;
    };
    var api = {
      // From the bottom edge, where who plays is, up to her place, with the seed on her arm: on the way nothing of the
      // painting is in front of her (she comes up between the stone and the nest), and she grows smaller as she goes.
      enter: function() {
        var at = spot();
        who.x = at.x + 70 * at.px;
        who.y = at.bottom + 90 * at.px;
        who.facing = -1;
        who.sprite.setVisible(true);
        who.walkClip = 'walk.seed';
        who.moving = true;
        phase = 'walking';
        // At her pace: the metres per second of her steps, in units of the scene.
        var speed = (clip('walk.seed', 'speed', 0) || clip('walk', 'speed', 0) || 1) * who.puppet.perMetre();
        // Her own pace: a ceiling below it made her go faster than her steps (feet sliding).
        var ms = Math.max(1200, Math.min(8000, Math.hypot(at.x - who.x, at.y - who.y) / Math.max(speed, 1) * 1000));
        return new Promise(function(done) {
          S.tweens.add({targets: who, x: at.x, y: at.y, duration: ms, ease: 'Linear', onComplete: function() {
            who.moving = false;
            who.walkClip = null;
            // Turned to the middle, where the seed goes.
            who.facing = 1;
            phase = 'here';
            done();
          }});
        });
      },
      // She plants her staff, takes the seed in both hands, bends and holds it out; at its release it leaves her.
      offer: function() {
        phase = 'offering';
        who.puppet.play('offer', true);
        return new Promise(function(done) {
          setTimeout(function() {
            if (closed) {
              done(null);
              return;
            }
            var p = who.puppet.letGo(seed);
            seed.container.setVisible(false);
            phase = 'given';
            done(p ? {x: p.x / dpr, y: p.y / dpr} : null);
          }, clip('offer', 'release', 2.9) * 1000);
        });
      },
      // For the tests of the browser.
      state: function() {
        return {phase: phase, clip: who && who.puppet ? who.puppet.clipName : '', holding: !!(seed && seed.heldBy)};
      },
      close: close
    };
    return new Promise(function(resolve) {
      var give = function(v) {
        if (resolve) {
          var r = resolve;
          resolve = null;
          if (!v) {
            close();
          }
          r(v);
        }
      };
      // A model that does not come in eight seconds: her drawing.
      setTimeout(function() {
        give(null);
      }, 8000);
      T.stage.backdrop(holder, {
        preload: function() {
          T.puppet.load(this, 'puppet.druid', rig);
          T.puppet.load(this, 'puppet.seed', seedRig);
        },
        create: function() {
          S = this;
          var puppet = T.puppet.make(S, 'puppet.druid', false);
          seed = T.puppet.make(S, 'puppet.seed', false);
          if (!puppet || !seed || !T.model.is(puppet) || !T.model.is(seed)) {
            give(null);
            return;
          }
          var at = spot();
          puppet.container.setVisible(false);
          who = {x: at.x, y: at.y, sprite: puppet.container, puppet: puppet, shadow: S.add.ellipse(0, 0, 10, 10, 0x0b1a10,
            0.32), base: at.tall / (puppet.container.height || 896), walk: 0, moving: false, facing: 1, lift: 0, tilt: 0,
            pose: null};
          // Both models, with her two gestures and her bone to hold: then the seed on her arm.
          var tries = 0;
          var ready = function() {
            if (!resolve || closed) {
              return;
            }
            if (puppet.root && seed.root) {
              if (!puppet.clips['walk.seed'] || !puppet.clips.offer || !puppet.hold(seed)) {
                give(null);
                return;
              }
              seed.play('idle', true);
              phase = 'ready';
              give(api);
              return;
            }
            if (++tries < 40) {
              setTimeout(ready, 200);
            }
          };
          ready();
        },
        update: function(time, delta) {
          if (!who || closed) {
            return;
          }
          var dt = Math.min(delta, 50) / 1000;
          // Nearer the bottom edge, nearer who plays: a little bigger.
          var at = spot();
          T.cast.move(S, who, 1 + Math.max(0, who.y - at.y) / (7 * at.tall), time, dt, 8, false);
          seed.draw(dt);
        }
      }, {fit: true, clear: true}).then(function(made) {
        handle = made;
        if (closed) {
          made.close();
        }
      }, function() {
        give(null);
      });
    });
  }

  /**
   * Puts an element over a box of the painting of the clearing, as it covers the screen.
   *
   * @param {HTMLElement} el
   * @param {number[]} box x0, y0, x1, y1 in pixels of the painting (or a point: x, y).
   * @param {number} [tall] For a point: the height there, in pixels of the painting; the point is at its feet.
   */
  function onClearing(el, box, tall) {
    var size = (state.climb.clearing || {}).size || [1440, 810];
    var k = Math.max(window.innerWidth / size[0], window.innerHeight / size[1]);
    var dx = (window.innerWidth - size[0] * k) / 2;
    var dy = (window.innerHeight - size[1] * k) / 2;
    el.style.position = 'absolute';
    if (box.length === 4) {
      el.style.left = (dx + box[0] * k) + 'px';
      el.style.top = (dy + box[1] * k) + 'px';
      el.style.width = ((box[2] - box[0]) * k) + 'px';
      el.style.height = ((box[3] - box[1]) * k) + 'px';
    } else {
      el.style.left = (dx + box[0] * k) + 'px';
      el.style.top = (dy + (box[1] - tall) * k) + 'px';
      el.style.height = (tall * k) + 'px';
      el.style.transform = 'translateX(-50%)';
    }
  }

  /**
   * The point of the path of the valley nearest to a point.
   *
   * @param {number[]} xy
   * @return {number} Its index.
   */
  function nearest(xy) {
    var pts = (state.climb.valley || {}).path || [];
    var best = 0;
    pts.forEach(function(p, i) {
      if (Math.hypot(p[0] - xy[0], p[1] - xy[1]) < Math.hypot(pts[best][0] - xy[0], pts[best][1] - xy[1])) {
        best = i;
      }
    });
    return best;
  }

  /**
   * The first minute: the Embrollo puts the six lanterns out on its way up to the tower; the druid gives the seed; the
   * line of light draws the path; the student chooses who they are (a hero, then its figure) and leaves the seed in the
   * nest, where the Nest begins. What is said comes from the package (climb.opening), in its order.
   *
   * @param {Object} v The valley of the way in.
   */
  function opening(v) {
    var beats = state.climb.opening || [];
    var beat = function(n) {
      return beats[n] || {};
    };
    var c = state.climb.valley || {};
    var pts = c.path || [];
    // Lit at first, all six; each goes out as the Embrollo passes it.
    var layers = (c.lanterns || []).map(function(xy, i) {
      return layer(v.map, i, false);
    });
    var veil = v.scene.querySelector('.pl-velo');
    var ball = figure(v.map, 'pl-marca op-embrollo', 'figure.embrollo');
    at(ball, pts[0] || [445, 905]);
    var climbUp = function(ms) {
      return new Promise(function(done) {
        if (still || !pts.length) {
          layers.forEach(function(l) {
            if (l) {
              l.style.opacity = '0';
            }
          });
          at(ball, c.beacon || [1342, 152]);
          done();
          return;
        }
        var outAt = (c.lanterns || []).map(nearest);
        var t0 = 0;
        requestAnimationFrame(function step(now) {
          t0 = t0 || now;
          var k = Math.min(1, (now - t0) / ms);
          var i = Math.min(pts.length - 1, Math.floor(k * (pts.length - 1)));
          at(ball, pts[i]);
          ball.style.transform = 'translate(-50%, -80%) rotate(' + (k * 1440) + 'deg)';
          outAt.forEach(function(j, n) {
            var l = layers[n];
            if (l && i >= j && l.style.opacity !== '0') {
              l.style.transition = 'opacity .5s ease';
              l.style.opacity = '0';
              T.fx.sound('tap');
            }
          });
          if (k < 1) {
            requestAnimationFrame(step);
          } else {
            done();
          }
        });
      });
    };
    if (veil) {
      veil.remove();
    }
    wait(600).then(function() {
      // Second 5: it rolls across the clearing and up the path, putting the lanterns out.
      T.fx.sound('giggle');
      return Promise.all([climbUp(7000), chain(beat(1).say)]);
    }).then(function() {
      ball.remove();
      return clearing();
    });

    // Seconds 12 to 30: the druid, the seed that beats, in the hands of who plays.
    var clearing = function() {
      var stage = document.createElement('div');
      stage.className = 'op-claro';
      paintClearing(stage);
      app.appendChild(stage);
      var cl = state.climb.clearing || {};
      var druid = null;
      var live = null;
      return liveDruid(stage, cl).then(function(made) {
        live = made;
        state.liveDruid = made;
        if (!live) {
          druid = figure(stage, 'op-druida', 'figure.druida-mayor');
          if (cl.druid) {
            // Where she stands in the Nest, as tall.
            onClearing(druid, cl.druid, cl.druidTall || 170);
          }
        }
        return wait(400);
      }).then(function() {
        T.fx.sound('near');
        if (live) {
          // She walks in with the seed and holds it out: the seed leaves her hands for the middle of the screen.
          return live.enter().then(function() {
            return live.offer();
          });
        }
        druid.classList.add('op-dentro');
        return wait(1600);
      }).then(function(from) {
        var seed = figure(stage, 'op-semilla', 'creature.seed', 'button', t('app_climb_seed'));
        if (from) {
          // From her hands to where it is touched, growing on the way.
          seed.style.transition = 'none';
          seed.style.left = from.x + 'px';
          seed.style.top = from.y + 'px';
          seed.style.width = 'max(40px, 5vh)';
          void seed.offsetWidth;
          seed.style.transition = '';
          seed.style.left = '';
          seed.style.top = '';
          seed.style.width = '';
        }
        var hand = document.createElement('i');
        hand.className = 'op-mano';
        hand.innerHTML = HAND;
        stage.appendChild(hand);
        var stopSeed = function() {
          return null;
        };
        // The seed listens from the moment it is there, with the hand on it: a touch while the druid still speaks is
        // kept, and taken when she ends.
        var early = false;
        var touch = touched(seed).then(function() {
          early = true;
        });
        return chain(beat(3).say).then(function() {
          if (!early) {
            stopSeed = nudge(beat(3).again);
          }
          return touch;
        }).then(function() {
          stopSeed();
          // The first touch with an effect: its second, from the way in.
          note('first', Math.round((Date.now() - enteredAt) / 1000));
          hand.remove();
          seed.classList.add('op-late');
          T.fx.sound('chime');
          return wait(900);
        }).then(function() {
          seed.classList.add('op-abajo');
          if (druid) {
            druid.classList.add('op-fuera');
          }
          return chain(beat(4).say);
        }).then(function() {
          if (live) {
            live.close();
            state.liveDruid = null;
          }
          stage.remove();
          return way(seed);
        });
      });
    };

    // Seconds 30 to 40: the line of light of the path, the counter, the Embrollo up in the tower.
    var way = function(seed) {
      app.appendChild(seed);
      var line = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      var m = master();
      line.setAttribute('class', still ? 'pl-sendero quieto' : 'pl-sendero');
      line.setAttribute('viewBox', '0 0 ' + m[0] + ' ' + m[1]);
      line.setAttribute('preserveAspectRatio', 'none');
      line.innerHTML = '<path d="M' + pts.map(function(xy) {
        return xy[0] + ' ' + xy[1];
      }).join(' L') + '"/>';
      v.map.appendChild(line);
      line.style.setProperty('--largo', Math.ceil(line.querySelector('path').getTotalLength()));
      counter(0);
      T.fx.sound('path');
      return chain(beat(5).say).then(function() {
        var top = figure(v.map, 'pl-marca op-embrollo op-arriba', 'figure.embrollo');
        at(top, c.beacon || [1342, 152]);
        return chain(beat(6).say).then(function() {
          top.remove();
          return heroes(seed);
        });
      });
    };

    // Seconds 40 to 62: who are you? Four heroes; the one chosen steps forward; its two figures; one takes the seed.
    var heroes = function(seed) {
      return chooseHero({who: beat(7), said: beat(8), which: beat(9)}, seed).then(function(stage) {
        stage.remove();
        seed.remove();
        return nest();
      }).catch(failed);
    };

    // Second 62: the Nest, in its place: the seed comes to the hands of the hero, who leaves it in the nest when the
    // nest is touched; then the Nest begins.
    var nest = function() {
      var first = state.scenes.filter(function(s) {
        return s.code === (beat(beats.length - 1).scene || '');
      })[0] || state.scenes[0];
      path();
      if (first) {
        play(first);
      }
      return Promise.resolve();
    };
  }

  /* ---------- The Claro with the energy (climb.style claro): its first minute, its lantern and its close ---------- */

  /**
   * Whether the mission is the Claro of the energy.
   *
   * @return {boolean}
   */
  function claro() {
    return !!state && (state.climb || {}).style === 'claro';
  }

  /**
   * A beat of the first minute, by its name (the Claro names them).
   *
   * @param {string} id
   * @return {Object}
   */
  function beatOf(id) {
    return (state.climb.opening || []).filter(function(b) {
      return b.id === id;
    })[0] || {};
  }

  /**
   * Where a drawing of the pencil pieces of the Claro is (the notebook, the bubbles and the postcard): ui.claro.<name>.
   *
   * @param {string} name
   * @return {string}
   */
  function pencil(name) {
    return T.artUrl(['ui.claro.' + name]) || '';
  }

  /**
   * A box of the size of a painting (1440 × 810, or taller), laid over the screen as the painting covers it: what goes
   * in it is placed in pixels of the painting. On a squarer screen in landscape (a tablet of 4:3), no more of the sides
   * is cut than the band where the places put what is touched (x 100 to 1340): a strip shows above and below instead,
   * with the same painting, blurred.
   *
   * @param {HTMLElement} host
   * @param {number} [tall] Its height in pixels of the painting (810; taller for the crown of the oak over the clearing).
   * @return {Object} box, k (pixels of the screen per pixel of the painting), dy (where the bottom 810 start).
   */
  function paintingBox(host, tall) {
    tall = tall || 810;
    var w = window.innerWidth;
    var h = window.innerHeight;
    var cover = Math.max(w / 1440, h / 810);
    var k = w / h >= 1.25 ? Math.min(cover, w / 1240) : cover;
    if (k < cover) {
      host.classList.add('cl-bandas');
      window.requestAnimationFrame(function() {
        var first = box.querySelector('img');
        if (first && first.src) {
          host.style.setProperty('--cl-fondo', 'url("' + first.src + '")');
        }
      });
    }
    var box = document.createElement('div');
    box.className = 'cl-lienzo';
    box.style.width = '1440px';
    box.style.height = tall + 'px';
    box.style.transform = 'translate(' + ((window.innerWidth - 1440 * k) / 2) + 'px,' +
      ((window.innerHeight - 810 * k) / 2 - (tall - 810) * k) + 'px) scale(' + k + ')';
    host.appendChild(box);
    return {box: box, k: k};
  }

  /**
   * A picture of the packs in a painting box, at (x, y) in its pixels, w × h.
   *
   * @param {HTMLElement} box
   * @param {string|string[]} key
   * @param {number[]} r x, y, w, h.
   * @param {string} [cls]
   * @return {HTMLImageElement}
   */
  function inBox(box, key, r, cls) {
    var img = document.createElement('img');
    img.className = 'cl-pieza ' + (cls || '');
    img.alt = '';
    img.src = T.artUrl([].concat(key)) || '';
    img.style.left = r[0] + 'px';
    img.style.top = r[1] + 'px';
    img.style.width = r[2] + 'px';
    if (r[3]) {
      img.style.height = r[3] + 'px';
    }
    box.appendChild(img);
    return img;
  }

  /**
   * The first minute of the Claro: the Embrollo rolls across the clearing and trips over its own
   * thread when it is touched (or over a root at second 5), puts the six lanterns out, and the path is drawn; the druid
   * comes in with her notebook; who are you; at the foot of the big oak the camera climbs to its crown and the druid asks
   * where it gets all it weighs; the child bets in her notebook; an acorn falls from the crown, bounces and rolls, and
   * the child catches it: into the Nest.
   *
   * @param {Object} v The valley of the way in.
   */
  function openingClaro(v) {
    var c = state.climb.valley || {};
    var pts = c.path || [];
    var layers = (c.lanterns || []).map(function(xy, i) {
      return layer(v.map, i, false);
    });
    var veil = v.scene.querySelector('.pl-velo');
    if (veil) {
      veil.remove();
    }
    // Second 1: it rolls in across the clearing; the hand points at it.
    var ball = figure(v.map, 'pl-marca op-embrollo cl-rueda', 'figure.embrollo', 'button', t('app_climb_embrollo'));
    var from = pts[0] || [445, 905];
    at(ball, [from[0] - 260, from[1] + 40]);
    T.fx.sound('giggle');
    void ball.offsetWidth;
    ball.classList.add('cl-cruza');
    at(ball, from);
    var hand = document.createElement('span');
    hand.className = 'pl-marca op-mano';
    hand.innerHTML = HAND;
    v.map.appendChild(at(hand, [from[0] + 40, from[1] + 30]));
    var tripped = null;
    var trip = new Promise(function(done) {
      tripped = function(byTouch) {
        if (!tripped) {
          return;
        }
        tripped = null;
        hand.remove();
        if (byTouch) {
          note('first', Math.round((Date.now() - enteredAt) / 1000));
        }
        ball.classList.remove('cl-rueda');
        ball.classList.add('cl-tropieza');
        T.fx.sound('tap');
        done();
      };
    });
    ball.onclick = function() {
      if (tripped) {
        tripped(true);
      }
    };
    setTimeout(function() {
      if (tripped) {
        tripped(false);
      }
    }, still ? 0 : Math.max(0, 5000 - (Date.now() - enteredAt)));
    var climbUp = function(ms) {
      return new Promise(function(done) {
        var outAt = (c.lanterns || []).map(nearest);
        if (still || !pts.length) {
          layers.forEach(function(l) {
            if (l) {
              l.style.opacity = '0';
            }
          });
          at(ball, c.beacon || [1342, 152]);
          done();
          return;
        }
        ball.classList.remove('cl-tropieza');
        ball.classList.add('cl-rueda');
        var t0 = 0;
        requestAnimationFrame(function step(now) {
          t0 = t0 || now;
          var k = Math.min(1, (now - t0) / ms);
          var i = Math.min(pts.length - 1, Math.floor(k * (pts.length - 1)));
          at(ball, pts[i]);
          outAt.forEach(function(j, n) {
            var l = layers[n];
            if (l && i >= j && l.style.opacity !== '0') {
              l.style.transition = 'opacity .5s ease';
              l.style.opacity = '0';
              T.fx.sound('tap');
            }
          });
          if (k < 1) {
            requestAnimationFrame(step);
          } else {
            done();
          }
        });
      });
    };
    trip.then(function() {
      return wait(700);
    }).then(function() {
      return chain(beatOf('embrollo').say);
    }).then(function() {
      // Second 7: up the path, putting the six lanterns out; the path is drawn, with its counter.
      return Promise.all([climbUp(5500), chain(beatOf('challenge').say)]);
    }).then(function() {
      ball.remove();
      var line = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      var m = master();
      line.setAttribute('class', still ? 'pl-sendero quieto' : 'pl-sendero');
      line.setAttribute('viewBox', '0 0 ' + m[0] + ' ' + m[1]);
      line.setAttribute('preserveAspectRatio', 'none');
      line.innerHTML = '<path d="M' + pts.map(function(xy) {
        return xy[0] + ' ' + xy[1];
      }).join(' L') + '"/>';
      v.map.appendChild(line);
      line.style.setProperty('--largo', Math.ceil(line.querySelector('path').getTotalLength()));
      counter(0);
      T.fx.sound('path');
      var top = figure(v.map, 'pl-marca op-embrollo op-arriba', 'figure.embrollo');
      at(top, c.beacon || [1342, 152]);
      return chain(beatOf('top').say).then(function() {
        top.remove();
      });
    }).then(function() {
      // Seconds 12 to 40: the druid comes in at a quick pace, with her notebook; who are you.
      return chooseHero({who: beatOf('who'), said: beatOf('said'), which: beatOf('which')}, null);
    }).then(function(stage) {
      stage.remove();
      return hook();
    }).catch(failed);
  }

  /** @var {string[]} The first bet of the child, kept on the page for the second one. */
  var firstBet = [];

  /**
   * The hook and the first bet, and the acorn: at the foot of the big oak the camera climbs the trunk to its
   * crown and comes down; the druid asks; her notebook opens to the child; then an acorn falls from the crown, bounces
   * and rolls, and is caught.
   *
   * @return {Promise}
   */
  function hook() {
    var stage = document.createElement('div');
    stage.className = 'op-claro cl-gancho';
    app.appendChild(stage);
    var cl = state.climb.clearing || {};
    var made = paintingBox(stage, 1620);
    var box = made.box;
    // The crown over the clearing: its layer (1440 × 930 at y -810 of the clearing).
    inBox(box, 'scene.claro-abierto', [0, 810, 1440, 810]);
    inBox(box, 'layer.claro-abierto.alto', [0, 0, 1440, 930]);
    var druid = figure(box, 'cl-pieza cl-druida', 'figure.druida-mayor');
    var dxy = cl.druid || [360, 528];
    druid.style.left = (dxy[0] - 60) + 'px';
    druid.style.top = (810 + dxy[1] - (cl.druidTall || 170)) + 'px';
    druid.style.height = (cl.druidTall || 170) + 'px';
    var lift = function(up, ms) {
      box.style.transition = still ? 'none' : 'transform ' + ms + 'ms ease-in-out';
      var base = box.style.transform.replace(/translate\([^)]*\)/, '');
      var tx = (window.innerWidth - 1440 * made.k) / 2;
      var ty = (window.innerHeight - 810 * made.k) / 2 - (up ? 0 : 810 * made.k);
      box.style.transform = 'translate(' + tx + 'px,' + ty + 'px)' + base;
      return wait(ms);
    };
    return wait(500).then(function() {
      // Up the trunk to the crown, and down again, while she asks.
      return Promise.all([lift(true, 2600).then(function() {
        return wait(900);
      }).then(function() {
        return lift(false, 2200);
      }), wait(1200).then(function() {
        return chain(beatOf('hook').say);
      })]);
    }).then(function() {
      // Her notebook, open to the child: the oak and four drawings.
      var marco = document.createElement('div');
      marco.className = 'cl-marco';
      stage.appendChild(marco);
      // Once a drawing is touched, if «Apostado» waits a while, she says how the bet is made (nobody said it).
      var press = 0;
      var pressed = false;
      var book = window.CL && window.CL.cuaderno ? window.CL.cuaderno(marco, {tipo: 'roble', dibujos: pencil, elegidos: [],
        textos: claroWords().book, alCambiar: function(list) {
          firstBet = list.slice();
          stop();
          clearTimeout(press);
          if (!pressed && firstBet.length) {
            press = setTimeout(function() {
              pressed = true;
              if (!T.fx.speaking()) {
                say(['druida-mayor', t('app_climb_bet_press')]).then(function() {
                  subtitle('', '');
                });
              }
            }, 6000);
          }
        }}) : null;
      if (!book) {
        marco.remove();
        return null;
      }
      var stop = function() {
        return null;
      };
      chain(beatOf('bet').say).then(function() {
        if (!firstBet.length) {
          stop = nudge(beatOf('bet').again, 7000);
        }
      });
      return book.abre().then(function(list) {
        stop();
        clearTimeout(press);
        pressed = true;
        firstBet = (list || firstBet).slice();
        note('betstart', firstBet.map(function(k) {
          return {sol: 's', gota: 'a', aire: 'i', terron: 't'}[k] || '';
        }).join('') || 'none');
        book.cierra();
        marco.remove();
      });
    }).then(function() {
      return acorn(stage, box);
    }).then(function() {
      stage.remove();
      var first = state.scenes.filter(function(s) {
        return s.code === (beatOf('nest').scene || '');
      })[0] || state.scenes[0];
      path();
      if (first) {
        play(first);
      }
    });
  }

  /**
   * The acorn falls from the crown, bounces on a root, rolls towards the nest and lies there; «¡Atrápala!»: touched, it
   * jumps to the bottom of the screen, to the hands of who plays (the place takes it from there to the hero's).
   *
   * @param {HTMLElement} stage
   * @param {HTMLElement} box
   * @return {Promise}
   */
  function acorn(stage, box) {
    var nut = document.createElement('button');
    nut.type = 'button';
    nut.className = 'cl-pieza cl-bellota';
    nut.setAttribute('aria-label', t('app_climb_acorn'));
    // Its sheets (fall, bounce, roll, settle, lie), at 90 px of the clearing; its drawing where they do not come.
    var sheet = document.createElement('span');
    sheet.className = 'cl-bellota-hoja';
    var k = 0.75;
    sheet.style.left = (32 - 128 * k) + 'px';
    sheet.style.top = (96 - 202 * k) + 'px';
    nut.appendChild(sheet);
    var drawn = T.artUrl(['spr.creature.acorn.fall.f']);
    if (!drawn) {
      nut.innerHTML = '<img src="' + esc(T.artUrl(['creature.acorn', 'being.bellota']) || '') + '" alt="">';
    }
    var play = function(gesture, loop) {
      return drawn ? domSheet(sheet, 'spr.creature.acorn.' + gesture + '.f', {loop: loop, scale: k}) : Promise.resolve();
    };
    // From the end of its stalk in the crown (721, -193 of the clearing), out of sight above, down to the grass.
    nut.style.left = '700px';
    nut.style.top = (810 + 540 - 96) + 'px';
    nut.classList.add('cl-arriba');
    box.appendChild(nut);
    // It can be caught from the moment it falls: a touch while it falls or rolls is the catch.
    var early = false;
    var touch = new Promise(function(done) {
      nut.onclick = function() {
        nut.onclick = null;
        early = true;
        done();
      };
    });
    void nut.offsetWidth;
    play('fall', true);
    nut.classList.add('cl-suelo');
    T.fx.sound('drop');
    var fell = wait(1250).then(function() {
      // «Toc» on a root, a hop, and it rolls a little towards the nest; then it lies there.
      T.fx.sound('tap');
      return play('bounce', false);
    }).then(function() {
      nut.classList.add('cl-rodando');
      play('roll', true);
      return wait(800);
    }).then(function() {
      return play('settle', false);
    }).then(function() {
      play('lie', true);
    });
    return Promise.race([fell, touch]).then(function() {
      var hand = document.createElement('span');
      hand.className = 'op-mano cl-mano-bellota';
      hand.innerHTML = HAND;
      if (!early) {
        nut.appendChild(hand);
      }
      var stop = function() {
        return null;
      };
      if (!early) {
        chain(beatOf('acorn').say).then(function() {
          if (!early) {
            stop = nudge(beatOf('acorn').again, 8000);
          }
        });
      }
      return touch.then(function() {
        stop();
        hand.remove();
        T.fx.sound('chime');
        nut.classList.add('cl-atrapada');
        return wait(900);
      });
    });
  }

  /**
   * The lantern of the Claro, on the other bank: the light climbs the post and the lantern lights, with its knots
   * if the duel was lost; the creature learns to smell what each one lives on, and smells three beings, a bubble over
   * each. Then, with the lantern lit, the bank is the child's for a while (the hummingbird and the oak have their
   * secrets), and «Seguir» goes to the second bet.
   *
   * @param {Object} v The valley.
   */
  function lanternClaro(v) {
    var says = state.climb.lantern || {};
    call('climb_act', {action: 'light'}).then(function() {
      layer(v.map, 0, true);
      var stage = document.createElement('div');
      stage.className = 'op-claro cl-orilla';
      app.appendChild(stage);
      var box = paintingBox(stage).box;
      inBox(box, 'scene.claro-orilla', [0, 0, 1440, 810]);
      var flags = state.flags || [];
      var level = flags.indexOf('cumbre.mirador') >= 0 ? 3 : flags.indexOf('ladera.escalones') >= 0 ? 2 : 1;
      var oak = inBox(box, 'layer.claro-orilla.roble.' + level, [0, 0, 1440, 810], 'cl-roble');
      inBox(box, 'layer.claro-orilla.estaca', [0, 0, 1440, 810]);
      // The flat stone, the little log and the mushroom of the escapes, always there so as not to give one away.
      if (T.artUrl(['layer.escapa.claro.piedra-seta'])) {
        inBox(box, 'layer.escapa.claro.piedra-seta', [0, 0, 1440, 810]);
      }
      var light = inBox(box, 'layer.claro-orilla.luz', [0, 0, 1440, 810], 'cl-luz');
      if (flags.indexOf('duelo.nudos') >= 0) {
        inBox(box, 'layer.claro-orilla.nudo.1', [0, 0, 1440, 810], 'cl-nudo');
        inBox(box, 'layer.claro-orilla.nudo.2', [0, 0, 1440, 810], 'cl-nudo');
      }
      var beings = (says.sniff || []).map(function(s) {
        return s.art ? inBox(box, s.art, [s.place[0] - 60, s.place[1] - 120, 120, 120], 'cl-ser') : null;
      });
      void light.offsetWidth;
      light.classList.add('cl-encendida');
      untie(box);
      T.fx.sound('lantern');
      T.fx.sound('fanfare.lantern');
      T.fx.confetti();
      counter(lit());
      return wait(1400).then(function() {
        return chain(says.say);
      }).then(function() {
        // It smells the three, one after the other: a bubble over each, with what feeds it, said as it comes out (the
        // blind player of the whole path saw three drawings with no words, and touching them did nothing). Touched
        // later, a bubble says its line again.
        return (says.sniff || []).reduce(function(p, s) {
          return p.then(function() {
            var b = window.CL && window.CL.olfato ? window.CL.olfato(box, {x: s.top[0], y: s.top[1], dibujos: s.drawings,
              ruta: pencil, texto: s.text}) : null;
            var line = s.text ? ['druida-mayor', /[.!?]$/.test(s.text) ? s.text : s.text + '.'] : null;
            if (b) {
              b.sale();
              if (line && b.elemento) {
                b.elemento.classList.add('cl-olfato-toca');
                b.elemento.onclick = function() {
                  T.fx.sound('sniff');
                  say(line).then(function() {
                    subtitle('', '');
                  });
                };
              }
            }
            T.fx.sound('sniff');
            return line ? say(line).then(function() {
              return wait(400);
            }) : wait(1600);
          });
        }, Promise.resolve()).then(function() {
          subtitle('', '');
        });
      }).then(function() {
        secrets(box, oak);
        var go = document.createElement('div');
        go.className = 'adventure-choices adventure-seguir cl-seguir';
        go.innerHTML = '<button type="button" class="btn btn-main">' + esc(t('app_adventure_go_on')) + '</button>';
        stage.appendChild(go);
        return new Promise(function(done) {
          go.querySelector('button').onclick = function() {
            done();
          };
        }).then(function() {
          beings.length = 0;
          stage.remove();
          return betAgain();
        }).then(function() {
          return willow();
        });
      });
    }).then(function() {
      path();
      postcardClaro();
    }, function(e) {
      failed(e);
      path();
    });
  }

  /**
   * The secrets of the other bank, with the lantern lit: the hummingbird at the flowers of the post (touched, it
   * stops in the air, drinks, its chest glows amber and it darts off) and the oak of the child (three touches in a row,
   * with 3 s at most between them: a mist rises from its crown and gathers in a little white cloud). Each one once, with
   * the druid's line; no gems, no counter.
   *
   * @param {HTMLElement} box
   * @param {HTMLElement} oak
   */
  function secrets(box, oak) {
    var said = state.climb.secrets || {};
    var bird = document.createElement('button');
    bird.type = 'button';
    bird.className = 'cl-pieza cl-colibri';
    bird.setAttribute('aria-label', t('app_climb_secret_bird'));
    bird.style.backgroundImage = 'url("' + (T.artUrl(['spr.colibri']) || '') + '")';
    box.appendChild(bird);
    bird.onclick = function() {
      bird.onclick = null;
      bird.classList.add('cl-libando');
      note('secretbird', 'yes');
      T.fx.sound('chime');
      setTimeout(function() {
        say(said.bird && said.bird.say).then(function() {
          subtitle('', '');
          bird.classList.add('cl-se-va');
        });
      }, still ? 0 : 1200);
    };
    // The creature, at the foot of the post: what the mist of the oak rains on.
    var pet = {x: 985, y: 772, k: 0.73};
    var still2 = inBox(box, petLook('sniff').keys, [pet.x - 55, pet.y - 110, 110, 110], 'cl-kapo');
    still2.style.filter = petLook().filter;
    var taps = 0;
    var last = 0;
    var zone = document.createElement('button');
    zone.type = 'button';
    zone.className = 'cl-pieza cl-copa';
    zone.setAttribute('aria-label', t('app_climb_secret_oak'));
    box.appendChild(zone);
    // A sheet of effects of the packs (anim.fx.<name>: frame, cols, frames, fps), played once at a point of the box.
    var gridFx = function(name, x, y, width) {
      var meta = T.artUrl(['anim.fx.' + name]);
      var pic = T.artUrl(['fx.' + name]);
      if (!meta || !pic) {
        return Promise.resolve();
      }
      return window.fetch(meta, {credentials: 'same-origin'}).then(function(r) {
        return r.json();
      }).then(function(m) {
        var k = width / m.frame[0];
        var el = document.createElement('span');
        el.className = 'cl-pieza cl-fx';
        el.style.width = width + 'px';
        el.style.height = (m.frame[1] * k) + 'px';
        el.style.left = (x - (m.anchor || [0.5, 1])[0] * width) + 'px';
        el.style.top = (y - (m.anchor || [0.5, 1])[1] * m.frame[1] * k) + 'px';
        el.style.backgroundImage = 'url("' + pic + '")';
        el.style.backgroundSize = (m.cols * m.frame[0] * k) + 'px auto';
        box.appendChild(el);
        var i = still ? (m.still || m.frames - 1) : 0;
        var show = function() {
          el.style.backgroundPosition = (-(i % m.cols) * m.frame[0] * k) + 'px ' + (-Math.floor(i / m.cols) * m.frame[1] * k) + 'px';
        };
        show();
        return new Promise(function(done) {
          if (still) {
            setTimeout(function() {
              el.remove();
              done();
            }, 1200);
            return;
          }
          var timer = setInterval(function() {
            i++;
            if (i >= m.frames) {
              clearInterval(timer);
              el.style.transition = 'opacity .5s ease';
              el.style.opacity = '0';
              setTimeout(function() {
                el.remove();
              }, 600);
              done();
              return;
            }
            show();
          }, 1000 / (m.fps || 12));
        });
      }).catch(function() {
        return null;
      });
    };
    zone.onclick = function() {
      var now = Date.now();
      taps = now - last > 3000 ? 1 : taps + 1;
      last = now;
      oak.classList.remove('cl-mece');
      void oak.offsetWidth;
      oak.classList.add('cl-mece');
      if (taps < 3) {
        return;
      }
      zone.onclick = null;
      note('secretoak', 'yes');
      var level = /roble\.(\d)/.exec(oak.src || '') ? /roble\.(\d)/.exec(oak.src)[1] : '1';
      var place = {1: [0.1562, 0.2062, 0.1889], 2: [0.175, 0.1383, 0.2361], 3: [0.1736, 0.1506, 0.2361]}[level] ||
        [0.1562, 0.2062, 0.1889];
      // The mist rises from the crown and gathers in a little white cloud of vapour, which flies to the creature.
      gridFx('roble.niebla', place[0] * 1440, place[1] * 810, place[2] * 1440);
      var cloud = document.createElement('span');
      cloud.className = 'cl-pieza cl-nube';
      cloud.style.backgroundImage = 'url("' + (T.artUrl(['spr.nube.vapor']) || '') + '")';
      cloud.style.left = (place[0] * 1440 - 90) + 'px';
      cloud.style.top = (place[1] * 810 - 110) + 'px';
      box.appendChild(cloud);
      wait(1730).then(function() {
        cloud.classList.add('cl-vista');
        return wait(500);
      }).then(function() {
        cloud.style.left = (pet.x - 90) + 'px';
        cloud.style.top = (pet.y - 330) + 'px';
        return wait(1600);
      }).then(function() {
        // Three drops on the creature, one after the other.
        [0, 220, 440].forEach(function(ms) {
          setTimeout(function() {
            var drop = document.createElement('span');
            drop.className = 'cl-pieza cl-gota';
            drop.style.backgroundImage = 'url("' + (T.artUrl(['spr.gota']) || '') + '")';
            drop.style.left = (pet.x - 8 + (ms / 22 - 10)) + 'px';
            drop.style.top = (pet.y - 245) + 'px';
            box.appendChild(drop);
            void drop.offsetWidth;
            drop.style.top = (pet.y - 125) + 'px';
            setTimeout(function() {
              drop.remove();
            }, 500);
          }, still ? 0 : ms);
        });
        return wait(420);
      }).then(function() {
        // It shakes itself, and the drops spray from its feet.
        var sheet = document.createElement('span');
        sheet.className = 'cl-pieza cl-kapo-hoja';
        sheet.style.left = (pet.x - 160 * pet.k) + 'px';
        sheet.style.top = (pet.y - 232 * pet.k) + 'px';
        sheet.style.filter = petLook().filter;
        box.appendChild(sheet);
        still2.style.visibility = 'hidden';
        setTimeout(function() {
          gridFx('criatura.sacude', pet.x, pet.y, 1.2 * 110 / 0.54 * 0.54);
        }, still ? 0 : 290);
        return domSheet(sheet, 'spr.creature.2.fur.shake.d', {loop: false, scale: pet.k}).then(function(ok) {
          sheet.remove();
          still2.style.visibility = '';
          return ok;
        });
      }).then(function() {
        cloud.classList.add('cl-se-va');
        return say(said.oak && said.oak.say);
      }).then(function() {
        subtitle('', '');
        cloud.remove();
      });
    };
  }

  /**
   * The line that ties a place to the one before, at its arrival: where the Embrollo has run off to (the blind player
   * of the whole path went from place to place only because the next stone shone).
   *
   * @param {string} place library, forest, garden, lake or tower.
   * @return {Array|null} [who, text]
   */
  function bridge(place) {
    var key = 'app_climb_bridge_' + place;
    var text = t(key);
    return text && text !== '[' + key + ']' ? ['druida-mayor', text] : null;
  }

  /**
   * Before the druid shows her own page of the bet: who looks at it has to know it is hers, not theirs (the blind
   * player took her «I bet on…» for his own bet not counting).
   *
   * @return {Array} [who, text]
   */
  function betMine() {
    return ['druida-mayor', t('app_climb_bet_mine')];
  }

  /**
   * The second bet seen, on the child's own page: the right drawing ringed in gold and a stamp, and the druid says
   * whether it was right; then the one she bet on the first time, as hers (the blind player of the third whole path took
   * her page, drawn like his own, for his bet resolved with the old answer, and never knew whether he had got it right).
   *
   * @param {Object} book The child's page (CL.cuaderno), still open.
   * @param {Array} druid Her line.
   * @param {Array} [after] What closes the bet, said last.
   * @return {Promise}
   */
  function betSeen(book, druid, after) {
    var right = book && book.resultado ? book.resultado() : null;
    if (right !== null) {
      T.fx.sound(right ? 'chime' : 'tap');
      if (right && !still && T.fx.confetti) {
        T.fx.confetti();
      }
    }
    var lines = [right === null ? null : ['druida-mayor', t(right ? 'app_climb_bet_right' : 'app_climb_bet_wrong')], betMine(),
      druid, after].filter(function(x) {
      return x && x[1];
    });
    return chain(lines).then(function() {
      return wait(still ? 0 : 900);
    }).then(function() {
      if (book) {
        book.cierra();
      }
    });
  }

  /**
   * The second bet says it is the second, with the first on the page (the blind player of the second whole path took
   * the same page with its old marks for a mistake).
   *
   * @param {Array} again The place's own line, for a page without a first bet.
   * @return {Array} [who, text]
   */
  function betSecond(again) {
    var text = t('app_climb_bet_second', t('app_claro_book_apostado'));
    return text && text !== '[app_climb_bet_second]' ? ['druida-mayor', text] : again;
  }

  /**
   * The second bet: the same page, with the drawings where the child left them; then the druid turns her page
   * round and laughs: she had bet on the soil.
   *
   * @return {Promise}
   */
  function betAgain() {
    var bets = state.climb.bets || {};
    if (!window.CL || !window.CL.cuaderno) {
      return Promise.resolve();
    }
    var stage = document.createElement('div');
    stage.className = 'op-claro cl-apuesta';
    paintClearing(stage);
    app.appendChild(stage);
    var marco = document.createElement('div');
    marco.className = 'cl-marco';
    stage.appendChild(marco);
    if (!firstBet.length) {
      // Opened again after a reload: the first bet as the server kept it, its letters back to the drawings.
      var letters = {s: 'sol', a: 'gota', i: 'aire', t: 'terron'};
      firstBet = String((state.bets || {}).betstart || '').split('').map(function(c) {
        return letters[c];
      }).filter(Boolean);
    }
    var now = firstBet.slice();
    var book = window.CL.cuaderno(marco, {tipo: 'roble', dibujos: pencil, elegidos: firstBet.slice(), textos: claroWords().book,
      alCambiar: function(l) {
      now = l.slice();
    }});
    say(betSecond(bets.again)).then(function() {
      subtitle('', '');
    });
    return book.abre().then(function(list) {
      note('betend', (list || now).map(function(k) {
        return {sol: 's', gota: 'a', aire: 'i', terron: 't'}[k] || '';
      }).join('') || 'none');
      // On the child's own page: the right ones marked, the stamp, and the druid's own bet said apart.
      return betSeen(book, bets.druid).then(function() {
        stage.remove();
      });
    });
  }

  /**
   * The willow in the pot (the real experiment, nearly 400 years old), after the druid's page and before the postcard:
   * the fact the postcard tells, played in half a minute (the blind player of the second whole path read it on the
   * postcard and never saw it). Five years at a touch each; then the soil is weighed.
   *
   * @return {Promise}
   */
  function willow() {
    if (!window.CL || !window.CL.sauce) {
      return Promise.resolve();
    }
    var stage = document.createElement('div');
    stage.className = 'op-claro cl-apuesta cl-sauce-escena';
    paintClearing(stage);
    app.appendChild(stage);
    var marco = document.createElement('div');
    marco.className = 'cl-marco';
    stage.appendChild(marco);
    var words = {};
    ['titulo', 'anio', 'cuenta', 'sauce', 'tierra', 'pesar', 'kilos', 'menos'].forEach(function(k) {
      words[k] = t('app_claro_willow_' + k);
    });
    words.seguir = t('app_adventure_go_on');
    var line = function(k) {
      return say(['druida-mayor', t('app_claro_willow_say_' + k)]).then(function() {
        subtitle('', '');
      });
    };
    var page = window.CL.sauce(marco, {dibujos: pencil, textos: words, alPaso: function(step) {
      T.fx.sound(step === 'pesada' ? 'chime' : step === 'empieza' || step === 'fin' ? '' : 'grow');
      if (step === 'empieza') {
        return line('start');
      }
      if (step === 'anio5') {
        return line('years');
      }
      if (step === 'pesada') {
        return line('weighed');
      }
      if (step === 'fin') {
        return line('air');
      }
      return null;
    }});
    return page.abre().then(function() {
      page.cierra();
      stage.remove();
    });
  }

  /**
   * The facts the child has won for the postcard of the Claro, by what won each one: a scene done, the lantern or
   * a secret found (a mark of the path).
   *
   * @return {Object} id => {art, text, name}, as the postcard of the sample has its surprises.
   */
  function factsWon(second) {
    var facts = ((second ? state.climb.postcard2 : null) || state.climb.postcard || {}).facts || {};
    var data = (window.CL && window.CL.postal && window.CL.postal.datos) || {};
    var out = {};
    Object.keys(facts).forEach(function(id) {
      var when = [].concat(facts[id].when || []);
      var won = when.some(function(w) {
        if (w === 'lantern') {
          return !!state.paid;
        }
        if ((state.marks || []).indexOf(w) >= 0) {
          return true;
        }
        return state.scenes.some(function(s) {
          return s.code === w && s.done;
        });
      });
      if (won && data[id]) {
        out[id] = {art: 'ui.claro.' + ((data[id].dibujos || [])[0] || ''), text: data[id].dato, name: data[id].titulo};
      }
    });
    return out;
  }

  /**
   * The words of the pieces of the Claro, from the language strings: the notebook, the facts and the postcard.
   *
   * @return {Object} book (the notebook's), facts ({id: {titulo, dato}}) and card (the postcard's).
   */
  function claroWords(second) {
    var facts = {};
    ['nido', 'sendero', 'apuesta', 'ladera', 'colibri', 'cumbre', 'letargo'].forEach(function(id) {
      facts[id] = {titulo: t('app_claro_fact_' + id), dato: t('app_claro_fact_' + id + '_text')};
    });
    var book = {};
    ['apostado', 'sol', 'gota', 'aire', 'terron', 'mucho', 'poco', 'igual', 'roble', 'embrollo', 'druida'].forEach(function(k) {
      book[k] = t('app_claro_book_' + k);
    });
    book['roble-pregunta'] = t('app_claro_book_question');
    book.acierto = t('app_climb_bet_stamp_right');
    book.fallo = t('app_climb_bet_stamp_wrong');
    book.fallos = t('app_climb_bet_stamp_wrongs');
    var card = second ? 'app_claro_card2_' : 'app_claro_card_';
    return {book: book, facts: facts, card: {titulo: t(card + 'title'), texto: t(card + 'text'),
      frase: t(card + 'fact'), probar: t(card + 'try'), experimento: t(card + 'experiment'),
      firma: t('app_claro_card_sign'), etiqueta: t('app_claro_card_label')}};
  }

  /**
   * The postcard of the Claro: «What do you tell at home?», a big card for each fact won, then the postcard drawn with
   * the fact chosen, the experiment of the two lentils and the child's name; saved as a picture.
   */
  /**
   * The hummingbird leads the creature to the door of the next place (claro-2.md, 2.6), once the meadow is won: it
   * flies from the stone of the meadow along the road, the creature trotting behind, and hovers at the door, which
   * lights; then the druid says it. Without movement, both are at the door at once.
   *
   * @return {Promise}
   */
  function guide() {
    var g = (state.climb.valley || {}).guide || {};
    var map = app.querySelector('.pl-mapa');
    var road = g.road || [];
    if (!map || road.length < 2) {
      return chain(g.say);
    }
    stopPath();
    clearTimeout(pointing);
    // The length along the road at each point, to go at an even speed.
    var lengths = [0];
    road.slice(1).forEach(function(p, i) {
      lengths.push(lengths[i] + Math.hypot(p[0] - road[i][0], p[1] - road[i][1]));
    });
    var total = lengths[lengths.length - 1];
    var along = function(d) {
      d = Math.max(0, Math.min(total, d));
      var k = 1;
      while (k < road.length - 1 && lengths[k] < d) {
        k++;
      }
      var f = (d - lengths[k - 1]) / ((lengths[k] - lengths[k - 1]) || 1);
      return [road[k - 1][0] + (road[k][0] - road[k - 1][0]) * f, road[k - 1][1] + (road[k][1] - road[k - 1][1]) * f];
    };
    var pet = document.createElement('img');
    pet.className = 'pl-marca pl-guia-criatura';
    pet.alt = '';
    var look = petLook();
    pet.src = look.url;
    pet.style.filter = (look.filter === 'none' ? '' : look.filter + ' ') + 'drop-shadow(0 4px 4px rgba(0, 0, 0, .4))';
    var bird = document.createElement('i');
    bird.className = 'pl-marca pl-guia-colibri';
    bird.style.backgroundImage = 'url("' + (T.artUrl(['spr.colibri']) || '') + '")';
    map.appendChild(at(pet, road[0]));
    map.appendChild(at(bird, road[0]));
    var door = map.querySelector('.pl-siguiente');
    var end = g.door || road[road.length - 1];
    // Its wings: the frames of its flight, from the sheet of the game (8 × 3 frames, looking left).
    var frames = [0, 1, 2, 1];
    var frame = 0;
    var flap = setInterval(function() {
      var f = frames[frame++ % frames.length];
      bird.style.backgroundPosition = (f % 8) / 7 * 100 + '% ' + Math.floor(f / 8) / 2 * 100 + '%';
    }, 62);
    var wings = null;
    if (!still && !(T.fx.muted && T.fx.muted()) && T.artUrl(['sound.sp.aleteo.suave'])) {
      wings = new Audio(T.artUrl(['sound.sp.aleteo.suave']));
      wings.loop = true;
      wings.volume = 0.45;
      wings.play().catch(function() {
        return null;
      });
    }
    var done = function() {
      clearInterval(flap);
      if (wings) {
        wings.pause();
      }
      pet.classList.remove('trota');
      pet.classList.add('salta');
      if (door) {
        door.classList.add('pl-llama');
      }
      T.fx.sound('chime');
      return wait(still ? 300 : 900).then(function() {
        return chain(g.say);
      });
    };
    if (still) {
      at(bird, end);
      at(pet, road[road.length - 1]);
      return done();
    }
    pet.classList.add('trota');
    var speed = g.speed || 75;
    var behind = g.behind || 70;
    var started = performance.now();
    return new Promise(function(resolve) {
      var step = function(now) {
        var d = (now - started) / 1000 * speed;
        var b = along(d);
        // Past the end of the road, the hummingbird rises to the door; the creature stops at the end of the road.
        if (d > total) {
          var up = Math.min(1, (d - total) / 60);
          b = [b[0] + (end[0] - b[0]) * up, b[1] + (end[1] - b[1]) * up];
        }
        var ahead = along(d + 4);
        bird.style.transform = 'translate(-50%, -50%)' + (ahead[0] >= b[0] - 0.01 ? ' scaleX(-1)' : '');
        at(bird, [b[0], b[1] - 26 + Math.sin(now / 160) * 5]);
        at(pet, along(d - behind));
        if (d < total + 60 + behind) {
          requestAnimationFrame(step);
        } else {
          resolve();
        }
      };
      requestAnimationFrame(step);
    }).then(done);
  }

  function postcardClaro(second) {
    var words = claroWords(second);
    window.CL.postal.textos(words.facts);
    var won = Object.keys(factsWon(second));
    var card = (second ? state.climb.postcard2 : null) || state.climb.postcard || {};
    app.innerHTML = '';
    var bg = document.createElement('div');
    bg.className = 'pl-postal-fondo';
    bg.style.backgroundImage = 'url("' + (T.artUrl(['scene.claro-orilla', 'scene.claro-abierto']) || '') + '")';
    app.appendChild(bg);
    var main = document.createElement('main');
    main.className = 'pl-postal';
    main.innerHTML = '<section class="pl-elegir"><h1>' + esc(card.title || t('app_claro_card_choose')) +
      '</h1><div class="pl-rejilla cl-datos"></div></section><section class="pl-hecha" hidden><canvas role="img"></canvas>' +
      '<div class="pl-acciones"><a class="btn btn-main pl-guardar" download="' + esc(t('app_climb_postcard_file')) +
      '" href="#">' + esc(t('app_climb_postcard_save')) + '</a><button type="button" class="btn pl-otra">' +
      esc(t('app_climb_postcard_other')) + '</button><button type="button" class="btn btn-soft pl-cerrar">' +
      esc(t('app_climb_postcard_done')) + '</button></div></section>';
    app.appendChild(main);
    postcardEnds(main);
    var choose = main.querySelector('.pl-elegir');
    var made = main.querySelector('.pl-hecha');
    var canvas = made.querySelector('canvas');
    var hero = state.hero || {};
    var draw = function(id) {
      note(second ? 'surprise2' : 'surprise', id);
      choose.hidden = true;
      made.hidden = false;
      var upright = window.innerHeight > window.innerWidth;
      var box = ((state.climb.valley || {}).lit || [])[0];
      // The second day's photo is of the meadow, with the hummingbird and the creature by its name.
      window.CL.postal.pinta(canvas, {lugar: second ? 'prado' : 'claro', dato: id, nombre: cfg.firstname || '',
        heroe: hero.nameform === 'm' ? 'chico' : 'chica', criatura: (state.creature || {}).name || '', color: petLook().filter,
        pintura: String((state.creature || {}).paint || '').replace(/^paint-/, ''), apaisada: !upright,
        capas: box ? {'luz-1': {caja: box}} : null, textos: words.card, probar: second ? ['colibri'] : null,
        src: function(name) {
          if (/^dibujo\./.test(name)) {
            return pencil(name.slice(7));
          }
          return {valle: T.artUrl(['scene.valle']), luz: T.artUrl(['scene.valle.luz-1']),
            criatura: petLook('sniff').url, bellota: T.artUrl(['being.bellota']),
            heroe: heroPicture(), estela: cfg.wwwroot + '/local/oksigeniatesape/app/scent.svg',
            'prado.lejos': T.artUrl(['layer.prado.lejos']), 'prado.medio': T.artUrl(['layer.prado.medio.1x', 'layer.prado.medio']),
            'prado.cerca': T.artUrl(['layer.prado.cerca.1x', 'layer.prado.cerca']),
            'prado.delante': T.artUrl(['layer.prado.delante.1x', 'layer.prado.delante']),
            colibri: T.artUrl(['ui.fly.colibri-entero']), flor: T.artUrl(['thing.flor.alta.abierta'])}[name] || '';
        }}).then(function() {
        main.querySelector('.pl-guardar').href = canvas.toDataURL('image/png');
        canvas.setAttribute('aria-label', t('app_climb_postcard_of', (window.CL.postal.datos[id] || {}).dato || ''));
      });
    };
    main.querySelector('.pl-otra').onclick = function() {
      made.hidden = true;
      choose.hidden = false;
    };
    main.querySelector('.pl-cerrar').onclick = function() {
      path();
      dayEnds();
    };
    main.querySelector('.pl-guardar').addEventListener('click', function() {
      note('saved', 'yes');
    });
    if (won.length > 1) {
      window.CL.postal.elegir(main.querySelector('.pl-rejilla'), won, pencil, draw);
    } else {
      draw(won[0] || 'nido');
    }
  }

  /**
   * A sheet of frames of the packs played on the page (spr.<key>, its atlas spr.<key>.atlas): in an element sized to
   * its cell, frame after frame at its speed; once, or looping. Without movement, its still frame.
   *
   * @param {HTMLElement} el
   * @param {string} key
   * @param {Object} [opts] loop, scale (pixels of the page per pixel of the cell).
   * @return {Promise} When it ends (at once if it loops or does not come); its handle (stop) is el.sheetStop.
   */
  function domSheet(el, key, opts) {
    opts = opts || {};
    var pic = T.artUrl([key]);
    var atlas = T.artUrl([key + '.atlas']);
    if (el.sheetStop) {
      el.sheetStop();
    }
    if (!pic || !atlas) {
      return Promise.resolve(false);
    }
    return window.fetch(atlas, {credentials: 'same-origin'}).then(function(r) {
      return r.json();
    }).then(function(a) {
      var meta = a.meta || {};
      var names = Object.keys(a.frames || {}).sort();
      var k = opts.scale || 1;
      var cell = meta.cell || {w: 256, h: 256};
      el.style.width = (cell.w * k) + 'px';
      el.style.height = (cell.h * k) + 'px';
      el.style.backgroundImage = 'url("' + pic + '")';
      el.style.backgroundSize = ((meta.size || {}).w * k) + 'px ' + ((meta.size || {}).h * k) + 'px';
      el.style.backgroundRepeat = 'no-repeat';
      var show = function(i) {
        var f = (a.frames[names[i]] || {}).frame || {x: 0, y: 0};
        el.style.backgroundPosition = (-f.x * k) + 'px ' + (-f.y * k) + 'px';
      };
      if (still || !names.length) {
        show(Math.min(names.length - 1, meta.still || 0));
        return true;
      }
      var loop = opts.loop !== undefined ? opts.loop : !!meta.loop;
      var i = 0;
      show(0);
      return new Promise(function(done) {
        var timer = setInterval(function() {
          i++;
          if (i >= names.length) {
            if (!loop) {
              clearInterval(timer);
              done(true);
              return;
            }
            i = 0;
          }
          show(i);
        }, 1000 / (meta.fps || 12));
        el.sheetStop = function() {
          clearInterval(timer);
          done(false);
        };
        if (loop) {
          done(true);
        }
      });
    }).catch(function() {
      return false;
    });
  }

  /**
   * The lookout of the crest (the third secret), once the crest is won: the valley seen from the top of the oak. Touched
   * on the valley, what is not alive goes dark and a round wave lights all that lives from that point: the plants green,
   * the animals amber, hidden in the landscape. The druid says the fact the first time; «Seguir» goes back to the path.
   */
  function lookout() {
    var data = (state.climb.secrets || {}).vale || {};
    var stage = document.createElement('div');
    stage.className = 'op-claro cl-mirador';
    app.appendChild(stage);
    // The crest as the game draws it (its day over its soil, 1440 × 810), framed as every place; the layers of what lives
    // over its day, the top 560 rows.
    var box = paintingBox(stage).box;
    var R = [0, 0, 1440, 560];
    inBox(box, ['scene.cumbre', 'scene.cumbre.dia'], [0, 0, 1440, 810]);
    var veil = inBox(box, 'layer.cumbre.vivo.velo', R, 'cl-vivo');
    var green = inBox(box, 'layer.cumbre.vivo.verde', R, 'cl-vivo');
    var amber = inBox(box, 'layer.cumbre.vivo.ambar', R, 'cl-vivo');
    var zone = document.createElement('button');
    zone.type = 'button';
    zone.className = 'cl-pieza cl-valle-zona';
    zone.setAttribute('aria-label', t('app_climb_secret_vale'));
    box.appendChild(zone);
    var said = false;
    var lighting = false;
    zone.onclick = function(ev) {
      if (lighting) {
        return;
      }
      lighting = true;
      var r = zone.getBoundingClientRect();
      var x = (ev.clientX - r.left) / r.width * 1440;
      var y = (ev.clientY - r.top) / r.height * 230 + 330;
      var far = Math.max(Math.hypot(x, y), Math.hypot(1440 - x, y), Math.hypot(x, 560 - y), Math.hypot(1440 - x, 560 - y)) + 60;
      veil.style.transition = still ? 'none' : 'opacity 1s ease';
      veil.style.opacity = '1';
      var t0 = 0;
      var wave = function(now) {
        t0 = t0 || now;
        var rad = still ? far : far * Math.min(1, (now - t0) / 1400);
        var mask = 'radial-gradient(circle at ' + x + 'px ' + y + 'px, #000 ' + Math.max(0, rad - 60) + 'px, transparent ' +
          (rad + 60) + 'px)';
        [green, amber].forEach(function(l) {
          l.style.opacity = '1';
          l.style.webkitMaskImage = mask;
          l.style.maskImage = mask;
        });
        if (rad < far) {
          requestAnimationFrame(wave);
          return;
        }
        if (!said) {
          said = true;
          note('secretvale', 'yes');
          say(data.say).then(function() {
            subtitle('', '');
          });
        }
        setTimeout(function() {
          [veil, green, amber].forEach(function(l) {
            l.style.transition = still ? 'none' : 'opacity .8s ease';
            l.style.opacity = '0';
          });
          lighting = false;
        }, still ? 0 : 2600);
      };
      requestAnimationFrame(wave);
    };
    var go = document.createElement('div');
    go.className = 'adventure-choices adventure-seguir cl-seguir';
    go.innerHTML = '<button type="button" class="btn btn-main">' + esc(t('app_adventure_go_on')) + '</button>';
    stage.appendChild(go);
    go.querySelector('button').onclick = function() {
      stage.remove();
      path();
    };
  }

  /**
   * Who are you? Four heroes on the clearing; the one touched says its line and «That's me» chooses it; then its two
   * figures, and one is touched. The seed, if there is one, goes to its hands.
   *
   * @param {Object} B The beats: who (the question), said (each hero's line), which (the question of the figure).
   * @param {HTMLElement|null} seed
   * @return {Promise} The stage, once the hero is kept.
   */
  function chooseHero(B, seed) {
    var stage = document.createElement('div');
    stage.className = 'op-claro op-heroes';
    paintClearing(stage);
    app.appendChild(stage);
    var row = document.createElement('div');
    row.className = 'op-fila';
    stage.appendChild(row);
    var said = B.said.say || {};
    var roles = ['sage', 'healer', 'scout', 'protector'];
    var heard = {};
    var forms = {sage: 'f', healer: 'm', scout: 'f', protector: 'm'};
    var stopWho = function() {
      return null;
    };
    // Who she is, once, before her first question (the blind player of the whole path never knew).
    var intro = t('app_climb_druid_intro');
    var said0 = intro && intro !== '[app_climb_druid_intro]' ? [['druida-mayor', intro]] : [];
    // And what the path is for, with the counter beating as it is said (the blind player of the third whole path did
    // not know what «Tu camino: 0 de 6» or the lanterns were until the second one).
    var goal = t('app_climb_goal');
    if (goal && goal.charAt(0) !== '[') {
      said0.push(['druida-mayor', goal]);
      var counter = document.querySelector('.pl-contador');
      if (counter) {
        counter.classList.add('pl-senala');
        setTimeout(function() {
          counter.classList.remove('pl-senala');
        }, still ? 0 : 9000);
      }
    }
    return chain(said0.concat(B.who.say || [])).then(function() {
      stopWho = nudge(B.who.again);
      return new Promise(function(chosen) {
        var last = null;
        roles.forEach(function(role) {
          // Not named on the first day: each one is what it says.
          var b = figure(row, 'op-heroe', heroKeys(role, forms[role]), 'button',
            (said[role] || [])[1] || role);
          b.dataset.role = role;
          b.onclick = function() {
            if (last === role) {
              chosen(role);
              return;
            }
            stopWho();
            last = role;
            heard[role] = true;
            row.querySelectorAll('.op-heroe').forEach(function(o) {
              o.classList.toggle('op-tocado', o === b);
            });
            // «That's me», under the one touched: choosing it is said, not a second touch that nobody explained.
            var me = row.querySelector('.op-soyyo');
            if (me) {
              me.remove();
            }
            me = document.createElement('button');
            me.type = 'button';
            me.className = 'btn btn-main op-soyyo';
            me.textContent = t('app_climb_its_me');
            me.onclick = function() {
              chosen(role);
            };
            // Under the hero, in the row (a button does not go inside another).
            me.style.left = (b.offsetLeft + b.offsetWidth / 2) + 'px';
            row.appendChild(me);
            state.hero = {role: role, nameform: forms[role], trying: true};
            say(said[role]).then(function() {
              subtitle('', '');
            });
          };
        });
      });
    }).then(function(role) {
      // The heroes heard, by their first letter (sage, healer, scout, protector: s, h, c, p).
      note('heard', roles.filter(function(r) {
        return heard[r];
      }).map(function(r) {
        return {sage: 's', healer: 'h', scout: 'c', protector: 'p'}[r];
      }).join(''));
      row.querySelectorAll('.op-heroe').forEach(function(o) {
        o.classList.toggle('op-aparta', o.dataset.role !== role);
      });
      T.fx.sound('choose');
      return wait(900).then(function() {
        row.innerHTML = '';
        T.fx.sound('chime');
        return new Promise(function(picked) {
          // The two come in at once, side by side, each with its bounce, and the druid asks which one: nothing says
          // the one touched before is chosen.
          // As with the four: the figure touched stands out and «Soy yo» comes under it; that, or a second touch on
          // it, chooses. Nothing is chosen for the child (the blind player of the whole path ended as the other one).
          var lastForm = null;
          var choose = function(form) {
            done = true;
            stopWhich();
            var me = row.querySelector('.op-soyyo');
            if (me) {
              me.remove();
            }
            picked([role, form]);
          };
          ['m', 'f'].forEach(function(form) {
            var b = figure(row, 'op-heroe op-figura op-entra', heroKeys(role, form), 'button',
              t('app_climb_figure_' + form));
            b.dataset.form = form;
            b.onclick = function() {
              if (done) {
                return;
              }
              if (lastForm === form) {
                choose(form);
                return;
              }
              stopWhich();
              lastForm = form;
              T.fx.sound('tap');
              row.querySelectorAll('.op-figura').forEach(function(o) {
                o.classList.toggle('op-tocado', o === b);
              });
              var me = row.querySelector('.op-soyyo');
              if (me) {
                me.remove();
              }
              me = document.createElement('button');
              me.type = 'button';
              me.className = 'btn btn-main op-soyyo';
              me.textContent = t('app_climb_its_me');
              me.onclick = function() {
                choose(form);
              };
              me.style.left = (b.offsetLeft + b.offsetWidth / 2) + 'px';
              row.appendChild(me);
            };
          });
          var done = false;
          var stopWhich = function() {
            return null;
          };
          chain(B.which.say).then(function() {
            if (!done && !lastForm) {
              // Sooner than elsewhere: a child who does not know there is a second choice waits.
              stopWhich = nudge(B.which.again, 7000);
            }
          });
        });
      });
    }).then(function(pick) {
      row.querySelectorAll('.op-figura').forEach(function(o) {
        o.classList.toggle('op-aparta', o.dataset.form !== pick[1]);
        if (o.dataset.form === pick[1] && seed) {
          // The seed goes to its hands.
          seed.classList.add('op-manos');
        }
      });
      return keep('climb_act', {action: 'hero', role: pick[0], nameform: pick[1]});
    }).then(function() {
      sendWaiting();
      return wait(1200);
    }).then(function() {
      return stage;
    });
  }

  /**
   * The path: the valley with the place of now lit and its steps as stones, each one a scene; the step of now has its
   * name over it. When all are done, its lantern lights; then the camp and the next place appear.
   */
  function path() {
    var v = valley();
    var c = state.climb.valley || {};
    if (!lit()) {
      var glow = document.createElement('i');
      glow.className = 'pl-lugar';
      v.map.appendChild(at(glow, c.place || [445, 905]));
    }
    // The steps of a place after the first wait for the child to go in (through its door, the next place).
    var now = state.scenes.filter(function(s) {
      var p = placeOfStep(s);
      return !s.done && !s.quest && session(s) <= (lit() ? 2 : 1) && (!p || placeIn(p));
    })[0] || null;
    // The quests of the place (the way up of «Hoja a hoja», and of «Sin parar») come out once its lantern is lit: each
    // one open when the steps of its session before it are done, and nobody asks to play them.
    var open = function(s) {
      var before = state.scenes.slice(0, state.scenes.indexOf(s)).filter(function(x) {
        return session(x) === session(s) && x.chapter === s.chapter;
      });
      return (placeOfStep(s) ? placeLit(placeOfStep(s)) : lit()) && before.every(function(x) {
        return x.done;
      });
    };
    // The places done fold: once the child is in the Library, the Claro is one stone (and the other way round when the
    // child unfolds the Claro by touching it); in the Bosque, the Claro and the Library. Only one place unfolded at a
    // time; its stones, names and branches drawn are kept, to fold them back into its stone.
    var hereP = placeHere();
    var folding = claro() && !!hereP;
    var here = folding ? hereP.key : 'claro';
    var shown = folding ? unfolded || here : null;
    var placeOf = function(s) {
      var p = placeOfStep(s);
      return p ? p.key : 'claro';
    };
    var B = function(s) {
      return blockOf(placeOfStep(s));
    };
    var shownP = places().filter(function(p) {
      return p.key === shown;
    })[0] || null;
    var L = blockOf(shownP || hereP);
    var drawn = [];
    var hidden = null;
    state.scenes.forEach(function(s) {
      var where = (c.steps || {})[s.code] || (B(s).steps || {})[s.code] || null;
      if (folding && placeOf(s) !== shown) {
        // A step of a place folded: the stone of now among them is shown by its place's stone.
        if (s === now) {
          hidden = placeOf(s);
        }
        return;
      }
      // The steps of the second session come out with the lantern lit; the Library's, once the child went in, and its
      // cellar and attic with its own lantern lit.
      var P = placeOfStep(s);
      if (!where || ((s.quest || session(s) > 1) && !lit()) ||
          (P && (!placeIn(P) || (s.quest && !placeLit(P))))) {
        return;
      }
      var how = s.done ? 'hecha' : s === now ? 'ahora' : s.quest && open(s) ? 'extra' : 'luego';
      var sign = SVG[/nido/.test(s.code) ? 'nest' : /duelo/.test(s.code) ? 'duel' : /rescate/.test(s.code) ? 'rescue' :
        /arroyo|ladera|cumbre/.test(s.code) ? 'oak' : 'hunt'];
      var b;
      if (claro() && window.CL && window.CL.camino) {
        // The stones of the Claro: each with its sign and its name under it; the branch of the slope and the crest, its
        // names on the left; a quest not open yet, with its padlock.
        var signo = (B(s).signs || {})[s.code] || (/nido/.test(s.code) ? 'nido' : /arroyo/.test(s.code) ? 'arroyo' : /duelo/.test(s.code) ? 'linterna' :
          /ladera/.test(s.code) ? 'ladera' : /prado/.test(s.code) ? 'colibri' : /bosque/.test(s.code) ? 'bosque' :
          /viento/.test(s.code) ? 'viento' : /estantes/.test(s.code) ? 'estantes' : /sotano/.test(s.code) ? 'sotano' :
          /atico/.test(s.code) ? 'atico' : 'cumbre');
        b = window.CL.camino.piedra(v.map, {x: where[0], y: where[1], signo: signo,
          // A name of the language strings, where the package's would repeat another on the same map (three
          // «bosque» on it for the blind player of the third whole path: the place, its game and the hummingbird's).
          nombre: stoneName(s.code, (c.names || {})[s.code] || (B(s).names || {})[s.code] || s.title),
          estado: how === 'extra' ? 'ahora' : s.quest && how === 'luego' ? 'cerrada' : how,
          lado: (c.sides || {})[s.code] || (B(s).sides || {})[s.code] || (s.quest && session(s) === 1 ? 'izq' : ''),
          // A place of more says so under its name (the blind player of the second whole path spent an hour in them,
          // thinking the path waited for them).
          demas: s.quest && !s.done ? t('app_climb_extra_tag') : '',
          estadoTexto: s.done ?
          t('app_climb_done').replace(/^[\s,·]+/, '') : s === now ? t('app_climb_now').replace(/^[\s,·]+/, '') : ''});
      } else {
        b = mark(v.map, 'pl-piedra ' + how, where, s.title + (s.done ? t('app_climb_done') : s === now ?
          t('app_climb_now') : ''), sign);
      }
      b.dataset.code = s.code;
      if (claro()) {
        drawn.push(b, b.nextSibling);
      }
      b.onclick = function() {
        if (s.done && /duelo/.test(s.code) && (state.marks || []).indexOf('torfinale') >= 0) {
          litAfterEnd(s);
        } else if (s === now || s.done || how === 'extra') {
          play(s);
        } else {
          b.classList.remove('tiembla');
          void b.offsetWidth;
          b.classList.add('tiembla');
        }
      };
      if (s === now && !claro()) {
        var tag = document.createElement('span');
        tag.className = 'pl-marca pl-piedra-nombre';
        tag.textContent = s.title;
        v.map.appendChild(at(tag, [where[0], where[1] - 44]));
      }
      if (s === now) {
        // The guide: if nothing is touched for a while, a drawn hand on the stone of now; in the second session of the
        // Claro, on the camp first, until its gems have been counted.
        var to = claro() && session(s) > 1 && state.climb.camp && (state.marks || []).indexOf('gemsshown') < 0 ?
          c.camp || [735, 930] : where;
        clearTimeout(pointing);
        pointing = setTimeout(function() {
          if (b.isConnected && !playing) {
            var hand = document.createElement('span');
            hand.className = 'pl-marca op-mano pl-mano-piedra';
            hand.innerHTML = HAND;
            v.map.appendChild(at(hand, [to[0] + 30, to[1] + 20]));
          }
        }, 8000);
      }
    });
    var claroShown = !folding || shown === 'claro';
    if (lit() && claro() && claroShown && window.CL && window.CL.camino && (c.branch || []).length) {
      // The branch of the slope and the crest, once the lantern is lit: dots of light up from the path.
      drawn.push(window.CL.camino.rama(v.map, c.branch, {dibuja: !branchDrawn}));
      branchDrawn = true;
    }
    if (lit() && claro() && claroShown && window.CL && window.CL.camino && (c.branch2 || []).length && secondDone()) {
      // The branch of the wood and the wind of «Sin parar», once the meadow is won.
      drawn.push(window.CL.camino.rama(v.map, c.branch2, {dibuja: !branch2Drawn}));
      branch2Drawn = true;
    }
    if (shownP && placeLit(shownP) && window.CL && window.CL.camino && (L.branch || []).length) {
      // The branch of a place's quests (the cellar and the attic of the Library; the cave and the tangle of the
      // Bosque), once its lantern is lit.
      drawn.push(window.CL.camino.rama(v.map, L.branch, {dibuja: !branchesDrawn[shownP.key]}));
      branchesDrawn[shownP.key] = true;
    }
    if (folding && window.CL && window.CL.camino) {
      // The folded stones: the Claro, and every place the child has been in.
      var folds = {claro: c.fold};
      places().forEach(function(p) {
        if (placeIn(p)) {
          folds[p.key] = blockOf(p).fold;
        }
      });
      folded(v, folds, here, shown, drawn, hidden, placeOf, open);
    }
    if (lit()) {
      // The camp: in the Claro of the energy it comes with the second session, where its gems are shown.
      if (!claro() || state.climb.camp) {
        var camp = mark(v.map, 'pl-campamento', c.camp || [735, 930], t('app_climb_camp'), T.artUrl(['thing.valle.tienda']) ?
          '<img src="' + esc(T.artUrl(['thing.valle.tienda'])) + '" alt="">' : '');
        camp.onclick = function() {
          campsite();
        };
        // A reason to come back: new gems enough for a paint not worn yet (each lantern gives them), with a sign on
        // the tent until the camp is visited; and the first time it is there, the druid says what it is (the blind
        // player of the third whole path saw it appear without a word, painted once and never went back).
        var price = ((state.climb.camp || {}).paint || {}).price || 10;
        var seenKey = 'tesape-camp-x-' + (cfg.userid || 0);
        var seenGems = 0;
        try {
          seenGems = parseInt(window.localStorage.getItem(seenKey) || '0', 10) || 0;
        } catch (e) {
          seenGems = 0;
        }
        if (state.gems >= price && state.gems > seenGems && (state.paints || []).length < Object.keys(T.paints || {}).length) {
          camp.classList.add('pl-con-gemas');
          camp.insertAdjacentHTML('beforeend', '<span class="pl-campa-aviso">' + SVG.gem + esc(t('app_climb_camp_new')) +
            '</span>');
        }
        // Said on the path with nothing over it, a moment after it is drawn: not over the postcard of the day that comes
        // on it (the blind player of the fourth whole path saw it cover its title); the path is drawn again when the
        // postcard closes.
        if ((state.marks || []).indexOf('campintro') < 0) {
          clearTimeout(campIntroAt);
          campIntroAt = setTimeout(function() {
            if ((state.marks || []).indexOf('campintro') >= 0 || playing || libraryBusy || speaking > 0 ||
                !document.querySelector('.pl-campamento') || (app && app.querySelector(':scope > .pl-postal')) ||
                document.body.classList.contains('stage-open')) {
              return;
            }
            note('campintro', 'yes');
            say(['druida-mayor', t('app_climb_camp_intro')]);
          }, 1500);
        }
      }
      // The next place opens once the second session is done, where the place has one (the hummingbird leads there).
      var opened = claro() && secondDone() && state.scenes.some(function(x) {
        return session(x) > 1;
      });
      // With a place lit, the next one: the place after it, open (its door: the Bosque after the Library), or, with no
      // place after it in the mission, asleep: it does not open today.
      var lastLit = places().filter(placeLit).pop() || null;
      var after = lastLit ? places()[places().indexOf(lastLit) + 1] || null : null;
      var further = lastLit && !after ? blockOf(lastLit).next : null;
      var door = after && placeOpen(after) && !placeIn(after);
      // The last place lit (the Torre, with no place after it and no next block): the path is whole, nothing more ahead.
      var whole = lastLit && !after && !further && blockOf(lastLit).chapter === 'torre';
      if (!(after && placeIn(after)) && !whole) {
        var next = mark(v.map, 'pl-siguiente' + ((opened && !lastLit) || door ? ' abierta' : ''), further ? further.at :
          after ? blockOf(after).door || blockOf(lastLit).next.at : c.next || [1075, 735], t('app_climb_next'));
        next.onclick = function() {
          // The measure that decides: touched with nobody asking, and after how many seconds.
          if (invitedAt) {
            note(lastLit ? lastLit.next : 'next', Math.round((Date.now() - invitedAt) / 1000));
            note('mute', T.fx.muted && T.fx.muted() ? 'yes' : 'no');
          }
          if (further) {
            chain((further.touch || {}).say);
            return;
          }
          // The door of the next place, open: in, the first time.
          if (door) {
            enterPlace(after);
            return;
          }
          if (!lastLit && opened && libraryOpen() && !libraryIn()) {
            enterLibrary();
            return;
          }
          chain(((state.climb.next || {})[opened ? 'open' : 'touch'] || ((state.climb.next || {}).touch) || {}).say);
        };
      }
    }
    escapeThread(v, drawn, placeOf);
    awake(v);
    // On a phone held upright, the place shown in the middle.
    centre(v.scene, shownP ? L.centre || (shown === 'biblioteca' ? 1130 : 640) : lit() ? 540 : 490);
    if (folding && unfoldFrom && window.CL && window.CL.camino) {
      // The stones of the place just unfolded come out of its stone to their places.
      window.CL.camino.despliega(v.map, drawn, unfoldFrom);
      unfoldFrom = null;
      if (drawn[0] && drawn[0].focus) {
        drawn[0].focus();
      }
    }
    if (!now && !lit()) {
      if (claro()) {
        lanternClaro(v);
      } else {
        lantern(v);
      }
    }
    // A place's steps done (the Library's big room and its duel; the Bosque's wood and its duel): its lantern lights.
    places().some(function(p) {
      if (!libraryBusy && placeIn(p) && (!placeLit(p) || !placeEnded(p)) && !state.scenes.some(function(x) {
        return placeOfStep(x) === p && !x.done && !x.quest;
      })) {
        placeLantern(p);
        return true;
      }
      return false;
    });
    // Back from the first scene, once: what to do on the path, and in other words if no stone is touched. Never while
    // a scene or a moment of a place goes on (its arrival, its passage, its lantern): the line would stay under it.
    var said = (state.climb.valley || {}).say || [];
    if (now && !pathSaid && !libraryBusy && !playing && said.length && state.scenes.some(function(x) {
      return x.done;
    })) {
      pathSaid = true;
      say(said[0]).then(function() {
        subtitle('', '');
        if (!playing && !libraryBusy) {
          stopPath = nudge(said[1]);
        }
      });
    }
  }

  /**
   * The escape of the Embrollo today (escapadas.md), while he is loose: where (the code of the place) and what the climb
   * says he does there; null when he is in the basket, before the end of the path, or with no art of the place.
   *
   * @return {Object|null} place, data (its escape block).
   */
  function loose() {
    var e = state.escape;
    if (!e || e.caught || !e.place) {
      return null;
    }
    var P = PLACES.filter(function(p) {
      return p.key === e.place;
    })[0];
    var data = e.place === 'claro' ? state.climb.escape : (P && (state.climb[P.block] || {}).escape);
    return data && data.painting ? {place: e.place, data: data} : null;
  }

  /**
   * The lilac thread on the valley (escapadas.md, §3): on the stone of the place where the Embrollo is loose today (its
   * folded stone, or the first one of the place when it is unfolded), with its words for whoever does not see it.
   * Touched while he is loose, that stone opens the escape instead of what it does.
   *
   * @param {Object} v The valley.
   * @param {Element[]} drawn The stones of the place unfolded.
   * @param {Function} placeOf The place of a step.
   */
  function escapeThread(v, drawn, placeOf) {
    var L = loose();
    if (!L || !window.CL || !window.CL.camino || !window.CL.camino.hilo) {
      return;
    }
    var stone = v.map.querySelector('[data-place="' + L.place + '"]');
    if (!stone) {
      stone = drawn.filter(function(b) {
        return b && b.dataset && b.dataset.code && state.scenes.some(function(x) {
          return x.code === b.dataset.code && placeOf(x) === L.place;
        });
      })[0] || null;
    }
    if (!stone) {
      return;
    }
    var put = function() {
      if (stone.isConnected && loose()) {
        window.CL.camino.hilo(stone, true, {texto: t('app_escape_here')});
      }
    };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(put);
    } else {
      put();
    }
    var usual = stone.onclick;
    stone.onclick = function(ev) {
      if (playing || libraryBusy) {
        return;
      }
      if (!loose()) {
        return usual ? usual.call(stone, ev) : null;
      }
      stopPath();
      clearTimeout(pointing);
      escapade(L.place, L.data);
    };
  }

  /**
   * A piece of an escape on its painting box: a whole layer, a picture by its anchor (painted at twice) or a sheet of
   * frames playing a clip; with its little label written by the game, where it has one.
   *
   * @param {HTMLElement} box
   * @param {Object} it layer, or art/sheet with at, size, anchor, clip, label and word.
   * @return {Object|null} el, sheet, word (writes its label).
   */
  function escapePiece(box, it) {
    if (it.layer) {
      return T.artUrl([it.layer]) ? {el: inBox(box, it.layer, [0, 0, 1440, 810], 'cl-escapa-capa')} : null;
    }
    if (it.sheet) {
      if (!T.artUrl([it.sheet]) || !T.library || !T.library.sheet) {
        return null;
      }
      var sh = T.library.sheet(box, it.sheet, 0.5, still);
      sh.at(it.at[0], it.at[1]);
      sh.play(it.clip || '');
      return {el: sh.el, sheet: sh};
    }
    if (!it.art || !T.artUrl([it.art])) {
      return null;
    }
    var k = 0.5;
    var size = it.size || [100, 100];
    var a = it.anchor || [size[0] / 2, size[1] / 2];
    var img = inBox(box, it.art, [it.at[0] - a[0] * k, it.at[1] - a[1] * k, size[0] * k, size[1] * k], 'cl-escapa-cosa');
    var out = {el: img};
    if (it.label) {
      var label = document.createElement('span');
      label.className = 'cl-pieza cl-escapa-letrero';
      label.style.left = it.label[0] + 'px';
      label.style.top = it.label[1] + 'px';
      label.style.width = (it.label[2] - it.label[0]) + 'px';
      label.style.height = (it.label[3] - it.label[1]) + 'px';
      box.appendChild(label);
      out.label = label;
      out.word = function(code) {
        label.textContent = code ? t('app_escape_' + code) : '';
        label.classList.toggle('cl-escapa-letrero-largo', label.textContent.length > 5);
      };
      out.word(it.word);
    }
    return out;
  }

  /**
   * The effect of a verb of the creature on the painting, towards the points the climb gives (the last, where the ball
   * hides): a trail of its smell, the round of the lens, the nose along the thread, a warm light, or rings that call.
   *
   * @param {HTMLElement} box
   * @param {HTMLElement} pet The creature.
   * @param {string} verb sniff, look, track, light or call.
   * @param {number[][]} points
   * @param {boolean} walk The creature walks along the points (the thread of the Bosque).
   * @return {Promise}
   */
  function escapeVerb(box, pet, verb, points, walk) {
    var from = [parseFloat(pet.style.left) + 55, parseFloat(pet.style.top) + 70];
    var pts = [from].concat(points || []);
    var sounds = {sniff: 'sniff', look: 'look', track: 'sniff', light: 'chime', call: 'lago.llamada'};
    if (!T.fx.sound(sounds[verb] || 'tap')) {
      T.fx.sound('tap');
    }
    var fx = document.createElement('div');
    fx.className = 'cl-pieza cl-escapa-verbo cl-escapa-' + verb;
    box.appendChild(fx);
    if (verb === 'light' || verb === 'call') {
      // From the creature: a warm light that grows, or rings that go out.
      fx.style.left = (from[0] - 160) + 'px';
      fx.style.top = (from[1] - 160) + 'px';
      return wait(still ? 300 : 2200).then(function() {
        fx.remove();
      });
    }
    // A dotted way of smell (or the nose on the thread) to the points, the lens at the end of it.
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 1440 810');
    svg.setAttribute('class', 'cl-escapa-rastro');
    var line = document.createElementNS(NS, 'polyline');
    line.setAttribute('points', pts.map(function(q) {
      return q[0] + ',' + q[1];
    }).join(' '));
    svg.appendChild(line);
    fx.appendChild(svg);
    var end = pts[pts.length - 1];
    if (verb === 'look') {
      var lens = document.createElement('span');
      lens.className = 'cl-escapa-lupa';
      lens.style.left = (end[0] - 60) + 'px';
      lens.style.top = (end[1] - 60) + 'px';
      fx.appendChild(lens);
    }
    var walking = Promise.resolve();
    if (walk && !still && points && points.length > 1) {
      // It goes along the thread with its nose, then waits at the end.
      walking = points.reduce(function(p, q) {
        return p.then(function() {
          pet.style.left = (q[0] - 55) + 'px';
          pet.style.top = (q[1] - 100) + 'px';
          return wait(260);
        });
      }, Promise.resolve());
    }
    return walking.then(function() {
      return wait(still ? 300 : 1800);
    }).then(function() {
      fx.remove();
    });
  }

  /**
   * The escape (escapadas.md, §4 and §5), in the place by day: what he messed up in sight, and only a tail of wool where
   * the ball hides. The creature (or, in the Torre, a stone of the verbs) uses its verb; the ball peeps out and the mess
   * is undone; touched, he says caught and rolls away, back to the basket. Anything else touched: «¡Frío, frío!», once.
   * The server notes it, the notebook writes its line, and the valley comes back without the thread.
   *
   * @param {string} place The code of the place.
   * @param {Object} E Its escape block.
   */
  function escapade(place, E) {
    playing = true;
    subtitle('', '');
    var common = state.climb.escapes || {};
    var stage = document.createElement('div');
    stage.className = 'op-claro cl-escapa';
    app.appendChild(stage);
    var box = paintingBox(stage).box;
    var flags = state.flags || [];
    var level = flags.indexOf('cumbre.mirador') >= 0 ? 3 : flags.indexOf('ladera.escalones') >= 0 ? 2 : 1;
    (E.painting || []).forEach(function(key, i) {
      var k = key === 'oak' ? 'layer.claro-orilla.roble.' + level : key;
      if (i === 0 || T.artUrl([k])) {
        inBox(box, k, [0, 0, 1440, 810], /\.luz$/.test(k) ? 'cl-luz cl-encendida' : '');
      }
    });
    var airs = {claro: ['day', 'claro'], biblioteca: ['night', 'biblioteca'], bosque: ['night', 'bosque'],
      jardin: ['day', 'jardin'], lago: ['night', 'lago-noche'], torre: ['day', 'torre-azotea']};
    T.fx.ambient.apply(T.fx, airs[place] || ['day', place]);
    var mess = [];
    var under = (E.mess || []).filter(function(it) {
      return !it.over && !(it.art && !it.layer);
    });
    var over = (E.mess || []).filter(function(it) {
      return under.indexOf(it) < 0;
    });
    under.forEach(function(it) {
      mess.push({it: it, p: escapePiece(box, it)});
    });
    // The ball hidden: under the front of its hiding place, only its tail peeping out over the edge.
    var ballSheet = T.library && T.library.sheet && T.artUrl(['spr.torre.ovillo']) ?
      T.library.sheet(box, 'spr.torre.ovillo', 0.5, still, 'button') : null;
    var ball = ballSheet ? ballSheet.el : figure(box, 'cl-pieza', 'figure.embrollo', 'button');
    ball.classList.add('cl-escapa-ovillo');
    ball.setAttribute('aria-label', t('app_escape_ball'));
    ball.disabled = true;
    if (ballSheet) {
      ballSheet.at(E.ball[0], E.ball[1]);
      ballSheet.play('duerme');
    } else {
      ball.style.left = (E.ball[0] - 30) + 'px';
      ball.style.top = (E.ball[1] - 60) + 'px';
      ball.style.width = '60px';
    }
    var tail = E.tail && T.library && T.library.sheet && T.artUrl(['spr.escapa.cabo']) ?
      T.library.sheet(box, 'spr.escapa.cabo', 0.5, still) : null;
    if (tail) {
      tail.at(E.tail[0], E.tail[1]);
      tail.play('asoma');
    }
    var front = E.front && T.artUrl([E.front]) ? inBox(box, E.front, [0, 0, 1440, 810], 'cl-escapa-frente') : null;
    over.forEach(function(it) {
      mess.push({it: it, p: escapePiece(box, it)});
    });
    // The druid, the hero and the creature, on the free ground of the place.
    var P = PLACES.filter(function(x) {
      return x.key === place;
    })[0];
    var B = P ? state.climb[P.block] || {} : {};
    var d = E.druid || B.druid || [420, 790];
    var druid = figure(box, 'cl-pieza cl-druida bi-entra', 'figure.druida-mayor');
    druid.style.left = (d[0] - 60) + 'px';
    druid.style.top = (d[1] - 170) + 'px';
    druid.style.height = '170px';
    var heroPic = heroPicture();
    if (heroPic) {
      var hero = document.createElement('img');
      var h = E.hero || B.hero || [120, 790];
      hero.className = 'cl-pieza bi-heroe bi-entra';
      hero.alt = '';
      hero.src = heroPic;
      // As tall as the hero in the scenes in 3D, as in the places, and never so near the left edge that a squarer
      // screen cuts it.
      hero.style.left = (Math.max(h[0], 165) - 216 * 0.43) + 'px';
      hero.style.top = (h[1] - 216) + 'px';
      hero.style.height = '216px';
      box.appendChild(hero);
    }
    var c = E.creature || B.creature || [270, 790];
    var look = petLook();
    var pet = document.createElement('button');
    pet.type = 'button';
    pet.className = 'cl-pieza cl-escapa-criatura bi-entra';
    pet.setAttribute('aria-label', t('app_escape_creature'));
    pet.style.left = (c[0] - 55) + 'px';
    pet.style.top = (c[1] - 110) + 'px';
    pet.innerHTML = '<img src="' + esc(look.url) + '" alt="">';
    pet.querySelector('img').style.filter = look.filter;
    box.appendChild(pet);
    if (!T.fx.sound('escapa.lio')) {
      T.fx.sound('giggle');
    }
    var found = false;
    var coldSaid = false;
    var cold = function() {
      if (!found && !coldSaid && common.cold) {
        coldSaid = true;
        say(common.cold);
      }
    };
    mess.forEach(function(m) {
      if (m.p && m.p.el && !m.it.layer) {
        m.p.el.classList.add('cl-escapa-toca');
        m.p.el.addEventListener('click', cold);
      }
    });
    [druid].forEach(function(el) {
      el.addEventListener('click', cold);
    });
    var stopNudge = function() {
      return null;
    };
    var hand = null;
    var pointAt = function(el, at) {
      hand = document.createElement('span');
      hand.className = 'cl-pieza op-mano cl-escapa-mano';
      hand.innerHTML = HAND;
      hand.style.left = (at ? at[0] - 6 : parseFloat(el.style.left) + 60) + 'px';
      hand.style.top = (at ? at[1] - 10 : parseFloat(el.style.top) + 70) + 'px';
      box.appendChild(hand);
    };
    var reveal = function() {
      found = true;
      stopNudge();
      if (hand) {
        hand.remove();
      }
      if (!T.fx.sound('escapa.pillado')) {
        T.fx.sound('giggle');
      }
      // The mess undone: the labels change, what was out of its place goes, what is in its place comes.
      mess.forEach(function(m) {
        if (!m.p) {
          return;
        }
        if (m.p.word && m.it.fixed) {
          m.p.word(m.it.fixed);
        } else if (m.it.away && m.p.sheet) {
          m.p.sheet.play('vuela');
          m.p.el.classList.add('cl-escapa-vuela');
        } else {
          m.p.el.classList.add('cl-escapa-se-va');
        }
      });
      (E.fixed || []).forEach(function(it) {
        var p = escapePiece(box, it);
        if (p && p.el) {
          p.el.classList.add('cl-escapa-llega');
        }
      });
      if (tail) {
        tail.el.remove();
      }
      if (front) {
        front.classList.add('cl-escapa-abierto');
      }
      ball.classList.add('cl-escapa-fuera');
      if (ballSheet) {
        ballSheet.play('asoma');
      }
      ball.disabled = false;
      return chain([E.fix]).then(function() {
        if (!still && document.body.contains(ball)) {
          pointAt(ball, E.ball);
        }
      });
    };
    var verbDone = false;
    var useVerb = function(verb) {
      if (verbDone) {
        return;
      }
      verbDone = true;
      pet.disabled = true;
      stopNudge();
      if (hand) {
        hand.remove();
        hand = null;
      }
      escapeVerb(box, pet, verb, E.points, !!E.walk).then(reveal);
    };
    var verbs = null;
    if (E.verb === 'stones' && window.CL && window.CL.verbos) {
      // In the Torre, the child chooses the verb on the stones: the right one finds him; another, the creature does it
      // too and the frog shakes its head.
      var frog = mess[0] && mess[0].p ? mess[0].p.el : null;
      var stones = Object.keys((state.climb.tower || {}).verbs || {}).map(function(id) {
        var st = state.climb.tower.verbs[id];
        return {id: id, signo: st.sign, nombre: t('app_escape_stone_' + id), at: st.at};
      });
      verbs = window.CL.verbos(box, {piedras: stones.length ? stones : undefined, dibujo: function(id) {
        var st = ((state.climb.tower || {}).verbs || {})[id] || {};
        return st.sign ? T.artUrl(['thing.torre.piedra.' + st.sign]) || '' : '';
      }, alTocar: function(id) {
        if (verbDone) {
          return;
        }
        if (id === (E.proof || 'look')) {
          verbs.marca(id, 'bien');
          verbs.activa(false);
          useVerb(id);
        } else {
          verbs.marca(id, 'mal');
          if (frog) {
            frog.classList.remove('cl-escapa-niega');
            void frog.offsetWidth;
            frog.classList.add('cl-escapa-niega');
          }
        }
      }});
      verbs.coloca(function(x, y) {
        return [x, y, 1];
      });
      pet.disabled = true;
    } else {
      pet.onclick = function() {
        useVerb(E.verb);
      };
    }
    var caught = new Promise(function(done) {
      ball.onclick = function() {
        if (!found || ball.disabled) {
          return;
        }
        ball.disabled = true;
        if (hand) {
          hand.remove();
        }
        done();
      };
    });
    say(E.say).then(function() {
      subtitle('', '');
      if (!found && !verbDone) {
        // If nothing is touched, the hand points at the creature (or at the stones).
        var target = verbs && verbs.boton ? verbs.boton(E.proof || 'look') : pet;
        if (!still && target && target.style && target.style.left) {
          pointAt(target);
        } else if (!still) {
          pointAt(pet);
        }
      }
    });
    caught.then(function() {
      if (verbs) {
        verbs.quita();
      }
      return chain([common.catch]);
    }).then(function() {
      // He rolls away along his way out, back to the basket of the Torre.
      if (ballSheet) {
        ballSheet.play('rueda');
      }
      var roll = E.roll || [];
      return roll.reduce(function(p, q) {
        return p.then(function() {
          if (ballSheet) {
            ballSheet.at(q[0], q[1]);
          } else {
            ball.style.left = (q[0] - 30) + 'px';
            ball.style.top = (q[1] - 60) + 'px';
          }
          return wait(still ? 0 : 280);
        });
      }, Promise.resolve());
    }).then(function() {
      ball.remove();
      return call('climb_act', {action: 'escape', chapter: place});
    }).then(function() {
      return escapeNotebook(stage, place);
    }).then(function() {
      stage.remove();
      playing = false;
      path();
    }).catch(function(e) {
      stage.remove();
      playing = false;
      failed(e);
      path();
    });
  }

  /**
   * The page of the notebook of the place with the escapes caught there (escapadas.md, §6): the new line written in
   * pencil; «Seguir» closes it.
   *
   * @param {HTMLElement} stage
   * @param {string} place
   * @return {Promise}
   */
  function escapeNotebook(stage, place) {
    var CL = window.CL || {};
    var e = state.escape || {};
    if (!CL.cuaderno || !CL.cuaderno.diario || !(e.log || []).length) {
      return Promise.resolve();
    }
    var marco = document.createElement('div');
    marco.className = 'cl-marco';
    stage.appendChild(marco);
    var list = function(prefix, codes) {
      var out = {};
      codes.forEach(function(k) {
        out[k] = t(prefix + k);
      });
      return out;
    };
    var places = ['claro', 'biblioteca', 'bosque', 'jardin', 'lago', 'torre'];
    var page = CL.cuaderno.diario(marco, {lugar: place, lineas: e.log, nueva: true, dibujos: pencil, textos: {
      frase: t('app_escape_line'),
      dias: t('app_escape_days').split(','),
      lios: list('app_escape_mess_', places),
      verbos: list('app_escape_verb_', ['sniff', 'look', 'track', 'light', 'call']),
      lugares: list('app_escape_place_', places),
      pagina: t('app_escape_page'),
      antes: t('app_escape_before'),
      despues: t('app_escape_after'),
      seguir: t('app_adventure_go_on')
    }});
    // While it is open, the counter and the way out step aside, as over a postcard: at 1024 they covered its title (the
    // blind player of the fourth whole path).
    document.body.classList.add('pl-con-diario');
    var closed = function() {
      document.body.classList.remove('pl-con-diario');
      marco.remove();
    };
    return Promise.resolve(page.abre()).then(function() {
      return page.cierra && page.cierra();
    }).then(closed, function(err) {
      closed();
      throw err;
    });
  }

  /** @var {string|null} A place done the child unfolded by touching its stone (claro); null: the place of now. */
  var unfolded = null;
  /** @var {number[]|null} Where the stones of the place just unfolded come out from, once. */
  var unfoldFrom = null;

  /**
   * The places folded on the path: one stone for each place the child has been in but the one shown, with a double ring,
   * its name in the letters of the titles and a little light when something of it is still open. Touched, the stones of
   * the place shown go into its own stone and the place touched unfolds; the place of now, touched, comes back. Where the
   * stone of now is in a place folded, the hand that points at it points at that place.
   *
   * @param {Object} v The valley (map).
   * @param {Object} folds Of each place: at, name, sign.
   * @param {string} here The place of now.
   * @param {string} shown The place unfolded.
   * @param {Element[]} drawn Its stones, names and branches.
   * @param {string|null} hidden The place folded that holds the stone of now.
   * @param {Function} placeOf The place of a step.
   * @param {Function} open Whether a quest is open.
   */
  function folded(v, folds, here, shown, drawn, hidden, placeOf, open) {
    Object.keys(folds).forEach(function(place) {
      var f = folds[place];
      if (!f || place === shown) {
        return;
      }
      var pending = state.scenes.some(function(x) {
        return placeOf(x) === place && x.quest && !x.done && open(x);
      });
      var stone = window.CL.camino.lugar(v.map, {x: f.at[0], y: f.at[1], signo: f.sign, nombre: f.name, lado: f.side || '',
        pendiente: pending, estadoTexto: t(place === here ? 'app_climb_place_back' : 'app_climb_place_open') +
        (pending ? ', ' + t('app_climb_place_pending') : '')});
      stone.dataset.place = place;
      stone.onclick = function() {
        if (playing) {
          return;
        }
        stopPath();
        clearTimeout(pointing);
        stone.setAttribute('aria-expanded', 'true');
        window.CL.camino.pliega(v.map, drawn, (folds[shown] || f).at).then(function() {
          unfolded = place === here ? null : place;
          unfoldFrom = f.at;
          path();
        });
      };
      if (place === hidden) {
        clearTimeout(pointing);
        pointing = setTimeout(function() {
          if (stone.isConnected && !playing) {
            var hand = document.createElement('span');
            hand.className = 'pl-marca op-mano pl-mano-piedra';
            hand.innerHTML = HAND;
            v.map.appendChild(at(hand, [f.at[0] + 30, f.at[1] + 20]));
          }
        }, 8000);
      }
    });
  }

  /** @var {number} The hand that points at the stone of now, if nothing is touched. */
  var pointing = 0;
  /** @var {boolean} The branch of the slope and the crest was drawn already on this page (it draws itself once). */
  var branchDrawn = false;
  /** @var {boolean} The branch of the wood and the wind, the same. */
  var branch2Drawn = false;
  /** @var {Object} The branch of the quests of each place, the same (by the key of the place). */
  var branchesDrawn = {};
  /** @var {boolean} A moment of the Library goes on (its arrival, the passage, its lantern): the path keeps quiet. */
  var libraryBusy = false;

  /**
   * The session of a step of the place: 1, or 2 for those that come out once its lantern is lit (`session` of the scene).
   *
   * @param {Object} s
   * @return {number}
   */
  function session(s) {
    return s.session || 1;
  }

  /**
   * Whether the steps of the second session that oblige are all done (and there is one).
   *
   * @return {boolean}
   */
  function secondDone() {
    var second = state.scenes.filter(function(x) {
      return session(x) > 1 && !x.quest;
    });
    return second.length > 0 && second.every(function(x) {
      return x.done;
    });
  }
  /** @var {boolean} What to do on the path was said (once a page, back from the first scene). */
  var pathSaid = false;
  /** @var {Function} Stops the second form of the path's line. */
  var stopPath = function() {
    return null;
  };

  /** @var {number} The Embrollo peeping out of the tower now and then, while the path is in sight. */
  var peeping = 0;

  /**
   * The valley answers what is touched: each sleeping place of the path shakes its glow and sounds (its own sound
   * where the pack brings it); the little living things of the valley come by now and then, and the Embrollo peeps
   * out of the tower and laughs. Nothing of this opens anything: it is the world, alive.
   *
   * @param {Object} v The valley.
   */
  function awake(v) {
    var c = state.climb.valley || {};
    var places = ['biblioteca', 'bosque', 'jardin', 'lago', 'torre'];
    (c.lanterns || []).forEach(function(xy, i) {
      // The first is the clearing; the next one has its own mark (it speaks).
      if (i === 0 || i <= lit()) {
        return;
      }
      var b = mark(v.map, 'pl-dormido', xy, t('app_climb_asleep'));
      b.onclick = function() {
        b.classList.remove('tiembla');
        void b.offsetWidth;
        b.classList.add('tiembla');
        if (!T.fx.sound('place.' + (places[i - 1] || ''))) {
          T.fx.sound(i === places.length ? 'giggle' : 'tap');
        }
      };
    });
    if (T.critters) {
      T.critters.start([25, 55]);
    }
    clearInterval(peeping);
    if (!still) {
      peeping = setInterval(function() {
        var tower = (c.lanterns || [])[5] || c.beacon;
        if (!tower || !document.querySelector('.pl-mapa') || document.body.classList.contains('stage-open') ||
            document.body.classList.contains('pl-en-campa')) {
          return;
        }
        var ball = figure(v.map, 'pl-marca pl-asoma', 'figure.embrollo');
        at(ball, [tower[0] - 40, tower[1] - 120]);
        T.fx.sound('giggle');
        setTimeout(function() {
          ball.remove();
        }, 2600);
      }, 40000);
    }
  }

  /**
   * A step of the place: its scene, played in its place; back on the path when it closes.
   *
   * @param {Object} s
   */
  function play(s) {
    if (playing) {
      return;
    }
    playing = true;
    stopPath();
    clearTimeout(pointing);
    // What the path was saying does not stay under the scene.
    subtitle('', '');
    T.api('get_world', {courseid: cfg.courseid}).catch(function() {
      return null;
    }).then(function(w) {
      comfort(w);
      // A scene played again once the Embrollo is in his basket: without his lines (not a duel: that one is its lantern).
      var caught = s.done && !/duelo/.test(s.code) && (state.marks || []).indexOf('torfinale') >= 0;
      T.playScene({sceneid: s.id, world: world, bare: true, caught: caught, onclose: function() {
        // Until the path comes back as it is now, its stones wait: the stone of the scene just played is still the one
        // of now, and a quick touch would play it again.
        call('get_climb').then(function() {
          playing = false;
          // The crest won, in the Claro: the lookout, with its secret, before the path.
          var crest = /cumbre/.test(s.code) && claro() && state.scenes.some(function(x) {
            return x.code === s.code && x.done;
          });
          // Won the first play of a place (the Library's big room, the Bosque's wood), the passage to its duel.
          var P = placeOfStep(s);
          var pass = blockOf(P).passage || {};
          var room = P && s.code === (pass.after || (blockOf(P).jumble || {}).scene);
          var duel = P ? placeStep(P, pass.scene || '') : null;
          var through = room && placeStep(P, s.code).done && duel && !duel.done;
          libraryBusy = libraryBusy || through;
          path();
          if (through) {
            // Won the big room, through the arch, without words, to the duel; in the Bosque, the tangle opens.
            // In the Bosque, «Otra» there is another night in the wood first (the passage comes again after it).
            T[P.mod].passage(kit(P)).then(function(chosen) {
              libraryBusy = false;
              play(chosen === 'again' ? s : duel);
            });
          } else if (crest) {
            lookout();
          } else if (claro() && session(s) > 1 && secondDone() && (state.marks || []).indexOf('surprise2') < 0 &&
              state.climb.postcard2) {
            // The second day ends as the first, with the postcard of what was found today; before it, the hummingbird
            // leads the creature to the door of the Library.
            guide().then(function() {
              postcardClaro(true);
            });
          }
        }, function(e) {
          playing = false;
          failed(e);
        });
      }});
    }).catch(function(e) {
      playing = false;
      failed(e);
    });
  }

  /**
   * What the student's world says of how they play, kept for the page: the adaptations their teacher set (bigger
   * letters, no movement, quiet…) and the sound of the course.
   *
   * @param {Object|null} w The world (get_world), or null if it did not come.
   */
  function comfort(w) {
    world = w || world;
    var member = world.character && world.character.member;
    T.adapt(member ? member.adapt : []);
    if (T.adapted.still) {
      still = true;
    }
    if (T.fx) {
      T.fx.quiet(!!world.quiet || !!T.adapted.quiet);
    }
  }

  /**
   * Something did not come from the server (no network, a session that ended): said, and the page can go on.
   *
   * @param {Error} e
   */
  function failed(e) {
    if (T.toast) {
      T.toast(esc((e && e.message) || t('app_error')), true);
    }
  }

  /**
   * The lantern of the place lights: the light of the nest goes up its post, its layer of the valley comes in, the
   * creature learns its sense, and the gems of the day fly to the bag and are counted.
   *
   * @param {Object} v The valley.
   */
  function lantern(v) {
    var says = state.climb.lantern || {};
    call('climb_act', {action: 'light'}).then(function() {
      layer(v.map, 0, true);
      var glow = v.map.querySelector('.pl-lugar');
      if (glow) {
        glow.remove();
      }
      T.fx.sound('lantern');
      // The first lantern lit: the party of the day (the fanfare of the pack, where it brings one).
      T.fx.sound('fanfare.lantern');
      T.fx.confetti();
      T.fx.sparkles();
      counter(lit());
      return chain(says.say);
    }).then(function() {
      return gems();
    }).then(function() {
      path();
    }, function(e) {
      failed(e);
      path();
    });
  }

  /**
   * The gems of the day: what the Embrollo dropped, the light of the lantern and the shine of the find, counted into the
   * bag. Only here and at the camp are they seen.
   *
   * @return {Promise}
   */
  function gems(place) {
    var says = place ? {} : state.climb.gems || {};
    // Of a place (the Library): its own steps and its lantern; else all of them, with the first lantern.
    var from = state.scenes.reduce(function(n, s) {
      return n + (!place || s.chapter === place.chapter ? s.gems : 0);
    }, 0) + ((place ? (state.lanterns || []).indexOf(place.chapter) >= 0 : state.paid) ?
      ((state.climb.gems || {}).from || {}).lantern || 0 : 0);
    var bag = document.createElement('div');
    bag.className = 'pl-bolsa-dia';
    bag.setAttribute('role', 'status');
    // The bag counts up from what it had to what it has: never down (the blind player of the second whole path saw
    // the day's 7 after a bag of 40, and thought he had lost them).
    var total = Math.max(from, state.gems | 0);
    var n = total - from;
    bag.innerHTML = '<span class="pl-bolsa-gema">' + SVG.gem + '</span><b>' + n + '</b>';
    document.body.appendChild(bag);
    var shown = bag.querySelector('b');
    return new Promise(function(done) {
      var step = function() {
        if (n < total) {
          n++;
          shown.textContent = String(n);
          bag.classList.remove('pl-late');
          void bag.offsetWidth;
          bag.classList.add('pl-late');
          T.fx.sound('coin');
          setTimeout(step, still ? 0 : 160);
          return;
        }
        // What there is in the bag, the same as at the camp.
        shown.textContent = String(total);
        chain(says.say).then(function() {
          setTimeout(function() {
            bag.remove();
            done();
          }, still ? 0 : 1200);
        });
      };
      setTimeout(step, still ? 0 : 400);
    });
  }

  /** @var {Object} The paints of the market, the colour of each pot and how it looks on the drawn creature. */
  var POTS = {
    'paint-gold': {pot: '#f2b632', filter: 'hue-rotate(17deg) saturate(1.6) brightness(1.18)'},
    'paint-night': {pot: '#2f4f86', filter: 'hue-rotate(190deg) saturate(.9) brightness(.75)'},
    'paint-snow': {pot: '#e9eef3', filter: 'grayscale(.92) brightness(1.25)'},
    'paint-ember': {pot: '#e0613f', filter: 'hue-rotate(-22deg) saturate(1.6) brightness(1.05)'},
    'paint-moss': {pot: '#5f8f3e', filter: 'hue-rotate(75deg) saturate(.9) brightness(.92)'},
    'paint-coral': {pot: '#f07b86', filter: 'hue-rotate(-38deg) saturate(1.2) brightness(1.15)'}
  };

  /**
   * The child's creature as the scenes draw it: its picture by its branch (its coat; the fur one while it has none), in
   * the pose asked if the packs bring it, and its colour as a filter of the page: its paint if it wears one, else the
   * turn of its hue.
   *
   * @param {string} [pose] sniff, lupa…
   * @return {Object} keys (of its picture, in order), url and filter.
   */
  function petLook(pose) {
    var c = state.creature || {};
    var coat = c.coat && c.coat !== 'none' ? c.coat : 'fur';
    var keys = (pose ? ['creature.2.' + coat + '.' + pose] : []).concat(['creature.2.' + coat],
      pose ? ['creature.2.fur.' + pose] : [], ['creature.2.fur', 'creature.2']);
    var paint = (POTS[c.paint] || {}).filter;
    return {keys: keys, url: T.artUrl(keys) || '', filter: paint || (c.hue ? 'hue-rotate(' + c.hue + 'deg)' : 'none')};
  }

  /** @var {Array} The skins of the camp, by the tone of the pictures of the heroes (t1, t2, t3). */
  var TONES = [['t1', 0], ['t2', 2], ['t3', 4]];

  /**
   * The picture of the student's hero: its role, its figure and, if chosen, its tone.
   *
   * @param {string} [form]
   * @param {string} [tone]
   * @return {string}
   */
  function heroPicture(form, tone) {
    var h = state.hero || {};
    return T.artUrl(heroKeys(h.role, form || h.nameform, tone || toneOf(h.skin))) || '';
  }

  /**
   * The keys of the picture of a hero, best first: the still of its model in 3D (the one that plays in the places, so
   * what is chosen is what plays), in its tone or its own; else the drawing of before.
   *
   * @param {string} role
   * @param {string} form m or f.
   * @param {string} [tone] t1, t2 or t3.
   * @return {string[]}
   */
  function heroKeys(role, form, tone) {
    var climb = 'character.climb.' + role + '.' + form;
    var drawn = 'character.storyheroes.' + role + '.' + form + '.1';
    return (tone ? [climb + '.' + tone] : []).concat([climb]).concat(tone ? [drawn + '.' + tone] : []).concat([drawn]);
  }

  /**
   * The tone of the pictures for a skin of the game.
   *
   * @param {string} skin
   * @return {string}
   */
  function toneOf(skin) {
    var i = (T.SKINS || []).indexOf(skin);
    return i < 0 ? '' : 't' + (i < 2 ? 1 : i < 4 ? 2 : 3);
  }

  /**
   * The camp, by the clearing once its lantern is lit: the hero (figure and skin, free), the creature (named if wanted,
   * painted with gems), the pots of paint, the bag of gems, and the eight things of the Nest at the edge, that the
   * creature sniffs with the sense it learnt. Leaving it, the postcard.
   */
  function campsite() {
    var says = state.climb.camp || {};
    try {
      // The gems seen at the camp: its sign on the map waits for new ones.
      window.localStorage.setItem('tesape-camp-x-' + (cfg.userid || 0), String(state.gems || 0));
    } catch (e) {
      // Nothing kept: the sign stays.
    }
    // What the path was saying stops: the camp speaks now.
    stopPath();
    clearTimeout(pointing);
    var trying = '';
    document.body.classList.add('pl-en-campa');
    app.innerHTML = '';
    var bg = document.createElement('div');
    bg.className = 'pl-campa-fondo pl-noche';
    bg.style.backgroundImage = 'url("' + (T.artUrl(['scene.campamento', 'scene.claro-abierto']) || '') + '")';
    app.appendChild(bg);
    var bag = document.createElement('div');
    bag.className = 'pl-bolsa';
    bag.setAttribute('role', 'status');
    bag.innerHTML = SVG.gem + '<b></b>';
    app.appendChild(bag);
    var main = document.createElement('main');
    main.className = 'pl-campa';
    var pot = function(colour) {
      return '<svg viewBox="0 0 64 72" aria-hidden="true"><ellipse cx="32" cy="14" rx="22" ry="7" fill="#8a6a45"/>' +
        '<path d="M10 14v44c0 6 10 10 22 10s22-4 22-10V14" fill="#a7835a"/><path d="M10 14c0 5 10 8 22 8s22-3 22-8" fill="' +
        colour + '"/><path d="M14 22c2 1 4 9 5 16" stroke="' + colour + '" stroke-width="5" stroke-linecap="round" ' +
        'fill="none"/><rect x="18" y="34" width="28" height="14" rx="4" fill="#f3ead4" opacity=".85"/><circle cx="32" ' +
        'cy="41" r="4.5" fill="' + colour + '"/></svg>';
    };
    var nose = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" ' +
      'stroke-linejoin="round" aria-hidden="true"><path d="M12.5 4c0 6-2 10-4.5 13-2 2.6-.6 6 2.8 5.6"/><path d="M19.5 4c0 6 ' +
      '2 10 4.5 13 2 2.6.6 6-2.8 5.6"/><path d="M13.5 22c1.4 1.5 3.6 1.5 5 0"/><circle cx="12.3" cy="20.3" r="1.3" ' +
      'fill="currentColor" stroke="none"/><circle cx="19.7" cy="20.3" r="1.3" fill="currentColor" stroke="none"/></svg>';
    // The hero, its figure and its skin: what changes when one is touched, drawn again alone (the camp stays).
    var heroHtml = function() {
      var h = state.hero || {};
      return '<img src="' + esc(heroPicture()) + '" alt=""><p class="pl-heroe-titulo">' + esc(t('app_climb_hero')) + '</p>' +
      '<div class="pl-opciones">' + ['m', 'f'].map(function(form) {
        return '<button type="button" class="pl-op figura" data-form="' + form + '" aria-pressed="' + (h.nameform === form) +
          '" aria-label="' + esc(t('app_climb_figure_' + form)) + '"><img src="' + esc(heroPicture(form)) + '" alt=""></button>';
      }).join('') + '</div><div class="pl-opciones">' + TONES.filter(function(tone) {
        return T.artUrl(['character.climb.' + h.role + '.' + h.nameform + '.' + tone[0],
          'character.storyheroes.' + h.role + '.' + h.nameform + '.1.' + tone[0]]);
      }).map(function(tone) {
        var skin = (T.SKINS || [])[tone[1] + 1] || '';
        return '<button type="button" class="pl-op piel" data-skin="' + esc(skin) + '" aria-pressed="' +
          (toneOf(h.skin) === tone[0]) + '" aria-label="' + esc(t('app_climb_skin_' + tone[0])) + '"><i style="background:' +
          esc(skin) + '"></i></button>';
      }).join('') + '</div>';
    };
    main.innerHTML = '<section class="pl-heroe" aria-label="' + esc(t('app_climb_hero')) + '">' + heroHtml() + '</section>' +
      '<section class="pl-criatura" aria-label="' + esc(t('app_climb_creature')) + '">' +
      '<button type="button" class="pl-criatura-boton" aria-label="' + esc(t('app_climb_name_it')) + '"><img src="' +
      esc(petLook().url) + '" alt=""></button><span class="pl-nombre"></span></section>' +
      '<section class="pl-pinturas" aria-label="' + esc(t('app_climb_paints')) + '"><div class="pl-estante">' +
      Object.keys(POTS).map(function(code) {
        return '<button type="button" class="pl-bote" data-code="' + code + '" aria-pressed="false" aria-label="' +
          esc(t('app_climb_' + code.replace('-', '_'))) + '">' + pot(POTS[code].pot) + '</button>';
      }).join('') + '</div><span class="pl-precio">' + SVG.gem + esc(t('app_climb_each', (says.paint || {}).price || 10)) +
      '</span><button type="button" class="btn btn-main pl-pintarla" hidden>' + esc(t('app_climb_paint_it')) + '</button>' +
      '</section><div class="pl-borde"><button type="button" class="pl-olfato" aria-label="' + esc(t('app_climb_sniff')) +
      '"><img src="' + esc(cfg.wwwroot + '/local/oksigeniatesape/app/scent.svg') + '" alt="">' + nose + '</button>' +
      '<div class="pl-cosas" aria-label="' + esc(t('app_climb_things')) + '"></div><button type="button" ' +
      'class="btn btn-soft pl-salir">' + esc(t('app_climb_leave')) + '</button></div>';
    app.appendChild(main);
    var naming = document.createElement('div');
    naming.className = 'pl-nombrar';
    naming.hidden = true;
    // The names offered (one touch gives it), and the student's own where the course lets them: it waits for a
    // teacher, as anywhere in the game.
    naming.innerHTML = '<div class="pl-nombrar-caja" role="dialog" aria-labelledby="pl-nombrar-titulo"><p id="pl-nombrar-titulo">' +
      esc(((says.name || {}).ask || [])[1] || '') + '</p><div class="pl-nombres"></div>' + (state.creature.own ?
      '<form class="pl-propio"><input id="pl-nombre-campo" maxlength="20" autocomplete="off" aria-label="' +
      esc(t('app_climb_name_own')) + '" placeholder="' + esc(t('app_climb_name_own')) + '"><button class="btn btn-main">' +
      esc(t('app_climb_give_it')) + '</button></form><p class="pl-espera" hidden>' + esc(t('app_climb_name_waiting')) +
      '</p>' : '') + '<div class="botones"><button type="button" class="btn btn-soft" data-cerrar>' +
      esc(t('app_climb_not_now')) + '</button></div></div>';
    app.appendChild(naming);
    var creature = main.querySelector('.pl-criatura-boton img');
    var paintIt = main.querySelector('.pl-pintarla');
    var show = function(spent) {
      bag.querySelector('b').textContent = String(state.gems);
      bag.setAttribute('aria-label', t('app_climb_gems', state.gems));
      if (spent) {
        bag.classList.remove('gasta');
        void bag.offsetWidth;
        bag.classList.add('gasta');
      }
      var name = main.querySelector('.pl-nombre');
      name.textContent = state.creature.name || (says.name || {}).default || '';
      name.classList.toggle('puesto', !!state.creature.name);
      var paint = (POTS[trying || state.creature.paint] || {}).filter || petLook().filter;
      if (creature.style.getPropertyValue('--paint') !== paint) {
        creature.style.setProperty('--paint', paint);
        // A shake, as if the paint went on: the creature answers.
        creature.classList.remove('pl-sacude');
        void creature.offsetWidth;
        creature.classList.add('pl-sacude');
      }
      main.querySelectorAll('.pl-bote').forEach(function(b) {
        b.setAttribute('aria-pressed', String(b.dataset.code === (trying || state.creature.paint)));
      });
    };
    // The pots: touching one tries it on the creature; «Paint it» spends the gems (or wears one it has).
    main.querySelectorAll('.pl-bote').forEach(function(b) {
      b.onclick = function() {
        trying = b.dataset.code;
        var have = state.paints.indexOf(trying) >= 0;
        paintIt.hidden = trying === state.creature.paint;
        paintIt.disabled = !have && state.gems < ((says.paint || {}).price || 10);
        show(false);
        say(says.say && says.say.paints).then(function() {
          subtitle('', '');
        });
      };
    });
    // A pot dragged to the creature tries it too, and the drag selects nothing (the blind player of the fourth whole
    // path dragged one onto it and the page got selected over the creature, in magenta).
    var dragged = null;
    main.querySelectorAll('.pl-bote').forEach(function(b) {
      b.addEventListener('pointerdown', function(e) {
        dragged = b;
        e.preventDefault();
      });
    });
    document.addEventListener('pointerup', function dropped(e) {
      if (!document.body.contains(main)) {
        document.removeEventListener('pointerup', dropped);
        return;
      }
      var from = dragged;
      dragged = null;
      var on = document.elementFromPoint(e.clientX, e.clientY);
      if (from && on && on.closest && on.closest('.pl-criatura-boton') && from.onclick) {
        from.onclick();
      }
    });
    paintIt.onclick = function() {
      var had = state.paints.indexOf(trying) >= 0;
      call('climb_act', {action: 'paint', code: trying}).then(function() {
        paintIt.hidden = true;
        trying = '';
        show(!had);
        T.fx.sound('coin');
        return say(says.say && says.say.painted);
      }).then(function() {
        subtitle('', '');
      }).catch(function(e) {
        failed(e);
        paintIt.disabled = true;
      });
    };
    // The hero: its figure and its skin, for free. Only the hero changes: the camp is not built again (nor its
    // welcome said again).
    var bindHero = function() {
      var again = function() {
        main.querySelector('.pl-heroe').innerHTML = heroHtml();
        bindHero();
      };
      main.querySelectorAll('.pl-op.figura').forEach(function(b) {
        b.onclick = function() {
          call('climb_act', {action: 'hero', role: state.hero.role, nameform: b.dataset.form}).then(again, failed);
        };
      });
      main.querySelectorAll('.pl-op.piel').forEach(function(b) {
        b.onclick = function() {
          call('climb_act', {action: 'skin', skin: b.dataset.skin}).then(again, failed);
        };
      });
    };
    bindHero();
    // The things at the edge, and the creature's nose: it sniffs them one after another.
    var things = main.querySelector('.pl-cosas');
    var sniffed = (((state.climb.postcard || {}).surprises) || {});
    Object.keys(sniffed).filter(function(id) {
      return id !== 'caracol';
    }).forEach(function(id) {
      var d = document.createElement('span');
      d.className = 'pl-cosa';
      d.dataset.id = id;
      d.dataset.alive = /^being\./.test(sniffed[id].art) ? '1' : '';
      d.setAttribute('role', 'img');
      d.setAttribute('aria-label', sniffed[id].name || sniffed[id].text.split(',')[0].replace(/^(el|la|los|las|the) /i, ''));
      d.innerHTML = '<img src="' + esc(T.artUrl([sniffed[id].art]) || '') + '" alt="">';
      things.appendChild(d);
    });
    // What its gesture means, said the first time it is made on the things the lantern names (the acorn, the crystal).
    var meant = {};
    ((state.climb.lantern || {}).sniff || []).forEach(function(s) {
      if (s.at && s.say) {
        meant[s.at] = s.say;
      }
    });
    main.querySelector('.pl-olfato').onclick = function() {
      var hand = main.querySelector('.pl-mano-nariz');
      if (hand) {
        hand.remove();
      }
      var all = things.querySelectorAll('.pl-cosa');
      all.forEach(function(d) {
        d.classList.remove('vivo', 'novivo');
      });
      var lines = [];
      all.forEach(function(d, i) {
        setTimeout(function() {
          d.classList.add(d.dataset.alive ? 'vivo' : 'novivo');
          T.fx.sound(d.dataset.alive ? 'chime' : 'tap');
        }, (still ? 0 : 450) * i);
        if (meant[d.dataset.id]) {
          lines.push(meant[d.dataset.id]);
          delete meant[d.dataset.id];
        }
      });
      chain(lines);
    };
    // The name, if the child wants one.
    var given = function() {
      naming.hidden = true;
      show(false);
      creature.classList.remove('pl-sacude');
      void creature.offsetWidth;
      creature.classList.add('pl-sacude');
      T.fx.sound('chime');
      // Somebody calls it by its name at last: written with the name, said with the voice of the line without it.
      var name = (state.creature || {}).name || '';
      if (name) {
        say(['druida-mayor', t('app_climb_name_hello', name), t('app_climb_name_hello_voice')]).then(function() {
          subtitle('', '');
        });
      }
    };
    main.querySelector('.pl-criatura-boton').onclick = function() {
      var list = naming.querySelector('.pl-nombres');
      list.innerHTML = (state.creature.names || []).map(function(n, i) {
        return '<button type="button" class="pl-nombre-op" data-i="' + i + '" aria-pressed="' + (n === state.creature.name) +
          '">' + esc(n) + '</button>';
      }).join('');
      list.querySelectorAll('.pl-nombre-op').forEach(function(b) {
        b.onclick = function() {
          call('climb_act', {action: 'name', option: Number(b.dataset.i)}).then(given, failed);
        };
      });
      naming.hidden = false;
      (list.querySelector('[aria-pressed="true"]') || list.querySelector('button') || naming.querySelector('[data-cerrar]')).focus();
      say((says.name || {}).ask).then(function() {
        subtitle('', '');
      });
    };
    var own = naming.querySelector('.pl-propio');
    if (own) {
      own.onsubmit = function(e) {
        e.preventDefault();
        call('climb_act', {action: 'name', option: -1, name: own.querySelector('input').value}).then(function() {
          // It waits for a teacher: said, and the creature keeps the name it had until then.
          naming.querySelector('.pl-espera').hidden = false;
          setTimeout(function() {
            naming.hidden = true;
            naming.querySelector('.pl-espera').hidden = true;
          }, 2600);
        }, failed);
      };
    }
    naming.querySelector('[data-cerrar]').onclick = function() {
      naming.hidden = true;
    };
    main.querySelector('.pl-salir').onclick = function() {
      document.body.classList.remove('pl-en-campa');
      // The postcard is made once, the first time out of the camp; then the camp opens onto the path.
      if ((state.marks || []).indexOf('surprise') >= 0) {
        path();
      } else {
        postcard();
      }
    };
    counter(lit());
    show(false);
    var first = !campSeen;
    campSeen = true;
    say(says.say && says.say.arrive).then(function() {
      // In the Claro, the gems were won on the first day and kept: they are counted here, the first time.
      if (claro() && (state.climb.gems || {}).later && (state.marks || []).indexOf('gemsshown') < 0) {
        note('gemsshown', 'yes');
        return gems();
      }
      return null;
    }).then(function() {
      // A pot touched meanwhile has its own line: this one waits for it.
      return new Promise(function(quiet) {
        T.fx.whenQuiet(quiet);
      });
    }).then(function() {
      if (!first || !(says.say || {}).sniff || !main.isConnected) {
        return null;
      }
      // The first time: what the nose does, with a drawn hand on it.
      var hand = document.createElement('span');
      hand.className = 'op-mano pl-mano-nariz';
      hand.innerHTML = HAND;
      main.querySelector('.pl-borde').appendChild(hand);
      return say(says.say.sniff);
    }).then(function() {
      subtitle('', '');
    });
  }

  /**
   * Loads a picture for the canvas (null if it does not come).
   *
   * @param {string} src
   * @return {Promise}
   */
  function picture(src) {
    return new Promise(function(done) {
      if (!src) {
        done(null);
        return;
      }
      var i = new Image();
      i.onload = function() {
        done(i);
      };
      i.onerror = function() {
        done(null);
      };
      i.src = src;
    });
  }

  /**
   * The postcard for home, on leaving the camp: «What surprised you most?» with the things of the day; one touch and
   * the postcard is drawn (the valley with the lantern lit, the hero, the creature with its paint sniffing what was
   * chosen, the stamp and the words in the child's voice) and can be saved as a picture. It is not said aloud: it is for
   * the adult to read. Closing it, the twenty seconds of the next place.
   */
  function postcard() {
    // The room of the next place, coming while the postcard is made: it is there, not black, when the postcard closes.
    [T.artUrl(['scene.biblioteca-estantes', 'scene.biblioteca']), T.artUrl(['thing.pan.moho'])].forEach(function(src) {
      if (src) {
        new Image().src = src;
      }
    });
    var card = state.climb.postcard || {};
    var surprises = claro() ? factsWon() : card.surprises || {};
    app.innerHTML = '';
    var bg = document.createElement('div');
    bg.className = 'pl-postal-fondo';
    bg.style.backgroundImage = 'url("' + (T.artUrl(['scene.campamento', 'scene.claro-abierto']) || '') + '")';
    app.appendChild(bg);
    var main = document.createElement('main');
    main.className = 'pl-postal';
    var ask = (card.say || [])[0] || [];
    // The heading is the question of the druid: its last sentence, in any language.
    var question = card.title || ((ask[1] || '').match(/[^.!?]*\?\s*$/) || [ask[1] || ''])[0].trim();
    main.innerHTML = '<section class="pl-elegir"><h1>' + esc(question) +
      '</h1><div class="pl-rejilla"></div></section><section class="pl-hecha" hidden><canvas role="img"></canvas>' +
      '<div class="pl-acciones"><a class="btn btn-main pl-guardar" download="' + esc(t('app_climb_postcard_file')) +
      '" href="#">' + esc(t('app_climb_postcard_save')) + '</a><button type="button" class="btn pl-otra">' +
      esc(t('app_climb_postcard_other')) + '</button><button type="button" class="btn btn-soft pl-cerrar">' +
      esc(t('app_climb_postcard_done')) + '</button></div></section>';
    app.appendChild(main);
    if (claro()) {
      postcardEnds(main);
    }
    var choose = main.querySelector('.pl-elegir');
    var made = main.querySelector('.pl-hecha');
    Object.keys(surprises).forEach(function(id) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pl-eleccion';
      b.dataset.id = id;
      // Its name, as the mission gives it; else the start of its line, without the article.
      b.innerHTML = '<img src="' + esc(T.artUrl([surprises[id].art]) || '') + '" alt=""><span>' +
        esc(surprises[id].name || surprises[id].text.split(',')[0].replace(/^(el|la|los|las|the) /i, '')) + '</span>';
      b.onclick = function() {
        note('surprise', id);
        draw(id);
      };
      main.querySelector('.pl-rejilla').appendChild(b);
    });
    main.querySelector('.pl-otra').onclick = function() {
      made.hidden = true;
      choose.hidden = false;
    };
    main.querySelector('.pl-cerrar').onclick = function() {
      if (claro()) {
        path();
        dayEnds();
      } else {
        library();
      }
    };
    main.querySelector('.pl-guardar').addEventListener('click', function() {
      note('saved', 'yes');
    });
    chain(card.say);
    var canvas = made.querySelector('canvas');
    var draw = function(id) {
      choose.hidden = true;
      made.hidden = false;
      subtitle('', '');
      var upright = window.innerHeight > window.innerWidth;
      var W = upright ? 1000 : 1600;
      var H = upright ? 1720 : 1000;
      var L = upright ? {px: 46, py: 46, pw: 908, ph: 780, stamp: [W - 236, 880], tx: 60, ty: 950, tw: 660, foot: H - 50, t1: 62,
        t2: 42, step: 54} : {px: 46, py: 46, pw: 900, ph: H - 92, stamp: [W - 236, 60], tx: 1000, ty: 330, tw: 540, foot: H - 70,
        t1: 46, t2: 29, step: 40};
      canvas.width = W;
      canvas.height = H;
      var ctx = canvas.getContext('2d');
      var style = window.getComputedStyle(document.body);
      var titleFont = style.getPropertyValue('--f-title') || 'Georgia, serif';
      var textFont = style.getPropertyValue('--f-text') || 'Verdana, sans-serif';
      var alive = /^being\./.test(surprises[id].art);
      var lines = function(text, width) {
        var out = [];
        var l = '';
        text.split(' ').forEach(function(w) {
          var tt = l ? l + ' ' + w : w;
          if (ctx.measureText(tt).width > width && l) {
            out.push(l);
            l = w;
          } else {
            l = tt;
          }
        });
        out.push(l);
        return out;
      };
      var round = function(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
      };
      var box = ((state.climb.valley || {}).lit || [])[0];
      Promise.all([picture(T.artUrl(['scene.valle'])), picture(T.artUrl(['scene.valle.luz-1'])),
        picture(petLook('sniff').url), picture(T.artUrl([surprises[id].art])),
        picture(heroPicture()), picture(cfg.wwwroot + '/local/oksigeniatesape/app/' + (alive ? 'scent.svg' : 'scent-cold.svg')),
        document.fonts ? document.fonts.ready : null]).then(function(r) {
        var valleyPic = r[0];
        var light = r[1];
        var creature = r[2];
        var thing = r[3];
        var hero = r[4];
        var scent = r[5];
        ctx.fillStyle = '#f3ead4';
        round(0, 0, W, H, 36);
        ctx.fill();
        ctx.setLineDash([14, 10]);
        ctx.strokeStyle = '#c99a3c';
        ctx.lineWidth = 4;
        round(18, 18, W - 36, H - 36, 26);
        ctx.stroke();
        ctx.setLineDash([]);
        // The picture: the valley from the clearing to the tower, the lantern of the clearing lit.
        var m = master();
        ctx.save();
        round(L.px, L.py, L.pw, L.ph, 22);
        ctx.clip();
        var sh = Math.min(m[1], 1060 * L.ph / L.pw);
        var sw = sh * L.pw / L.ph;
        var sx = Math.max(0, Math.min(m[0] - sw, 893 - sw / 2));
        var sy = m[1] - sh;
        if (valleyPic) {
          ctx.drawImage(valleyPic, sx, sy, sw, sh, L.px, L.py, L.pw, L.ph);
        }
        if (light && box) {
          ctx.drawImage(light, L.px + (box[0] - sx) * L.pw / sw, L.py + (box[1] - sy) * L.ph / sh, (box[2] - box[0]) * L.pw / sw,
            (box[3] - box[1]) * L.ph / sh);
        }
        var g = ctx.createRadialGradient(L.px + L.pw * 0.55, L.py + L.ph * 0.86, 10, L.px + L.pw * 0.55, L.py + L.ph * 0.86, 420);
        g.addColorStop(0, 'rgba(255, 210, 120, .55)');
        g.addColorStop(1, 'rgba(255, 210, 120, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(L.px, L.py, L.pw, L.ph);
        if (hero) {
          ctx.drawImage(hero, L.px + 16, L.py + L.ph - 540, 540 * hero.width / hero.height, 540);
        }
        // The creature in profile, sniffing, with its paint; the thing before its nose; the trail of the smell.
        var kx = L.px + 270;
        var ky = L.py + L.ph - 450;
        var ks = 430;
        if (creature) {
          ctx.filter = petLook().filter;
          ctx.drawImage(creature, kx, ky, ks, ks);
          ctx.filter = 'none';
        }
        var nx = kx + ks * 0.86;
        var ny = ky + ks * 0.45;
        var ew = 210;
        var eh = 105;
        var ex = nx - 5;
        var ey = ny - eh * 0.25;
        var ts = 180;
        if (thing) {
          ctx.drawImage(thing, ex + ew * 0.766 - ts / 2 + 10, ey + eh * 0.766 + 5, ts, ts);
        }
        if (scent) {
          ctx.save();
          ctx.translate(ex + ew, ey);
          ctx.scale(-1, 1);
          ctx.drawImage(scent, 0, 0, ew, eh);
          ctx.restore();
        }
        ctx.restore();
        // The stamp, with the lantern.
        var s0 = L.stamp[0];
        var s1 = L.stamp[1];
        ctx.fillStyle = '#16304a';
        ctx.fillRect(s0, s1, 170, 200);
        ctx.strokeStyle = '#f3ead4';
        ctx.lineWidth = 10;
        ctx.setLineDash([8, 8]);
        ctx.strokeRect(s0 - 5, s1 - 5, 180, 210);
        ctx.setLineDash([]);
        ctx.strokeStyle = '#ffc857';
        ctx.lineWidth = 4;
        ctx.strokeRect(s0 + 14, s1 + 14, 142, 172);
        var lx = s0 + 85;
        var ly = s1 + 100;
        var gl = ctx.createRadialGradient(lx, ly, 4, lx, ly, 70);
        gl.addColorStop(0, 'rgba(255, 200, 87, .9)');
        gl.addColorStop(1, 'rgba(255, 200, 87, 0)');
        ctx.fillStyle = gl;
        ctx.fillRect(s0 + 14, s1 + 14, 142, 172);
        ctx.fillStyle = '#ffc857';
        ctx.fillRect(lx - 4, ly - 62, 8, 14);
        ctx.fillRect(lx - 26, ly - 48, 52, 8);
        ctx.beginPath();
        ctx.moveTo(lx - 22, ly - 40);
        ctx.lineTo(lx + 22, ly - 40);
        ctx.lineTo(lx + 18, ly + 34);
        ctx.lineTo(lx - 18, ly + 34);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff1bd';
        ctx.beginPath();
        ctx.ellipse(lx, ly - 4, 9, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        // The words, in the child's voice, to the family.
        var name = state.creature.name;
        var text = (card.text || []).slice();
        if (name && card.named) {
          text[0] = card.named.replace('{nombre}', name);
        }
        var y = L.ty;
        ctx.fillStyle = '#16304a';
        ctx.font = '700 ' + L.t1 + 'px ' + titleFont;
        lines(text.shift() || '', L.tw).forEach(function(l) {
          ctx.fillText(l, L.tx, y);
          y += L.t1 + 8;
        });
        y += 14;
        ctx.font = '500 ' + L.t2 + 'px ' + textFont;
        ctx.fillStyle = '#2a2219';
        text.forEach(function(p) {
          lines(p.replace('{sorpresa}', surprises[id].text), L.tw).forEach(function(l) {
            ctx.fillText(l, L.tx, y);
            y += L.step;
          });
          y += 16;
        });
        // Signed by whoever plays, with their first name.
        ctx.fillStyle = '#9c650c';
        ctx.font = '600 24px ' + textFont;
        ctx.fillText(cfg.firstname || '', L.tx, L.foot);
        main.querySelector('.pl-guardar').href = canvas.toDataURL('image/png');
        canvas.setAttribute('aria-label', t('app_climb_postcard_of', surprises[id].text));
      });
    };
  }

  /**
   * The twenty seconds of the next place, on closing the postcard: the picture goes up the path into a room of shelves
   * in the half-dark; on a table, a forgotten slice of bread; a trail of smell goes from it to the creature, and the
   * bread beats as the seed did. Neither the place nor the mould is named in writing. Then back to the path.
   */
  function library() {
    var next = state.climb.next || {};
    var lib = next.library || {};
    app.innerHTML = '';
    var room = document.createElement('div');
    room.className = 'pl-biblioteca';
    room.style.backgroundImage = 'url("' + (T.artUrl(['scene.biblioteca-estantes', 'scene.biblioteca']) || '') + '")';
    room.innerHTML = '<img class="pl-pan" src="' + esc(T.artUrl(['thing.pan.moho']) || '') + '" alt=""><img class="pl-estela" ' +
      'src="' + esc(cfg.wwwroot + '/local/oksigeniatesape/app/scent.svg') + '" alt="">';
    app.appendChild(room);
    counter(lit());
    wait(1800).then(function() {
      room.classList.add('pl-huele');
      T.fx.sound('chime');
      return wait(900);
    }).then(function() {
      return chain(lib.say);
    }).then(function() {
      return wait(1200);
    }).then(function() {
      room.classList.add('pl-sale');
      return wait(still ? 0 : 900);
    }).then(function() {
      path();
      invitedAt = Date.now();
      dayEnds();
    });
  }

  /**
   * The day closes, back on the path after the next place: the druid says so, and the way back to the course is
   * offered big, or staying in the clearing (to go back to the camp, undo a knot or play a step again).
   */
  function dayEnds(stay) {
    var close = ((state.climb.next || {}).close || {}).say;
    if (!close && !claro()) {
      return;
    }
    close = close || [];
    if (dayInPostcard) {
      // The postcard offered the way out and the way on already: only the druid's goodbye.
      dayInPostcard = false;
      chain(close);
      return;
    }
    var home = /\/my\/?$/.test(cfg.courseurl);
    var card = document.createElement('div');
    card.className = 'pl-fin-dia';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', (close[0] || [])[1] || '');
    card.innerHTML = '<p>' + esc((close[0] || [])[1] || '') + '</p><div class="pl-fin-botones"><a class="btn btn-main" href="' +
      esc(cfg.courseurl) + '">' + T.icon('exit') + '<span>' + esc(t(home ? 'app_exit_my' : 'app_exit')) + '</span></a>' +
      '<button type="button" class="btn btn-soft" data-quedar>' + esc(stay || t('app_climb_stay')) + '</button></div>';
    chain(close).then(function() {
      document.body.appendChild(card);
      card.querySelector('.btn-main').focus();
      card.querySelector('[data-quedar]').onclick = function() {
        card.remove();
      };
    });
  }

  /**
   * What the moments of another place of the path take from the climb (app/library.js, the Library): its pieces of the
   * page, the voices and what is noted, called each time so that they read the page as it is.
   *
   * @param {Object} [p] The place whose gems are counted (the Library when none is given).
   * @return {Object}
   */
  function kit(p) {
    return {
      app: app,
      // The state as it is when it is read (a call to the server replaces it).
      get state() {
        return state;
      },
      still: still, hand: HAND, say: say, chain: chain, nudge: nudge, wait: wait, note: note, call: call,
      subtitle: subtitle, paintingBox: paintingBox, inBox: inBox, figure: figure, pencil: pencil, counter: counter,
      kept: function(mark) {
        var v = String((state.bets || {})[mark] || '');
        return v && v !== 'none' ? [v] : [];
      },
      betMine: betMine, betSecond: betSecond, betSeen: betSeen, bridge: bridge, untie: untie, onward: onward,
      ends: function(main) {
        postcardEnds(main, p && p.stay ? t(p.stay) : '');
      },
      gems: function() {
        return gems(p ? blockOf(p) : lib());
      },
      failed: failed, heroPicture: heroPicture, lit: lit, entered: enteredAt, pet: petLook
    };
  }

  // «Guardar la postal» says it was saved, on every postcard (the blind player of the third whole path saw nothing happen:
  // it goes to the downloads of the device).
  document.addEventListener('click', function(e) {
    var save = e.target && e.target.closest ? e.target.closest('.pl-guardar') : null;
    if (save) {
      // The button keeps its width (the blind player of the fourth whole path touched «Seguir» where it had been and
      // the buttons had moved), and where it went is said apart.
      save.style.minWidth = save.offsetWidth + 'px';
      setTimeout(function() {
        save.classList.add('pl-guardada');
        save.textContent = t('app_climb_postcard_saved');
        if (T.toast) {
          T.toast(esc(t('app_climb_postcard_where')));
        }
      }, 60);
    }
    // Another fact chosen: another postcard, to be saved again.
    var other = e.target && e.target.closest ? e.target.closest('.pl-otra') : null;
    var saved = other && other.parentNode ? other.parentNode.querySelector('.pl-guardada') : null;
    if (saved) {
      saved.classList.remove('pl-guardada');
      saved.textContent = t('app_climb_postcard_save');
    }
  });

  // For the tests of the browser.
  T.climb = {kit: kit, state: function() {
    return state;
  }, look: function(pose) {
    return petLook(pose);
  }, path: function() {
    path();
  }, camp: function() {
    campsite();
  }, postcard: function(second) {
    if (claro()) {
      postcardClaro(second);
    } else {
      postcard();
    }
  }, guide: function() {
    return guide();
  }};

  /**
   * The way back to the course (or to the dashboard, where the course goes straight into the game), always in sight
   * over the path, the camp and the postcard; a scene, played on top, covers it.
   */
  function wayOut() {
    var home = /\/my\/?$/.test(cfg.courseurl);
    var a = document.createElement('a');
    a.className = 'pl-salida';
    a.href = cfg.courseurl;
    a.innerHTML = T.icon('exit') + '<span>' + esc(t(home ? 'app_exit_my' : 'app_exit')) + '</span>';
    document.body.appendChild(a);
  }

  Promise.all([call('get_climb'), T.api('get_world', {courseid: cfg.courseid}).catch(function() {
    return null;
  })]).then(function(got) {
    comfort(got[1]);
    wayOut();
    entrance();
    sendPlays();
  }).catch(function(e) {
    app.innerHTML = '<p class="climb-error">' + esc((e && e.message) || t('app_error')) + '</p>';
  });
})();
