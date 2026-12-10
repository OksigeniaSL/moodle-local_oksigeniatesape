/**
 * The sounds of «Ojo de pájaro» (app/peck/game.js): from the art packs by their key (sound.ojo.*, sound.music.ojo.*,
 * sound.sp.olfato), with a sound made in the browser for anything that has not loaded. toca(name, {vol, pan, rate});
 * musica('dia' | null), with calma and prisa started together and prisa rising towards noon (prisa(k));
 * conecta(audio) for a voice; para() when the game closes. url(key) is set by the game.
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
window.TesapePeckSound = (function() {
  'use strict';
  var ctx = null, on = true, master = null, buffers = {}, loading = false, music = null, musicState = null;
  // The name the game uses, and the key of the sound in the packs. The rest is made here.
  var FILES = {picotazo: 'sound.ojo.pico', fallo: 'sound.ojo.fallo', vuela: 'sound.ojo.vuela',
    hambre: 'sound.ojo.hambre', contentos: 'sound.ojo.contentos', aviso: 'sound.ojo.aviso',
    sopla: 'sound.ojo.soplo', estornudo: 'sound.ojo.estornudo', mediodia: 'sound.ojo.mediodia', nacen: 'sound.ojo.crias',
    olfato: 'sound.sp.olfato', apuesta: 'sound.ojo.apuesta', acierto: 'sound.ojo.acierto', gana: 'sound.ojo.gana',
    pierde: 'sound.ojo.pierde', calma: 'sound.music.ojo.calma', prisa: 'sound.music.ojo.prisa'};
  // The music's loop: 16 bars at 120 bpm, 32 s. A morning hears the first 8 and ends on the tonic at
  // 16 s; one in «Sin prisa» hears all 16 and ends at 32 s.
  var LOOP = 32;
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
        // The morning began before the music had loaded: the pad made here gives way to the pack's two layers.
        if ((k === 'calma' || k === 'prisa') && buffers.calma && buffers.prisa && musicState && !capas) {
          var st = musicState;
          stopMade();
          musicState = 'noche';
          capasPintadas(st);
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
    // The beak on the bark and the moth gone: a dry knock and a tiny chirp.
    picotazo: function(d) {
      var t = ctx.currentTime;
      burst(0.03, 2400, 4, 0.5, d, t);
      burst(0.03, 2200, 4, 0.4, d, t + 0.07);
      tone('sine', 2600, 3400, 0.08, 0.1, d, t + 0.12);
    },
    // A peck at bare bark: a duller knock.
    fallo: function(d) {
      burst(0.05, 900, 2, 0.35, d);
    },
    // Wings: a soft flutter.
    vuela: function(d) {
      var t = ctx.currentTime;
      for (var i = 0; i < 4; i++) {
        burst(0.04, 1400, 1, 0.12, d, t + i * 0.05);
      }
    },
    // The chicks: thin cheeps, hungry or happy.
    hambre: function(d) {
      var t = ctx.currentTime;
      [0, 0.12, 0.26].forEach(function(w) {
        tone('sine', 3200, 2700, 0.08, 0.06, d, t + w);
      });
    },
    contentos: function(d) {
      var t = ctx.currentTime;
      [0, 0.09, 0.18, 0.27].forEach(function(w, i) {
        tone('sine', 2600 + i * 300, 3400 + i * 300, 0.07, 0.06, d, t + w);
      });
    },
    // The Embrollo takes a breath: a rising hiss.
    aviso: function(d) {
      var t = ctx.currentTime;
      burst(0.9, 700, 0.8, 0.18, d, t, 'lowpass');
      tone('sine', 220, 440, 0.9, 0.05, d, t);
    },
    // The soot cloud: a dark puff.
    sopla: function(d) {
      burst(0.7, 400, 0.6, 0.4, d, null, 'lowpass');
    },
    // The sneeze: «a-chís».
    estornudo: function(d) {
      var t = ctx.currentTime;
      tone('sine', 300, 500, 0.25, 0.08, d, t);
      burst(0.25, 3000, 1, 0.5, d, t + 0.3);
    },
    mediodia: function(d) {
      var t = ctx.currentTime;
      [784, 988, 1175].forEach(function(f, i) {
        tone('triangle', f, f, 0.5, 0.18, d, t + i * 0.14);
      });
    },
    nacen: function(d) {
      var t = ctx.currentTime;
      for (var i = 0; i < 6; i++) {
        tone('sine', 900 + i * 120, 1200 + i * 120, 0.06, 0.07, d, t + i * 0.06);
      }
    },
    olfato: function(d) {
      var t = ctx.currentTime;
      burst(0.08, 3000, 2, 0.18, d, t);
      burst(0.08, 3200, 2, 0.18, d, t + 0.12);
    },
    apuesta: function(d) {
      tone('triangle', 660, 660, 0.15, 0.2, d);
    },
    acierto: function(d) {
      tone('sine', 600, 1400, 0.4, 0.14, d);
    },
    gana: function(d) {
      var t = ctx.currentTime;
      [523, 659, 784, 1047, 784, 1047, 1319].forEach(function(f, i) {
        tone('triangle', f, f * 1.01, 0.3, 0.3, d, t + i * 0.12);
      });
    },
    pierde: function(d) {
      var t = ctx.currentTime;
      [440, 392, 349, 330].forEach(function(f, i) {
        tone('triangle', f, f * 0.99, 0.3, 0.22, d, t + i * 0.18);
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
      // The pack's sounds come at their levels; the page only lowers what goes behind (the chicks after a peck).
      var s = ctx.createBufferSource();
      s.buffer = buffers[name];
      if (o.rate) {
        s.playbackRate.value = o.rate;
      }
      s.connect(d);
      s.start();
      return;
    }
    if (MADE[name]) {
      MADE[name](d, o);
    }
  }
  // The morning: a slow pad of two chords; «prisa» adds a soft pulse that noon brings.
  // The pack's morning: calma and prisa start together in the same sample and loop; prisa rises as noon comes
  // (Sonido.prisa(0..1)). Without the files, the pad made here.
  var capas = null, prisaK = 0;
  function capasPintadas(state) {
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
      capasPintadas(state);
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
    [130.8, 196, 261.6, 329.6].forEach(function(fr, i) {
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
    /** Everything stops: the game closed. */
    para: function() {
      musica(null);
      if (ctx && ctx.close) {
        ctx.close();
      }
    },
    arranca: init,
    toca: toca,
    musica: musica,
    // How near noon is, from 0 to 1: the prisa layer follows it.
    prisa: function(k) {
      prisaK = Math.max(0, Math.min(1, k));
      if (capas) {
        capas.prisa.gain.setTargetAtTime(Math.max(0.0001, prisaK), ctx.currentTime, 0.3);
      }
    },
    musicaPintada: function() {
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
