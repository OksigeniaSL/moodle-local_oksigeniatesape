/**
 * The sound of «Hoja a hoja», by key.
 *
 * - A sound that exists (sonido/<key>.mp3, listed in sonido/piezas.json) is played as it is.
 * - One that the artist has yet to make has its hole here by its key: until its file comes, its reserve of the design's
 *   table is played or, where there is none, a short note made here, so that every touch sounds.
 * - The music by layers plays when sound.music.grow.base, .pulso and .apuro exist; until then, sound.music.find, a bit
 *   quicker with the danger.
 * - The voices: voice.say.<who>.<FNV-1a>.mp3 in voces/ (listed in voces/piezas.json); none yet, so the line is only
 *   written and its time is that of reading it.
 */
(function() {
  'use strict';

  var ctx = null;
  var master = null;
  var have = {};
  var voices = {};
  var buffers = {};
  var on = true;
  var loops = {};
  /** The music as it sounds now. */
  var M = {modo: '', tempo: 96, t0: 0, t108: 0, hasta: 0, capas: null, todo: null, tarde: null, aviso: null, noche: null};

  /** What is played while a key has no file: the reserve of the design. */
  var RESERVA = {'sound.sugar': 'sound.settle'};

  /** No made notes left: every sound of the design's table has its file (a key with no file and no reserve is silent). */
  var NOTA = {};

  /** The ten steps of the scale of sound.settle (a major pentatonic), as playback rates. */
  var ESCALA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21].map(function(s) {
    return Math.pow(2, s / 12);
  });

  function load(key, folder) {
    if (buffers[key] !== undefined) {
      return buffers[key];
    }
    var url = window.TesapeGrowUrl((folder || 'sonido') + '/' + key + '.mp3');
    buffers[key] = (url ? fetch(url, {credentials: 'same-origin'}) : Promise.reject(new Error(key))).then(function(r) {
      return r.arrayBuffer();
    }).then(function(data) {
      return new Promise(function(done, fail) {
        ctx.decodeAudioData(data, done, fail);
      });
    }).then(function(buffer) {
      buffers[key] = buffer;
      return buffer;
    }).catch(function() {
      buffers[key] = null;
      return null;
    });
    return buffers[key];
  }

  function note(spec, rate, vol) {
    var t0 = ctx.currentTime + 0.005;
    spec.forEach(function(n) {
      var gain = ctx.createGain();
      var start = t0 + n[3];
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(n[5] * vol, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + n[4]);
      gain.connect(master);
      var src;
      if (n[0] === 'noise') {
        var len = Math.ceil(ctx.sampleRate * n[4]);
        var buf = ctx.createBuffer(1, len, ctx.sampleRate);
        var d = buf.getChannelData(0);
        var x = 22222;
        for (var i = 0; i < len; i++) {
          x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
          d[i] = x / 0x40000000 - 1;
        }
        src = ctx.createBufferSource();
        src.buffer = buf;
        var f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(n[1] * rate, start);
        f.frequency.exponentialRampToValueAtTime(n[2] * rate, start + n[4]);
        src.connect(f);
        f.connect(gain);
      } else {
        src = ctx.createOscillator();
        src.type = n[0];
        src.frequency.setValueAtTime(n[1] * rate, start);
        src.frequency.exponentialRampToValueAtTime(Math.max(20, n[2] * rate), start + n[4]);
        src.connect(gain);
      }
      src.start(start);
      src.stop(start + n[4] + 0.05);
    });
  }

  var Sonido = {
    ESCALA: ESCALA, RESERVA: RESERVA, NOTA: NOTA,

    /** After the first touch: the audio starts. lista: the keys in sonido/; voces: the keys in voces/. */
    abre: function(lista, voces) {
      (lista || []).forEach(function(k) {
        have[k] = true;
      });
      (voces || []).forEach(function(k) {
        voices[k] = true;
      });
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain();
        master.gain.value = on ? 0.8 : 0;
        master.connect(ctx.destination);
        // To start playing: the effects, the base of the music and the stream. The rest, a few seconds into the first day.
        Object.keys(have).forEach(function(k) {
          if (!/music|ambient/.test(k) || k === 'sound.music.grow.base' || k === 'sound.ambient.arroyo') {
            load(k);
          }
        });
        setTimeout(function() {
          Object.keys(have).forEach(function(k) {
            load(k);
          });
        }, 6000);
        // The voices too, so each one starts at its moment and not after its download.
        Object.keys(voices).forEach(function(k) {
          load(k, 'voces');
        });
      } catch (e) {
        ctx = null;
      }
    },

    activo: function(si) {
      on = si;
      if (master) {
        master.gain.value = on ? 0.8 : 0;
      }
    },

    /** The key that will really sound for a key: itself, its reserve or '' (a made note, or nothing). */
    cual: function(key) {
      return have[key] ? key : (RESERVA[key] && have[RESERVA[key]] ? RESERVA[key] : '');
    },

    /**
     * Plays a sound by its key. opts: rate (pitch), vol.
     *
     * @param {string} key
     * @param {Object} opts
     */
    toca: function(key, opts) {
      if (!ctx || !on) {
        return;
      }
      opts = opts || {};
      var real = this.cual(key);
      var rate = opts.rate || 1;
      var vol = opts.vol === undefined ? 1 : opts.vol;
      if (!real) {
        if (NOTA[key]) {
          note(NOTA[key], rate, vol);
        }
        return;
      }
      Promise.resolve(load(real)).then(function(buffer) {
        if (!buffer) {
          return;
        }
        var src = ctx.createBufferSource();
        src.buffer = buffer;
        src.playbackRate.value = rate;
        var gain = ctx.createGain();
        gain.gain.value = vol;
        src.connect(gain);
        gain.connect(master);
        src.start();
      });
    },

    /** A step of the scale that goes up while sugar is picked in a row (0 to 9). */
    escala: function(step) {
      this.toca('sound.sugar', {rate: ESCALA[Math.min(9, step)], vol: 0.8});
    },

    /** A loop by its name (ambient, music…): it fades in over what was in that name. key '' stops it. */
    bucle: function(name, key, vol, rate) {
      if (!ctx) {
        return;
      }
      var real = key ? this.cual(key) : '';
      var cur = loops[name];
      if (cur && cur.key === real) {
        cur.gain.gain.setTargetAtTime(vol, ctx.currentTime, 0.4);
        if (cur.src) {
          cur.src.playbackRate.setTargetAtTime(rate || 1, ctx.currentTime, 0.6);
        }
        return;
      }
      if (cur) {
        cur.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
        var old = cur;
        setTimeout(function() {
          try {
            old.src.stop();
          } catch (e) {
            // Not started yet.
          }
        }, 1500);
      }
      if (!real) {
        delete loops[name];
        return;
      }
      var entry = {key: real, gain: ctx.createGain(), src: null};
      entry.gain.gain.value = 0;
      entry.gain.connect(master);
      loops[name] = entry;
      Promise.resolve(load(real)).then(function(buffer) {
        if (!buffer || loops[name] !== entry) {
          return;
        }
        entry.src = ctx.createBufferSource();
        entry.src.buffer = buffer;
        entry.src.loop = true;
        entry.src.playbackRate.value = rate || 1;
        entry.src.connect(entry.gain);
        entry.src.start();
        entry.gain.gain.setTargetAtTime(vol, ctx.currentTime, 0.5);
      });
    },

    /**
     * The music of the play. By day, three layers of exactly 40 s that start and end
     * together: the base always, the pulse with one thing asking for the player, the hurry with two or more; and with
     * two or more the bar goes from 96 to 108 beats a minute: the three layers give way, on a bar line, to the whole
     * mix at 108 (bar n starts at n × 2,5 s at 96 and at n × 2,2222 s at 108), and come back the same way. At dusk,
     * the dusk piece once (with its two low notes that repeat if the sugar does not reach the night); by night, the
     * lullaby in a loop (the one of 12 s for the long nights).
     *
     * @param {number} urgent how many things ask for the player (-1 stops the music)
     * @param {string} modo dia, tarde or noche
     * @param {Object} o corta: the sugar does not reach tonight; larga: the night lasts 12 s
     */
    musica: function(urgent, modo, o) {
      if (!ctx) {
        return;
      }
      o = o || {};
      var now = ctx.currentTime;
      var VOL = 0.55;
      var BAR = 2.5;
      var BAR108 = 40 / 18;
      var ready = function(key) {
        return buffers[key] && !buffers[key].then ? buffers[key] : null;
      };
      var fuente = function(key, when, offset, loop, vol) {
        var b = ready(key);
        if (!b) {
          return null;
        }
        var src = ctx.createBufferSource();
        var gain = ctx.createGain();
        src.buffer = b;
        src.loop = loop;
        gain.gain.value = vol;
        src.connect(gain);
        gain.connect(master);
        src.start(when, loop ? offset % b.duration : offset);
        return {src: src, gain: gain};
      };
      var para = function(x, when, slow) {
        if (x) {
          x.gain.gain.setTargetAtTime(0, when || now, slow || 0.03);
          try {
            x.src.stop((when || now) + (slow || 0.03) * 8);
          } catch (e) {
            // Already stopped.
          }
        }
        return null;
      };
      var capas = function(when, offset, n) {
        M.t0 = when - offset;
        M.tempo = 96;
        M.capas = {base: fuente('sound.music.grow.base', when, offset, true, VOL),
          pulso: fuente('sound.music.grow.pulso', when, offset, true, n >= 1 ? VOL : 0),
          apuro: fuente('sound.music.grow.apuro', when, offset, true, n >= 2 ? VOL : 0)};
      };
      var fuera = function(slow) {
        if (M.capas) {
          M.capas.base = para(M.capas.base, now, slow);
          M.capas.pulso = para(M.capas.pulso, now, slow);
          M.capas.apuro = para(M.capas.apuro, now, slow);
          M.capas = null;
        }
        M.todo = para(M.todo, now, slow);
      };
      if (urgent < 0 || !on) {
        fuera(0.1);
        M.tarde = para(M.tarde);
        M.aviso = para(M.aviso);
        M.noche = para(M.noche, now, 0.1);
        M.modo = '';
        return;
      }
      if (modo !== M.modo) {
        if (modo === 'dia') {
          M.noche = para(M.noche, now, 0.2);
          M.tarde = para(M.tarde);
          M.aviso = para(M.aviso);
          if (!ready('sound.music.grow.base')) {
            return;
          }
          capas(now + 0.05, 0, urgent);
          M.hasta = 0;
        } else if (modo === 'tarde') {
          // The dusk comes in as the base goes out, in three tenths of a second.
          fuera(0.1);
          M.tarde = fuente('sound.music.grow.tarde', now + 0.02, 0, false, VOL);
          M.aviso = o.corta ? fuente('sound.music.grow.tarde.aviso', now + 0.02, 0, false, VOL) : null;
        } else if (modo === 'noche') {
          fuera(0.1);
          M.aviso = para(M.aviso, now, 0.08);
          M.noche = fuente(o.larga && ready('sound.music.grow.noche.12') ? 'sound.music.grow.noche.12' : 'sound.music.grow.noche', now + 0.02, 0, true, VOL);
        }
        M.modo = modo;
        return;
      }
      if (modo === 'tarde' && !o.corta) {
        M.aviso = para(M.aviso, now, 0.08);
      }
      if (modo !== 'dia' || now < M.hasta) {
        return;
      }
      if (M.tempo === 96 && M.capas) {
        // A layer that came after the start joins the others where they are.
        ['pulso', 'apuro'].forEach(function(k) {
          if (!M.capas[k]) {
            M.capas[k] = fuente('sound.music.grow.' + k, now + 0.05, now + 0.05 - M.t0, true, 0);
          }
        });
        if (M.capas.pulso) {
          M.capas.pulso.gain.gain.setTargetAtTime(urgent >= 1 ? VOL : 0, now, 0.3);
        }
        if (M.capas.apuro) {
          M.capas.apuro.gain.gain.setTargetAtTime(urgent >= 2 ? VOL : 0, now, 0.3);
        }
        if (urgent >= 2 && ready('sound.music.grow.apuro.108')) {
          // To 108 on the next bar line: the whole mix takes over from the three layers, in the same bar.
          var pos = (now - M.t0) % 40;
          var bar = Math.ceil((pos + 0.06) / BAR);
          var when = now + bar * BAR - pos;
          M.capas.base = para(M.capas.base, when);
          M.capas.pulso = para(M.capas.pulso, when);
          M.capas.apuro = para(M.capas.apuro, when);
          M.capas = null;
          M.todo = fuente('sound.music.grow.apuro.108', when, (bar % 16) * BAR108, true, VOL);
          M.t108 = when - (bar % 16) * BAR108;
          M.tempo = 108;
          M.hasta = when + 4 * BAR108;
        }
      } else if (M.tempo === 108 && urgent < 2) {
        // Back to 96 on the next bar line, with the layers that the play asks for now.
        var p = (now - M.t108) % (16 * BAR108);
        var b = Math.ceil((p + 0.06) / BAR108);
        var back = now + b * BAR108 - p;
        M.todo = para(M.todo, back);
        capas(back, (b % 16) * BAR, urgent);
        M.hasta = back + 2 * BAR;
      }
    },

    /**
     * The voice of a line, if it is recorded: resolves when it ends. With no recording, it resolves after the time it
     * takes to read it.
     *
     * @param {string} key voice.say.<who>.<hash>
     * @param {string} text
     * @return {Promise}
     */
    voz: function(key, text) {
      var read = Math.max(1500, 700 + String(text).length * 55);
      if (!ctx || !on || !voices[key]) {
        return new Promise(function(done) {
          setTimeout(done, read);
        });
      }
      return Promise.resolve(load(key, 'voces')).then(function(buffer) {
        return new Promise(function(done) {
          if (!buffer) {
            setTimeout(done, read);
            return;
          }
          var src = ctx.createBufferSource();
          var over = false;
          var end = function() {
            if (!over) {
              over = true;
              Sonido.sonando--;
              done();
            }
          };
          src.buffer = buffer;
          src.connect(master);
          src.onended = end;
          Sonido.sonando++;
          Sonido.maxVoces = Math.max(Sonido.maxVoces, Sonido.sonando);
          Sonido.dichas.push([key, Math.round(buffer.duration * 1000)]);
          src.start();
          setTimeout(end, buffer.duration * 1000 + 400);
        });
      });
    },

    /** How many voices sound now, the most that have sounded at once, and each one said with its length in ms. */
    sonando: 0, maxVoces: 0, dichas: [],

    /**
     * Records everything that goes to the speakers (for the videos of the tests). Returns a function that stops it and
     * resolves with the recording as a data URL.
     */
    graba: function() {
      var dest = ctx.createMediaStreamDestination();
      master.connect(dest);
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
    }
  };

  /** The game is left: what sounds stops and the audio of the game is closed. */
  Sonido.cierra = function() {
    Object.keys(loops).forEach(function(name) {
      try {
        loops[name].src.stop();
      } catch (e) {
        // Already stopped.
      }
    });
    if (ctx && ctx.close) {
      ctx.close();
    }
    ctx = null;
  };

  window.TesapeGrowSound = Sonido;
})();
