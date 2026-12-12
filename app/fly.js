/**
 * «Sin parar», the game of the node `fly`: take the hummingbird from flower to flower through three days and their
 * nights; flying spends, nectar gives back, at night there are no flowers and only the torpor gets it to the morning.
 * The game lives in app/fly/ and is loaded the first time it opens: the rules (flysim.js, the same the server plays
 * again), the interface, the sound, the creature in 3D and the game (game.js).
 *
 * It opens in the moment of a place: the engine of the place is lent to it (one more scene, the place asleep under it
 * and its live 3D let go of the graphics card meanwhile), and gives it back as it was. Without a place (the scene as a
 * list), a moment of its own. Its pictures and sounds come from the art packs of the site by their key, its words from
 * the language strings (app_fly_*), and its seed and the memory of the character from the server (get_scene): each
 * play that ends goes out as an event of the node, and the server says whether it was won.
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

  /** @var {Object} Who says each line of the game: d, the druid; e, the Embrollo (the text is app_fly_say_<key>). */
  var SAYS = {orden: 'd', bebe: 'd', gasta: 'd', oler: 'd', lana: 'd', vacia: 'd', suelo: 'd', tarde: 'd', noche: 'd',
    dormir: 'd', letargo: 'd', amanece: 'd', hilo: 'd', viento: 'd', premio: 'd', premio2: 'd', pierde_dia: 'd',
    pierde_noche: 'd', rescate: 'd', ayuda: 'd', solo: 'd', aviso: 'd', e_presenta: 'e', e_noche: 'e', e_lana: 'e', e_gana: 'e'};
  /** @var {string[]} The reactions of one or two words (app_fly_react_<key>). */
  var REACTIONS = ['toma', 'bien', 'esa', 'glup', 'rica'];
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
   * The lines and the words of the game in the language of the page, with the key of the voice of each line.
   *
   * @return {Object} T (key => {who, t}), reacciones, clave(who, text).
   */
  function texts() {
    var out = {T: {}, reacciones: []};
    Object.keys(SAYS).forEach(function(k) {
      out.T[k] = {who: SAYS[k] === 'e' ? 'embrollo' : 'druida', t: T.t('app_fly_say_' + k)};
    });
    REACTIONS.forEach(function(k) {
      out.reacciones.push(T.t('app_fly_react_' + k));
    });
    // The voice of a line is voice.say.<who>.<FNV-1a of its text>: in another language, the line has none and is read.
    out.clave = function(who, text) {
      return T.lineKey(text).replace(/^voice\.line\./, 'voice.say.' + (who === 'embrollo' ? 'embrollo' : 'druida-mayor') + '.');
    };
    return out;
  }

  T.fly = {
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
        if (!document.querySelector('link[data-fly]')) {
          var css = document.createElement('link');
          css.rel = 'stylesheet';
          css.href = base + 'fly/fly.css' + v;
          css.setAttribute('data-fly', '1');
          document.head.appendChild(css);
        }
        loaded = (window.FlySim ? Promise.resolve() : script(base + 'flysim.js' + v)).then(function() {
          return window.TesapeFlyUI ? null : script(base + 'fly/ui.js' + v);
        }).catch(function(e) {
          loaded = null;
          throw e;
        });
      }
      return loaded.then(function() {
        return bots && !window.FlyBots ? script(base + 'fly/bots.js' + v) : null;
      }).then(function() {
        return script(base + 'fly/sound.js' + v);
      }).then(function() {
        return window.TesapeFlyKapo ? null : script(base + 'fly/kapo.js' + v);
      }).then(function() {
        return window.TesapeFlyGame ? null : script(base + 'fly/game.js' + v);
      });
    },

    /**
     * Opens the game in a moment (of a place, or one of its own): its engine lent, the place asleep under it.
     *
     * @param {Object} o moment (T.stage), scene (the scene of the place in its engine, or none), level, fly (what
     *     get_scene gave: seed, seal, memory), cheers (the creature cheers the first play, not the druid), presented (the
     *     Embrollo's first line was said before), names (druid, embrollo), onplay(event), onwon(), onleave().
     * @return {Promise} With close().
     */
    open: function(o) {
      if (open) {
        open.close();
      }
      var params = window.TESAPE_FLY_TEST || {};
      return T.fly.load(!!params.bot).then(function() {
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
        layer.classList.add('fly-on');
        var root = document.createElement('div');
        root.className = 'tesape-fly';
        layer.appendChild(root);
        var closed = false;
        var g = window.TesapeFlyGame({
          root: root,
          game: game,
          host: layer,
          base: cfg.wwwroot + '/local/oksigeniatesape/app/fly/',
          level: o.level,
          seed: (o.fly || {}).seed || 1,
          seal: (o.fly || {}).seal || '',
          memory: (o.fly || {}).memory || {},
          calm: T.calm,
          cheers: !!o.cheers,
          presented: !!o.presented,
          names: o.names || {druida: '', embrollo: ''},
          pet: pet(),
          text: function(key, a) {
            return T.t('app_fly_ui_' + key, a);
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
          layer.classList.remove('fly-on');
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
