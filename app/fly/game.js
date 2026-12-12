/**
 * «Sin parar», take the hummingbird from flower to flower: the game of a node `fly` of a scene, played in the moment of
 * its place (app/fly.js opens it). This file draws and listens; the rules are in flysim.js, which the server plays
 * again.
 *
 * - The engine is the place's, lent: the game is a scene of its own in it, at 1440 × 810, and goes with what it loaded
 *   when it closes.
 * - Its pictures and sounds come from the art packs of the site by their key (GO.url); its words, from the language
 *   strings; what the student's character remembers of it, from the server (each play takes its notes back).
 * - Each play ended goes out as one event of the scene, with the seed the server gave and its seal: the server says
 *   whether it was won.
 * - The world goes by the clock in steps of a twentieth of a second (FlySim.step); Phaser draws as often as it can.
 * - The interface (app/fly/ui.js) is in the DOM over the canvas, in pixels of the 1440 × 810 scene.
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
   *     (fn(left, top, width, height): where the canvas of the engine goes), base (the address of app/fly/), level,
   *     seed and seal (given by the server), memory (of the character), cheers, presented, names (druida, embrollo),
   *     text (fn(key, a)), texts (the lines), url (fn(key): a piece of the art packs), three (fn: three.js), still,
   *     muted, params (of the tests), onplay(event), onwon(), onleave().
   * @return {Object} close()
   */
  window.TesapeFlyGame = function(GO) {
  var F = window.FlySim;
  var T = GO.texts.T;
  T.r_bien = GO.texts.reacciones;
  var Q = {get: function(k) {
    var v = (GO.params || {})[k];
    return v === undefined || v === null ? null : String(v);
  }};
  var U = GO.url;
  var WD = GO.text;
  var Sonido = window.TesapeFlySound;
  var Kapo = window.TesapeFlyKapo;
  var W = 1440, H = 810, BIRDX = 380, STEPMS = 1000 / F.TPS;
  var RAPIDO = parseFloat(Q.get('rapido') || '1') || 1;
  var BOT = Q.get('bot') || '';
  Sonido.url = U;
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
  var esc = function(s) {
    return String(s).replace(/[&<>"]/g, function(c) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c];
    });
  };

  // What the character remembers (from the server): levels won and their best mark, lines already said, lost plays in a
  // row on each level, settings. It goes back with each play (notas): the device keeps nothing.
  var M0 = GO.memory || {};
  var mem = {ganado: {}, dicho: {}, derrotas: Object.assign({}, M0.loss || {}), jugado: (M0.plays || 0) > 0,
    ajustes: {sinprisa: GO.calm && GO.calm() !== null ? !!GO.calm() : !!(M0.set || {}).calm, menos: !!(M0.set || {}).less, sonido: !(M0.set || {}).mute && !GO.muted}};
  Object.keys(M0.won || {}).forEach(function(l) {
    mem.ganado[l] = {sobra: M0.won[l]};
  });
  (M0.seen || []).forEach(function(k) {
    mem.dicho[k] = 1;
  });
  if (Q.get('sinprisa')) {
    mem.ajustes.sinprisa = true;
  }
  function guarda() {
    // Nothing to keep on the device: the notes go with the next play.
  }
  function notas() {
    return {seen: Object.keys(mem.dicho), set: {calm: !!mem.ajustes.sinprisa, less: !!mem.ajustes.menos,
      mute: !mem.ajustes.sonido}};
  }
  if (GO.still || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    mem.ajustes.menos = true;
  }
  /** The plays of this node so far: the k-th has its own seed, the same the server gives it. */
  var jugadas = 0;
  /** A play won since the game opened: the node can go on from any card, whatever is played after it. */
  var ganadoAqui = false;
  var semillaDe = function(k) {
    return ((GO.seed + k * 104729) & 0x7fffffff) || 1;
  };
  var vitorea = false;

  // ---------- The frame: the scene and its interface, over the canvas of the engine ----------
  GO.root.innerHTML = '<div id="sprite"></div><div id="marco"><div class="sp-escena" id="escena">' +
    '<canvas id="kapo" width="300" height="240" aria-hidden="true"></canvas>' +
    '<div class="sp-hud" id="hud" hidden><div class="sp-pecho" id="pecho"></div><div class="sp-dias" id="dias"></div>' +
    '<button type="button" class="sp-nariz" id="nariz"></button><div class="sp-latidos" id="latidos" hidden></div>' +
    '<button type="button" class="btn btn-main sp-letargo" id="letargo" hidden><svg aria-hidden="true"><use href="#sp-dormir"/>' +
    '</svg>' + esc(WD('dormir')) + '<kbd>L</kbd></button><div class="sp-pasos" id="pasos" hidden>' +
    '<button type="button" class="sp-paso" data-paso="h"><kbd>&uarr;</kbd><svg aria-hidden="true"><use href="#sp-subir"/></svg>' +
    esc(WD('subir')) + '</button><button type="button" class="sp-paso" data-paso="e"><kbd>&darr;</kbd><svg aria-hidden="true">' +
    '<use href="#sp-bajar"/></svg>' + esc(WD('bajar')) + '</button></div></div>' +
    '<button type="button" class="btn jg-esquina" id="volver"><svg aria-hidden="true"><use href="#sp-volver"/></svg><span>' +
    esc(WD('volver')) + '</span></button>' +
    '<button type="button" class="btn jg-esquina" id="ajustes" aria-expanded="false" aria-controls="panel-ajustes"><span>' +
    esc(WD('ajustes')) + '</span></button>' +
    '<div id="panel-ajustes" hidden><button type="button" class="btn jg-interruptor" data-ajuste="sinprisa" aria-pressed="false">' +
    '<span>' + esc(WD('sinprisa')) + '</span><i></i></button><button type="button" class="btn jg-interruptor" data-ajuste="menos" ' +
    'aria-pressed="false"><span>' + esc(WD('menos_movimiento')) + '</span><i></i></button><button type="button" class="btn ' +
    'jg-interruptor" data-ajuste="sonido" aria-pressed="true"><span>' + esc(WD('sonido')) + '</span><i></i></button></div>' +
    '<div id="bocadillo" hidden><i></i><div><b class="quien"></b><p></p></div></div>' +
    '<div id="mano" hidden><i></i><img src="' + esc(GO.base + 'mano.svg') + '" alt=""><span></span></div>' +
    '<div id="gira"><p>' + esc(WD('gira')) + '</p></div>' +
    '<div class="sp-entrada" id="entrada"><div class="sp-velo"></div><div class="sp-tarjeta"><div class="sp-premio"><img src="' +
    esc(U('ui.fly.premio-provisional')) + '" alt=""></div><h1>' + esc(WD('tarjeta')) + '</h1><ul class="sp-piedras" id="piedras" ' +
    'aria-label="' + esc(WD('nivel')) + '"></ul><button type="button" class="btn btn-main sp-jugar" id="jugar"><svg ' +
    'aria-hidden="true"><use href="#sp-jugar"/></svg>' + esc(WD('jugar')) + '</button><button type="button" class="btn btn-main ' +
    'sp-jugar" id="seguir-tarjeta" hidden><svg aria-hidden="true"><use href="#sp-seguir"/></svg>' + esc(WD('seguir')) +
    '</button></div></div>' +
    '<div class="sp-entrada" id="final" hidden></div><pre id="medidas" hidden></pre></div></div>';
  // The pictures the styles name, from the art packs.
  [['--fly-portrait-druida', 'portrait.druida-mayor'], ['--fly-cara-embrollo', 'ui.fly.cara-embrollo'],
    ['--fly-ui-sol', 'ui.fly.sol']].forEach(function(v) {
    var u = U(v[1]);
    GO.root.style.setProperty(v[0], u ? 'url("' + u + '")' : 'none');
  });
  var $ = function(id) {
    return GO.root.querySelector('#' + id);
  };
  var nivel = GO.level || 'prado';
  var juego = null; // the play in course: {s, c, log, ...}
  var SP = window.SIN = {listo: false, envio: null, juego: null};
  // The interface (app/fly/ui.js): it only draws what the world says.
  var UI = window.TesapeFlyUI;
  UI.img = function(name) {
    return U('ui.fly.' + name);
  };
  Object.keys(UI.textos).forEach(function(k) {
    UI.textos[k] = WD(k);
  });
  var ui = {};

  // ---------- The page scales the scene whole ----------
  var altoBanda = 0;
  function escala() {
    var r = GO.host.getBoundingClientRect();
    var k = Math.min(r.width / W, r.height / H) || 1;
    var w = Math.round(W * k), h = Math.round(H * k);
    var left = Math.round((r.width - w) / 2), top = Math.round((r.height - h) / 2);
    GO.root.style.setProperty('--k', k);
    altoBanda = top;
    if (GO.place) {
      GO.place(left, top, w, h);
    }
  }
  // When the screen is taller than 16:9 (1024 × 768, a board at 4:3), the bands above and below are not black: the
  // sky goes on above and the ground below, in the colours of the hour.
  var bandas = '';
  function vela(c, velado, luz) {
    var r = c >> 16 & 255, g2 = c >> 8 & 255, b = c & 255;
    if (luz) {
      r = Math.round(r * luz);
      g2 = Math.round(g2 * luz);
      b = Math.round(b * luz);
    }
    if (velado) {
      // The veil: #08131c at 55 %.
      r = Math.round(r * 0.45 + 8 * 0.55);
      g2 = Math.round(g2 * 0.45 + 19 * 0.55);
      b = Math.round(b * 0.45 + 28 * 0.55);
    }
    return 'rgb(' + r + ',' + g2 + ',' + b + ')';
  }
  // Each band starts at the scene in the colour of the edge of the painting and darkens towards the edge of the screen,
  // as the sky does upwards and the earth downwards.
  function pintaBandas(cielo, suelo, velado) {
    var b = cielo + '|' + suelo + '|' + velado + '|' + altoBanda;
    if (b !== bandas) {
      bandas = b;
      var h = altoBanda;
      // On the layer of the place, under the engine's canvas lent to the game (the frame of the game is over it).
      (GO.host || $('marco')).style.background = 'linear-gradient(180deg, ' + vela(cielo, velado, 0.62) + ' 0px, ' +
        vela(cielo, velado) + ' ' + h + 'px, ' + vela(cielo, velado) + ' 50%, ' + vela(suelo, velado) + ' 50%, ' +
        vela(suelo, velado) + ' calc(100% - ' + h + 'px), ' + vela(suelo, velado, 0.55) + ' 100%)';
    }
  }
  on(window, 'resize', escala);
  escala();

  // ---------- Lines: each said once in the life of the player, unless «siempre» ----------
  var bocadilloHasta = 0;
  function di(clave, siempre) {
    var l = T[clave];
    if (Q.get('callado')) {
      // For a player that only looks: no lines and no hand, only what is seen.
      return false;
    }
    if (!l || (!siempre && mem.dicho[clave])) {
      return false;
    }
    mem.dicho[clave] = 1;
    guarda();
    var b = $('bocadillo');
    if (!$('final').hidden) {
      // Over the end card there is no room: the line is only heard (the card already says it in its own words).
      voz(l);
      return true;
    }
    b.classList.toggle('embrollo', l.who === 'embrollo');
    b.querySelector('.quien').textContent = l.who === 'embrollo' ? GO.names.embrollo : GO.names.druida;
    b.querySelector('p').textContent = l.t;
    juego && (juego.embrolloHasta = l.who === 'embrollo' ? performance.now() + 2600 : 0);
    b.hidden = false;
    bocadilloHasta = performance.now() + 1400 + l.t.length * 55;
    voz(l);
    if (juego) {
      juego.dichos.push([juego.s.t, clave]);
    }
    return true;
  }
  // ---------- Voices: voces/voice.say.<who>.<fnv of the text>.mp3, as in «Hoja a hoja» ----------
  var sonando = null, cola = [];
  function voz(l) {
    var key = GO.texts.clave(l.who, l.t);
    if (!U(key) || !mem.ajustes.sonido || Q.get('mudo')) {
      return;
    }
    // One voice at a time: the next waits for the one that is speaking (none is cut, as since 0.259.2).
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
  SP.voces = function() {
    return Object.keys(T).filter(function(k) {
      return T[k] && T[k].t && U(GO.texts.clave(T[k].who, T[k].t));
    }).length;
  };

  function mano(x, y, aprieta, texto) {
    var m = $('mano');
    if (x === null) {
      m.hidden = true;
      return;
    }
    m.hidden = false;
    m.querySelector('span').textContent = texto || '';
    m.style.left = x + 'px';
    m.style.top = y + 'px';
    m.classList.toggle('aprieta', !!aprieta);
  }

  // ---------- The card: the three stones ----------
  function abierto(l) {
    // In the adventure, each level is its own place on the path: the card plays the level of the node.
    return l === GO.level || !!Q.get('abre');
  }
  function tarjeta() {
    var marcas = {}, abiertos = {};
    ['prado', 'bosque', 'viento'].forEach(function(l) {
      abiertos[l] = abierto(l);
      if (mem.ganado[l]) {
        marcas[l] = mem.ganado[l].sobra;
      }
    });
    // A place after the first says at the door what it brings new, in a line that stands out.
    var ul = $('piedras');
    var nuevo = $('nuevo');
    if (!nuevo && ul && ul.parentNode) {
      nuevo = document.createElement('p');
      nuevo.id = 'nuevo';
      nuevo.className = 'mg-nuevo';
      ul.parentNode.insertBefore(nuevo, ul);
    }
    if (nuevo) {
      var nt = WD('nuevo_' + nivel);
      nuevo.hidden = !nt || nt.charAt(0) === '[';
      nuevo.textContent = nuevo.hidden ? '' : nt;
    }
    UI.piedras($('piedras'), {nivel: nivel, abiertos: abiertos, marcas: marcas}, function(l) {
      if (!abierto(l)) {
        return;
      }
      nivel = l;
      montaFondo(l);
      tarjeta();
    });
    $('entrada').hidden = false;
    $('final').hidden = true;
    $('hud').hidden = true;
    $('bocadillo').classList.remove('abajo');
    // No hand over the card (it was pressing on the sky when the play was left before the first touch).
    if (juego) {
      juego.manoApretar = false;
    }
    mano(null);
    // Won already: «Seguir» first, and the play again only to better the mark.
    $('seguir-tarjeta').hidden = !ganadoAqui;
    var jugar = $('jugar');
    jugar.classList.toggle('btn-main', !ganadoAqui);
    jugar.classList.toggle('sp-jugar', !ganadoAqui);
    jugar.classList.toggle('mg-mejorar', ganadoAqui);
    jugar.lastChild.textContent = WD(ganadoAqui ? 'mejorar' : 'jugar');
  }

  // ---------- Phaser: one scene, one Graphics redrawn each frame ----------
  var g = null, scene = null, textos = [];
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
    game.scene.add('fly', {key: 'fly', preload: carga, create: crea, update: actualiza}, true);
    escala();
  });

  // The pictures: the hummingbird with its clips, the flowers at three heights and three states, the three
  // backgrounds, the wool and the branch of the night.
  var ANIM = null, FLORES = null, RAMA = null, ESCENAS = {};
  // Half-size backgrounds on small screens, weak devices or ?ligero=1.
  var RES1X = !!Q.get('ligero') || Math.min(innerWidth, innerHeight * 16 / 9) < 1100 ||
    (navigator.deviceMemory && navigator.deviceMemory <= 4);
  var BANDA = ['baja', 'media', 'alta'];
  function carga() {
    this.load.spritesheet('fly.colibri', U('spr.colibri'), {frameWidth: 320, frameHeight: 224});
    var self = this;
    BANDA.forEach(function(b) {
      ['abierta', 'bebida', 'cerrada'].forEach(function(e) {
        self.load.image('fly.thing.flor.' + b + '.' + e, U('thing.flor.' + b + '.' + e));
      });
    });
    // The three backgrounds: at half size on small screens or weak devices, at double elsewhere.
    ['prado', 'bosque', 'viento'].forEach(function(e) {
      self.load.json('fly.scene.' + e, U('anim.fly.scene.' + e));
      ['lejos', 'lejos.tarde', 'lejos.noche'].forEach(function(c) {
        self.load.image('fly.layer.' + e + '.' + c, U('layer.' + e + '.' + c));
      });
      ['medio', 'cerca', 'delante'].forEach(function(c) {
        self.load.image('fly.layer.' + e + '.' + c, U('layer.' + e + '.' + c + (RES1X ? '.1x' : '')) ||
          U('layer.' + e + '.' + c));
      });
    });
    this.load.image('fly.sol', U('fly.thing.sol'));
    this.load.image('fly.luna', U('fly.thing.luna'));
    BANDA.forEach(function(b) {
      ['entera', 'deshecha', 'cerrada'].forEach(function(e) {
        self.load.image('fly.thing.flor.lana.' + b + '.' + e, U('thing.flor.lana.' + b + '.' + e));
      });
    });
    this.load.image('fly.hilo', U('thing.hilo.cruzado'));
    this.load.spritesheet('fly.hilo.rompe', U('fx.hilo.rompe'), {frameWidth: 440, frameHeight: 144});
    this.load.spritesheet('fly.racha', U('fx.racha.lana'), {frameWidth: 420, frameHeight: 310});
    this.load.image('fly.rama', U('thing.rama.noche'));
    this.load.json('fly.anim', U('anim.spr.colibri'));
    this.load.json('fly.flores', U('anim.fly.flores'));
    this.load.json('fly.ramaj', U('anim.fly.rama'));
  }
  var gF = null, gV = null, ave = null, rama = null, poolFlores = [], capas = null, sol = null, luna = null;
  var poolHilos = [], poolRachas = [], rotos = [];

  function crea() {
    scene = this;
    ANIM = this.cache.json.get('fly.anim');
    FLORES = this.cache.json.get('fly.flores');
    RAMA = this.cache.json.get('fly.ramaj');
    // Depths: the sky and the hills (g), the branch, the flowers, the strip in front, the grey things and the
    // creature (gF), the bird, and the night's veil (gV).
    g = this.add.graphics().setDepth(0);
    rama = this.add.image(0, 0, 'fly.rama').setScale(RAMA.escala).setOrigin(RAMA.posadero[0] / RAMA.tamano[0],
      RAMA.posadero[1] / RAMA.tamano[1]).setDepth(1).setVisible(false);
    for (var f = 0; f < 24; f++) {
      poolFlores.push(this.add.image(0, 0, 'fly.thing.flor.baja.abierta').setScale(0.5).setDepth(2).setVisible(false));
    }
    ['prado', 'bosque', 'viento'].forEach(function(e) {
      ESCENAS[e] = scene.cache.json.get('fly.scene.' + e);
    });
    sol = this.add.image(0, 0, 'fly.sol').setScale(0.5).setDepth(0.5).setVisible(false);
    luna = this.add.image(1100, 120, 'fly.luna').setScale(0.5).setDepth(0.5).setVisible(false);
    for (var h = 0; h < 8; h++) {
      poolHilos.push(this.add.image(0, 0, 'fly.hilo').setScale(0.5).setOrigin(0.5, 52 / 144).setDepth(2.2).setVisible(false));
    }
    for (var r = 0; r < 8; r++) {
      poolRachas.push(this.add.sprite(0, 0, 'fly.racha', 0).setOrigin(0, 0).setDepth(2.4).setVisible(false));
    }
    gF = this.add.graphics().setDepth(4);
    // The child's own creature: its branch (fur, feathers or scales) and its colour, as the places draw it.
    var mio = GO.pet || {};
    Kapo.arranca($('kapo'), U('mdl.creature.2.' + (mio.coat || 'fur')) || U('mdl.creature.2.fur'), GO.three);
    $('kapo').style.filter = mio.filter && mio.filter !== 'none' ? mio.filter : '';
    ave = this.add.sprite(BIRDX, 420, 'fly.colibri', 0).setScale(0.5).setFlipX(true).setDepth(5);
    gV = this.add.graphics().setDepth(6);
    for (var i = 0; i < 8; i++) {
      var t = this.add.text(0, 0, '', {fontFamily: 'Lexend, sans-serif', fontSize: '34px', fontStyle: 'bold',
        color: '#ffd36b', stroke: '#3a2200', strokeThickness: 6});
      t.setOrigin(0.5).setDepth(7);
      t.visible = false;
      textos.push({t: t, hasta: 0, vy: 0});
    }
    SP.listo = true;
    montaFondo(nivel);
    tarjeta();
    if (Q.get('jugar')) {
      empieza();
    }
  }

  // ---------- The backgrounds of a level (fondos/scene.<escena>.json) ----------
  var fondoDe = null;
  function montaFondo(e) {
    if (fondoDe === e || !ESCENAS[e]) {
      return;
    }
    fondoDe = e;
    if (capas) {
      Object.keys(capas).forEach(function(k) {
        capas[k].ts.destroy();
      });
    }
    capas = {};
    var sc = ESCENAS[e];
    var DEPTH = {lejos: 0.1, lejos_tarde: 0.2, lejos_noche: 0.3, medio: 1, cerca: 1.5, delante: 3};
    Object.keys(DEPTH).forEach(function(k) {
      var d = RES1X && sc.en_1x && sc.en_1x.capas[k] ? sc.en_1x.capas[k] : sc.capas[k];
      var ts = scene.add.tileSprite(0, d.y, Math.ceil(W / d.escala) + 2, d.tamano[1], 'fly.' + d.imagen).setOrigin(0, 0)
        .setScale(d.escala).setDepth(DEPTH[k]);
      capas[k] = {ts: ts, d: d};
    });
    capas.lejos_tarde.ts.setAlpha(0);
    capas.lejos_noche.ts.setAlpha(0);
    // The bands of a screen that is not 16:9 carry on the paintings: the mean colour of their top and bottom rows.
    Object.keys(capas).forEach(function(k) {
      var c = capas[k], img = scene.textures.get('fly.' + c.d.imagen).getSourceImage(), h = img.height;
      c.arriba = media(img, 0, Math.max(2, Math.round(h * 0.01)));
      c.abajo = media(img, h - Math.max(2, Math.round(h * 0.01)), h);
    });
  }
  function media(img, y0, y1) {
    var cv = document.createElement('canvas');
    cv.width = 64;
    cv.height = 2;
    var x = cv.getContext('2d');
    x.drawImage(img, 0, y0, img.width, y1 - y0, 0, 0, 64, 2);
    var d = x.getImageData(0, 0, 64, 2).data, r = 0, g2 = 0, b = 0, a = 0;
    for (var i = 0; i < d.length; i += 4) {
      var w = d[i + 3] / 255;
      r += d[i] * w;
      g2 += d[i + 1] * w;
      b += d[i + 2] * w;
      a += w;
    }
    return a ? [r / a, g2 / a, b / a, a / (d.length / 4)] : [0, 0, 0, 0];
  }
  // A colour [r, g, b] laid at «alpha» over another, and multiplied by a tint.
  function sobre(base, c, alpha, tinte) {
    var m = tinte == null ? [1, 1, 1] : [(tinte >> 16 & 255) / 255, (tinte >> 8 & 255) / 255, (tinte & 255) / 255];
    return [0, 1, 2].map(function(i) {
      return base[i] * (1 - alpha) + c[i] * m[i] * alpha;
    });
  }
  function aEntero(c) {
    return Math.round(c[0]) << 16 | Math.round(c[1]) << 8 | Math.round(c[2]);
  }

  // ---------- A play ----------
  function empieza() {
    Sonido.init();
    Sonido.activo(!!mem.ajustes.sonido);
    var seed = semillaDe(jugadas);
    var c = F.course(nivel, seed);
    montaFondo(nivel);
    var primera = !mem.jugado && !jugadas;
    vitorea = !!GO.cheers && !jugadas;
    var s = F.start(nivel, c, {first: primera ? 1 : 0, ease: Math.min(2, mem.derrotas[nivel] | 0),
      steps: mem.ajustes.sinprisa ? 1 : 0});
    juego = SP.juego = {s: s, c: c, seed: seed, log: [], cola: [], acc: 0, ultimo: performance.now(), prev: null,
      dichos: [], flap: 0, sacude: 0, polvo: [], plumas: [], azucar: [], gotas: [], toques: 0,
      bot: BOT ? window.FlyBots.make(BOT, seed) : null,
      noche0: 0, presentado: false, pausa: false, gastaVisto: false, pasos: 0, quieto: 0, empezado: !!BOT,
      quiereDormir: false};
    juego.prev = {pos: s.pos, y: s.y};
    $('entrada').hidden = true;
    $('final').hidden = true;
    $('hud').hidden = false;
    $('bocadillo').classList.remove('abajo');
    $('pasos').hidden = !s.steps;
    ui.pecho = UI.pecho($('pecho'));
    ui.dias = UI.dias($('dias'));
    ui.nariz = UI.nariz($('nariz'));
    ui.latidos = UI.latidos($('latidos'));
    $('bocadillo').classList.remove('abajo');
    // The first play opens on the Embrollo and its lie, then the order with the hand that presses.
    if (primera && !BOT && !GO.presented) {
      di('e_presenta');
      juego.esperaOrden = performance.now() + 3200;
    } else {
      di('orden');
    }
    if (!BOT) {
      // Until the first press the world waits and the hand presses on the sky above the bird.
      juego.manoApretar = true;
      mano(BIRDX + 150, 330, true, WD('aprieta'));
    }
  }

  function toca(code) {
    if (!juego || juego.s.over) {
      return;
    }
    if (code === 'd' || code === 'h' || code === 'e') {
      // Nothing spends until the first touch: the bird waits in the air with the hand pressing.
      juego.empezado = true;
      if (juego.manoApretar) {
        juego.manoApretar = false;
        mano(null);
      }
    }
    if (code === 'l') {
      // «A dormir» always works: it is asked again each step until the bird sleeps (the night only).
      juego.quiereDormir = true;
    }
    juego.cola.push(code);
  }
  SP.toca = toca;

  function termina() {
    var s = juego.s;
    SP.envio = {fly: {v: F.V, level: nivel, steps: s.steps, log: F.pack(juego.log), seed: GO.seed, seal: GO.seal,
      notes: notas()}};
    jugadas++;
    mem.jugado = true;
    if (GO.onplay) {
      GO.onplay(SP.envio);
    }
    Sonido.latido(0);
    mano(null);
    var r = F.result(s);
    SP.resultado = r;
    if (s.won) {
      ganadoAqui = true;
      mem.derrotas[nivel] = 0;
      var antes = mem.ganado[nivel];
      if (!antes || r.chest > antes.sobra) {
        mem.ganado[nivel] = {sobra: r.chest};
      }
      Sonido.toca('gana');
      di('e_gana');
    } else {
      mem.derrotas[nivel] = (mem.derrotas[nivel] | 0) + 1;
      Sonido.toca('pierde');
      di(s.why === 'night' ? 'pierde_noche' : 'pierde_dia', true);
    }
    guarda();
    setTimeout(function() {
      final(r);
    }, s.won ? 1600 : 1200);
  }

  function final(r) {
    var f = $('final');
    var dias = juego.s.day + 1;
    // Half its weight in sugar a day: 12 hexagons, in the numbers of the game.
    if (juego.s.won) {
      UI.final(f, {gana: true, empezo: r.started, bebido: r.drunk, regalo: r.gift, gastado: r.spent, sobra: r.chest,
        dias: dias, porDia: r.drunk / dias});
      setTimeout(function() {
        di(mem.dicho.premio ? 'premio2' : 'premio', true);
      }, 300);
    } else {
      UI.final(f, {gana: false, porque: juego.s.why === 'night' ? 'noche' : 'dia', dia: dias, bebido: r.drunk,
        ya: ganadoAqui});
    }
    f.hidden = false;
    $('hud').hidden = true;
    $('bocadillo').hidden = true;
    var boton = function(accion, fn) {
      var b = f.querySelector('[data-accion="' + accion + '"]');
      if (b) {
        b.onclick = fn;
      }
    };
    boton('otra', empieza);
    // Won, the node goes on (the place takes it from there); lost, back to the card.
    boton('seguir', function() {
      if (GO.onwon) {
        GO.onwon();
      }
    });
    boton('volver', tarjeta);
  }

  // ---------- The clock: the world goes by performance.now(), not by frames ----------
  function actualiza() {
    var now = performance.now();
    if (bocadilloHasta && now > bocadilloHasta) {
      $('bocadillo').hidden = true;
      bocadilloHasta = 0;
    }
    if (!juego) {
      dibuja(0);
      return;
    }
    var s = juego.s;
    if (juego.esperaOrden && now > juego.esperaOrden) {
      juego.esperaOrden = 0;
      di('orden');
    }
    var dt = Math.min(now - juego.ultimo, 250);
    juego.ultimo = now;
    if (!s.over && !juego.pausa && juego.empezado) {
      juego.acc += dt * (SP.rapido || RAPIDO);
      var vueltas = 0;
      while (juego.acc >= STEPMS && !s.over && vueltas < 40 && juego.empezado) {
        juego.acc -= STEPMS;
        vueltas++;
        paso();
      }
    }
    dibuja(Math.min(1, juego.acc / STEPMS));
    hud();
  }

  function paso() {
    var s = juego.s;
    juego.prev = {pos: s.pos, y: s.y};
    var acts = [];
    if (juego.bot && s.steps) {
      // In the slow way the bot plays by steps: when the world waits, Subir or Bajar toward where it would aim, and
      // A dormir at night; it smells as in real time.
      if (F.waiting(s)) {
        if (s.phase === 'night') {
          juego.cola.push('l');
        } else {
          if (s.sniffwait === 0 && juego.bot.kind !== 'torpe') {
            juego.cola.push('o');
          }
          var objetivo = juego.bot.objetivo(s);
          // Where it will be with the speed it carries: a child who has time to think sees that too.
          juego.cola.push(F.idiv(s.y + s.vy * 6, F.SUB) > objetivo ? 'h' : 'e');
        }
      }
    } else if (juego.bot) {
      var a = juego.bot.think(s);
      if (a) {
        juego.cola.push(a);
        if (a === 'd' && juego.manoApretar && s.t > 40) {
          juego.manoApretar = false;
          mano(null);
        }
      }
    }
    if (juego.quiereDormir && s.phase === 'night' && !s.torpor && juego.cola.indexOf('l') < 0) {
      juego.cola.push('l');
    }
    while (juego.cola.length) {
      var code = juego.cola.shift();
      juego.toques++;
      juego.log.push([s.t, code]);
      acts.push([code]);
    }
    var antes = {phase: s.phase, chest: s.chest, t: s.t, gift: s.gift};
    F.step(s, acts, juego.c);
    if (s.steps && antes.t === s.t && !acts.length) {
      // The slow way and nothing touched: the world waits (juego.pasos counts touches, not steps).
      return;
    }
    eventos(s, antes);
    if (s.over) {
      termina();
    }
  }

  // ---------- What the events of a step set off: sounds, juice and lines ----------
  function eventos(s, antes) {
    var cfg = F.LEVELS[s.level];
    // The creature that keeps the bird going (after plays lost in a row) is seen doing it: its sugar flies to the
    // chest, and the first time she says so (the blind player won with more of the creature's sugar than of his own
    // and never knew).
    var rescued = s.ev.some(function(e) {
      return e[0] === 'rescue';
    });
    if (s.gift > (antes.gift || 0) && !rescued && performance.now() > (juego.regaloHasta || 0)) {
      juego.regaloHasta = performance.now() + 1800;
      flota('+', 300, 150, '#e7c8ff');
      Sonido.toca('rescate');
      di('ayuda');
    }
    s.ev.forEach(function(e) {
      var it = typeof e[1] === 'number' && s.items[e[1]] ? s.items[e[1]] : null;
      switch (e[0]) {
        case 'drink':
          Sonido.toca('bebe', e[2]);
          ui.pecho.bebe(e[2]);
          for (var i = 0; i < e[2]; i++) {
            juego.azucar.push({x: BIRDX + 50, y: F.idiv(s.y, F.SUB), t: 0, d: i * 0.12});
          }
          if (vitorea) {
            // The first play in the adventure: the creature cheers, with its gesture, and the druid keeps quiet.
            juego.alegre = performance.now() + 1200;
            reaccion();
          } else if (!di('bebe') && !mem.ajustes.menos && Math.random() < 0.25) {
            reaccion();
          }
          break;
        case 'empty':
          Sonido.toca('vacia');
          di('vacia');
          break;
        case 'wool':
          Sonido.toca('lana');
          juego.sacude = 12;
          if (!di('lana')) {
            di('e_lana');
          }
          break;
        case 'thread':
          Sonido.toca('hilo');
          if (it) {
            rotos.push({sp: scene.add.sprite(0, 0, 'fly.hilo.rompe', 0).setScale(0.5).setOrigin(0.5, 0.3611).setDepth(2.3),
              x: F.idiv(it.x + it.x2, 2), y: it.y, t0: performance.now() / 1000});
          }
          juego.sacude = 8;
          di('hilo');
          break;
        case 'ground':
          Sonido.toca('suelo');
          for (var p = 0; p < 10; p++) {
            juego.polvo.push({x: BIRDX + (Math.random() * 60 - 30), y: 610, vx: Math.random() * 4 - 2, vy: -Math.random() * 3, t: 0});
          }
          di('suelo');
          break;
        case 'takeoff':
          juego.despega = 4;
          Sonido.toca('despega');
          break;
        case 'sniff':
          Sonido.toca('oler');
          break;
        case 'rescue':
          Sonido.toca('rescate');
          di('rescate', true);
          break;
        case 'perch':
          Sonido.toca('rama');
          break;
        case 'night':
          Sonido.toca('noche');
          juego.noche0 = performance.now();
          if (!di('noche')) {
            di('e_noche');
          } else {
            setTimeout(function() {
              // Only while it is still night: never at the next dawn.
              if (juego && juego.s.phase === 'night') {
                di('e_noche');
              }
            }, 2600);
          }
          break;
        case 'torpor':
          // Asleep by itself (the Prado, when nobody pressed in time): she says so once, then its heart as always.
          if (e[1] === 'auto' && di('solo')) {
            setTimeout(function() {
              if (juego && juego.s.phase === 'night') {
                di('letargo');
              }
            }, 2600);
          } else {
            di('letargo');
          }
          mano(null);
          break;
        case 'dawn':
          juego.quiereDormir = false;
          juego.dormirDicho = false;
          mano(null);
          Sonido.toca('tirita');
          Sonido.latido(0);
          di('amanece');
          break;
        case 'day':
          Sonido.toca('alba');
          if ((!BOT || Q.get('espera')) && !s.steps) {
            // The new day waits for a touch, as the first one: the night never runs into the day unseen. (?espera=1
            // makes a bot wait too, for the tests.)
            juego.empezado = false;
            juego.acc = 0;
            juego.manoApretar = true;
            mano(BIRDX + 150, 330, true, WD('aprieta'));
          }
          break;
      }
    });
    // The once-in-a-life warnings that depend on how the play goes.
    if (s.phase === 'day') {
      if (!juego.gastaVisto && s.chest <= 3 * F.HEX && antes.chest > 3 * F.HEX) {
        juego.gastaVisto = true;
        di('gasta');
      }
      var dusk = s.pos > cfg.day - cfg.dusk;
      if (dusk && !juego.tardeDicho) {
        juego.tardeDicho = true;
        di('tarde');
        // Before the first night of a life, how to put it to sleep (the blind players lost nights looking for it).
        if (!mem.dicho.aviso) {
          setTimeout(function() {
            if (juego && juego.s.phase === 'day') {
              di('aviso');
            }
          }, 2600);
        }
      }
      // The nose is shown when the first flower that is no good comes into sight.
      if (!mem.dicho.oler && s.sniffwait === 0) {
        var malas = s.items.filter(function(it) {
          return !it.used && (it.kind === F.EMPTY || it.kind === F.WOOL) && it.x - s.pos < 900 && it.x > s.pos;
        });
        if (malas.length) {
          juego.narizVista = true;
        }
        if (malas.length && di('oler')) {
          mano(270, 690, true);
          juego.manoHasta = performance.now() + 3500;
        }
      }
      // And again, twice a play at most, when the bird is low and the nose is ready: it is the creature's help, and
      // a child forgets it after the first time.
      if (mem.dicho.oler && s.sniffwait === 0 && s.chest <= 3 * F.HEX && (juego.olerOtra || 0) < 2 &&
          performance.now() > (juego.olerHasta || 0) && !juego.manoApretar) {
        juego.olerOtra = (juego.olerOtra || 0) + 1;
        juego.olerHasta = performance.now() + 15000;
        if (di('oler', true)) {
          mano(270, 690, true);
          juego.manoHasta = performance.now() + 3000;
        }
      }
      if (cfg.gusts[s.day][s.lane] && !mem.dicho.viento) {
        var viene = s.items.some(function(it) {
          return it.kind === F.GUST && it.x - s.pos < 700 && it.x2 > s.pos;
        });
        if (viene) {
          di('viento');
        }
      }
    } else {
      juego.tardeDicho = false;
    }
    if (s.phase === 'night' && !s.torpor && juego.noche0 && performance.now() - juego.noche0 > 2200 && !juego.dormirDicho) {
      juego.dormirDicho = true;
      di('dormir', !mem.dicho.letargo);
      mano(BIRDX, F.idiv(s.y, F.SUB), true);
    }
    if (s.phase !== 'night') {
      juego.dormirDicho = false;
    }
    if (juego.manoHasta && performance.now() > juego.manoHasta) {
      juego.manoHasta = 0;
      mano(null);
    }
  }

  function reaccion() {
    var r = T.r_bien;
    flota(r[Math.floor(Math.random() * r.length)], BIRDX + 120, 200, '#ffffff');
  }

  function flota(texto, x, y, color) {
    var libre = textos.find(function(o) {
      return !o.t.visible;
    }) || textos[0];
    libre.t.setText(texto);
    libre.t.setColor(color || '#ffd36b');
    libre.t.setPosition(x, y);
    libre.t.visible = true;
    libre.hasta = performance.now() + 900;
  }

  // ---------- The HUD: the pieces of the interface, told what the world says ----------
  function hud() {
    var s = juego.s;
    var cfg = F.LEVELS[nivel];
    var hex = s.chest / F.HEX;
    var noche = s.phase === 'night';
    ui.pecho.pon(hex, {noche: noche, letargo: !!s.torpor});
    // What the night spends leaves the chest as red drops toward the bird: it is spending, not filling.
    if (noche) {
      var cuarto = Math.floor(s.chest / (F.HEX / 4));
      if (juego.cuarto !== undefined && cuarto < juego.cuarto) {
        juego.gotas.push({x: 300, y: 70, t: 0});
        if (cuarto % 4 === 3) {
          // A whole hexagon gone: «−1» under the chest, in red. Asleep it spends too, only slowly: sleeping does
          // not give strength back.
          flota('−1', 300, 150, '#ff8a6e');
        }
      }
      juego.cuarto = cuarto;
    } else {
      juego.cuarto = undefined;
    }
    var tarde = s.phase === 'day' && s.pos > cfg.day - cfg.dusk;
    ui.dias.pon(s.day, {p: s.phase === 'day' ? Math.min(1, s.pos / cfg.day) : 1, fase: noche ? 'noche' : (tarde ? 'tarde' : 'dia')});
    var n = $('nariz');
    n.hidden = s.phase !== 'day' || !(mem.dicho.oler || juego.narizVista);
    ui.nariz.pon({listo: s.sniffwait === 0 ? 1 : 1 - s.sniffwait / 160, oliendo: s.sniff / 100});
    $('letargo').hidden = !noche || !!s.torpor;
    if (juego.dormirDicho && !s.torpor) {
      $('letargo').setAttribute('data-llama', '');
    } else {
      $('letargo').removeAttribute('data-llama');
    }
    $('latidos').hidden = !noche;
    // At night the heart is at the top: the line goes down, over «A dormir».
    $('bocadillo').classList.toggle('noche', noche);
    if (noche) {
      // The heart: 1.200 a minute awake; it drops to about 100 in a second of torpor.
      var bpm = 1200;
      if (s.torpor) {
        var k = Math.min(1, (s.nightt - s.torporat) / 20);
        bpm = Math.round(1200 - 1100 * k);
      }
      ui.latidos.pon(bpm, !!s.torpor);
      if (juego.bpm !== bpm && (bpm === 1200 || bpm === 100)) {
        juego.bpm = bpm;
        Sonido.latido(bpm === 1200 ? 1200 : 100);
      }
    } else if (juego.bpm) {
      juego.bpm = 0;
      Sonido.latido(0);
    }
    if (Q.get('medidas')) {
      var m = $('medidas');
      m.hidden = false;
      m.textContent = 'dia ' + s.day + ' carril ' + s.lane + ' t ' + s.t + ' pos ' + s.pos + ' pecho ' + hex.toFixed(2) +
        ' bebido ' + (s.drunk / F.HEX).toFixed(1) + ' gastado ' + (s.spent / F.HEX).toFixed(1) + ' toques ' + juego.toques;
    }
  }

  // ---------- Drawing: grey shapes, by what the state says ----------
  function sx(s, x, pos) {
    return BIRDX + x - pos;
  }
  function dibuja(a) {
    if (!g) {
      return;
    }
    g.clear();
    gF.clear();
    gV.clear();
    var s = juego ? juego.s : null;
    var cfg = F.LEVELS[nivel];
    var pos = s ? juego.prev.pos + (s.pos - juego.prev.pos) * a : 0;
    var by = s ? (juego.prev.y + (s.y - juego.prev.y) * a) / F.SUB : 420;
    var demo = 0;
    if (s && !juego.empezado && juego.manoApretar && s.phase === 'day') {
      // In time with the hand (1.8 s): pressed from 15 % to 55 % of the beat, the bird climbs 40 px and comes back.
      var fase = (performance.now() / 1800) % 1;
      demo = fase < 0.15 ? 0 : (fase < 0.55 ? (fase - 0.15) / 0.4 : Math.max(0, 1 - (fase - 0.55) / 0.3));
      by -= 40 * demo;
    }
    var noche = s && (s.phase === 'night');
    var tarde = s && s.phase === 'day' && s.pos > cfg.day - cfg.dusk;
    var alba = s && s.phase === 'dawn';
    var menos = mem.ajustes.menos;
    // The painted backgrounds: four tiled layers moving with the world by their parallax; the far one changes to its
    // dusk and night paintings with a fade; the others take the tint of the hour (fondos/scene.<escena>.json).
    var sc = ESCENAS[nivel];
    var hora = noche ? 'noche' : (tarde ? 'tarde' : null);
    var tintes = hora && sc ? sc.tinte[hora] : null;
    var hex = function(v) {
      return typeof v === 'string' ? parseInt(v, 16) : v;
    };
    var tinte = tintes ? hex(tintes.cosas) : (alba ? 0xe8d6f0 : 0xffffff);
    var t = performance.now() / 1000;
    if (capas) {
      Object.keys(capas).forEach(function(k) {
        var c = capas[k];
        c.ts.tilePositionX = (pos * c.d.paralaje) / c.d.escala;
        if (k === 'medio' || k === 'cerca' || k === 'delante') {
          c.ts.setTint(tintes ? hex(tintes[k]) : 0xffffff);
        }
      });
      var duskp = tarde ? Math.min(1, (s.pos - (cfg.day - cfg.dusk)) / 400) : 0;
      // The night painting comes in over 1.2 s and goes out at dawn over 0.6 s, by the clock, whatever the frame rate.
      if (juego) {
        var dtn = juego.tNoche ? Math.min(0.25, t - juego.tNoche) : 0;
        juego.tNoche = t;
        juego.nocheVista = Math.max(0, Math.min(1, (juego.nocheVista || 0) + (noche ? dtn / 1.2 : -dtn / 0.6)));
      }
      capas.lejos_tarde.ts.setAlpha(noche ? 1 : duskp);
      capas.lejos_noche.ts.setAlpha(juego ? juego.nocheVista : 0);
    }
    // The sun crosses the sky by day (tinted at dusk) and the moon stays still at night; not in the Bosque.
    var cielo = nivel !== 'bosque';
    var frac = s && s.phase === 'day' ? Math.min(1, s.pos / cfg.day) : 0;
    sol.setVisible(cielo && !noche).setPosition(1250 - frac * 1050, 110 + Math.pow(frac - 0.5, 2) * 900)
      .setTint(tarde ? 0xffb36b : 0xffffff);
    luna.setVisible(cielo && !!noche);
    // The bands of a screen that is not 16:9 carry on the paintings at the hour (and under a card they are veiled, as
    // the scene is by .sp-velo).
    var velado = !juego || !$('entrada').hidden || !$('final').hidden;
    if (capas && capas.lejos.arriba) {
      var arriba = sobre(capas.lejos.arriba, capas.lejos_tarde.arriba, capas.lejos_tarde.ts.alpha);
      arriba = sobre(arriba, capas.lejos_noche.arriba, capas.lejos_noche.ts.alpha);
      if (capas.medio.d.y <= 0) {
        arriba = sobre(arriba, capas.medio.arriba, capas.medio.arriba[3], tintes ? hex(tintes.medio) : null);
      }
      var abajo = sobre(capas.cerca.abajo, capas.delante.abajo, capas.delante.abajo[3], tintes ? hex(tintes.delante) : null);
      pintaBandas(aEntero(arriba), aEntero(abajo), velado);
    }
    if (!s) {
      poolFlores.concat(poolHilos, poolRachas).forEach(function(im) {
        im.setVisible(false);
      });
      rama.setVisible(false);
      colibri(t, BIRDX, 420, 'vuela', null);
      return;
    }
    var libres = poolFlores.slice(), hilos = poolHilos.slice(), rachas = poolRachas.slice();
    // The things of the day.
    s.items.forEach(function(it) {
      var x = sx(s, it.x, pos);
      if (x < -200 || x > W + 300) {
        return;
      }
      if (it.kind === F.GUST) {
        // The wool wind: 420 px wide, 310 tall at 1x, twice stacked (0 and 310), 12 frames a 12 fps.
        for (var k2 = 0; k2 < 2; k2++) {
          var rc = rachas.shift();
          if (rc) {
            rc.setVisible(true).setPosition(x, k2 * 310).setFrame(Math.floor(t * 12) % 12).setTint(tinte);
          }
        }
        return;
      }
      if (it.kind === F.THREAD) {
        if (!it.used) {
          var hi = hilos.shift();
          if (hi) {
            hi.setVisible(true).setPosition((x + sx(s, it.x2, pos)) / 2, it.y).setTint(tinte);
          }
        }
        return;
      }
      florPintada(libres, it, x, tinte);
      if (it.seen && !it.used && s.sniff > 0 || (it.seen && !it.used && it.x - s.pos < 300 && it.x > s.pos)) {
        burbuja(gF, it, x);
      }
    });
    libres.concat(hilos, rachas).forEach(function(im) {
      im.setVisible(false);
    });
    // Threads that broke: the painted break, 10 frames at 16 fps, where the thread was.
    rotos = rotos.filter(function(r) {
      var f = Math.floor((t - r.t0) * 16);
      if (f > 9) {
        r.sp.destroy();
        return false;
      }
      r.sp.setFrame(f).setPosition(sx(s, r.x, pos), r.y).setTint(tinte);
      return true;
    });
    // The perch at the end of the day.
    var px = sx(s, cfg.day, pos);
    if (px < W + 400 && s.phase !== 'dawn' || s.phase === 'dawn') {
      // Its perch is where the feet of «letargo» go: 4 px to the left of the end of the day.
      rama.setVisible(true).setPosition((s.phase === 'dawn' ? BIRDX : px) - 4, s.perch).setTint(tinte);
    } else {
      rama.setVisible(false);
    }
    // The creature on the grass, and its scent when it smells.
    var cx = 270, cy = 690 + (s.phase === 'day' && !menos ? Math.abs(Math.sin(t * 8)) * -10 : 0);
    if (Kapo.listo()) {
      Kapo.pon({fase: s.phase === 'day' && juego.empezado ? 'dia' : 'quieto', oliendo: s.sniff > 70, tinte: tinte,
        alegre: !!juego.alegre && performance.now() < juego.alegre});
    } else {
      gF.fillStyle(0xf07a2a, 1);
      gF.fillEllipse(cx, cy, 70, 52);
      gF.fillCircle(cx + 30, cy - 20, 22);
      gF.fillStyle(0x222222, 1);
      gF.fillCircle(cx + 38, cy - 24, 4);
    }
    if (s.sniff > 0) {
      gF.lineStyle(4, 0xffd36b, 0.5);
      for (var w = 0; w < 4; w++) {
        var r = 40 + ((t * 120 + w * 40) % 160);
        gF.beginPath();
        gF.arc(cx + 40, cy - 30, r, -0.9, -0.2, false);
        gF.strokePath();
      }
    }
    // The bird.
    var sh = juego.sacude > 0 ? (juego.sacude-- % 2 ? 6 : -6) : 0;
    var clip, pies = null;
    if (s.phase === 'night') {
      clip = s.torpor ? 'letargo' : 'posado';
      pies = s.perch;
    } else if (s.phase === 'dawn') {
      clip = 'tirita';
      pies = s.perch;
    } else if (s.rest > 0) {
      clip = 'posado';
      pies = 618;
    } else if (s.stuck > 0) {
      clip = 'enredado';
      sh += (Math.floor(t * 30) % 2) ? 2 : -2;
    } else if (s.drinking > 0) {
      clip = 'liba';
    } else if (juego.despega > 0) {
      juego.despega--;
      clip = 'despega';
      pies = null;
    } else if (demo) {
      clip = demo > 0 && (performance.now() / 1800) % 1 < 0.55 ? 'sube' : 'baja';
    } else {
      clip = s.hold ? 'sube' : 'baja';
    }
    colibri(t, BIRDX + sh, by, clip, pies, tinte);
    if (s.hold && s.phase === 'day' && !menos && Math.random() < 0.5) {
      juego.plumas.push({x: BIRDX - 10, y: by + 10, vx: -3 - Math.random() * 2, vy: 1 + Math.random(), t: 0});
    }
    // Juice: puffs of the wings, dust of the grass, sugar flying to the chest.
    juego.plumas = juego.plumas.filter(function(p) {
      p.t++;
      p.x += p.vx;
      p.y += p.vy;
      gF.fillStyle(0xffffff, Math.max(0, 0.5 - p.t / 40));
      gF.fillCircle(p.x, p.y, 5);
      return p.t < 20;
    });
    juego.polvo = juego.polvo.filter(function(p) {
      p.t++;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.15;
      gF.fillStyle(0xc8a27a, Math.max(0, 0.8 - p.t / 30));
      gF.fillCircle(p.x, p.y, 7);
      return p.t < 30;
    });
    juego.azucar = juego.azucar.filter(function(p) {
      p.t += 1 / 40;
      var k = Math.max(0, Math.min(1, (p.t - p.d) * 1.6));
      var x = p.x + (230 - p.x) * k, y = p.y + (48 - p.y) * k - Math.sin(k * Math.PI) * 120;
      hexagono(gV, x, y, 18, 0xffc33d, 1);
      return k < 1;
    });
    juego.gotas = juego.gotas.filter(function(p) {
      p.t += 1 / 50;
      var x = p.x + (BIRDX - p.x) * p.t, y = p.y + (by - p.y) * p.t;
      hexagono(gV, x, y, 12, 0xe0613f, 1 - p.t * 0.6);
      return p.t < 1;
    });
    textos.forEach(function(o) {
      if (o.t.visible) {
        o.t.y -= 1.2;
        if (performance.now() > o.hasta) {
          o.t.visible = false;
        }
      }
    });
    // Night: the veil.
    // The wings and the music follow the world (sonidos.sin-parar.json).
    Sonido.vuelo(s.phase === 'day' && juego.empezado && !s.rest && !s.over && !juego.pausa, !!s.hold);
    Sonido.musica(s.over ? null : (noche ? 'noche' : (tarde ? 'tarde' : (s.chest <= 3 * F.HEX ? 'prisa' : 'dia'))));
  }

  // A painted flower: «boca» (the mouth of the open one) goes on the x, y of the flower of the course. The middle one
  // set higher than 420 gets a bare stem down to the grass, drawn behind it.
  function florPintada(libres, it, x, tinte) {
    var banda = it.kind === F.SHUT ? (it.y >= 530 ? 0 : 1) : it.band;
    var estado = it.kind === F.SHUT ? 'cerrada' : (it.used ? 'bebida' : 'abierta');
    // The wool flower shares canvas, mouth and foot with the real one (entera with abierta, deshecha with bebida).
    var pz = FLORES.piezas['thing.flor.' + BANDA[banda] + '.' + estado];
    var key = it.kind === F.WOOL ? 'fly.thing.flor.lana.' + BANDA[banda] + '.' + (it.used ? 'deshecha' : 'entera') :
      'fly.thing.flor.' + BANDA[banda] + '.' + estado;
    var im = libres.shift();
    if (!im || !pz) {
      return;
    }
    im.setTexture(key).setOrigin(pz.boca[0] / pz.tamano[0], pz.boca[1] / pz.tamano[1]).setPosition(x, it.y)
      .setVisible(true).setTint(tinte);
    if (banda === 1 && it.y < FLORES.media_apoya_con_boca_en) {
      var footx = x + (pz.pie[0] - pz.boca[0]) / 2, footy = it.y + (pz.pie[1] - pz.boca[1]) / 2;
      g.lineStyle(7, 0x5b7a3a, 1);
      g.lineBetween(footx, footy - 6, footx, 622);
    }
  }

  // The hummingbird: flying right, so flipped, with the anchor of its clip (the tip of the beak) on the beak
  // of the simulator; the clips with feet stand them on the grass or the branch.
  function colibri(t, x, y, clip, pies, tinte) {
    var c = ANIM.clips[clip];
    var n = c.cuadros.length;
    var i = c.loop ? Math.floor(t * c.fps) % n : Math.min(n - 1, Math.floor(t * c.fps) % n);
    var frame = c.cuadros[i];
    ave.setFrame(frame).setTint(tinte || 0xffffff);
    var beakx = x + F.BEAK;
    if (pies !== null && c.pies && c.pies[frame]) {
      var p = c.pies[frame];
      var fx = (320 - p[0]) / 320;
      ave.setOrigin(fx, p[1] / 224).setPosition(beakx - (0.9375 - fx) * 160, pies);
    } else {
      ave.setOrigin(1 - c.anchor[0], c.anchor[1]).setPosition(beakx + (clip === 'liba' ? (c.mete_pico_px || 0) / 2 : 0), y);
    }
  }

  function hexagono(g, x, y, r, color, alpha) {
    g.fillStyle(color, alpha);
    var pts = [];
    for (var i = 0; i < 6; i++) {
      var an = Math.PI / 3 * i + Math.PI / 6;
      pts.push({x: x + r * Math.cos(an), y: y + r * Math.sin(an)});
    }
    g.fillPoints(pts, true);
  }
  // The bubble of the nose: drops of nectar for a full flower, a dry mark for an empty one, wool for the Embrollo's.
  function burbuja(g, it, x) {
    var y = it.y - 78;
    g.fillStyle(0xfff6e0, 0.95);
    g.fillCircle(x, y, 34);
    g.fillTriangle(x - 8, y + 28, x + 8, y + 28, x, y + 46);
    if (it.kind === F.FLOWER) {
      for (var i = 0; i < it.nectar; i++) {
        hexagono(g, x - (it.nectar - 1) * 11 + i * 22, y, 10, 0xffc33d, 1);
      }
    } else if (it.kind === F.EMPTY) {
      g.lineStyle(5, 0xa58b8b, 1);
      g.lineBetween(x - 14, y - 14, x + 14, y + 14);
      g.lineBetween(x + 14, y - 14, x - 14, y + 14);
    } else {
      g.fillStyle(0x8a72e8, 1);
      g.fillCircle(x, y, 15);
      g.lineStyle(2, 0x4b3a8f, 1);
      g.strokeCircle(x, y, 9);
      g.lineBetween(x - 13, y - 5, x + 13, y + 5);
      g.lineStyle(5, 0xe0613f, 1);
      g.lineBetween(x - 22, y - 22, x + 22, y + 22);
    }
  }
  // The hummingbird, in grey shapes: green body, red throat, long beak; its wings a blur while it beats.
  function pajaro(g, x, y, t, fuerte, letargo, atado, bebe, suelo, noche) {
    var body = noche ? 0x2f6f4f : 0x3f9e4a;
    g.fillStyle(body, 1);
    g.fillEllipse(x - 6, y + 4, 64, 34);
    g.fillCircle(x + 20, y - 6, 16);
    g.fillStyle(0xe0413f, 1);
    g.fillEllipse(x + 14, y + 6, 18, 14);
    g.lineStyle(4, 0x2b2b2b, 1);
    g.lineBetween(x + 34, y - 4, x + 46 + (bebe ? 6 : 0), y - 2);
    g.fillStyle(0x111111, 1);
    if (letargo) {
      g.lineStyle(3, 0x111111, 1);
      g.lineBetween(x + 20, y - 9, x + 28, y - 9);
      g.fillStyle(0xffffff, 0.8);
      g.fillCircle(x + 46, y - 40 - (t * 20 % 20), 6);
    } else {
      g.fillCircle(x + 24, y - 9, 3.5);
    }
    if (!letargo && !suelo) {
      var fase = Math.sin(t * (fuerte ? 70 : 40));
      g.fillStyle(0xd6efe0, fuerte ? 0.6 : 0.45);
      g.fillEllipse(x - 10, y - 18 - fase * 14, 50, 22 + Math.abs(fase) * 14);
    }
    if (atado) {
      g.lineStyle(5, 0x8a72e8, 1);
      g.strokeEllipse(x, y, 90, 50);
      g.lineBetween(x - 40, y - 20, x + 40, y + 20);
    }
  }

  // ---------- Input: press and release anywhere on the sky; keys; the slow way ----------
  function esBoton(e) {
    return e.target.closest && e.target.closest('button, .sp-tarjeta, #panel-ajustes');
  }
  var apretado = false;
  on($('marco'), 'pointerdown', function(e) {
    if (esBoton(e) || !juego || juego.s.over) {
      return;
    }
    if (juego.s.phase === 'night') {
      toca('l');
      return;
    }
    if (juego.s.steps) {
      return;
    }
    apretado = true;
    toca('d');
    if (!mem.dicho.apretado) {
      mem.dicho.apretado = 1;
      guarda();
    }
    if (juego.manoApretar) {
      juego.manoApretar = false;
      mano(null);
    }
  });
  function suelta() {
    if (apretado) {
      apretado = false;
      toca('u');
    }
  }
  on(window, 'pointerup', suelta);
  on(window, 'pointercancel', suelta);
  on(window, 'blur', suelta);
  on(window, 'keydown', function(e) {
    GO.root.classList.add('teclado');
    if (!juego || e.repeat) {
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (juego.s.phase === 'night') {
        toca('l');
      } else if (!juego.s.steps) {
        apretado = true;
        toca('d');
      }
    } else if (e.code === 'KeyO') {
      toca('o');
    } else if (e.code === 'KeyL') {
      toca('l');
    } else if (e.code === 'ArrowUp' && juego.s.steps) {
      toca('h');
    } else if (e.code === 'ArrowDown' && juego.s.steps) {
      toca('e');
    }
  });
  on(window, 'keyup', function(e) {
    if (e.code === 'Space') {
      suelta();
    }
  });
  $('nariz').onclick = function() {
    toca('o');
  };
  $('letargo').onclick = function() {
    toca('l');
  };
  Array.prototype.forEach.call(GO.root.querySelectorAll('[data-paso]'), function(b) {
    b.onclick = function() {
      toca(b.getAttribute('data-paso'));
    };
  });
  $('jugar').onclick = empieza;
  $('seguir-tarjeta').onclick = function() {
    if (GO.onwon) {
      GO.onwon();
    }
  };
  $('volver').onclick = function() {
    // In a play, back to the card (the play is not sent); on the card, out of the game.
    if (juego && !juego.s.over && $('entrada').hidden) {
      juego.s.over = 1;
      Sonido.latido(0);
      Sonido.vuelo(false, false);
      Sonido.musica(null);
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
    }
  };
  Array.prototype.forEach.call(GO.root.querySelectorAll('[data-ajuste]'), function(b) {
    var k = b.getAttribute('data-ajuste');
    b.setAttribute('aria-pressed', String(!!mem.ajustes[k]));
    b.onclick = function() {
      mem.ajustes[k] = !mem.ajustes[k];
      if (k === 'sinprisa' && GO.calm) {
        // «Sin prisa», once chosen, for the whole adventure.
        GO.calm(!!mem.ajustes.sinprisa);
      }
      b.setAttribute('aria-pressed', String(mem.ajustes[k]));
      guarda();
      GO.root.classList.toggle('menos', !!mem.ajustes.menos);
      Sonido.activo(!!mem.ajustes.sonido);
    };
  });
  GO.root.classList.toggle('menos', !!mem.ajustes.menos);
  // It stops by itself when the tab hides, and goes on with a touch.
  on(document, 'visibilitychange', function() {
    if (document.hidden && juego) {
      juego.pausa = true;
      suelta();
    } else if (juego && $('panel-ajustes').hidden) {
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
      game.scene.remove('fly');
    } catch (e) {
      // Not added yet.
    }
    game.textures.getTextureKeys().forEach(function(k) {
      if (!antes.textures[k] && k.indexOf('fly.') === 0) {
        game.textures.remove(k);
      }
    });
    game.cache.json.getKeys().forEach(function(k) {
      if (!antes.json[k] && k.indexOf('fly.') === 0) {
        game.cache.json.remove(k);
      }
    });
    if (window.SIN === SP) {
      window.SIN = null;
    }
    if (GO.host) {
      GO.host.style.background = '';
    }
    GO.root.innerHTML = '';
  };
  return {close: close};
  };
})();
