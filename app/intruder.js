/**
 * The close look of the duel «El impostor» (the node `duel` with `intruder`): the showcase the Embrollo talks about comes
 * from its place in the gallery to the front, big, with the plates of its three beings. A plate touched that is family
 * only trembles; the intruder's plate jumps to the front and grows, its being moves in it, and the creature's two lenses
 * come out of it (lupa.js): how it moves, which is the Embrollo's lie, and its trait. The right lens makes the world
 * answer (the bat's fur and its young, the dolphin that comes up to breathe and its calf that drinks milk, the spider's
 * eight legs counted in pencil next to the ant's six).
 *
 * It is drawn over the place in pixels of the painting (1440 × 810), wherever the camera of the place is; the thread, the
 * lantern and the Embrollo stay in the place (app/adventure.js), which keeps the rules and the events. Its pictures come
 * from the art packs by key; the lenses' drawings are ui.lupa.<name>.
 *
 *   var cu = T.intruder.open({host, canvas, camera, still, showcase, plates, lenses, intruder, onpick, ontouch});
 *   cu.tremble(being); cu.lift(); cu.choose(key); cu.again(); cu.shine(); cu.answer().then(…); cu.close().then(…);
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function() {
  'use strict';

  var T = window.Tesape;
  var cfg = window.TESAPE_CONFIG || {};
  var W = 1440;
  var H = 810;
  var loaded = null;

  /**
   * A file of the client, loaded once: a script or a sheet of styles.
   *
   * @param {string} path Under app/.
   * @return {Promise}
   */
  function file(path) {
    var base = (cfg.wwwroot || '') + '/local/oksigeniatesape/app/';
    var v = '?v=' + (cfg.version || 0);
    return new Promise(function(resolve) {
      if (/\.css$/.test(path)) {
        if (!document.querySelector('link[data-intruder="' + path + '"]')) {
          var css = document.createElement('link');
          css.rel = 'stylesheet';
          css.href = base + path + v;
          css.setAttribute('data-intruder', path);
          document.head.appendChild(css);
        }
        resolve();
        return;
      }
      var s = document.createElement('script');
      s.src = base + path + v;
      s.onload = s.onerror = function() {
        s.remove();
        resolve();
      };
      document.head.appendChild(s);
    });
  }

  /**
   * Waits a while (nothing with less movement).
   *
   * @param {number} ms
   * @param {boolean} still
   * @return {Promise}
   */
  function wait(ms, still) {
    return new Promise(function(done) {
      setTimeout(done, still ? 0 : ms);
    });
  }

  /**
   * A picture of the packs, the first key that a pack has.
   *
   * @param {string|string[]} keys
   * @return {string}
   */
  function art(keys) {
    return (T.artUrl && T.artUrl([].concat(keys))) || '';
  }

  /**
   * An element with its class.
   *
   * @param {string} tag
   * @param {string} cls
   * @param {HTMLElement} [into]
   * @return {HTMLElement}
   */
  function el(tag, cls, into) {
    var e = document.createElement(tag);
    e.className = cls;
    if (into) {
      into.appendChild(e);
    }
    return e;
  }

  T.intruder = {
    /**
     * What the close look needs, once: the lenses of the Library and their styles. The climb has them already.
     *
     * @return {Promise}
     */
    load: function() {
      if (!loaded) {
        file('intruder.css');
        loaded = Promise.all([window.CL && window.CL.lupa ? null : file('claro/lupa.js'),
          document.querySelector('link[href*="claro/biblioteca.css"]') ? null : file('claro/biblioteca.css')]);
      }
      return loaded;
    },

    /**
     * Opens the close look of a showcase.
     *
     * @param {Object} o host (the layer of the moment over the canvas), canvas and camera (of the place), still,
     *     showcase {key, size, glass {key, at}, feet, scale}, plates [{being, box [x, y, w, h], name}], intruder (its being),
     *     lifted (its picture when it jumps: key or keys), answer {frames [[key, ms]…] | legs {tips, centre, family
     *     {being, tips, centre}}, to}, lenses [{key, drawing, word, text}] (in the order they come out), onpick(being),
     *     ontouch(key).
     * @return {Object}
     */
    open: function(o) {
      var still = !!o.still;
      var lienzo = el('div', 'int-lienzo');
      lienzo.setAttribute('role', 'group');
      lienzo.setAttribute('aria-label', o.label || '');
      if (still) {
        // The pieces of the lenses read less movement from here too.
        lienzo.setAttribute('data-movimiento', 'menos');
      }
      o.host.appendChild(lienzo);
      el('div', 'int-velo', lienzo);
      var size = o.showcase.size || [609, 523];
      var narrow = false;
      // The showcase, at its place in the gallery and then at the front: its picture, its plates, its glass over them.
      var box = el('div', 'int-vitrina', lienzo);
      box.style.width = size[0] + 'px';
      box.style.height = size[1] + 'px';
      var pic = el('img', 'int-vitrina-dibujo', box);
      pic.alt = '';
      pic.src = art(o.showcase.key);
      var plates = {};
      (o.plates || []).forEach(function(p) {
        var b = el('button', 'int-lamina', box);
        b.type = 'button';
        b.setAttribute('aria-label', p.name || p.being);
        b.style.left = p.box[0] + 'px';
        b.style.top = p.box[1] + 'px';
        b.style.width = p.box[2] + 'px';
        b.style.height = p.box[3] + 'px';
        b.innerHTML = '<img alt="" src="' + art(['thing.lamina.' + p.being]) + '">';
        b.onclick = function() {
          if (o.onpick && !lienzo.classList.contains('quieta')) {
            o.onpick(p.being);
          }
        };
        plates[p.being] = b;
      });
      var glass = o.showcase.glass || {};
      if (glass.key && art(glass.key)) {
        var g = el('img', 'int-cristal', box);
        g.alt = '';
        g.src = art(glass.key);
        g.style.left = (glass.at || [0, 0])[0] + 'px';
        g.style.top = (glass.at || [0, 0])[1] + 'px';
      }
      // Where the camera of the place is: the layer goes over the canvas as the painting does.
      var camera = o.camera;
      var frame = 0;
      var view = {x: 0, y: 0, width: W, height: H};
      var place = function() {
        var r = o.canvas.getBoundingClientRect();
        var k = r.width / (o.canvas.width || W) * (camera ? camera.zoom : 1);
        view = camera ? camera.worldView : view;
        lienzo.style.transform = 'translate(' + (r.left - view.x * k) + 'px,' + (r.top - view.y * k) + 'px) scale(' + k +
          ')';
        frame = window.requestAnimationFrame(place);
      };
      place();
      // The front: on a wide screen at the left of the lantern, which stays in sight with the thread; on a narrow one,
      // in the middle of what is seen.
      var front = function() {
        narrow = view.width < 1000;
        var s = narrow ? Math.min(0.9, (view.width - 24) / size[0]) : 0.9;
        // On a wide screen, at the left of what is seen, with room for the lens on its left (a 4:3 screen shows less
        // of the painting, from further right).
        var cx = narrow ? view.x + view.width / 2 : view.x + Math.max(474 - view.x, 395);
        return {x: cx - size[0] * s / 2, y: narrow ? 150 : 140, s: s, cx: cx};
      };
      var at = function(p) {
        box.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px) scale(' + p.s + ')';
      };
      var feet = o.showcase.feet || [W / 2, H / 2];
      var small = o.showcase.scale || 0.17;
      at({x: feet[0] - size[0] * small / 2, y: feet[1] - size[1] * small, s: small});
      void box.offsetWidth;
      var spot = front();
      lienzo.classList.toggle('estrecha', narrow);
      at(spot);
      lienzo.classList.add('abierta');

      // The plate that jumps: a card of the notebook with the being moving in it, over the showcase.
      var card = null;
      var shown = null;
      var pair = null;
      var cardAt = null;
      var lift = function() {
        if (card) {
          return;
        }
        var from = plates[o.intruder];
        var r = from ? from.getBoundingClientRect() : null;
        var l = lienzo.getBoundingClientRect();
        var k = l.width / W;
        spot = front();
        var wide = narrow ? Math.min(300, view.width - 60) : 330;
        cardAt = {x: spot.cx, y: narrow ? 395 : 360, w: wide, h: Math.round(wide * 0.94)};
        card = el('div', 'int-alzada', lienzo);
        card.style.left = (cardAt.x - cardAt.w / 2) + 'px';
        card.style.top = (cardAt.y - cardAt.h / 2) + 'px';
        card.style.width = cardAt.w + 'px';
        card.style.height = cardAt.h + 'px';
        shown = el('div', 'int-ser', card);
        shown.innerHTML = '<img alt="" src="' + art([].concat(o.lifted || [], 'being.' + o.intruder, 'shelf.being.' +
          o.intruder, 'thing.lamina.' + o.intruder)) + '">';
        if (r && k && !still) {
          // From the plate in the showcase: it jumps from there.
          var dx = (r.left + r.width / 2 - l.left) / k - cardAt.x;
          var dy = (r.top + r.height / 2 - l.top) / k - cardAt.y;
          card.style.setProperty('--dx', dx + 'px');
          card.style.setProperty('--dy', dy + 'px');
          card.style.setProperty('--s', (r.width / k / cardAt.w).toFixed(3));
        }
        if (from) {
          from.classList.add('alzada');
        }
        void card.offsetWidth;
        lienzo.classList.add('con-alzada');
        card.classList.add('fuera');
        if (window.CL && window.CL.lupa && window.CL.lupa.par) {
          var gap = narrow ? 0 : view.width < 1300 ? 300 : 330;
          pair = window.CL.lupa.par(lienzo, {x: cardAt.x, y: cardAt.y - 20, aparte: gap, lado: narrow ? 130 : 150,
            sitios: narrow ? [[cardAt.x, cardAt.y - cardAt.h / 2 - 110], [cardAt.x, cardAt.y + cardAt.h / 2 + 90]] : null,
            ruta: function(name) {
              return art(['ui.lupa.' + name]);
            },
            burbujas: (o.lenses || []).map(function(b) {
              return {clave: b.key, dibujo: b.drawing, palabra: b.word, texto: b.text};
            }),
            alToque: function(key) {
              if (o.ontouch && !lienzo.classList.contains('quieta')) {
                o.ontouch(key);
              }
            }});
          setTimeout(function() {
            if (pair) {
              pair.sale();
            }
          }, still ? 0 : 380);
        }
      };

      return {
        /** A plate of the family touched: it trembles, and nothing more. */
        tremble: function(being) {
          var b = plates[being];
          if (b) {
            b.classList.remove('tiembla');
            void b.offsetWidth;
            b.classList.add('tiembla');
          }
        },
        lift: lift,
        /** A lens touched: it grows a moment and stays; the other fades. */
        choose: function(key) {
          if (pair) {
            pair.elige(key);
          }
        },
        /** After a knot, the two lenses again, to touch the other one. */
        again: function() {
          if (pair) {
            pair.quita();
            pair.sale();
          }
        },
        /** The rematch: the intruder shines in its showcase, and its trait once its lenses are out. */
        shine: function(key) {
          if (plates[o.intruder]) {
            plates[o.intruder].classList.add('brilla');
          }
          var b = key && pair && pair.boton(key);
          if (b) {
            b.classList.add('brilla');
          }
        },
        /** Nothing can be touched (while the place answers). */
        hold: function(on) {
          lienzo.classList.toggle('quieta', !!on);
        },
        /**
         * What the world shows with the right lens: the frames of the being, or its legs counted next to its family's.
         *
         * @return {Promise}
         */
        answer: function() {
          var a = o.answer || {};
          if (!card) {
            return Promise.resolve();
          }
          card.classList.add('responde');
          if (a.frames) {
            return a.frames.reduce(function(p, f) {
              return p.then(function() {
                var im = shown.querySelector('img');
                var url = art(f[0]);
                if (!url) {
                  return wait(f[1], still);
                }
                var next = new Image();
                next.alt = '';
                next.src = url;
                next.className = 'nueva';
                shown.appendChild(next);
                void next.offsetWidth;
                next.classList.add('vista');
                return wait(still ? 0 : 260, still).then(function() {
                  if (im) {
                    im.remove();
                  }
                  next.className = '';
                  return wait(f[1], still);
                });
              });
            }, Promise.resolve());
          }
          if (a.legs && window.CL && window.CL.lapiz) {
            // The tips of the legs are in pixels of the drawing (512 × 512), which fills the square of the card.
            var square = function(c) {
              var img = c.querySelector('.int-ser');
              var side = img ? img.offsetWidth : cardAt.w;
              // The square is centred in the card by a transform, which offsetLeft does not count.
              var left = parseFloat(c.style.left) + (img ? img.offsetLeft - side / 2 : 0);
              var top = parseFloat(c.style.top) + (img ? img.offsetTop - img.offsetHeight / 2 : 0);
              return function(p) {
                return [left + p[0] / 512 * side, top + p[1] / 512 * side];
              };
            };
            var on = square(card);
            // The lenses step aside: the pencil counts on the card, and the ant comes under it.
            if (pair) {
              pair.quita();
            }
            var count = window.CL.lapiz.cuenta(lienzo, {centro: on(a.legs.centre || [256, 256]), puntas: a.legs.tips.map(on),
              fuera: 26, texto: a.legs.text || ''});
            var fam = a.legs.family;
            return count.then(function() {
              if (!fam) {
                return null;
              }
              var other = el('div', 'int-alzada int-familia', lienzo);
              var w = narrow ? 170 : 220;
              other.style.width = w + 'px';
              other.style.height = Math.round(w * 0.94) + 'px';
              other.style.left = (cardAt.x - w / 2 + (narrow ? 0 : 90)) + 'px';
              other.style.top = (cardAt.y + cardAt.h / 2 + 16) + 'px';
              other.innerHTML = '<div class="int-ser"><img alt="" src="' + art(['being.' + fam.being, 'shelf.being.' +
                fam.being]) + '"></div>';
              void other.offsetWidth;
              other.classList.add('fuera');
              return wait(400, still).then(function() {
                var on2 = square(other);
                return window.CL.lapiz.cuenta(lienzo, {centro: on2(fam.centre || [256, 256]), puntas: fam.tips.map(on2),
                  fuera: 18, texto: fam.text || ''});
              });
            }).then(function() {
              return wait(1400, still);
            }).then(function() {
              // And it goes to weave in its corner.
              if (a.legs.away) {
                card.classList.add('se-va');
              }
              return wait(700, still);
            });
          }
          return wait(1200, still);
        },
        /**
         * Closes the look: the showcase goes back to its place in the gallery.
         *
         * @return {Promise}
         */
        close: function() {
          lienzo.classList.add('quieta');
          lienzo.classList.remove('abierta');
          lienzo.classList.add('cerrando');
          return wait(still ? 0 : 420, still).then(function() {
            window.cancelAnimationFrame(frame);
            lienzo.remove();
          });
        },
        element: lienzo
      };
    }
  };
})();
