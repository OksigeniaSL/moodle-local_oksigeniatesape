/**
 * The Lago on the path, the fifth lantern (the web): what happens there that is not in a scene, over its paintings (the
 * shore before the jetty, at dusk; and the end of the jetty, at dusk and then at night), as the Jardín does
 * (app/garden.js), whose ways it follows and whose sheets of frames it takes from the Library (app/library.js). Its data
 * is the `lake` block of the climb of the mission; its words, the language strings app_lago_*.
 *
 * - arrive: the dragonfly of the Jardín flies over the still water; touched (or at second 5) it lands on a reed and
 *   opens its wings; the druid, the hero and the creature come in; the hook (if one is missing, who notices?) over a
 *   cloud of water fleas, and the first bet in her notebook (the little fish alone, the fish and the heron, everyone
 *   down to the algae); the Embrollo climbs the walkway and sits on its knot of wool. Then the pond of «Eslabón» is
 *   played (its scene).
 * - passage: won the pond, the heron flies to the jetty and pulls the knot with its beak; the walkway is free; on to the
 *   end of the jetty, or another game.
 * - lantern: the lantern on the last post lights; the creature grows a little and calls, and the beings of the lake come
 *   back in the order of the chain: the algae shine, then each call brings up the one the child touches among the
 *   shapes in the water, and whoever has nothing to eat yet sinks again; then what answers for whoever comes (where its
 *   art is) and «Seguir».
 * - betAgain: the same page of the notebook, and the druid's own page.
 * - postcard: the postcard of the Lago, with the facts won.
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

  /** @var {string[]} The facts of the postcard of the Lago. */
  var FACTS = ['garza', 'pulgas', 'carrizal', 'lombrices', 'algas', 'rio', 'corazon', 'zapatero', 'espinoso', 'arana',
    'rana'];

  /**
   * The block of the Lago in the climb of the mission.
   *
   * @param {Object} K The climb's pieces.
   * @return {Object}
   */
  function data(K) {
    return (K.state.climb || {}).lake || {};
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
   * The words of the pieces of the Lago, from the language strings: the notebook, the facts and the postcard.
   *
   * @return {Object} book, facts ({id: {titulo, dato}}) and card.
   */
  function words() {
    var facts = {};
    FACTS.forEach(function(id) {
      facts[id] = {titulo: t('app_lago_fact_' + id), dato: t('app_lago_fact_' + id + '_text')};
    });
    return {book: {pulga: t('app_lago_book_flea'), 'pulga-pregunta': t('app_lago_book_question'),
      pececillo: t('app_lago_book_fish'), garza: t('app_lago_book_heron'), algas: t('app_lago_book_all'),
      'pulga-druida': t('app_lago_book_druid'), apostado: t('app_claro_book_apostado'), druida: t('app_claro_book_druida'),
      acierto: t('app_climb_bet_stamp_right'), fallo: t('app_climb_bet_stamp_wrong'),
      fallos: t('app_climb_bet_stamp_wrongs')},
    facts: facts, card: {titulo: t('app_lago_card_title'), texto: t('app_lago_card_text'), frase: t('app_claro_card_fact'),
      probar: t('app_claro_card_try'), experimento: t('app_lago_card_experiment'),
      firma: t('app_claro_card_sign'), etiqueta: t('app_claro_card_label')}};
  }

  /**
   * A stage over the page with a painting of the place in its box: the end of the jetty, or the shore before it.
   *
   * @param {Object} K
   * @param {string} cls
   * @param {string} [key] The painting (the jetty if none).
   * @return {Object} stage, box.
   */
  function scene(K, cls, key) {
    var stage = document.createElement('div');
    stage.className = 'op-claro la-claro ' + cls;
    K.app.appendChild(stage);
    var box = K.paintingBox(stage).box;
    K.inBox(box, key || data(K).painting || 'scene.lago-embarcadero', [0, 0, 1440, 810]);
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
    return [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u - Math.sin(u * Math.PI) * 10, c[0] > a[0] ? 1 : 0];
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
      'la-pieza' + (cls ? ' ' + cls : ''));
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
   * A picture of a being of the lake (the medallions of «Eslabón», round, 512 × 512) standing in a painting box.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {string} key
   * @param {number[]} at Its middle.
   * @param {number} size Its side, in pixels of the painting.
   * @param {string} [cls]
   * @return {HTMLElement|null}
   */
  function picture(K, box, key, at, size, cls) {
    if (!key || !T.artUrl([key])) {
      return null;
    }
    return K.inBox(box, key, [at[0] - size / 2, at[1] - size / 2, size, size], 'la-ser' + (cls ? ' ' + cls : ''));
  }

  /**
   * The arrival, the hook and the first bet, and the quiet lake (2.1 to 2.3).
   *
   * @param {Object} K
   * @return {Promise} When the pond is ready to be played.
   */
  function arrive(K) {
    var G = data(K);
    var quiet = K.still;
    var made = scene(K, 'la-llegada', G.outside || 'scene.lago-orilla');
    var stage = made.stage;
    var box = made.box;
    T.fx.ambient('day', 'lago-tarde');
    // The dragonfly of the Jardín, over the still water: from reed to reed; touched, or at second 5, it lands on a reed
    // and opens its wings.
    var b = G.dragonfly || {};
    var route = b.route || [];
    // It flies with its sheet of wings beating (seen from above), and holds on to the reed with the Jardín's.
    var wings = b.flying && T.artUrl([b.flying]) ? b.flying : b.sheet || 'spr.jardin.libelula';
    var fly = T.library.sheet(box, wings, 0.5, quiet, 'button');
    var perched = wings !== (b.sheet || 'spr.jardin.libelula') ? sheetAt(K, box, b.sheet || 'spr.jardin.libelula',
      b.reed || [639, 528], null) : null;
    if (perched) {
      perched.el.style.visibility = 'hidden';
    }
    var land = function() {
      // On the reed: the Jardín's dragonfly, its wings together, then open.
      if (!perched) {
        return fly.play('recien_salida').then(function() {
          return K.wait(quiet ? 0 : 300);
        }).then(function() {
          fly.play('seca_las_alas');
        });
      }
      fly.el.style.visibility = 'hidden';
      perched.el.style.visibility = '';
      return perched.play('recien_salida').then(function() {
        return K.wait(quiet ? 0 : 300);
      }).then(function() {
        perched.play('seca_las_alas');
      });
    };
    fly.el.classList.add('la-libelula');
    fly.el.setAttribute('aria-label', t('app_lago_dragonfly'));
    var hand = document.createElement('span');
    hand.className = 'cl-pieza op-mano bi-mano';
    hand.innerHTML = K.hand;
    var started = Date.now();
    var flying = 0;
    var glide = function() {
      fly.play(perched ? 'vuela' : 'seca_las_alas');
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
          K.note('lagfirst', Math.round((Date.now() - started) / 1000));
          T.fx.sound('tap');
        }
        var reed = b.reed || [639, 528];
        if (quiet || !route.length) {
          fly.at(reed[0], reed[1]);
          land().then(done);
          return;
        }
        // It flies to the reed and lands, its wings together, then opens them.
        fly.el.classList.add('la-vuela');
        fly.at(reed[0], reed[1]);
        K.wait(1000).then(function() {
          fly.el.classList.remove('la-vuela');
          return land();
        }).then(done);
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
        glide();
        T.fx.sound('flutter');
        setTimeout(function() {
          stop(false);
        }, (b.by || 5) * 1000);
      });
    });
    var bet = [];
    var pet = null;
    var fleas = null;
    return gone.then(function() {
      // Second 5: the druid comes in with her notebook, and the hero and the creature, which sniffs the water.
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
      // The hook: a cloud of water fleas jumping in the water of the shore; the creature looks at them, its head on one
      // side, while the druid asks.
      var at = (G.hook || {}).fleas;
      if (at) {
        fleas = document.createElement('div');
        fleas.className = 'cl-pieza la-pulgas';
        fleas.setAttribute('aria-hidden', 'true');
        fleas.style.left = (at[0] - 70) + 'px';
        fleas.style.top = (at[1] - 40) + 'px';
        var src = T.artUrl(['being.eslabon.pulga']);
        for (var i = 0; i < 9; i++) {
          var f = document.createElement(src ? 'img' : 'i');
          if (src) {
            f.src = src;
            f.alt = '';
          }
          f.style.left = ((i * 37) % 120) + 'px';
          f.style.top = ((i * 23) % 60) + 'px';
          f.style.animationDelay = (i * 0.17) + 's';
          fleas.appendChild(f);
        }
        box.appendChild(fleas);
      }
      pet.classList.add('bi-ladea');
      return K.chain([K.bridge('lake')].concat((G.hook || {}).say || []));
    }).then(function() {
      // The first bet: a water flea in the middle; who would notice if the fleas were missing.
      if (!window.CL || !window.CL.cuaderno) {
        return null;
      }
      var marco = document.createElement('div');
      marco.className = 'cl-marco';
      stage.appendChild(marco);
      var book = window.CL.cuaderno(marco, {tipo: 'pulga', dibujos: K.pencil, elegidos: [], textos: words().book,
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
        K.note('lagbetstart', firstBet[0] || 'none');
        book.cierra();
        marco.remove();
      });
    }).then(function() {
      return quietLake(K, box);
    }).then(function() {
      fly.stop();
      stage.remove();
    });
  }

  /**
   * The quiet lake (2.3): the Embrollo climbs the walkway of the jetty and sits on its knot of wool, scissors in hand.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @return {Promise}
   */
  function quietLake(K, box) {
    var Q = data(K).quiet || {};
    var path = Q.climb || [];
    var ball = K.figure(box, 'cl-pieza bi-rueda', 'figure.embrollo');
    if (K.still || path.length < 2) {
      var s = Q.seat || [1140, 430];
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
      ball.classList.add('la-sentado');
      noise('lago.tablas', 'knock');
      return K.wait(900);
    });
  }

  /**
   * The walkway (2.5): won the pond, the heron flies to the jetty, lands by the knot of wool and pulls it with its beak;
   * the knot comes undone and the walkway is free, with a creak of planks; the Embrollo and the druid say it, and two
   * buttons: to the end of the jetty, or «Otra», another game on the pond first.
   *
   * @param {Object} K
   * @return {Promise} With 'again' if another game was chosen.
   */
  function passage(K) {
    var G = data(K);
    var P = G.passage || {};
    var made = scene(K, 'la-paso', G.outside || 'scene.lago-orilla');
    var box = made.box;
    var knot = T.artUrl([P.layer || 'layer.lago-orilla.nudo']) ? K.inBox(box, P.layer || 'layer.lago-orilla.nudo',
      [0, 0, 1440, 810], 'la-capa') : null;
    var pull = P.pull || [1102, 475];
    var from = P.from || [700, 150];
    // The heron: its sheet, flying in from the sky, landing on the right post looking left and pulling; or the heron
    // of «Eslabón», landing by the knot.
    var tug = sheetAt(K, box, P.sheet || 'spr.lago.garza', from, 'vuela');
    var bird = tug ? null : picture(K, box, 'being.eslabon.garza', from, 150, 'la-garza');
    var mover = tug ? tug.el : bird;
    var landed;
    if (tug) {
      tug.face(true);
    }
    if (mover) {
      mover.classList.add('la-vuela');
      noise('lago.garza', 'flutter');
      landed = K.wait(K.still ? 0 : 200).then(function() {
        if (tug) {
          tug.at(pull[0], pull[1]);
        } else {
          bird.style.left = (pull[0] - 75) + 'px';
          bird.style.top = (pull[1] - 75) + 'px';
        }
        return K.wait(K.still ? 0 : 1300);
      });
    } else {
      landed = K.wait(0);
    }
    return landed.then(function() {
      if (tug) {
        tug.el.classList.remove('la-vuela');
        return tug.play('aterriza').then(function() {
          return tug.play('tira');
        });
      }
      if (mover) {
        mover.classList.remove('la-vuela');
        mover.classList.add('la-tira');
        return K.wait(K.still ? 0 : 700);
      }
      return null;
    }).then(function() {
      // The knot comes undone: the walkway is free.
      if (knot) {
        knot.classList.add('la-suelta');
      }
      noise('lago.tablas', 'chime');
      return K.wait(K.still ? 0 : 900);
    }).then(function() {
      if (tug) {
        // It stays on its post, and stretches its neck to look.
        tug.play('posada').then(function() {
          return K.wait(K.still ? 0 : 600);
        }).then(function() {
          tug.play('mira');
        });
      } else if (bird) {
        bird.classList.remove('la-tira');
        bird.classList.add('la-vuela', 'la-lejos');
        bird.style.left = '1500px';
        bird.style.top = '60px';
      }
      return K.chain(P.say);
    }).then(function() {
      // The way on goes by itself after the game's «Seguir»; «Otra», a moment, for who wants another game.
      return K.onward(made.stage, 'la-paso-botones', t('app_lago_again'));
    }).then(function(again) {
      if (again) {
        made.stage.remove();
        return 'again';
      }
      T.fx.sound('steps');
      T.library.zoom(box, P.knot || [1140, 450], 2.2, K.still ? 0 : 1800);
      box.style.opacity = '0';
      return K.wait(K.still ? 0 : 2000).then(function() {
        made.stage.remove();
        return '';
      });
    });
  }

  /**
   * The creature in 3D at the lantern (2.7), where the device can draw it and its model is in the packs: the GLB of the
   * creature of its branch (fur, feathers or scales: each with the clip «llama»), on a small canvas of its own over its
   * picture (which hides while the model is drawn). Less movement, no WebGL or a model that fails: the picture stays,
   * and calls with its rings.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {HTMLElement} pet The picture of the creature.
   * @return {Object} call(): it raises its head and calls.
   */
  function call3d(K, box, pet) {
    var coat = (K.state.creature || {}).coat;
    var found = T.model && T.model.find ? T.model.find('creature.2.' + (coat && coat !== 'none' ? coat : 'fur')) :
      null;
    var api = {call: function() {
      pet.classList.remove('la-llama');
      void pet.offsetWidth;
      pet.classList.add('la-llama');
    }};
    if (K.still || !found) {
      return api;
    }
    var CW = 260;
    var CH = 200;
    var TALL = 120;
    var FEET = 0.8;
    var canvas = document.createElement('canvas');
    canvas.className = 'cl-pieza la-kapo3d';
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
    var acts = {};
    var then = 0;
    var gone = function() {
      if (renderer) {
        renderer.dispose();
        renderer = null;
      }
      canvas.remove();
      pet.style.opacity = '';
    };
    var plain = api.call;
    api.call = function() {
      var a = acts.llama;
      if (!a || !mixer) {
        plain();
        return;
      }
      a.reset();
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = false;
      a.play();
      if (acts.idle) {
        acts.idle.crossFadeTo(a, 0.25, false);
        mixer.addEventListener('finished', function back(e) {
          if (e.action === a) {
            mixer.removeEventListener('finished', back);
            acts.idle.reset().play();
            a.crossFadeTo(acts.idle, 0.3, false);
          }
        });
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
      var x = parseFloat(cs.left) + (parseFloat(cs.width) || 140) / 2;
      var y = parseFloat(cs.top) + (parseFloat(cs.height) || 140);
      var dt = then ? Math.min(0.1, (ms - then) / 1000) : 0;
      then = ms;
      canvas.style.left = (x - CW / 2) + 'px';
      canvas.style.top = (y - CH * FEET) + 'px';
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
      // The light of the jetty at dusk, and the lantern's, warm from the post on the right.
      three.add(new THREE.HemisphereLight(0xdfe6ff, 0x3a3a4a, 1.3));
      var lamp = new THREE.DirectionalLight(0xffd9a0, 1.5);
      lamp.position.set(2, 2, 2);
      three.add(lamp);
      var model = gltf.scene;
      // The skin of light of the Jardín stays hidden: here it calls, it does not glow.
      model.traverse(function(o) {
        if (o.name === 'luz' || (o.material && o.material.name === 'luz')) {
          o.visible = false;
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
        pet.style.opacity = '0';
        T.lake.drawn3d = true;
      });
    }).catch(function() {
      gone();
    });
    return api;
  }

  /**
   * Calling (2.7): the child touches the creature and it calls; three shapes come up in the open water, one of them the
   * one whose turn it is in the chain (the algae, then the water fleas, the little fish and the heron). The one touched
   * comes back if it has something to eat already: the algae shine, the fleas jump, the little fish peep out, the heron
   * lands on a post. If not, its shape rises a little more and sinks again (no loss; the order is noted).
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {HTMLElement} pet The creature.
   * @param {Object} voice The creature in 3D (call()).
   * @return {Promise} When all of them are back.
   */
  function calling(K, box, pet, voice) {
    var L = data(K).lantern || {};
    var order = L.order || ['algas', 'pulga', 'alevin', 'garza'];
    var beings = L.beings || {};
    var shapes = L.shapes || [[790, 600], [985, 625], [1180, 565]];
    var quiet = K.still;
    var touched = [];
    var wrongs = 0;
    var ripple = function(at, k) {
      var o = sheetAt(K, box, 'fx.lago.ondas', at, 'ondas', null, 0.5 * (k || 1));
      if (o) {
        K.wait(quiet ? 0 : 800).then(function() {
          o.el.remove();
        });
      }
    };
    // A being comes back to its place in the chain.
    var come = function(id) {
      var B = beings[id] || {};
      var at = B.at || [720, 600];
      if (id === 'algas') {
        // The algae shine, where the light reaches them: their lit layer, or their shape lit.
        if (B.layer && T.artUrl([B.layer])) {
          var lit = K.inBox(box, B.layer, [0, 0, 1440, 810], 'la-capa-sube');
          void lit.offsetWidth;
          lit.classList.add('la-arriba');
        } else if (!(B.shape ? still(K, box, {key: B.shape, size: B.size, anchor: B.anchor}, at, 'la-brillan') : null)) {
          picture(K, box, 'being.eslabon.algas', at, 110, 'la-vuelve');
        }
        noise('lago.burbujas', 'chime');
        return;
      }
      if (id === 'pulga' && B.sheet && T.artUrl([B.sheet])) {
        // The water fleas jump in the clear pool.
        (Array.isArray(at[0]) ? at : [at]).forEach(function(p, i) {
          var f = sheetAt(K, box, B.sheet, p, 'salta', null, 0.25);
          if (f) {
            f.face(i % 2 === 1);
            f.el.classList.add('la-brinca');
            f.el.style.animationDelay = (i * 0.3) + 's';
          }
        });
        noise('lago.salto', 'tap');
        return;
      }
      if (id === 'pulga') {
        // The water fleas jump in the water.
        var cloud = document.createElement('div');
        cloud.className = 'cl-pieza la-pulgas la-vuelven';
        cloud.setAttribute('aria-hidden', 'true');
        cloud.style.left = (at[0] - 70) + 'px';
        cloud.style.top = (at[1] - 40) + 'px';
        var src = T.artUrl(['being.eslabon.pulga']);
        for (var i = 0; i < 9; i++) {
          var f = document.createElement(src ? 'img' : 'i');
          if (src) {
            f.src = src;
            f.alt = '';
          }
          f.style.left = ((i * 37) % 120) + 'px';
          f.style.top = ((i * 23) % 60) + 'px';
          f.style.animationDelay = (i * 0.17) + 's';
          cloud.appendChild(f);
        }
        box.appendChild(cloud);
        noise('lago.salto', 'tap');
        return;
      }
      var spots = Array.isArray(at[0]) ? at : [at];
      var made = spots.map(function(p) {
        return B.sheet ? sheetAt(K, box, B.sheet, p, id === 'garza' ? 'aterriza' : 'asoma') : null;
      }).filter(Boolean);
      if (!made.length) {
        spots.forEach(function(p) {
          picture(K, box, 'being.eslabon.' + id, p, 100, 'la-vuelve');
        });
      }
      made.forEach(function(sh, i) {
        if (id === 'garza') {
          sh.face(true);
          K.wait(quiet ? 0 : 500).then(function() {
            sh.play('posada');
          });
        } else {
          ripple(spots[i], 0.6);
          K.wait(quiet ? 0 : 900).then(function() {
            sh.play('nada');
          });
        }
      });
      noise(id === 'garza' ? 'lago.garza' : 'lago.salto', 'chime');
    };
    var rest = order.slice();
    return new Promise(function(done) {
      var hand = document.createElement('span');
      hand.className = 'cl-pieza op-mano bi-mano la-mano-llama';
      hand.innerHTML = K.hand;
      hand.style.left = (parseFloat(pet.style.left) + 70) + 'px';
      hand.style.top = (parseFloat(pet.style.top) + 40) + 'px';
      var showing = [];
      var waiting = false;
      var clear = function() {
        showing.forEach(function(s) {
          s.classList.add('la-hunde');
          K.wait(quiet ? 0 : 400).then(function() {
            s.remove();
          });
        });
        showing = [];
      };
      var next = function() {
        if (!rest.length) {
          hand.remove();
          pet.onclick = null;
          pet.onkeydown = null;
          pet.removeAttribute('role');
          pet.removeAttribute('tabindex');
          K.note('lagcall', touched.join('-') || 'none');
          done();
          return;
        }
        // The creature can be touched (and is a button) only while it waits to call; the hand goes back to it.
        hand.style.left = (parseFloat(pet.style.left) + 70) + 'px';
        hand.style.top = (parseFloat(pet.style.top) + 40) + 'px';
        waiting = true;
        pet.setAttribute('role', 'button');
        pet.setAttribute('tabindex', '0');
        pet.setAttribute('aria-label', t('app_lago_call'));
        if (!quiet) {
          box.appendChild(hand);
        }
      };
      // The creature is touched: it calls, its call goes over the water, and three shapes come up.
      pet.onclick = function() {
        if (!waiting) {
          // Touched again while the shapes are up: the one whose turn it is shines and the hand points at it (the blind
          // player of the fourth whole path touched the creature and the shapes for a long while and left the lantern).
          var turn = showing.filter(function(o) {
            return o.dataset.being === rest[0];
          })[0];
          if (turn) {
            turn.classList.add('la-pista');
            hand.style.left = (parseFloat(turn.style.left) + parseFloat(turn.style.width) / 2) + 'px';
            hand.style.top = (parseFloat(turn.style.top) + parseFloat(turn.style.height) / 2) + 'px';
            if (!quiet) {
              box.appendChild(hand);
            }
          }
          return;
        }
        waiting = false;
        pet.removeAttribute('role');
        hand.remove();
        voice.call();
        noise('lago.llamada', 'chime');
        K.wait(quiet ? 0 : 1100).then(function() {
          // Misses in this call: at two, the shape whose turn it is shines and the hand points at it (the blind player
          // of the second whole path never saw the faint shape of the fleas in the dusk water, and was stuck there).
          var missed = 0;
          // Whose turn it is, and up to two of those still to come, in places that change: a being that is back
          // already does not come up again.
          var three = [rest[0]].concat(rest.slice(1, Math.min(3, shapes.length)));
          three.sort(function() {
            return Math.random() - 0.5;
          });
          three.forEach(function(id, i) {
            var B = beings[id] || {};
            var at = shapes[i];
            var s = document.createElement('button');
            s.type = 'button';
            s.className = 'cl-pieza la-silueta';
            s.setAttribute('aria-label', t('app_lago_shape'));
            var key = B.shape && T.artUrl([B.shape]) ? B.shape : 'being.eslabon.' + id;
            var size = B.shape && T.artUrl([B.shape]) ? [B.size[0] * 0.5, B.size[1] * 0.5] : [110, 110];
            var anchor = B.shape && T.artUrl([B.shape]) ? [B.anchor[0] * 0.5, B.anchor[1] * 0.5] : [55, 55];
            s.style.left = (at[0] - anchor[0]) + 'px';
            s.style.top = (at[1] - anchor[1]) + 'px';
            s.style.width = size[0] + 'px';
            s.style.height = size[1] + 'px';
            if (!(B.shape && T.artUrl([B.shape]))) {
              s.classList.add('la-silueta-ser');
            }
            var src = T.artUrl([key]);
            s.innerHTML = src ? '<img src="' + esc(src) + '" alt="">' : '';
            ripple(at, 1.4);
            s.onclick = function() {
              touched.push(id);
              if (id === rest[0]) {
                // It has something to eat: its shape sinks, and it comes back to its place in the chain.
                clear();
                rest.shift();
                come(id);
                K.wait(quiet ? 0 : 900).then(next);
                return;
              }
              if (rest.indexOf(id) < 0) {
                // Already back: its shape only ripples.
                ripple(at, 0.8);
                noise('lago.agua', 'tap');
                return;
              }
              // Nothing to eat yet: its shape rises a little more and sinks again.
              s.classList.remove('la-asoma');
              void s.offsetWidth;
              s.classList.add('la-asoma');
              ripple(at, 1);
              noise('lago.agua', 'tap');
              K.say(wrongs++ ? L.again || L.wrong : L.wrong || L.again);
              missed++;
              var right = showing.filter(function(o) {
                return o.dataset.being === rest[0];
              })[0];
              if (missed >= 2 && right && !right.classList.contains('la-pista')) {
                right.classList.add('la-pista');
                hand.style.left = (parseFloat(right.style.left) + parseFloat(right.style.width) / 2) + 'px';
                hand.style.top = (parseFloat(right.style.top) + parseFloat(right.style.height) / 2) + 'px';
                if (!quiet) {
                  box.appendChild(hand);
                }
              }
            };
            s.dataset.being = id;
            box.appendChild(s);
            showing.push(s);
          });
          if (showing[0]) {
            showing[0].focus();
          }
        });
      };
      pet.onkeydown = function(e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          pet.onclick();
        }
      };
      K.wait(quiet ? 0 : 600).then(next);
    });
  }

  /**
   * The lantern of the Lago (2.7): the light on the last post of the jetty, the creature that grows a little and calls,
   * and the beings of the lake that come back in the order of the chain; then what answers for whoever comes, at night,
   * and «Seguir». The server lights it (its gems, the verb).
   *
   * @param {Object} K
   * @return {Promise} When «Seguir» is touched.
   */
  function lantern(K) {
    var G = data(K);
    var says = G.lantern || {};
    var made = scene(K, 'la-linterna');
    var stage = made.stage;
    var box = made.box;
    // Won the duel, the pool is clear already.
    var clear = (says.clear && T.artUrl([says.clear])) ? K.inBox(box, says.clear, [0, 0, 1440, 810]) : null;
    var light = K.inBox(box, 'layer.lago-embarcadero.luz', [0, 0, 1440, 810], 'cl-luz');
    // Lost the duel, it lights with its two knots, over the light.
    if ((K.state.flags || []).indexOf('lago.nudos') >= 0) {
      ['layer.lago-embarcadero.nudo.2', 'layer.lago-embarcadero.nudo.1'].forEach(function(key) {
        if (T.artUrl([key])) {
          K.inBox(box, key, [0, 0, 1440, 810], 'cl-nudo');
        }
      });
    }
    var c = says.creature || [300, 790];
    var pet = K.inBox(box, K.pet().keys, [c[0] - 70, c[1] - 140, 140, 140], 'bi-criatura');
    pet.style.filter = K.pet().filter;
    var voice = call3d(K, box, pet);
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
      // The light comes down to the creature: it grows a little, raises its head and calls long.
      pet.classList.add('la-crece');
      voice.call();
      noise('lago.llamada', 'chime');
      return K.wait(K.still ? 0 : 1500);
    }).then(function() {
      return K.chain(says.say);
    }).then(function() {
      return calling(K, box, pet, voice);
    }).then(function() {
      // Night falls on the jetty, with the light of the lantern and the creature's: the place can be touched.
      // The night: its own painting, aligned to the pixel with the dusk, with the lantern lit and the pool clear,
      // over the dusk and under what was placed on it.
      var night = G.night || 'scene.lago-embarcadero.noche';
      if (T.artUrl([night])) {
        var n = K.inBox(box, night, [0, 0, 1440, 810], 'la-noche');
        box.insertBefore(n, clear || light);
        void n.offsetWidth;
        n.classList.add('la-cae');
        K.wait(K.still ? 0 : 2000).then(function() {
          light.style.opacity = '0';
          if (clear) {
            clear.style.opacity = '0';
          }
        });
      }
      T.fx.ambient('night', 'lago-noche');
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
   * A loose piece of the packs placed by a point of its own (its pivot, painted at twice) on a point of the painting.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {Object} p key, size (at twice), pivot (in the piece, at twice).
   * @param {number[]} at Where its pivot goes.
   * @param {string} [cls]
   * @return {HTMLElement|null}
   */
  function pinned(K, box, p, at, cls) {
    if (!p || !p.key || !T.artUrl([p.key])) {
      return null;
    }
    var pv = p.pivot || [p.size[0] / 2, p.size[1] / 2];
    var img = K.inBox(box, p.key, [at[0] - pv[0] * 0.5, at[1] - pv[1] * 0.5, p.size[0] * 0.5, p.size[1] * 0.5],
      'la-pieza' + (cls ? ' ' + cls : ''));
    img.style.transformOrigin = (pv[0] * 0.5) + 'px ' + (pv[1] * 0.5) + 'px';
    return img;
  }

  /**
   * What answers for whoever comes (2.10), at night, each where its art is in the packs: the eight things that answer,
   * the frog asleep under the ice, the diving bell spider and the four secrets, each once, for what the child does. No
   * gems, no counter.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {HTMLElement} pet The creature.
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
    // Rings on the water.
    var rings = function(at, k) {
      var o = sheetAt(K, box, 'fx.lago.ondas', at, 'ondas', null, 0.5 * (k || 1));
      if (o) {
        K.wait(quiet ? 0 : 900).then(function() {
          o.el.remove();
        });
      }
    };
    // A being of the place as a sheet of frames that is touched, waiting in its clip; its touch plays a clip and then
    // goes back (or stays in `after`).
    var being = function(it, label) {
      var sh = sheetAt(K, box, it.sheet, it.foot || it.at, it.idle, 'button');
      if (!sh) {
        return null;
      }
      sh.el.classList.add('fo-ser');
      sh.el.style.setProperty('--r', (it.r || 50) + 'px');
      sh.el.setAttribute('aria-label', label);
      var busy = false;
      sh.el.onclick = function() {
        if (busy) {
          return;
        }
        busy = true;
        noise('lago.' + (it.sound || it.id), 'tap');
        if (it.say) {
          K.say(it.say);
        }
        sh.play(it.touch).then(function() {
          if (it.after) {
            sh.play(it.after);
          } else {
            return K.wait(quiet ? 0 : 900).then(function() {
              sh.play(it.idle);
              busy = false;
            });
          }
          return null;
        });
      };
      return sh;
    };
    var make = {
      // The water of the shore makes rings and is still again.
      agua: function(it, label) {
        spot(it, label, function() {
          noise('lago.agua', 'tap');
          rings(it.at, 1);
        });
      },
      // The frog on the lily pad puffs its throat and croaks; others answer from the shore.
      rana: function(it, label) {
        being(it, label);
      },
      // The tied boat rocks on its mooring and goes back to its place.
      barca: function(it, label) {
        var boat = pinned(K, box, it.piece, it.pivot, 'la-barca');
        spot(it, label, function() {
          noise('lago.agua', 'tap');
          if (boat) {
            boat.classList.remove('la-mece');
            void boat.offsetWidth;
            boat.classList.add('la-mece');
          }
        });
      },
      // The fireflies of the reeds light up and go out, and one answers another.
      luciernagas: function(it, label) {
        var flies = (it.points || []).map(function(pt) {
          return sheetAt(K, box, it.sheet, pt, 'apagada');
        }).filter(Boolean);
        if (!flies.length) {
          return;
        }
        var busy = false;
        spot(it, label, function() {
          if (busy) {
            return;
          }
          busy = true;
          T.fx.sound('chime');
          (it.pattern || []).forEach(function(q) {
            setTimeout(function() {
              var f = flies[q[1]];
              if (f) {
                f.play('destello').then(function() {
                  f.play('apagada');
                });
              }
            }, quiet ? 0 : q[0] * 1000);
          });
          K.wait(quiet ? 0 : 4600).then(function() {
            busy = false;
          });
        });
      },
      // The buoy of the jetty goes up and down with the water: it moves, but it is not alive.
      boya: function(it, label) {
        var buoy = pinned(K, box, it.piece, it.pivot, 'la-boya');
        spot(it, label, function() {
          noise('lago.agua', 'tap');
          if (buoy) {
            buoy.classList.remove('la-sube-baja');
            void buoy.offsetWidth;
            buoy.classList.add('la-sube-baja');
          }
          if (it.say) {
            K.say(it.say);
          }
        });
      },
      // A fish in the dark water: a gnat flies low over it; the fish jumps out in an arc and catches it in the air.
      pez: function(it, label) {
        var busy = false;
        var arc = it.arc || [[it.at[0] - 30, it.at[1]], [it.at[0], it.at[1] - 40], [it.at[0] + 30, it.at[1]]];
        spot(it, label, function() {
          if (busy) {
            return;
          }
          busy = true;
          var gnat = sheetAt(K, box, it.gnat, it.gnatAt || arc[1], 'vuela');
          var fish = sheetAt(K, box, it.jump, arc[0], 'sube');
          rings(arc[0], 1.2);
          noise('lago.salto', 'tap');
          if (!fish) {
            busy = false;
            return;
          }
          var t0 = Date.now();
          var step = function() {
            var u = Math.min(1, (Date.now() - t0) / (quiet ? 1 : 700));
            var x = (1 - u) * (1 - u) * arc[0][0] + 2 * (1 - u) * u * (2 * arc[1][0] - (arc[0][0] + arc[2][0]) / 2) +
              u * u * arc[2][0];
            var y = (1 - u) * (1 - u) * arc[0][1] + 2 * (1 - u) * u * (2 * arc[1][1] - (arc[0][1] + arc[2][1]) / 2) +
              u * u * arc[2][1];
            fish.at(x, y);
            if (u > 0.45 && gnat) {
              gnat.el.remove();
              gnat = null;
              fish.play('arriba');
            }
            if (u > 0.6) {
              fish.play('cae');
            }
            if (u < 1) {
              window.requestAnimationFrame(step);
            } else {
              rings(arc[2], 1.2);
              fish.el.remove();
              busy = false;
            }
          };
          step();
        });
      },
      // The lamp of the jetty hums and flickers, and nothing more.
      farol: function(it, label) {
        var lamp = it.layer && T.artUrl([it.layer]) ? K.inBox(box, it.layer, [0, 0, 1440, 810], 'la-farol') : null;
        spot(it, label, function() {
          noise('lago.farol', 'tap');
          if (!lamp) {
            return;
          }
          (it.flicker || []).forEach(function(q) {
            setTimeout(function() {
              lamp.style.opacity = q[2] ? '1' : '0';
            }, quiet ? 0 : q[0] * 1000);
          });
          setTimeout(function() {
            lamp.style.opacity = '0';
          }, quiet ? 0 : 1400);
        });
      },
      // The bulrush: its brown head lets go a cloud of down that the air carries; in each, a seed.
      espadana: function(it, label) {
        var sh = sheetAt(K, box, it.sheet, it.foot || it.at, it.idle, 'button');
        if (!sh) {
          return;
        }
        sh.el.classList.add('fo-ser');
        sh.el.style.setProperty('--r', (it.r || 50) + 'px');
        sh.el.setAttribute('aria-label', label);
        var done = false;
        sh.el.onclick = function() {
          if (done) {
            return;
          }
          done = true;
          noise('lago.pelusa', 'whoosh');
          sh.play(it.touch);
          for (var i = 0; i < 10; i++) {
            (function(i) {
              var d = still(K, box, {key: it.down, size: [30, 28], anchor: [2.3, 26]}, [it.at[0] + (i % 3) * 6,
                it.at[1] - 30 + (i % 2) * 8], 'la-pelusa');
              if (!d) {
                return;
              }
              d.style.transitionDuration = (2.4 + i * 0.2) + 's';
              setTimeout(function() {
                d.style.left = (parseFloat(d.style.left) - 160 - i * 40) + 'px';
                d.style.top = (parseFloat(d.style.top) - 140 + (i % 4) * 30) + 'px';
                d.style.opacity = '0';
              }, quiet ? 0 : 60 * i + 150);
              setTimeout(function() {
                d.remove();
              }, quiet ? 0 : 5000);
            })(i);
          }
        };
      }
    };
    (G.answers || []).forEach(function(it) {
      var label = t('app_lago_thing_' + it.id);
      if (make[it.id]) {
        make[it.id](it, label);
      }
    });
    // The sleeper: a wood frog under the ice, still; with the creature's light the ice shines, and the frog opens one
    // eye and shuts it again.
    var sl = G.sleeper || {};
    var P = sl.piece || {};
    var ice = P.key && T.artUrl([P.key]) ? K.inBox(box, P.key, [P.at[0], P.at[1], P.size[0] * 0.5, P.size[1] * 0.5],
      'la-pieza la-hielo') : null;
    if (ice) {
      var woke = false;
      spot(sl, t('app_lago_sleeper'), function() {
        if (woke) {
          once('lagsleeper', sl.say);
          return;
        }
        woke = true;
        noise('lago.hielo', 'chime');
        ice.classList.add('la-brilla');
        K.wait(quiet ? 0 : 900).then(function() {
          if (P.eye && T.artUrl([P.eye])) {
            ice.src = T.artUrl([P.eye]);
          }
          return K.wait(quiet ? 0 : 1300);
        }).then(function() {
          ice.src = T.artUrl([P.key]);
          once('lagsleeper', sl.say);
        });
      });
    }
    surprise(K, box, once);
    secrets(K, box, once, pet);
  }

  /**
   * The diving bell spider (2.10): under the clear water its silver bell shines; touched, the spider leaves it, goes up to
   * the surface, takes a drop of air stuck to its body and brings it down to its home, which grows a little.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {Function} once
   */
  function surprise(K, box, once) {
    var su = data(K).surprise || {};
    var B = su.bell || {};
    var bell = sheetAt(K, box, B.sheet, B.at || su.at, 'con_arana');
    if (!bell) {
      return;
    }
    var quiet = K.still;
    var busy = false;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'cl-pieza fo-toca';
    b.setAttribute('aria-label', t('app_lago_surprise'));
    var r = su.r || 55;
    b.style.left = (su.at[0] - r) + 'px';
    b.style.top = (su.at[1] - r) + 'px';
    b.style.width = b.style.height = (2 * r) + 'px';
    box.appendChild(b);
    b.onclick = function() {
      if (busy) {
        return;
      }
      busy = true;
      noise('lago.burbujas', 'pop');
      bell.play('vacia');
      var from = B.at || su.at;
      var up = su.surface || [from[0], from[1] - 70];
      var spider = sheetAt(K, box, su.sheet, [from[0], from[1] - 20], 'sube');
      if (spider) {
        spider.el.classList.add('la-bucea');
      }
      K.wait(quiet ? 0 : 60).then(function() {
        if (spider) {
          spider.at(up[0], up[1]);
        }
        return K.wait(quiet ? 0 : 1200);
      }).then(function() {
        if (spider) {
          spider.play('aire');
        }
        return K.wait(quiet ? 0 : 700);
      }).then(function() {
        if (spider) {
          spider.play('baja');
          spider.at(from[0], from[1] - 20);
        }
        return K.wait(quiet ? 0 : 1200);
      }).then(function() {
        if (spider) {
          spider.el.remove();
        }
        return bell.play('crece');
      }).then(function() {
        bell.play('grande');
        once('lagspider', su.say);
        busy = false;
      });
    };
  }

  /**
   * The four secrets of the Lago (§7), each once, for what the child does: the old sign of the jetty (a river given up
   * for dead in 1957, with its fish back); the see-through water flea, its heart beating; the pond skater that feels the
   * rings of a fallen gnat; the stickleback father by its nest. No gems, no counter.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {Function} once Notes a mark once and says its line.
   * @param {HTMLElement} pet The creature.
   */
  function secrets(K, box, once, pet) {
    var S = data(K).secrets || {};
    var quiet = K.still;
    // A close look, over the place: a picture (and what plays over it, in its own pixels).
    var close = function(key, size, over) {
      if (!key || !T.artUrl([key])) {
        return K.wait(0);
      }
      var w = 420;
      var h = size ? Math.round(w * size[1] / size[0]) : 420;
      var c = document.createElement('div');
      c.className = 'cl-pieza fo-burbuja fo-cerca la-cerca';
      c.style.left = (720 - w / 2) + 'px';
      c.style.top = '60px';
      c.style.width = w + 'px';
      c.style.height = h + 'px';
      c.innerHTML = '<img src="' + esc(T.artUrl([key])) + '" alt="" style="width:100%;height:100%">';
      box.appendChild(c);
      var extra = over ? over(c, w / size[0], [720 - w / 2, 60]) : null;
      void c.offsetWidth;
      c.classList.add('sale');
      return K.wait(quiet ? 0 : 4500).then(function() {
        c.remove();
        if (extra) {
          extra.el.remove();
        }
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
    // The old sign of the jetty: turned round, fish and a seal drawn in pencil, and close.
    var rv = S.river;
    var art = rv ? rv.art || {} : {};
    if (rv && art.key && T.artUrl([art.key])) {
      var sign = K.inBox(box, art.key, [rv.at[0] - art.size[0] / 4, rv.at[1] - art.size[1] / 4, art.size[0] / 2,
        art.size[1] / 2], 'la-cartel');
      var turned = false;
      target(rv, t('app_lago_secret_river')).onclick = function() {
        T.fx.sound('look');
        if (!turned && art.back && T.artUrl([art.back])) {
          turned = true;
          sign.classList.add('la-gira');
          K.wait(quiet ? 0 : 300).then(function() {
            sign.src = T.artUrl([art.back]);
            sign.classList.remove('la-gira');
            return K.wait(quiet ? 0 : 500);
          }).then(function() {
            return close(art.close, [640, 406]);
          });
        }
        once('secretriver', rv.say);
      };
    }
    // The see-through water flea in the clear pool: close, its heart beating fast.
    var fl = S.flea;
    if (fl) {
      var flea = sheetAt(K, box, fl.sheet, fl.at, 'quieta');
      var cl = fl.close || {};
      if (flea || T.artUrl([cl.key])) {
        target(fl, t('app_lago_secret_flea')).onclick = function() {
          T.fx.sound('look');
          if (flea) {
            flea.play('salta').then(function() {
              flea.play('quieta');
            });
          }
          close(cl.key, cl.size, function(c, k, at) {
            var heart = sheetAt(K, box, cl.heart, [at[0] + cl.at[0] * k, at[1] + cl.at[1] * k], 'late', null, k * 1.2);
            if (heart) {
              heart.el.classList.add('la-corazon');
            }
            return heart;
          });
          once('secretflea', fl.say);
        };
      }
    }
    // The pond skater: a gnat falls and makes rings; the skater feels them and skates straight to it.
    var st = S.strider;
    var skater = st ? sheetAt(K, box, st.sheet, st.at, 'quieto', 'button') : null;
    if (skater) {
      skater.el.classList.add('fo-ser');
      skater.el.style.setProperty('--r', (st.r || 55) + 'px');
      skater.el.setAttribute('aria-label', t('app_lago_secret_strider'));
      var skating = false;
      skater.el.onclick = function() {
        if (skating) {
          return;
        }
        skating = true;
        var g = st.gnat || {};
        var to = g.at || [st.at[0] + 85, st.at[1] + 8];
        var gnat = still(K, box, {key: g.key, size: g.size || [50, 30], anchor: g.anchor}, to, 'la-cae-agua');
        var rings = function() {
          var o = sheetAt(K, box, 'fx.lago.ondas', to, 'ondas', null, 0.25);
          if (o) {
            K.wait(quiet ? 0 : 800).then(function() {
              o.el.remove();
            });
          }
        };
        noise('lago.agua', 'tap');
        rings();
        K.wait(quiet ? 0 : 500).then(function() {
          rings();
          skater.el.classList.add('la-patina');
          skater.at(to[0] - 30, to[1] - 4);
          return skater.play('patina');
        }).then(function() {
          return K.wait(quiet ? 0 : 900);
        }).then(function() {
          if (gnat) {
            gnat.remove();
          }
          once('secretstrider', st.say);
          return K.wait(quiet ? 0 : 1500);
        }).then(function() {
          skater.at(st.at[0], st.at[1]);
          skater.play('quieto');
          skating = false;
        });
      };
    }
    // The stickleback father by his nest of weed: he chases another fish away; between the weeds, eggs.
    var sb = S.stickleback;
    if (sb && sb.nest) {
      still(K, box, sb.nest, sb.nest.at, 'la-nido');
    }
    var fish = sb ? sheetAt(K, box, sb.sheet, sb.fish || sb.at, 'guarda', 'button') : null;
    if (fish) {
      fish.el.classList.add('fo-ser');
      fish.el.style.setProperty('--r', (sb.r || 55) + 'px');
      fish.el.setAttribute('aria-label', t('app_lago_secret_stickleback'));
      var chasing = false;
      fish.el.onclick = function() {
        if (chasing) {
          return;
        }
        chasing = true;
        T.fx.sound('look');
        var O = sb.other || {};
        var other = sheetAt(K, box, O.sheet, [(O.from || [985, 706])[0] - 120, (O.from || [985, 706])[1]], 'nada');
        if (other) {
          other.el.classList.add('la-nada');
        }
        K.wait(quiet ? 0 : 60).then(function() {
          if (other) {
            other.at((O.from || [985, 706])[0], (O.from || [985, 706])[1]);
          }
          return K.wait(quiet ? 0 : 1000);
        }).then(function() {
          return fish.play('echa');
        }).then(function() {
          if (other) {
            other.play('huye');
            other.face(true);
            other.at((O.from || [985, 706])[0] - 300, (O.from || [985, 706])[1] - 20);
          }
          return K.wait(quiet ? 0 : 1000);
        }).then(function() {
          if (other) {
            other.el.remove();
          }
          fish.play('guarda');
          once('secretstickleback', sb.say);
          chasing = false;
        });
      };
    }
    hint(K, box, S);
  }

  /**
   * The hint of the hero's role (§7), the first time on the jetty with the lantern lit: the hero says what they notice,
   * and a ring of light breathes round the secret of their role a moment.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {Object} S The secrets of the Lago, each with its role and hint.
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
   * The second bet (2.8): the same page, with the line where the child left it; then the druid's page, with the flea
   * joined to the little fish alone, and her line, as a bet lost.
   *
   * @param {Object} K
   * @return {Promise}
   */
  function betAgain(K) {
    var bets = data(K).bets || {};
    if (!window.CL || !window.CL.cuaderno) {
      return Promise.resolve();
    }
    var made = scene(K, 'cl-apuesta la-apuesta');
    var stage = made.stage;
    K.inBox(made.box, 'layer.lago-embarcadero.luz', [0, 0, 1440, 810]);
    var marco = document.createElement('div');
    marco.className = 'cl-marco';
    stage.appendChild(marco);
    if (!firstBet.length && K.kept) {
      // Opened again after a reload: the first bet as the server kept it (the blind player did not see his own line).
      firstBet = K.kept('lagbetstart');
    }
    var now = firstBet.slice();
    var book = window.CL.cuaderno(marco, {tipo: 'pulga', dibujos: K.pencil, elegidos: firstBet.slice(), unToque: true,
      textos: words().book, alCambiar: function(l) {
        now = l.slice();
      }});
    K.say(K.betSecond ? K.betSecond(bets.again) : bets.again).then(function() {
      K.subtitle('', '');
    });
    return book.abre().then(function(list) {
      K.note('lagbetend', (list || now)[0] || 'none');
      // On the child's own page: the right one ringed, the stamp, and the druid's own bet said apart.
      return K.betSeen(book, bets.druid).then(function() {
        stage.remove();
      });
    });
  }

  /**
   * The facts the child has won for the postcard of the Lago: a scene done, a mark of the path.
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
   * The postcard of the Lago (2.9): a card for each fact won, then the postcard drawn with the one chosen, the
   * experiment of the web of a corner nearby and the child's name; saved as a picture.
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
    bg.style.backgroundImage = 'url("' + (T.artUrl([data(K).painting || 'scene.lago-embarcadero']) || '') + '")';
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
      K.note('lagsurprise', id);
      choose.hidden = true;
      made.hidden = false;
      var upright = window.innerHeight > window.innerWidth;
      var lit = ((K.state.climb.valley || {}).lit || [])[4];
      window.CL.postal.pinta(canvas, {lugar: 'lago', dato: id, nombre: cfg.firstname || '',
        heroe: hero.nameform === 'm' ? 'chico' : 'chica',
        pintura: String((K.state.creature || {}).paint || '').replace(/^paint-/, ''), color: K.pet().filter, apaisada: !upright,
        capas: lit ? {'luz-5': {caja: lit}} : null, textos: w.card, src: function(name) {
          if (/^dibujo\./.test(name)) {
            return K.pencil(name.slice(7));
          }
          return {valle: T.artUrl(['scene.valle']), 'luz-5': T.artUrl(['scene.valle.luz-5']),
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
      draw(won[0] || 'garza');
    }
  }

  T.lake = {arrive: arrive, passage: passage, lantern: lantern, betAgain: betAgain, postcard: postcard,
    /** The first bet, for the tests (and a page opened again in the middle of the session). */
    bet: function(list) {
      if (list) {
        firstBet = list.slice();
      }
      return firstBet.slice();
    }};
})();
