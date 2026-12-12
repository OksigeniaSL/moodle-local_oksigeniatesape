/**
 * «Estantes revueltos», the game of the node `shelf`: drop each being of the Embrollo's sack next to its kin; two of a
 * class fuse into its card and two cards of the same big group into its book, until the room of the library is in order.
 * The game lives in app/shelf/ and is loaded the first time it opens: the rules (shelfsim.js, the same the server plays
 * again), its interface, the sound and the game (game.js).
 *
 * It opens in the moment of a place, as «Hoja a hoja» does (app/grow.js): the engine of the place is lent to it and given
 * back as it was. Its pictures, voices and sounds come from the art packs of the site by key, its words from the language
 * strings (app_shelf_*), and its seed and the memory of the character from the server (get_scene): each play that ends
 * goes out as an event of the node, and the server says whether it was won.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function() {
  'use strict';

  var T = window.Tesape;
  var cfg = window.TESAPE_CONFIG;

  /**
   * @var {Object} Who says each line of the game: d, the druid; e, the Embrollo (its text is app_shelf_say_<key>). The
   *     names of the beings that fool and of the classes and groups are in the keys.
   */
  var SAYS = {inicioe: 'e', iniciod: 'd', mira: 'd', nofunden: 'd', aficha: 'd', trampa: 'e', auto: 'e', autonada: 'e', autoanda: 'e',
    nudo: 'e', nudoaviso: 'd', dos_vert: 'd', dos_inv: 'd', sujeta: 'd', ayuda: 'd', gana: 'd', pierdelleno: 'd',
    pierdevacio: 'd', react_toma: 'd', react_cadena: 'd', react_bienvisto: 'd', react_menudafila: 'd', libro_vert: 'd',
    libro_inv: 'd', clase_mam: 'd', clase_ave: 'd', clase_pez: 'd', clase_anf: 'd', clase_rep: 'd', clase_ins: 'd',
    clase_ara: 'd', clase_mol: 'd', clase_cru: 'd', clase_gus: 'd', engana_murcielago: 'd', engana_delfin: 'd',
    engana_ornitorrinco: 'd', engana_pinguino: 'd', engana_avestruz: 'd', engana_caballitodemar: 'd', engana_anguila: 'd',
    engana_salamandra: 'd', engana_pulpo: 'd', engana_calamar: 'd'};
  var DRUID = 'druida-mayor';
  var EMBROLLO = 'embrollo';
  var loaded = null;
  /** @var {Object|null} The game open now: one at a time. */
  var open = null;

  /**
   * A script of the game, loaded once.
   *
   * @param {string} src
   * @return {Promise}
   */
  function script(src) {
    return new Promise(function(resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = function() {
        s.remove();
        resolve();
      };
      s.onerror = function() {
        s.remove();
        reject(new Error(src));
      };
      document.head.appendChild(s);
    });
  }

  /**
   * Where a picture, a sound or a datum of the game is in the art packs of the site ('' if no pack has it).
   *
   * @param {string} kind ser (a being), lomo (the spine of a book), cara (d or e), mano, pieza, dato or sonido.
   * @param {string} key
   * @return {string}
   */
  function src(kind, key) {
    if (kind === 'ser') {
      return T.artUrl(['shelf.being.' + key, 'being.' + key]) || '';
    }
    if (kind === 'lomo') {
      return T.artUrl(['icon.shelf.book.' + key + '.2x', 'icon.shelf.book.' + key]) || '';
    }
    if (kind === 'cara') {
      return T.artUrl(key === 'e' ? ['portrait.embrollo', 'shelf.cara.embrollo'] :
        ['portrait.druida-mayor', 'shelf.cara.druida']) || '';
    }
    if (kind === 'mano') {
      return cfg.wwwroot + '/local/oksigeniatesape/app/grow/mano.svg';
    }
    return T.artUrl([key]) || '';
  }

  /**
   * The lines of the game in the language of the page.
   *
   * @return {Object} key => [d or e, text].
   */
  function says() {
    var out = {};
    Object.keys(SAYS).forEach(function(k) {
      var text = T.t('app_shelf_say_' + k);
      if (text.charAt(0) !== '[') {
        out[k] = [SAYS[k], text];
      }
    });
    return out;
  }

  T.shelf = {
    src: src,

    /** The game open now, if there is one, closes. */
    close: function() {
      if (open) {
        open.close();
      }
    },

    /**
     * Loads what the game needs, once: its styles and its scripts.
     *
     * @param {boolean} bots With the automatic players (the tests).
     * @return {Promise}
     */
    load: function(bots) {
      var base = cfg.wwwroot + '/local/oksigeniatesape/app/';
      var v = '?v=' + (cfg.version || 0);
      if (!loaded) {
        if (!document.querySelector('link[data-shelf]')) {
          var css = document.createElement('link');
          css.rel = 'stylesheet';
          css.href = base + 'shelf/shelf.css' + v;
          css.setAttribute('data-shelf', '1');
          document.head.appendChild(css);
        }
        loaded = (window.ShelfSim ? Promise.resolve() : script(base + 'shelfsim.js' + v)).then(function() {
          return window.TesapeShelfUI ? null : script(base + 'shelf/ui.js' + v);
        }).then(function() {
          return window.TesapeShelfSound ? null : script(base + 'shelf/sound.js' + v);
        }).then(function() {
          return window.TesapeShelfGame ? null : script(base + 'shelf/game.js' + v);
        }).then(function() {
          return fetch(base + 'shelf/shelf.svg' + v).then(function(r) {
            return r.ok ? r.text() : '';
          }).catch(function() {
            return '';
          });
        }).then(function(svg) {
          T.shelf.sprite = svg;
        }).catch(function(e) {
          loaded = null;
          throw e;
        });
      }
      return loaded.then(function() {
        return bots && !window.TesapeShelfBots ? script(base + 'shelf/bots.js' + v) : null;
      });
    },

    /**
     * Opens the game in a moment (of a place): its engine lent, the place asleep under it.
     *
     * @param {Object} o moment (T.stage), scene (the scene of the place in its engine, or none), level, shelf (what
     *     get_scene gave: seed, seal, memory), cheers (the creature cheers the first play, not the druid), said (lines
     *     the place has said already), names (druid, embrollo), onplay(event), onwon(), onleave().
     * @return {Promise} With close().
     */
    open: function(o) {
      if (open) {
        open.close();
      }
      var params = window.TESAPE_SHELF_TEST || {};
      return T.shelf.load(!!params.bot).then(function() {
        var moment = o.moment;
        var game = moment.game;
        var layer = moment.layer;
        var world = layer.querySelector('.stage-world');
        var place = o.scene || null;
        var dpr = moment.dpr || 1;
        if (place) {
          if (T.model && T.model.rest) {
            T.model.rest(place, true);
          }
          place.scene.sleep();
        }
        if (moment.hold) {
          moment.hold(true);
        }
        game.scale.setZoom(1);
        game.scale.resize(1440, 810);
        layer.classList.add('shelf-on');
        var root = document.createElement('div');
        root.className = 'tesape-shelf';
        layer.appendChild(root);
        var closed = false;
        var g = window.TesapeShelfGame({
          root: root,
          game: game,
          host: layer,
          sprite: T.shelf.sprite || '',
          level: o.level,
          seed: (o.shelf || {}).seed || 1,
          seal: (o.shelf || {}).seal || '',
          memory: (o.shelf || {}).memory || {},
          calm: T.calm,
          cheers: !!o.cheers,
          said: o.said || [],
          names: o.names || {druida: '', embrollo: ''},
          text: function(key) {
            var s = T.t('app_shelf_' + key);
            return s.charAt(0) === '[' ? '' : s;
          },
          says: says(),
          src: src,
          voice: function(who, text) {
            return T.artUrl([T.lineKey(text).replace(/^voice\.line\./, 'voice.say.' + (who || DRUID) + '.')]) || '';
          },
          still: !T.moves(),
          muted: !!(T.fx && T.fx.muted && T.fx.muted()),
          params: params,
          place: function(left, top, width, height) {
            world.style.left = left + 'px';
            world.style.top = top + 'px';
            world.style.width = width + 'px';
            world.style.height = height + 'px';
            game.scale.setZoom(width / 1440);
          },
          onplay: o.onplay,
          onwon: function() {
            close();
            if (o.onwon) {
              o.onwon();
            }
          },
          onleave: function() {
            close();
            if (o.onleave) {
              o.onleave();
            }
          }
        });
        var close = function() {
          if (closed) {
            return;
          }
          closed = true;
          open = null;
          g.close();
          root.remove();
          layer.classList.remove('shelf-on');
          world.style.left = '';
          world.style.top = '';
          world.style.width = '';
          world.style.height = '';
          game.scale.setZoom(1 / dpr);
          game.scale.resize(Math.round(window.innerWidth * dpr), Math.round(window.innerHeight * dpr));
          if (moment.hold) {
            moment.hold(false);
          }
          if (place) {
            place.scene.wake();
            if (T.model && T.model.rest) {
              T.model.rest(place, false);
            }
          }
        };
        open = {close: close};
        return open;
      });
    }
  };
  // Who speaks, for the voices of the lines (the Embrollo's are his).
  T.shelf.speakers = {d: DRUID, e: EMBROLLO};
})();
