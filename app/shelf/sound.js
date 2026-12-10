/* The sounds of «Estantes revueltos» (app/shelf/game.js): the recorded ones, from the art packs of the site by key (url), and
   for what has none, a short gesture synthesized in the browser. TesapeShelfSound.toca(name, arg).
   @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
   @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later */
window.TesapeShelfSound = (function() {
  'use strict';
  var ctx = null, on = true, master = null, beatTimer = null;
  // Where a sound is, by its key (the game points it at the art packs); '' if there is none.
  var url = function(key) {
    return 'arte/estantes/sonido/' + key + '.mp3';
  };
  function init() {
    if (ctx) {
      return;
    }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) {
      return;
    }
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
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
  function noise(dur, vol, hp) {
    if (!ctx || !on) {
      return;
    }
    var n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) {
      d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    }
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b;
    f.type = 'highpass';
    f.frequency.value = hp || 1200;
    g.gain.value = vol || 0.15;
    s.connect(f);
    f.connect(g);
    g.connect(master);
    s.start();
  }
  var SOUNDS = {
    cae: function() { tone(140, 0.12, 'sine', 0.35, 0.6); noise(0.05, 0.08, 800); },
    funde: function(n) { var b = 440 * Math.pow(1.19, Math.min(n || 1, 6) - 1); tone(b, 0.14, 'triangle', 0.25, 1.5); tone(b * 1.5, 0.18, 'triangle', 0.18, 1, 0.07); },
    libro: function() { [523, 659, 784].forEach(function(f, i) { tone(f, 0.22, 'triangle', 0.22, 1, i * 0.08); }); noise(0.15, 0.06, 2500); },
    nudo: function() { tone(160, 0.3, 'square', 0.12, 0.7); noise(0.2, 0.08, 400); },
    suelta: function() { tone(330, 0.15, 'triangle', 0.15, 1.6); },
    mira: function() { tone(900, 0.08, 'sine', 0.12, 1.3); tone(1200, 0.08, 'sine', 0.1, 1, 0.07); },
    risa: function() { for (var i = 0; i < 4; i++) { tone(260 - i * 15, 0.08, 'square', 0.07, 1.1, i * 0.09); } },
    gana: function() { [523, 659, 784, 1047].forEach(function(f, i) { tone(f, 0.35, 'triangle', 0.25, 1, i * 0.14); }); },
    pierde: function() { [392, 330, 262].forEach(function(f, i) { tone(f, 0.35, 'sine', 0.22, 1, i * 0.18); }); },
    toque: function() { tone(600, 0.06, 'sine', 0.15); },
    nope: function() { tone(180, 0.15, 'square', 0.1); },
    sujeta: function() { tone(220, 0.3, 'triangle', 0.2, 1.4); }
  };
  function latido(bpm) {
    if (beatTimer) {
      clearTimeout(beatTimer);
      beatTimer = null;
    }
    if (!bpm) {
      return;
    }
    var gap = Math.max(60000 / bpm, 80);
    (function beat() {
      tone(70, 0.12, 'sine', 0.4, 0.6);
      tone(60, 0.1, 'sine', 0.3, 0.6, 0.11);
      beatTimer = setTimeout(beat, gap);
    })();
  }
  // The recorded sounds: where there is one, it plays; the rest, synthesized.
  var FILES = {cae: 'sound.shelf.drop', libro: 'sound.shelf.book', nudo: 'sound.shelf.knot', nope: 'sound.shelf.nope',
    mira: 'sound.shelf.look', risa: 'sound.shelf.giggle'};
  function file(name, arg) {
    var key = name === 'funde' ? 'sound.shelf.fuse.' + Math.max(1, Math.min(6, arg || 1)) : FILES[name];
    if (!key) {
      return false;
    }
    var src = url(key);
    if (!src) {
      return false;
    }
    var a = new Audio(src);
    a.volume = 0.9;
    var p = a.play();
    if (p && p.catch) {
      p.catch(function() { /* not allowed yet: nothing */ });
    }
    return true;
  }
  return {
    url: function(f) {
      url = f;
    },
    init: init,
    toca: function(name, arg) {
      init();
      if (!on) {
        return;
      }
      if (file(name, arg)) {
        return;
      }
      if (SOUNDS[name]) {
        SOUNDS[name](arg);
      }
    },
    latido: function(bpm) {
      init();
      latido(bpm);
    },
    activo: function(v) {
      on = v;
      if (!v) {
        latido(0);
      }
    },
    ctx: function() {
      return ctx;
    }
  };
})();
