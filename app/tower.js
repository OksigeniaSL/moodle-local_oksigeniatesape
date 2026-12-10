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
 * The Torre on the path, the sixth and last lantern (each one in its place), and the end of the adventure: what happens
 * there that is not in a scene, over its paintings (the foot of the Tower at dawn, the roof, and the whole valley
 * awake), as the Lago does (app/lake.js), whose ways it follows. Its data is the `tower` block of the climb of the
 * mission; its words, the language strings app_torre_*.
 *
 * - arrive: the blue tit of «Hoja a hoja» comes out of a hole of the birch; touched (or at second 5) it lands on the
 *   trunk; the druid, the hero and the creature come in; the hook (if the trunk turns black, what happens?) over a dark
 *   moth that stands out, and the first bet (they turn dark, they go to another trunk, the dark ones and their young
 *   stay); the Embrollo comes down from the knot on top and sits on the tied door. Then the birch of «Ojo de pájaro».
 * - passage: won the birch, the blue tit pulls the end of the wool and the door opens; up, or another game; up: six
 *   seconds of spiral stairs, and through each window one place of the path with its lantern lit.
 * - lantern: the end. The Embrollo shrinks to a ball that sneezes and goes into the druid's basket; the sixth lantern;
 *   the whole valley at dawn with its six lanterns lighting one after another; the creature's five verbs, like a dance,
 *   and it grows into its grown-up form; the chalk with the child's name; then what answers for whoever comes, by day.
 * - betAgain: the bet again, and the druid's, lost.
 * - postcard: the postcard of the valley, bigger: the facts of the six places and the experiment of the two beans.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function() {
  'use strict';

  var T = window.Tesape;
  var t = T.t;
  var esc = T.esc;

  /** @var {string[]} The first bet of the child, kept for the second one. */
  var firstBet = [];

  /** @var {string[]} The three answers of the bet (the notebook's page `polilla`): they turn dark, they go to another
   * trunk, the dark ones and their young stay. */
  var BETS = ['cambia', 'vuela', 'crias'];

  /** @var {Object} The pencil drawing of each answer (the notebook's). */
  var BET_DRAWINGS = {cambia: 'polilla-cambia', vuela: 'polilla-vuela', crias: 'polillas-oscuras'};

  /** @var {Object} The words of each answer, from the strings. */
  var BET_WORDS = {cambia: 'app_torre_bet_cambian', vuela: 'app_torre_bet_sevan', crias: 'app_torre_bet_quedan'};

  /** @var {string[]} The facts of the postcard of the valley. */
  var FACTS = ['abedul', 'hollin', 'troncos', 'cambio', 'piel', 'tardigrado', 'piedras', 'tarros', 'cactus', 'picos',
    'ojos'];

  /** @var {string[]} The places of the path, in order: the six lanterns. */
  var PLACES = ['claro', 'biblioteca', 'bosque', 'jardin', 'lago', 'torre'];

  /** @var {Object} The painting of each place, seen through the windows of the stairs. */
  var WINDOWS = {claro: 'scene.claro-abierto', biblioteca: 'scene.biblioteca-estantes', bosque: 'scene.bosque-claro',
    jardin: 'scene.jardin-invernadero', lago: 'scene.lago-embarcadero'};

  /** @var {string[]} The five verbs of the creature, in the order it learned them. */
  var VERBS = ['sniff', 'look', 'track', 'light', 'call'];

  /** @var {Object} The pose of the creature's picture for each verb. */
  var POSES = {sniff: 'sniff', look: 'lupa', track: 'rastrea', light: 'alumbra', call: 'llama'};

  /**
   * The block of the Torre in the climb of the mission.
   *
   * @param {Object} K The climb's pieces.
   * @return {Object}
   */
  function data(K) {
    return (K.state.climb || {}).tower || {};
  }

  /**
   * A sound of the packs, or another if it is not there.
   *
   * @param {string} name
   * @param {string} [instead]
   */
  function noise(name, instead) {
    if (!T.fx.sound(name) && instead) {
      T.fx.sound(instead);
    }
  }

  /**
   * A stage over the page with a painting of the place in its box (the roof, or another one given), and the first one
   * of a list that is in the packs.
   *
   * @param {Object} K
   * @param {string} cls
   * @param {string[]} keys
   * @return {Object} stage, box.
   */
  function scene(K, cls, keys) {
    var stage = document.createElement('div');
    stage.className = 'op-claro to-claro ' + cls;
    K.app.appendChild(stage);
    var box = K.paintingBox(stage).box;
    K.inBox(box, keys.filter(function(k) {
      return k && T.artUrl([k]);
    })[0] || keys[keys.length - 1], [0, 0, 1440, 810]);
    return {stage: stage, box: box};
  }

  /**
   * The paintings of the roof, the foot of the Tower and the valley, each with what stands in for it while its own is
   * on its way.
   *
   * @param {Object} K
   * @param {string} which roof, foot, valley.
   * @return {string[]}
   */
  function painting(K, which) {
    var G = data(K);
    if (which === 'foot') {
      return [G.outside || 'scene.torre-pie', 'scene.ojo.abedul'];
    }
    if (which === 'valley') {
      return ['scene.valle.despierto', 'scene.valle'];
    }
    return [G.painting || 'scene.torre-cima', 'scene.battle.torre'];
  }

  /**
   * A sheet of frames of the packs standing in a painting box, playing a clip.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {string} key
   * @param {number[]} at
   * @param {string} clip
   * @param {string} [tag] 'button' for one that is touched.
   * @return {Object|null} The sheet.
   */
  function sheetAt(K, box, key, at, clip, tag) {
    if (!key || !T.artUrl([key]) || !T.library || !T.library.sheet) {
      return null;
    }
    var sh = T.library.sheet(box, key, 0.5, K.still, tag);
    sh.at(at[0], at[1]);
    if (clip) {
      sh.play(clip);
    }
    return sh;
  }

  /**
   * The druid, the hero and the creature come in on the free ground at the bottom left.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {string} [pose] The creature's pose.
   * @return {HTMLElement} The creature.
   */
  function group(K, box, pose) {
    var G = data(K);
    var druid = K.figure(box, 'cl-pieza cl-druida bi-entra', 'figure.druida-mayor');
    var d = G.druid || [420, 790];
    druid.style.left = (d[0] - 60) + 'px';
    druid.style.top = (d[1] - 170) + 'px';
    druid.style.height = '170px';
    var heroPic = K.heroPicture();
    if (heroPic) {
      var hero = document.createElement('img');
      hero.className = 'cl-pieza bi-heroe bi-entra';
      hero.alt = '';
      hero.src = heroPic;
      var h = G.hero || [120, 790];
      hero.style.left = (h[0] - 55) + 'px';
      hero.style.top = (h[1] - 150) + 'px';
      hero.style.height = '150px';
      box.appendChild(hero);
    }
    var c = G.creature || [270, 790];
    var look = K.pet(pose);
    var pet = K.inBox(box, look.url ? look.keys : K.pet().keys, [c[0] - 55, c[1] - 110, 110, 110],
      'bi-criatura bi-entra');
    pet.style.filter = K.pet().filter;
    return pet;
  }

  /**
   * The bet: the notebook's page of the moths where it is, else a card with the three answers and their pencil drawings.
   *
   * @param {Object} K
   * @param {HTMLElement} stage
   * @param {string[]} chosen The answer kept, for the second time.
   * @param {Array} [again] What the druid says if nothing is touched.
   * @return {Promise} With the answers chosen.
   */
  function bet(K, stage, chosen, again) {
    var CL = window.CL || {};
    if (CL.cuaderno) {
      var marco = document.createElement('div');
      marco.className = 'cl-marco';
      stage.appendChild(marco);
      var now = chosen.slice();
      var book = CL.cuaderno(marco, {tipo: 'polilla', dibujos: K.pencil, elegidos: chosen.slice(), textos: words().book,
        alCambiar: function(list) {
          now = list.slice();
        }});
      var stop = again && !chosen.length ? K.nudge(again) : function() {
        return null;
      };
      return book.abre().then(function(list) {
        stop();
        book.cierra();
        marco.remove();
        return (list || now).slice();
      });
    }
    var card = document.createElement('div');
    card.className = 'to-apuesta';
    card.setAttribute('role', 'group');
    card.setAttribute('aria-label', t('app_torre_hook'));
    card.innerHTML = '<p class="to-pregunta">' + esc(t('app_torre_hook')) + '</p><div class="to-opciones">' +
      BETS.map(function(id) {
        var src = K.pencil ? K.pencil(BET_DRAWINGS[id]) : '';
        return '<button type="button" class="to-opcion' + (chosen.indexOf(id) >= 0 ? ' to-elegida' : '') +
          '" data-id="' + id + '">' + (src ? '<img src="' + esc(src) + '" alt="">' : '') + '<span>' +
          esc(t(BET_WORDS[id])) + '</span></button>';
      }).join('') + '</div>';
    stage.appendChild(card);
    var stopped = again && !chosen.length ? K.nudge(again) : function() {
      return null;
    };
    return new Promise(function(done) {
      Array.prototype.forEach.call(card.querySelectorAll('.to-opcion'), function(b) {
        b.onclick = function() {
          stopped();
          T.fx.sound('tap');
          b.classList.add('to-elegida');
          K.wait(K.still ? 0 : 500).then(function() {
            card.remove();
            done([b.getAttribute('data-id')]);
          });
        };
      });
      card.querySelector('.to-opcion').focus();
    });
  }

  /**
   * The words of the pieces of the Torre, from the language strings: the notebook, the facts and the postcard.
   *
   * @return {Object} book, facts ({id: {titulo, dato}}) and card.
   */
  function words() {
    var facts = {};
    FACTS.forEach(function(id) {
      facts[id] = {titulo: t('app_torre_fact_' + id), dato: t('app_torre_fact_' + id + '_text')};
    });
    return {book: {abedul: t('app_torre_book_trunk'), 'polilla-pregunta': t('app_torre_book_moth'),
      cambia: t('app_torre_bet_cambian'), vuela: t('app_torre_bet_sevan'), crias: t('app_torre_bet_quedan'),
      'polilla-druida': t('app_torre_book_druid'), apostado: t('app_claro_book_apostado'), druida: t('app_claro_book_druida')},
    facts: facts, card: {titulo: t('app_torre_card_title'), texto: t('app_torre_card_text'),
      experimento: t('app_torre_card_experiment')}};
  }

  /**
   * The arrival, the hook and the first bet, and the tied tower (2.1 to 2.3).
   *
   * @param {Object} K
   * @return {Promise} When the birch is ready to be played.
   */
  function arrive(K) {
    var G = data(K);
    var quiet = K.still;
    var made = scene(K, 'to-llegada', painting(K, 'foot'));
    var stage = made.stage;
    var box = made.box;
    T.fx.ambient('day', 'torre-pie');
    var b = G.bird || {};
    var from = b.from || [260, 300];
    var trunk = b.trunk || [330, 470];
    var bird = sheetAt(K, box, b.sheet || 'spr.herrerillo', from, null, 'button');
    var started = Date.now();
    var landed = new Promise(function(done) {
      if (!bird) {
        done();
        return;
      }
      bird.el.classList.add('to-pajaro');
      bird.el.setAttribute('aria-label', t('app_torre_bird'));
      var hand = document.createElement('span');
      hand.className = 'cl-pieza op-mano bi-mano';
      hand.innerHTML = K.hand;
      hand.style.left = (from[0] + 20) + 'px';
      hand.style.top = (from[1] + 30) + 'px';
      var stopped = false;
      var stop = function(byTouch) {
        if (stopped) {
          return;
        }
        stopped = true;
        hand.remove();
        bird.el.disabled = true;
        if (byTouch) {
          K.note('torfirst', Math.round((Date.now() - started) / 1000));
          T.fx.sound('tap');
        }
        bird.el.classList.add('to-vuela');
        bird.at(trunk[0], trunk[1]);
        K.wait(quiet ? 0 : 1100).then(function() {
          bird.el.classList.remove('to-vuela');
          noise('torre.comedero.herrerillo', 'chirp');
          done();
        });
      };
      bird.el.onclick = function() {
        stop(true);
      };
      bird.ready.then(function(ok) {
        if (!ok || quiet) {
          stop(false);
          return;
        }
        box.appendChild(hand);
        noise('torre.comedero.herrerillo', 'chirp');
        setTimeout(function() {
          stop(false);
        }, (b.by || 5) * 1000);
      });
    });
    var pet = null;
    return landed.then(function() {
      pet = group(K, box, 'sniff');
      T.fx.sound('steps');
      return K.wait(quiet ? 0 : 900);
    }).then(function() {
      // The hook: the pale moths of the birch, almost unseen; a dark one stands out, and the creature looks at it.
      var at = (G.hook || {}).moth;
      if (at) {
        var dark = T.artUrl(['spr.ojo.polilla.7']) ? sheetAt(K, box, 'spr.ojo.polilla.7', at, null) : null;
        if (dark) {
          dark.el.classList.add('to-polilla');
        }
      }
      pet.classList.add('bi-ladea');
      return K.chain((G.hook || {}).say);
    }).then(function() {
      K.chain((G.bet || {}).say);
      return bet(K, stage, [], (G.bet || {}).again);
    }).then(function(list) {
      firstBet = list.slice();
      K.note('torbetstart', firstBet[0] || 'none');
      return tiedTower(K, box);
    }).then(function() {
      stage.remove();
    });
  }

  /**
   * The tied tower (2.3): the Embrollo comes down from the knot on top hanging from his last thread and sits on the
   * tied door.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @return {Promise}
   */
  function tiedTower(K, box) {
    var Q = data(K).quiet || {};
    var path = Q.climb || [];
    var ball = K.figure(box, 'cl-pieza bi-rueda', 'figure.embrollo');
    var seat = Q.seat || [760, 470];
    if (K.still || path.length < 2) {
      ball.style.left = (seat[0] - 45) + 'px';
      ball.style.top = (seat[1] - 80) + 'px';
      return K.wait(0);
    }
    T.fx.sound('giggle');
    return new Promise(function(done) {
      var ms = 2200;
      var t0 = 0;
      window.requestAnimationFrame(function step(now) {
        t0 = t0 || now;
        var u = Math.min(1, (now - t0) / ms) * (path.length - 1);
        var i = Math.min(path.length - 2, Math.floor(u));
        var f = u - i;
        ball.style.left = (path[i][0] + (path[i + 1][0] - path[i][0]) * f - 45) + 'px';
        ball.style.top = (path[i][1] + (path[i + 1][1] - path[i][1]) * f - 80) + 'px';
        if (now - t0 < ms) {
          window.requestAnimationFrame(step);
        } else {
          done();
        }
      });
    }).then(function() {
      ball.classList.add('to-sentado');
      return K.wait(900);
    });
  }

  /**
   * The door and the way up (2.5): won the birch, the blue tit with its nest full pulls the end of the wool and the door
   * opens; then «Subir» or «Otra»; up: six seconds of spiral stairs, and through each window, below, one place of the
   * path with its lantern lit and its note.
   *
   * @param {Object} K
   * @return {Promise} With 'again' if another game was chosen.
   */
  function passage(K) {
    var G = data(K);
    var P = G.passage || {};
    var made = scene(K, 'to-paso', painting(K, 'foot'));
    var box = made.box;
    var knot = P.layer && T.artUrl([P.layer]) ? K.inBox(box, P.layer, [0, 0, 1440, 810], 'to-capa') : null;
    var pull = P.pull || [800, 520];
    var tug = sheetAt(K, box, P.sheet && T.artUrl([P.sheet]) ? P.sheet : 'spr.herrerillo', (G.bird || {}).trunk ||
      [330, 470], null);
    var flown = K.wait(0);
    if (tug) {
      tug.el.classList.add('to-vuela');
      flown = K.wait(K.still ? 0 : 200).then(function() {
        tug.at(pull[0], pull[1]);
        return K.wait(K.still ? 0 : 1200);
      }).then(function() {
        tug.el.classList.remove('to-vuela');
        tug.el.classList.add('to-tira');
        if (P.sheet && T.artUrl([P.sheet])) {
          return tug.play('tira');
        }
        return K.wait(K.still ? 0 : 700);
      });
    }
    return flown.then(function() {
      if (knot) {
        knot.classList.add('to-suelta');
      }
      noise('torre.puerta', 'chime');
      return K.wait(K.still ? 0 : 900);
    }).then(function() {
      return K.chain(P.say);
    }).then(function() {
      var c = document.createElement('div');
      c.className = 'adventure-choices adventure-seguir cl-seguir to-paso-botones';
      c.innerHTML = '<button type="button" class="btn btn-main">' + esc(t('app_torre_up')) + '</button>' +
        '<button type="button" class="btn pl-otra">' + esc(t('app_torre_again')) + '</button>';
      made.stage.appendChild(c);
      c.querySelector('.btn-main').focus();
      return new Promise(function(done) {
        c.querySelector('.btn-main').onclick = function() {
          c.remove();
          done(false);
        };
        c.querySelector('.pl-otra').onclick = function() {
          c.remove();
          done(true);
        };
      });
    }).then(function(again) {
      if (again) {
        made.stage.remove();
        return 'again';
      }
      return stairs(K, made).then(function() {
        made.stage.remove();
        return '';
      });
    });
  }

  /**
   * Six seconds up the spiral stairs, without words: a round window after another, and through each one, below, a place
   * of the path with its note.
   *
   * @param {Object} K
   * @param {Object} made The stage of the door.
   * @return {Promise}
   */
  function stairs(K, made) {
    var S = (data(K).passage || {}).stairs || {};
    var places = S.windows || ['claro', 'biblioteca', 'bosque', 'jardin', 'lago'];
    var each = ((S.seconds || 6) * 1000) / places.length;
    var up = document.createElement('div');
    up.className = 'to-escalera';
    up.setAttribute('aria-label', t('app_torre_stairs'));
    made.stage.appendChild(up);
    noise('torre.subida', 'steps');
    var i = 0;
    return new Promise(function(done) {
      var next = function() {
        if (i >= places.length) {
          up.classList.add('to-arriba');
          K.wait(K.still ? 0 : 500).then(done);
          return;
        }
        var key = WINDOWS[places[i]];
        var w = document.createElement('div');
        w.className = 'to-ventana';
        w.style.setProperty('--n', i);
        var src = key ? T.artUrl([key]) : '';
        w.innerHTML = src ? '<img src="' + esc(src) + '" alt="">' : '';
        up.appendChild(w);
        noise('torre.subida.' + places[i]);
        i++;
        setTimeout(next, K.still ? 0 : each);
      };
      next();
    });
  }

  /**
   * The end (2.7): the Embrollo shrinks and goes into the basket, the sixth lantern lights, the whole valley at dawn
   * lights lantern after lantern, the creature's five verbs and its growing, the chalk with the name; by beats in
   * seconds from the last thread broken. Not skipped the first time; «Seguir» skips it after that. Then, by day, what
   * answers for whoever comes, and «Seguir».
   *
   * @param {Object} K
   * @return {Promise} When «Seguir» is touched.
   */
  function lantern(K) {
    var G = data(K);
    var L = G.lantern || {};
    var beats = L.finale || [];
    var seen = (K.state.marks || []).indexOf('torfinale') >= 0;
    var made = scene(K, 'to-linterna', painting(K, 'roof'));
    var stage = made.stage;
    var box = made.box;
    var quiet = K.still;
    var pet = group(K, box);
    pet.classList.add('to-mascota');
    var ball = K.figure(box, 'cl-pieza bi-rueda to-ovillo', 'figure.embrollo');
    var seat = (G.quiet || {}).seat || [760, 470];
    ball.style.left = (seat[0] - 45) + 'px';
    ball.style.top = (seat[1] - 80) + 'px';
    var lamp = T.artUrl(['layer.torre-cima.luz']) ? K.inBox(box, 'layer.torre-cima.luz', [0, 0, 1440, 810], 'cl-luz') :
      null;
    var valley = null;
    var skip = false;
    var skipper = null;
    if (seen) {
      skipper = document.createElement('div');
      skipper.className = 'adventure-choices adventure-seguir cl-seguir to-salta';
      skipper.innerHTML = '<button type="button" class="btn">' + esc(t('app_adventure_go_on')) + '</button>';
      stage.appendChild(skipper);
      skipper.querySelector('button').onclick = function() {
        skip = true;
        skipper.remove();
      };
    }
    var wait = function(ms) {
      return skip ? Promise.resolve() : K.wait(quiet ? 0 : ms);
    };
    var say = function(line) {
      return skip || !line ? Promise.resolve() : K.chain(Array.isArray(line[0]) ? line : [line]);
    };
    var BEATS = {
      shrink: function(bt) {
        ball.classList.add('to-encoge');
        noise('torre.hebras', 'whoosh');
        return say(bt.say);
      },
      sneeze: function() {
        ball.classList.add('to-rueda');
        ball.style.left = ((G.druid || [420, 790])[0] - 10) + 'px';
        ball.style.top = ((G.druid || [420, 790])[1] - 70) + 'px';
        noise('ojo.estornudo', 'sneeze');
        return wait(600);
      },
      pick: function(bt) {
        return say(bt.say);
      },
      basket: function(bt) {
        var basket = document.createElement('div');
        basket.className = 'cl-pieza to-cesto';
        var bsk = (G.basket || {}).at || [820, 640];
        basket.style.left = (bsk[0] - 50) + 'px';
        basket.style.top = (bsk[1] - 40) + 'px';
        var src = T.artUrl(['thing.torre.cesto']);
        basket.innerHTML = src ? '<img src="' + esc(src) + '" alt="">' : '<span></span>';
        box.appendChild(basket);
        ball.style.left = (bsk[0] - 30) + 'px';
        ball.style.top = (bsk[1] - 55) + 'px';
        ball.classList.add('to-dentro');
        noise('torre.cesto', 'tap');
        return say(bt.say).then(function() {
          noise('torre.ronroneo');
        });
      },
      light: function() {
        if (lamp) {
          void lamp.offsetWidth;
          lamp.classList.add('cl-encendida');
        }
        T.fx.sound('lantern');
        noise('torre.fanfarria', 'fanfare.lantern');
        T.fx.confetti();
        K.counter(K.lit());
        return K.gems();
      },
      valley: function(bt) {
        // The camera leaves the roof over the whole valley at dawn: the six lanterns, one after another, each place
        // answering with its sound.
        valley = document.createElement('div');
        valley.className = 'to-valle';
        stage.appendChild(valley);
        var vbox = K.paintingBox(valley).box;
        var vkeys = painting(K, 'valley');
        K.inBox(vbox, vkeys.filter(function(k) {
          return T.artUrl([k]);
        })[0] || vkeys[1], [0, 0, 1440, 810]);
        var size = ((K.state.climb || {}).valley || {}).size || [1920, 1080];
        var lit = ((K.state.climb || {}).valley || {}).lit || [];
        if (bt.music) {
          noise(bt.music.replace(/^sound\./, ''));
        }
        void valley.offsetWidth;
        valley.classList.add('to-se-ve');
        var lights = bt.lanterns || PLACES.map(function(p) {
          return [p, 'sound.torre.lugar.' + p];
        });
        return lights.reduce(function(p, pair, i) {
          return p.then(function() {
            var bx = lit[i];
            var key = 'scene.valle.luz-' + (i + 1);
            if (bx && T.artUrl([key])) {
              var k = 1440 / size[0];
              var img = K.inBox(vbox, key, [bx[0] * k, bx[1] * k, (bx[2] - bx[0]) * k, (bx[3] - bx[1]) * k],
                'to-luz-lugar');
              void img.offsetWidth;
              img.classList.add('to-enciende');
            }
            noise(String(pair[1] || '').replace(/^sound\./, ''), 'chime');
            return wait(1900);
          });
        }, wait(800)).then(function() {
          return wait(1200);
        }).then(function() {
          valley.classList.remove('to-se-ve');
          return wait(900);
        });
      },
      verbs: function(bt) {
        // The hand points at the creature: touched (or on its own), its five verbs in a row, like a dance.
        if (skip) {
          return Promise.resolve();
        }
        var hand = document.createElement('span');
        hand.className = 'cl-pieza op-mano bi-mano';
        hand.innerHTML = K.hand;
        var r = pet.getBoundingClientRect();
        var b = box.getBoundingClientRect();
        var k = b.width / 1440;
        hand.style.left = ((r.left - b.left) / k + 60) + 'px';
        hand.style.top = ((r.top - b.top) / k + 60) + 'px';
        box.appendChild(hand);
        pet.setAttribute('role', 'button');
        pet.setAttribute('tabindex', '0');
        pet.setAttribute('aria-label', t('app_torre_creature'));
        return new Promise(function(done) {
          var gone = false;
          var go = function(byTouch) {
            if (gone) {
              return;
            }
            gone = true;
            hand.remove();
            pet.onclick = null;
            pet.removeAttribute('role');
            if (byTouch) {
              K.note('torcreature', 'yes');
            }
            done();
          };
          pet.onclick = function() {
            go(true);
          };
          pet.onkeydown = function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              go(true);
            }
          };
          setTimeout(function() {
            go(false);
          }, quiet ? 0 : Math.max(0, ((bt.by || 42) - (bt.at || 35)) * 1000));
        }).then(function() {
          return (bt.verbs || VERBS).reduce(function(p, v) {
            return p.then(function() {
              var look = K.pet(POSES[v] || v);
              if (look.url) {
                pet.src = look.url;
              }
              pet.classList.remove('to-baila');
              void pet.offsetWidth;
              pet.classList.add('to-baila');
              noise('torre.verbo.' + v, 'chime');
              return wait(900);
            });
          }, Promise.resolve()).then(function() {
            pet.src = K.pet().url || pet.src;
            K.note('tordance', 'yes');
          });
        });
      },
      grow: function(bt) {
        // The light of the six lanterns comes down to the creature, which grows into its grown-up form.
        var c = K.state.creature || {};
        var coat = c.coat && c.coat !== 'none' ? c.coat : 'fur';
        var big = T.artUrl(['creature.3.' + coat, 'creature.3.fur']);
        pet.classList.add('to-crece');
        noise('torre.crece', 'fanfare.lantern');
        return wait(1200).then(function() {
          if (big) {
            pet.src = big;
          }
          return say(bt.say);
        });
      },
      name: function(bt) {
        // The druid writes in chalk on the stone of the lantern; the name is the one that signs the postcards.
        var who = (T.cfg && T.cfg.firstname) || '';
        var chalk = document.createElement('div');
        chalk.className = 'cl-pieza to-tiza';
        chalk.textContent = String(bt.text || '').replace('{nombre}', who).replace(/\s+\./, '.');
        var at = (G.lantern || {}).chalk || [760, 600];
        chalk.style.left = (at[0] - 220) + 'px';
        chalk.style.top = (at[1] - 30) + 'px';
        box.appendChild(chalk);
        void chalk.offsetWidth;
        chalk.classList.add('to-escrita');
        K.note('torname', who ? 'yes' : 'none');
        noise('torre.tiza', 'tap');
        return wait(3000);
      },
      look: function(bt) {
        return say(bt.say);
      }
    };
    var t0 = 0;
    return beats.reduce(function(p, bt) {
      return p.then(function() {
        var gap = Math.max(0, (bt.at || 0) - t0);
        t0 = Math.max(t0, bt.at || 0);
        return wait(Math.min(gap * 1000, 2500));
      }).then(function() {
        if (bt.sound && bt.beat !== 'basket') {
          noise(bt.sound.replace(/^sound\./, ''));
        }
        return (BEATS[bt.beat] || function() {
          return Promise.resolve();
        })(bt);
      });
    }, wait(400)).then(function() {
      if (!seen) {
        K.note('torfinale', 'yes');
        (K.state.marks = K.state.marks || []).push('torfinale');
      }
      if (skipper) {
        skipper.remove();
      }
      if (valley) {
        valley.remove();
      }
      T.fx.ambient('day', 'torre-azotea');
      answers(K, box, pet);
      var go = document.createElement('div');
      go.className = 'adventure-choices adventure-seguir cl-seguir';
      go.innerHTML = '<button type="button" class="btn btn-main">' + esc(t('app_adventure_go_on')) + '</button>';
      stage.appendChild(go);
      return new Promise(function(done) {
        go.querySelector('button').onclick = function() {
          done();
        };
      });
    }).then(function() {
      stage.remove();
    });
  }

  /**
   * What answers for whoever comes (2.10), by day on the roof: the eight things that answer, the sleeper, the surprise,
   * the basket and the four secrets, each once, for what the child does; and the hint of the hero's role. No gems, no
   * counter.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {HTMLElement} pet
   */
  function answers(K, box, pet) {
    var G = data(K);
    var once = function(mark, line) {
      if (mark && (K.state.marks || []).indexOf(mark) < 0) {
        K.note(mark, 'yes');
        (K.state.marks = K.state.marks || []).push(mark);
      }
      if (line) {
        K.chain(Array.isArray(line[0]) ? line : [line]);
      }
    };
    var spot = function(it, label, onTouch) {
      if (!it || !it.at) {
        return null;
      }
      var r = it.r || 50;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'cl-pieza fo-toca to-toca';
      b.setAttribute('aria-label', label);
      b.style.left = (it.at[0] - r) + 'px';
      b.style.top = (it.at[1] - r) + 'px';
      b.style.width = b.style.height = (2 * r) + 'px';
      b.onclick = function() {
        b.classList.remove('fo-contesta');
        void b.offsetWidth;
        b.classList.add('fo-contesta');
        onTouch(b);
      };
      box.appendChild(b);
      return b;
    };
    (G.answers || []).forEach(function(it) {
      spot(it, t('app_torre_answer_' + it.id), function() {
        noise('torre.' + (it.sound || it.id), 'tap');
        if (it.say) {
          K.say(it.say);
        }
      });
    });
    var sl = G.sleeper;
    spot(sl, t('app_torre_sleeper'), function() {
      noise('torre.tardigrado', 'look');
      once('torsleeper', sl.say);
    });
    var su = G.surprise;
    spot(su, t('app_torre_surprise'), function() {
      noise('torre.flor', 'chime');
      once('torstones', su.say);
    });
    var bk = G.basket;
    spot(bk, t('app_torre_basket'), function() {
      noise('torre.cesto', 'tap');
      once('torbasket', bk.say);
    });
    var S = G.secrets || {};
    var MARKS = {jars: 'secretjars', cactus: 'secretcactus', beaks: 'secretbeaks', eyes: 'secreteyes'};
    var SOUNDS = {jars: 'moscas', cactus: 'gota', beaks: 'comedero.pinzon', eyes: 'mariposa'};
    Object.keys(MARKS).forEach(function(k) {
      var it = S[k];
      spot(it, t('app_torre_secret_' + k), function() {
        noise('torre.' + SOUNDS[k], 'look');
        once(MARKS[k], it.say);
      });
    });
    hint(K, box, S);
    pet.classList.remove('to-crece');
  }

  /**
   * The hint of the hero's role (§7), the first time on the roof with the lantern lit: the hero says what they notice,
   * and a ring of light breathes round the secret of their role a moment.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {Object} S The secrets, each with its role and hint.
   */
  function hint(K, box, S) {
    var role = (K.state.hero || {}).role;
    var mine = null;
    Object.keys(S).forEach(function(k) {
      if (!mine && S[k] && S[k].role === role && S[k].hint) {
        mine = S[k];
      }
    });
    if (!mine) {
      return;
    }
    K.wait(K.still ? 0 : 900).then(function() {
      if (mine.at && document.body.contains(box)) {
        var r = (mine.r || 50) + 12;
        var ring = document.createElement('div');
        ring.className = 'cl-pieza fo-pista';
        ring.style.left = (mine.at[0] - r) + 'px';
        ring.style.top = (mine.at[1] - r) + 'px';
        ring.style.width = ring.style.height = (2 * r) + 'px';
        box.appendChild(ring);
        K.wait(4200).then(function() {
          ring.remove();
        });
      }
      return K.say(mine.hint);
    });
  }

  /**
   * The second bet (2.8): the same bet, with the answer the child left; then the druid's, lost: she bet on the change of
   * colour, and none changed.
   *
   * @param {Object} K
   * @return {Promise}
   */
  function betAgain(K) {
    var bets = data(K).bets || {};
    var made = scene(K, 'cl-apuesta to-apuesta-otra', painting(K, 'roof'));
    K.say(bets.again);
    return bet(K, made.stage, firstBet.slice(), null).then(function(list) {
      K.note('torbetend', list[0] || 'none');
      var CL = window.CL || {};
      if (!CL.cuaderno) {
        return K.chain([bets.druid]);
      }
      var marco = document.createElement('div');
      marco.className = 'cl-marco';
      made.stage.appendChild(marco);
      var page = CL.cuaderno(marco, {tipo: 'polilla-druida', dibujos: K.pencil, textos: words().book});
      return page.abre().then(function() {
        return K.chain([bets.druid]);
      }).then(function() {
        return K.wait(K.still ? 0 : 800);
      }).then(function() {
        page.cierra();
      });
    }).then(function() {
      made.stage.remove();
    });
  }

  /**
   * The facts the child has won for the postcard of the valley: a scene done, a mark of the path.
   *
   * @param {Object} K
   * @return {string[]}
   */
  function factsWon(K) {
    var facts = (data(K).postcard || {}).facts || {};
    var st = K.state;
    return Object.keys(facts).filter(function(id) {
      return [].concat(facts[id].when || []).some(function(w) {
        return (st.marks || []).indexOf(w) >= 0 || st.scenes.some(function(s) {
          return s.code === w && s.done;
        });
      });
    });
  }

  /**
   * The postcard of the valley (2.9), the end of the adventure: bigger than the others, with the whole valley awake, the
   * fact chosen of the Torre, the experiment of the two beans with its table and the child's name; saved as a picture.
   * Drawn by the notebook's postcard of the valley where it is (CL.postal.valle); else on a canvas here.
   *
   * @param {Object} K
   * @param {Function} done When the child closes it.
   */
  function postcard(K, done) {
    var w = words();
    var won = factsWon(K);
    var card = data(K).postcard || {};
    var cfg = T.cfg || {};
    K.app.innerHTML = '';
    var bg = document.createElement('div');
    bg.className = 'pl-postal-fondo';
    bg.style.backgroundImage = 'url("' + (T.artUrl(painting(K, 'valley')) || '') + '")';
    K.app.appendChild(bg);
    var main = document.createElement('main');
    main.className = 'pl-postal pl-valle to-postal';
    main.innerHTML = '<section class="pl-elegir"><h1>' + esc(card.title || t('app_claro_card_choose')) +
      '</h1><div class="pl-rejilla to-datos"></div></section><section class="pl-hecha" hidden><canvas role="img">' +
      '</canvas><div class="pl-acciones"><a class="btn btn-main pl-guardar" download="' +
      esc(t('app_climb_postcard_file')) + '" href="#">' + esc(t('app_climb_postcard_save')) + '</a><button type="button"' +
      ' class="btn pl-otra">' + esc(t('app_climb_postcard_other')) + '</button><button type="button" class="btn ' +
      'btn-soft pl-cerrar">' + esc(t('app_climb_postcard_done')) + '</button></div></section>';
    K.app.appendChild(main);
    var choose = main.querySelector('.pl-elegir');
    var made = main.querySelector('.pl-hecha');
    var canvas = made.querySelector('canvas');
    var draw = function(id) {
      K.note('torsurprise', id);
      choose.hidden = true;
      made.hidden = false;
      var CL = window.CL || {};
      var drawn;
      if (CL.postal && CL.postal.valle) {
        var ch = K.state.chosen || {};
        var hero = K.state.hero || {};
        drawn = CL.postal.valle(canvas, {forma: window.innerHeight > window.innerWidth ? 'alto' : 'ancho',
          datos: {claro: ch.surprise || '', biblioteca: ch.bibsurprise || '', bosque: ch.bossurprise || '',
            jardin: ch.jarsurprise || '', lago: ch.lagsurprise || '', torre: id},
          nombre: cfg.firstname || '', heroe: hero.nameform === 'm' ? 'chico' : 'chica',
          pintura: String((K.state.creature || {}).paint || '').replace(/^paint-/, ''), color: K.pet().filter,
          capas: ((K.state.climb || {}).valley || {}).lit ? ((K.state.climb || {}).valley || {}).lit.reduce(function(o, box, i) {
            o['luz-' + (i + 1)] = {caja: box};
            return o;
          }, {}) : {},
          src: function(name) {
            if (/^dibujo\./.test(name)) {
              return K.pencil(name.slice(7));
            }
            return {valle: T.artUrl(['scene.valle']), 'valle-despierto': T.artUrl(painting(K, 'valley')),
              criatura: K.pet().url, heroe: K.heroPicture()}[name] || (/^luz-\d$/.test(name) ?
              T.artUrl(['scene.valle.' + name]) : '');
          }});
      } else {
        drawn = drawOwn(K, canvas, id, w);
      }
      Promise.resolve(drawn).then(function() {
        main.querySelector('.pl-guardar').href = canvas.toDataURL('image/png');
        canvas.setAttribute('aria-label', t('app_climb_postcard_of', (w.facts[id] || {}).dato || ''));
      });
    };
    main.querySelector('.pl-otra').onclick = function() {
      made.hidden = true;
      choose.hidden = false;
    };
    main.querySelector('.pl-cerrar').onclick = function() {
      if (done) {
        done();
      }
    };
    main.querySelector('.pl-guardar').addEventListener('click', function() {
      K.note('saved', 'yes');
    });
    var grid = main.querySelector('.to-datos');
    (won.length ? won : ['abedul']).forEach(function(id) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'to-dato';
      b.innerHTML = '<strong>' + esc((w.facts[id] || {}).titulo || id) + '</strong><span>' +
        esc((w.facts[id] || {}).dato || '') + '</span>';
      b.onclick = function() {
        draw(id);
      };
      grid.appendChild(b);
    });
    if (won.length <= 1) {
      draw(won[0] || 'abedul');
    }
  }

  /**
   * The postcard of the valley drawn here: the valley awake, the hero and the creature, the title, the fact, the
   * experiment of the two beans with its empty table, and the child's name.
   *
   * @param {Object} K
   * @param {HTMLCanvasElement} canvas
   * @param {string} id The fact.
   * @param {Object} w The words.
   * @return {Promise}
   */
  function drawOwn(K, canvas, id, w) {
    var W = 1600;
    var H = 1000;
    canvas.width = W;
    canvas.height = H;
    var g = canvas.getContext('2d');
    var load = function(src) {
      return new Promise(function(ok) {
        if (!src) {
          ok(null);
          return;
        }
        var im = new Image();
        im.onload = function() {
          ok(im);
        };
        im.onerror = function() {
          ok(null);
        };
        im.src = src;
      });
    };
    return Promise.all([load(T.artUrl(painting(K, 'valley'))), load(K.pet().url), load(K.heroPicture())])
      .then(function(ims) {
        g.fillStyle = '#f6ecd6';
        g.fillRect(0, 0, W, H);
        if (ims[0]) {
          g.drawImage(ims[0], 40, 40, 900, 506);
        }
        if (ims[2]) {
          g.drawImage(ims[2], 80, 340, 130, 190);
        }
        if (ims[1]) {
          g.filter = K.pet().filter || 'none';
          g.drawImage(ims[1], 210, 400, 130, 130);
          g.filter = 'none';
        }
        g.fillStyle = '#2a1d10';
        g.font = 'bold 46px Lexend, sans-serif';
        g.fillText(w.card.titulo, 980, 110);
        var wrap = function(text, x, y, width, lh, font) {
          g.font = font;
          var line = '';
          String(text || '').split(' ').forEach(function(word) {
            var test = line ? line + ' ' + word : word;
            if (g.measureText(test).width > width && line) {
              g.fillText(line, x, y);
              y += lh;
              line = word;
            } else {
              line = test;
            }
          });
          if (line) {
            g.fillText(line, x, y);
          }
          return y + lh;
        };
        var f = w.facts[id] || {};
        var y = wrap(f.titulo, 980, 190, 560, 40, 'bold 34px Lexend, sans-serif');
        y = wrap(f.dato, 980, y, 560, 36, '28px Lexend, sans-serif');
        wrap(w.card.experimento, 40, 620, 1500, 38, '30px Lexend, sans-serif');
        // The table of the two beans: a row for each day, one bean at the window and one in the cupboard.
        g.strokeStyle = '#6b5a44';
        g.lineWidth = 2;
        var cols = [t('app_torre_card_day'), t('app_torre_card_window'), t('app_torre_card_cupboard')];
        for (var r = 0; r < 4; r++) {
          for (var c = 0; c < 3; c++) {
            g.strokeRect(40 + c * 300, 720 + r * 56, 300, 56);
            if (!r) {
              g.font = 'bold 24px Lexend, sans-serif';
              g.fillText(cols[c], 56 + c * 300, 756);
            }
          }
        }
        g.font = 'italic 40px Lexend, sans-serif';
        g.fillText((T.cfg && T.cfg.firstname) || '', 1100, 940);
      });
  }

  T.tower = {arrive: arrive, passage: passage, lantern: lantern, betAgain: betAgain, postcard: postcard,
    /** The first bet, for the tests (and a page opened again in the middle of the session). */
    bet: function(list) {
      if (list) {
        firstBet = list.slice();
      }
      return firstBet.slice();
    }};
})();
