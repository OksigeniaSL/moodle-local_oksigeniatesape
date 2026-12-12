/**
 * «Hoja a hoja», the game of the node `grow`: grow an oak to three acorns, gathering the sugar of its leaves and
 * spending it on leaf, root or acorn; a leaf only makes sugar with light, water and air at once. The game lives in
 * app/grow/ and is loaded the first time it opens (about 250 KB that nobody else needs): the rules (growsim.js, the same
 * the server plays again), the art by key, the sound, the interface and the game (game.js).
 *
 * It opens in the moment of a place: the engine of the place is lent to it (one more scene, the place asleep under it
 * and its live 3D let go of the graphics card meanwhile), and gives it back as it was. Without a place (the scene as a
 * list), a moment of its own. Its files come from the art packs of the site, its words from the language strings
 * (app_grow_*), and its seed and the memory of the character from the server (get_scene): each play that ends goes out
 * as an event of the node, and the server says whether it was won.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function() {
  'use strict';

  var T = window.Tesape;
  var cfg = window.TESAPE_CONFIG;

  /** @var {Object} Who says each line of the game: d, the druid; e, the Embrollo (the text is app_grow_say_<key>). */
  var SAYS = {sinpuente: 'd', estaca: 'd', tarjeta: 'd', sed: 'd', azucar: 'd', hojas: 'd', seca: 'd', tarde: 'd', noche: 'd',
    nube: 'd', hilo: 'd', oruga: 'd', bellota: 'd', agua: 'd', hilos: 'd', nubarron: 'd', otono: 'd', sube: 'd', gris: 'd',
    justo: 'd', una: 'd', dos: 'd', ayudarecoge: 'd', ayudaraiz: 'd', ayudahilo: 'd', ayudagasta: 'd', ganasendero: 'd',
    brote: 'd', acopio: 'd',
    tierra: 'd', premiosendero: 'd', fotosintesis: 'd', subeladera: 'd', llegaladera: 'd', escalones: 'd', llegacumbre: 'd',
    mirador: 'd', ganaladera: 'd', premioladera: 'd', subecumbre: 'd', ganacumbre: 'd', premiocumbre: 'd', pierdeazucar: 'd',
    pierdeorugas: 'd', otono2: 'd', otono1: 'd', otono0: 'd', otranoche: 'd', otraorugas: 'd', otrahojas: 'd',
    etierra: 'e', ecien: 'e', eapuesta: 'e', eteje: 'e', enube: 'e', elana: 'e', eorugas: 'e', emioruga: 'e', euna: 'e',
    edos: 'e', echarco: 'e', eregalo: 'e', enubarron: 'e', epierde: 'e', eestaca: 'e', eganaorugas: 'e', eganagrano: 'e'};
  /** @var {string[]} The druid's words of one or two (app_grow_react_<key>). */
  var REACTIONS = ['toma', 'esa', 'bienvisto', 'uy', 'casi', 'menudahoja', 'atiempo', 'queraiz'];
  /** @var {string} Who speaks, by their key in the casting. */
  var DRUID = 'druida-mayor';
  var EMBROLLO = 'embrollo';
  /**
   * @var {Object} The files of the game whose key is not their name: its data (only «anim.» and the like can be
   *     data in a pack) and the pictures.
   */
  var RENAMED = {'arte/atlas/indice.json': 'anim.grow.atlas', 'arte/piezas.json': 'anim.grow.piezas',
    'arte/hojas.json': 'anim.grow.hojas', 'arte/lugares.json': 'anim.grow.lugares', 'arte/sitios.suelo.json': 'anim.grow.suelo',
    'sonido/piezas.json': 'anim.grow.sonido', 'voces/piezas.json': 'anim.grow.voces'};
  /** @var {Object} Pieces whose key the packs of the site use for another picture: the game's go under grow.<key>. */
  var OWN = {'thing.sol': 'grow.thing.sol', 'being.lombriz': 'grow.being.lombriz'};
  var loaded = null;
  /** @var {Object|null} The game open now: one at a time. */
  var open = null;

  /**
   * Where a file of the game is, in the art packs of the site (null if no pack has it).
   *
   * @param {string} path As the game names it: arte/<key>.webp, arte/atlas/<page>.json, interfaz/<name>.webp, …
   * @return {string}
   */
  function url(path) {
    path = String(path || '');
    if (RENAMED[path]) {
      return T.artUrl([RENAMED[path]]) || '';
    }
    var name = path.split('/').pop().replace(/\.[a-z0-9]+$/, '');
    if (/^arte\/atlas\/[^/]+\.json$/.test(path)) {
      return T.artUrl(['anim.' + name]) || '';
    }
    if (/^interfaz\/iconos\/2x\//.test(path)) {
      return T.artUrl([name + '.2x']) || '';
    }
    if (/^interfaz\/[^/]+$/.test(path)) {
      return T.artUrl(['ui.grow.' + name]) || '';
    }
    return T.artUrl([OWN[name] || name]) || '';
  }
  window.TesapeGrowUrl = url;

  /**
   * A script of the game, run again (the art and the sound keep the state of one game; a game opens with them new).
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
   * The lines and the words of the game in the language of the page, with the key of the voice of each line.
   *
   * @return {Object} T (key => [who, text]), R (reactions), DRUIDA, EMBROLLO, clave(who, text).
   */
  function texts() {
    var out = {T: {}, R: {}, REACCIONES: [], DRUIDA: DRUID, EMBROLLO: EMBROLLO};
    Object.keys(SAYS).forEach(function(k) {
      out.T[k] = [SAYS[k] === 'e' ? EMBROLLO : DRUID, T.t('app_grow_say_' + k)];
    });
    REACTIONS.forEach(function(k) {
      out.R[k] = T.t('app_grow_react_' + k);
      out.REACCIONES.push(out.R[k]);
    });
    // The voice of a line is voice.say.<who>.<FNV-1a of its text>: in another language, the line has none and is read.
    out.clave = function(who, text) {
      return T.lineKey(text).replace(/^voice\.line\./, 'voice.say.' + who + '.');
    };
    out.fnv = function(text) {
      return T.lineKey(text).replace(/^voice\.line\./, '');
    };
    return out;
  }

  T.grow = {
    url: url,

    /** The game open now, if there is one, closes. */
    close: function() {
      if (open) {
        open.close();
      }
    },

    /**
     * Loads what the game needs: its styles and the scripts that keep no state once; the rest, each time.
     *
     * @param {boolean} bots With the automatic players (the tests).
     * @return {Promise}
     */
    load: function(bots) {
      var base = cfg.wwwroot + '/local/oksigeniatesape/app/';
      var v = '?v=' + (cfg.version || 0);
      if (!loaded) {
        if (!document.querySelector('link[data-grow]')) {
          var css = document.createElement('link');
          css.rel = 'stylesheet';
          css.href = base + 'grow/grow.css' + v;
          css.setAttribute('data-grow', '1');
          document.head.appendChild(css);
        }
        loaded = (window.GrowSim ? Promise.resolve() : script(base + 'growsim.js' + v)).then(function() {
          return window.TesapeGrowUI ? null : script(base + 'grow/ui.js' + v);
        }).catch(function(e) {
          loaded = null;
          throw e;
        });
      }
      return loaded.then(function() {
        return bots && !window.TesapeGrowBots ? script(base + 'grow/bots.js' + v) : null;
      }).then(function() {
        return script(base + 'grow/art.js' + v);
      }).then(function() {
        return script(base + 'grow/sound.js' + v);
      }).then(function() {
        return window.TesapeGrowGame ? null : script(base + 'grow/game.js' + v);
      });
    },

    /**
     * Opens the game in a moment (of a place, or one of its own): its engine lent, the place asleep under it.
     *
     * @param {Object} o moment (T.stage), scene (the scene of the place in its engine, or none), level, grow (what
     *     get_scene gave: seed, seal, memory), bet, cheers (the creature cheers the first play, not the druid), names
     *     (druid, embrollo), onplay(event), onbet(k), onwon(), onleave().
     * @return {Promise} With close().
     */
    open: function(o) {
      if (open) {
        open.close();
      }
      var params = window.TESAPE_GROW_TEST || {};
      return T.grow.load(!!params.bot).then(function() {
        var moment = o.moment;
        var game = moment.game;
        var layer = moment.layer;
        var world = layer.querySelector('.stage-world');
        var place = o.scene || null;
        var dpr = moment.dpr || 1;
        // The place sleeps under the game, its live 3D let go of the graphics card, and the engine is the game's size.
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
        layer.classList.add('grow-on');
        var root = document.createElement('div');
        root.className = 'tesape-grow';
        layer.appendChild(root);
        var closed = false;
        var g = window.TesapeGrowGame({
          root: root,
          game: game,
          host: layer,
          base: cfg.wwwroot + '/local/oksigeniatesape/app/grow/',
          version: cfg.version || 0,
          level: o.level,
          seed: (o.grow || {}).seed || 1,
          seal: (o.grow || {}).seal || '',
          memory: (o.grow || {}).memory || {},
          calm: T.calm,
          // The child's own creature's colour, as the places draw it.
          pet: {filter: T.climb && T.climb.look && T.climb.state && (T.climb.state() || {}).creature ? T.climb.look().filter : ''},
          bet: !!o.bet,
          cheers: !!o.cheers,
          names: o.names || {druida: '', embrollo: ''},
          text: function(key, a) {
            return T.t('app_grow_ui_' + key, a);
          },
          texts: texts(),
          still: !T.moves(),
          muted: !!(T.fx && T.fx.muted && T.fx.muted()),
          params: params,
          place: function(left, top, width, height) {
            // The canvas of the engine under the frame of the game.
            world.style.left = left + 'px';
            world.style.top = top + 'px';
            world.style.width = width + 'px';
            world.style.height = height + 'px';
            game.scale.setZoom(width / 1440);
          },
          onplay: o.onplay,
          onbet: o.onbet,
          onwon: function() {
            close();
            if (o.onwon) {
              o.onwon();
            }
          },
          onleave: o.onleave
        });
        var close = function() {
          if (closed) {
            return;
          }
          closed = true;
          open = null;
          g.close();
          root.remove();
          layer.classList.remove('grow-on');
          world.style.left = '';
          world.style.top = '';
          world.style.width = '';
          world.style.height = '';
          // The engine back to the size of the place, and the place awake as it was.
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
})();
