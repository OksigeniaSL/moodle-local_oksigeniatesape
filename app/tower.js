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

  /** @var {number} How tall the hero's picture is drawn, in pixels of the painting: as tall as in the scenes in 3D. */
  var HERO_TALL = 216;

  /** @var {number} Milliseconds for each letter of the chalk on the stone. */
  var CHALK_LETTER = 75;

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
   * @param {number} [k] Pixels of the painting per pixel of the sheet (0.5: painted at twice).
   * @return {Object|null} The sheet.
   */
  function sheetAt(K, box, key, at, clip, tag, k) {
    if (!key || !T.artUrl([key]) || !T.library || !T.library.sheet) {
      return null;
    }
    var sh = T.library.sheet(box, key, k || 0.5, K.still, tag);
    sh.at(at[0], at[1]);
    if (clip) {
      sh.play(clip);
    }
    return sh;
  }

  /**
   * A whole layer of a painting of the packs over it, at (0, 0), where it is in the packs.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {string} key
   * @param {string} [cls]
   * @return {HTMLImageElement|null}
   */
  function layerOn(K, box, key, cls) {
    return key && T.artUrl([key]) ? K.inBox(box, key, [0, 0, 1440, 810], 'to-capa ' + (cls || '')) : null;
  }

  /**
   * A picture of the packs by its anchor: x, y where its anchor goes, its size and anchor in pixels of the picture,
   * at a scale.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {string} key
   * @param {number[]} at
   * @param {number[]} size
   * @param {number[]} [anchor] The centre if not said.
   * @param {string} [cls]
   * @param {number} [k] 0.5 if not said.
   * @return {HTMLImageElement|null}
   */
  function pieceAt(K, box, key, at, size, anchor, cls, k) {
    if (!key || !T.artUrl([key])) {
      return null;
    }
    k = k || 0.5;
    var a = anchor || [size[0] / 2, size[1] / 2];
    return K.inBox(box, key, [at[0] - a[0] * k, at[1] - a[1] * k, size[0] * k, size[1] * k], cls);
  }

  /**
   * A sheet goes from one point to another of the painting (or along a list of them), in a time.
   *
   * @param {Object} sh The sheet.
   * @param {number[][]} pts
   * @param {number} ms
   * @param {boolean} quiet
   * @return {Promise}
   */
  function glide(sh, pts, ms, quiet) {
    if (!sh || pts.length < 2 || quiet) {
      if (sh && pts.length) {
        sh.at(pts[pts.length - 1][0], pts[pts.length - 1][1]);
      }
      return Promise.resolve();
    }
    return new Promise(function(done) {
      var t0 = 0;
      window.requestAnimationFrame(function step(now) {
        t0 = t0 || now;
        var u = Math.min(1, (now - t0) / ms) * (pts.length - 1);
        var i = Math.min(pts.length - 2, Math.floor(u));
        var f = u - i;
        sh.at(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f);
        if (now - t0 < ms) {
          window.requestAnimationFrame(step);
        } else {
          done();
        }
      });
    });
  }

  /**
   * A picture that comes in (or goes) by its opacity.
   *
   * @param {HTMLElement} el
   * @param {boolean} on
   * @param {number} ms
   */
  function fade(el, on, ms) {
    if (!el) {
      return;
    }
    el.style.transition = 'opacity ' + (ms || 600) + 'ms ease';
    if (on) {
      el.style.opacity = '0';
      void el.offsetWidth;
    }
    el.style.opacity = on ? '1' : '0';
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
      // As tall as the hero stands in the scenes in 3D of the place (the duel just before): the still of its model
      // fills nine tenths of its picture.
      // Never so near the left edge that a squarer screen cuts it.
      hero.style.left = (Math.max(h[0], 165) - HERO_TALL * 0.43) + 'px';
      hero.style.top = (h[1] - HERO_TALL) + 'px';
      hero.style.height = HERO_TALL + 'px';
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
      // The second time (an answer kept), a touch bets.
      var book = CL.cuaderno(marco, {tipo: 'polilla', dibujos: K.pencil, elegidos: chosen.slice(), textos: words().book,
        unToque: again === null, alCambiar: function(list) {
          now = list.slice();
        }});
      var stop = again && !chosen.length ? K.nudge(again) : function() {
        return null;
      };
      return book.abre().then(function(list) {
        stop();
        if (again === null) {
          // The second time the page stays for the verdict (betAgain).
          return {list: (list || now).slice(), book: book};
        }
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
      'polilla-druida': t('app_torre_book_druid'), apostado: t('app_claro_book_apostado'), druida: t('app_claro_book_druida'),
      acierto: t('app_climb_bet_stamp_right'), fallo: t('app_climb_bet_stamp_wrong'),
      fallos: t('app_climb_bet_stamp_wrongs')},
    facts: facts, card: {titulo: t('app_torre_card_title'), texto: t('app_torre_card_text'),
      experimento: t('app_torre_card_experiment'),
      firma: t('app_claro_card_sign'), etiqueta: t('app_claro_card_label')}};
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
    // The last knot on top of the Tower, and the wool that ties its door.
    layerOn(K, box, (G.passage || {}).top);
    layerOn(K, box, (G.passage || {}).layer);
    var b = G.bird || {};
    var from = b.from || [260, 300];
    var trunk = b.trunk || [330, 470];
    var bird = sheetAt(K, box, b.sheet || 'spr.herrerillo', from, null, 'button', b.scale);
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
      return K.chain([K.bridge('tower')].concat((G.hook || {}).say || []));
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
    var open = layerOn(K, box, P.open);
    if (open) {
      open.style.opacity = '0';
    }
    layerOn(K, box, P.top);
    var knot = layerOn(K, box, P.layer);
    var pull = P.pull || [800, 520];
    var bird = G.bird || {};
    var own = P.sheet && T.artUrl([P.sheet]);
    // The blue tit that pulls (spr.herrerillo.tira) flies there as the blue tit of «Hoja a hoja», at its size.
    var fly = own ? sheetAt(K, box, bird.sheet || 'spr.herrerillo', bird.trunk || [330, 470], null, null, bird.scale) : null;
    var tug = own ? null : sheetAt(K, box, 'spr.herrerillo', bird.trunk || [330, 470], null, null, bird.scale);
    var flown = K.wait(0);
    if (fly) {
      fly.el.classList.add('to-vuela');
      flown = glide(fly, [bird.trunk || [330, 470]].concat(P.path || [pull]), 1300, K.still).then(function() {
        fly.el.remove();
        tug = sheetAt(K, box, P.sheet, pull, 'agarra', null, P.scale);
        if (tug && P.left) {
          tug.face(true);
        }
        return K.wait(K.still ? 0 : 400);
      }).then(function() {
        return tug ? tug.play('tira') : null;
      });
    } else if (tug) {
      tug.el.classList.add('to-vuela');
      flown = K.wait(K.still ? 0 : 200).then(function() {
        tug.at(pull[0], pull[1]);
        return K.wait(K.still ? 0 : 1200);
      }).then(function() {
        tug.el.classList.remove('to-vuela');
        tug.el.classList.add('to-tira');
        return K.wait(K.still ? 0 : 700);
      });
    }
    return flown.then(function() {
      if (knot) {
        knot.classList.add('to-suelta');
      }
      fade(open, true, 400);
      noise('torre.puerta', 'chime');
      return K.wait(K.still ? 0 : 900);
    }).then(function() {
      return K.chain(P.say);
    }).then(function() {
      // The way on goes by itself after the game's «Seguir»; «Otra», a moment, for who wants another game.
      return K.onward(made.stage, 'to-paso-botones', t('app_torre_again'));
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
    if (S.painting && T.artUrl([S.painting])) {
      return spiral(K, made, S);
    }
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
   * The spiral stairs inside the Tower (its painting, as tall as three screens): the camera goes up it in six
   * seconds by its keys, and through each window, below, a place of the path with its lantern lit and its note.
   *
   * @param {Object} K
   * @param {Object} made The stage of the door.
   * @param {Object} S The stairs of the climb: painting, size, windows (place: view, at, size, sound at), camera.
   * @return {Promise}
   */
  function spiral(K, made, S) {
    var up = document.createElement('div');
    up.className = 'to-escalera to-caracol';
    up.setAttribute('aria-label', t('app_torre_stairs'));
    made.stage.appendChild(up);
    var size = S.size || [1440, 2160];
    var frame = document.createElement('div');
    frame.className = 'to-caracol-marco';
    up.appendChild(frame);
    var tall = document.createElement('div');
    tall.className = 'to-caracol-torre';
    frame.appendChild(tall);
    var pic = document.createElement('img');
    pic.alt = '';
    pic.src = T.artUrl([S.painting]);
    tall.appendChild(pic);
    var views = S.views || {};
    Object.keys(views).forEach(function(p) {
      var v = views[p];
      var src = T.artUrl([v.view]);
      if (!src) {
        return;
      }
      var im = document.createElement('img');
      im.alt = '';
      im.src = src;
      im.className = 'to-caracol-vista';
      im.style.left = (100 * v.at[0] / size[0]) + '%';
      im.style.top = (100 * v.at[1] / size[1]) + '%';
      im.style.width = (100 * v.size[0] / size[0]) + '%';
      im.style.height = (100 * v.size[1] / size[1]) + '%';
      tall.appendChild(im);
    });
    var keys = S.camera || [[0, size[1] - 810], [6, 0]];
    var secs = keys[keys.length - 1][0];
    var place = function(y) {
      tall.style.transform = 'translateY(' + (-100 * y / size[1]) + '%)';
    };
    noise('torre.subida', 'steps');
    if (K.still) {
      place(keys[keys.length - 1][1]);
      return K.wait(0).then(function() {
        up.remove();
      });
    }
    var heard = {};
    return new Promise(function(done) {
      var t0 = 0;
      window.requestAnimationFrame(function step(now) {
        t0 = t0 || now;
        var s2 = Math.min(secs, (now - t0) / 1000);
        var i = 0;
        while (i < keys.length - 2 && keys[i + 1][0] < s2) {
          i++;
        }
        var a = keys[i];
        var b = keys[i + 1] || a;
        var f = b[0] > a[0] ? (s2 - a[0]) / (b[0] - a[0]) : 1;
        f = f * f * (3 - 2 * f);
        place(a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, f)));
        Object.keys(views).forEach(function(p) {
          if (!heard[p] && s2 >= (views[p].sound || 0)) {
            heard[p] = true;
            noise('torre.subida.' + p);
          }
        });
        if (s2 < secs) {
          window.requestAnimationFrame(step);
        } else {
          up.classList.add('to-arriba');
          K.wait(500).then(done);
        }
      });
    }).then(function() {
      up.remove();
    });
  }

  /**
   * The creature in 3D at the end (2.7), where the device can draw it and its model is in the packs: the GLB of its
   * branch (fur, feathers or scales), on a canvas of its own over its picture (which hides while the model is drawn).
   * dance(): its clip «baile», its five verbs in a row; grow(): its clip «grow», and then the model of its grown-up
   * form (creature.3.<branch>), as big as where «grow» ends. Less movement, no WebGL or a model that fails: nothing,
   * and the picture does it.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {HTMLElement} pet The picture of the creature.
   * @return {Object} dance() and grow(), each a Promise, where it is in 3D.
   */
  function grown3d(K, box, pet) {
    var c = K.state.creature || {};
    var coat = c.coat && c.coat !== 'none' ? c.coat : 'fur';
    var find = function(stage) {
      return T.model && T.model.find ? T.model.find('creature.' + stage + '.' + coat) : null;
    };
    var found = find(2);
    var grownUp = find(3);
    var api = {};
    if (K.still || !found) {
      return api;
    }
    var CW = 320;
    var CH = 260;
    var TALL = 120;
    var FEET = 0.82;
    var canvas = document.createElement('canvas');
    canvas.className = 'cl-pieza to-kapo3d';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.width = CW + 'px';
    canvas.style.height = CH + 'px';
    canvas.style.filter = K.pet().filter;
    box.appendChild(canvas);
    var THREE;
    var renderer;
    var three;
    var camera;
    var mixer;
    var model;
    var acts = {};
    var then = 0;
    var ready = null;
    var gone = function() {
      if (renderer) {
        renderer.dispose();
        renderer = null;
      }
      canvas.remove();
      pet.classList.remove('to-oculta');
    };
    var load = function(glb) {
      return new Promise(function(resolve, reject) {
        var loader = new THREE.GLTFLoader();
        if (THREE.MeshoptDecoder) {
          loader.setMeshoptDecoder(THREE.MeshoptDecoder);
        }
        loader.load(glb, resolve, undefined, reject);
      });
    };
    var hideLight = function(m) {
      m.traverse(function(o) {
        if (o.name === 'luz' || (o.material && o.material.name === 'luz')) {
          o.visible = false;
        }
      });
    };
    var put = function(gltf) {
      if (model) {
        three.remove(model);
      }
      model = gltf.scene;
      hideLight(model);
      model.rotation.y = 0.45;
      three.add(model);
      mixer = new THREE.AnimationMixer(model);
      acts = {};
      gltf.animations.forEach(function(clip) {
        acts[clip.name] = mixer.clipAction(clip);
      });
      if (acts.idle) {
        acts.idle.play();
      }
    };
    var once = function(name) {
      var a = acts[name];
      if (!a || !mixer) {
        return Promise.resolve(false);
      }
      return new Promise(function(done) {
        a.reset();
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
        a.play();
        if (acts.idle) {
          acts.idle.crossFadeTo(a, 0.25, false);
        }
        var back = function(e) {
          if (e.action === a) {
            mixer.removeEventListener('finished', back);
            done(true);
          }
        };
        mixer.addEventListener('finished', back);
        setTimeout(function() {
          mixer.removeEventListener('finished', back);
          done(true);
        }, (a.getClip().duration + 1) * 1000);
      });
    };
    var toIdle = function(name) {
      var a = acts[name];
      if (a && acts.idle) {
        acts.idle.reset().play();
        a.crossFadeTo(acts.idle, 0.3, false);
      }
    };
    var frame = function(ms) {
      if (!renderer) {
        return;
      }
      if (!document.body.contains(canvas)) {
        gone();
        return;
      }
      var cs = getComputedStyle(pet);
      var x = parseFloat(cs.left) + (parseFloat(cs.width) || 110) / 2;
      var y = parseFloat(cs.top) + (parseFloat(cs.height) || 110);
      var dt = then ? Math.min(0.1, (ms - then) / 1000) : 0;
      then = ms;
      canvas.style.left = (x - CW / 2) + 'px';
      canvas.style.top = (y - CH * FEET) + 'px';
      mixer.update(dt);
      renderer.render(three, camera);
      requestAnimationFrame(frame);
    };
    ready = T.model.load().then(function(lib) {
      THREE = lib;
      return load(found.glb);
    }).then(function(gltf) {
      if (!document.body.contains(canvas)) {
        gone();
        return false;
      }
      renderer = new THREE.WebGLRenderer({canvas: canvas, alpha: true, antialias: true});
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.setSize(CW, CH, false);
      three = new THREE.Scene();
      // The light of dawn on the roof, warm from the east, and the sky's.
      three.add(new THREE.HemisphereLight(0xfff0dc, 0x4a4250, 1.45));
      var sun = new THREE.DirectionalLight(0xffd7a8, 1.5);
      sun.position.set(-2, 2.5, 2);
      three.add(sun);
      put(gltf);
      // The camera by the creature as it is now: the grown-up one, 1.15 times as tall, fits too.
      var bounds = new THREE.Box3().setFromObject(model);
      var h = bounds.max.y - bounds.min.y;
      var tall = h * CH / TALL;
      var wide = tall * CW / CH;
      camera = new THREE.OrthographicCamera(-wide / 2, wide / 2, tall * FEET, -tall * (1 - FEET), -50, 50);
      camera.position.set(0, bounds.min.y, 10);
      camera.lookAt(0, bounds.min.y, 0);
      requestAnimationFrame(function(ms) {
        frame(ms);
        pet.classList.add('to-oculta');
      });
      return true;
    }).catch(function() {
      gone();
      return false;
    });
    api.dance = function() {
      return ready.then(function(ok) {
        if (!ok || !acts.baile) {
          return false;
        }
        return once('baile').then(function() {
          toIdle('baile');
          return true;
        });
      });
    };
    api.grow = function() {
      return ready.then(function(ok) {
        if (!ok) {
          return false;
        }
        return once('grow').then(function() {
          if (!grownUp) {
            toIdle('grow');
            return true;
          }
          return load(grownUp.glb).then(function(g3) {
            put(g3);
            return once('happy');
          }).then(function() {
            toIdle('happy');
            return true;
          }).catch(function() {
            toIdle('grow');
            return true;
          });
        });
      });
    };
    return api;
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
    var top = layerOn(K, box, L.top);
    var pet = group(K, box);
    pet.classList.add('to-mascota');
    var body = grown3d(K, box, pet);
    // The Embrollo on the lantern: the one of its sheets, that shrinks to a ball, or the figure of always.
    var seat = L.seat || (G.quiet || {}).seat || [760, 470];
    var E = L.embrollo || {};
    var shrinker = sheetAt(K, box, E.shrink, seat, null);
    var ball = shrinker ? null : K.figure(box, 'cl-pieza bi-rueda to-ovillo', 'figure.embrollo');
    if (ball) {
      ball.style.left = (seat[0] - 45) + 'px';
      ball.style.top = (seat[1] - 80) + 'px';
    }
    var wool = null;
    var lamp = T.artUrl([L.light || 'layer.torre-cima.luz']) ? K.inBox(box, L.light || 'layer.torre-cima.luz',
      [0, 0, 1440, 810], 'cl-luz') : null;
    var valley = null;
    var chalkUp = null;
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
        noise('torre.hebras', 'whoosh');
        if (top) {
          top.classList.add('to-suelta');
        }
        if (shrinker) {
          shrinker.play('encoge');
          return say(bt.say);
        }
        ball.classList.add('to-encoge');
        return say(bt.say);
      },
      sneeze: function() {
        var feet = [(G.druid || [420, 790])[0] + 40, (G.druid || [420, 790])[1] - 10];
        noise('ojo.estornudo', 'sneeze');
        if (shrinker) {
          shrinker.el.remove();
          wool = sheetAt(K, box, E.ball, seat, 'estornuda');
          if (wool) {
            return wool.play('estornuda').then(function() {
              wool.play('rueda');
              return glide(wool, [seat, [seat[0], (G.druid || [420, 790])[1] - 10], feet], 1200, quiet || skip);
            }).then(function() {
              wool.play('quieto');
            });
          }
        }
        if (!ball) {
          return wait(600);
        }
        ball.classList.add('to-rueda');
        ball.style.left = ((G.druid || [420, 790])[0] - 10) + 'px';
        ball.style.top = ((G.druid || [420, 790])[1] - 70) + 'px';
        return wait(600);
      },
      pick: function(bt) {
        return say(bt.say);
      },
      basket: function(bt) {
        var bsk = (G.basket || {}).at || [820, 640];
        var C = G.basket || {};
        noise('torre.cesto', 'tap');
        if (wool && C.back && T.artUrl([C.back])) {
          // The basket in two layers, the ball between them: it jumps in, turns twice and curls up.
          var size = C.size || [152, 221];
          var anc = C.anchor || [76, 206];
          pieceAt(K, box, C.back, bsk, size, anc, 'to-cesto-pieza to-cesto-fondo');
          var jump = C.jump || [-13.9, 231.3];
          wool.el.remove();
          wool = sheetAt(K, box, E.ball, [bsk[0] - anc[0] * 0.5 + jump[0] * 0.5, bsk[1] - anc[1] * 0.5 + jump[1] * 0.5],
            null);
          pieceAt(K, box, C.front, bsk, size, anc, 'to-cesto-pieza to-cesto-frente');
          if (wool) {
            wool.el.classList.add('to-en-cesto');
          }
          var played = wool ? wool.play('al_cesto') : Promise.resolve();
          return played.then(function() {
            if (wool) {
              var ins = C.inside || anc;
              wool.at(bsk[0] + (ins[0] - anc[0]) * 0.5, bsk[1] + (ins[1] - anc[1]) * 0.5);
              wool.play('vueltas');
            }
            return say(bt.say);
          }).then(function() {
            if (wool) {
              wool.play('duerme');
            }
            noise('torre.ronroneo');
          });
        }
        var basket = document.createElement('div');
        basket.className = 'cl-pieza to-cesto';
        basket.style.left = (bsk[0] - 50) + 'px';
        basket.style.top = (bsk[1] - 40) + 'px';
        var src = T.artUrl(['thing.torre.cesto']);
        basket.innerHTML = src ? '<img src="' + esc(src) + '" alt="">' : '<span></span>';
        box.appendChild(basket);
        if (wool) {
          wool.at(bsk[0], bsk[1] - 10);
        } else if (ball) {
          ball.style.left = (bsk[0] - 30) + 'px';
          ball.style.top = (bsk[1] - 55) + 'px';
          ball.classList.add('to-dentro');
        }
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
        var awake = T.artUrl([(bt.painting || 'scene.valle.despierto') + '.luz-1']);
        return lights.reduce(function(p, pair, i) {
          return p.then(function() {
            var bx = lit[i];
            var key = 'scene.valle.luz-' + (i + 1);
            if (awake) {
              var whole = K.inBox(vbox, (bt.painting || 'scene.valle.despierto') + '.luz-' + (i + 1), [0, 0, 1440, 810],
                'to-luz-lugar');
              void whole.offsetWidth;
              whole.classList.add('to-enciende');
            } else if (bx && T.artUrl([key])) {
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
          var flat = function() {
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
          };
          if (!body.dance) {
            return flat();
          }
          VERBS.forEach(function(v, i) {
            setTimeout(function() {
              noise('torre.verbo.' + v);
            }, quiet ? 0 : i * 1400);
          });
          return body.dance().then(function(did) {
            if (!did) {
              return flat();
            }
            K.note('tordance', 'yes');
            return null;
          });
        });
      },
      grow: function(bt) {
        // The light of the six lanterns comes down to the creature, which grows into its grown-up form: in 3D where
        // it is, else its picture.
        noise('torre.crece', 'fanfare.lantern');
        var grown = body.grow ? body.grow() : Promise.resolve(false);
        return grown.then(function(did) {
          return did ? say(bt.say) : BEATS.flatGrow(bt);
        });
      },
      flatGrow: function(bt) {
        var c = K.state.creature || {};
        var coat = c.coat && c.coat !== 'none' ? c.coat : 'fur';
        var big = T.artUrl(['creature.3.' + coat, 'creature.3.fur']);
        pet.classList.add('to-crece');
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
        var text = String(bt.text || '').replace('{nombre}', who).replace(/\s+\./, '.');
        var Ch = L.chalk || {};
        K.note('torname', who ? 'yes' : 'none');
        if (Ch.key && T.artUrl([Ch.key])) {
          chalkUp = chalkClose(K, box, Ch, text, quiet || skip);
          return chalkUp.written;
        }
        var at = Array.isArray(Ch) ? Ch : Ch.at || [760, 600];
        var chalk = document.createElement('p');
        chalk.className = 'cl-pieza to-tiza to-tiza-suelta';
        chalk.style.left = (at[0] - 220) + 'px';
        chalk.style.top = (at[1] - 30) + 'px';
        chalk.textContent = text;
        box.appendChild(chalk);
        noise('torre.tiza.1', 'tap');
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
      return chalkUp ? chalkUp.shut(stage, quiet || skip) : null;
    }).then(function() {
      if (!seen) {
        // The first time the end ends on the stone: the postcard comes right behind. The roof with what answers for
        // whoever comes is for the visits after.
        return null;
      }
      T.fx.ambient('day', 'torre-azotea');
      answers(K, box, pet, wool);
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
   * The chalk, close (2.7): the camera goes from the foot of the lantern to its face of stone, which fills the screen,
   * and the words are written on it letter by letter, in chalk. It stays until the child touches «Seguir» (shut), so that
   * it can be read aloud and photographed; then a mark of chalk stays on the foot of the lantern.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {Object} Ch The chalk of the climb: key, size and text (the box of the words) of the piece, mark.
   * @param {string} text
   * @param {boolean} quick Without waiting: the words are there at once.
   * @return {Object} written (a promise), shut(stage, quick) (a promise).
   */
  function chalkClose(K, box, Ch, text, quick) {
    var sz = Ch.size || [720, 360];
    var tb = Ch.text || [191, 93, 528, 284];
    var from = Ch.mark || [715, 605];
    // The face of stone covers the painting, as a painting covers the screen.
    var s = Math.max(1440 / sz[0], 810 / sz[1]);
    var ox = (1440 - sz[0] * s) / 2;
    var oy = (810 - sz[1] * s) / 2;
    var plate = document.createElement('div');
    plate.className = 'cl-pieza to-piedra';
    plate.setAttribute('role', 'img');
    plate.setAttribute('aria-label', text);
    plate.style.transformOrigin = from[0] + 'px ' + from[1] + 'px';
    var img = document.createElement('img');
    img.alt = '';
    img.src = T.artUrl([Ch.key]);
    img.style.left = ox + 'px';
    img.style.top = oy + 'px';
    img.style.width = (sz[0] * s) + 'px';
    img.style.height = (sz[1] * s) + 'px';
    plate.appendChild(img);
    var words = document.createElement('p');
    words.className = 'to-tiza';
    words.setAttribute('aria-hidden', 'true');
    words.style.left = (ox + tb[0] * s) + 'px';
    words.style.top = (oy + tb[1] * s) + 'px';
    words.style.width = ((tb[2] - tb[0]) * s) + 'px';
    words.style.height = ((tb[3] - tb[1]) * s) + 'px';
    // Big enough to read from the back of a room; smaller only for a long name.
    words.style.fontSize = (text.length > 34 ? 72 : 88) + 'px';
    var n = 0;
    text.split(/\s+/).forEach(function(word) {
      var w = document.createElement('span');
      w.className = 'to-palabra';
      Array.from(word).forEach(function(ch) {
        var l = document.createElement('span');
        l.className = 'to-letra';
        l.textContent = ch;
        l.style.animationDelay = (n++ * CHALK_LETTER) + 'ms';
        w.appendChild(l);
      });
      words.appendChild(w);
    });
    plate.appendChild(words);
    box.appendChild(plate);
    void plate.offsetWidth;
    plate.classList.add('to-se-ve');
    var write = function() {
      words.classList.add('to-escribe');
      if (quick) {
        return Promise.resolve();
      }
      // The scratch of the chalk while it writes, a stroke every few letters.
      var strokes = Math.max(1, Math.round(n / 6));
      for (var i = 0; i < strokes; i++) {
        setTimeout(function(v) {
          noise('torre.tiza.' + v, 'tap');
        }, i * CHALK_LETTER * 6, (i % 3) + 1);
      }
      return K.wait(n * CHALK_LETTER + 500);
    };
    var written = quick ? write() : K.wait(1150).then(write);
    var shut = function(stage, fast) {
      var close = function() {
        plate.classList.remove('to-se-ve');
        if (from) {
          var dab = document.createElement('div');
          dab.className = 'cl-pieza to-tiza-mancha';
          dab.style.left = (from[0] - 30) + 'px';
          dab.style.top = (from[1] - 14) + 'px';
          box.appendChild(dab);
        }
        return K.wait(fast ? 0 : 700).then(function() {
          plate.remove();
        });
      };
      if (fast) {
        return close();
      }
      var go = document.createElement('div');
      go.className = 'adventure-choices adventure-seguir cl-seguir to-salta';
      go.innerHTML = '<button type="button" class="btn btn-main">' + esc(t('app_adventure_go_on')) + '</button>';
      stage.appendChild(go);
      return new Promise(function(done) {
        go.querySelector('button').onclick = function() {
          go.remove();
          done();
        };
      }).then(close);
    };
    return {written: written, shut: shut};
  }

  /**
   * The things of the roof for whoever comes, with their art (art: of each one in the climb): what is always there
   * (its layers, its piece quiet) is put now; touch(n) plays what it does the n-th time it is touched. Each kind is one
   * way of answering; without its art in the packs, nothing is put and touch() does nothing (the sound and the words
   * stay).
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {Object} A The art of the thing: kind, layers, sheet, at, and what its kind uses.
   * @return {Object} touch(n).
   */
  function toy(K, box, A) {
    var quiet = K.still;
    var none = {touch: function() {
      return null;
    }};
    if (!A || !A.kind) {
      return none;
    }
    (A.layers || []).forEach(function(k) {
      layerOn(K, box, k);
    });
    var sh = A.sheet && !A.hidden ? sheetAt(K, box, A.sheet, A.at, A.idle) : null;
    var later = function(ms) {
      return K.wait(quiet ? 0 : ms);
    };
    var after = function(ms, fn) {
      setTimeout(fn, quiet ? 0 : ms);
    };
    var plays = function(sheet, clips) {
      return clips.reduce(function(p, c) {
        return p.then(function() {
          return sheet ? sheet.play(c) : null;
        });
      }, Promise.resolve());
    };
    // A close look in a round lens over the painting: a picture, and what plays in it.
    var lens = function(key, size, ms) {
      var w = Math.round((size || [600, 600])[0] * 0.5);
      var h = Math.round((size || [600, 600])[1] * 0.5);
      var c = document.createElement('div');
      c.className = 'cl-pieza to-lente';
      c.style.left = (720 - w / 2) + 'px';
      c.style.top = (380 - h / 2) + 'px';
      c.style.width = w + 'px';
      c.style.height = h + 'px';
      var src = key ? T.artUrl([key]) : '';
      c.innerHTML = src ? '<img src="' + esc(src) + '" alt="">' : '';
      box.appendChild(c);
      void c.offsetWidth;
      c.classList.add('to-se-ve');
      if (ms) {
        after(ms, function() {
          c.classList.remove('to-se-ve');
          after(500, function() {
            c.remove();
          });
        });
      }
      return c;
    };
    var KINDS = {
      // It plays one clip, and the next time another (the weathervane, the bell, the living stones).
      play: function(n) {
        var list = (n % 2 === 0 && A.again) ? A.again : A.clips || [];
        return plays(sh, list);
      },
      // A drop falls on it and its green comes up; it goes grey again slowly (the lichen).
      drop: function() {
        var green = pieceAt(K, box, A.green, A.at, A.size, null, 'to-capa');
        var drop = sheetAt(K, box, A.drop, [A.at[0], A.at[1] - 60], null);
        var go = drop ? glide(drop, [[A.at[0], A.at[1] - 60], A.at], 350, quiet).then(function() {
          return drop.play('salpica');
        }) : Promise.resolve();
        if (drop) {
          drop.play('cae');
        }
        return go.then(function() {
          if (drop) {
            drop.el.remove();
          }
          fade(green, true, 800);
          after(10000, function() {
            fade(green, false, 3000);
            after(3100, function() {
              if (green) {
                green.remove();
              }
            });
          });
        });
      },
      // It runs into the crack and comes back to the sun after a while (the lizard).
      hide: function() {
        if (!sh) {
          return null;
        }
        return sh.play('alerta').then(function() {
          sh.play('corre');
          return glide(sh, [A.at, A.hole], 500, quiet);
        }).then(function() {
          return sh.play('se_mete');
        }).then(function() {
          sh.el.style.visibility = 'hidden';
          after(9000, function() {
            sh.at(A.at[0], A.at[1]);
            sh.play(A.idle || 'al_sol');
            sh.el.style.visibility = '';
            fade(sh.el, true, 600);
          });
        });
      },
      // The chicks peep out and cheep; a parent comes with food and goes (the swifts).
      nest: function() {
        var chicks = sheetAt(K, box, A.chicks, A.at, 'asoman');
        var parent = sheetAt(K, box, A.parent, A.from, 'vuela');
        if (chicks) {
          chicks.play('asoman').then(function() {
            chicks.play('chillan');
          });
        }
        if (!parent) {
          return later(1200);
        }
        return glide(parent, [A.from, A.grab], 600, quiet).then(function() {
          parent.play('agarrado');
          if (chicks) {
            chicks.play('piden');
          }
          return later(1300);
        }).then(function() {
          parent.play('vuela');
          return glide(parent, [A.grab, A.from], 600, quiet);
        }).then(function() {
          parent.el.remove();
          return chicks ? chicks.play('se_meten') : null;
        }).then(function() {
          if (chicks) {
            chicks.el.remove();
          }
        });
      },
      // Something comes out once in front of the painting and goes (the gargoyle's water).
      spit: function() {
        var fx = sheetAt(K, box, A.fx, A.at, null);
        return fx ? fx.play(A.clip || 'escupe').then(function() {
          fx.el.remove();
        }) : null;
      },
      // It is not there until it is touched: it sprouts and holds on (the ivy).
      grow: function(n) {
        if (n > 1) {
          return null;
        }
        var ivy = sheetAt(K, box, A.sheet, A.at, null);
        return plays(ivy, ['brota', 'se_agarra', 'agarrada']);
      },
      // It turns to the valley and one of its places comes out round, each time another (the spyglass).
      look: function(n) {
        var views = A.views || [];
        var key = views[(n - 1) % Math.max(1, views.length)];
        var turned = sh ? sh.play('gira') : Promise.resolve();
        return turned.then(function() {
          var v = pieceAt(K, box, key, A.view, [520, 520], null, 'to-vista');
          fade(v, true, 400);
          return later(3000).then(function() {
            fade(v, false, 400);
            return later(400);
          }).then(function() {
            if (v) {
              v.remove();
            }
            return sh ? sh.play('vuelve') : null;
          });
        });
      },
      // The sleeper: under the lens, dry; a drop, and it wakes and walks over the moss, which turns green.
      sleeper: function() {
        var moss = pieceAt(K, box, A.green, A.at, A.size, null, 'to-capa');
        var c = lens(A.close, [600, 601], 0);
        var green = A.closeGreen && T.artUrl([A.closeGreen]) ? document.createElement('img') : null;
        if (green) {
          green.alt = '';
          green.src = T.artUrl([A.closeGreen]);
          green.className = 'to-lente-encima';
          c.appendChild(green);
        }
        var bug = T.library && T.artUrl([A.bear]) ? T.library.sheet(c, A.bear, 0.5, quiet) : null;
        if (bug) {
          bug.at(150, 240);
          bug.play('seco');
        }
        var dropc = T.library && T.artUrl([A.dropClose]) ? T.library.sheet(c, A.dropClose, 0.5, quiet) : null;
        return later(900).then(function() {
          if (dropc) {
            dropc.at(150, 230);
            return dropc.play('cae').then(function() {
              return dropc.play('salpica');
            });
          }
          return null;
        }).then(function() {
          if (dropc) {
            dropc.el.remove();
          }
          fade(green, true, 700);
          fade(moss, true, 700);
          return bug ? bug.play('despierta') : null;
        }).then(function() {
          if (bug) {
            bug.play('anda');
          }
          return later(3500);
        }).then(function() {
          c.classList.remove('to-se-ve');
          return later(500);
        }).then(function() {
          c.remove();
        });
      },
      // Two jars: flies come to the open one; another day, little worms in it and none in the covered one (Redi).
      jars: function(n) {
        if (n === 1) {
          var flies = [0, 1, 2].map(function(i) {
            var f = sheetAt(K, box, A.fly, A.from, 'vuela');
            if (f) {
              after(i * 250, function() {
                glide(f, [A.from, i === 0 ? A.gauze : A.mouth, i === 0 ? A.from : A.meat], 1400, quiet).then(function() {
                  if (i === 0) {
                    f.el.remove();
                  } else {
                    f.play('posada');
                  }
                });
              });
            }
            return f;
          });
          lens(A.close, [640, 427], 3200);
          return later(4000).then(function() {
            flies.forEach(function(f) {
              if (f) {
                f.el.remove();
              }
            });
          });
        }
        var worms = layerOn(K, box, A.worms);
        fade(worms, true, 500);
        lens(A.closeWorms, [640, 427], 3600);
        return later(3600);
      },
      // It is seen inside, full of water like a bottle; the sun beats on it; then all goes (the cactus).
      inside: function() {
        var inside = layerOn(K, box, A.inside);
        fade(inside, true, 600);
        var sun = sheetAt(K, box, A.sun, A.sunAt, null);
        var shine = sun ? sun.play('pega') : Promise.resolve();
        return shine.then(function() {
          return later(4000);
        }).then(function() {
          fade(inside, false, 600);
          if (sun) {
            sun.el.remove();
          }
          return later(600);
        }).then(function() {
          if (inside) {
            inside.remove();
          }
        });
      },
      // Three birds come to the feeder one after another, each takes its food with its beak, and goes (the beaks).
      beaks: function() {
        return (A.birds || []).reduce(function(p, b) {
          return p.then(function() {
            var bird = sheetAt(K, box, b.sheet, b.from, b.fly ? 'vuela' : 'posado');
            if (!bird) {
              return null;
            }
            if (b.flip) {
              bird.face(true);
            }
            noise(String(b.sound || '').replace(/^sound\./, ''));
            return glide(bird, [b.from, b.at], 600, quiet).then(function() {
              return bird.play('posado');
            }).then(function() {
              if (b.close) {
                lens(b.close, b.closeSize, 1500);
              }
              return bird.play('come');
            }).then(function() {
              return later(900);
            }).then(function() {
              if (b.fly) {
                bird.play('vuela');
              }
              return glide(bird, [b.at, b.from], 600, quiet);
            }).then(function() {
              bird.el.remove();
            });
          });
        }, Promise.resolve());
      },
      // What looks like a dry leaf opens two painted eyes; the blue tit that came near turns and goes (the butterfly).
      eyes: function() {
        var tit = A.bird ? sheetAt(K, box, A.bird.sheet, A.bird.from, null, null, A.bird.scale) : null;
        var came = tit ? glide(tit, [A.bird.from, A.bird.near], 800, quiet) : Promise.resolve();
        if (tit) {
          tit.face(true);
        }
        return came.then(function() {
          return sh ? sh.play('abre') : null;
        }).then(function() {
          if (sh) {
            sh.play('abierta');
          }
          if (tit) {
            tit.face(false);
            return glide(tit, [A.bird.near, A.bird.away], 700, quiet);
          }
          return null;
        }).then(function() {
          if (tit) {
            tit.el.remove();
          }
          return later(3000);
        }).then(function() {
          return sh ? sh.play('cierra') : null;
        }).then(function() {
          if (sh) {
            sh.play(A.idle || 'cerrada');
          }
        });
      }
    };
    var busy = false;
    return {touch: function(n) {
      var f = KINDS[A.kind];
      if (!f || busy) {
        return null;
      }
      busy = true;
      return Promise.resolve(f(n)).then(function() {
        busy = false;
      }, function() {
        busy = false;
      });
    }};
  }

  /**
   * What answers for whoever comes (2.10), by day on the roof: the eight things that answer, the sleeper, the surprise,
   * the basket and the four secrets, each once, for what the child does; and the hint of the hero's role. No gems, no
   * counter.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {HTMLElement} pet
   * @param {Object} [wool] The ball asleep in the basket, its sheet.
   */
  function answers(K, box, pet, wool) {
    var G = data(K);
    // By day: the painting of the roof by day (with the lantern lit and the box open of its own), where it is.
    var day = G.day && T.artUrl([G.day]);
    var pic = box.querySelector('img');
    if (day && pic) {
      pic.src = day;
      Array.prototype.forEach.call(box.querySelectorAll('.cl-luz'), function(el) {
        el.remove();
      });
    }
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
      var play = toy(K, box, it.art);
      var n = 0;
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
        n++;
        play.touch(n);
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
      if (wool && !wool.peeping) {
        wool.peeping = true;
        wool.play('asoma').then(function() {
          wool.peeping = false;
          wool.play('duerme');
        });
      }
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
      }
      // Said with what it is about: the ring and the druid first (the blind player of the third whole path heard the
      // hero's line alone and took it for a clue of another place); the ring stays until the hero has said it.
      var about = t('app_climb_hint_intro');
      return K.chain(about.charAt(0) === '[' ? [mine.hint] : [['druida-mayor', about], mine.hint]).then(function() {
        return K.wait(K.still ? 4000 : 1800);
      }).then(function() {
        var shown = box.querySelector('.fo-pista');
        if (shown) {
          shown.remove();
        }
      });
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
    // The question was «if the trunk turns black», and the birch of the game is white: here the trunk is seen black
    // with soot, and she says so before the bet (the blind player of the second whole path never saw it black).
    var soot = T.artUrl(['scene.ojo.hollin']);
    var made = scene(K, 'cl-apuesta to-apuesta-otra', ['scene.ojo.hollin'].concat(painting(K, 'roof')));
    var again = K.betSecond ? K.betSecond(bets.again) : bets.again;
    var said = t('app_torre_bet_soot');
    K.chain(soot && said && said.charAt(0) !== '[' ? [['druida-mayor', said], again] : [again]);
    if (!firstBet.length && K.kept) {
      // Opened again after a reload: the first bet as the server kept it.
      firstBet = K.kept('torbetstart');
    }
    return bet(K, made.stage, firstBet.slice(), null).then(function(got) {
      var list = Array.isArray(got) ? got : got.list;
      K.note('torbetend', list[0] || 'none');
      // On the child's own page: the right one ringed, the stamp, and the druid's own bet said apart.
      // And what closes it, from the real world (the blind player of the third whole path found it only in the soot,
      // a place of more, after the end): Manchester.
      var real = t('app_torre_bet_real');
      return K.betSeen(Array.isArray(got) ? null : got.book, bets.druid, real.charAt(0) === '[' ? null : ['druida-mayor', real]);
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
    if (K.ends) {
      K.ends(main);
    }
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

  T.tower = {arrive: arrive, passage: passage, lantern: lantern, betAgain: betAgain, betFirst: true, postcard: postcard,
    /** The first bet, for the tests (and a page opened again in the middle of the session). */
    bet: function(list) {
      if (list) {
        firstBet = list.slice();
      }
      return firstBet.slice();
    }};
})();
