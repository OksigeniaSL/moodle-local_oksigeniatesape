/**
 * The sounds of «A oscuras» (app/dark/game.js): from the art packs by their key (sound.oscuras.*, sound.music.oscuras.*,
 * sound.sp.olfato), with a sound made in the browser for anything that has not loaded. toca(name, {vol, pan, rate});
 * musica('noche' | 'prisa' | null), with calma and prisa started together and prisa rising towards the dawn (prisa(k));
 * conecta(audio) for a voice; para() when the game closes. url(key) is set by the game.
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
window.TesapeDarkSound = (function() {
  'use strict';
  var ctx = null, on = true, master = null, buffers = {}, loading = false, music = null, musicState = null;
  // The name the game uses, and the key of the sound in the packs. The rest is made here.
  var FILES = {grito: 'sound.oscuras.grito', eco: 'sound.oscuras.eco', caza: 'sound.oscuras.caza',
    golpe: 'sound.oscuras.golpe.madera', roca: 'sound.oscuras.golpe.roca', lana: 'sound.oscuras.lana',
    cae: 'sound.oscuras.polilla.cae', alba: 'sound.oscuras.alba', olfato: 'sound.sp.olfato', cena: 'sound.oscuras.cena',
    gana: 'sound.oscuras.gana', pierde: 'sound.oscuras.pierde',
    calma: 'sound.music.oscuras.calma',
    prisa: 'sound.music.oscuras.prisa'};
  // The music's loop, in samples at 44.1 kHz: calma and prisa are 16 bars at 84 bpm, 45.714 s.
  var LOOP = 2016000 / 44100;
  function init() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) {
        return;
      }
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.75;
      var lim = ctx.createDynamicsCompressor();
      lim.threshold.value = -8;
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
      // Only what the packs of the site have is asked for.
      Object.keys(FILES).filter(function(k) {
        return !!api.url(FILES[k]);
      }).forEach(cargaUno);
    }
  }
  function cargaUno(k) {
    fetch(api.url(FILES[k])).then(function(r) {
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
        // The night began before the music had loaded: the pad made here gives way to the two layers of the pack.
        if ((k === 'calma' || k === 'prisa') && buffers.calma && buffers.prisa && musicState && !capas) {
          var st = musicState;
          stopMade();
          musicState = 'noche';
          capasDelPaquete(st);
        }
      }
    }).catch(function() { /* the made sound plays instead */ });
  }
  function out(vol, pan) {
    var g = ctx.createGain();
    g.gain.value = vol;
    if (ctx.createStereoPanner) {
      var p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan || 0));
      g.connect(p);
      p.connect(master);
    } else {
      g.connect(master);
    }
    return g;
  }
  function noise(len) {
    var b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate);
    var d = b.getChannelData(0);
    for (var i = 0; i < d.length; i++) {
      d[i] = Math.random() * 2 - 1;
    }
    var s = ctx.createBufferSource();
    s.buffer = b;
    return s;
  }
  function tone(type, f0, f1, len, vol, dest, when) {
    var t = when || ctx.currentTime;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + len + 0.02);
  }
  function burst(len, freq, q, vol, dest, when, type) {
    var t = when || ctx.currentTime;
    var n = noise(len), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = type || 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    n.connect(f);
    f.connect(g);
    g.connect(dest);
    n.start(t);
  }
  var MADE = {
    // A short, friendly, high pip that falls: the shout.
    grito: function(d, o) {
      tone('sine', 2600 * (o.rate || 1), 1500 * (o.rate || 1), 0.07, 0.5, d);
      tone('triangle', 5200, 3000, 0.05, 0.08, d);
    },
    // The same pip, softer and duller: the echo.
    eco: function(d, o) {
      var f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 2600;
      f.connect(d);
      tone('sine', 2300 * (o.rate || 1), 1400 * (o.rate || 1), 0.06, 0.4, f);
    },
    caza: function(d) {
      burst(0.05, 3000, 1.5, 0.6, d);
      tone('triangle', 700, 260, 0.12, 0.5, d);
    },
    golpe: function(d) {
      tone('sine', 140, 55, 0.18, 0.9, d);
      burst(0.06, 900, 1, 0.5, d);
    },
    roca: function(d) {
      tone('sine', 220, 90, 0.14, 0.7, d);
      burst(0.09, 2200, 2, 0.5, d);
    },
    lana: function(d) {
      burst(0.32, 380, 0.7, 0.7, d, null, 'lowpass');
      tone('sine', 300, 180, 0.3, 0.25, d);
    },
    cae: function(d) {
      var t = ctx.currentTime;
      for (var i = 0; i < 6; i++) {
        burst(0.03, 1800 - i * 150, 2, 0.25 - i * 0.03, d, t + i * 0.045);
      }
    },
    olfato: function(d) {
      var t = ctx.currentTime;
      burst(0.12, 1400, 1.2, 0.35, d, t);
      burst(0.14, 1500, 1.2, 0.4, d, t + 0.18);
    },
    alba: function(d) {
      var t = ctx.currentTime;
      [0, 0.22, 0.5, 0.62, 0.95].forEach(function(w, i) {
        tone('sine', 2800 + i * 300, 4200 + i * 200, 0.09, 0.18, d, t + w);
      });
    },
    cena: function(d) {
      var t = ctx.currentTime;
      [523, 659, 784, 1047].forEach(function(f, i) {
        tone('triangle', f, f * 1.01, 0.22, 0.3, d, t + i * 0.09);
      });
    },
    gana: function(d) {
      var t = ctx.currentTime;
      [523, 659, 784, 1047, 784, 1047, 1319].forEach(function(f, i) {
        tone('triangle', f, f * 1.01, 0.3, 0.3, d, t + i * 0.12);
      });
    },
    pierde: function(d) {
      var t = ctx.currentTime;
      [392, 330, 262].forEach(function(f, i) {
        tone('triangle', f, f * 0.98, 0.35, 0.25, d, t + i * 0.2);
      });
    }
  };
  function toca(name, o) {
    o = o || {};
    if (!ctx || !on) {
      return;
    }
    var d = out(o.vol === undefined ? 1 : o.vol, o.pan);
    if (buffers[name]) {
      // The sounds of the pack come at their levels (effects at -24.4 LUFS): only the echo and the moth that drops are
      // lowered by the page, with the distance.
      d.gain.value = name === 'eco' || name === 'cae' ? Math.min(1, o.vol === undefined ? 1 : o.vol) : 1;
      var s = ctx.createBufferSource();
      s.buffer = buffers[name];
      s.connect(d);
      s.start();
      return;
    }
    if (MADE[name]) {
      MADE[name](d, o);
    }
  }
  // The night: a slow pad of two chords; «prisa» adds a soft pulse that the dawn brings.
  // The night of the pack: calma and prisa start together in the same sample and loop; prisa rises as the dawn comes
  // (Sonido.prisa(0..1)). Without the files, the pad made here.
  var capas = null, prisaK = 0;
  function capasDelPaquete(state) {
    var t = ctx.currentTime;
    if (capas) {
      var c = capas;
      c.calma.gain.setTargetAtTime(0.0001, t, 0.5);
      c.prisa.gain.setTargetAtTime(0.0001, t, 0.5);
      setTimeout(function() {
        c.src.forEach(function(n) {
          try {
            n.stop();
          } catch (e) { /* already stopped */ }
        });
      }, 3000);
      capas = null;
    }
    if (!state || !on) {
      return;
    }
    var at = t + 0.05, src = [], g = {};
    ['calma', 'prisa'].forEach(function(k) {
      var n = ctx.createBufferSource(), gg = ctx.createGain();
      n.buffer = buffers[k];
      n.loop = true;
      n.loopStart = 0;
      n.loopEnd = Math.min(LOOP, buffers[k].duration);
      gg.gain.value = 0.0001;
      n.connect(gg);
      gg.connect(master);
      n.start(at);
      src.push(n);
      g[k] = gg;
    });
    g.calma.gain.setTargetAtTime(1, at, 0.4);
    g.prisa.gain.setTargetAtTime(Math.max(0.0001, prisaK), at, 0.4);
    capas = {calma: g.calma, prisa: g.prisa, src: src};
  }
  function stopMade() {
    if (!music) {
      return;
    }
    var m = music;
    m.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4);
    setTimeout(function() {
      m.nodes.forEach(function(n) {
        try {
          n.stop();
        } catch (e) { /* already stopped */ }
      });
    }, 2500);
    music = null;
  }
  function musica(state) {
    if (!ctx) {
      return;
    }
    if (buffers.calma && buffers.prisa) {
      if ((state ? 'noche' : null) === (capas ? 'noche' : null)) {
        return;
      }
      musicState = state ? 'noche' : null;
      capasDelPaquete(state);
      return;
    }
    if (state === musicState) {
      return;
    }
    musicState = state;
    var t = ctx.currentTime;
    if (music) {
      var m = music;
      m.g.gain.setTargetAtTime(0.0001, t, 0.6);
      setTimeout(function() {
        m.nodes.forEach(function(n) {
          try {
            n.stop();
          } catch (e) { /* already stopped */ }
        });
      }, 3000);
      music = null;
    }
    if (!state || !on) {
      return;
    }
    var g = ctx.createGain();
    g.gain.value = 0.0001;
    g.gain.setTargetAtTime(state === 'prisa' ? 0.16 : 0.11, t, 1.2);
    var f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    g.connect(f);
    f.connect(master);
    var nodes = [];
    [110, 164.8, 220, 261.6].forEach(function(fr, i) {
      var o = ctx.createOscillator();
      o.type = i % 2 ? 'triangle' : 'sine';
      o.frequency.value = fr;
      o.detune.value = (i - 1.5) * 6;
      var lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 0.07 + i * 0.03;
      lg.gain.value = 0.35;
      var vg = ctx.createGain();
      vg.gain.value = 0.5;
      lfo.connect(lg);
      lg.connect(vg.gain);
      o.connect(vg);
      vg.connect(g);
      o.start();
      lfo.start();
      nodes.push(o, lfo);
    });
    if (state === 'prisa') {
      var p = ctx.createOscillator(), pg = ctx.createGain(), lp = ctx.createOscillator(), lpg = ctx.createGain();
      p.type = 'sine';
      p.frequency.value = 55;
      lp.type = 'square';
      lp.frequency.value = 2.4;
      lpg.gain.value = 0.5;
      pg.gain.value = 0.5;
      lp.connect(lpg);
      lpg.connect(pg.gain);
      p.connect(pg);
      pg.connect(g);
      p.start();
      lp.start();
      nodes.push(p, lp);
    }
    music = {g: g, nodes: nodes};
  }
  var api = {
    url: function() {
      return '';
    },
    arranca: init,
    /** Everything stops: the game closed. */
    para: function() {
      musica(null);
      on = false;
      if (ctx && ctx.close) {
        ctx.close();
      }
      ctx = null;
    },
    toca: toca,
    musica: musica,
    // How near the dawn is, from 0 to 1: the prisa layer follows it.
    prisa: function(k) {
      prisaK = Math.max(0, Math.min(1, k));
      if (capas) {
        capas.prisa.gain.setTargetAtTime(Math.max(0.0001, prisaK), ctx.currentTime, 0.3);
      }
    },
    musicaDelPaquete: function() {
      return !!capas;
    },
    // For the checks: the gains of calma and prisa now.
    ganancias: function() {
      return capas ? [capas.calma.gain.value, capas.prisa.gain.value] : null;
    },
    largo: function(k) {
      return buffers[k] ? buffers[k].length : 0;
    },
    activo: function(v) {
      on = !!v;
      if (!on) {
        musica(null);
      }
    },
    conecta: function(el) {
      if (!ctx || el.conectado) {
        return;
      }
      try {
        ctx.createMediaElementSource(el).connect(master);
        el.conectado = true;
      } catch (e) { /* it plays by itself */ }
    },
    cargados: function() {
      return Object.keys(buffers).length;
    }
  };
  return api;
})();
