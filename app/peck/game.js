/**
 * «Ojo de pájaro»: the game of a node `peck` of a scene, played in the moment of its place (app/peck.js opens it). The
 * student is a blue tit that feeds its chicks with the moths that show on the bark; the moths left have young like
 * them, and morning after morning the trunk fills with the ones that hide. This file draws and listens; the rules are
 * in pecksim.js, which the server plays again.
 *
 * - The engine is the place's, lent: the game is a scene of its own in it, at 1440 × 810, and goes with what it loaded
 *   when it closes.
 * - Its pictures and sounds come from the art packs of the site by their key (GO.url); its words, from the language
 *   strings; what the student's character remembers of it, from the server (each game takes its notes back).
 * - Each game ended goes out as one event of the scene, with the seed the server gave and its seal: the server says
 *   whether it was won and whether the bet was right.
 * - The world goes by the clock in steps of a twentieth of a second (PeckSim.step); Phaser draws as often as it can.
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function() {
  'use strict';

  /**
   * Opens the game.
   *
   * @param {Object} GO root (its layer), game (the engine of the place, lent), host (what the frame fits in), place
   *     (fn(left, top, width, height): where the canvas of the engine goes), base (the address of app/peck/), level,
   *     seed and seal (given by the server), memory (of the character), presented, names (druida, embrollo), text
   *     (fn(key, a)), texts (the lines), url (fn(key): a piece of the art packs), three (fn: three.js), still, muted,
   *     params (of the tests), onplay(event), onwon(), onleave().
   * @return {Object} close()
   */
  window.TesapePeckGame = function(GO) {
  var M = window.PeckSim;
  var T = GO.texts.T;
  var Q = {get: function(k) {
    var v = (GO.params || {})[k];
    return v === undefined || v === null ? null : String(v);
  }};
  var U = GO.url;
  var WD = GO.text;
  var Sonido = window.TesapePeckSound;
  var Kapo = window.TesapeFlyKapo;
  Sonido.url = U;
  var W = 1440, H = 810, STEPMS = 1000 / M.TPS;
  var RAPIDO = parseFloat(Q.get('rapido') || '1') || 1;
  var BOT = Q.get('bot') || '';
  // Tests: with mano=n the automatic player waits for n moths caught by real touches before it plays.
  var MANO = parseInt(Q.get('mano') || '0', 10) || 0;
  var NIVELES = ['abedul', 'hollin', 'troncos'];
  var NOMBRES = {abedul: WD('abedul'), hollin: WD('hollin'), troncos: WD('troncos')};
  var DE = {abedul: WD('de_abedul'), hollin: WD('de_hollin'), troncos: WD('de_troncos')};
  // Where the bird waits, where the creature sits and where its nose is, by place.
  var RAMA = {abedul: [1180, 330], hollin: [1180, 330], troncos: [720, 210]};
  var KAPO = {abedul: [120, 590, 380, 730], hollin: [120, 590, 380, 730], troncos: [630, 606, 890, 746]};
  var NARIZ = {abedul: [250, 650], hollin: [250, 650], troncos: [760, 666]};
  // Where the Embrollo floats when he is not blowing.
  var REPOSO = {abedul: [1290, 170], hollin: [1290, 170], troncos: [1360, 170]};
  var MOTH = 34;
  /** What is listened to out of the game, to let it go when the game closes. */
  var offs = [];
  var on = function(target, type, fn, capture) {
    target.addEventListener(type, fn, !!capture);
    offs.push(function() {
      target.removeEventListener(type, fn, !!capture);
    });
  };
  var cerrado = false;
  var setTimeout = function(fn, ms) {
    // Nothing of a game that has closed goes on.
    return window.setTimeout(function() {
      if (!cerrado) {
        fn();
      }
    }, ms);
  };
  var esc = function(x) {
    return String(x).replace(/[&<>"]/g, function(c) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c];
    });
  };

  // What the character remembers (from the server): places won and whether with the star, the record of each place,
  // lines already said, games lost in a row on each place, settings. It goes back with each game (notas): the device
  // keeps nothing. A place never won nor lost is played the first time (gentler rations), as the server decides.
  var M0 = GO.memory || {};
  var mem = {ganado: {}, estrella: {}, dicho: {}, derrotas: Object.assign({}, M0.loss || {}), jugado: {}, record: {},
    ajustes: {sinprisa: GO.calm && GO.calm() !== null ? !!GO.calm() : !!(M0.set || {}).calm, menos: !!(M0.set || {}).less, sonido: !(M0.set || {}).mute && !GO.muted}};
  Object.keys(M0.won || {}).forEach(function(l) {
    mem.ganado[l] = 1;
    mem.jugado[l] = 1;
    if (M0.won[l] >= 2) {
      mem.estrella[l] = 1;
    }
  });
  Object.keys(M0.best || {}).forEach(function(l) {
    mem.record[l] = Math.round(M0.best[l] / M.TPS);
  });
  Object.keys(M0.loss || {}).forEach(function(l) {
    if (M0.loss[l] > 0) {
      mem.jugado[l] = 1;
    }
  });
  (M0.seen || []).forEach(function(k) {
    mem.dicho[k] = 1;
  });
  if (Q.get('sinprisa')) {
    mem.ajustes.sinprisa = true;
  }
  if (GO.still || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    mem.ajustes.menos = true;
  }
  function guarda() {
    // Nothing to keep on the device: the notes go with the next game.
  }
  function notas() {
    return {seen: Object.keys(mem.dicho).filter(function(k) {
      return /^[a-z0-9_]{1,20}$/.test(k);
    }), set: {calm: !!mem.ajustes.sinprisa, less: !!mem.ajustes.menos, mute: !mem.ajustes.sonido}};
  }
  /** The games of this node so far: the k-th has its own seed, the same the server gives it. */
  var jugadas = 0;
  /** A play won since the game opened: the node can go on from any card, whatever is played after it. */
  var ganadoAqui = false;
  var semillaDe = function(k) {
    return ((GO.seed + k * 104729) & 0x7fffffff) || 1;
  };

  // ---------- The frame: the scene and its interface, over the canvas of the engine ----------
  var iconoSvg = function(id) {
    return '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
  };
  var interruptor = function(k, label) {
    return '<button type="button" class="btn jg-interruptor" data-ajuste="' + k + '" aria-pressed="false"><span>' +
      esc(label) + '</span><i></i></button>';
  };
  GO.root.innerHTML = '<div id="sprite"></div><div id="marco"><div class="ao-escena" id="escena">' +
    '<canvas id="kapo" width="300" height="240" aria-hidden="true"></canvas>' +
    '<div id="criatura" hidden><i></i>' + esc((GO.pet || {}).name || WD('tu_criatura')) + '<small>' + esc(WD('tocala_huele')) +
    '</small></div>' +
    '<div class="ao-hud" id="hud" hidden><div class="ao-cena oj-nido" id="nido" aria-label="' + esc(WD('nido_label')) + '">' +
    '<svg viewBox="0 0 132 52" aria-hidden="true" id="nido-dibujo"><use href="#oj-nido"/><g id="pollos"></g></svg>' +
    '<div class="oj-nidoimg" id="nidoimg" hidden aria-hidden="true"><img src="' + esc(U('thing.ojo.nido.fondo')) +
    '" alt=""><i></i><i></i><i></i><i></i><img src="' + esc(U('thing.ojo.nido.frente')) + '" alt=""></div>' +
    '<span class="oj-huecos" id="huecos" aria-hidden="true"></span><b id="nido-texto"></b></div>' +
    '<div class="ao-noche oj-sol" id="sol" aria-label="' + esc(WD('sol_label')) + '"><svg class="ao-luna">' +
    '<use href="#oj-alba"/></svg><i id="sol-barra"></i><svg class="ao-sol"><use href="#oj-mediodia"/></svg>' +
    '<span id="sol-texto"></span></div></div>' +
    '<button type="button" class="btn jg-esquina" id="volver">' + iconoSvg('oj-volver') + '<span>' + esc(WD('volver')) +
    '</span></button>' +
    '<button type="button" class="btn jg-esquina" id="pausa" aria-pressed="false">' + iconoSvg('oj-pausa') + '<span>' +
    esc(WD('pausa')) + '</span></button>' +
    '<button type="button" class="btn jg-esquina" id="ajustes" aria-expanded="false" aria-controls="panel-ajustes"><span>' +
    esc(WD('ajustes')) + '</span></button>' +
    '<div class="ao-entrada cm-en-pausa" id="en-pausa" hidden><div class="ao-tarjeta"><h2>' + esc(WD('en_pausa')) +
    '</h2><button type="button" class="btn btn-main ao-jugar" id="seguir-pausa">' + iconoSvg('oj-jugar') + esc(WD('seguir')) +
    '</button></div></div>' +
    '<div id="panel-ajustes" hidden>' + interruptor('sinprisa', WD('sinprisa')) +
    interruptor('menos', WD('menos_movimiento')) + interruptor('sonido', WD('sonido')) + '</div>' +
    '<div id="bocadillo" hidden><i></i><div><b class="quien"></b><p></p></div></div>' +
    '<div id="mano" hidden><i></i><img src="' + esc(GO.base + 'mano.svg') + '" alt=""><span></span></div>' +
    '<div id="gira"><p>' + esc(WD('gira')) + '</p></div>' +
    '<div class="ao-entrada" id="entrada"><div class="ao-tarjeta"><div class="ao-premio oj-portada" id="portada"></div>' +
    '<h1>' + esc(WD('tarjeta_1')) + '<br>' + esc(WD('tarjeta_2')) + '</h1><p class="oj-meta" id="meta-tarjeta"></p>' +
    '<ul class="ao-piedras" id="piedras" aria-label="' + esc(WD('nivel')) + '"></ul>' +
    '<button type="button" class="btn btn-main ao-jugar" id="jugar">' + iconoSvg('oj-jugar') + esc(WD('jugar')) +
    '</button></div></div>' +
    '<div class="ao-entrada" id="mediodia" hidden></div>' +
    '<div class="ao-entrada" id="final" hidden></div><pre id="medidas" hidden></pre></div></div>';
  // The pictures the styles name, from the art packs.
  [['--peck-portrait-druida', 'portrait.druida-mayor'], ['--peck-cara-embrollo', 'ui.fly.cara-embrollo'],
    ['--peck-pollos', 'thing.ojo.pollos']].forEach(function(v) {
    var u = U(v[1]);
    GO.root.style.setProperty(v[0], u ? 'url("' + u + '")' : 'none');
  });
  GO.root.classList.toggle('menos', !!mem.ajustes.menos);

  var $ = function(id) {
    return GO.root.querySelector('#' + id);
  };
  var nivel = GO.level || 'abedul';
  if (NIVELES.indexOf(nivel) < 0) {
    nivel = 'abedul';
  }
  var juego = null;
  var OJ = window.OJ = {listo: false, juego: null, resultado: null, rapido: 0, envio: null,
    // For the tests: the size the painted forest is drawn at, and the box the touches are measured against.
    fondo: function() {
      return imgEscena && imgEscena.visible ? [imgEscena.displayWidth, imgEscena.displayHeight] : null;
    },
    caja: function() {
      var r = $('escena').getBoundingClientRect();
      return [r.left, r.top, r.width, r.height];
    }};

  // ---------- The game scales the scene whole; the bands of a screen taller than 16:9 carry on the wood ----------
  function escala() {
    var r = GO.host.getBoundingClientRect();
    var k = Math.min(r.width / W, r.height / H) || 1;
    var w = Math.round(W * k), h = Math.round(H * k);
    var left = Math.round((r.width - w) / 2), top = Math.round((r.height - h) / 2);
    GO.root.style.setProperty('--k', k);
    GO.host.style.background = 'linear-gradient(180deg, #cfe3ea 0 50%, #4f5a36 50% 100%)';
    if (GO.place) {
      GO.place(left, top, w, h);
    }
  }
  on(window, 'resize', escala);

  // ---------- One palette for the bark and the moths: colour 0 (pale, speckled) to 8 (black) ----------
  var PALE = [234, 229, 216], DARK = [38, 35, 33];
  function tono(v) {
    var k = Math.max(0, Math.min(8, v)) / 8;
    k = Math.pow(k, 0.9);
    return [0, 1, 2].map(function(i) {
      return Math.round(PALE[i] + (DARK[i] - PALE[i]) * k);
    });
  }
  function css(rgb, a) {
    return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + (a === undefined ? 1 : a) + ')';
  }
  // A soft random of its own for what is only drawn (never the simulator's).
  function hash(n) {
    n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
    n ^= n >>> 13;
    n = Math.imul(n, 0xc2b2ae35);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  // The grain both share: small flecks a few shades darker and lighter than the base, and on the bark the birch's
  // dark lenticels. The moth's wings carry the same flecks, so a moth of the bark's colour melts into it.
  function motea(ctx, x0, y0, w, h, v, n, semilla, tam) {
    for (var i = 0; i < n; i++) {
      var r1 = hash(semilla + i * 3), r2 = hash(semilla + i * 3 + 1), r3 = hash(semilla + i * 3 + 2);
      var dv = r3 < 0.5 ? 3 + r3 * 4 : -2 - (r3 - 0.5) * 4;
      ctx.fillStyle = css(tono(v + dv), 0.55);
      var s = (tam || 1) * (0.8 + r3 * 1.8);
      ctx.fillRect(x0 + r1 * w, y0 + r2 * h, s, s * (0.6 + r1));
    }
  }
  function corteza(b, w, h, semilla) {
    var cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = css(tono(b));
    ctx.fillRect(0, 0, w, h);
    motea(ctx, 0, 0, w, h, b, Math.round(w * h / 22), semilla, 1.4);
    // Birch lenticels: short dark dashes across the trunk; on soot, dark on dark.
    for (var i = 0; i < Math.round(h / 9); i++) {
      var y = hash(semilla + 900 + i) * h, x = hash(semilla + 1900 + i) * w, ln = 18 + hash(semilla + 2900 + i) * 60;
      ctx.fillStyle = css(tono(b + 5), 0.5);
      ctx.fillRect(x, y, ln, 2 + hash(semilla + 3900 + i) * 3);
    }
    // The round of the trunk: darker at both sides.
    var g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(0,0,0,.42)');
    g.addColorStop(0.16, 'rgba(0,0,0,.08)');
    g.addColorStop(0.5, 'rgba(255,255,255,.04)');
    g.addColorStop(0.84, 'rgba(0,0,0,.08)');
    g.addColorStop(1, 'rgba(0,0,0,.45)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    return cv;
  }
  // A peppered moth at rest, head up, wings flat in a wide triangle, at double size (120 × 96).
  function polilla(c) {
    var cv = document.createElement('canvas');
    cv.width = 120;
    cv.height = 96;
    var ctx = cv.getContext('2d');
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(60, 14);
    ctx.bezierCurveTo(78, 18, 104, 50, 114, 76);
    ctx.bezierCurveTo(94, 84, 72, 80, 60, 66);
    ctx.bezierCurveTo(48, 80, 26, 84, 6, 76);
    ctx.bezierCurveTo(16, 50, 42, 18, 60, 14);
    ctx.closePath();
    ctx.fillStyle = css(tono(c));
    ctx.fill();
    ctx.clip();
    motea(ctx, 0, 0, 120, 96, c, 340, 7000 + c * 101, 2);
    // Two faint wavy lines across each wing, as the real one has.
    ctx.strokeStyle = css(tono(c + 3), 0.45);
    ctx.lineWidth = 2;
    [40, 58].forEach(function(y) {
      ctx.beginPath();
      ctx.moveTo(10, y + 14);
      ctx.quadraticCurveTo(36, y - 4, 60, y + 4);
      ctx.quadraticCurveTo(84, y - 4, 110, y + 14);
      ctx.stroke();
    });
    ctx.restore();
    // The edge, very faint: a careful eye finds it.
    ctx.strokeStyle = css(tono(c + 2), 0.35);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(60, 14);
    ctx.bezierCurveTo(78, 18, 104, 50, 114, 76);
    ctx.bezierCurveTo(94, 84, 72, 80, 60, 66);
    ctx.bezierCurveTo(48, 80, 26, 84, 6, 76);
    ctx.bezierCurveTo(16, 50, 42, 18, 60, 14);
    ctx.stroke();
    // The body and the antennae.
    ctx.fillStyle = css(tono(c + 1));
    ctx.beginPath();
    ctx.ellipse(60, 40, 6, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = css(tono(c + 2), 0.8);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(57, 18);
    ctx.quadraticCurveTo(50, 8, 42, 4);
    ctx.moveTo(63, 18);
    ctx.quadraticCurveTo(70, 8, 78, 4);
    ctx.stroke();
    return cv;
  }
  var TEX = [];
  for (var ci = 0; ci <= M.CMAX; ci++) {
    TEX.push(polilla(ci));
  }
  // The painted moths (spr.ojo.polilla.<shade>: nine shades, frames of 120 × 96 at double size, at rest, opening and
  // flying): their resting frame replaces the drawn one in the cards as each loads.
  for (var gi = 0; gi <= M.CMAX; gi++) {
    (function(c) {
      var im = new Image();
      im.onload = function() {
        var ctx = TEX[c].getContext('2d');
        ctx.clearRect(0, 0, 120, 96);
        ctx.drawImage(im, 0, 0, 120, 96, 0, 0, 120, 96);
      };
      var u = U('spr.ojo.polilla.' + c);
      if (u) {
        im.src = u;
      }
    })(gi);
  }
  // A moth as a small picture for the cards (52 × 42).
  function icono(c) {
    var cv = document.createElement('canvas');
    cv.width = 104;
    cv.height = 84;
    cv.getContext('2d').drawImage(TEX[c], 0, 0, 104, 84);
    return cv;
  }

  // ---------- Lines: each said once in the life of the player, unless «siempre» ----------
  var bocadilloHasta = 0;
  function di(clave, siempre) {
    var l = T[clave];
    if (Q.get('callado') || !l || (!siempre && mem.dicho[clave])) {
      return false;
    }
    mem.dicho[clave] = 1;
    guarda();
    var b = $('bocadillo');
    voz(l);
    // Over the end card the line is only heard; over a noon card it is written inside the card.
    if (!$('final').hidden) {
      return true;
    }
    var voz2 = $('mediodia').hidden ? null : $('mediodia').querySelector('.oj-voz');
    if (voz2) {
      voz2.innerHTML = '<b>' + esc(l.who === 'embrollo' ? GO.names.embrollo : GO.names.druida) + ':</b> ' + esc(l.t);
      voz2.classList.toggle('embrollo', l.who === 'embrollo');
      return true;
    }
    // On the ground in front, clear of the moths' bark and of the creature.
    b.classList.add('suelo');
    b.classList.toggle('embrollo', l.who === 'embrollo');
    b.querySelector('.quien').textContent = l.who === 'embrollo' ? GO.names.embrollo : GO.names.druida;
    b.querySelector('p').textContent = l.t;
    b.hidden = false;
    bocadilloHasta = performance.now() + 1600 + l.t.length * 60;
    return true;
  }
  function enCola(claves) {
    if (!juego) {
      return;
    }
    claves.forEach(function(k) {
      juego.lineas.push(k);
    });
  }
  // ---------- Voices: voice.say.<who>.<FNV-1a of the text>, from the packs; in another language, read ----------
  var sonando = null, cola = [];
  // For the checks: what the soot cloud shows now.
  OJ.nube = function() {
    return {humo: juego && juego.humo, vis: imgHumo.map(function(i) {
      return i.visible;
    }), tex: imgHumo.map(function(i) {
      return i.texture.key;
    }), alfa: imgHumo.map(function(i) {
      return i.alpha;
    })};
  };
  function voz(l) {
    var key = GO.texts.clave(l.who, l.t);
    if (!U(key) || !mem.ajustes.sonido || Q.get('mudo')) {
      return;
    }
    cola.push(key);
    if (!sonando) {
      siguiente();
    }
  }
  function siguiente() {
    var key = cola.shift();
    if (!key) {
      sonando = null;
      return;
    }
    sonando = new Audio(U(key));
    Sonido.conecta(sonando);
    sonando.onended = sonando.onerror = siguiente;
    var p = sonando.play();
    if (p && p.catch) {
      p.catch(siguiente);
    }
  }

  // The drawn hand: still or pressing, in scene pixels, with its words kept inside the scene.
  function mano(x, y, modo, texto) {
    var m = $('mano');
    if (x === null || Q.get('callado')) {
      m.hidden = true;
      return;
    }
    m.hidden = false;
    m.querySelector('span').textContent = texto || '';
    m.style.left = x + 'px';
    m.style.top = y + 'px';
    m.classList.toggle('aprieta', modo === 'aprieta');
    // Low on the scene, the words go over the hand: under it they fell on the druid's bubble (at 1024 too).
    m.classList.toggle('arriba', y > H - 260);
    var sp = m.querySelector('span'), w = sp.offsetWidth, dx = 0;
    if (w) {
      var izq = x - w * 0.3;
      if (izq < 14) {
        dx = 14 - izq;
      } else if (izq + w > W - 14) {
        dx = W - 14 - (izq + w);
      }
    }
    sp.style.marginLeft = dx + 'px';
  }

  // ---------- The card: the three places ----------
  function abierto(l) {
    // In the adventure, each level is its own place on the path: the card plays the level of the node.
    return l === GO.level || !!Q.get('abre');
  }
  // What the nest asks this morning (the first one before the game starts).
  function racionDe(l) {
    var r = M.LEVELS[l].ration;
    return juego && juego.s.level === l ? r[Math.max(0, juego.s.morn - 1)] : r[0];
  }
  function pideDe(l) {
    return M.LEVELS[l].need - (mem.derrotas[l] ? 1 : 0);
  }
  function segundos(t) {
    return Math.round(t / M.TPS);
  }
  function metaTexto(l) {
    var r = M.LEVELS[l].ration;
    return WD('meta_txt', {r: r.join(', '), n: pideDe(l)}) + (mem.record[l] ? esc(WD('record_txt', mem.record[l])) : '');
  }
  function tarjeta() {
    var ul = $('piedras');
    ul.innerHTML = '';
    // A place after the first says at the door what it brings new, in a line that stands out.
    var nuevo = $('nuevo');
    if (!nuevo) {
      nuevo = document.createElement('p');
      nuevo.id = 'nuevo';
      nuevo.className = 'mg-nuevo';
      ul.parentNode.insertBefore(nuevo, ul);
    }
    var nt = WD('nuevo_' + nivel);
    nuevo.hidden = !nt || nt.charAt(0) === '[';
    nuevo.textContent = nuevo.hidden ? '' : nt;
    NIVELES.forEach(function(l) {
      var li = document.createElement('li');
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ao-piedra';
      b.setAttribute('aria-pressed', String(l === nivel));
      b.disabled = !abierto(l);
      b.innerHTML = (b.disabled ? '<svg class="ao-cerrada" aria-hidden="true"><use href="#oj-candado"/></svg>' : '') +
        '<span>' + esc(NOMBRES[l]) + '</span>' + (mem.record[l] ? '<small class="oj-record">' +
          esc(WD('record_piedra', mem.record[l])) + '</small>' : '') +
        (mem.estrella[l] ? '<span class="ao-marca oj-ganada">★</span>' :
          (abierto(l) ? '<span class="ao-marca oj-por-ganar" title="' + esc(WD('estrella_meta')) + '">☆</span>' : ''));
      if (!abierto(l)) {
        return;
      }
      var img = document.createElement('img');
      img.src = U('piedra.ojo.' + l);
      img.alt = '';
      img.className = 'oj-icono';
      b.insertBefore(img, b.firstChild);
      b.onclick = function() {
        nivel = l;
        tarjeta();
      };
      li.appendChild(b);
      ul.appendChild(li);
    });
    $('meta-tarjeta').innerHTML = metaTexto(nivel);
    $('portada').innerHTML = '<img src="' + esc(U('ui.peck.portada')) + '" alt="" width="200" height="160">';
    $('entrada').hidden = false;
    // Won already: «Seguir» first, and the play again only to better the mark.
    var sigue = $('seguir-tarjeta');
    var jugar = $('jugar');
    if (!sigue) {
      sigue = document.createElement('button');
      sigue.type = 'button';
      sigue.id = 'seguir-tarjeta';
      sigue.className = 'btn btn-main ao-jugar';
      sigue.textContent = WD('seguir');
      sigue.onclick = function() {
        if (GO.onwon) {
          GO.onwon();
        }
      };
      jugar.parentNode.insertBefore(sigue, jugar);
    }
    sigue.hidden = !ganadoAqui;
    jugar.classList.toggle('btn-main', !ganadoAqui);
    jugar.classList.toggle('ao-jugar', !ganadoAqui);
    jugar.classList.toggle('mg-mejorar', ganadoAqui);
    jugar.lastChild.textContent = WD(ganadoAqui ? 'mejorar' : 'jugar');
    $('final').hidden = true;
    $('mediodia').hidden = true;
    $('hud').hidden = true;
    $('criatura').hidden = true;
    $('bocadillo').hidden = true;
    GO.root.classList.toggle('dos-troncos', nivel === 'troncos');
    mano(null);
    Sonido.musica(null);
    if (scene) {
      fondo(nivel);
      ponPolillas([]);
    }
  }

  // ---------- Phaser: one scene; the forest drawn once a place, the moths as images, Graphics each frame ----------
  var scene = null, gFondo = null, gHumo = null, gTop = null, fondoDe = null, imgTroncos = [], imgPol = [], imgPajaro = null;
  var imgEmb = null, textos = [], imgEscena = null, escenaDe = null, imgHumo = [], imgEmbG = null, APIC = null,
    AEMB = null;
  // A frame of one of the painted clips at t seconds (the last held when it does not loop).
  function cuadro(anim, clip, t) {
    var cl = anim.clips[clip], n = cl.frames.length, k = Math.floor(t * cl.fps);
    return cl.frames[cl.loop ? k % n : Math.min(n - 1, Math.max(0, k))];
  }
  var game = GO.game;
  /** What the engine had before the game: what the game loads goes with it. */
  var antes = {textures: {}, json: {}};
  fetch(GO.base + 'interfaz.svg', {credentials: 'same-origin'}).then(function(r) {
    return r.ok ? r.text() : '';
  }).catch(function() {
    return '';
  }).then(function(svg) {
    if (cerrado) {
      return;
    }
    // The sprite goes inside the layer (never hidden with display: none: Chrome would not paint its gradients).
    $('sprite').innerHTML = svg;
    game.textures.getTextureKeys().forEach(function(k) {
      antes.textures[k] = true;
    });
    game.cache.json.getKeys().forEach(function(k) {
      antes.json[k] = true;
    });
    game.scene.add('peck', {key: 'peck', preload: carga, create: crea, update: actualiza}, true);
    escala();
  });
  function carga() {
    this.load.spritesheet('peck.pajaro', U('spr.herrerillo'), {frameWidth: 256, frameHeight: 256});
    this.load.image('peck.emb', U('ui.peck.embrollo'));
    for (var c = 0; c <= M.CMAX; c++) {
      if (U('spr.ojo.polilla.' + c)) {
        this.load.spritesheet('peck.polg.' + c, U('spr.ojo.polilla.' + c), {frameWidth: 120, frameHeight: 96});
      }
    }
    // The bird that pecks, the sooty Embrollo and his three clouds.
    if (U('spr.herrerillo.picotea')) {
      this.load.spritesheet('peck.picotea', U('spr.herrerillo.picotea'), {frameWidth: 256, frameHeight: 256});
      this.load.json('peck.anim.picotea', U('anim.spr.herrerillo.picotea'));
    }
    if (U('spr.ojo.embrollo')) {
      this.load.spritesheet('peck.embg', U('spr.ojo.embrollo'), {frameWidth: 244, frameHeight: 318});
      this.load.json('peck.anim.embg', U('anim.spr.ojo.embrollo'));
    }
    for (var v = 1; v <= 3; v++) {
      if (U('fx.ojo.hollin.' + v)) {
        this.load.image('peck.hollin.' + v, U('fx.ojo.hollin.' + v));
      }
    }
  }
  // The moth's texture: the painted one when it has loaded, the drawn one if not.
  function texPol(c) {
    return scene.textures.exists('peck.polg.' + c) ? 'peck.polg.' + c : 'peck.pol.' + c;
  }
  function crea() {
    scene = this;
    for (var c = 0; c <= M.CMAX; c++) {
      if (!this.textures.exists('peck.pol.' + c)) {
        this.textures.addCanvas('peck.pol.' + c, TEX[c]);
      }
    }
    gFondo = this.add.graphics();
    imgEscena = this.add.image(0, 0, '__WHITE').setOrigin(0, 0).setScale(0.5).setVisible(false);
    for (var i = 0; i < 2; i++) {
      imgTroncos.push(this.add.image(0, 0, '__WHITE').setOrigin(0, 0).setVisible(false));
    }
    for (i = 0; i < 20; i++) {
      imgPol.push(this.add.image(0, 0, 'peck.pol.0').setScale(0.5).setVisible(false));
    }
    gHumo = this.add.graphics();
    imgHumo = [this.add.image(0, 0, '__WHITE').setOrigin(0, 0).setVisible(false),
      this.add.image(0, 0, '__WHITE').setOrigin(0, 0).setVisible(false)];
    imgEmb = this.add.image(0, 0, this.textures.exists('peck.emb') ? 'peck.emb' : '__WHITE').setScale(0.55)
      .setVisible(false);
    APIC = this.cache.json.get('peck.anim.picotea');
    AEMB = this.cache.json.get('peck.anim.embg');
    if (AEMB && this.textures.exists('peck.embg')) {
      imgEmbG = this.add.sprite(0, 0, 'peck.embg', 0).setScale(AEMB.escala).setVisible(false)
        .setOrigin(AEMB.ancla[0] / AEMB.frame[0], AEMB.ancla[1] / AEMB.frame[1]);
    }
    imgPajaro = this.add.sprite(0, 0, 'peck.pajaro', 7).setScale(0.36).setVisible(false);
    gTop = this.add.graphics();
    for (i = 0; i < 8; i++) {
      textos.push(this.add.text(0, 0, '', {fontFamily: 'Lexend, sans-serif', fontSize: '28px', fontStyle: '700',
        color: '#ffffff', stroke: '#1d1410', strokeThickness: 7}).setOrigin(0.5, 0.5).setVisible(false));
    }
    // The child's own creature: its branch (fur, feathers or scales) and its colour, as the places draw it.
    var mio = GO.pet || {};
    Kapo.arranca($('kapo'), U('mdl.creature.2.' + (mio.coat || 'fur')) || U('mdl.creature.2.fur'), GO.three);
    $('kapo').style.filter = mio.filter && mio.filter !== 'none' ? mio.filter : '';
    OJ.listo = true;
    fondo(nivel);
    if (Q.get('jugar')) {
      empieza();
    } else {
      tarjeta();
    }
    escala();
  }
  // The forest of a place: the morning sky, birches far away, the ground, and the trunk (or trunks) where the moths
  // rest, in front. On soot, the far trunks and the haze go dark too.
  function escenaPintada(lv) {
    var k = 'peck.scene.' + lv;
    var pon = function() {
      if (fondoDe !== lv) {
        return;
      }
      escenaDe = lv;
      imgEscena.setTexture(k).setDisplaySize(W, H).setVisible(true);
      gFondo.setVisible(false);
      imgTroncos.forEach(function(im) {
        im.setVisible(false);
      });
    };
    if (scene.textures.exists(k)) {
      pon();
      return;
    }
    imgEscena.setVisible(false);
    gFondo.setVisible(true);
    if (!U('scene.ojo.' + lv)) {
      return;
    }
    scene.load.image(k, U('scene.ojo.' + lv));
    scene.load.once('complete', pon);
    scene.load.start();
  }
  function fondo(lv) {
    if (fondoDe === lv) {
      return;
    }
    fondoDe = lv;
    escenaDe = null;
    var g = gFondo, i, cfg = M.LEVELS[lv], hollin = lv === 'hollin';
    g.clear();
    g.fillGradientStyle(hollin ? 0x9aa3a6 : 0xbfe0ee, hollin ? 0x9aa3a6 : 0xbfe0ee, hollin ? 0xc9c6b8 : 0xf3efd9,
      hollin ? 0xc9c6b8 : 0xf3efd9, 1);
    g.fillRect(0, 0, W, 700);
    // Far birches, pale and thin, two rows.
    for (var row = 0; row < 2; row++) {
      for (i = 0; i < 16; i++) {
        var x = i * 96 + hash(i * 7 + row * 50) * 70 - 20, w = row ? 26 : 16;
        var bark = hollin ? (row ? 6 : 5) : (lv === 'troncos' && x > 720 ? (row ? 6 : 5) : 1);
        var tc = tono(bark);
        g.fillStyle(Phaser.Display.Color.GetColor(tc[0], tc[1], tc[2]), row ? 0.55 : 0.35);
        g.fillRect(x, 0, w, 700);
      }
    }
    g.fillGradientStyle(0x6f7f3e, 0x6f7f3e, 0x3f4a25, 0x3f4a25, 1);
    g.fillRect(0, 690, W, H - 690);
    for (i = 0; i < 70; i++) {
      g.fillStyle(i % 2 ? 0x87974a : 0x56632e, 1);
      var gx = hash(i + 700) * W, gy = 690 + hash(i + 800) * 110;
      g.fillTriangle(gx, gy, gx + 6, gy - 16 - hash(i + 900) * 20, gx + 12, gy);
    }
    // The branch where the bird waits.
    var rama = RAMA[lv];
    g.fillStyle(0x5a4630, 1);
    g.fillRoundedRect(rama[0] - 110, rama[1] + 26, 230, 14, 7);
    // The trunks, as canvases with their bark.
    imgTroncos.forEach(function(im) {
      im.setVisible(false);
    });
    cfg.trunks.forEach(function(t, k) {
      var key = 'peck.tronco.' + lv + '.' + k;
      if (!scene.textures.exists(key)) {
        scene.textures.addCanvas(key, corteza(t[2], t[1] - t[0] + 60, 700, 300 + k * 17 + t[2]));
      }
      imgTroncos[k].setTexture(key).setPosition(t[0] - 30, 0).setVisible(true);
    });
    // The roots into the ground.
    cfg.trunks.forEach(function(t) {
      var tc = tono(t[2] + 1);
      g.fillStyle(Phaser.Display.Color.GetColor(tc[0], tc[1], tc[2]), 1);
      g.fillTriangle(t[0] - 50, 720, t[0] - 30, 660, t[0] + 10, 700);
      g.fillTriangle(t[1] + 50, 720, t[1] + 30, 660, t[1] - 10, 700);
    });
    escenaPintada(lv);
  }
  // The moths of this generation onto the bark: each its shade, a little turned (only drawn).
  function ponPolillas(moths) {
    imgPol.forEach(function(im, i) {
      var m = moths[i];
      if (!m) {
        im.setVisible(false);
        return;
      }
      im.setTexture(texPol(m[1]), 0).setPosition(m[2], m[3]).setAngle((hash(i * 13 + juego.s.morn * 101) - 0.5) * 30)
        .setVisible(!!m[5]).setAlpha(1).setScale(0.5);
    });
  }

  // ---------- A game ----------
  function empieza() {
    Sonido.arranca();
    Sonido.activo(mem.ajustes.sonido);
    var seed = semillaDe(jugadas);
    var opts = {first: mem.jugado[nivel] || jugadas ? 0 : 1, ease: Math.min(2, mem.derrotas[nivel] || 0),
      steps: mem.ajustes.sinprisa ? 1 : 0};
    var c = M.course(nivel, seed);
    var s = M.start(nivel, c, opts);
    GO.root.classList.toggle('dos-troncos', nivel === 'troncos');
    fondo(nivel);
    juego = OJ.juego = {
      s: s, c: c, seed: seed, opts: opts, log: [], cola: [], acc: 0, ultimo: performance.now(), pausa: false,
      bot: BOT && !MANO ? window.PeckBots.make(BOT, seed * 7919 + 13) : null, fx: [], lineas: [], lineaHasta: 0, pajaro: null,
      olfato: null, emb: REPOSO[nivel].slice(), embEstado: 'reposo', embMs: 0, humo: null, padres: null,
      gens: [coloresDe(s)], quietoDesde: performance.now(), pistaCriatura: 0, ultimoFallo: 0, mediodiaMs: 0,
      prev: null, alimentados: 0
    };
    ponPolillas(s.moths);
    $('entrada').hidden = true;
    $('final').hidden = true;
    $('mediodia').hidden = true;
    $('hud').hidden = false;
    $('criatura').hidden = false;
    $('kapo').classList.remove('apagado');
    pintaPollos();
    var abre = {abedul: [GO.presented ? 'meta' : 'e_presenta', 'meta'], hollin: ['e_hollin', 'meta', 'hollin_regla'],
      troncos: ['e_troncos', 'meta', 'troncos_regla']}[nivel];
    // After a loss, three nests are enough: the help says so instead of the four of always.
    if (opts.ease) {
      abre = abre.filter(function(k) {
        return k !== 'meta';
      });
      abre.push('ayuda');
    }
    if (opts.ease === 2) {
      abre.push('ayuda2');
    }
    if (s.steps) {
      abre.push('sinprisa_on');
    }
    abre.push('tu_pajaro', 'toca');
    enCola(abre);
    // The morning waits for the first touch: the hand shows the moth that shows most.
    if (!juego.bot) {
      setTimeout(function() {
        if (juego && juego.s.morn === 0 && !juego.s.over) {
          var i = masVisible();
          if (i >= 0) {
            mano(juego.s.moths[i][2], juego.s.moths[i][3] + 6, 'aprieta', WD('toca_polilla'));
          }
        }
      }, 2400);
    }
    Sonido.musica(null);
    Sonido.prisa(0);
  }
  function coloresDe(s) {
    var per = [];
    s.moths.forEach(function(m) {
      while (per.length <= m[0]) {
        per.push([]);
      }
      per[m[0]].push(m[1]);
    });
    return per;
  }
  function masVisible() {
    var s = juego.s, c = juego.c, best = -1, bv = -1;
    s.moths.forEach(function(m, i) {
      if (!m[5]) {
        return;
      }
      var v = M.shows(m[1], c.trunks[m[0]].bark);
      if (v > bv) {
        bv = v;
        best = i;
      }
    });
    return best;
  }

  function toca(a) {
    if (!juego || juego.s.over) {
      return;
    }
    // The first touch of the game starts the first morning.
    if (juego.s.morn === 0 && juego.s.phase === 'w' && a[0] !== 'n' && a[0] !== 's') {
      juego.cola.push(['n']);
    }
    juego.cola.push(a);
  }

  function actualiza() {
    var now = performance.now();
    if (bocadilloHasta && now > bocadilloHasta) {
      $('bocadillo').hidden = true;
      bocadilloHasta = 0;
    }
    if (!juego) {
      dibuja(now);
      return;
    }
    if (juego.lineas.length && now > juego.lineaHasta && !juego.s.over) {
      var k = juego.lineas.shift();
      if (di(k, k === 'ayuda' || k === 'ayuda2' || k.indexOf('meta') === 0)) {
        juego.lineaHasta = now + 1700 + T[k].t.length * 60;
      }
    }
    var s = juego.s;
    var dt = Math.min(now - juego.ultimo, 250);
    juego.ultimo = now;
    if (!s.over && !juego.pausa) {
      juego.acc += dt * (OJ.rapido || RAPIDO);
      var vueltas = 0;
      while (juego.acc >= STEPMS && !s.over && vueltas < 40) {
        juego.acc -= STEPMS;
        vueltas++;
        paso();
        if (M.waiting(s) && !juego.cola.length && !juego.bot) {
          juego.acc = 0;
          break;
        }
      }
    }
    pistas(now);
    siguientePalabra(now);
    dibuja(now);
    hud();
  }

  function paso() {
    var s = juego.s;
    if (!juego.bot && BOT && MANO && s.eaten >= MANO) {
      juego.bot = window.PeckBots.make(BOT, juego.seed * 7919 + 13);
    }
    if (juego.bot) {
      // At noon the card stays a moment in sight before the automatic player goes on.
      var espera = s.phase === 'w' && s.morn > 0 && performance.now() - juego.mediodiaMs < 2600 / (OJ.rapido || RAPIDO);
      if (!espera) {
        var a = juego.bot.think(s, juego.c);
        if (a) {
          juego.cola.push(a);
        }
      }
    }
    var acts = [];
    while (juego.cola.length) {
      var x = juego.cola.shift();
      juego.log.push([s.t].concat(x));
      acts.push(x);
    }
    juego.prev = s.moths.map(function(m) {
      return m.slice();
    });
    M.step(s, acts, juego.c);
    // The music begins with each morning's sun (its phrase ends on the tonic at noon, 16 s or 32 s in «Sin prisa»):
    // the first morning of the first time, at the first peck, when the sun starts.
    if (s.phase === 'm' && !M.waiting(s) && juego.musicaDe !== s.morn) {
      juego.musicaDe = s.morn;
      Sonido.musica('dia');
    }
    eventos(s);
    if (s.over) {
      termina();
    }
  }

  // The words on the scene: one at a time. A new one waits until the one before has been read (0.9 s); the same words
  // twice in a row are said once.
  function palabra(texto, x, y, color) {
    var cola2 = juego.palabras || (juego.palabras = []);
    var ultima = cola2.length ? cola2[cola2.length - 1] : juego.fx.filter(function(f) {
      return f.k === 'txt';
    }).pop();
    if (ultima && ultima.txt === texto) {
      return;
    }
    if (cola2.length >= 3) {
      cola2.shift();
    }
    cola2.push({k: 'txt', txt: texto, x: x, y: Math.max(180, y), color: color || '#ffffff'});
  }
  function siguientePalabra(now) {
    var cola2 = juego.palabras;
    if (!cola2 || !cola2.length) {
      return;
    }
    var viva = juego.fx.some(function(f) {
      return f.k === 'txt' && now - f.ms < 900;
    });
    if (!viva) {
      var f = cola2.shift();
      f.ms = now;
      juego.fx = juego.fx.filter(function(g) {
        return g.k !== 'txt';
      });
      juego.fx.push(f);
    }
  }
  function plumas(x, y, c) {
    for (var i = 0; i < 10; i++) {
      juego.fx.push({k: 'pluma', x: x, y: y, vx: (hash(i + x) - 0.5) * 260, vy: -80 - hash(i + y) * 160,
        c: c, ms: performance.now()});
    }
  }
  // The bird: from the branch to a point and back; it eats or looks there.
  function vuela(x, y, come) {
    var r = RAMA[nivel], pj = juego.pajaro;
    // Still out on the bark (pecking or looking): it goes straight on to the next one, not back to the branch first.
    var x0 = pj && imgPajaro ? imgPajaro.x : r[0], y0 = pj && imgPajaro ? imgPajaro.y : r[1];
    juego.pajaro = {x0: x0, y0: y0, x: x, y: y, ms: performance.now(), come: come, rama: r};
    Sonido.toca('vuela', {vol: 0.6});
  }
  // Where the last touch was; an automatic player's miss goes somewhere on the bark.
  function toque() {
    if (juego.toque && !juego.bot) {
      return juego.toque;
    }
    var t = juego.c.trunks[0];
    return [t.x0 + (t.x1 - t.x0) * hash(juego.s.t), 200 + 400 * hash(juego.s.t + 7)];
  }
  function eventos(s) {
    var c = juego.c;
    s.ev.forEach(function(e) {
      var m, pt;
      switch (e[0]) {
        case 'manana':
          $('mediodia').hidden = true;
          pintaPollos();
          juego.quietoDesde = juego.mananaMs = performance.now();
          // Before the first cloud of the game, the druid says how to beat it.
          if (e[1] === 2) {
            enCola(['e_hincha']);
          }
          ponPolillas(s.moths);
          if (e[1] === 3) {
            enCola(['dificil']);
          } else if (e[1] === M.MORNS) {
            enCola(['ultima']);
          }
          // The chicks ask for their food as each morning begins.
          Sonido.toca('hambre', {vol: 0.5});
          break;
        case 'come':
          m = s.moths[e[1]];
          mano(null);
          vuela(m[2], m[3], true);
          juego.quietoDesde = performance.now();
          setTimeout(function() {
            if (!juego) {
              return;
            }
            imgPol[e[1]].setVisible(false);
            plumas(m[2], m[3], m[1]);
            Sonido.toca('picotazo');
            juego.alimentados++;
            pintaPollos(true);
            Sonido.toca('contentos', {vol: 0.5});
          }, mem.ajustes.menos ? 0 : (APIC ? 390 : 200));
          if (s.eaten === 1) {
            enCola(['truco']);
          }
          break;
        case 'cola':
          palabra(WD('va_despues'), s.moths[e[1]][2], s.moths[e[1]][3] - 40, '#ffe2a0');
          break;
        case 'revuela':
          juego.vuelo = {i: e[1], x0: e[2], y0: e[3], ms: performance.now()};
          imgPol[e[1]].setVisible(true);
          Sonido.toca('vuela', {vol: 0.7});
          palabra(WD('cambio_sitio'), s.moths[e[1]][2], s.moths[e[1]][3] - 50, '#ffe2a0');
          di('revuela');
          break;
        case 'fallo':
          pt = toque();
          vuela(pt[0], pt[1], false);
          palabra(WD('ahi_nada'), pt[0], pt[1] - 40, '#ffe2a0');
          Sonido.toca('fallo');
          juego.ultimoFallo = performance.now();
          di('fallo');
          break;
        case 'fallo_libre':
          palabra(WD('ahi_nada'), toque()[0], toque()[1] - 40, '#ffe2a0');
          Sonido.toca('fallo', {vol: 0.6});
          break;
        case 'fallo_ocupado':
          palabra(WD('ahi_nada'), toque()[0], toque()[1] - 40, '#ffe2a0');
          break;
        case 'ya_cola':
          palabra(WD('ya_va'), s.moths[e[1]][2], s.moths[e[1]][3] - 40, '#ffe2a0');
          break;
        case 'cola_llena':
          palabra(WD('espera_muchas'), s.moths[e[1]][2], s.moths[e[1]][3] - 40, '#ffe2a0');
          break;
        case 'tarde':
          palabra(WD('tarde_soplado'), juego.emb[0], juego.emb[1] - 80, '#e3d6ff');
          break;
        case 'escondidas':
          palabra(WD('demas_esconden'), RAMA[nivel][0], RAMA[nivel][1] - 90, '#ffe2a0');
          break;
        case 'ocupado':
          palabra(performance.now() - juego.ultimoFallo < 900 ? WD('esta_mirando') : WD('esta_comiendo'), toque()[0],
            toque()[1] - 40, '#cfe6ff');
          break;
        case 'tapada':
          palabra(WD('humo_tapa'), s.moths[e[1]][2], s.moths[e[1]][3] - 40, '#e0e0e0');
          break;
        case 'escondida':
          palabra(WD('se_esconde'), s.moths[e[1]][2], s.moths[e[1]][3] - 40, '#cfe6ff');
          if (nivel === 'troncos') {
            di('recogidas');
          }
          break;
        case 'nada':
          if (s.moths[e[1]]) {
            palabra(WD('ya_no_esta'), s.moths[e[1]][2], s.moths[e[1]][3] - 40, '#ffe2a0');
          }
          break;
        case 'huele':
          juego.olfato = {i: e[1], ms: performance.now()};
          if (e[1] >= 0) {
            palabra(WD('aqui_va'), s.moths[e[1]][2], s.moths[e[1]][3] - 50, '#e3d6ff');
          }
          Sonido.toca('olfato');
          mano(null);
          di('criatura');
          break;
        case 'ya_olio':
          palabra(s.ease >= 2 ? WD('aun_no') : WD('ya_olio'), NARIZ[nivel][0], NARIZ[nivel][1] - 90,
            '#e3d6ff');
          break;
        case 'aviso':
          juego.embEstado = 'aviso';
          juego.embMs = performance.now();
          juego.banda = e[1];
          Sonido.toca('aviso');
          di('aviso');
          // The first time, the hand shows him: this is the moment to touch him.
          if (!juego.manoEmb && !juego.bot) {
            juego.manoEmb = 1;
            juego.manoEmbHasta = performance.now() + 2000;
          }
          break;
        case 'humo':
          juego.embEstado = 'sopla';
          juego.embMs = performance.now();
          juego.humo = {banda: e[1], ms: performance.now() + 250, fin: 0};
          Sonido.toca('sopla');
          di('humo');
          break;
        case 'despeja':
          if (juego.humo) {
            juego.humo.fin = performance.now();
          }
          juego.embEstado = 'reposo';
          break;
        case 'espanta':
          juego.manoEmbHasta = 0;
          juego.estalla = {x: juego.emb[0], y: juego.emb[1], ms: performance.now()};
          mano(null);
          juego.embEstado = 'estornuda';
          juego.embMs = performance.now();
          Sonido.toca('estornudo');
          palabra(WD('achis'), juego.emb[0], juego.emb[1] - 70, '#e3d6ff');
          di('espanta');
          break;
        case 'esquiva':
          juego.embEstado = 'esquiva';
          juego.embMs = performance.now();
          palabra(WD('ahora_no'), juego.emb[0], juego.emb[1] - 80, '#e3d6ff');
          di('esquiva');
          break;
        case 'llenos':
          juego.llenos = 1;
          palabra(WD('llenos_ex'), RAMA[nivel][0], RAMA[nivel][1] - 90, '#ffd34a');
          Sonido.toca('contentos');
          di('llenos');
          break;
        case 'mediodia':
          juego.manoEmbHasta = 0;
          juego.padres = s.parents.map(function(p) {
            return p.slice();
          });
          juego.gens.push(coloresDe(s));
          juego.mediodiaMs = performance.now();
          juego.humo = null;
          juego.embEstado = 'reposo';
          juego.olfato = null;
          Sonido.toca('mediodia');
          Sonido.musica(null);
          if (!s.over) {
            setTimeout(mediodia, mem.ajustes.menos ? 200 : 900);
          }
          break;
        case 'apuesta':
          Sonido.toca(e[2] ? 'acierto' : 'apuesta');
          break;
      }
    });
  }

  // Hints: nothing pecked for a while and nothing in sight, the hand shows the creature; the first time, the trick.
  function pistas(now) {
    var s = juego.s;
    $('criatura').classList.toggle('lista', s.phase === 'm' && !!s.smellok);
    if (s.phase !== 'm' || s.over || juego.pausa) {
      return;
    }
    // The first time nothing is pecked for a while, the creature smells by itself: the child sees what it is for.
    if (!s.smells && !juego.autoOlio && s.started && now - juego.quietoDesde > 4500) {
      juego.autoOlio = 1;
      toca(['k']);
      return;
    }
    if (juego.bot || Q.get('callado')) {
      return;
    }
    if (s.smellok && now - juego.quietoDesde > 6000 && !juego.pistaCriatura) {
      juego.pistaCriatura = 1;
      var n = NARIZ[nivel];
      mano(n[0] - 40, n[1] - 20, 'aprieta', WD('toca_criatura_mano'));
      di('toca_criatura');
      setTimeout(function() {
        if (juego && !juego.olfato) {
          mano(null);
        }
      }, 5000);
    }
  }

  // ---------- Noon: the moths left, and their young ----------
  // How many pale (0 to 4) and dark (5 to 8): the counts a child can make at a glance, and the ones the bet uses.
  function nClaras(n, w) {
    return WD('n_' + w + (n === 1 ? '' : 's'), n);
  }
  function cuenta(colores) {
    var d = colores.filter(function(c) {
      return c >= 5;
    }).length;
    return [colores.length - d, d];
  }
  function fila(nombre, colores, revela) {
    var div = document.createElement('div');
    div.className = 'oj-fila';
    var sp = document.createElement('span'), n = cuenta(colores);
    sp.innerHTML = esc(nombre) + ' ' + colores.length + '<small>' + esc(nClaras(n[0], 'clara')) + ' · ' +
      esc(nClaras(n[1], 'oscura')) + '</small>';
    div.appendChild(sp);
    colores.slice().sort(function(a, b) {
      return a - b;
    }).forEach(function(c, i) {
      var cv = icono(c);
      if (revela) {
        cv.className = 'sale';
        cv.style.setProperty('--i', i);
      }
      div.appendChild(cv);
    });
    return div;
  }
  // The parents of the last noon, exactly as the simulator kept them.
  function padresDe(t) {
    return (juego.padres || [])[t] || [];
  }
  function crias(t) {
    return juego.s.moths.filter(function(m) {
      return m[0] === t;
    }).map(function(m) {
      return m[1];
    });
  }
  function mediodia() {
    if (!juego || juego.s.over) {
      return;
    }
    var s = juego.s, c = juego.c, f = $('mediodia'), apuesta = !!M.betDue(s), deMorn = s.morn;
    var card = document.createElement('div');
    card.className = 'ao-tarjeta oj-mediodia';
    card.innerHTML = '<h2>' + esc(WD(juego.llenos ? 'nido_lleno_hoy' : 'mediodia')) + '</h2><p class="oj-dice">' +
      WD('mediodia_dice', {m: s.morn, n: M.MORNS, hoy: s.today, r: racionDe(nivel), full: s.full, need: s.need}) +
      '</p><p class="oj-voz"></p>';
    juego.llenos = 0;
    // A touch meant for a moth must not land on the card: for 0.6 s it takes no touches, and a press that began before
    // it appeared does not count.
    card.classList.add('oj-espera');
    juego.tarjetaMs = performance.now();
    setTimeout(function() {
      card.classList.remove('oj-espera');
    }, 600);
    f.innerHTML = '';
    f.appendChild(card);
    f.hidden = false;
    $('bocadillo').hidden = true;
    var cuerpo = document.createElement('div');
    if (c.trunks.length > 1) {
      cuerpo.className = 'oj-troncos';
    }
    c.trunks.forEach(function(t, k) {
      var caja = document.createElement('div');
      caja.className = 'oj-tronco';
      if (c.trunks.length > 1) {
        var h3 = document.createElement('h3');
        h3.textContent = t.bark < 4 ? WD('tronco_limpio') : WD('tronco_tiznado');
        caja.appendChild(h3);
      }
      caja.appendChild(fila(WD('quedan'), padresDe(k), false));
      var fl = document.createElement('div');
      fl.className = 'oj-fila';
      fl.innerHTML = '<span></span><b class="oj-flecha">↓ ' + esc(WD('ponen_huevos')) + '</b>';
      caja.appendChild(fl);
      if (apuesta) {
        var tap = document.createElement('div');
        tap.className = 'oj-fila';
        tap.innerHTML = '<span>' + esc(WD('sus_crias')) + '</span><b class="oj-crias-tapadas">? ? ?</b>';
        caja.appendChild(tap);
      } else {
        caja.appendChild(fila(WD('sus_crias'), crias(k), true));
      }
      cuerpo.appendChild(caja);
    });
    card.appendChild(cuerpo);
    var pie = document.createElement('div');
    if (apuesta) {
      pie.innerHTML = '<p class="oj-dice">' + esc(WD(c.trunks.length > 1 ? 'apuesta_dos' : 'apuesta_uno')) + '</p>';
      var ap = document.createElement('div');
      ap.className = 'oj-apuesta';
      var igual = function(k, d) {
        return esc(WD(k)) + '<small>' + esc(WD(d)) + '</small>';
      };
      // With one trunk, each option says what it compares (the blind player of the second whole path read «about the
      // same» as «the same as their parents»).
      var opciones = c.trunks.length > 1 ? [esc(WD('mas_limpio')), igual('igual', 'dif_1'), esc(WD('mas_tiznado'))] :
        [esc(WD('mas_claras')), igual('igual_uno', 'dif_2'), esc(WD('mas_oscuras'))];
      // The dots say the young's colours; with two trunks the question is where, and the words say it.
      var puntos = c.trunks.length > 1 ? [[], [], []] : [[1, 1, 1], [1, 7, 1], [7, 7, 7]];
      opciones.forEach(function(txt, k) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn';
        b.innerHTML = '<i>' + puntos[k].map(function(v) {
          return '<b style="background:' + css(tono(v)) + '"></b>';
        }).join('') + '</i>' + txt;
        b.onclick = function() {
          if (!vale()) {
            return;
          }
          apuesta = false;
          toca(['b', k]);
          // The young come out once the bet has been counted (read before, with «Sin prisa» the stamp said it was right
          // and the druid that it was not).
          var tras = function(n) {
            if (!juego) {
              return;
            }
            if (juego.s.betmorn !== deMorn && n < 80) {
              setTimeout(function() {
                tras(n + 1);
              }, 50);
              return;
            }
            di(juego.s.lastok ? 'acierta' : 'falla_cuenta', true);
            Sonido.toca('nacen');
            mediodiaSigue(card, true);
          };
          setTimeout(function() {
            tras(0);
          }, 120);
        };
        ap.appendChild(b);
      });
      pie.appendChild(ap);
      card.appendChild(pie);
      // To win the place the bets have to be right: said the first time, and on the card every time.
      var cuenta = document.createElement('p');
      cuenta.className = 'oj-cuenta';
      cuenta.textContent = WD('apuesta_cuenta_ui');
      pie.insertBefore(cuenta, ap);
      if (!di('apuesta_cuenta')) {
        di('apuesta', true);
      }
    } else {
      mediodiaSigue(card, false);
      Sonido.toca('nacen');
      di('mediodia');
      if (s.morn === 1) {
        enCola(['crias']);
      } else if (s.morn === 2) {
        enCola(['e_pintan']);
      }
    }
  }
  // A touch on a noon card counts only if it began after the card had been in sight 0.6 s.
  function vale() {
    return performance.now() - juego.tarjetaMs > 600 && juego.pulsadoMs > juego.tarjetaMs + 600;
  }
  function mediodiaSigue(card, tras) {
    var s = juego.s, c = juego.c;
    if (tras) {
      // Replace the hidden young and the bet with the young and the answer.
      var cajas = card.querySelectorAll('.oj-tronco');
      c.trunks.forEach(function(t, k) {
        var caja = cajas[k];
        caja.replaceChild(fila(WD('sus_crias'), crias(k), true), caja.lastChild);
      });
      // The answer, counted from the parents in sight: why it was right or not, in numbers.
      var ap = card.querySelector('.oj-apuesta');
      if (ap) {
        var por, P = s.left;
        if (P.length > 1) {
          por = WD('quedaban_dos', {o: nClaras(P[0][1], 'oscura'), t: P[1][1]});
        } else {
          por = WD('quedaban_uno', {c: nClaras(P[0][0], 'clara'), o: nClaras(P[0][1], 'oscura')});
        }
        // And the young themselves, as they are drawn: the same count as the stamp and the star.
        var Y = c.trunks.map(function(t, k) {
          return cuenta(crias(k));
        });
        var salen = Y.length > 1 ? WD('salen_como_dos', {o: nClaras(Y[0][1], 'oscura'), t: Y[1][1]}) :
          WD('salen_como', {c: nClaras(Y[0][0], 'clara'), o: nClaras(Y[0][1], 'oscura')});
        ap.parentNode.innerHTML = '<p class="oj-dice"><b>' + esc(WD(s.betok ? 'acertaste' : 'no_era')) + '</b> ' + esc(por) +
          esc(salen) + '</p>';
      }
    }
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-main ao-jugar';
    b.innerHTML = '<svg aria-hidden="true"><use href="#oj-jugar"/></svg>' + esc(WD(s.morn === M.MORNS - 1 ? 'ultima_manana' :
      'otra_manana'));
    b.onclick = function() {
      if (vale()) {
        toca(['n']);
      }
    };
    var bs = document.createElement('div');
    bs.className = 'ao-botones';
    bs.appendChild(b);
    card.appendChild(bs);
  }

  // ---------- The end ----------
  function termina() {
    var s = juego.s, r = M.result(s);
    OJ.resultado = r;
    mem.jugado[nivel] = 1;
    // The game goes out as an event of the node, with the seed the server gave: the server plays it again.
    OJ.envio = {peck: {v: M.V, level: nivel, steps: juego.opts.steps, log: M.pack(juego.log), seed: GO.seed,
      seal: GO.seal, notes: notas()}};
    jugadas++;
    if (GO.onplay) {
      GO.onplay(OJ.envio);
    }
    Sonido.musica(null);
    juego.pausa = false;
    $('en-pausa').hidden = true;
    $('mediodia').hidden = true;
    mano(null);
    var estrella = !!(r.won && r.betok), nueva = estrella && !mem.estrella[nivel];
    // The record of the place: the fewest seconds to fill the four nests (only when all four are full).
    var sec = segundos(r.t), cuatro = r.full >= M.MORNS;
    juego.recordNuevo = cuatro && !!mem.record[nivel] && sec < mem.record[nivel];
    juego.recordAntes = mem.record[nivel] || 0;
    if (cuatro && (!mem.record[nivel] || sec < mem.record[nivel])) {
      mem.record[nivel] = sec;
    }
    if (r.won) {
      ganadoAqui = true;
      mem.ganado[nivel] = 1;
      if (estrella) {
        mem.estrella[nivel] = 1;
      }
      mem.derrotas[nivel] = 0;
      guarda();
      Sonido.toca('gana');
      di('gana', true);
      setTimeout(function() {
        di('e_gana');
      }, 2200);
      setTimeout(function() {
        final(r, nueva);
      }, 3400);
    } else {
      mem.derrotas[nivel] = (mem.derrotas[nivel] || 0) + 1;
      guarda();
      Sonido.toca('pierde');
      Sonido.toca('hambre');
      setTimeout(function() {
        final(r, false);
        di('pierde', true);
      }, 1800);
    }
  }
  // The family photo: a row of little squares per generation, each in its moth's shade.
  function foto(t) {
    // With two trunks there is no room for the word on each row: the number alone, under a heading.
    var dos = juego.c.trunks.length > 1;
    var html = '<div class="oj-foto">' + (dos ? '<div class="oj-gen oj-cabeza"><b>' + esc(WD('oscuras_cab')) + '</b></div>' :
      '');
    juego.gens.forEach(function(g, k) {
      var cols = (g[t] || []).slice().sort(function(a, b) {
        return a - b;
      });
      html += '<div class="oj-gen"><span>' + esc(k === 0 ? WD('al_empezar') : (k === M.MORNS ? WD('sus_crias') :
        WD('manana_n', k + 1))) + '</span>' + cols.map(function(c) {
        return '<i style="background:' + css(tono(c)) + '"></i>';
      }).join('') + '<b>' + esc(dos ? cuenta(cols)[1] : nClaras(cuenta(cols)[1], 'oscura')) + '</b></div>';
    });
    return html + '</div>';
  }
  function oscuras(t, k) {
    return (juego.gens[k][t] || []).filter(function(c) {
      return c >= 5;
    }).length;
  }
  function final(r, nueva) {
    var f = $('final'), ult = juego.gens.length - 1, n = M.LEVELS[nivel].pop.length;
    var html = '<div class="ao-tarjeta ao-fin">';
    html += '<h2>' + esc(WD(r.won ? 'fin_gana' : 'fin_pierde')) + '</h2>';
    if (r.won && r.betok) {
      html += '<p class="oj-estrella-fin' + (nueva ? ' nueva' : '') + '"><b>★</b> ' + esc(WD('acerto_apuesta')) +
        (nueva ? ': ' + esc(WD('la_estrella_de', DE[nivel])) : '') + '</p>';
    } else if (r.won) {
      html += '<p class="oj-estrella-fin sin"><b>☆</b> ' + esc(WD('no_acerto')) + '</p>';
    }
    html += '<p class="oj-record-fin">' + esc(WD('nidos_llenos_fin', {f: r.full, n: M.MORNS})) + (r.full >= M.MORNS ?
      esc(WD('en_s', segundos(r.t))) + (juego.recordNuevo ? ': <b>' + esc(WD('nuevo_record')) + '</b>' :
        (juego.recordAntes ? esc(WD('tu_record', Math.min(juego.recordAntes, segundos(r.t)))) : '')) : '') + '</p>';
    if (!r.won && r.full >= r.need) {
      // The nests full and a bet wrong: what the young follow.
      html += '<p class="oj-dice">' + esc(WD('pierde_apuesta')) + '</p><p class="oj-consejo">' +
        esc(WD('consejo_apuesta')) + '</p>';
    } else if (!r.won) {
      html += '<p class="oj-dice">' + WD(r.full === 1 ? 'lleno_manana' : 'lleno_mananas', {f: r.full, n: r.need}) + ' ' +
        (r.bet < 0 ? '' : esc(WD(r.betok ? 'apuesta_ok' : 'apuesta_ko'))) + '</p>';
      var consejo = !r.smells ? 'consejo_criatura' : (r.misses > 5 ? 'consejo_mira' : 'consejo_corteza');
      html += '<p class="oj-consejo">' + esc(WD(consejo)) + '</p>';
    } else if (nivel === 'abedul') {
      html += '<p class="oj-grande">' + esc(WD('abedul_grande', {a: oscuras(0, 0), b: oscuras(0, ult)})) + '</p>' +
        foto(0) + '<p class="oj-dato">' + esc(WD('abedul_dato')) + '</p>';
    } else if (nivel === 'hollin') {
      html += '<p class="oj-grande">' + esc(WD('hollin_grande', {a: oscuras(0, ult), n: n})) + '</p>' + foto(0) +
        '<p class="oj-dato">' + esc(WD('hollin_dato', {a: oscuras(0, 0), n: n})) + '</p>';
    } else {
      html += '<p class="oj-grande">' + esc(WD('troncos_grande', {a: oscuras(0, ult), b: oscuras(1, ult)})) +
        '</p><div class="oj-troncos"><div class="oj-tronco"><h3>' + esc(WD('el_limpio')) + '</h3>' + foto(0) + '</div>' +
        '<div class="oj-tronco"><h3>' + esc(WD('el_tiznado')) + '</h3>' + foto(1) + '</div></div>' +
        '<p class="oj-dato">' + esc(WD('troncos_dato')) + '</p>';
    }
    html += '' + (ganadoAqui && !r.won ? '<p class="mg-ya">' + esc(WD('ya')) + '</p>' : '') + '<div class="ao-botones">';
    // Won, the node goes on (the place takes it from there); lost, another game or back to the card.
    if (r.won) {
      // «Mejorar marca» apart and small, under «Seguir»: the place is won already, whatever comes after.
      html += '<button type="button" class="btn btn-main" id="seguir">' + esc(WD('seguir')) + '</button></div>' +
        '<div><button type="button" class="mg-mejorar" id="otra">' + esc(WD('mejorar')) + '</button>';
    } else if (ganadoAqui) {
      // A play to better the mark, lost: the place stays won, and «Seguir» goes on from here.
      html += '<button type="button" class="btn btn-main" id="seguir">' + esc(WD('seguir')) + '</button>' +
        '<button type="button" class="btn ao-secundario" id="otra">' + esc(WD('otra')) + '</button>';
    } else {
      html += '<button type="button" class="btn btn-main" id="otra"><svg aria-hidden="true"><use href="#oj-jugar"/></svg>' +
        esc(WD('otra')) + '</button><button type="button" class="btn ao-secundario" id="salir">' + esc(WD('volver')) +
        '</button>';
    }
    html += '</div></div>';
    f.innerHTML = html;
    f.hidden = false;
    $('hud').hidden = true;
    $('bocadillo').hidden = true;
    $('otra').onclick = empieza;
    if ($('seguir')) {
      $('seguir').onclick = function() {
        if (GO.onwon) {
          GO.onwon();
        }
      };
    }
    if ($('salir')) {
      $('salir').onclick = function() {
        juego = null;
        tarjeta();
      };
    }
    if (nueva) {
      di('record', true);
    }
    if (juego.recordNuevo) {
      di('nuevo_record', true);
    }
    if (r.won) {
      di('nadie_cambia');
      di('dato_' + nivel);
    }
  }

  // ---------- The HUD ----------
  // The nest: four chicks, and beside them today's holes, one for each moth the nest takes this morning.
  function pintaPollos(come) {
    var g = $('pollos'), s = juego.s, html = '';
    var lleno = s.today >= racionDe(nivel) || s.phase === 'w' && s.morn > 0;
    for (var i = 0; i < 4; i++) {
      var x = 26 + i * 27;
      html += '<circle cx="' + x + '" cy="22" r="11" fill="#9a8a70" stroke="#4a2c10" stroke-width="2"/>' +
        '<circle cx="' + (x + 4) + '" cy="18" r="2" fill="#1d1410"/>' +
        (lleno ? '<path d="M' + (x - 2) + ' 28L' + (x + 8) + ' 26" stroke="#ffb347" stroke-width="3" stroke-linecap="round"/>' :
          '<path d="M' + (x - 1) + ' 26L' + (x + 9) + ' 22L' + (x + 9) + ' 31Z" fill="#ff7a8a" stroke="#ffb347" stroke-width="2"/>');
    }
    g.innerHTML = html;
    // The painted nest: the chicks fed one by one as today's holes fill (at noon, all of them).
    var ni = $('nidoimg');
    ni.hidden = false;
    $('nido-dibujo').style.display = 'none';
    var fed = s.phase === 'w' && s.morn > 0 ? 4 : Math.floor(s.today * 4 / racionDe(nivel));
    var SITIOS = [[30.2, 74.5], [73.5, 71.0], [117.7, 72.0], [161.4, 75.0]], ORDEN = [3, 1, 0, 2], K = 0.375;
    var pollos = ni.querySelectorAll('i');
    ORDEN.forEach(function(sitio, z) {
      var el = pollos[z], lleno2 = sitio < fed;
      el.style.left = (SITIOS[sitio][0] * K) + 'px';
      el.style.top = (SITIOS[sitio][1] * K) + 'px';
      el.style.backgroundPosition = (-sitio * 114 * K) + 'px ' + (lleno2 ? -115 * K : 0) + 'px';
      el.classList.toggle('recien', come && lleno2 && sitio === fed - 1);
    });
    var r = racionDe(nivel), h = '';
    for (var k = 0; k < r; k++) {
      h += '<i class="' + (k < s.today ? 'si' : '') + '"></i>';
    }
    $('huecos').innerHTML = h;
    if (come) {
      var n = $('nido');
      n.classList.remove('come');
      void n.offsetWidth;
      n.classList.add('come');
    }
  }
  function hud() {
    var s = juego.s;
    // The bets made so far (each noon of the place's up to the last one bet), and whether one was wrong.
    var hechas = s.bet < 0 ? 0 : M.LEVELS[nivel].bets.filter(function(m) {
      return m <= s.betmorn;
    }).length;
    var estrella = s.bet < 0 ? '<small class="oj-estrella">' + esc(WD('estrella_hud')) + '</small>' :
      (s.betn === hechas ? '<small class="oj-estrella">' + esc(WD('apuesta_acertada')) + '</small>' : '<small>' +
        esc(WD('apuesta_fallada')) + '</small>');
    $('nido-texto').innerHTML = esc(WD('hoy', {h: s.today, r: racionDe(nivel)})) + '<small>' +
      esc(WD('nidos_llenos', {f: s.full, n: s.need}) + (mem.record[nivel] ? WD('record_hud', mem.record[nivel]) : '')) +
      '</small>' + estrella;
    var k = s.sun / M.SUN;
    $('sol-barra').style.setProperty('--p', (k * 100) + '%');
    var seg = Math.ceil((M.SUN - s.sun) / (s.steps ? 1 : 2) / M.TPS);
    var m = Math.max(1, s.morn);
    $('sol-texto').textContent = WD('manana_de', {m: m, n: M.MORNS}) + (s.phase === 'm' && (s.started || !s.first) ?
      WD('mediodia_en', seg) : '');
    $('sol').classList.toggle('clarea', s.phase === 'm' && seg <= 5);
    Sonido.prisa(s.phase === 'm' && seg <= 5 ? 1 : 0);
    if (Q.get('medidas')) {
      $('medidas').hidden = false;
      $('medidas').textContent = 't ' + s.t + ' morn ' + s.morn + ' ' + s.phase + ' sun ' + s.sun + ' eaten ' + s.eaten +
        ' full ' + s.full + '/' + s.need + ' busy ' + s.busy + ' warn ' + s.warn + ' cloud ' + s.cloud + '/' + s.cband + ' hist ' +
        s.history.join(',');
    }
  }

  // ---------- Drawing each frame ----------
  function dibuja(now) {
    var g = gTop;
    if (!g) {
      return;
    }
    g.clear();
    gHumo.clear();
    textos.forEach(function(t) {
      t.setVisible(false);
    });
    if (Kapo.listo()) {
      Kapo.pon({fase: 'quieto', oliendo: juego && juego.olfato && now - juego.olfato.ms < 1600, tinte: 0xffffff});
    }
    if (!juego) {
      imgPajaro.setVisible(false);
      imgEmb.setVisible(false);
      if (imgEmbG) {
        imgEmbG.setVisible(false);
      }
      return;
    }
    var s = juego.s, c = juego.c, menos = mem.ajustes.menos;
    // A trunk down to its last few: they hide, a little fainter, until noon.
    s.moths.forEach(function(m, i) {
      var im = imgPol[i];
      if (!im || !m[5] || !im.visible) {
        return;
      }
      var recogida = s.phase === 'm' && M.aliveOn(s, m[0]) <= M.LEVELS[s.level].left;
      im.setAlpha(recogida ? 0.55 : 1).setScale(recogida ? 0.44 : 0.5);
    });
    // The moth the bird goes to next: an amber ring that waits.
    s.queue.forEach(function(qi) {
      if (s.moths[qi] && s.moths[qi][5]) {
        g.lineStyle(4, 0xffc857, 0.9);
        g.strokeCircle(s.moths[qi][2], s.moths[qi][3], 34 + (menos ? 0 : Math.sin(now / 90) * 3));
      }
    });
    // The Embrollo's sneeze: a ring that bursts.
    if (juego.estalla) {
      var et = (now - juego.estalla.ms) / 500;
      if (et >= 1) {
        juego.estalla = null;
      } else {
        g.lineStyle(8 * (1 - et), 0xe3d6ff, 1 - et);
        g.strokeCircle(juego.estalla.x, juego.estalla.y, 80 + et * 120);
      }
    }
    // The moth that flew: from where it was to where it lands, wings open.
    if (juego.vuelo) {
      var vu = juego.vuelo, vt = (now - vu.ms) / 1600, vm = s.moths[vu.i];
      if (vt >= 1 || menos || !vm || !vm[5]) {
        juego.vuelo = null;
        if (vm && imgPol[vu.i]) {
          imgPol[vu.i].setPosition(vm[2], vm[3]).setTexture(texPol(vm[1]), 0);
        }
      } else if (imgPol[vu.i]) {
        if (scene.textures.exists('peck.polg.' + vm[1])) {
          imgPol[vu.i].setTexture('peck.polg.' + vm[1], 2 + Math.floor(now / 70) % 2);
        }
        imgPol[vu.i].setPosition(vu.x0 + (vm[2] - vu.x0) * vt, vu.y0 + (vm[3] - vu.y0) * vt - Math.sin(vt * Math.PI) * 120)
          .setScale(0.5 + Math.sin(vt * Math.PI) * 0.15).setAngle(Math.sin(now / 40) * 20);
      }
    }
    // The creature's smell: lilac puffs from its nose to the best hidden moth, and a ring that breathes around it.
    if (juego.olfato && juego.olfato.i >= 0) {
      var o = juego.olfato, q = s.moths[o.i], el = (now - o.ms) / 1000;
      if (q && q[5] && el < M.SMELL / M.TPS + 0.6) {
        var n = NARIZ[nivel];
        for (var k = 0; k < 14; k++) {
          var u = ((k / 14) + (menos ? 0 : el * 0.6)) % 1;
          var px = n[0] + (q[2] - n[0]) * u, py = n[1] + (q[3] - n[1]) * u - Math.sin(u * Math.PI) * 80;
          g.fillStyle(0xc9a8ff, 0.85 * (1 - Math.abs(u - 0.5)));
          g.fillCircle(px, py, 5);
        }
        g.lineStyle(5, 0xc9a8ff, 0.9);
        g.strokeCircle(q[2], q[3], 40 + (menos ? 0 : Math.sin(el * 6) * 5));
      }
    }
    // The soot cloud over its band of the trunk(s), and its thinning.
    imgHumo.forEach(function(im) {
      im.setVisible(false);
    });
    if (juego.humo) {
      var h = juego.humo, a = h.fin ? 1 - (now - h.fin) / 700 : Math.max(0, Math.min(1, (now - h.ms) / 300));
      var vh = 'peck.hollin.' + (1 + Math.floor(hash(Math.round(h.ms)) * 3));
      if (h.fin && a <= 0) {
        juego.humo = null;
      } else if (scene.textures.exists(vh)) {
        // The painted cloud: 560 × 220 over each trunk and its band (480 wide on the narrower two trunks).
        c.trunks.forEach(function(t, k) {
          imgHumo[k].setTexture(vh).setVisible(a > 0).setAlpha(a)
            .setPosition(t.x0 - 30, M.TOP + h.banda * (M.BOTTOM - M.TOP) / 3 - 20)
            .setScale(0.5 * (t.x1 - t.x0 + 60) / 560, 0.5);
        });
      } else if (a > 0) {
        var dy = (M.BOTTOM - M.TOP) / 3, y0 = M.TOP + h.banda * dy - 20, y1 = y0 + dy + 40;
        // Puffs kept over the trunk and its band, so the cloud never covers the creature or the ground.
        c.trunks.forEach(function(t) {
          for (var p = 0; p < 30; p++) {
            var r = 42 + hash(p * 11) * 30 + (menos ? 0 : Math.sin(now / 400 + p) * 5);
            var bx = t.x0 + r * 0.6 + hash(p * 5 + h.banda) * (t.x1 - t.x0 - r * 1.2);
            var by = Math.min(690 - r, y0 + r * 0.5 + hash(p * 9 + 3) * (y1 - y0 - r));
            gHumo.fillStyle(p % 3 ? 0x3a3836 : 0x55524e, 0.72 * a);
            gHumo.fillCircle(bx, by, r);
          }
        });
      }
    }
    // The Embrollo: floating at rest, flying to the band and swelling while he warns, blowing, sneezing or dodging.
    var e = juego.emb, est = juego.embEstado, te = (now - juego.embMs) / 1000, dest = REPOSO[nivel], esc = 0.55;
    if ((est === 'aviso' || est === 'sopla') && juego.banda !== undefined) {
      // Beside the band he blows on: left of the one trunk (the bird's branch is on the right), right of the two.
      var tr = c.trunks[c.trunks.length - 1];
      dest = [c.trunks.length > 1 ? Math.min(W - 90, tr.x1 + 110) : c.trunks[0].x0 - 110,
        M.TOP + (juego.banda + 0.5) * (M.BOTTOM - M.TOP) / 3];
      if (est === 'aviso') {
        // He swells as he breathes in: the time to touch him. A ring around him empties until he blows.
        var k2 = Math.min(1, te / (M.WARN / M.TPS));
        esc = imgEmbG ? AEMB.escala : 0.55 + k2 * 0.32 + (menos ? 0 : Math.sin(te * 14) * 0.02);
        g.lineStyle(6, 0xc9b8ff, 0.9);
        g.beginPath();
        g.arc(e[0], e[1], 82, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - k2), false);
        g.strokePath();
        if (textos.length > 1) {
          textos[textos.length - 2].setVisible(true).setText(WD('fuuu')).setPosition(e[0], Math.max(180, e[1] - 96)).setAlpha(1)
            .setColor('#e3d6ff');
        }
      }
    }
    if (est === 'esquiva' && te < 0.6) {
      dest = [dest[0] + 120 * Math.sin(te * 5), dest[1] - 60];
    } else if (est === 'esquiva' || (est === 'estornuda' && te > 1)) {
      juego.embEstado = 'reposo';
    }
    var vel = menos ? 1 : 0.12;
    e[0] += (dest[0] - e[0]) * vel;
    e[1] += (dest[1] - e[1]) * vel;
    var bob = menos ? 0 : Math.sin(now / 500) * 8;
    if (juego.manoEmbHasta && now < juego.manoEmbHasta && est === 'aviso') {
      mano(e[0] - 30, e[1] + 30, 'aprieta', WD('tocalo'));
    } else if (juego.manoEmbHasta && now >= juego.manoEmbHasta) {
      juego.manoEmbHasta = 0;
      mano(null);
    }
    var verEmb = s.morn > 1 || nivel === 'hollin';
    if (imgEmbG) {
      // The painted Embrollo: «avisa» (1.5 s, the last frame held until he blows), «sopla», «estornuda», and «vuela» the
      // rest of the time. He faces the trunk.
      var clip = est === 'aviso' ? 'avisa' : (est === 'sopla' && te < 1 ? 'sopla' : (est === 'estornuda' && te < 1 ?
        'estornuda' : 'vuela'));
      var centro = (c.trunks[0].x0 + c.trunks[c.trunks.length - 1].x1) / 2;
      imgEmb.setVisible(false);
      imgEmbG.setVisible(verEmb).setPosition(e[0], e[1] + (clip === 'vuela' ? bob : 0))
        .setFrame(cuadro(AEMB, clip, clip === 'vuela' ? now / 1000 : te)).setFlipX(centro < e[0]);
    } else {
      imgEmb.setVisible(verEmb).setPosition(e[0], e[1] + bob).setScale(esc)
        .setAngle(est === 'estornuda' && te < 0.4 ? -20 : 0);
    }
    // The bird: on its branch, or flying out and back.
    var r0 = RAMA[nivel], pj = juego.pajaro, bx2 = r0[0], by2 = r0[1], flip = true, frame = 7, pica = -1;
    if (pj) {
      var tt = (now - pj.ms) / (menos ? 1 : 1);
      var ida = 220, quieto = pj.come ? (APIC ? 420 : 220) : 380, vuelta = 300;
      if (menos) {
        ida = quieto = vuelta = 1;
        tt = tt > 0 ? 1000 : 0;
      }
      if (tt < ida) {
        var u2 = tt / ida;
        bx2 = pj.x0 + (pj.x - pj.x0) * u2;
        by2 = pj.y0 + (pj.y - pj.y0) * u2 - Math.sin(u2 * Math.PI) * 40;
        flip = pj.x < pj.x0;
        frame = Math.floor(now / 60) % 7;
      } else if (tt < ida + quieto) {
        bx2 = pj.x + (pj.x < pj.x0 ? 30 : -30);
        by2 = pj.y + (pj.come ? Math.sin((tt - ida) / 40) * 5 : 0);
        flip = pj.x < pj.x0;
        frame = 7;
        if (APIC && scene.textures.exists('peck.picotea')) {
          // Clinging to the bark, its beak on the moth (the «pico» of the strike frame): it pecks there, or looks.
          pica = pj.come ? cuadro(APIC, 'picotea', (tt - ida) / 1000) : 0;
          var pk = APIC.pico[APIC.clips.picotea.frames[APIC.clips.picotea.golpe]];
          flip = pj.x0 > pj.x;
          bx2 = pj.x + (pk[0] - 128) * 0.36 * (flip ? 1 : -1);
          by2 = pj.y - (pk[1] - 128) * 0.36;
        }
      } else if (tt < ida + quieto + vuelta) {
        var u3 = (tt - ida - quieto) / vuelta, rr = pj.rama || r0;
        bx2 = pj.x + (rr[0] - pj.x) * u3;
        by2 = pj.y + (rr[1] - pj.y) * u3 - Math.sin(u3 * Math.PI) * 40;
        flip = rr[0] < pj.x;
        frame = Math.floor(now / 60) % 7;
      } else {
        juego.pajaro = null;
      }
    }
    // On the branch it looks at the trunk.
    if (!pj) {
      flip = r0[0] > c.trunks[0].x1;
    }
    if (pj && pica >= 0) {
      imgPajaro.setVisible(true).setTexture('peck.picotea', pica).setPosition(bx2, by2).setFlipX(flip);
    } else {
      imgPajaro.setVisible(true).setTexture('peck.pajaro', frame).setPosition(bx2, by2).setFlipX(flip);
    }
    // The first morning, who the bird is: you.
    if (s.morn <= 1 && s.eaten < 3 && !pj && textos.length) {
      textos[textos.length - 1].setVisible(true).setText(WD('tu')).setPosition(bx2, by2 - 62).setAlpha(1)
        .setColor('#ffe2a0');
    }
    // Words and feathers.
    var ti = 0;
    juego.fx = juego.fx.filter(function(fx) {
      var t2 = (now - fx.ms) / 1000;
      if (fx.k === 'txt') {
        if (t2 > 1.6) {
          return false;
        }
        if (ti < textos.length - 2) {
          textos[ti++].setVisible(true).setText(fx.txt).setPosition(Math.max(160, Math.min(W - 160, fx.x)),
            fx.y - t2 * 30).setAlpha(Math.min(1, 2.2 - t2)).setColor(fx.color);
        }
        return true;
      }
      if (t2 > 0.9) {
        return false;
      }
      var tc = tono(fx.c);
      g.fillStyle(Phaser.Display.Color.GetColor(tc[0], tc[1], tc[2]), 1 - t2);
      g.fillEllipse(fx.x + fx.vx * t2, fx.y + fx.vy * t2 + 300 * t2 * t2, 10, 6);
      return true;
    });
  }

  // ---------- Touches ----------
  function esBoton(e) {
    return e.target.closest && e.target.closest('button, .ao-tarjeta, #panel-ajustes');
  }
  function enEscena(e) {
    var r = $('escena').getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H];
  }
  // A moth under the finger, where it is drawn (the one in flight, where it flies).
  function polillaEn(p) {
    var s = juego.s, best = -1, bd = MOTH * MOTH;
    s.moths.forEach(function(m, i) {
      if (!m[5]) {
        return;
      }
      var mx = imgPol[i] ? imgPol[i].x : m[2], my = imgPol[i] ? imgPol[i].y : m[3];
      var d = (mx - p[0]) * (mx - p[0]) + (my - p[1]) * (my - p[1]) * 1.4;
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  }
  function enTronco(p) {
    return juego.c.trunks.some(function(t) {
      return p[0] >= t.x0 - 20 && p[0] <= t.x1 + 20 && p[1] < 700;
    });
  }
  on(window, 'pointerdown', function() {
    if (juego) {
      juego.pulsadoMs = performance.now();
    }
  }, true);
  on($('marco'), 'pointerdown', function(e) {
    // With the settings open, a touch on the scene only closes them.
    if (!$('panel-ajustes').hidden && !esBoton(e)) {
      $('ajustes').click();
      return;
    }
    if (esBoton(e) || !juego || juego.s.over || juego.bot || juego.pausa || !$('mediodia').hidden) {
      return;
    }
    var p = enEscena(e), k = KAPO[nivel];
    juego.toque = p;
    if (p[0] >= k[0] && p[0] <= k[2] && p[1] >= k[1] && p[1] <= k[3]) {
      toca(['k']);
      return;
    }
    var ex = imgEmbG && imgEmbG.visible ? imgEmbG.x : juego.emb[0], ey = imgEmbG && imgEmbG.visible ? imgEmbG.y : juego.emb[1];
    if ((imgEmb.visible || (imgEmbG && imgEmbG.visible)) && Math.hypot(p[0] - ex, p[1] - ey) < 100) {
      toca(['e']);
      return;
    }
    var i = polillaEn(p);
    if (i >= 0) {
      toca(['p', i]);
      return;
    }
    if (enTronco(p)) {
      toca(['f']);
      return;
    }
    palabra(WD('en_tronco'), p[0], p[1] - 30, '#ffe2a0');
  });
  on(window, 'keydown', function(e) {
    GO.root.classList.add('teclado');
    if (!juego || juego.bot || juego.s.over) {
      return;
    }
    if (e.code === 'KeyO' && !e.repeat) {
      toca(['k']);
    } else if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat && !$('mediodia').hidden) {
      var b = $('mediodia').querySelector('.ao-jugar');
      if (b) {
        e.preventDefault();
        juego.pulsadoMs = performance.now();
        b.click();
      }
    }
  });
  $('jugar').onclick = empieza;
  $('volver').onclick = function() {
    // In a game, back to the card (the game is not sent); on the card, out of the game.
    if (juego && !juego.s.over && $('entrada').hidden) {
      juego.s.over = 1;
      juego = null;
      tarjeta();
      return;
    }
    // Out of the game: once a play was won here, out goes on along the path (the win is not lost).
    if (ganadoAqui && GO.onwon) {
      GO.onwon();
      return;
    }
    if (GO.onleave) {
      GO.onleave();
    }
  };
  $('ajustes').onclick = function() {
    var p = $('panel-ajustes');
    p.hidden = !p.hidden;
    this.setAttribute('aria-expanded', String(!p.hidden));
    if (juego) {
      juego.pausa = !p.hidden;
      if (!juego.pausa) {
        juego.ultimo = performance.now();
      }
    }
  };
  // The pause, in sight: the button, the P key, and a card that says so and goes on with one touch.
  function pausa(si) {
    if (!juego || juego.s.over) {
      return;
    }
    juego.pausa = si;
    $('en-pausa').hidden = !si;
    $('pausa').setAttribute('aria-pressed', String(si));
    if (!si) {
      juego.ultimo = performance.now();
    }
  }
  $('pausa').onclick = function() {
    pausa(!juego || !juego.pausa);
  };
  $('seguir-pausa').onclick = function() {
    pausa(false);
  };
  on(window, 'keydown', function(e) {
    if (e.code === 'KeyP' && !e.repeat && juego) {
      pausa(!juego.pausa);
    }
  });
  Array.prototype.forEach.call(GO.root.querySelectorAll('[data-ajuste]'), function(b) {
    var k = b.getAttribute('data-ajuste');
    b.setAttribute('aria-pressed', String(!!mem.ajustes[k]));
    b.onclick = function() {
      mem.ajustes[k] = !mem.ajustes[k];
      if (k === 'sinprisa' && GO.calm) {
        // «Sin prisa», once chosen, for the whole adventure.
        GO.calm(!!mem.ajustes.sinprisa);
      }
      b.setAttribute('aria-pressed', String(!!mem.ajustes[k]));
      guarda();
      GO.root.classList.toggle('menos', !!mem.ajustes.menos);
      Sonido.activo(mem.ajustes.sonido);
      if (k === 'sonido' && mem.ajustes.sonido && juego && !juego.s.over && juego.s.phase === 'm') {
        Sonido.musica('dia');
      }
      // «Sin prisa» on or off in the middle of a game: it changes at once, the log says so and the druid too. The
      // touches stay the same.
      if (k === 'sinprisa' && juego && !juego.s.over) {
        juego.cola.push(['s', mem.ajustes.sinprisa ? 1 : 0]);
        di(mem.ajustes.sinprisa ? 'sinprisa_on' : 'sinprisa_off', true);
      }
    };
  });
  on(document, 'visibilitychange', function() {
    if (document.hidden && juego) {
      juego.pausa = true;
    } else if (juego && $('panel-ajustes').hidden && $('en-pausa').hidden) {
      juego.pausa = false;
      juego.ultimo = performance.now();
    }
  });

  /**
   * The game is left: what it listens to, its sound, its voices, its creature, its scene and everything it loaded in
   * the engine go; the engine goes back to its place as it was.
   */
  var close = function() {
    if (cerrado) {
      return;
    }
    cerrado = true;
    offs.forEach(function(off) {
      off();
    });
    offs = [];
    cola = [];
    if (sonando) {
      sonando.onended = sonando.onerror = null;
      sonando.pause();
      sonando = null;
    }
    try {
      Sonido.para();
    } catch (e) {
      // It had not started.
    }
    Kapo.suelta();
    try {
      game.scene.remove('peck');
    } catch (e) {
      // Not added yet.
    }
    game.textures.getTextureKeys().forEach(function(k) {
      if (!antes.textures[k] && k.indexOf('peck.') === 0) {
        game.textures.remove(k);
      }
    });
    game.cache.json.getKeys().forEach(function(k) {
      if (!antes.json[k] && k.indexOf('peck.') === 0) {
        game.cache.json.remove(k);
      }
    });
    if (window.OJ === OJ) {
      window.OJ = null;
    }
    if (GO.host) {
      GO.host.style.background = '';
    }
    GO.root.innerHTML = '';
  };
  return {close: close};
  };
})();
