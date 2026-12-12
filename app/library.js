/**
 * The Library on the path, the second lantern (the kinship): what happens there that is not in a scene, over its
 * paintings, as the climb does it for the Claro (app/climb.js), whose pieces it takes (T.climb.kit). Its data is the
 * `library` block of the climb of the mission; its words, the language strings app_biblio_*.
 *
 * - arrive: the bat that crosses the big room in a zigzag and hangs head down when touched (or at second 5), the owl
 *   that blinks, the druid that comes in; the hook (does the bat go with the owl?) and the first bet in her notebook;
 *   the Embrollo that rolls down the shelves, covers the carved emblems with its signs of wool and piles the plates
 *   under the arch, which it blocks. Then the big room is played (its scene).
 * - passage: won the big room, they cross the arch, without words, to the duel.
 * - lantern: the lantern by the lectern lights; the creature learns to look closer and looks at three beings, a lens
 *   over each; then the two secrets of the room (the woodlouse and the seahorse) and «Seguir».
 * - betAgain: the same page of the notebook, and the druid's own page.
 * - postcard: the postcard of the Library, with the facts won.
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

  /**
   * The block of the Library in the climb of the mission.
   *
   * @param {Object} K The climb's pieces.
   * @return {Object}
   */
  function data(K) {
    return (K.state.climb || {}).library || {};
  }

  /**
   * A sheet of frames in a grid (spr.<name>, its clips in anim.spr.<name>: frame, cols, clips with frames, fps, loop
   * and anchor), on a painting box: placed by the anchor of the clip it plays, and turned to look right.
   *
   * @param {HTMLElement} box
   * @param {string} key spr.<name>.
   * @param {number} k Pixels of the painting per pixel of the sheet.
   * @param {boolean} still
   * @param {string} [tag] button for one that is touched.
   * @return {Object} el, ready (Promise), play(clip) (Promise: its end), at(x, y), face(right), stop().
   */
  function sheet(box, key, k, still, tag) {
    var holder = document.createElement(tag || 'div');
    holder.className = 'bi-hoja';
    if (tag === 'button') {
      holder.type = 'button';
    }
    var cell = document.createElement('span');
    cell.className = 'bi-hoja-cuadro';
    holder.appendChild(cell);
    box.appendChild(holder);
    var meta = null;
    var clip = null;
    var timer = 0;
    var right = false;
    var anchor = function() {
      var a = (clip && clip.ancla) || meta.ancla || [meta.frame[0] / 2, meta.frame[1]];
      return [(right ? meta.frame[0] - a[0] : a[0]) * k, a[1] * k];
    };
    var place = function() {
      var a = anchor();
      cell.style.left = -a[0] + 'px';
      cell.style.top = -a[1] + 'px';
      cell.style.transformOrigin = a[0] + 'px ' + a[1] + 'px';
      cell.style.transform = right ? 'scaleX(-1)' : '';
      holder.style.setProperty('--ax', a[0] + 'px');
      holder.style.setProperty('--ay', a[1] + 'px');
    };
    var show = function(i) {
      var cols = meta.cols || 1;
      cell.style.backgroundPosition = (-(i % cols) * meta.frame[0] * k) + 'px ' + (-Math.floor(i / cols) * meta.frame[1] * k) +
        'px';
    };
    var url = T.artUrl([key]);
    var json = T.artUrl(['anim.' + key]);
    var ready = !url || !json ? Promise.resolve(false) : window.fetch(json, {credentials: 'same-origin'}).then(function(r) {
      return r.json();
    }).then(function(m) {
      meta = m;
      var rows = m.rows || Math.ceil((m.frames || 1) / (m.cols || 1));
      cell.style.width = (m.frame[0] * k) + 'px';
      cell.style.height = (m.frame[1] * k) + 'px';
      cell.style.backgroundImage = 'url("' + url + '")';
      cell.style.backgroundSize = (m.frame[0] * (m.cols || 1) * k) + 'px ' + (m.frame[1] * rows * k) + 'px';
      return true;
    }).catch(function() {
      return false;
    });
    return {
      el: holder,
      ready: ready,
      play: function(name) {
        return ready.then(function(ok) {
          if (!ok) {
            return null;
          }
          clearInterval(timer);
          clip = meta.clips[name] || {frames: [0]};
          place();
          var frames = clip.frames || [0];
          var i = 0;
          show(frames[0]);
          if (still || frames.length < 2) {
            return null;
          }
          return new Promise(function(done) {
            timer = setInterval(function() {
              i++;
              if (i >= frames.length) {
                if (!clip.loop) {
                  clearInterval(timer);
                  done();
                  return;
                }
                i = 0;
              }
              show(frames[i]);
            }, 1000 / (clip.fps || 8));
            if (clip.loop) {
              done();
            }
          });
        });
      },
      at: function(x, y) {
        holder.style.left = x + 'px';
        holder.style.top = y + 'px';
      },
      face: function(r) {
        if (right !== !!r) {
          right = !!r;
          if (meta) {
            place();
          }
        }
      },
      stop: function() {
        clearInterval(timer);
      }
    };
  }

  /**
   * A picture of the packs in a painting box, centred on (x, y), w wide, turned.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {string|string[]} key
   * @param {number[]} c x, y, turn, width (a plate is 4:5).
   * @param {string} cls
   * @return {HTMLImageElement}
   */
  function plate(K, box, key, c, cls) {
    var img = K.inBox(box, key, [c[0] - c[3] / 2, c[1] - c[3] * 0.625, c[3], c[3] * 1.25], cls);
    img.style.transform = 'rotate(' + c[2] + 'deg)';
    return img;
  }

  /**
   * The camera comes close to a point of the painting: the box grows round it, on top of how it covers the screen.
   *
   * @param {HTMLElement} box
   * @param {number[]} a The point, in pixels of the painting.
   * @param {number} s How much bigger.
   * @param {number} ms
   */
  function zoom(box, a, s, ms) {
    var base = box.dataset.base || box.style.transform;
    box.dataset.base = base;
    var round = function(k) {
      return base + ' translate(' + a[0] + 'px,' + a[1] + 'px) scale(' + k + ') translate(' + (-a[0]) + 'px,' + (-a[1]) +
        'px)';
    };
    // From the same list of steps at scale 1, so that the point stays where it is all the way (and not only at the end).
    box.style.transition = 'none';
    box.style.transform = round(1);
    void box.offsetWidth;
    box.style.transition = ms ? 'transform ' + ms + 'ms ease-in-out, opacity 600ms ease ' + Math.max(0, ms - 500) + 'ms' :
      'none';
    box.style.transform = round(s);
  }

  /**
   * The words of the pieces of the Library, from the language strings: the notebook, the facts and the postcard.
   *
   * @return {Object} book, facts ({id: {titulo, dato}}) and card.
   */
  function words() {
    var facts = {};
    ['murcielago', 'ballena', 'sotano', 'atico', 'cochinilla', 'caballito', 'moho'].forEach(function(id) {
      facts[id] = {titulo: t('app_biblio_fact_' + id), dato: t('app_biblio_fact_' + id + '_text')};
    });
    return {book: {murcielago: t('app_biblio_book_bat'), buho: t('app_biblio_book_owl'), raton: t('app_biblio_book_mouse'),
      mariposa: t('app_biblio_book_butterfly'), 'murcielago-druida': t('app_biblio_book_druid'),
      apostado: t('app_claro_book_apostado'), druida: t('app_claro_book_druida'),
      'murcielago-pregunta': t('app_biblio_book_question'), acierto: t('app_climb_bet_stamp_right'), fallo: t('app_climb_bet_stamp_wrong'),
      fallos: t('app_climb_bet_stamp_wrongs')}, facts: facts,
    card: {titulo: t('app_biblio_card_title'), texto: t('app_biblio_card_text'), frase: t('app_claro_card_fact'),
      probar: t('app_claro_card_try'), experimento: t('app_biblio_card_experiment'),
      firma: t('app_claro_card_sign'), etiqueta: t('app_claro_card_label')}};
  }

  /**
   * The arrival, the hook and the first bet, and the room turned upside down (2.1 to 2.3).
   *
   * @param {Object} K
   * @return {Promise} When the room is ready to be played.
   */
  function arrive(K) {
    var L = data(K);
    var still = K.still;
    var stage = document.createElement('div');
    stage.className = 'op-claro bi-sala';
    K.app.appendChild(stage);
    var made = K.paintingBox(stage);
    var box = made.box;
    K.inBox(box, 'scene.biblioteca-estantes', [0, 0, 1440, 810]);
    T.fx.ambient('night', 'biblioteca');
    // The plates on their shelves, as the room was before the Embrollo.
    var jumble = L.jumble || {};
    var plates = (jumble.plates || []).map(function(p) {
      return plate(K, box, ['thing.lamina.' + p[0]], p[1], 'bi-lamina');
    });
    // The owl on the shelf, by the carved one; it blinks every 3 to 6 s.
    var owl = L.owl || {};
    var ok = owl.scale || 0.5;
    var ox = (owl.feet || [492, 157])[0] - (owl.pivot || [57, 181])[0] * ok;
    var oy = (owl.feet || [492, 157])[1] - (owl.pivot || [57, 181])[1] * ok;
    K.inBox(box, 'thing.buho', [ox, oy, (owl.size || [132, 212])[0] * ok, (owl.size || [132, 212])[1] * ok], 'bi-buho');
    var lids = K.inBox(box, 'thing.buho.ojos', [ox + (owl.eyes || [1, 24])[0] * ok, oy + (owl.eyes || [1, 24])[1] * ok,
      (owl.eyesize || [46, 30])[0] * ok, (owl.eyesize || [46, 30])[1] * ok], 'bi-parpados');
    var blinking = 0;
    var blink = function() {
      blinking = setTimeout(function() {
        if (!stage.isConnected) {
          return;
        }
        lids.classList.add('cierra');
        setTimeout(function() {
          lids.classList.remove('cierra');
          blink();
        }, 150);
      }, 3000 + Math.random() * 3000);
    };
    if (!still) {
      blink();
    }
    // The bat: it crosses in a zigzag under the lamp; touched, or at second 5, it hangs from the shelf.
    var b = L.bat || {};
    var route = b.route || [];
    var bat = sheet(box, 'spr.murcielago', 0.5, still, 'button');
    bat.el.classList.add('bi-murcielago');
    bat.el.setAttribute('aria-label', t('app_biblio_bat'));
    var hand = document.createElement('span');
    hand.className = 'cl-pieza op-mano bi-mano';
    hand.innerHTML = K.hand;
    var started = Date.now();
    var flying = 0;
    var where = route[0] ? [route[0][0], route[0][1]] : [1250, 200];
    var fly = function() {
      bat.play('vuela');
      var last = route.length ? route[route.length - 1][2] : 1;
      var step = function() {
        var s = ((Date.now() - started) / 1000) % (last + 0.4);
        var i = 0;
        while (i < route.length - 2 && route[i + 1][2] <= s) {
          i++;
        }
        var a = route[i];
        var c = route[Math.min(route.length - 1, i + 1)];
        var u = Math.max(0, Math.min(1, (s - a[2]) / ((c[2] - a[2]) || 1)));
        var x = a[0] + (c[0] - a[0]) * u;
        var y = a[1] + (c[1] - a[1]) * u - Math.sin(u * Math.PI) * 18;
        bat.face(c[0] > a[0]);
        where = [x, y];
        bat.at(x, y);
        hand.style.left = (x + 20) + 'px';
        hand.style.top = (y + 30) + 'px';
        flying = window.requestAnimationFrame(step);
      };
      step();
    };
    var hung = new Promise(function(done) {
      var stopped = false;
      var stop = function(byTouch) {
        if (stopped) {
          return;
        }
        stopped = true;
        window.cancelAnimationFrame(flying);
        hand.remove();
        if (byTouch) {
          K.note('bibfirst', Math.round((Date.now() - started) / 1000));
          T.fx.sound('tap');
        }
        var to = b.hang || [866, 326];
        // It stops in the air a quarter of a second, flies straight to the shelf and hangs, wrapped in its wings.
        bat.play('frena');
        K.wait(250).then(function() {
          bat.play('vuela');
          bat.face(to[0] > where[0]);
          bat.el.classList.add('bi-recto');
          bat.at(to[0], to[1] + 60);
          return K.wait(600);
        }).then(function() {
          bat.el.classList.remove('bi-recto');
          bat.at(to[0], to[1]);
          return bat.play('se_cuelga');
        }).then(function() {
          bat.play('colgado');
          bat.el.classList.add('bi-balancea');
          bat.el.disabled = true;
          done();
        });
      };
      bat.el.onclick = function() {
        stop(true);
      };
      bat.ready.then(function(ok2) {
        if (!ok2) {
          done();
          return;
        }
        if (still) {
          stop(false);
          return;
        }
        box.appendChild(hand);
        fly();
        T.fx.sound('flutter');
        setTimeout(function() {
          stop(false);
        }, (b.by || 5) * 1000);
      });
    });
    var bet = [];
    var druid = null;
    var pet = null;
    return hung.then(function() {
      // Second 5: the druid comes in with her notebook, and the hero and the creature, which looks at the bat and
      // then at the owl.
      druid = K.figure(box, 'cl-pieza cl-druida bi-entra', 'figure.druida-mayor');
      var d = L.druid || [1010, 784];
      druid.style.left = (d[0] - 60) + 'px';
      druid.style.top = (d[1] - 170) + 'px';
      druid.style.height = '170px';
      var heroPic = K.heroPicture();
      if (heroPic) {
        var hero = document.createElement('img');
        hero.className = 'cl-pieza bi-heroe bi-entra';
        hero.alt = '';
        hero.src = heroPic;
        var h = L.hero || [760, 790];
        // As tall as the hero stands in the scenes in 3D of the place: the still of its model fills nine tenths of
        // its picture.
        // Never so near the left edge that a squarer screen cuts it.
        hero.style.left = (Math.max(h[0], 165) - 93) + 'px';
        hero.style.top = (h[1] - 216) + 'px';
        hero.style.height = '216px';
        box.appendChild(hero);
      }
      var c = L.creature || [880, 790];
      pet = K.inBox(box, K.pet().keys, [c[0] - 50, c[1] - 100, 100, 100], 'bi-criatura bi-entra');
      pet.style.filter = K.pet().filter;
      T.fx.sound('steps');
      return K.wait(900);
    }).then(function() {
      pet.classList.add('bi-ladea');
      return K.chain([K.bridge('library')].concat((L.hook || {}).say || []));
    }).then(function() {
      // The first bet: the bat in the middle, the owl, the mouse and the butterfly around it; one is chosen.
      if (!window.CL || !window.CL.cuaderno) {
        return null;
      }
      var marco = document.createElement('div');
      marco.className = 'cl-marco';
      stage.appendChild(marco);
      var book = window.CL.cuaderno(marco, {tipo: 'murcielago', dibujos: K.pencil, elegidos: [], textos: words().book,
        alCambiar: function(list) {
          bet = list.slice();
        }});
      var stop = function() {
        return null;
      };
      K.chain((L.bet || {}).say).then(function() {
        if (!bet.length) {
          stop = K.nudge((L.bet || {}).again);
        }
      });
      return book.abre().then(function(list) {
        stop();
        firstBet = (list || bet).slice();
        K.note('bibbetstart', firstBet[0] || 'none');
        book.cierra();
        marco.remove();
      });
    }).then(function() {
      return upsideDown(K, box, plates);
    }).then(function() {
      clearTimeout(blinking);
      bat.stop();
      stage.remove();
    });
  }

  /**
   * The room turned upside down (2.3): the Embrollo rolls down the shelves; on each carved emblem it passes, a sign of
   * wool drops; the plates jump from their shelves to a pile under the arch; then the camera goes to the arch.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   * @param {HTMLElement[]} plates
   * @return {Promise}
   */
  function upsideDown(K, box, plates) {
    var J = data(K).jumble || {};
    var still = K.still;
    var path = J.roll || [];
    var ball = K.figure(box, 'cl-pieza bi-rueda', 'figure.embrollo');
    var signs = (J.signs || []).map(function(s) {
      var img = K.inBox(box, s[0], [s[1], s[2], s[3], s[4]], 'bi-letrero');
      return {img: img, x: s[1] + s[3] / 2, y: s[2] + s[4] / 2, down: false};
    });
    var rolled = new Promise(function(done) {
      if (still || path.length < 2) {
        signs.forEach(function(s) {
          s.img.classList.add('puesto');
        });
        done();
        return;
      }
      var ms = 3600;
      var t0 = 0;
      var each = path.map(function(p, i) {
        return i ? Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0;
      });
      var total = each.reduce(function(a, x) {
        return a + x;
      }, 0) || 1;
      window.requestAnimationFrame(function step(now) {
        t0 = t0 || now;
        var s = Math.min(1, (now - t0) / ms) * total;
        var i = 1;
        while (i < path.length - 1 && s > each[i]) {
          s -= each[i];
          i++;
        }
        var u = Math.min(1, s / (each[i] || 1));
        var x = path[i - 1][0] + (path[i][0] - path[i - 1][0]) * u;
        var y = path[i - 1][1] + (path[i][1] - path[i - 1][1]) * u;
        ball.style.left = (x - 45) + 'px';
        ball.style.top = (y - 80) + 'px';
        signs.forEach(function(sg) {
          if (!sg.down && Math.hypot(sg.x - x, sg.y - y) < 120) {
            sg.down = true;
            sg.img.classList.add('puesto');
            T.fx.sound('tap');
          }
        });
        if (now - t0 < ms) {
          window.requestAnimationFrame(step);
        } else {
          done();
        }
      });
    });
    // The plates jump to the pile, one after the other, while it rolls.
    (J.plates || []).forEach(function(p, i) {
      var img = plates[i];
      if (!img) {
        return;
      }
      setTimeout(function() {
        var to = p[2];
        img.classList.add('vuela');
        img.style.left = (to[0] - to[3] / 2) + 'px';
        img.style.top = (to[1] - to[3] * 0.625) + 'px';
        img.style.width = to[3] + 'px';
        img.style.height = (to[3] * 1.25) + 'px';
        img.style.transform = 'rotate(' + to[2] + 'deg)';
      }, still ? 0 : 400 + i * 230);
    });
    return Promise.all([rolled, K.chain(J.say)]).then(function() {
      signs.forEach(function(s) {
        s.img.classList.add('puesto');
      });
      ball.classList.add('bi-tropieza');
      // The camera to the arch, blocked by the pile.
      zoom(box, J.arch || [1160, 560], 1.5, still ? 0 : 1200);
      return K.wait(1300);
    }).then(function() {
      return K.chain(J.blocked);
    }).then(function() {
      return K.wait(300);
    });
  }

  /**
   * The passage (2.5): the room in order, the arch free; they go through it, without words, and the painting fades.
   *
   * @param {Object} K
   * @return {Promise}
   */
  function passage(K) {
    var J = data(K).jumble || {};
    var stage = document.createElement('div');
    stage.className = 'op-claro bi-pasillo';
    K.app.appendChild(stage);
    var box = K.paintingBox(stage).box;
    K.inBox(box, 'scene.biblioteca-estantes', [0, 0, 1440, 810]);
    K.inBox(box, 'layer.biblioteca-estantes.laminas', [0, 0, 1440, 810]);
    var a = J.arch || [1160, 560];
    T.fx.sound('steps');
    void box.offsetWidth;
    zoom(box, a, 3.2, K.still ? 0 : 1800);
    box.style.opacity = '0';
    return K.wait(2000).then(function() {
      stage.remove();
    });
  }

  /**
   * The lantern of the Library (2.7): the light, the creature that grows and looks closer, three lenses; then the two
   * secrets of the room and «Seguir». The server lights it (its gems, the verb).
   *
   * @param {Object} K
   * @return {Promise} When «Seguir» is touched.
   */
  function lantern(K) {
    var L = data(K);
    var says = L.lantern || {};
    var still = K.still;
    var stage = document.createElement('div');
    stage.className = 'op-claro bi-atril';
    K.app.appendChild(stage);
    var box = K.paintingBox(stage).box;
    K.inBox(box, 'scene.biblioteca', [0, 0, 1440, 810]);
    var flags = K.state.flags || [];
    K.inBox(box, 'layer.biblioteca.linterna', [0, 0, 1440, 810]);
    var light = K.inBox(box, 'layer.biblioteca.luz', [0, 0, 1440, 810], 'cl-luz');
    // Lost the duel, it lights with its two knots, over the light.
    if (flags.indexOf('biblioteca.nudos') >= 0) {
      ['layer.biblioteca.nudo.2', 'layer.biblioteca.nudo.1'].forEach(function(key) {
        if (T.artUrl([key])) {
          K.inBox(box, key, [0, 0, 1440, 810], 'cl-nudo');
        }
      });
    }
    // The beings the creature looks at: the owl on the railing, the bat hanging from the ladder, the lizard by the lectern.
    var beings = (says.look || []).map(function(s) {
      var r = [s.place[0] - s.size / 2, s.place[1] - s.size, s.size, s.size];
      if (s.hang) {
        var bat = sheet(box, s.art, 0.5, true);
        bat.play('colgado');
        bat.at(s.place[0], s.place[1]);
        return bat.el;
      }
      return K.inBox(box, s.art, r, 'bi-ser');
    });
    var c = says.creature || [900, 770];
    var pet = K.inBox(box, K.pet().keys, [c[0] - 70, c[1] - 140, 140, 140], 'bi-criatura');
    pet.style.filter = K.pet().filter;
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
      // The light comes down to the creature: it grows a little and its eyes open like two lenses.
      var eyes = T.artUrl(K.pet('lupa').keys.slice(0, 1));
      if (eyes) {
        pet.src = eyes;
      }
      pet.classList.add('bi-mira');
      T.fx.sound('chime');
      return K.wait(700);
    }).then(function() {
      return K.chain(says.say);
    }).then(function() {
      var lenses = [];
      return (says.look || []).reduce(function(p, s) {
        return p.then(function() {
          var lens = window.CL && window.CL.lupa ? window.CL.lupa(box, {x: s.place[0], y: s.place[1] - (s.hang ? 0 : s.size),
            dibujo: s.drawing, palabra: s.word, texto: s.text, lado: 130, ruta: function(name) {
              return T.artUrl(['ui.lupa.' + name]) || '';
            }}) : null;
          if (lens) {
            lens.sale();
            lenses.push(lens);
          }
          T.fx.sound('look');
          return K.wait(1600);
        });
      }, Promise.resolve()).then(function() {
        // Seen the three, the lenses go: the room is the child's for a while.
        return K.wait(1400);
      }).then(function() {
        lenses.forEach(function(l) {
          l.quita();
        });
      });
    }).then(function() {
      secrets(K, box);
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
      beings.length = 0;
      stage.remove();
    });
  }

  /**
   * The two secrets of the room of the lectern (§7), each once, for what the child does: the woodlouse that crosses
   * the rug (touched, it rolls up; the creature looks closer; the crab's plate beside it) and the seahorse in its
   * tank (three touches in a row: it hides twice behind the weed, and the third time the father lets out a cloud of
   * young). No gems, no counter.
   *
   * @param {Object} K
   * @param {HTMLElement} box
   */
  function secrets(K, box) {
    var S = data(K).secrets || {};
    var still = K.still;
    var lensOf = function(x, y, key, word) {
      if (!window.CL || !window.CL.lupa) {
        return null;
      }
      var l = window.CL.lupa(box, {x: x, y: y, dibujo: key, palabra: word || '', lado: 140, ruta: function(name) {
        return T.artUrl([name]) || '';
      }});
      l.sale();
      return l;
    };
    // The woodlouse, slowly across the rug.
    var bug = S.bug || {};
    var from = bug.from || [478, 792];
    var to = bug.to || [724, 684];
    var louse = sheet(box, 'spr.cochinilla', 0.5, still, 'button');
    louse.el.classList.add('bi-cochinilla');
    louse.el.setAttribute('aria-label', t('app_biblio_bug'));
    louse.face(to[0] > from[0]);
    louse.at(from[0], from[1]);
    var walking = 0;
    var at = 0;
    var span = Math.hypot(to[0] - from[0], to[1] - from[1]);
    var walk = function() {
      louse.play('anda');
      var last = Date.now();
      var step = function() {
        var now = Date.now();
        at = Math.min(span, at + (bug.speed || 14) * (now - last) / 1000);
        last = now;
        louse.at(from[0] + (to[0] - from[0]) * at / span, from[1] + (to[1] - from[1]) * at / span);
        if (at < span) {
          walking = window.requestAnimationFrame(step);
        } else {
          louse.play('bola');
        }
      };
      step();
    };
    if (!still) {
      walk();
    }
    var bugDone = false;
    louse.el.onclick = function() {
      window.cancelAnimationFrame(walking);
      louse.play('se_enrolla').then(function() {
        louse.play('bola');
      });
      T.fx.sound('tap');
      if (bugDone) {
        return;
      }
      bugDone = true;
      var x = parseFloat(louse.el.style.left);
      var y = parseFloat(louse.el.style.top);
      var crab = K.inBox(box, 'thing.lamina.cangrejo', [x + 80, y - 230, 96, 120], 'bi-lamina bi-cangrejo');
      var lens = lensOf(x, y - 40, 'being.cochinilla');
      T.fx.sound('look');
      K.note('secretbug', 'yes');
      K.say(bug.say).then(function() {
        return K.wait(2500);
      }).then(function() {
        if (lens) {
          lens.quita();
        }
        crab.remove();
        if (!still) {
          walk();
        }
      });
    };
    // The tank with the seahorse, on the shelf of the gallery.
    var sea = S.seahorse || {};
    var k = sea.scale || 0.5;
    var size = sea.size || [300, 239];
    var feet = sea.feet || [110, 157];
    var tank = document.createElement('button');
    tank.type = 'button';
    tank.className = 'cl-pieza bi-pecera';
    tank.setAttribute('aria-label', t('app_biblio_tank'));
    var left = feet[0] - size[0] * k / 2;
    var top = feet[1] - size[1] * k;
    tank.style.left = left + 'px';
    tank.style.top = top + 'px';
    tank.style.width = (size[0] * k) + 'px';
    tank.style.height = (size[1] * k) + 'px';
    tank.innerHTML = '<img class="bi-pecera-fondo" alt="" src="' + esc(T.artUrl(['thing.pecera']) || '') + '">' +
      '<span class="bi-agua"></span><img class="bi-pecera-alga" alt="" src="' + esc(T.artUrl(['thing.pecera.alga']) || '') +
      '">';
    box.appendChild(tank);
    var water = tank.querySelector('.bi-agua');
    var w = sea.water || [12, 170];
    water.style.top = (w[0] * k) + 'px';
    water.style.height = ((w[1] - w[0]) * k) + 'px';
    var horse = sheet(water, 'spr.caballito', k, still);
    var spot = function(p) {
      horse.at(p[0] * k, p[1] * k - w[0] * k);
    };
    spot(sea.seen || [90, 47]);
    horse.play('nada');
    // It is above the weed's layer in the DOM order: the weed goes on top.
    tank.appendChild(tank.querySelector('.bi-pecera-alga'));
    var taps = 0;
    var lastTap = 0;
    var seaDone = false;
    tank.onclick = function() {
      var now = Date.now();
      taps = now - lastTap < 3000 ? taps + 1 : 1;
      lastTap = now;
      if (!T.fx.sound('bubble')) {
        T.fx.sound('tap');
      }
      if (taps < 3 || seaDone) {
        // It hides behind the weed, and comes back.
        horse.el.classList.add('bi-se-mueve');
        spot(sea.hidden || [222, 59]);
        setTimeout(function() {
          spot(sea.seen || [90, 47]);
        }, still ? 0 : 1600);
        return;
      }
      seaDone = true;
      taps = 0;
      spot(sea.seen || [90, 47]);
      horse.play('suelta');
      var young = sheet(water, 'fx.caballito.crias', k * 0.8, still);
      young.el.classList.add('bi-crias');
      var pouch = (sea.pouch || [])[2] || [75, 38];
      var hx = parseFloat(horse.el.style.left) + (pouch[0] - 64) * k;
      var hy = parseFloat(horse.el.style.top) + (pouch[1] - 8) * k;
      young.ready.then(function() {
        young.at(hx, hy);
        return young.play('crias');
      });
      K.note('secretseahorse', 'yes');
      K.say(sea.say).then(function() {
        return K.wait(1500);
      }).then(function() {
        young.el.remove();
        horse.play('nada');
      });
    };
  }

  /**
   * The second bet (2.8): the same page, with the line where the child left it; then the druid's page, with the bat
   * joined to the owl, and her line, as a bet lost.
   *
   * @param {Object} K
   * @return {Promise}
   */
  function betAgain(K) {
    var bets = data(K).bets || {};
    if (!window.CL || !window.CL.cuaderno) {
      return Promise.resolve();
    }
    var stage = document.createElement('div');
    stage.className = 'op-claro cl-apuesta bi-apuesta';
    K.app.appendChild(stage);
    var box = K.paintingBox(stage).box;
    K.inBox(box, 'scene.biblioteca', [0, 0, 1440, 810]);
    K.inBox(box, 'layer.biblioteca.luz', [0, 0, 1440, 810]);
    var marco = document.createElement('div');
    marco.className = 'cl-marco';
    stage.appendChild(marco);
    if (!firstBet.length && K.kept) {
      // Opened again after a reload: the first bet as the server kept it (the blind player did not see his own line).
      firstBet = K.kept('bibbetstart');
    }
    var now = firstBet.slice();
    var book = window.CL.cuaderno(marco, {tipo: 'murcielago', dibujos: K.pencil, elegidos: firstBet.slice(), unToque: true,
      textos: words().book, alCambiar: function(l) {
        now = l.slice();
      }});
    K.say(K.betSecond ? K.betSecond(bets.again) : bets.again).then(function() {
      K.subtitle('', '');
    });
    return book.abre().then(function(list) {
      K.note('bibbetend', (list || now)[0] || 'none');
      // On the child's own page: the right one ringed, the stamp, and the druid's own bet said apart.
      return K.betSeen(book, bets.druid).then(function() {
        stage.remove();
      });
    });
  }

  /**
   * The facts the child has won for the postcard of the Library: a scene done, a mark of the path.
   *
   * @param {Object} K
   * @return {string[]}
   */
  function factsWon(K) {
    var facts = (data(K).postcard || {}).facts || {};
    var st = K.state;
    var data2 = (window.CL && window.CL.postal && window.CL.postal.datos) || {};
    return Object.keys(facts).filter(function(id) {
      return data2[id] && [].concat(facts[id].when || []).some(function(w) {
        return (st.marks || []).indexOf(w) >= 0 || st.scenes.some(function(s) {
          return s.code === w && s.done;
        });
      });
    });
  }

  /**
   * The postcard of the Library (2.9): a card for each fact won, then the postcard drawn with the one chosen, the
   * experiment of the stone that is lifted and the child's name; saved as a picture.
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
    bg.style.backgroundImage = 'url("' + (T.artUrl(['scene.biblioteca']) || '') + '")';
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
      K.note('bibsurprise', id);
      choose.hidden = true;
      made.hidden = false;
      var upright = window.innerHeight > window.innerWidth;
      var lit = ((K.state.climb.valley || {}).lit || [])[1];
      window.CL.postal.pinta(canvas, {lugar: 'biblioteca', dato: id, nombre: cfg.firstname || '',
        heroe: hero.nameform === 'm' ? 'chico' : 'chica',
        pintura: String((K.state.creature || {}).paint || '').replace(/^paint-/, ''), color: K.pet().filter, apaisada: !upright,
        capas: lit ? {'luz-2': {caja: lit}} : null, textos: w.card, src: function(name) {
          if (/^dibujo\./.test(name)) {
            return K.pencil(name.slice(7));
          }
          return {valle: T.artUrl(['scene.valle']), 'luz-2': T.artUrl(['scene.valle.luz-2']),
            'criatura-mira': K.pet('lupa').url, criatura: K.pet('sniff').url,
            escarabajo: T.artUrl(['being.escarabajo', 'shelf.being.escarabajo']), heroe: K.heroPicture()}[name] || '';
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
      draw(won[0] || 'murcielago');
    }
  }

  T.library = {arrive: arrive, passage: passage, lantern: lantern, betAgain: betAgain, postcard: postcard,
    /** The pieces another place of the path takes (app/forest.js): a sheet of frames and the camera that comes close. */
    sheet: sheet, zoom: zoom,
    /** The first bet, for the tests (and a page opened again in the middle of the session). */
    bet: function(list) {
      if (list) {
        firstBet = list.slice();
      }
      return firstBet.slice();
    }};
})();
