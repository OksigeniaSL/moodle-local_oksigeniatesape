/**
 * «Ojo de pájaro», the game of the node `peck`: the student is a blue tit that feeds its chicks with the moths that show
 * on the bark, and the moths left have young like them. The game lives in app/peck/ and is loaded the first time it
 * opens: the rules (pecksim.js, the same the server plays again), the sound, the creature in 3D (the one of «Sin
 * parar», app/fly/kapo.js) and the game (game.js).
 *
 * It opens in the moment of a place: the engine of the place is lent to it (one more scene, the place asleep under it
 * and its live 3D let go of the graphics card meanwhile), and gives it back as it was. Without a place (the scene as a
 * list), a moment of its own. Its pictures and sounds come from the art packs of the site by their key, its words from
 * the language strings (app_peck_*), and its seed and the memory of the character from the server (get_scene): each
 * game that ends goes out as an event of the node, and the server says whether it was won.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function() {
  'use strict';

  var T = window.Tesape;

  /**
   * The child's creature for the game: its branch and its colour as a filter of the page, from the path (fur and its
   * own colour when there is no path).
   *
   * @return {Object} {coat, filter, name}
   */
  function pet() {
    var st = T.climb && T.climb.state ? T.climb.state() || {} : {};
    var c = st.creature || {};
    var look = T.climb && T.climb.look && st.creature ? T.climb.look() : null;
    return {coat: c.coat && c.coat !== 'none' ? c.coat : 'fur', filter: look ? look.filter : '', name: c.name || ''};
  }
  var cfg = window.TESAPE_CONFIG;

  /** @var {Object} Who says each line of the game: d, the druid; e, the Embrollo (the text is app_peck_say_<key>). */
  var SAYS = {e_presenta: 'e', meta: 'd', tu_pajaro: 'd', toca: 'd', truco: 'd', fallo: 'd', criatura: 'd',
    toca_criatura: 'd', aviso: 'd', humo: 'd', espanta: 'd', esquiva: 'd', llenos: 'd', e_hincha: 'd', revuela: 'd',
    nuevo_record: 'd', recogidas: 'd', mediodia: 'd', crias: 'd', e_pintan: 'e', dificil: 'd', apuesta: 'd', apuesta_cuenta: 'd',
    acierta: 'd', falla_cuenta: 'd', ultima: 'd', e_hollin: 'e', hollin_regla: 'd', e_troncos: 'e',
    troncos_regla: 'd', ayuda: 'd', ayuda2: 'd', sinprisa_on: 'd', sinprisa_off: 'd', gana: 'd', pierde: 'd',
    e_gana: 'e', nadie_cambia: 'd', record: 'd', dato_abedul: 'd', dato_hollin: 'd', dato_troncos: 'd'};
  var loaded = null;
  /** @var {Object|null} The game open now: one at a time. */
  var open = null;

  /**
   * Where a piece of the game is, in the art packs of the site, by its key (empty if no pack has it).
   *
   * @param {string} key
   * @return {string}
   */
  function url(key) {
    return T.artUrl([key]) || '';
  }

  /**
   * A script of the game, run again (the sound and the game keep the state of one game; a game opens with them new).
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
   * The lines of the game in the language of the page, with the key of the voice of each line.
   *
   * @return {Object} T (key => {who, t}), clave(who, text).
   */
  function texts() {
    var out = {T: {}};
    Object.keys(SAYS).forEach(function(k) {
      out.T[k] = {who: SAYS[k] === 'e' ? 'embrollo' : 'druida', t: T.t('app_peck_say_' + k)};
    });
    // The voice of a line is voice.say.<who>.<FNV-1a of its text>: in another language, the line has none and is read.
    out.clave = function(who, text) {
      return T.lineKey(text).replace(/^voice\.line\./, 'voice.say.' + (who === 'embrollo' ? 'embrollo' : 'druida-mayor') + '.');
    };
    return out;
  }

  T.peck = {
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
        if (!document.querySelector('link[data-peck]')) {
          var css = document.createElement('link');
          css.rel = 'stylesheet';
          css.href = base + 'peck/peck.css' + v;
          css.setAttribute('data-peck', '1');
          document.head.appendChild(css);
        }
        loaded = (window.PeckSim ? Promise.resolve() : script(base + 'pecksim.js' + v)).catch(function(e) {
          loaded = null;
          throw e;
        });
      }
      return loaded.then(function() {
        return bots && !window.PeckBots ? script(base + 'peck/bots.js' + v) : null;
      }).then(function() {
        return script(base + 'peck/sound.js' + v);
      }).then(function() {
        return window.TesapeFlyKapo ? null : script(base + 'fly/kapo.js' + v);
      }).then(function() {
        return window.TesapePeckGame ? null : script(base + 'peck/game.js' + v);
      });
    },

    /**
     * Opens the game in a moment (of a place, or one of its own): its engine lent, the place asleep under it.
     *
     * @param {Object} o moment (T.stage), scene (the scene of the place in its engine, or none), level, peck (what
     *     get_scene gave: seed, seal, memory), presented (the Embrollo's first line was said before), names (druid,
     *     embrollo), onplay(event), onwon(), onleave().
     * @return {Promise} With close().
     */
    open: function(o) {
      if (open) {
        open.close();
      }
      var params = window.TESAPE_PECK_TEST || {};
      return T.peck.load(!!params.bot).then(function() {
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
        layer.classList.add('peck-on');
        var root = document.createElement('div');
        root.className = 'tesape-peck';
        layer.appendChild(root);
        var closed = false;
        var g = window.TesapePeckGame({
          root: root,
          game: game,
          host: layer,
          base: cfg.wwwroot + '/local/oksigeniatesape/app/peck/',
          level: o.level,
          seed: (o.peck || {}).seed || 1,
          seal: (o.peck || {}).seal || '',
          memory: (o.peck || {}).memory || {},
          calm: T.calm,
          presented: !!o.presented,
          names: o.names || {druida: '', embrollo: ''},
          pet: pet(),
          text: function(key, a) {
            return T.t('app_peck_ui_' + key, a);
          },
          texts: texts(),
          url: url,
          three: function() {
            return T.model && T.model.load ? T.model.load() : Promise.reject(new Error('three'));
          },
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
          layer.classList.remove('peck-on');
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
