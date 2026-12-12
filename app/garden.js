/**
 * The Jardín on the path, the fourth lantern (the young): what happens there that is not in a scene, over its paintings
 * (the garden outside the gate of the greenhouse, every flower closed; and the greenhouse inside, in the morning), as
 * the Bosque does (app/forest.js), whose ways it follows and whose sheets of frames it takes from the Library
 * (app/library.js). Its data is the `garden` block of the climb of the mission; its words, the language strings
 * app_jardin_*.
 *
 * - arrive: a cabbage white flutters from closed flower to closed flower without landing; touched (or at second 5) it
 *   lands on the gate, opens and closes its wings and goes; the druid, the hero and the creature come in; the hook
 *   (what happens inside a chrysalis?) and the first bet in her notebook (a caterpillar asleep, a folded butterfly or
 *   almost a soup); the Embrollo rolls down the gate into the big empty flowerpot. Then the milkweed of «Cinco mudas»
 *   is played (its scene).
 * - passage: won the milkweed, the monarch flies to the gate and pulls the loose end of the knot with its legs; the
 *   gate opens; into the greenhouse, or another game.
 * - lantern: the lantern on the table of pots lights; the creature grows a little and glows inside, and the sunflower,
 *   the bean and a moth answer its light; then what answers for whoever comes (where its art is) and «Seguir».
 * - betAgain: the same page of the notebook, and the druid's own page.
 * - postcard: the postcard of the Jardín, with the facts won.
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

  /** @var {string[]} The facts of the postcard of the Jardín. */
  var FACTS = ['peso', 'crisalida', 'avispas', 'algodoncillo', 'libelula', 'orquidea', 'mimosa', 'lampazo', 'atrapamoscas',
    'pepinillo', 'semillas'];

  /**
   * The block of the Jardín in the climb of the mission.
   *
   * @param {Object} K The climb's pieces.
   * @return {Object}
   */
  function data(K) {
    return (K.state.climb || {}).garden || {};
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
   * The words of the pieces of the Jardín, from the language strings: the notebook, the facts and the postcard.
   *
   * @return {Object} book, facts ({id: {titulo, dato}}) and card.
   */
  function words() {
    var facts = {};
    FACTS.forEach(function(id) {
      facts[id] = {titulo: t('app_jardin_fact_' + id), dato: t('app_jardin_fact_' + id + '_text')};
    });
    return {book: {crisalida: t('app_jardin_book_chrysalis'), oruga: t('app_jardin_book_caterpillar'),
      doblada: t('app_jardin_book_folded'), sopa: t('app_jardin_book_soup'), 'crisalida-druida': t('app_jardin_book_druid'),
      apostado: t('app_claro_book_apostado'), druida: t('app_claro_book_druida'),
      'crisalida-pregunta': t('app_jardin_book_question'), acierto: t('app_climb_bet_stamp_right'), fallo: t('app_climb_bet_stamp_wrong'),
      fallos: t('app_climb_bet_stamp_wrongs')}, facts: facts,
    card: {titulo: t('app_jardin_card_title'), texto: t('app_jardin_card_text'), frase: t('app_claro_card_fact'),
      probar: t('app_claro_card_try'), experimento: t('app_jardin_card_experiment'),
      firma: t('app_claro_card_sign'), etiqueta: t('app_claro_card_label')}};
  }

  /**
   * A stage over the page with a painting of the place in its box: the greenhouse, or the garden outside its gate.
   *
   * @param {Object} K
   * @param {string} cls
   * @param {string} [key] The painting (the greenhouse if none).
   * @return {Object} stage, box.
   */
  function scene(K, cls, key) {
    var stage = document.createElement('div');
    stage.className = 'op-claro ja-claro ' + cls;
    K.app.appendChild(stage);
    var box = K.paintingBox(stage).box;
    K.inBox(box, key || data(K).painting || 'scene.jardin-invernadero', [0, 0, 1440, 810]);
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
    return [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u - Math.sin(u * Math.PI) * 14, c[0] > a[0] ? 1 : 0];
  }

  /**
   * A still piece of the packs in a painting box, by its anchor (drawn at twice: half its size).
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {Object} p key, size, anchor.
   * @param {number[]} at
   * @param {string} [cls]
   * @return {HTMLElement|null}
   */
  function still(K, box, p, at, cls) {
    if (!p || !p.key || !T.artUrl([p.key])) {
      return null;
    }
    var a = p.anchor || [p.size[0] / 2, p.size[1] / 2];
    var img = K.inBox(box, p.key, [at[0] - a[0] * 0.5, at[1] - a[1] * 0.5, p.size[0] * 0.5, p.size[1] * 0.5],
      'ja-pieza' + (cls ? ' ' + cls : ''));
    img.style.transformOrigin = (a[0] * 0.5) + 'px ' + (a[1] * 0.5) + 'px';
    return img;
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
   * @param {number} [k] Its scale (0.5: painted at twice).
   * @return {Object|null} The sheet.
   */
  function sheetAt(K, box, key, at, clip, tag, k) {
    if (!key || !T.artUrl([key])) {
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
   * Moves an element of the box to a point (its left and top), in a time.
   *
   * @param {Object} K
   * @param {HTMLElement} el
   * @param {number[]} p
   * @param {number} ms
   * @return {Promise}
   */
  function glide(K, el, p, ms) {
    el.style.transition = K.still ? 'none' : 'left ' + ms + 'ms ease-in-out, top ' + ms + 'ms ease-in-out';
    el.style.left = p[0] + 'px';
    el.style.top = p[1] + 'px';
    return K.wait(K.still ? 0 : ms);
  }

  /**
   * The arrival, the hook and the first bet, and the garden without visitors (2.1 to 2.3).
   *
   * @param {Object} K
   * @return {Promise} When the milkweed is ready to be played.
   */
  function arrive(K) {
    var G = data(K);
    var quiet = K.still;
    var made = scene(K, 'ja-llegada', G.outside || 'scene.jardin-reja');
    var stage = made.stage;
    var box = made.box;
    T.fx.ambient('day', 'jardin');
    // The cabbage white: from closed flower to closed flower without landing; touched, or at second 5, it lands on the
    // gate, opens and closes its wings and goes.
    var b = G.butterfly || {};
    var route = b.route || [];
    var fly = T.library.sheet(box, b.sheet || 'spr.blanquita', 0.5, quiet, 'button');
    fly.el.classList.add('ja-blanquita');
    fly.el.setAttribute('aria-label', t('app_jardin_butterfly'));
    var hand = document.createElement('span');
    hand.className = 'cl-pieza op-mano bi-mano';
    hand.innerHTML = K.hand;
    var started = Date.now();
    var flying = 0;
    var flutter = function() {
      fly.play('vuela');
      var last = route.length ? route[route.length - 1][2] : 1;
      var step = function() {
        var p = along(route, ((Date.now() - started) / 1000) % (last + 0.4));
        fly.face(!p[2]);
        fly.at(p[0], p[1]);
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
        fly.el.disabled = true;
        if (byTouch) {
          K.note('jarfirst', Math.round((Date.now() - started) / 1000));
          T.fx.sound('tap');
        }
        if (quiet || !route.length) {
          fly.el.remove();
          done();
          return;
        }
        // It lands on the gate, opens and closes its wings, and goes.
        var gate = b.gate || [760, 350];
        fly.el.classList.add('ja-vuela');
        fly.at(gate[0], gate[1]);
        K.wait(700).then(function() {
          fly.el.classList.remove('ja-vuela');
          fly.play('posada');
          return K.wait(300);
        }).then(function() {
          return fly.play('abre');
        }).then(function() {
          return fly.play('abre');
        }).then(function() {
          var out = b.out || [1500, 140];
          fly.play('vuela');
          fly.face(false);
          fly.el.classList.add('ja-vuela', 'ja-lejos');
          fly.at(out[0], out[1]);
          return K.wait(900);
        }).then(function() {
          fly.el.remove();
          done();
        });
      };
      fly.el.onclick = function() {
        stop(true);
      };
      fly.ready.then(function(ok) {
        if (!ok) {
          done();
          return;
        }
        if (quiet) {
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
      // Second 5: the druid comes in with her notebook, and the hero and the creature, which sniffs a closed flower.
      var druid = K.figure(box, 'cl-pieza cl-druida bi-entra', 'figure.druida-mayor');
      var d = G.druid || [470, 790];
      druid.style.left = (d[0] - 60) + 'px';
      druid.style.top = (d[1] - 170) + 'px';
      druid.style.height = '170px';
      var heroPic = K.heroPicture();
      if (heroPic) {
        var hero = document.createElement('img');
        hero.className = 'cl-pieza bi-heroe bi-entra';
        hero.alt = '';
        hero.src = heroPic;
        var h = G.hero || [170, 790];
        // As tall as the hero stands in the scenes in 3D of the place: the still of its model fills nine tenths of
        // its picture.
        // Never so near the left edge that a squarer screen cuts it.
        hero.style.left = (Math.max(h[0], 165) - 93) + 'px';
        hero.style.top = (h[1] - 216) + 'px';
        hero.style.height = '216px';
        box.appendChild(hero);
      }
      var c = G.creature || [310, 790];
      pet = K.inBox(box, K.pet('sniff').url ? K.pet('sniff').keys : K.pet().keys, [c[0] - 50, c[1] - 100, 100, 100],
        'bi-criatura bi-entra');
      pet.style.filter = K.pet().filter;
      T.fx.sound('steps');
      return K.wait(900);
    }).then(function() {
      // The druid looks at the chrysalis hanging from the gate: a ring of light breathes round it while she asks.
      var ch = (G.hook || {}).chrysalis;
      if (ch) {
        var ring = document.createElement('div');
        ring.className = 'cl-pieza ja-aro';
        ring.style.left = (ch[0] - 40) + 'px';
        ring.style.top = (ch[1] - 50) + 'px';
        box.appendChild(ring);
        K.wait(quiet ? 0 : 4200).then(function() {
          ring.remove();
        });
      }
      pet.classList.add('bi-ladea');
      return K.chain([K.bridge('garden')].concat((G.hook || {}).say || []));
    }).then(function() {
      // The first bet: the chrysalis cut in half in the middle; a caterpillar asleep, a folded butterfly and a soup.
      if (!window.CL || !window.CL.cuaderno) {
        return null;
      }
      var marco = document.createElement('div');
      marco.className = 'cl-marco';
      stage.appendChild(marco);
      var book = window.CL.cuaderno(marco, {tipo: 'crisalida', dibujos: K.pencil, elegidos: [], textos: words().book,
        alCambiar: function(list) {
          bet = list.slice();
        }});
      var stop = function() {
        return null;
      };
      K.chain((G.bet || {}).say).then(function() {
        if (!bet.length) {
          stop = K.nudge((G.bet || {}).again);
        }
      });
      return book.abre().then(function(list) {
        stop();
        firstBet = (list || bet).slice();
        K.note('jarbetstart', firstBet[0] || 'none');
        book.cierra();
        marco.remove();
      });
    }).then(function() {
      return visitors(K, box);
    }).then(function() {
      fly.stop();
      stage.remove();
    });
  }

  /**
   * The garden without visitors (2.3): the Embrollo rolls down the gate and sits in the big empty flowerpot.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @return {Promise}
   */
  function visitors(K, box) {
    var V = data(K).visitors || {};
    var path = V.roll || [];
    var ball = K.figure(box, 'cl-pieza bi-rueda', 'figure.embrollo');
    if (K.still || path.length < 2) {
      var s = V.seat || [402, 466];
      ball.style.left = (s[0] - 45) + 'px';
      ball.style.top = (s[1] - 80) + 'px';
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
      ball.classList.add('ja-sentado');
      T.fx.sound('knock');
      return K.wait(900);
    });
  }

  /**
   * The gate (2.5): won the milkweed, the monarch flies to the gate and pulls the loose end of the knot of wool with its
   * legs; the knot comes undone and the gate opens; the Embrollo and the druid say it, and two buttons: into the
   * greenhouse, or «Otra», another game on the milkweed first.
   *
   * @param {Object} K
   * @return {Promise} With 'again' if another game was chosen.
   */
  function passage(K) {
    var G = data(K);
    var P = G.passage || {};
    var made = scene(K, 'ja-paso', G.outside || 'scene.jardin-reja');
    var box = made.box;
    var knot = K.inBox(box, 'layer.jardin-reja.nudo', [0, 0, 1440, 810], 'ja-capa');
    var pull = P.pull || [871, 360];
    var opened;
    var tug = T.artUrl(['spr.monarca.tira']) ? sheetAt(K, box, 'spr.monarca.tira', pull, null) : null;
    var flyer = T.artUrl(['spr.mudas.monarca.vuela']) ? sheetAt(K, box, 'spr.mudas.monarca.vuela', [1500, 200], 'vuela') :
      null;
    if (tug) {
      tug.el.style.opacity = '0';
    }
    if (flyer) {
      flyer.el.classList.add('ja-vuela');
      opened = K.wait(K.still ? 0 : 200).then(function() {
        flyer.at(pull[0], pull[1] - 20);
        T.fx.sound('flutter');
        return K.wait(K.still ? 0 : 1300);
      });
    } else {
      opened = K.wait(0);
    }
    return opened.then(function() {
      if (flyer) {
        flyer.el.remove();
      }
      if (tug) {
        tug.el.style.opacity = '1';
        return tug.play('tira');
      }
      return null;
    }).then(function() {
      // The knot comes undone: the gate is free, and it opens, the wool fallen on the gravel (the blind player of the
      // second whole path saw «open» over a gate still tied).
      if (knot) {
        knot.classList.add('ja-suelta');
      }
      noise('jardin.reja', 'chime');
      if (T.artUrl(['scene.jardin-reja.abierta'])) {
        var open = K.inBox(box, 'scene.jardin-reja.abierta', [0, 0, 1440, 810], 'ja-abierta');
        if (knot) {
          box.insertBefore(open, knot);
        }
        void open.offsetWidth;
        open.classList.add('ja-se-abre');
      }
      return K.wait(K.still ? 0 : 900);
    }).then(function() {
      if (tug) {
        tug.el.classList.add('ja-vuela', 'ja-lejos');
        tug.at(1500, 120);
      }
      return K.chain(P.say);
    }).then(function() {
      // The way on goes by itself after the game's «Seguir»; «Otra», a moment, for who wants another game.
      return K.onward(made.stage, 'ja-paso-botones', t('app_jardin_again'));
    }).then(function(again) {
      if (again) {
        made.stage.remove();
        return 'again';
      }
      T.fx.sound('steps');
      T.library.zoom(box, P.knot || [838, 452], 2.2, K.still ? 0 : 1800);
      box.style.opacity = '0';
      return K.wait(K.still ? 0 : 2000).then(function() {
        made.stage.remove();
        return '';
      });
    });
  }

  /**
   * The creature in 3D at the lantern (2.7), where the device can draw it and its model is in the packs: the GLB of the
   * creature of its branch (fur, feathers or scales: each with the clip «alumbra» and the skin of light «luz», hidden),
   * on a small canvas of its own over its picture (which hides while the model is drawn). The light skin is drawn
   * without the light of the place and added: it reads as a lamp inside. Less movement, no WebGL or a model that fails:
   * the picture stays, and glows.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {HTMLElement} pet The picture of the creature.
   * @return {Object} light(): it grows a little and lights inside.
   */
  function glow3d(K, box, pet) {
    var coat = (K.state.creature || {}).coat;
    var found = T.model && T.model.find ? T.model.find('creature.2.' + (coat && coat !== 'none' ? coat : 'fur')) :
      null;
    var api = {light: function() {
      pet.classList.add('ja-brilla');
    }};
    if (K.still || !found) {
      return api;
    }
    var CW = 260;
    var CH = 200;
    var TALL = 120;
    var FEET = 0.8;
    var canvas = document.createElement('canvas');
    canvas.className = 'cl-pieza ja-kapo3d';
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
    var lamp = [];
    var lit = 0;
    var lighting = false;
    var then = 0;
    var gone = function() {
      if (renderer) {
        renderer.dispose();
        renderer = null;
      }
      canvas.remove();
      pet.style.visibility = '';
    };
    api.light = function() {
      pet.classList.add('ja-brilla');
      lighting = true;
      var a = acts.alumbra;
      if (a && mixer) {
        a.reset();
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
        a.play();
        if (acts.idle) {
          acts.idle.crossFadeTo(a, 0.3, false);
        }
      }
      lamp.forEach(function(o) {
        o.visible = true;
      });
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
      canvas.style.left = (x - CW / 2) + 'px';
      canvas.style.top = (y - CH * FEET) + 'px';
      if (lighting && lit < 1) {
        // The light rises in half a second.
        lit = Math.min(1, lit + dt * 2);
        lamp.forEach(function(o) {
          o.material.opacity = lit;
        });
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
      // The morning light of the greenhouse: warm from the glass above on the left.
      three.add(new THREE.HemisphereLight(0xfff4dc, 0x6a6050, 1.6));
      var sun = new THREE.DirectionalLight(0xfff0d0, 1.4);
      sun.position.set(-1, 2, 2);
      three.add(sun);
      model = gltf.scene;
      // The skin of light: its own colour by vertex, added, with no light of the place on it; hidden until it lights.
      model.traverse(function(o) {
        if (o.material && o.material.name === 'luz') {
          o.material = new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false,
            blending: THREE.AdditiveBlending, opacity: 0});
          // A little over its own colours, so that it reads as a lamp in a room lit by the morning.
          o.material.color.setRGB(1.5, 1.35, 1.1);
          o.material.name = 'luz';
          o.renderOrder = 2;
          lamp.push(o);
        }
        if (o.name === 'luz') {
          o.visible = false;
          lamp.push(o);
        }
      });
      lamp = lamp.filter(function(o, i) {
        return lamp.indexOf(o) === i;
      });
      lamp.forEach(function(o) {
        o.visible = false;
        if (!o.material) {
          o.material = {opacity: 0};
        }
      });
      var bounds = new THREE.Box3().setFromObject(model);
      var h = bounds.max.y - bounds.min.y;
      var tall = h * CH / TALL;
      var wide = tall * CW / CH;
      camera = new THREE.OrthographicCamera(-wide / 2, wide / 2, tall * FEET, -tall * (1 - FEET), -50, 50);
      camera.position.set(0, bounds.min.y, 10);
      camera.lookAt(0, bounds.min.y, 0);
      model.rotation.y = 0.5;
      three.add(model);
      mixer = new THREE.AnimationMixer(model);
      gltf.animations.forEach(function(clip) {
        acts[clip.name] = mixer.clipAction(clip);
      });
      if (acts.idle) {
        acts.idle.play();
      }
      requestAnimationFrame(function(ms) {
        frame(ms);
        pet.style.visibility = 'hidden';
        T.garden.drawn3d = true;
      });
    }).catch(function() {
      gone();
    });
    return api;
  }

  /**
   * What answers the light of the creature (2.7): the young sunflower turns its bud to it, the bean in its glass jar
   * stretches its stem, and a moth comes in by the window and flies round it.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {Object[]} list
   * @param {number[]} c Where the creature stands.
   * @return {Promise}
   */
  function answerLight(K, box, list, c) {
    return (list || []).reduce(function(p, a) {
      return p.then(function() {
        if (!a.sheet || !T.artUrl([a.sheet])) {
          return null;
        }
        if (a.from) {
          // The moth: in by the window, then round and round the creature's light.
          var m = sheetAt(K, box, a.sheet, a.from, 'vuela');
          m.el.classList.add('ja-polilla');
          var t0 = Date.now();
          var spin = function() {
            if (!document.body.contains(m.el)) {
              return;
            }
            var s = (Date.now() - t0) / 1000;
            var ang = s * 2.2;
            var rx = 90;
            var ry = 50;
            m.face(Math.cos(ang) < 0);
            m.at(c[0] + Math.sin(ang) * rx, c[1] - 120 + Math.cos(ang) * ry);
            window.requestAnimationFrame(spin);
          };
          m.at(c[0] + 120, c[1] - 160);
          T.fx.sound('flutter');
          return K.wait(K.still ? 0 : 1300).then(function() {
            m.el.classList.remove('ja-polilla');
            if (!K.still) {
              spin();
            }
            return K.wait(K.still ? 0 : 1000);
          });
        }
        var sh = sheetAt(K, box, a.sheet, a.at, a.idle);
        // As painted, its light comes from the right: the creature on its left, it turns the other way.
        sh.face(c[0] < a.at[0]);
        return K.wait(K.still ? 0 : 300).then(function() {
          T.fx.sound('chime');
          // Where the light reaches it: a warm glow round it while it answers.
          var reach = document.createElement('div');
          reach.className = 'cl-pieza ja-alcanza';
          reach.setAttribute('aria-hidden', 'true');
          reach.style.left = (a.at[0] - 90) + 'px';
          reach.style.top = (a.at[1] - 150) + 'px';
          box.insertBefore(reach, sh.el);
          return sh.play(a.touch);
        }).then(function() {
          sh.play(a.after || a.touch);
        });
      });
    }, Promise.resolve());
  }

  /**
   * The lantern of the Jardín (2.7): the light, the creature that grows a little and glows inside, and the three things
   * that answer its light; then what answers for whoever comes, and «Seguir». The server lights it (its gems, the verb).
   *
   * @param {Object} K
   * @return {Promise} When «Seguir» is touched.
   */
  function lantern(K) {
    var G = data(K);
    var says = G.lantern || {};
    var made = scene(K, 'ja-linterna');
    var stage = made.stage;
    var box = made.box;
    var light = K.inBox(box, 'layer.jardin-invernadero.luz', [0, 0, 1440, 810], 'cl-luz');
    // Lost the duel, it lights with its two knots, over the light.
    if ((K.state.flags || []).indexOf('jardin.nudos') >= 0) {
      ['layer.jardin-invernadero.nudo.2', 'layer.jardin-invernadero.nudo.1'].forEach(function(key) {
        if (T.artUrl([key])) {
          K.inBox(box, key, [0, 0, 1440, 810], 'cl-nudo');
        }
      });
    }
    var c = says.creature || [300, 790];
    // When the creature lights, the greenhouse dims a little round it and its light falls warm about it: a lamp in the
    // room. Under the lantern's own light, so that the lantern stays as bright.
    var dusk = document.createElement('div');
    dusk.className = 'cl-pieza ja-penumbra';
    dusk.setAttribute('aria-hidden', 'true');
    dusk.style.left = '0px';
    dusk.style.top = '0px';
    dusk.style.width = '1440px';
    dusk.style.height = '810px';
    dusk.style.background = 'radial-gradient(circle at ' + c[0] + 'px ' + (c[1] - 60) + 'px, ' +
      'rgba(255, 214, 140, .5) 0, rgba(255, 196, 110, .22) 130px, rgba(20, 24, 42, 0) 240px, rgba(20, 24, 42, .48) 560px)';
    box.insertBefore(dusk, light);
    // And round the creature itself, its glow, behind it.
    var halo = document.createElement('div');
    halo.className = 'cl-pieza ja-halo';
    halo.setAttribute('aria-hidden', 'true');
    halo.style.left = (c[0] - 120) + 'px';
    halo.style.top = (c[1] - 190) + 'px';
    var floor = T.artUrl(['fx.criatura.luz.suelo']) ? K.inBox(box, 'fx.criatura.luz.suelo',
      [c[0] - 130, c[1] - 40, 260, 82], 'ja-luz-suelo') : null;
    box.appendChild(halo);
    var pet = K.inBox(box, K.pet().keys, [c[0] - 70, c[1] - 140, 140, 140], 'bi-criatura');
    pet.style.filter = K.pet().filter;
    var glow = glow3d(K, box, pet);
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
      // The light comes down to the creature: it grows a little and lights inside.
      glow.light();
      dusk.classList.add('ja-enciende');
      halo.classList.add('ja-enciende');
      if (floor) {
        floor.classList.add('ja-enciende');
      }
      T.fx.sound('chime');
      return K.wait(K.still ? 0 : 1500);
    }).then(function() {
      return K.chain(says.say);
    }).then(function() {
      return answerLight(K, box, says.answers, c);
    }).then(function() {
      answers(K, box, pet);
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
   * something that answers is under it; then high on the right, under the way out, or at the foot in the middle: the
   * first where nothing is. Again when the window changes.
   *
   * @param {HTMLElement} go The box of the button.
   * @param {HTMLElement} box The painting box.
   */
  function clearOf(go, box) {
    var SPOTS = ['', 'fo-seguir-alto', 'fo-seguir-medio'];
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
        var r = (parseFloat(el.style.getPropertyValue('--r')) || 0) * k;
        return over({left: q.left - r, right: q.left + r, top: q.top - r, bottom: q.top + r, width: 2 * r, height: 2 * r});
      });
    };
    var place = function() {
      if (!document.body.contains(go)) {
        window.removeEventListener('resize', place);
        return;
      }
      SPOTS.some(function(c) {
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
   * What answers for whoever comes (2.10), each where its art is in the packs: the things that answer, the sleeper on
   * the high shelf, the squirting cucumber and the four secrets, each once, for what the child does. No gems, no counter.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {HTMLElement} pet The creature, where the burrs stick.
   */
  function answers(K, box, pet) {
    var G = data(K);
    var quiet = K.still;
    var once = function(mark, line) {
      if ((K.state.marks || []).indexOf(mark) < 0) {
        K.note(mark, 'yes');
        (K.state.marks = K.state.marks || []).push(mark);
      }
      if (line) {
        K.chain(Array.isArray(line[0]) ? line : [line]);
      }
    };
    // A round target that is touched, over what is painted or placed.
    var spot = function(it, label, onTouch) {
      var r = it.r || 50;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'cl-pieza fo-toca';
      b.setAttribute('aria-label', label);
      b.style.left = (it.at[0] - r) + 'px';
      b.style.top = (it.at[1] - r) + 'px';
      b.style.width = (2 * r) + 'px';
      b.style.height = (2 * r) + 'px';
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
    var being = function(key, at, idle, label, r) {
      var sh = sheetAt(K, box, key, at, idle, 'button');
      if (!sh) {
        return null;
      }
      sh.el.classList.add('fo-ser');
      sh.el.style.setProperty('--r', (r || 50) + 'px');
      sh.el.setAttribute('aria-label', label);
      return sh;
    };
    var make = {
      // The watering can drips a little, and nothing more.
      regadera: function(it, label) {
        var d = it.drip || {};
        spot(it, label, function() {
          noise('jardin.pila', 'tap');
          [0, 450, 900].forEach(function(ms) {
            setTimeout(function() {
              var g = still(K, box, {key: d.key, size: [11, 18], anchor: [5, 8.5]}, d.from || it.at, 'ja-gota');
              if (!g) {
                return;
              }
              void g.offsetWidth;
              g.style.top = (parseFloat(g.style.top) + ((d.to || it.at)[1] - (d.from || it.at)[1])) + 'px';
              g.classList.add('cae');
              setTimeout(function() {
                g.remove();
              }, 900);
            }, quiet ? 0 : ms);
          });
        });
      },
      // The dandelion clock lets its parachutes go, and the air of the door carries them out.
      diente: function(it, label) {
        var sh = being(it.sheet, it.at, it.idle, label, it.r);
        if (!sh) {
          return;
        }
        var done = false;
        sh.el.onclick = function() {
          if (done) {
            return;
          }
          done = true;
          T.fx.sound('whoosh', 'tap');
          sh.play(it.touch).then(function() {
            sh.play(it.after);
          });
          var S = it.seeds || {};
          for (var i = 0; i < 8; i++) {
            (function(i) {
              var v = sheetAt(K, box, S.sheet, [it.at[0] - 10 + (i % 3) * 8, it.at[1] - 60 + (i % 2) * 6], 'vuela');
              if (!v) {
                return;
              }
              v.el.classList.add('ja-vilano');
              v.el.style.transitionDuration = (2.6 + i * 0.25) + 's';
              setTimeout(function() {
                v.at((S.to || [1290, 220])[0] + (i - 4) * 22, (S.to || [1290, 220])[1] + (i % 4) * 30);
                v.el.style.opacity = '0';
              }, quiet ? 0 : 80 * i + 200);
              setTimeout(function() {
                v.el.remove();
              }, quiet ? 0 : 5200);
            })(i);
          }
        };
      },
      // The bee goes from a flower of the apple tree to the other, its legs full of pollen, and back.
      abeja: function(it, label) {
        var sh = being(it.sheet, it.at, it.idle, label, it.r);
        if (!sh) {
          return;
        }
        var busy = false;
        sh.el.onclick = function() {
          if (busy) {
            return;
          }
          busy = true;
          noise('jardin.abeja', 'flutter');
          sh.play(it.touch);
          sh.el.classList.add('ja-vuela');
          sh.face(it.to[0] < it.at[0]);
          sh.at(it.to[0], it.to[1]);
          K.wait(quiet ? 0 : 1600).then(function() {
            sh.face(it.at[0] < it.to[0]);
            sh.at(it.at[0], it.at[1]);
            return K.wait(quiet ? 0 : 1600);
          }).then(function() {
            sh.el.classList.remove('ja-vuela');
            sh.play(it.idle);
            busy = false;
          });
        };
      },
      // The empty flowerpot sounds «toc», and nothing more.
      maceta: function(it, label) {
        spot(it, label, function() {
          noise('jardin.' + it.sound, 'knock');
        });
      },
      // The water of the basin: the tadpoles swim to hide under the floating leaf, and come out again.
      pila: function(it, label) {
        var Z = (it.swim || {}).zone || [560, 655, 800, 702];
        var swimmers = [0.2, 0.5, 0.8].map(function(u, i) {
          var at = [Z[0] + (Z[2] - Z[0]) * u, Z[1] + (Z[3] - Z[1]) * (i % 2 ? 0.7 : 0.3)];
          var sh = sheetAt(K, box, (it.swim || {}).sheet, at, 'nada');
          if (sh) {
            sh.el.classList.add('ja-nada');
            sh.face(i % 2 === 1);
            sh.home = at;
          }
          return sh;
        }).filter(Boolean);
        var leaf = it.leaf ? still(K, box, it.leaf, it.at, 'ja-hoja-flota') : null;
        spot(it, label, function() {
          noise('jardin.' + (it.sound || 'pila'), 'tap');
          swimmers.forEach(function(sh, i) {
            sh.face(sh.home[0] > it.at[0]);
            sh.at(it.at[0] + (i - 1) * 12, it.at[1] + 4);
            sh.el.classList.add('ja-escondido');
          });
          if (leaf) {
            leaf.classList.remove('ja-mece');
            void leaf.offsetWidth;
            leaf.classList.add('ja-mece');
          }
          K.wait(quiet ? 0 : 4000).then(function() {
            swimmers.forEach(function(sh) {
              sh.el.classList.remove('ja-escondido');
              sh.face(sh.home[0] < it.at[0]);
              sh.at(sh.home[0], sh.home[1]);
            });
          });
        });
      },
      // The paper windmill turns with the air of the door, faster when touched: it moves, but it is not alive.
      molinillo: function(it, label) {
        var pot = it.pot ? still(K, box, it.pot, it.at) : null;
        var W = it.wheel || {};
        if (!pot || !W.key) {
          return;
        }
        var a = it.pot.anchor;
        var on = [it.at[0] + ((W.on || [37, 2])[0] - a[0]) * 0.5, it.at[1] + ((W.on || [37, 2])[1] - a[1]) * 0.5];
        var wheel = still(K, box, W, on, 'ja-rueda');
        spot(it, label, function() {
          T.fx.sound('whoosh', 'tap');
          if (wheel) {
            wheel.classList.remove('deprisa');
            void wheel.offsetWidth;
            wheel.classList.add('deprisa');
          }
          if (it.say) {
            K.say(it.say);
          }
        });
      },
      // The blackbird's nest in the hedge: the bird comes with a worm and the three chicks open their beaks.
      nido: function(it, label) {
        var sh = being(it.sheet, it.at, it.idle, label, it.r);
        if (!sh) {
          return;
        }
        var B = it.bird || {};
        var busy = false;
        sh.el.onclick = function() {
          if (busy) {
            return;
          }
          busy = true;
          var bird = sheetAt(K, box, B.fly, B.from || [1440, 160], 'vuela');
          if (!bird) {
            sh.play(it.touch);
            K.wait(quiet ? 0 : 2000).then(function() {
              sh.play(it.idle);
              busy = false;
            });
            return;
          }
          bird.el.classList.add('ja-vuela');
          bird.face(true);
          T.fx.sound('flutter');
          K.wait(quiet ? 0 : 60).then(function() {
            bird.at(B.at[0], B.at[1] - 20);
            return K.wait(quiet ? 0 : 1200);
          }).then(function() {
            bird.el.remove();
            var perch = sheetAt(K, box, B.perch, B.at, 'da');
            sh.play(it.touch);
            T.fx.sound('chirp', 'tap');
            return K.wait(quiet ? 0 : 2200).then(function() {
              if (perch) {
                perch.el.remove();
              }
              sh.play(it.idle);
              busy = false;
            });
          });
        };
      }
    };
    (G.answers || []).forEach(function(it) {
      var label = t('app_jardin_thing_' + it.id);
      if (make[it.id]) {
        make[it.id](it, label);
      }
    });
    // The sleeper: the old jar of 1879 on the high shelf; watered, a seed swells and puts out a white root.
    var sl = G.sleeper || {};
    var jar = sl.sheet ? being(sl.sheet, sl.at, 'seco', t('app_jardin_sleeper'), sl.r) : null;
    if (jar) {
      var woke = false;
      jar.el.onclick = function() {
        if (woke) {
          once('jarsleeper', sl.say);
          return;
        }
        woke = true;
        noise('jardin.pila', 'tap');
        jar.play('regado');
        K.wait(quiet ? 0 : 1200).then(function() {
          return jar.play('despierta');
        }).then(function() {
          jar.play('raiz');
          T.fx.sound('chime');
          once('jarsleeper', sl.say);
        });
      };
    }
    surprise(K, box, once);
    secrets(K, box, once, pet);
  }

  /**
   * The squirting cucumber (2.10): touched, its ripe fruit comes off its stalk, shoots backwards and out of the hole of
   * the stalk comes a jet of seeds across the greenhouse.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {Function} once
   */
  function surprise(K, box, once) {
    var su = data(K).surprise || {};
    var plant = su.plant ? still(K, box, su.plant, su.at) : null;
    if (!plant) {
      return;
    }
    var F = su.fruit || {};
    var fruit = sheetAt(K, box, F.sheet, F.at, 'cuelga');
    var shot = false;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'cl-pieza fo-toca';
    b.setAttribute('aria-label', t('app_jardin_surprise'));
    // The target is the plant with its fruits, over its foot.
    var r = su.r || 60;
    b.style.left = (su.at[0] - r) + 'px';
    b.style.top = (su.at[1] - 60 - r) + 'px';
    b.style.width = (2 * r) + 'px';
    b.style.height = (2 * r) + 'px';
    box.appendChild(b);
    b.onclick = function() {
      if (shot) {
        once('jarcucumber', su.say);
        return;
      }
      shot = true;
      noise('jardin.pepinillo', 'pop');
      if (fruit) {
        fruit.play('dispara');
      }
      var from = F.at || su.at;
      for (var i = 0; i < 16; i++) {
        (function(i) {
          var seed = still(K, box, su.seed, from, 'ja-semilla');
          if (!seed) {
            return;
          }
          seed.style.transitionDuration = (0.6 + (i % 5) * 0.12) + 's';
          setTimeout(function() {
            seed.style.left = (parseFloat(seed.style.left) - 240 - i * 38) + 'px';
            seed.style.top = (parseFloat(seed.style.top) - 120 + (i % 6) * 34) + 'px';
            seed.style.opacity = '0';
          }, K.still ? 0 : 40 + i * 25);
          setTimeout(function() {
            seed.remove();
          }, K.still ? 0 : 1800);
        })(i);
      }
      K.wait(K.still ? 0 : 400).then(function() {
        if (fruit) {
          fruit.el.remove();
        }
        if (su.empty) {
          still(K, box, su.empty, [from[0] + 30, from[1] + 40]);
        }
        once('jarcucumber', su.say);
      });
    };
  }

  /**
   * The four secrets of the Jardín (§7), each once, for what the child does: Darwin's orchid and the hawkmoth whose
   * tongue is as long as its spur; the sensitive plant that folds its leaves; the burdock whose burrs stick to the
   * creature and show their hooks close; the flytrap that counts. No gems, no counter.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {Function} once Notes a mark once and says its line.
   * @param {HTMLElement} pet The creature.
   */
  function secrets(K, box, once, pet) {
    var S = data(K).secrets || {};
    var quiet = K.still;
    // A close look, over the place.
    var close = function(key) {
      if (!T.artUrl([key])) {
        return K.wait(0);
      }
      var c = document.createElement('div');
      c.className = 'cl-pieza fo-burbuja fo-cerca ja-cerca';
      c.style.left = '470px';
      c.style.top = '60px';
      c.innerHTML = '<img src="' + esc(T.artUrl([key])) + '" alt="">';
      box.appendChild(c);
      void c.offsetWidth;
      c.classList.add('sale');
      return K.wait(quiet ? 0 : 4500).then(function() {
        c.remove();
      });
    };
    var target = function(it, label) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'cl-pieza fo-toca';
      b.setAttribute('aria-label', label);
      var r = it.r || 50;
      b.style.left = (it.at[0] - r) + 'px';
      b.style.top = (it.at[1] - r) + 'px';
      b.style.width = b.style.height = (2 * r) + 'px';
      box.appendChild(b);
      return b;
    };
    var or = S.orchid;
    if (or && or.art && T.artUrl([or.art.key])) {
      still(K, box, or.art, or.art.at);
      var seen = false;
      target(or, t('app_jardin_secret_orchid')).onclick = function() {
        T.fx.sound('look');
        close(or.close);
        if (seen) {
          return;
        }
        seen = true;
        // The light brings the hawkmoth: it hovers in front of the flower and unrolls its tongue to the end of the spur.
        var M = or.moth || {};
        var moth = sheetAt(K, box, M.sheet, [1300, 150], 'vuela', null, M.scale || 0.25);
        if (!moth) {
          once('secretorchid', or.say);
          return;
        }
        moth.el.classList.add('ja-vuela');
        K.wait(quiet ? 0 : 4600).then(function() {
          moth.at(M.at[0], M.at[1]);
          return K.wait(quiet ? 0 : 1300);
        }).then(function() {
          moth.el.classList.remove('ja-vuela');
          moth.play('cernida');
          return K.wait(quiet ? 0 : 500);
        }).then(function() {
          return moth.play('desenrolla');
        }).then(function() {
          once('secretorchid', or.say);
        });
      };
    }
    var mi = S.mimosa;
    var plant = mi ? sheetAt(K, box, mi.sheet, mi.foot || mi.at, 'abierta', 'button') : null;
    if (plant) {
      plant.el.classList.add('fo-ser');
      plant.el.style.setProperty('--r', (mi.r || 50) + 'px');
      plant.el.setAttribute('aria-label', t('app_jardin_secret_mimosa'));
      var folding = false;
      plant.el.onclick = function() {
        if (folding) {
          return;
        }
        folding = true;
        T.fx.sound('look');
        plant.play('se_pliega').then(function() {
          once('secretmimosa', mi.say);
          return K.wait(quiet ? 0 : 3000);
        }).then(function() {
          return plant.play('se_abre');
        }).then(function() {
          plant.play('abierta');
          folding = false;
        });
      };
    }
    var bu = S.burdock;
    if (bu && bu.art && T.artUrl([bu.art.key])) {
      still(K, box, bu.art, bu.art.at);
      var stuck = false;
      target(bu, t('app_jardin_secret_burdock')).onclick = function() {
        T.fx.sound('look');
        if (!stuck && pet) {
          stuck = true;
          // Its burrs jump to the creature's fur and stay there.
          var px = parseFloat(pet.style.left) || 230;
          var py = parseFloat(pet.style.top) || 650;
          (bu.burrs || []).forEach(function(key, i) {
            // At a size that reads on the fur (painted at 13 px, too small to see there).
            var burr = still(K, box, {key: key, size: [44, 44], anchor: [22, 21]}, bu.at, 'ja-bolita');
            if (!burr) {
              return;
            }
            setTimeout(function() {
              burr.style.left = (px + 30 + i * 28) + 'px';
              burr.style.top = (py + 56 + (i % 2) * 22) + 'px';
            }, quiet ? 0 : 100 + i * 150);
          });
        }
        K.wait(quiet ? 0 : 900).then(function() {
          return close(bu.close);
        });
        once('secretburdock', bu.say);
      };
    }
    var fl = S.flytrap;
    var trap = fl ? sheetAt(K, box, fl.sheet, fl.foot || fl.at, 'abierta', 'button') : null;
    if (trap) {
      trap.el.classList.add('fo-ser');
      trap.el.style.setProperty('--r', (fl.r || 45) + 'px');
      trap.el.setAttribute('aria-label', t('app_jardin_secret_flytrap'));
      var Fly = fl.fly || {};
      var fly = sheetAt(K, box, Fly.sheet, Fly.round || fl.at, 'vuela');
      var t0 = Date.now();
      var buzzing = 0;
      var buzz = function() {
        if (!fly || !document.body.contains(fly.el)) {
          return;
        }
        var s = (Date.now() - t0) / 1000;
        var c = Fly.round || fl.at;
        fly.face(Math.cos(s * 3) > 0);
        fly.at(c[0] + Math.sin(s * 3) * 40, c[1] + Math.sin(s * 6) * 14);
        buzzing = window.requestAnimationFrame(buzz);
      };
      if (fly && !quiet) {
        buzz();
      }
      var touched = 0;
      var shut = false;
      trap.el.onclick = function() {
        if (shut) {
          once('secretflytrap', fl.say);
          return;
        }
        touched++;
        trap.el.classList.remove('ja-tiembla');
        void trap.el.offsetWidth;
        trap.el.classList.add('ja-tiembla');
        T.fx.sound('tap');
        if (touched === 1 && fl.first) {
          K.say(fl.first);
        }
        if (touched > 1 || !fly) {
          return;
        }
        // The fly lands on the big trap and touches two hairs, one after the other: it snaps shut.
        K.wait(quiet ? 0 : 1800).then(function() {
          window.cancelAnimationFrame(buzzing);
          var on = Fly.on || fl.at;
          fly.at(on[0], on[1]);
          fly.play('posada');
          return K.wait(quiet ? 0 : 900);
        }).then(function() {
          fly.el.classList.add('ja-pasito');
          return K.wait(quiet ? 0 : 700);
        }).then(function() {
          shut = true;
          noise('jardin.atrapamoscas', 'snap');
          fly.el.remove();
          return trap.play('se_cierra');
        }).then(function() {
          once('secretflytrap', fl.say);
        });
      };
    }
    hint(K, box, S);
  }

  /**
   * The hint of the hero's role (§7), the first time through the greenhouse with the lantern lit: the hero says what
   * they notice, and a ring of light breathes round the secret of their role a moment.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {Object} S The secrets of the Jardín, each with its role and hint.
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
   * The second bet (2.8): the same page, with the line where the child left it; then the druid's page, with the
   * chrysalis joined to the folded butterfly, and her line, as a bet lost.
   *
   * @param {Object} K
   * @return {Promise}
   */
  function betAgain(K) {
    var bets = data(K).bets || {};
    if (!window.CL || !window.CL.cuaderno) {
      return Promise.resolve();
    }
    var made = scene(K, 'cl-apuesta ja-apuesta');
    var stage = made.stage;
    K.inBox(made.box, 'layer.jardin-invernadero.luz', [0, 0, 1440, 810]);
    var marco = document.createElement('div');
    marco.className = 'cl-marco';
    stage.appendChild(marco);
    if (!firstBet.length && K.kept) {
      // Opened again after a reload: the first bet as the server kept it (the blind player did not see his own line).
      firstBet = K.kept('jarbetstart');
    }
    var now = firstBet.slice();
    var book = window.CL.cuaderno(marco, {tipo: 'crisalida', dibujos: K.pencil, elegidos: firstBet.slice(), unToque: true,
      textos: words().book, alCambiar: function(l) {
        now = l.slice();
      }});
    K.say(K.betSecond ? K.betSecond(bets.again) : bets.again).then(function() {
      K.subtitle('', '');
    });
    return book.abre().then(function(list) {
      K.note('jarbetend', (list || now)[0] || 'none');
      // On the child's own page: the right one ringed, the stamp, and the druid's own bet said apart.
      return K.betSeen(book, bets.druid).then(function() {
        stage.remove();
      });
    });
  }

  /**
   * The facts the child has won for the postcard of the Jardín: a scene done, a mark of the path.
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
   * The postcard of the Jardín (2.9): a card for each fact won, then the postcard drawn with the one chosen, the
   * experiment of the open flower and the child's name; saved as a picture.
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
    bg.style.backgroundImage = 'url("' + (T.artUrl([data(K).painting || 'scene.jardin-invernadero']) || '') + '")';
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
      K.note('jarsurprise', id);
      choose.hidden = true;
      made.hidden = false;
      var upright = window.innerHeight > window.innerWidth;
      var lit = ((K.state.climb.valley || {}).lit || [])[3];
      window.CL.postal.pinta(canvas, {lugar: 'jardin', dato: id, nombre: cfg.firstname || '',
        heroe: hero.nameform === 'm' ? 'chico' : 'chica',
        pintura: String((K.state.creature || {}).paint || '').replace(/^paint-/, ''), color: K.pet().filter, apaisada: !upright,
        capas: lit ? {'luz-4': {caja: lit}} : null, textos: w.card, src: function(name) {
          if (/^dibujo\./.test(name)) {
            return K.pencil(name.slice(7));
          }
          return {valle: T.artUrl(['scene.valle']), 'luz-4': T.artUrl(['scene.valle.luz-4']),
            criatura: K.pet('sniff').url || K.pet().url, heroe: K.heroPicture()}[name] || '';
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
      draw(won[0] || 'peso');
    }
  }

  T.garden = {arrive: arrive, passage: passage, lantern: lantern, betAgain: betAgain, postcard: postcard,
    /** The first bet, for the tests (and a page opened again in the middle of the session). */
    bet: function(list) {
      if (list) {
        firstBet = list.slice();
      }
      return firstBet.slice();
    }};
})();
