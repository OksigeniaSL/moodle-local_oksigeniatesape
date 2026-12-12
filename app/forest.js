/**
 * The Bosque on the path, the third lantern (the senses): what happens there that is not in a scene, over its painting
 * (the small clearing of the duel at dusk, with the ray of the moon), as the Library does (app/library.js), whose sheets
 * of frames it takes. Its data is the `forest` block of the climb of the mission; its words, the language strings
 * app_bosque_*.
 *
 * - arrive: the bat of the Library flutters in front of the trunks; touched (or at second 5) it turns once over the
 *   hero and goes in between the trees, the guide of today; the druid, the hero and the creature come in; the hook
 *   (how does it hunt moths without light?) and the first bet in her notebook (the eye, the nose or the ear); the
 *   Embrollo rolls up a trunk and throws its ball at the sky, and the tangle covers the moon. Then the wood of
 *   «A oscuras» is played (its scene).
 * - passage: won the wood, the tangle opens by a hole, the ray of the moon comes in; along the path, or another night.
 * - lantern: the lantern on its stump lights; the creature grows a little and puts its nose to the ground, and follows
 *   three trails; then what answers for whoever comes (where its art is) and «Seguir».
 * - betAgain: the same page of the notebook, and the druid's own page.
 * - postcard: the postcard of the Bosque, with the facts won.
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

  /** @var {string[]} The first bet of the child, kept on the page for the second one. */
  var firstBet = [];

  /** @var {string[]} The facts of the postcard of the Bosque. */
  var FACTS = ['eco', 'orejas', 'cueva', 'cigarra', 'mariposa', 'flor', 'lechuza', 'caracol', 'bolita'];

  /**
   * The block of the Bosque in the climb of the mission.
   *
   * @param {Object} K The climb's pieces.
   * @return {Object}
   */
  function data(K) {
    return (K.state.climb || {}).forest || {};
  }

  /**
   * The painting of the place.
   *
   * @param {Object} K
   * @return {string}
   */
  function painting(K) {
    return data(K).painting || 'scene.bosque-claro';
  }

  /**
   * The words of the pieces of the Bosque, from the language strings: the notebook, the facts and the postcard.
   *
   * @return {Object} book, facts ({id: {titulo, dato}}) and card.
   */
  function words() {
    var facts = {};
    FACTS.forEach(function(id) {
      facts[id] = {titulo: t('app_bosque_fact_' + id), dato: t('app_bosque_fact_' + id + '_text')};
    });
    return {book: {murcielago: t('app_biblio_book_bat'), ojo: t('app_bosque_book_eye'), nariz: t('app_bosque_book_nose'),
      oreja: t('app_bosque_book_ear'), 'sentidos-druida': t('app_bosque_book_druid'),
      apostado: t('app_claro_book_apostado'), druida: t('app_claro_book_druida'),
      'sentidos-pregunta': t('app_bosque_book_question'), acierto: t('app_climb_bet_stamp_right'), fallo: t('app_climb_bet_stamp_wrong'),
      fallos: t('app_climb_bet_stamp_wrongs')}, facts: facts,
    card: {titulo: t('app_bosque_card_title'), texto: t('app_bosque_card_text'), frase: t('app_claro_card_fact'),
      probar: t('app_claro_card_try'), experimento: t('app_bosque_card_experiment'),
      firma: t('app_claro_card_sign'), etiqueta: t('app_claro_card_label')}};
  }

  /**
   * A stage over the page with the painting of the place in its box.
   *
   * @param {Object} K
   * @param {string} cls
   * @return {Object} stage, box.
   */
  function scene(K, cls) {
    var stage = document.createElement('div');
    stage.className = 'op-claro fo-claro ' + cls;
    K.app.appendChild(stage);
    var box = K.paintingBox(stage).box;
    K.inBox(box, painting(K), [0, 0, 1440, 810]);
    return {stage: stage, box: box};
  }

  /**
   * Where a point goes along a route of points [x, y, second], at a second.
   *
   * @param {number[][]} route
   * @param {number} s
   * @return {number[]} x, y, and whether it goes right (1) or left (0).
   */
  function along(route, s) {
    var i = 0;
    while (i < route.length - 2 && route[i + 1][2] <= s) {
      i++;
    }
    var a = route[i];
    var c = route[Math.min(route.length - 1, i + 1)];
    var u = Math.max(0, Math.min(1, (s - a[2]) / ((c[2] - a[2]) || 1)));
    return [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u - Math.sin(u * Math.PI) * 18, c[0] > a[0] ? 1 : 0];
  }

  /**
   * The arrival, the hook and the first bet, and the tangle (2.1 to 2.3).
   *
   * @param {Object} K
   * @return {Promise} When the wood is ready to be played.
   */
  function arrive(K) {
    var F = data(K);
    var still = K.still;
    var made = scene(K, 'fo-llegada');
    var stage = made.stage;
    var box = made.box;
    T.fx.ambient('night', 'bosque');
    // The bat of the Library: it flutters in front of the trunks; touched, or at second 5, it turns once over the hero
    // and goes in between the trees.
    var b = F.bat || {};
    var route = b.route || [];
    var bat = T.library.sheet(box, 'spr.murcielago', 0.5, still, 'button');
    bat.el.classList.add('bi-murcielago');
    bat.el.setAttribute('aria-label', t('app_bosque_bat'));
    var hand = document.createElement('span');
    hand.className = 'cl-pieza op-mano bi-mano';
    hand.innerHTML = K.hand;
    var started = Date.now();
    var flying = 0;
    var flutter = function() {
      bat.play('vuela');
      var last = route.length ? route[route.length - 1][2] : 1;
      var step = function() {
        var p = along(route, ((Date.now() - started) / 1000) % (last + 0.4));
        bat.face(!!p[2]);
        bat.at(p[0], p[1]);
        hand.style.left = (p[0] + 20) + 'px';
        hand.style.top = (p[1] + 30) + 'px';
        flying = window.requestAnimationFrame(step);
      };
      step();
    };
    var gone = new Promise(function(done) {
      var stopped = false;
      var stop = function(byTouch) {
        if (stopped) {
          return;
        }
        stopped = true;
        window.cancelAnimationFrame(flying);
        hand.remove();
        bat.el.disabled = true;
        if (byTouch) {
          K.note('bosfirst', Math.round((Date.now() - started) / 1000));
          T.fx.sound('tap');
        }
        // One turn over the hero, then in between the trees.
        var loop = (b.loop || []).concat([b.out || [1500, 120]]);
        if (still || !loop.length) {
          bat.el.remove();
          done();
          return;
        }
        bat.el.classList.add('fo-vuelta');
        var i = 0;
        var next = function() {
          if (i >= loop.length) {
            bat.el.remove();
            done();
            return;
          }
          var p = loop[i++];
          bat.face(p[0] > parseFloat(bat.el.style.left || 0));
          bat.at(p[0], p[1]);
          setTimeout(next, i === loop.length ? 900 : 420);
        };
        next();
      };
      bat.el.onclick = function() {
        stop(true);
      };
      bat.ready.then(function(ok) {
        if (!ok) {
          done();
          return;
        }
        if (still) {
          stop(false);
          return;
        }
        box.appendChild(hand);
        flutter();
        T.fx.sound('flutter');
        setTimeout(function() {
          stop(false);
        }, (b.by || 5) * 1000);
      });
    });
    var bet = [];
    var pet = null;
    return gone.then(function() {
      // Second 5: the druid comes in with her notebook, and the hero and the creature, which looks where the bat went.
      var druid = K.figure(box, 'cl-pieza cl-druida bi-entra', 'figure.druida-mayor');
      var d = F.druid || [400, 790];
      druid.style.left = (d[0] - 60) + 'px';
      druid.style.top = (d[1] - 170) + 'px';
      druid.style.height = '170px';
      var heroPic = K.heroPicture();
      if (heroPic) {
        var hero = document.createElement('img');
        hero.className = 'cl-pieza bi-heroe bi-entra';
        hero.alt = '';
        hero.src = heroPic;
        var h = F.hero || [150, 790];
        // As tall as the hero stands in the scenes in 3D of the place: the still of its model fills nine tenths of
        // its picture.
        // Never so near the left edge that a squarer screen cuts it.
        hero.style.left = (Math.max(h[0], 165) - 93) + 'px';
        hero.style.top = (h[1] - 216) + 'px';
        hero.style.height = '216px';
        box.appendChild(hero);
      }
      var c = F.creature || [280, 790];
      pet = K.inBox(box, K.pet().keys, [c[0] - 50, c[1] - 100, 100, 100], 'bi-criatura bi-entra');
      pet.style.filter = K.pet().filter;
      T.fx.sound('steps');
      return K.wait(900);
    }).then(function() {
      pet.classList.add('bi-ladea');
      return K.chain([K.bridge('forest')].concat((F.hook || {}).say || []));
    }).then(function() {
      // The first bet: the bat in the middle, the eye, the nose and the ear around it; one is chosen.
      if (!window.CL || !window.CL.cuaderno) {
        return null;
      }
      var marco = document.createElement('div');
      marco.className = 'cl-marco';
      stage.appendChild(marco);
      var book = window.CL.cuaderno(marco, {tipo: 'sentidos', dibujos: K.pencil, elegidos: [], textos: words().book,
        alCambiar: function(list) {
          bet = list.slice();
        }});
      var stop = function() {
        return null;
      };
      K.chain((F.bet || {}).say).then(function() {
        if (!bet.length) {
          stop = K.nudge((F.bet || {}).again);
        }
      });
      return book.abre().then(function(list) {
        stop();
        firstBet = (list || bet).slice();
        K.note('bosbetstart', firstBet[0] || 'none');
        book.cierra();
        marco.remove();
      });
    }).then(function() {
      return tangle(K, box);
    }).then(function() {
      bat.stop();
      stage.remove();
    });
  }

  /**
   * The tangle (2.3): the Embrollo rolls up a trunk and throws its ball of wool at the sky; the tangle covers the moon
   * and the wood goes dark, into the night of «A oscuras».
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @return {Promise}
   */
  function tangle(K, box) {
    var G = data(K).tangle || {};
    var path = G.roll || [];
    var ball = K.figure(box, 'cl-pieza bi-rueda', 'figure.embrollo');
    var night = document.createElement('div');
    night.className = 'fo-noche';
    box.appendChild(night);
    var rolled = new Promise(function(done) {
      if (K.still || path.length < 2) {
        done();
        return;
      }
      var ms = 2600;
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
    });
    // The wood of «A oscuras» at night and its tangle, where the packs bring them: the night comes over the clearing and
    // the tangle rises from below until it covers the sky.
    var dark = T.artUrl(['scene.oscuras.bosque']) && T.artUrl(['layer.oscuras.bosque.marana']);
    var layers = dark ? [K.inBox(box, 'scene.oscuras.bosque', [0, 0, 1440, 810], 'fo-capa fo-noche-pintada'),
      K.inBox(box, 'layer.oscuras.bosque.marana', [0, 0, 1440, 810], 'fo-capa fo-marana')] : [];
    if (layers.length) {
      night.remove();
    }
    return rolled.then(function() {
      // The ball goes up to the sky: the tangle covers the moon.
      var to = G.throw || [980, 60];
      ball.classList.add('fo-lanza');
      ball.style.left = (to[0] - 45) + 'px';
      ball.style.top = (to[1] - 80) + 'px';
      T.fx.sound('whip');
      return K.wait(K.still ? 0 : 600);
    }).then(function() {
      ball.remove();
      night.classList.add('cerrada');
      layers.forEach(function(l) {
        l.classList.add('sube');
      });
      return K.wait(K.still ? 0 : 1600);
    });
  }

  /**
   * The passage (2.5): the night of the wood, its tangle opens by a hole and the ray of the moon comes in; the Embrollo
   * and the druid say it, and two buttons: «Por el sendero», along the path to the duel, or «Otra», another night in the
   * wood first.
   *
   * @param {Object} K
   * @return {Promise} With 'again' if another night was chosen.
   */
  function passage(K) {
    var P = data(K).passage || {};
    var made = scene(K, 'fo-paso');
    var box = made.box;
    var to = P.path || [760, 700];
    var zoom = 2.4;
    var opened;
    // The wood at night under its tangle, and the same tangle with its hole: the ray of the moon comes down to a path
    // between the ferns (over the strip in front, which the path goes through).
    if (T.artUrl(['scene.oscuras.bosque']) && T.artUrl(['layer.oscuras.bosque.agujero'])) {
      K.inBox(box, 'scene.oscuras.bosque', [0, 0, 1440, 810]);
      K.inBox(box, 'layer.oscuras.bosque.marana', [0, 0, 1440, 810]);
      K.inBox(box, 'layer.oscuras.bosque.delante', [0, 0, 1440, 810]);
      var open = K.inBox(box, 'layer.oscuras.bosque.agujero', [0, 0, 1440, 810], 'fo-capa fo-agujero');
      void open.offsetWidth;
      open.classList.add('sube');
      T.fx.sound('chime');
      opened = K.wait(K.still ? 0 : 1400);
    } else {
      var night = document.createElement('div');
      night.className = 'fo-noche cerrada';
      var hole = P.hole || [1180, 120];
      night.style.setProperty('--hx', hole[0] + 'px');
      night.style.setProperty('--hy', hole[1] + 'px');
      box.appendChild(night);
      void night.offsetWidth;
      night.classList.add('abre');
      T.fx.sound('chime');
      to = [1320, 640];
      zoom = 2.6;
      opened = K.wait(K.still ? 0 : 900);
    }
    return opened.then(function() {
      return K.chain(P.say);
    }).then(function() {
      // The way on goes by itself after the game's «Seguir»; «Otra», a moment, for who wants another game.
      return K.onward(made.stage, 'fo-paso-botones', t('app_bosque_again'));
    }).then(function(again) {
      if (again) {
        made.stage.remove();
        return 'again';
      }
      T.fx.sound('steps');
      T.library.zoom(box, to, zoom, K.still ? 0 : 1800);
      box.style.opacity = '0';
      return K.wait(K.still ? 0 : 2000).then(function() {
        made.stage.remove();
        return '';
      });
    });
  }

  /**
   * A piece of a trail in a painting box (a print, a feather, the leaf litter, the anthill), by its anchor, turned; a
   * sheet of frames for the ants, walking.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {Object} meta Of each key: size, ancla (or frame, cols and clips for a sheet).
   * @param {number} k The scale of the drawings (0.5: painted at twice).
   * @param {string} key
   * @param {number} x
   * @param {number} y
   * @param {number} turn In degrees.
   * @return {HTMLElement|null}
   */
  function piece(K, box, meta, k, key, x, y, turn) {
    var m = meta[key] || {};
    if (m.frame && T.library) {
      var ant = T.library.sheet(box, key, k, K.still);
      ant.el.classList.add('fo-pieza');
      ant.at(x, y);
      ant.el.style.rotate = (turn || 0) + 'deg';
      ant.play('anda');
      return ant.el;
    }
    var size = m.size || [40, 40];
    var a = m.ancla || [size[0] / 2, size[1] / 2];
    if (!T.artUrl([key])) {
      return null;
    }
    var img = K.inBox(box, key, [x - a[0] * k, y - a[1] * k, size[0] * k, size[1] * k], 'fo-pieza');
    img.dataset.pieza = key;
    img.style.transformOrigin = (a[0] * k) + 'px ' + (a[1] * k) + 'px';
    img.style.rotate = (turn || 0) + 'deg';
    return img;
  }

  /**
   * A trail the creature follows with its nose (2.7): the creature goes along its route, its pieces come out one after
   * the other in front of the painting and behind it (the prints, the ants and the feathers), and at its end, what it
   * leads to and a bubble with its pencil drawing and its word.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {Object} tr id, drawing, word, route, pieces, end.
   * @param {HTMLElement} pet The creature, to go along.
   * @param {Object} meta The pieces' sizes and anchors.
   * @param {number} k The scale of the drawings.
   * @return {Promise}
   */
  function trail(K, box, tr, pet, meta, k) {
    var route = tr.route || [];
    if (route.length < 2) {
      return Promise.resolve();
    }
    var still = K.still;
    var home = [parseFloat(pet.style.left), parseFloat(pet.style.top)];
    var w = parseFloat(pet.style.width) || 140;
    var h = parseFloat(pet.style.height) || 140;
    T.fx.sound('sniff');
    // The creature to the start of the trail, then along it, nose down.
    var go = function(p, ms) {
      pet.style.transition = still ? 'none' : 'left ' + ms + 'ms linear, top ' + ms + 'ms linear';
      pet.style.left = (p[0] - w / 2) + 'px';
      pet.style.top = (p[1] - h) + 'px';
      return K.wait(still ? 0 : ms);
    };
    var pieces = tr.pieces || [];
    var each = still ? 0 : Math.max(60, Math.round(1800 / Math.max(1, pieces.length)));
    var shown = [];
    return go(route[0], 600).then(function() {
      // The pieces come out one after the other while the creature goes along.
      pieces.forEach(function(pc, i) {
        setTimeout(function() {
          var el = piece(K, box, meta, k, pc[0], pc[1], pc[2], pc[3]);
          if (el) {
            el.classList.add('fo-sale');
            shown.push(el);
          }
        }, i * each);
      });
      return route.slice(1).reduce(function(p, pt, i) {
        return p.then(function() {
          var a = route[i];
          return go(pt, Math.max(200, Math.round(Math.hypot(pt[0] - a[0], pt[1] - a[1]) * 4)));
        });
      }, Promise.resolve());
    }).then(function() {
      var end = tr.end || {};
      var foot = end.pie || route[route.length - 1];
      if (end.pieza) {
        piece(K, box, meta, k, end.pieza, foot[0], foot[1], 0);
      }
      var bubble = document.createElement('div');
      bubble.className = 'cl-pieza fo-burbuja';
      bubble.style.left = Math.max(120, Math.min(1180, foot[0] - 60)) + 'px';
      bubble.style.top = Math.max(10, foot[1] - 210) + 'px';
      var pic = K.pencil(tr.drawing || '');
      bubble.innerHTML = (pic ? '<img src="' + esc(pic) + '" alt="">' : '') + '<span>' + esc(tr.word || '') + '</span>';
      box.appendChild(bubble);
      T.fx.sound('look');
      return K.wait(still ? 0 : 1800).then(function() {
        bubble.classList.add('fuera');
        return K.wait(still ? 0 : 400);
      }).then(function() {
        bubble.remove();
        return go([home[0] + w / 2, home[1] + h], 700);
      });
    });
  }

  /**
   * The creature in 3D at the lantern (2.7), where the device can draw it and its model is in the packs: the GLB of the
   * creature of its branch (fur, feathers or scales: each with the clip «rastrea»), on a small canvas of its own in the
   * painting that keeps over its picture (which hides while the model is drawn) and goes where the picture goes along a
   * trail. Moving, it tracks, turned to where it goes, at the pace it moves (the clip says its speed in metres a second);
   * still, it waits. Less movement, no WebGL or a model that fails: the picture stays.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {HTMLElement} pet The picture of the creature.
   */
  function nose3d(K, box, pet) {
    var coat = (K.state.creature || {}).coat;
    var found = T.model && T.model.find ? T.model.find('creature.2.' + (coat && coat !== 'none' ? coat : 'fur')) :
      null;
    if (K.still || !found) {
      return;
    }
    // The canvas, in pixels of the painting; the creature as tall as at the other lanterns (it was small at dusk), its
    // feet at 78 % of the height.
    var CW = 260;
    var CH = 200;
    var TALL = 120;
    var FEET = 0.78;
    var canvas = document.createElement('canvas');
    canvas.className = 'cl-pieza fo-kapo3d';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.width = CW + 'px';
    canvas.style.height = CH + 'px';
    canvas.style.filter = K.pet().filter;
    box.appendChild(canvas);
    var THREE;
    var renderer;
    var three;
    var camera;
    var model;
    var mixer;
    var acts = {};
    var now = null;
    var metre = 1;
    var last = null;
    var then = 0;
    var pace = 0;
    var right = true;
    var gone = function() {
      if (renderer) {
        renderer.dispose();
        renderer = null;
      }
      canvas.remove();
      pet.style.visibility = '';
    };
    var to = function(name, scale) {
      var a = acts[name] || acts.idle;
      if (!a) {
        return;
      }
      a.timeScale = scale || 1;
      if (now === a) {
        return;
      }
      a.reset().play();
      if (now) {
        now.crossFadeTo(a, 0.25, false);
      }
      now = a;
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
      var x = parseFloat(cs.left) + (parseFloat(cs.width) || 140) / 2;
      var y = parseFloat(cs.top) + (parseFloat(cs.height) || 140);
      var dt = then ? Math.min(0.1, (ms - then) / 1000) : 0;
      then = ms;
      if (last && dt > 0) {
        var dx = x - last[0];
        var speed = Math.hypot(dx, y - last[1]) / dt;
        // The pace, smoothed: a trail goes at about 250 px a second; a stop is a stop.
        pace = pace * 0.8 + speed * 0.2;
        if (Math.abs(dx) > 0.4) {
          right = dx > 0;
        }
      }
      last = [x, y];
      canvas.style.left = (x - CW / 2) + 'px';
      canvas.style.top = (y - CH * FEET) + 'px';
      var turn = Math.PI / 2 - 0.35;
      model.rotation.y += ((right ? turn : -turn) - model.rotation.y) * 0.2;
      if (pace > 20) {
        var clip = acts.rastrea ? 'rastrea' : 'walk';
        var mps = ((acts[clip] && acts[clip].getClip().userData || {}).speed) || 0.36;
        to(clip, Math.max(0.7, Math.min(2.4, pace / metre / mps)));
      } else {
        to('idle');
      }
      mixer.update(dt);
      renderer.render(three, camera);
      requestAnimationFrame(frame);
    };
    T.model.load().then(function(lib) {
      THREE = lib;
      return new Promise(function(resolve, reject) {
        var loader = new THREE.GLTFLoader();
        if (THREE.MeshoptDecoder) {
          loader.setMeshoptDecoder(THREE.MeshoptDecoder);
        }
        loader.load(found.glb, resolve, undefined, reject);
      });
    }).then(function(gltf) {
      if (!document.body.contains(canvas)) {
        gone();
        return;
      }
      renderer = new THREE.WebGLRenderer({canvas: canvas, alpha: true, antialias: true});
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.setSize(CW, CH, false);
      three = new THREE.Scene();
      // The light of the lantern at dusk: warm from the front, the evening from above.
      // The last of the sunset from the front, and the moon behind it, so that it reads against the dark trees.
      three.add(new THREE.HemisphereLight(0xffe7c4, 0x4a4060, 1.85));
      var sun = new THREE.DirectionalLight(0xffd9a0, 1.6);
      sun.position.set(1, 2, 2);
      three.add(sun);
      var moon = new THREE.DirectionalLight(0xc8d8ff, 0.9);
      moon.position.set(-1.5, 2, -2);
      three.add(moon);
      model = gltf.scene;
      var bounds = new THREE.Box3().setFromObject(model);
      var h = bounds.max.y - bounds.min.y;
      metre = TALL / (h || 1);
      var tall = h * CH / TALL;
      var wide = tall * CW / CH;
      camera = new THREE.OrthographicCamera(-wide / 2, wide / 2, tall * FEET, -tall * (1 - FEET), -50, 50);
      camera.position.set(0, bounds.min.y, 10);
      camera.lookAt(0, bounds.min.y, 0);
      model.rotation.y = Math.PI / 2 - 0.35;
      three.add(model);
      mixer = new THREE.AnimationMixer(model);
      gltf.animations.forEach(function(clip) {
        clip.userData = (gltf.parser && gltf.parser.json.animations || []).filter(function(a) {
          return a.name === clip.name;
        }).map(function(a) {
          return a.extras || {};
        })[0] || {};
        acts[clip.name] = mixer.clipAction(clip);
      });
      to('idle');
      requestAnimationFrame(function(ms) {
        frame(ms);
        pet.style.visibility = 'hidden';
        T.forest.drawn3d = true;
      });
    }).catch(function() {
      gone();
    });
  }

  /**
   * The lantern of the Bosque (2.7): the light, the creature that grows and puts its nose to the ground, three trails;
   * then what answers for whoever comes, and «Seguir». The server lights it (its gems, the verb).
   *
   * @param {Object} K
   * @return {Promise} When «Seguir» is touched.
   */
  function lantern(K) {
    var F = data(K);
    var says = F.lantern || {};
    var made = scene(K, 'fo-linterna');
    var stage = made.stage;
    var box = made.box;
    var light = K.inBox(box, 'layer.bosque-claro.luz', [0, 0, 1440, 810], 'cl-luz');
    // Lost the duel, it lights with its two knots, over the light.
    if ((K.state.flags || []).indexOf('bosque.nudos') >= 0) {
      ['layer.bosque-claro.nudo.2', 'layer.bosque-claro.nudo.1'].forEach(function(key) {
        if (T.artUrl([key])) {
          K.inBox(box, key, [0, 0, 1440, 810], 'cl-nudo');
        }
      });
    }
    var c = says.creature || [300, 790];
    var pet = K.inBox(box, K.pet().keys, [c[0] - 70, c[1] - 140, 140, 140], 'bi-criatura');
    pet.style.filter = K.pet().filter;
    // In 3D, where its model is: it follows the trails with its clip «rastrea», over the picture, which hides.
    nose3d(K, box, pet);
    void light.offsetWidth;
    light.classList.add('cl-encendida');
    // Its knots come undone and fall, once it lights (the blind player of the second whole path saw them stay).
    K.untie(box);
    T.fx.sound('lantern');
    T.fx.sound('fanfare.lantern');
    T.fx.confetti();
    K.counter(K.lit());
    return K.wait(1200).then(function() {
      return K.gems();
    }).then(function() {
      // The light comes down to the creature: it grows a little and puts its nose to the ground.
      var nose = K.pet('sniff');
      if (nose && nose.url) {
        pet.src = nose.url;
      }
      pet.classList.add('bi-mira', 'fo-rastrea');
      T.fx.sound('chime');
      return K.wait(700);
    }).then(function() {
      return K.chain(says.say);
    }).then(function() {
      return (says.trails || []).reduce(function(p, tr) {
        return p.then(function() {
          return trail(K, box, tr, pet, says.pieces || {}, says.scale || 0.5);
        });
      }, Promise.resolve());
    }).then(function() {
      answers(K, box);
      var go = document.createElement('div');
      go.className = 'adventure-choices adventure-seguir cl-seguir';
      go.innerHTML = '<button type="button" class="btn btn-main">' + esc(t('app_adventure_go_on')) + '</button>';
      stage.appendChild(go);
      clearOf(go, box);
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
   * «Seguir» out of the way of what is touched: at the foot on the right, where the buttons of a place go, unless
   * something that answers is under it (the heap of leaves of the hedgehog, on a wide window); then high on the right,
   * under the way out, or at the foot in the middle (where what is said goes, for a moment): the first where nothing
   * is. Again when the window changes.
   *
   * @param {HTMLElement} go The box of the button.
   * @param {HTMLElement} box The painting box.
   */
  function clearOf(go, box) {
    var PLACES = ['', 'fo-seguir-alto', 'fo-seguir-medio'];
    var covers = function() {
      var b = go.getBoundingClientRect();
      var k = box.getBoundingClientRect().width / 1440;
      var over = function(q) {
        return q.width > 0 && q.height > 0 && q.right > b.left && q.left < b.right && q.bottom > b.top && q.top < b.bottom;
      };
      return Array.prototype.some.call(box.querySelectorAll('button, .fo-ser'), function(el) {
        var q = el.getBoundingClientRect();
        if (!el.classList.contains('fo-ser')) {
          return over(q);
        }
        // A being is a point at its anchor: its frame is drawn round it, and it is touched in a target of --r.
        var r = (parseFloat(el.style.getPropertyValue('--r')) || 0) * k;
        var cell = el.querySelector('.bi-hoja-cuadro');
        return over({left: q.left - r, right: q.left + r, top: q.top - r, bottom: q.top + r, width: 2 * r, height: 2 * r}) ||
          (cell ? over(cell.getBoundingClientRect()) : false);
      });
    };
    var place = function() {
      if (!document.body.contains(go)) {
        window.removeEventListener('resize', place);
        return;
      }
      PLACES.some(function(c) {
        go.classList.remove('fo-seguir-medio', 'fo-seguir-alto');
        if (c) {
          go.classList.add(c);
        }
        return !covers();
      });
    };
    requestAnimationFrame(place);
    window.addEventListener('resize', place);
  }

  /**
   * What answers for whoever comes (2.10), each where its art is in the packs: the things that answer (each a sheet of
   * frames that waits in a clip and answers with another), the sleeper in the hollow trunk, the owl's pellet and the
   * four secrets, each once, for what the child does. No gems, no counter.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   */
  function answers(K, box) {
    var F = data(K);
    var still = K.still;
    var once = function(mark, line) {
      if ((K.state.marks || []).indexOf(mark) < 0) {
        K.note(mark, 'yes');
        (K.state.marks = K.state.marks || []).push(mark);
      }
      if (line) {
        K.chain(Array.isArray(line[0]) ? line : [line]);
      }
    };
    // A still piece that is touched (the sleeper, the pellet, a secret): a button of its size round it.
    var spot = function(it, label, onTouch) {
      var r = it.r || 60;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'cl-pieza fo-toca';
      b.setAttribute('aria-label', label);
      if (it.size) {
        var a = it.anchor || [it.size[0] / 2, it.size[1] / 2];
        b.style.left = (it.at[0] - a[0] * 0.5) + 'px';
        b.style.top = (it.at[1] - a[1] * 0.5) + 'px';
        b.style.width = (it.size[0] * 0.5) + 'px';
        b.style.height = (it.size[1] * 0.5) + 'px';
        b.classList.add('fo-pieza-toca');
      } else {
        b.style.left = (it.at[0] - r) + 'px';
        b.style.top = (it.at[1] - r) + 'px';
        b.style.width = (2 * r) + 'px';
        b.style.height = (2 * r) + 'px';
      }
      if (it.art && T.artUrl([it.art])) {
        b.innerHTML = '<img src="' + esc(T.artUrl([it.art])) + '" alt="">';
      }
      b.onclick = function() {
        b.classList.remove('fo-contesta');
        void b.offsetWidth;
        b.classList.add('fo-contesta');
        onTouch(b);
      };
      box.appendChild(b);
      return b;
    };
    // A being of the place as a sheet of frames that is touched, waiting in its clip.
    var being = function(it, label) {
      var sh = T.library.sheet(box, it.sheet, 0.5, still, 'button');
      sh.el.classList.add('fo-ser');
      sh.el.style.setProperty('--r', (it.r || 60) + 'px');
      sh.el.setAttribute('aria-label', label);
      sh.at(it.at[0], it.at[1]);
      sh.play(it.idle || 'quieta');
      return sh;
    };
    var answer = {
      // The web trembles, and the spider runs from its refuge to the middle.
      telarana: function(it, sh) {
        var sp = it.spider || {};
        var spider = sp.sheet && T.artUrl([sp.sheet]) ? T.library.sheet(box, sp.sheet, 0.5, still) : null;
        if (spider) {
          spider.el.classList.add('fo-arana');
          spider.at(sp.from[0], sp.from[1]);
          spider.play('quieta');
        }
        return function() {
          sh.play(it.touch);
          T.fx.sound('tap');
          if (spider) {
            spider.play('corre');
            spider.at(sp.to[0], sp.to[1]);
          }
          K.wait(still ? 0 : 900).then(function() {
            if (spider) {
              spider.play('quieta');
            }
            return K.wait(still ? 0 : 1600);
          }).then(function() {
            sh.play(it.idle);
            if (spider) {
              spider.play('corre');
              spider.at(sp.from[0], sp.from[1]);
              return K.wait(still ? 0 : 900).then(function() {
                spider.play('quieta');
              });
            }
            return null;
          });
        };
      },
      // The hedgehog rolls up, and opens again after a while.
      erizo: function(it, sh) {
        return function() {
          T.fx.sound('tap');
          sh.play(it.touch).then(function() {
            sh.play(it.after || it.touch);
            return K.wait(still ? 0 : 4000);
          }).then(function() {
            sh.play(it.idle);
          });
        };
      },
      // The feather falls slowly, turning, with a sway, and stays on the ground.
      pluma: function(it, sh) {
        var fallen = false;
        sh.play('cae').then(function() {
          sh.stop();
        });
        return function() {
          if (fallen) {
            return;
          }
          fallen = true;
          var to = it.fall || [it.at[0], 770];
          sh.play('cae');
          sh.el.classList.add('fo-cae');
          sh.at(to[0], to[1]);
          K.wait(still ? 0 : 3200).then(function() {
            sh.stop();
          });
        };
      },
      // The bark opens and flies away: a moth like it.
      corteza: function(it, sh) {
        var gone = false;
        return function() {
          if (gone) {
            return;
          }
          gone = true;
          T.fx.sound('flutter');
          sh.play(it.touch).then(function() {
            return K.wait(still ? 0 : 400);
          }).then(function() {
            sh.play(it.then || it.touch);
            sh.el.classList.add('fo-vuela');
            sh.at((it.away || [40, 120])[0], (it.away || [40, 120])[1]);
            return K.wait(still ? 0 : 1600);
          }).then(function() {
            sh.el.remove();
          });
        };
      }
    };
    (F.answers || []).forEach(function(it) {
      var label = t('app_bosque_thing_' + it.id);
      if (it.sheet) {
        if (!T.artUrl([it.sheet])) {
          return;
        }
        // The heap of leaves the hedgehog's trail ended at is the hedgehog now.
        if (it.id === 'erizo') {
          Array.prototype.forEach.call(box.querySelectorAll('[data-pieza="thing.hojarasca"]'), function(el) {
            el.remove();
          });
        }
        var sh = being(it, label);
        var does = answer[it.id] ? answer[it.id](it, sh) : function() {
          T.fx.sound('tap');
          if (it.touch) {
            sh.play(it.touch);
            K.wait(still ? 0 : 1500).then(function() {
              sh.play(it.idle);
            });
          }
        };
        sh.el.onclick = function() {
          does();
          if (it.say) {
            K.say(it.say);
          }
        };
        return;
      }
      if (it.sound) {
        spot(it, label, function() {
          T.fx.sound(it.sound, 'tap');
        });
      }
    });
    // The sleeper, hanging in the mouth of the hollow trunk: the Embrollo says it is dead; it hibernates.
    var sl = F.sleeper || {};
    if (sl.art && T.artUrl([sl.art])) {
      spot(sl, t('app_bosque_sleeper'), function() {
        T.fx.sound('sniff', 'tap');
        once('bossleeper', sl.say);
      });
    }
    // The owl's pellet: touched, its drawing opens, with the little bones of a mouse.
    var su = F.surprise || {};
    if (su.art && T.artUrl([su.art])) {
      spot(su, t('app_bosque_pellet'), function() {
        var pic = K.pencil(su.drawing || '');
        if (pic && !box.querySelector('.fo-bolita')) {
          var b = document.createElement('div');
          b.className = 'cl-pieza fo-burbuja fo-bolita';
          b.style.left = Math.max(120, su.at[0] - 90) + 'px';
          b.style.top = Math.max(10, su.at[1] - 300) + 'px';
          b.innerHTML = '<img src="' + esc(pic) + '" alt="">';
          box.appendChild(b);
          K.wait(still ? 0 : 6000).then(function() {
            b.remove();
          });
        }
        T.fx.sound('look');
        once('bospellet', su.say);
      });
    }
    secrets(K, box, once);
  }

  /**
   * The four secrets of the Bosque (§7), each once, for what the child does: the butterfly that tastes the nettle with
   * its feet and lays an egg; the flower seen close, as a bee sees it; the owl that turns its head to a mouse it cannot
   * see and catches it in the dark; the snail whose shell coils the other way. No gems, no counter.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {Function} once Notes a mark once and says its line.
   */
  function secrets(K, box, once) {
    var S = data(K).secrets || {};
    var still = K.still;
    var small = function(key, at, size, anchor, tag) {
      if (!T.artUrl([key])) {
        return null;
      }
      var a = anchor || [size[0] / 2, size[1] / 2];
      var el = tag ? document.createElement(tag) : null;
      if (el) {
        el.type = 'button';
        el.className = 'cl-pieza fo-toca fo-pieza-toca';
        el.style.left = (at[0] - a[0] * 0.5) + 'px';
        el.style.top = (at[1] - a[1] * 0.5) + 'px';
        el.style.width = (size[0] * 0.5) + 'px';
        el.style.height = (size[1] * 0.5) + 'px';
        el.innerHTML = '<img src="' + esc(T.artUrl([key])) + '" alt="">';
        box.appendChild(el);
        return el;
      }
      return K.inBox(box, key, [at[0] - a[0] * 0.5, at[1] - a[1] * 0.5, size[0] * 0.5, size[1] * 0.5], 'fo-pieza');
    };
    // A close look, over the place: its pictures one beside the other (or melting one into the other).
    var close = function(keys, melt) {
      var c = document.createElement('div');
      c.className = 'cl-pieza fo-burbuja fo-cerca' + (melt ? ' fo-funde' : '');
      c.style.left = '470px';
      c.style.top = '120px';
      c.innerHTML = keys.map(function(k) {
        return '<img src="' + esc(T.artUrl([k]) || '') + '" alt="">';
      }).join('');
      box.appendChild(c);
      void c.offsetWidth;
      c.classList.add('sale');
      return K.wait(still ? 0 : 4500).then(function() {
        c.remove();
      });
    };
    var sheetAt = function(key, at, tag) {
      var sh = T.library.sheet(box, key, 0.5, still, tag);
      sh.at(at[0], at[1]);
      return sh;
    };
    var bf = S.butterfly;
    if (bf && T.artUrl([bf.sheet])) {
      var v = sheetAt(bf.sheet, bf.at, 'button');
      v.el.classList.add('fo-ser');
      v.el.style.setProperty('--r', (bf.r || 55) + 'px');
      v.el.setAttribute('aria-label', t('app_bosque_secret_butterfly'));
      v.play('posarse');
      var laid = false;
      v.el.onclick = function() {
        if (laid) {
          return;
        }
        laid = true;
        T.fx.sound('look');
        v.play('probar');
        K.wait(still ? 0 : 1500).then(function() {
          return v.play('poner');
        }).then(function() {
          var e = bf.egg || {};
          if (e.key) {
            small(e.key, e.at, e.size, e.anchor);
          }
          once('secretbutterfly', bf.say);
        });
      };
    }
    var fl = S.flower;
    if (fl && T.artUrl([fl.art]) && T.artUrl([fl.bee])) {
      var f = document.createElement('button');
      f.type = 'button';
      f.className = 'cl-pieza fo-toca';
      f.setAttribute('aria-label', t('app_bosque_secret_flower'));
      f.style.left = (fl.at[0] - (fl.r || 55)) + 'px';
      f.style.top = (fl.at[1] - (fl.r || 55)) + 'px';
      f.style.width = f.style.height = (2 * (fl.r || 55)) + 'px';
      box.appendChild(f);
      f.onclick = function() {
        T.fx.sound('look');
        close([fl.art, fl.bee], true);
        once('secretflower', fl.say);
      };
    }
    var ow = S.owl;
    if (ow && T.artUrl([ow.sheet])) {
      var mouse = ow.mouse && T.artUrl([ow.mouse.sheet]) ? sheetAt(ow.mouse.sheet, ow.mouse.at) : null;
      if (mouse) {
        mouse.play('asoma');
      }
      var lit = ow.litter || {};
      if (lit.key) {
        small(lit.key, lit.at, lit.size, lit.anchor);
      }
      var owl = sheetAt(ow.sheet, ow.at, 'button');
      owl.el.classList.add('fo-ser');
      owl.el.style.setProperty('--r', (ow.r || 70) + 'px');
      owl.el.setAttribute('aria-label', t('app_bosque_secret_owl'));
      owl.play('posada');
      var caught = false;
      owl.el.onclick = function() {
        if (caught) {
          return;
        }
        caught = true;
        owl.play('gira').then(function() {
          return K.wait(still ? 0 : 500);
        }).then(function() {
          owl.play('se_lanza');
          owl.el.classList.add('fo-lanza-ave');
          owl.at(ow.catch[0], ow.catch[1]);
          T.fx.sound('flutter');
          return K.wait(still ? 0 : 1100);
        }).then(function() {
          if (mouse) {
            mouse.play('se_esconde');
          }
          owl.play('atrapa');
          once('secretowl', ow.say);
        });
      };
    }
    var sn = S.snail;
    if (sn && sn.odd && T.artUrl([sn.odd[0]])) {
      (sn.snails || []).forEach(function(x) {
        small(x[0], [x[1], x[2]], [x[3], x[4]], [x[5], x[6]]);
      });
      var o = sn.odd;
      var odd = small(o[0], [o[1], o[2]], [o[3], o[4]], [o[5], o[6]], 'button');
      odd.setAttribute('aria-label', t('app_bosque_secret_snail'));
      odd.onclick = function() {
        T.fx.sound('look');
        close(sn.shells || []);
        once('secretsnail', sn.say);
      };
    }
    hint(K, box, S);
  }

  /**
   * The hint of the hero's role (§7), the first time through the wood with the lantern lit: the hero says what they
   * notice, and a ring of light breathes round the secret of their role a moment. The others can be found all the same.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {Object} S The secrets of the Bosque, each with its role and hint.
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
    // Where it is: its place, or the odd snail of the bush.
    var at = mine.at || (mine.odd ? [mine.odd[1], mine.odd[2] - mine.odd[6] * 0.25] : null);
    K.wait(K.still ? 0 : 900).then(function() {
      if (at && document.body.contains(box)) {
        var r = (mine.r || 50) + 12;
        var ring = document.createElement('div');
        ring.className = 'cl-pieza fo-pista';
        ring.style.left = (at[0] - r) + 'px';
        ring.style.top = (at[1] - r) + 'px';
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
   * The second bet (2.8): the same page, with the line where the child left it; then the druid's page, with the bat
   * joined to the eyes, and her line, as a bet lost.
   *
   * @param {Object} K
   * @return {Promise}
   */
  function betAgain(K) {
    var bets = data(K).bets || {};
    if (!window.CL || !window.CL.cuaderno) {
      return Promise.resolve();
    }
    var made = scene(K, 'cl-apuesta fo-apuesta');
    var stage = made.stage;
    K.inBox(made.box, 'layer.bosque-claro.luz', [0, 0, 1440, 810]);
    var marco = document.createElement('div');
    marco.className = 'cl-marco';
    stage.appendChild(marco);
    if (!firstBet.length && K.kept) {
      // Opened again after a reload: the first bet as the server kept it (the blind player did not see his own line).
      firstBet = K.kept('bosbetstart');
    }
    var now = firstBet.slice();
    var book = window.CL.cuaderno(marco, {tipo: 'sentidos', dibujos: K.pencil, elegidos: firstBet.slice(), unToque: true,
      textos: words().book, alCambiar: function(l) {
        now = l.slice();
      }});
    K.say(K.betSecond ? K.betSecond(bets.again) : bets.again).then(function() {
      K.subtitle('', '');
    });
    return book.abre().then(function(list) {
      K.note('bosbetend', (list || now)[0] || 'none');
      // On the child's own page: the right one ringed, the stamp, and the druid's own bet said apart.
      return K.betSeen(book, bets.druid).then(function() {
        stage.remove();
      });
    });
  }

  /**
   * The facts the child has won for the postcard of the Bosque: a scene done, a mark of the path.
   *
   * @param {Object} K
   * @return {string[]}
   */
  function factsWon(K) {
    var facts = (data(K).postcard || {}).facts || {};
    var st = K.state;
    var known = (window.CL && window.CL.postal && window.CL.postal.datos) || {};
    return Object.keys(facts).filter(function(id) {
      return known[id] && [].concat(facts[id].when || []).some(function(w) {
        return (st.marks || []).indexOf(w) >= 0 || st.scenes.some(function(s) {
          return s.code === w && s.done;
        });
      });
    });
  }

  /**
   * The postcard of the Bosque (2.9): a card for each fact won, then the postcard drawn with the one chosen, the
   * experiment of the woodlice and the child's name; saved as a picture.
   *
   * @param {Object} K
   * @param {Function} done When the child closes it.
   */
  function postcard(K, done) {
    var w = words();
    window.CL.postal.textos(w.facts);
    var won = factsWon(K);
    var card = data(K).postcard || {};
    var cfg = T.cfg;
    K.app.innerHTML = '';
    var bg = document.createElement('div');
    bg.className = 'pl-postal-fondo';
    bg.style.backgroundImage = 'url("' + (T.artUrl([painting(K)]) || '') + '")';
    K.app.appendChild(bg);
    var main = document.createElement('main');
    main.className = 'pl-postal';
    main.innerHTML = '<section class="pl-elegir"><h1>' + esc(card.title || t('app_claro_card_choose')) +
      '</h1><div class="pl-rejilla cl-datos"></div></section><section class="pl-hecha" hidden><canvas role="img"></canvas>' +
      '<div class="pl-acciones"><a class="btn btn-main pl-guardar" download="' + esc(t('app_climb_postcard_file')) +
      '" href="#">' + esc(t('app_climb_postcard_save')) + '</a><button type="button" class="btn pl-otra">' +
      esc(t('app_climb_postcard_other')) + '</button><button type="button" class="btn btn-soft pl-cerrar">' +
      esc(t('app_climb_postcard_done')) + '</button></div></section>';
    K.app.appendChild(main);
    if (K.ends) {
      K.ends(main);
    }
    var choose = main.querySelector('.pl-elegir');
    var made = main.querySelector('.pl-hecha');
    var canvas = made.querySelector('canvas');
    var hero = K.state.hero || {};
    var draw = function(id) {
      K.note('bossurprise', id);
      choose.hidden = true;
      made.hidden = false;
      var upright = window.innerHeight > window.innerWidth;
      var lit = ((K.state.climb.valley || {}).lit || [])[2];
      window.CL.postal.pinta(canvas, {lugar: 'bosque', dato: id, nombre: cfg.firstname || '',
        heroe: hero.nameform === 'm' ? 'chico' : 'chica',
        pintura: String((K.state.creature || {}).paint || '').replace(/^paint-/, ''), color: K.pet().filter, apaisada: !upright,
        capas: lit ? {'luz-3': {caja: lit}} : null, textos: w.card, src: function(name) {
          if (/^dibujo\./.test(name)) {
            return K.pencil(name.slice(7));
          }
          return {valle: T.artUrl(['scene.valle']), 'luz-3': T.artUrl(['scene.valle.luz-3']),
            criatura: K.pet('sniff').url, heroe: K.heroPicture()}[name] || '';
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
      if (done) {
        done();
      }
    };
    main.querySelector('.pl-guardar').addEventListener('click', function() {
      K.note('saved', 'yes');
    });
    if (won.length > 1) {
      window.CL.postal.elegir(main.querySelector('.pl-rejilla'), won, K.pencil, draw);
    } else {
      draw(won[0] || 'eco');
    }
  }

  T.forest = {arrive: arrive, passage: passage, lantern: lantern, betAgain: betAgain, postcard: postcard,
    /** The first bet, for the tests (and a page opened again in the middle of the session). */
    bet: function(list) {
      if (list) {
        firstBet = list.slice();
      }
      return firstBet.slice();
    }};
})();
