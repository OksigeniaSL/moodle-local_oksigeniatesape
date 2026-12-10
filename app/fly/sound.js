/**
 * The sounds of «Sin parar» (app/fly/game.js): from the art packs by their key (sound.sp.*, sound.music.vuelo.*),
 * with reserve sounds made in the browser for anything that has not loaded. toca(name, arg) for an effect; vuelo(on,
 * hard) for the beating of the wings (two seamless loops, crossfaded); musica('dia' | 'prisa' | 'tarde' | 'noche' |
 * null) for the music; latido(bpm) for the heart at night; para() when the game closes. url(key) is set by the game.
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
window.TesapeFlySound = (function() {
  'use strict';
  var ctx = null, on = true, master = null, beatTimer = null, buffers = {}, loading = false;
  var FILES = ['sound.sp.aleteo.suave', 'sound.sp.aleteo.fuerte', 'sound.sp.bebe', 'sound.sp.hueco', 'sound.sp.lana',
    'sound.sp.hierba', 'sound.sp.despega', 'sound.sp.olfato', 'sound.sp.latido', 'sound.sp.tirita', 'sound.sp.rama',
    'sound.music.vuelo.calma', 'sound.music.vuelo.prisa', 'sound.music.vuelo.noche'];
  // Beber: one kalimba note a hexagon, up the pentatonic of F (sonidos.sin-parar.json).
  var RATES = [1, 1.122, 1.26, 1.498, 1.682, 2, 2.245];
  function init() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) {
        return;
      }
      ctx = new AC();
      // Everything through a gentle limiter, so that music, wings, voice and effects together never clip.
      master = ctx.createGain();
      master.gain.value = 0.7;
      var lim = ctx.createDynamicsCompressor();
      lim.threshold.value = -6;
      lim.knee.value = 6;
      lim.ratio.value = 12;
      lim.attack.value = 0.003;
      lim.release.value = 0.2;
      master.connect(lim);
      lim.connect(ctx.destination);
      master.lim = lim;
    }
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    if (!loading) {
      loading = true;
      FILES.forEach(function(k) {
        fetch(api.url(k)).then(function(r) {
          return r.ok ? r.arrayBuffer() : null;
        }).then(function(ab) {
          return ab ? new Promise(function(res) {
            ctx.decodeAudioData(ab, res, function() {
              res(null);
            });
          }) : null;
        }).then(function(b) {
          if (b) {
            buffers[k] = b;
          }
        }).catch(function() { /* the reserve sound plays instead */ });
      });
    }
  }
  function play(key, rate, vol, when) {
    if (!ctx || !on || !buffers[key]) {
      return false;
    }
    var s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buffers[key];
    s.playbackRate.value = rate || 1;
    g.gain.value = vol == null ? 1 : vol;
    s.connect(g);
    g.connect(master);
    s.start(ctx.currentTime + (when || 0));
    return true;
  }
  // ---- reserve sounds, made here ----
  function tone(freq, dur, type, vol, slide, when) {
    if (!ctx || !on) {
      return;
    }
    var t = ctx.currentTime + (when || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slide) {
      o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  var RESERVE = {
    bebe: function(n) { for (var i = 0; i < (n || 2); i++) { tone(520 + i * 160, 0.12, 'triangle', 0.25, 1.4, i * 0.09); } },
    vacia: function() { tone(300, 0.25, 'sine', 0.2, 0.6); },
    lana: function() { tone(160, 0.3, 'square', 0.15, 0.7); },
    hilo: function() { tone(220, 0.25, 'sawtooth', 0.12, 0.6); },
    suelo: function() { tone(120, 0.2, 'sine', 0.35, 0.5); },
    despega: function() { tone(300, 0.3, 'triangle', 0.2, 2.2); },
    oler: function() { tone(900, 0.08, 'sine', 0.08); },
    noche: function() { tone(196, 1.2, 'sine', 0.15); },
    alba: function() { tone(392, 0.4, 'triangle', 0.2); tone(523, 0.5, 'triangle', 0.2, 1, 0.25); },
    tirita: function() { for (var i = 0; i < 6; i++) { tone(700 + (i % 2) * 60, 0.05, 'square', 0.06, 1, i * 0.06); } },
    rama: function() { tone(330, 0.15, 'triangle', 0.2); },
    gana: function() { [523, 659, 784, 1047].forEach(function(f, i) { tone(f, 0.35, 'triangle', 0.25, 1, i * 0.14); }); },
    pierde: function() { [392, 330, 262].forEach(function(f, i) { tone(f, 0.35, 'sine', 0.22, 1, i * 0.18); }); },
    rescate: function() { tone(660, 0.2, 'triangle', 0.25, 1.3); tone(880, 0.3, 'triangle', 0.25, 1, 0.15); },
    latido: function() { tone(70, 0.12, 'sine', 0.4, 0.6); }
  };
  // What each event of the game plays from the set of the pack.
  var MAP = {
    bebe: function(n) {
      var ok = false;
      for (var i = 0; i < (n || 1); i++) {
        ok = play('sound.sp.bebe', RATES[Math.min(i, RATES.length - 1)], 1, i * 0.11) || ok;
      }
      return ok;
    },
    vacia: function() { return play('sound.sp.hueco'); },
    lana: function() { return play('sound.sp.lana'); },
    hilo: function() { return play('sound.sp.lana', 1.15, 0.8); },
    suelo: function() { return play('sound.sp.hierba'); },
    despega: function() { return play('sound.sp.despega'); },
    oler: function() { return play('sound.sp.olfato'); },
    tirita: function() { return play('sound.sp.tirita'); },
    rama: function() { return play('sound.sp.rama'); },
    latido: function() { return play('sound.sp.latido'); }
  };
  // ---- loops: the wings and the music ----
  function loop(key) {
    var s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buffers[key];
    s.loop = true;
    g.gain.value = 0;
    s.connect(g);
    g.connect(master);
    return {s: s, g: g};
  }
  var alas = null, musica = null, estado = null;
  function fade(g, v, secs) {
    var t = ctx.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(v, t + (secs || 0.15));
  }
  function vuelo(volando, fuerte) {
    if (!ctx || !buffers['sound.sp.aleteo.suave'] || !buffers['sound.sp.aleteo.fuerte']) {
      return;
    }
    if (!alas) {
      alas = {suave: loop('sound.sp.aleteo.suave'), fuerte: loop('sound.sp.aleteo.fuerte')};
      alas.suave.s.start();
      alas.fuerte.s.start();
    }
    var v = on && volando ? 1 : 0;
    var clave = v + '|' + (fuerte ? 1 : 0);
    if (alas.clave === clave) {
      return;
    }
    alas.clave = clave;
    fade(alas.suave.g, v * (fuerte ? 0.35 : 1), 0.12);
    fade(alas.fuerte.g, v * (fuerte ? 1 : 0), 0.12);
  }
  function music(e) {
    if (!ctx || estado === e) {
      return;
    }
    var have = buffers['sound.music.vuelo.calma'] && buffers['sound.music.vuelo.prisa'] && buffers['sound.music.vuelo.noche'];
    if (!have) {
      return;
    }
    estado = e;
    if (!musica) {
      // calma and prisa start and end on the same sample: started together, prisa only rises or falls.
      musica = {calma: loop('sound.music.vuelo.calma'), prisa: loop('sound.music.vuelo.prisa'), noche: loop('sound.music.vuelo.noche')};
      var t = ctx.currentTime + 0.05;
      musica.calma.s.start(t);
      musica.prisa.s.start(t);
      musica.noche.s.start(t);
    }
    var v = on ? 1 : 0;
    var vol = {dia: [v, 0, 0, 1], prisa: [v, v, 0, 1], tarde: [0, 0, 0, 2], noche: [0, 0, v, 2]}[e] || [0, 0, 0, 0.5];
    fade(musica.calma.g, vol[0], vol[3]);
    fade(musica.prisa.g, vol[1], vol[3]);
    fade(musica.noche.g, vol[2], vol[3]);
  }
  function latido(bpm) {
    if (beatTimer) {
      clearTimeout(beatTimer);
      beatTimer = null;
    }
    if (!bpm) {
      return;
    }
    // At 1.200 a minute, one every 80 ms; at 100, one every 0.6 s.
    var gap = Math.max(60000 / bpm, 80);
    (function beat() {
      if (!MAP.latido()) {
        RESERVE.latido();
      }
      beatTimer = setTimeout(beat, gap);
    })();
  }
  var api = {
    url: function() {
      return '';
    },
    init: init,
    /** Everything stops: the game closed. */
    para: function() {
      latido(0);
      on = false;
      if (ctx && ctx.close) {
        ctx.close();
      }
      ctx = null;
    },
    toca: function(name, arg) {
      init();
      if (!(MAP[name] && MAP[name](arg)) && RESERVE[name]) {
        RESERVE[name](arg);
      }
    },
    vuelo: vuelo,
    musica: music,
    latido: function(bpm) {
      init();
      latido(bpm);
    },
    activo: function(v) {
      on = v;
      if (!v) {
        latido(0);
        vuelo(false);
      }
      var e = estado;
      estado = null;
      music(v ? e : null);
      estado = e;
    },
    ctx: function() {
      return ctx;
    },
    // A voice (an <audio>) through the same master, so that it is heard and recorded with the rest.
    conecta: function(el) {
      if (!ctx || el.conectado) {
        return;
      }
      try {
        ctx.createMediaElementSource(el).connect(master);
        el.conectado = true;
      } catch (e) { /* it plays by itself */ }
    },
    // For the videos (pruebas/grabar-video.js): everything that goes to the speakers, until the returned function.
    graba: function() {
      var dest = ctx.createMediaStreamDestination();
      master.lim.connect(dest);
      var rec = new MediaRecorder(dest.stream);
      var chunks = [];
      rec.ondataavailable = function(e) {
        chunks.push(e.data);
      };
      rec.start();
      return function() {
        return new Promise(function(done) {
          rec.onstop = function() {
            var reader = new FileReader();
            reader.onload = function() {
              done(reader.result);
            };
            reader.readAsDataURL(new Blob(chunks, {type: rec.mimeType}));
          };
          rec.stop();
        });
      };
    },
    cargados: function() {
      return Object.keys(buffers).length;
    }
  };
  return api;
})();
