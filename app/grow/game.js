/**
 * «Hoja a hoja», grow an oak to three acorns: the game of a node `grow` of a scene, played in the moment of its place
 * (app/grow.js opens it). This file draws and listens; the rules are in growsim.js, which the server plays again.
 *
 * - The engine is the place's, lent: the game is a scene of its own in it, at 1440 × 810, and goes with what it loaded
 *   when it closes.
 * - Its files come from the art packs of the site by their key (window.TesapeGrowUrl); its words, from the language
 *   strings; what the student's character remembers of it, from the server (each play takes its notes back).
 * - Each play ended goes out as one event of the scene, with the seed the server gave and its seal: the server says
 *   whether it was won.
 *
 * - The world goes in ticks of a tenth of a second (GrowSim.step); Phaser draws as often as it can between them.
 * - What the player touches is queued and done in the next tick, and written in the log the server will replay.
 * - The interface (jar, buttons, acorn hollows, card and end) is in the DOM over the canvas, in pixels of
 *   the 1440 × 810 scene.
 * - Phaser 4.2.1 with render.maxTextures = 1: with several textures in a batch its shader compares an interpolated
 *   number for equality and the software GL cuts rotated images.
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
   *     (fn(left, top, width, height): where the canvas of the engine goes, under the frame), base (the address of
   *     app/grow/), level, seed and seal (given by the server), memory (of the character), bet (the stake bet before
   *     the first play), names (who speaks: druid and embrollo), text (fn(key, a)), texts (the lines), still (no
   *     movement), muted, params (of the tests), onplay(event), onbet(k), onwon(), onleave().
   * @return {Object} close()
   */
  window.TesapeGrowGame = function(GO) {
  var Q = {get: function(k) {
    var v = (GO.params || {})[k];
    return v === undefined || v === null ? null : String(v);
  }};
  var U = window.TesapeGrowUrl;
  var WD = GO.text;
  /** What is listened to out of the game, to let it go when the game closes. */
  var offs = [];
  var on = function(target, type, fn, capture) {
    target.addEventListener(type, fn, !!capture);
    offs.push(function() {
      target.removeEventListener(type, fn, !!capture);
    });
  };
  var cerrado = false;
  var esc = function(t) {
    return String(t).replace(/[&<>"]/g, function(c) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c];
    });
  };
  var setTimeout = function(fn, ms) {
    // Nothing of a game that has closed goes on.
    return window.setTimeout(function() {
      if (!cerrado) {
        fn();
      }
    }, ms);
  };
  GO.root.innerHTML = '<div id="sprite"></div><div id="marco"><div class="hh-escena" id="escena">' +
    '<div class="hh-hud" id="hud" hidden><div class="hh-huecos" aria-label="' + esc(WD('bellotas')) + '"></div>' +
    '<div class="hh-globo" id="globo" style="--x: 1010px; --y: 112px" hidden><svg class="hh-globo-forma" viewBox="0 0 240 180" ' +
    'aria-hidden="true"><use href="#hh-globo"/></svg><img class="hh-globo-dibujo" alt=""><span class="hh-globo-bola"></span>' +
    '<span class="hh-globo-bola"></span><span class="hh-globo-bola"></span></div>' +
    '<div class="hh-tarro" id="tarro" aria-live="polite" hidden><div class="hh-tarro-vidrio"><img src="' + esc(U('interfaz/tarro-atras.webp')) +
    '" alt=""><div class="hh-tarro-dentro"></div><img src="' + esc(U('interfaz/tarro-delante.webp')) + '" alt=""></div>' +
    '<div class="hh-luna"><svg viewBox="0 0 48 48" aria-hidden="true"><use href="#hh-luna"/></svg></div><div class="hh-tarro-numero">0</div></div>' +
    '<div class="hh-botones" id="botones"></div><div id="dias" aria-label="' + esc(WD('dias_otono')) + '"><i></i><i></i><i></i><i></i><i></i></div>' +
    '<div class="hh-final" id="final" hidden></div></div>' +
    '<button type="button" class="btn jg-esquina" id="volver" aria-label="' + esc(WD('volver')) + '"><svg viewBox="0 0 48 48" ' +
    'aria-hidden="true"><use href="#hh-volver"/></svg><span>' + esc(WD('volver')) + '</span></button>' +
    '<button type="button" class="btn jg-esquina" id="ajustes" aria-expanded="false" aria-controls="panel-ajustes"><svg viewBox="0 0 48 48" ' +
    'aria-hidden="true"><circle cx="24" cy="24" r="7" fill="none" stroke="currentColor" stroke-width="4"/><path d="M24 5v7M24 36v7M5 24h7M36 ' +
    '24h7M10.6 10.6l5 5M32.4 32.4l5 5M10.6 37.4l5-5M32.4 15.6l5-5" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg><span>' +
    esc(WD('ajustes')) + '</span></button>' +
    '<div id="panel-ajustes" hidden><button type="button" class="btn jg-interruptor" data-ajuste="sinprisa" aria-pressed="false"><svg ' +
    'viewBox="0 0 48 48" aria-hidden="true"><path d="M8 34c6-2 8-10 16-10s8 6 16 2" fill="none" stroke="currentColor" stroke-width="4" ' +
    'stroke-linecap="round"/><circle cx="14" cy="16" r="5" fill="currentColor"/></svg><span>' + esc(WD('sinprisa')) + '</span><i></i></button>' +
    '<button type="button" class="btn jg-interruptor" data-ajuste="menos" aria-pressed="false"><svg viewBox="0 0 48 48" aria-hidden="true"><rect ' +
    'x="9" y="9" width="30" height="30" rx="7" fill="none" stroke="currentColor" stroke-width="4"/><path d="M17 24h14" stroke="currentColor" ' +
    'stroke-width="4" stroke-linecap="round"/></svg><span>' + esc(WD('menos')) + '</span><i></i></button>' +
    '<button type="button" class="btn jg-interruptor" data-ajuste="sonido" aria-pressed="true"><svg viewBox="0 0 48 48" aria-hidden="true"><path ' +
    'd="M8 19h8l10-8v26l-10-8H8z" fill="currentColor"/><path d="M32 17c3 4 3 10 0 14M37 12c6 7 6 17 0 24" fill="none" stroke="currentColor" ' +
    'stroke-width="4" stroke-linecap="round"/></svg><span>' + esc(WD('sonido')) + '</span><i></i></button></div>' +
    '<button type="button" class="btn btn-main" id="esperar" hidden><img src="' + esc(U('interfaz/iconos/icon.grow.hoja.webp')) + '" alt=""><span>' +
    esc(WD('esperar')) + '</span><kbd>E</kbd></button>' +
    '<div id="bocadillo" hidden><i></i><p></p></div><div id="rotulo" hidden><i></i><span></span></div>' +
    '<div id="estela" hidden><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
    '<div id="mano" hidden><i></i><img src="' + esc(GO.base + 'mano.svg') + '" alt=""></div><img id="carta" alt="" hidden>' +
    '<div id="pausa" hidden><button type="button" class="btn btn-main hh-jugar"><svg viewBox="0 0 48 48" aria-hidden="true"><use ' +
    'href="#hh-jugar"/></svg>' + esc(WD('seguir')) + '</button></div>' +
    '<div id="gira"><svg viewBox="0 0 96 96" aria-hidden="true"><rect x="30" y="14" width="36" height="68" rx="8" fill="none" ' +
    'stroke="currentColor" stroke-width="5"/><path d="M76 30c8 8 8 28 0 36m0 0l-2-12m2 12l-12-2" fill="none" stroke="currentColor" ' +
    'stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg><p>' + esc(WD('gira')) + '</p></div>' +
    '<div class="jg-entrada" id="entrada"><div class="hh-velo"></div><div class="hh-tarjeta"><div class="hh-premio"><img id="premio" src="' +
    esc(U('interfaz/premio-provisional.webp')) + '" alt="' + esc(WD('premio_alt')) + '"></div><h1></h1><ul class="hh-piedras" aria-label="' +
    esc(WD('nivel')) + '"></ul><button type="button" class="btn btn-main hh-jugar" id="jugar"><svg viewBox="0 0 48 48" aria-hidden="true"><use ' +
    'href="#hh-jugar"/></svg>' + esc(WD('jugar')) + '</button></div></div>' +
    '<div class="jg-entrada" id="apuesta" hidden></div><div class="jg-entrada" id="camino" hidden></div><pre id="medidas" hidden></pre>' +
    '<form id="afinar" hidden></form></div></div>';
  // The pictures the styles name, from the art packs.
  [['--grow-portrait-druida-mayor', 'arte/portrait.druida-mayor.webp'], ['--grow-cara-embrollo', 'interfaz/cara-embrollo.webp'],
    ['--grow-thing-sol', 'arte/thing.sol.webp'], ['--grow-spr-hoja-roble-otono', 'arte/spr.hoja.roble.otono.webp'],
    ['--grow-azucar-gris', 'interfaz/azucar-gris.webp']].forEach(function(v) {
    var url = U(v[1]);
    GO.root.style.setProperty(v[0], url ? 'url("' + url + '")' : 'none');
  });
  /** The plays of this node so far: the k-th has its own seed. */
  var jugadas = 0;
  /** A play won since the game opened: the node can go on from any card, whatever is played after it. */
  var ganadoAqui = false;
  var semillaDe = function(k) {
    return ((GO.seed + k * 104729) & 0x7fffffff) || 1;
  };
  var G = window.GrowSim;
  var A = window.TesapeGrowArt;
  var X = GO.texts;
  var S = window.TesapeGrowSound;
  var HH = window.TesapeGrowUI;
  var W = 1440;
  var H = 810;
  var KEY = 'tesape-hoja-a-hoja';
  var NIVELES = ['sendero', 'ladera', 'cumbre'];
  var NOMBRES = {sendero: WD('sendero'), ladera: WD('ladera'), cumbre: WD('cumbre')};
  var $ = function(s) {
    return GO.root.querySelector(s);
  };

  // ---------------------------------------------------------------------------------------------- what is kept

  var M0 = GO.memory || {};
  var mem = {vistos: {}, ganado: Object.assign({}, M0.won || {}), perdidas: M0.loss || 0, partidas: M0.plays || 0,
    toques: M0.touch || 0, ajustes: {sinprisa: GO.calm && GO.calm() !== null ? !!GO.calm() : !!(M0.set || {}).calm, menos: !!(M0.set || {}).less, sonido: !(M0.set || {}).mute}};
  (M0.seen || []).forEach(function(k) {
    mem.vistos[k] = 1;
  });
  // What the game remembers goes to the server with each play (notas): the device keeps nothing.
  var guarda = function() {
    return null;
  };
  /** What goes with each play for the character to remember: the warnings heard, the first touches, the settings. */
  var notas = function() {
    return {seen: Object.keys(mem.vistos), touch: Math.min(3, mem.toques || 0),
      set: {calm: !!mem.ajustes.sinprisa, less: !!mem.ajustes.menos, mute: !mem.ajustes.sonido}};
  };
  if (Q.get('sinprisa') === '1') {
    mem.ajustes.sinprisa = true;
  }
  if (Q.get('menos') === '1' || GO.still || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    mem.ajustes.menos = true;
  }
  if (Q.get('mudo') === '1' || GO.muted) {
    mem.ajustes.sonido = false;
  }
  var rapido = parseFloat(Q.get('rapido') || '1');

  // ---------------------------------------------------------------------------------------------- the state

  var game = null;
  var sc = null;
  var sim = null;
  var scr = null;
  var cfg = null;
  var nivel = NIVELES.indexOf(GO.level) >= 0 ? GO.level : 'sendero';
  var semilla = 0;
  var log = [];
  var pend = [];
  var fase = 'tarjeta';
  // While the camera looks at the tower, the sugar of the leaves is not drawn: it would float in the sky at the edge.
  var sinAzucar = false;
  var pausado = false;
  var acc = 0;
  var resto = 0;
  var espera = false;
  var primera = false;
  var bot = null;
  var escala = 1;
  var vstage = 1;
  var menos = false;
  var ligero = false;
  var lento = 0;
  var enVuelo = 0;
  var combo = 0;
  var ultimaRecogida = 0;
  var ultimoToque = 0;
  var ultimaAyuda = 0;
  var ultimaCompra = 0;
  var ultimoAcopio = 0;
  var acopios = 0;
  var ultimaReaccion = -99999;
  var ultimaPalabra = '';
  var dicho = {};
  var hablando = false;
  /** It goes up each time the scene is cleared: what a line of before was going to do when it ended is dropped. */
  var turno = 0;
  var colaVoz = [];
  /** The hand that teaches: {tipo: 'toca' | 'tira' | 'pasa', de, a, t0, vueltas}; nothing when it is away. */
  var gesto = null;
  var carta = null;
  var suprime = 0;
  var pasadaDe = -1;
  var nubeAviso = 0;
  var luci = -1;
  var piezas = {};
  var hojasDe = {};
  var listaSonido = [];
  var listaVoces = [];
  var provisional = [];
  var O = {};
  var L = [];
  var nubes = {};
  var orugas = {};
  var frutos = [];
  var ui = {};
  var vista = {};
  var intro = false;
  var fabricas = 0;
  /** Where the Embrollo sits: on the arm of the lantern's post (each place may say its own perch). */
  var EMB = {x: 1218, y: 352};
  /**
   * Each level is a place of the way up: the bank of the stream, the dry slope across it and the crest of the hill.
   * A place has its backdrop (scene.<place>.dia, .noche, .tarde, .otono and .suelo) and its points (where the
   * Embrollo perches and, on the crest, where the tower is, in pixels of the scene). What a place does not have yet
   * is the stream's.
   */
  var LUGAR = {sendero: 'arroyo', ladera: 'ladera', cumbre: 'cumbre'};
  var PARTES = ['dia', 'noche', 'tarde', 'otono', 'suelo'];
  var PUNTOS = {percha: [1218, 352], torre: [1085, 190]};
  /** What is won in each level to go on: the bridge, the steps of root and the lookout. */
  var PREMIOS = {sendero: WD('premio_sendero'), ladera: WD('premio_ladera'), cumbre: WD('premio_cumbre')};
  var lugar = 'arroyo';
  var lugarPedido = '';
  var lugares = {};

  // ---------------------------------------------------------------------------------------------- the frame

  var marco = $('#marco');
  var escena = $('#escena');
  var fit = function() {
    var r = GO.host.getBoundingClientRect();
    var k = Math.min(r.width / W, r.height / H) || 1;
    var w = Math.round(W * k);
    var h = Math.round(H * k);
    var left = Math.round((r.width - w) / 2);
    var top = Math.round((r.height - h) / 2);
    marco.style.width = w + 'px';
    marco.style.height = h + 'px';
    marco.style.left = left + 'px';
    marco.style.top = top + 'px';
    escena.style.transform = 'scale(' + (w / W) + ')';
    escala = k;
    if (GO.place) {
      GO.place(left, top, w, h);
    }
  };
  var ancho = window.innerWidth;
  on(window, 'resize', function() {
    // A sudden change of size (the cable of the classroom board) stops the play; it goes on with a touch.
    if (fase === 'jugando' && Math.abs(window.innerWidth - ancho) > 200) {
      pausa(true);
    }
    ancho = window.innerWidth;
    fit();
  });
  on(document, 'visibilitychange', function() {
    if (document.hidden && fase === 'jugando') {
      pausa(true);
    }
  });
  fit();

  var aEscena = function(x, y) {
    var c = sc.cameras.main;
    return {x: (x - c.worldView.x) * c.zoom, y: (y - c.worldView.y) * c.zoom};
  };
  var aMundo = function(x, y) {
    var c = sc.cameras.main;
    return {x: c.worldView.x + x / c.zoom, y: c.worldView.y + y / c.zoom};
  };
  /** The centre of an element of the interface, in pixels of the scene. */
  var centro = function(el) {
    var r = el.getBoundingClientRect();
    var m = marco.getBoundingClientRect();
    var k = m.width / W;
    return {x: (r.left + r.width / 2 - m.left) / k, y: (r.top + r.height / 2 - m.top) / k};
  };

  // ---------------------------------------------------------------------------------------------- the interface

  var montaInterfaz = function() {
    // The drawings of the buttons and of the hollows are the pieces icon.grow.*, the hexagon is spr.azucar and the tree
    // that is missing is the sapling.
    var icono = function(n) {
      var one = U('interfaz/iconos/icon.grow.' + n + '.webp');
      var two = U('interfaz/iconos/2x/icon.grow.' + n + '.webp');
      return '<img src="' + one + '"' + (two ? ' srcset="' + one + ' 1x, ' + two + ' 2x"' : '') + ' alt="">';
    };
    var boton = function(clave, palabra, tecla) {
      return '<button type="button" class="hh-boton" data-gasto="' + clave + '" data-estado="normal" aria-label="' + palabra + '" hidden>' +
        '<span class="hh-boton-relleno"></span><span class="hh-tecla" aria-hidden="true">' + tecla + '</span>' +
        '<span class="hh-boton-dibujo">' + icono(clave) + '</span>' +
        '<span class="hh-boton-falta"><img src="' + U('arte/being.roble.3.webp') + '" alt=""></span>' +
        '<span class="hh-boton-palabra">' + palabra + '</span>' +
        '<span class="hh-precio"><img class="hh-azucar-no" src="' + U('interfaz/azucar-gris.webp') + '" alt=""><img class="hh-azucar-si" src="' +
        U('interfaz/azucar.webp') + '" alt=""><b>0</b></span>' +
        '<svg class="hh-sello hh-candado" viewBox="0 0 48 48" aria-hidden="true"><use href="#hh-candado"/></svg>' +
        '<svg class="hh-sello hh-hecho" viewBox="0 0 48 48" aria-hidden="true"><use href="#hh-hecho"/></svg>' +
        '<svg class="jg-luna-boton" viewBox="0 0 48 48" aria-hidden="true"><use href="#hh-luna"/></svg></button>';
    };
    $('#botones').innerHTML = boton('hoja', WD('hoja'), 1) + boton('raiz', WD('raiz'), 2) + boton('bellota', WD('bellota'), 3);
    var hueco = '<div class="hh-hueco" data-estado="vacia"><img class="hh-silueta" src="' + U('interfaz/iconos/icon.grow.bellota.webp') + '" alt="">' +
      '<img class="hh-fruto" src="' + U('interfaz/iconos/icon.grow.bellota.webp') + '" alt=""></div>';
    $('.hh-huecos').innerHTML = hueco + hueco + hueco;
    ui.globo = HH.globo($('#globo'));
    ui.tarroEl = $('#tarro');
    ui.tarro = HH.tarro(ui.tarroEl);
    ui.b = {};
    [['hoja', 'h'], ['raiz', 'r'], ['bellota', 'b']].forEach(function(p) {
      var el = $('[data-gasto="' + p[0] + '"]');
      ui.b[p[0]] = {el: el, b: HH.boton(el), code: p[1], visto: ''};
      el.addEventListener('click', function() {
        // A drag that ended over the button has already bought.
        if (performance.now() - suprime > 450) {
          toque([p[1]]);
        }
      });
      // Touching the button buys; so does dragging it out, as a card: its drawing follows the finger.
      el.addEventListener('pointerdown', function(e) {
        carta = {code: p[1], id: e.pointerId, x: e.clientX, y: e.clientY, lejos: false, src: U('interfaz/iconos/icon.grow.' + p[0] + '.webp')};
      });
    });
    var sueltaCarta = function() {
      carta = null;
      $('#carta').hidden = true;
    };
    on(document, 'pointermove', function(e) {
      if (!carta || e.pointerId !== carta.id) {
        return;
      }
      var m = marco.getBoundingClientRect();
      var k = m.width / W;
      if (!carta.lejos && Math.hypot(e.clientX - carta.x, e.clientY - carta.y) > 18 * k) {
        carta.lejos = true;
        $('#carta').src = carta.src;
        $('#carta').hidden = fase !== 'jugando';
      }
      if (carta.lejos) {
        $('#carta').style.transform = 'translate(' + ((e.clientX - m.left) / k).toFixed(1) + 'px,' + ((e.clientY - m.top) / k).toFixed(1) + 'px)';
      }
    });
    on(document, 'pointerup', function(e) {
      if (carta && e.pointerId === carta.id) {
        if (carta.lejos) {
          suprime = performance.now();
          toque([carta.code]);
        }
        sueltaCarta();
      }
    });
    on(document, 'pointercancel', sueltaCarta);
    // The browser's own drag of a picture would take the pointer away in the middle of the gesture.
    on(GO.root, 'dragstart', function(e) {
      e.preventDefault();
    });
    // The label of the mark of the night, beside the dotted line of the jar.
    ui.rotuloLuna = document.createElement('div');
    ui.rotuloLuna.className = 'jg-rotulo-luna';
    ui.rotuloLuna.textContent = WD('paralanoche');
    ui.tarroEl.appendChild(ui.rotuloLuna);
    // The arrow that says a price has gone up, in the tag of the acorn.
    ui.b.bellota.el.querySelector('.hh-precio').insertAdjacentHTML('beforeend',
      '<svg class="jg-sube" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 9h-5v9H9v-9H4z" fill="currentColor" stroke="#3a1206" stroke-width="1.6" stroke-linejoin="round"/></svg>');
    ui.huecos = Array.prototype.map.call(GO.root.querySelectorAll('.hh-hueco'), function(el) {
      return HH.hueco(el);
    });
    pintaPiedras();
    $('#jugar').addEventListener('click', function() {
      empieza();
    });
    $('#volver').addEventListener('click', function() {
      if (fase !== 'tarjeta') {
        tarjeta();
      } else if (ganadoAqui && GO.onwon) {
        // Out of the game: once a play was won here, out goes on along the path (the win is not lost).
        GO.onwon();
      } else if (GO.onleave) {
        GO.onleave();
      }
    });
    $('#ajustes').addEventListener('click', function() {
      var panel = $('#panel-ajustes');
      panel.hidden = !panel.hidden;
      this.setAttribute('aria-expanded', String(!panel.hidden));
      // Closed, the keys are the game's again: a button left with the focus took the bar (it toggled a setting instead
      // of picking sugar until the page was loaded again).
      if (panel.hidden) {
        this.blur();
      }
      // Opening the settings stops the play.
      if (fase === 'jugando') {
        congela(!panel.hidden);
      }
    });
    Array.prototype.forEach.call(GO.root.querySelectorAll('[data-ajuste]'), function(el) {
      var k = el.getAttribute('data-ajuste');
      el.setAttribute('aria-pressed', String(!!mem.ajustes[k]));
      el.addEventListener('click', function(e) {
        mem.ajustes[k] = !mem.ajustes[k];
        if (k === 'sinprisa' && GO.calm) {
          // «Sin prisa», once chosen, for the whole adventure.
          GO.calm(!!mem.ajustes.sinprisa);
        }
        el.setAttribute('aria-pressed', String(mem.ajustes[k]));
        // Touched with the mouse or the finger, the switch does not keep the focus (the bar would toggle it again).
        if (e.detail) {
          el.blur();
        }
        guarda();
        aplicaAjustes();
      });
    });
    $('#esperar').addEventListener('click', function() {
      toque(['w']);
    });
    $('#pausa').addEventListener('click', function() {
      pausa(false);
    });
    aplicaAjustes();
  };

  /** The key of a part of the backdrop of a place: its own if it has come, the stream's if not. */
  var fondo = function(l, parte) {
    var k = 'scene.' + l + '.' + parte;
    return piezas[k] ? k : 'scene.arroyo.' + parte;
  };
  /** The points of a place (scene.<place>.puntos.json, gathered in arte/lugares.json), or the ones of always. */
  var puntosDe = function(l) {
    var p = lugares[l] || {};
    // The points come in pixels of the picture of the place; «escala» says how many of them are one of the scene.
    var k = p.escala || 1;
    var uno = function(n) {
      return Array.isArray(p[n]) && p[n].length >= 2 ? p[n].map(function(v) {
        return v / k;
      }) : PUNTOS[n] || null;
    };
    // percha: where the Embrollo sits; torre and its box: what the lookout shows; charco: the puddle he drinks.
    return {percha: uno('percha'), torre: uno('torre'), caja: uno('torre_caja'), charco: uno('charco')};
  };
  /**
   * A place that shows its day but not yet its night, its dusk or its autumn (they have not been painted, or they
   * are still on their way: they come after the day and the soil) does not borrow the stream's, which would be
   * another landscape at nightfall: it shows its own day in the light of that hour, tinted. No more memory: it is
   * the same picture.
   */
  var LUZ = {noche: 0x4c5aa6, tarde: 0xffb48a, otono: 0xffd29a};
  /** Which picture a part of the backdrop of a place takes now, of what is loaded: {key, luz}. */
  var parteDe = function(l, parte) {
    var propia = 'scene.' + l + '.' + parte;
    if (piezas[propia] && sc.textures.exists(propia)) {
      return {key: propia, luz: 0};
    }
    if (LUZ[parte] && piezas['scene.' + l + '.dia']) {
      return {key: 'scene.' + l + '.dia', luz: LUZ[parte]};
    }
    return {key: piezas[propia] ? propia : 'scene.arroyo.' + parte, luz: 0};
  };
  /** The water of the soil of the stream by stretch of root, as it was read at the start: the one of a place without its own. */
  var AGUA0 = null;
  /**
   * Dresses the scene with what the place has loaded: the five pictures of the backdrop and the height of the water
   * of its soil; and lets go of the graphics card every backdrop and layer that is no longer shown.
   */
  var visteLugar = function(l) {
    var uso = {};
    [O.dia, O.noche, O.tarde, O.otono, O.suelo].forEach(function(o, i) {
      var p = parteDe(l, PARTES[i]);
      if (sc.textures.exists(p.key)) {
        if (o.texture.key !== p.key) {
          o.setTexture(p.key).setScale(E(p.key));
        }
        if (p.luz) {
          o.setTint(p.luz);
        } else {
          o.clearTint();
        }
      }
      uso[o.texture.key] = 1;
    });
    var suelo = (lugares[l] || {}).suelo;
    var agua = (suelo && suelo.agua_arriba_y_por_tramo) || AGUA0;
    Object.keys(agua).forEach(function(n) {
      A.SUELO.agua[n] = agua[n];
    });
    // The steps of root of the slope come when it is won (ponEscalones) and go with the place.
    if (O.escalones) {
      O.escalones.destroy();
      O.escalones = null;
    }
    A.sueltaClaves(sc, Object.keys(piezas).filter(function(k) {
      return /^(scene|layer)\./.test(k) && !uso[k];
    }));
  };
  /**
   * Puts a place. First its day and its soil, which are enough to start (done() then): the scene changes, the
   * Embrollo goes to its perch and what the place before had is let go. Then, behind, its night, its dusk, its
   * autumn; until they come, its day in the light of the hour.
   */
  var ponLugar = function(l, done) {
    lugarPedido = l;
    var propias = function(partes) {
      return partes.map(function(p) {
        return 'scene.' + l + '.' + p;
      }).filter(function(k) {
        return !!piezas[k];
      });
    };
    // What cannot be tinted from its own day is the stream's, if the place does not have it.
    var antes = PARTES.filter(function(p) {
      return p === 'dia' || p === 'suelo' || !piezas['scene.' + l + '.dia'];
    }).map(function(p) {
      return piezas['scene.' + l + '.' + p] ? 'scene.' + l + '.' + p : 'scene.arroyo.' + p;
    });
    A.cargaClaves(sc, piezas, antes, function() {
      if (lugarPedido !== l) {
        // Another place was asked for meanwhile: that one will answer.
        return;
      }
      lugar = l;
      visteLugar(l);
      // The puddle of the slope: the earth that shows as it dries, over it, unseen until the Embrollo drinks.
      if (O.charco) {
        O.charco.destroy();
        O.charco = null;
      }
      var pt = puntosDe(l);
      if (pt.charco) {
        O.charco = sc.add.image(pt.charco[0], pt.charco[1], 'fx.suave').setDepth(6.5).setTint(0xb08a4e).setScale(1.25, 0.42).setAlpha(0);
      }
      EMB.x = pt.percha[0];
      EMB.y = pt.percha[1];
      O.embrollo.setPosition(EMB.x, EMB.y);
      O.ojos.setPosition(EMB.x - 24, EMB.y - 48);
      if (done) {
        done();
      }
      A.cargaClaves(sc, piezas, propias(['noche', 'tarde', 'otono']), function() {
        if (lugarPedido === l) {
          visteLugar(l);
        }
      });
    });
  };
  /** The stream is heard where it is seen: in its own place, and in the ones that still borrow its backdrop. */
  var suenaArroyo = function(vol) {
    S.bucle('arroyo', 'sound.ambient.arroyo', fondo(lugar, 'dia').indexOf('scene.arroyo.') === 0 ? vol : 0);
  };
  /** A cut of the day of a place, as the background of a box w wide (16:9): the meadow where the oak grows. */
  var recorte = function(l, w) {
    var key = 'scene.' + l + '.dia';
    var k = w / 840;
    return piezas[key] ? 'url("' + U('arte/' + piezas[key].file) + '") ' + (-300 * k).toFixed(1) + 'px ' + (-88 * k).toFixed(1) + 'px / ' + (1440 * k).toFixed(1) + 'px ' +
      (560 * k).toFixed(1) + 'px no-repeat' : '';
  };
  var dias = function(n) {
    return WD(n === 1 ? 'day' : 'days', n);
  };
  var todoGanado = function() {
    return NIVELES.every(function(n) {
      return !!mem.ganado[n];
    });
  };
  /**
   * The card of the level that is chosen: the picture of its place (a cut of its day; the painted prize of the
   * stream for Sendero, and for a place that has no backdrop yet), and a title that does not ask for three acorns
   * again when the three levels are won.
   */
  var pintaTarjeta = function() {
    var caja = $('.hh-premio');
    var l = LUGAR[nivel];
    var corte = l === 'arroyo' ? '' : recorte(l, 480);
    caja.style.background = corte;
    caja.setAttribute('data-lugar', l);
    $('#premio').hidden = !!corte;
    if (corte) {
      caja.setAttribute('role', 'img');
      caja.setAttribute('aria-label', NOMBRES[nivel]);
    } else {
      caja.removeAttribute('role');
      caja.removeAttribute('aria-label');
    }
    // A place after the first says at the door what it brings new, in a line that stands out.
    var h1 = $('.hh-tarjeta h1');
    var nuevo = $('.hh-tarjeta .mg-nuevo');
    if (!nuevo && h1) {
      nuevo = document.createElement('p');
      nuevo.className = 'mg-nuevo';
      h1.parentNode.insertBefore(nuevo, h1.nextSibling);
    }
    if (nuevo) {
      var nt = WD('nuevo_' + GO.level);
      nuevo.hidden = !nt || nt.charAt(0) === '[';
      nuevo.textContent = nuevo.hidden ? '' : nt;
    }
    $('.hh-tarjeta h1').innerHTML = (todoGanado() ? WD('tarjeta_otra') : WD('tarjeta')).split('|').map(function(t) {
      return t.replace(/[&<>"]/g, function(c) {
        return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c];
      });
    }).join('<br>');
  };

  var abierto = function(n) {
    return n === GO.level;
  };

  var pintaPiedras = function() {
    $('.hh-piedras').innerHTML = NIVELES.map(function(n) {
      var open = abierto(n);
      // A level that is won shows it: a tick on its stone and its best mark under its name.
      var won = mem.ganado[n];
      return '<li><button type="button" class="hh-piedra" data-nivel="' + n + '" aria-pressed="' + (n === nivel) + '"' + (open ? '' : ' disabled') + '>' +
        '<svg class="hh-roca" viewBox="0 0 160 112" aria-hidden="true"><use href="#hh-piedra-' + n + '"/></svg>' +
        (open ? '' : '<svg class="hh-sello" viewBox="0 0 48 48" aria-hidden="true"><use href="#hh-candado"/></svg>') +
        (won ? '<svg class="hh-sello jg-visto" viewBox="0 0 48 48" aria-hidden="true"><use href="#hh-hecho"/></svg>' : '') + '<span>' + NOMBRES[n] + '</span>' +
        (won ? '<small class="jg-marca">' + dias(won) + '</small>' : '') + '</button></li>';
    }).join('');
    pintaTarjeta();
    Array.prototype.forEach.call(GO.root.querySelectorAll('.hh-piedra'), function(el) {
      el.addEventListener('click', function() {
        nivel = el.getAttribute('data-nivel');
        pintaPiedras();
        if (S && fase === 'tarjeta') {
          S.toca('sound.choose');
        }
        if (sc && fase === 'tarjeta') {
          // The scene behind the card is the place of the level.
          ponLugar(LUGAR[nivel]);
        }
      });
    });
  };

  var aplicaAjustes = function() {
    menos = !!mem.ajustes.menos;
    if (menos) {
      GO.root.setAttribute('data-movimiento', 'menos');
    } else {
      GO.root.removeAttribute('data-movimiento');
    }
    S.activo(!!mem.ajustes.sonido);
    $('#esperar').hidden = !(mem.ajustes.sinprisa && fase === 'jugando');
  };

  // ---------------------------------------------------------------------------------------------- small helpers

  /** A tween that «menos movimiento» turns into its end. */
  var tw = function(conf) {
    if (menos) {
      conf.duration = 1;
      conf.delay = 0;
      conf.ease = 'Linear';
    }
    return sc.tweens.add(conf);
  };

  var vivas = 0;
  /** A few little things that fly out and go: never with «menos movimiento» nor on a slow device. */
  var motas = function(key, x, y, n, o) {
    if (menos || ligero || vivas > 60) {
      return;
    }
    o = o || {};
    for (var i = 0; i < n; i++) {
      var a = (o.de === undefined ? 0 : o.de) + Math.random() * (o.abre === undefined ? Math.PI * 2 : o.abre);
      var d = (o.lejos || 50) * (0.5 + Math.random() * 0.7);
      var m = sc.add.image(x, y, key, F(key, 0)).setDepth(o.depth || 88).setScale(E(key) * (o.escala || 1) * (0.6 + Math.random() * 0.6));
      m.tmp = true;
      if (o.tinte) {
        m.setTint(o.tinte);
      }
      vivas++;
      sc.tweens.add({targets: m, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d + (o.cae || 0), alpha: 0, angle: (Math.random() - 0.5) * 120,
        duration: (o.dura || 450) * (0.7 + Math.random() * 0.6), ease: 'Cubic.easeOut', onComplete: function(t, objs) {
          objs[0].destroy();
          vivas--;
        }});
    }
  };

  var bote = function(obj, k, ms) {
    if (menos || !obj || !obj.scene) {
      return;
    }
    var sx = obj.baseX || obj.scaleX;
    var sy = obj.baseY || obj.scaleY;
    obj.baseX = sx;
    obj.baseY = sy;
    sc.tweens.add({targets: obj, scaleX: sx * k, scaleY: sy * k, duration: ms || 90, yoyo: true, ease: 'Quad.easeOut', onComplete: function() {
      if (obj.scene) {
        obj.setScale(sx, sy);
      }
    }});
  };

  /** How much a piece is scaled to its size in the scene (the artist paints at double size), and its frame if it is a sheet. */
  var E = function(key) {
    return A.e(sc, key);
  };
  var F = function(key, n) {
    var t = sc.textures.get(key);
    if (t.frameTotal <= 1) {
      return undefined;
    }
    return t.has(n || 0) ? (n || 0) : t.getFrameNames()[0];
  };
  /** A piece at its size in the scene, on a frame of its sheet, with the anchor its sheet says. */
  var pieza = function(x, y, key, frame) {
    var o = sc.add.image(x, y, key, F(key, frame)).setScale(E(key));
    var m = A.META[key];
    if (m && m.anchor) {
      o.setOrigin(m.anchor[0], m.anchor[1]);
    }
    return o;
  };
  /** A drawing of a sheet played once where something happened (or nothing, if the piece is a single drawing). */
  var efecto = function(key, x, y, k, cuadros, depth, anchor) {
    var m = A.META[key];
    if (menos || ligero || !m || !sc.textures.exists(key)) {
      return null;
    }
    var n = cuadros ? cuadros.length : m.frames;
    var o = pieza(x, y, key, cuadros ? cuadros[0] : 0).setDepth(depth || 89);
    o.tmp = true;
    o.setScale(E(key) * (k || 1));
    if (anchor) {
      o.setOrigin(anchor[0], anchor[1]);
    }
    var f = {n: 0};
    sc.tweens.add({targets: f, n: n - 0.01, duration: n * 1000 / (m.fps > 1 ? m.fps : 12), onUpdate: function() {
      var i = Math.floor(f.n);
      o.setFrame(cuadros ? cuadros[i] : i, true, false);
    }, onComplete: function() {
      o.destroy();
    }});
    return o;
  };
  /** The drawing of the root with n stretches (the fine one while the tree is a sprout or a seedling), and the tip of a stretch. */
  var raizKey = function(n) {
    return 'being.roble.raiz.' + (A.RAIZ.de[Math.min(5, vstage)] === 'fina' ? 'fina.' : '') + n;
  };
  var punta = function(n) {
    var t = A.RAIZ[A.RAIZ.de[Math.min(5, vstage)]][n - 1] || [0, n * 40];
    return {x: A.PIE.x + t[0], y: A.PIE.y + t[1]};
  };
  var HOJA = 'spr.hoja.roble.';
  /** A leaf that is let go: it yellows and comes down turning (the turn is painted; the fall is put here). */
  var caeHoja = function(img, delay) {
    var key = HOJA + 'cae';
    var m = A.META[key];
    if (menos || !m) {
      img.destroy();
      return;
    }
    var x = img.x;
    var y = img.y - 40 * A.TALLA[vstage];
    sc.time.delayedCall(delay || 0, function() {
      if (!img.scene) {
        return;
      }
      img.setTexture(key, 0).setOrigin(0.5).setPosition(x, y).setAngle(0);
      var f = {t: 0};
      sc.tweens.add({targets: f, t: 1, duration: 1100, onUpdate: function() {
        img.setFrame(Math.floor(f.t * 13) % m.frames, true, false);
        img.setPosition(x + Math.sin(f.t * 7) * 26, y + (A.PIE.y - 14 - y) * f.t * f.t);
      }, onComplete: function() {
        sc.tweens.add({targets: img, alpha: 0, duration: 500, onComplete: function() {
          img.destroy();
        }});
      }});
    });
  };

  /** Where the bud of a slot is in the world, at the stage the tree shows, and which of the three painted angles its leaf has. */
  var yema = function(slot, stage) {
    var p = A.SITIOS[stage || vstage][slot] || A.SITIOS[4][slot];
    return {x: A.PIE.x + p[0], y: A.PIE.y + p[1], a: p[2], agua: p[3]};
  };
  /** The middle of a leaf (where it is touched): the leaf goes up from its stalk, which sits on the bud. */
  var medio = function(slot) {
    var p = yema(slot);
    var k = A.TALLA[vstage];
    return {x: p.x + A.ANGULOS[p.a].dx * k, y: p.y - 50 * k};
  };
  var puntoTarro = function() {
    var p = centro(ui.tarroEl.hidden ? $('#botones') : ui.tarroEl);
    return aMundo(ui.tarroEl.hidden ? 120 : p.x, ui.tarroEl.hidden ? 700 : p.y + 10);
  };

  // ---------------------------------------------------------------------------------------------- the words

  var bocadillo = $('#bocadillo');
  var ponBocadillo = function(quien, texto, ancla) {
    bocadillo.hidden = false;
    bocadillo.setAttribute('data-quien', quien === X.EMBROLLO ? 'embrollo' : 'druida');
    bocadillo.querySelector('p').textContent = texto;
    bocadillo.querySelector('p').setAttribute('data-nombre', quien === X.EMBROLLO ? GO.names.embrollo : GO.names.druida);
    var p = ancla ? aEscena(ancla.x, ancla.y) : (quien === X.EMBROLLO ? aEscena(EMB.x, EMB.y - 30) : aEscena(330, 430));
    var w = Math.min(560, 150 + texto.length * 16);
    // Beside what it speaks of and a little above, never over it: to its right if it fits, else to its left.
    var x = ancla ? (p.x + 70 + w < W - 20 ? p.x + 70 : p.x - 70 - w) : p.x - (quien === X.EMBROLLO ? w - 40 : 60);
    x = Math.max(20, Math.min(W - w - 20, x));
    // At the end, never over the two buttons of the end.
    var y = Math.max(104, Math.min(fase === 'final' ? 310 : 500, p.y - (ancla ? 150 : 120) + (quien === X.EMBROLLO && !ancla ? 250 : 0)));
    if (ancla && ancla.fijo) {
      // A place of the screen of its own (its middle and its top): what it speaks of fills the view.
      x = ancla.fijo[0] - w / 2;
      y = ancla.fijo[1];
    }
    bocadillo.style.left = x + 'px';
    bocadillo.style.top = y + 'px';
    // Restart its little entrance.
    bocadillo.style.animation = 'none';
    void bocadillo.offsetWidth;
    bocadillo.style.animation = '';
  };

  /**
   * Says a line: its bubble next to what it speaks of, and its voice if it is recorded. A line never sounds over
   * another: one that comes while another sounds is dropped, unless it has to be said (o.espera), and then it waits.
   *
   * @param {string} k the key of the line in Textos.T
   * @param {Object} ancla a point of the world, or nothing (over who speaks)
   * @param {Object} o espera: true to queue it
   * @return {boolean} whether it will be said
   */
  var decir = function(k, ancla, o) {
    var line = X.T[k];
    if (!line || fase === 'tarjeta') {
      return false;
    }
    if (vitorea && VITORES[k]) {
      // The first play of the adventure (the node with `creaturecheers`): the creature cheers the score, not the druid.
      vitor(VITORES[k]);
      if (o && o.luego) {
        later2(1400, o.luego);
      }
      return true;
    }
    if (hablando) {
      if (o && o.fijo) {
        // A line that has to be said whatever happens goes first in the queue, and is never late.
        colaVoz.unshift([k, ancla, o, sc.time.now]);
        return true;
      }
      if (o && o.espera && colaVoz.length < 3) {
        colaVoz.push([k, ancla, o, sc.time.now]);
        return true;
      }
      return false;
    }
    hablando = true;
    dicho[k] = true;
    ponBocadillo(line[0], line[1], ancla);
    if (line[0] === X.DRUIDA && O.druida && !menos) {
      // She points at what she speaks of, or cheers.
      O.druida.play(ancla ? 'd-senala' : 'd-anima');
    } else if (line[0] === X.EMBROLLO && O.embrollo) {
      animaEmbrollo('laugh');
    }
    var mine = turno;
    S.voz(X.clave(line[0], line[1]), line[1]).then(function() {
      if (mine !== turno) {
        // A line of a play that is over (the card came, or another play): its end is nobody's now. It must not
        // hide the bubble of the new play, nor go on with what came after it.
        return;
      }
      hablando = false;
      bocadillo.hidden = true;
      if (o && o.luego) {
        o.luego();
      }
      sigueVoz();
    });
    return true;
  };

  /**
   * The next line that was waiting, if it is still on time: one that has waited more than two and a half seconds
   * during the play is late for its moment and is not said (a warning dropped so will come the next time).
   */
  var sigueVoz = function() {
    var next = colaVoz.shift();
    while (next && fase === 'jugando' && sc.time.now - next[3] > 2500 && !(next[2] && next[2].fijo)) {
      if (next[2] && next[2].aviso) {
        delete mem.vistos[next[0]];
        guarda();
      }
      next = colaVoz.shift();
    }
    if (next) {
      decir(next[0], next[1], next[2]);
    }
  };

  /** A warning of the druid: once in the life of a player, and only then. */
  var aviso = function(k, ancla, fijo) {
    if (mem.vistos[k]) {
      return false;
    }
    mem.vistos[k] = 1;
    guarda();
    return decir(k, ancla, {espera: true, aviso: true, fijo: !!fijo});
  };

  /** A line of this play only (the scores, the Embrollo): once a play. */
  var unaVez = function(k, ancla, o) {
    if (dicho[k]) {
      return false;
    }
    dicho[k] = true;
    return decir(k, ancla, o);
  };

  /** A word or two of the druid, with no bubble, over her: at most one every ten seconds. */
  /**
   * @var {boolean} The creature cheers instead of the druid: in the first play of a node with `creaturecheers`, the
   *     reactions and the scores are its gesture and its sound. From the second play on, the druid's again.
   */
  var vitorea = false;
  /** The scores the creature cheers, and with which gesture. */
  var VITORES = {una: 'hop', dos: 'hop', ganasendero: 'celebrate'};
  var later2 = function(ms, fn) {
    var mine = turno;
    setTimeout(function() {
      if (mine === turno) {
        fn();
      }
    }, menos ? 0 : ms);
  };
  /** The creature cheers: its gesture, a little jump and its sound, no words. */
  var vitor = function(gesto) {
    ultimaReaccion = sc.time.now;
    animaCriatura(gesto === 'surprise' ? 'surprise' : gesto);
    if (!menos && O.criatura) {
      tw({targets: O.criatura, y: O.criatura.y - 26, duration: 160, yoyo: true, ease: 'Quad.easeOut'});
    }
    S.toca(gesto === 'surprise' ? 'sound.nope' : gesto === 'celebrate' ? 'sound.giggle' : 'sound.hop', {vol: 0.7});
  };
  var reaccion = function(buena) {
    if (vitorea) {
      if (sc.time.now - ultimaReaccion >= 6000) {
        vitor(buena ? 'hop' : 'surprise');
      }
      return;
    }
    var now = sc.time.now;
    if (now - ultimaReaccion < 10000 || hablando) {
      return;
    }
    var pool = buena ? [X.R.toma, X.R.esa, X.R.bienvisto, X.R.atiempo] : [X.R.uy, X.R.casi];
    var word = pool[Math.floor(Math.random() * pool.length)];
    if (word === ultimaPalabra) {
      word = pool[(pool.indexOf(word) + 1) % pool.length];
    }
    palabra(word);
  };
  var palabra = function(word) {
    if (vitorea) {
      vitor('hop');
      return;
    }
    ultimaReaccion = sc.time.now;
    ultimaPalabra = word;
    var z = sc.cameras.main.zoom;
    var t = sc.add.text(O.druida.x, O.druida.y - 170, word, {fontFamily: 'Lexend, system-ui, sans-serif', fontSize: Math.round(38 / z * 1.2) + 'px',
      fontStyle: 'bold', color: '#fff6c8', stroke: '#1d3b20', strokeThickness: Math.round(8 / z)}).setOrigin(0.5).setDepth(95);
    // Her word takes the turn to speak while it sounds: no line starts over it.
    hablando = true;
    var mine = turno;
    S.voz(X.clave(X.DRUIDA, word), word).then(function() {
      if (mine === turno) {
        hablando = false;
        sigueVoz();
      }
    });
    sc.tweens.add({targets: t, y: t.y - (menos ? 0 : 40), alpha: 0, delay: 900, duration: 500, onComplete: function() {
      t.destroy();
    }});
    if (!menos) {
      O.druida.play(/Uy|Casi/.test(word) ? 'd-susto' : 'd-anima');
    }
  };

  /**
   * The drawn hand. With one point it taps there, again and again (what the buttons and the sugar ask for); with two
   * it presses on the first and pulls down to the second (the yarn of a cloud). de and a give pixels of the scene.
   */
  /** The mark of the night on the jar (what the night will take, or what is left of it to pay), with its label beside it. */
  var ponLuna = function(c) {
    if (vista.luna === c) {
      return;
    }
    vista.luna = c;
    ui.tarro.luna(c);
    ui.rotuloLuna.style.top = ui.tarroEl.querySelector('.hh-luna').style.top;
  };
  /** A big word in the middle of the top for a moment: «¡Último día!». */
  var rotulo = function(texto) {
    var el = $('#rotulo');
    el.querySelector('span').textContent = texto;
    el.hidden = false;
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    sc.time.delayedCall(3200, function() {
      el.hidden = true;
    });
  };
  /** The price of the acorn goes up: the tag jumps, an arrow shows and the number climbs from the old one to the new. */
  var subePrecio = function(de, a) {
    var el = ui.b.bellota.el;
    var b = el.querySelector('.hh-precio b');
    el.classList.remove('jg-subiendo');
    void el.offsetWidth;
    el.classList.add('jg-subiendo');
    var n = {v: de};
    ui.sube = n;
    sc.tweens.add({targets: n, v: a, delay: 350, duration: menos ? 1 : 800, onComplete: function() {
      ui.sube = null;
      b.textContent = String(a);
    }});
    sc.time.delayedCall(3400, function() {
      el.classList.remove('jg-subiendo');
    });
    S.toca('sound.choose', {rate: 1.5, vol: 0.5});
  };

  var mano = function(de, a) {
    gesto = de ? {tipo: a ? 'tira' : 'toca', de: de, a: a, t0: performance.now(), vueltas: 0} : null;
    $('#mano').hidden = !de;
    $('#estela').hidden = true;
  };
  /** The hand passes over the sugar of several leaves in one stroke, with a trail: twice, and it goes. */
  var manoPasa = function(slots) {
    gesto = {tipo: 'pasa', slots: slots, t0: performance.now(), vueltas: 0, de: function() {
      var pts = [];
      slots.forEach(function(i) {
        if (sim.leaves[i] && sim.leaves[i].stored && L[i] && L[i].g) {
          pts.push(aEscena(L[i].g.x, L[i].g.y));
        }
      });
      return pts.length >= 2 ? pts : null;
    }};
    $('#mano').hidden = false;
  };
  var ease = function(u) {
    return u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
  };
  /** A point of a path of straight stretches, at a part u of its length. */
  var enCamino = function(pts, u) {
    var total = 0;
    var i;
    for (i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    var want = Math.max(0, Math.min(1, u)) * total;
    for (i = 1; i < pts.length; i++) {
      var d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      if (want <= d || i === pts.length - 1) {
        var k = d ? Math.min(1, want / d) : 0;
        return {x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k};
      }
      want -= d;
    }
    return pts[0];
  };
  /** The hand, each frame: where it is, how much it presses, its ring and its trail. */
  var pintaMano = function(ahora) {
    if (!gesto) {
      return;
    }
    var el = $('#mano');
    var a = gesto.de();
    if (!a) {
      mano(null);
      return;
    }
    var x, y, u;
    var aprieta = 0;
    var onda = -1;
    var estela = $('#estela');
    if (gesto.tipo === 'toca') {
      // Up, down on the point, a ring that opens from it, and up again.
      u = menos ? 0.5 : ((ahora - gesto.t0) % 1300) / 1300;
      aprieta = u < 0.3 ? 0 : u < 0.42 ? (u - 0.3) / 0.12 : u < 0.58 ? 1 : u < 0.72 ? 1 - (u - 0.58) / 0.14 : 0;
      x = a.x;
      y = a.y - 30 * (1 - aprieta);
      onda = menos ? 0.6 : u >= 0.42 && u < 0.9 ? (u - 0.42) / 0.48 : -1;
    } else if (gesto.tipo === 'tira') {
      var b = gesto.a() || a;
      u = menos ? 0.8 : ((ahora - gesto.t0) % 1900) / 1900;
      aprieta = u < 0.1 ? 0 : u < 0.2 ? (u - 0.1) / 0.1 : u < 0.74 ? 1 : u < 0.84 ? 1 - (u - 0.74) / 0.1 : 0;
      var k = ease(Math.max(0, Math.min(1, (u - 0.22) / 0.48)));
      x = a.x + (b.x - a.x) * k;
      y = a.y + (b.y - a.y) * k;
    } else {
      // Pressed all the way over the sugar of each leaf, and a trail behind.
      var T = 2300;
      var t = ahora - gesto.t0;
      var vuelta = Math.floor(t / T);
      if (vuelta >= 2) {
        mem.vistos.pasada = 1;
        guarda();
        mano(null);
        return;
      }
      u = menos ? 0.5 : (t % T) / T;
      aprieta = u < 0.08 ? 0 : u < 0.16 ? (u - 0.08) / 0.08 : u < 0.8 ? 1 : u < 0.9 ? 1 - (u - 0.8) / 0.1 : 0;
      var por = function(v) {
        return enCamino(a, ease(Math.max(0, Math.min(1, (v - 0.16) / 0.6))));
      };
      var q = por(u);
      x = q.x;
      y = q.y - 30 * (1 - aprieta);
      estela.hidden = menos || u < 0.18 || u > 0.92;
      if (!estela.hidden) {
        var dots = estela.children;
        var fade = u > 0.78 ? Math.max(0, 1 - (u - 0.78) / 0.14) : 1;
        for (var d = 0; d < dots.length; d++) {
          var v = Math.min(u, 0.76) - (d + 1) * 0.022;
          var w = por(v);
          dots[d].style.transform = 'translate(' + w.x.toFixed(1) + 'px,' + w.y.toFixed(1) + 'px) scale(' + (1 - d * 0.07).toFixed(2) + ')';
          dots[d].style.opacity = v < 0.16 ? 0 : (fade * (1 - d / (dots.length + 1))).toFixed(2);
        }
      }
    }
    el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    el.style.setProperty('--s', (1 - 0.14 * aprieta).toFixed(3));
    el.style.setProperty('--o', onda < 0 ? 0 : (1 - onda).toFixed(2));
    el.style.setProperty('--r', onda < 0 ? 0.3 : (0.35 + onda * 0.9).toFixed(2));
    el.style.setProperty('--dy', (a.y === undefined ? 0 : a.y - y).toFixed(1) + 'px');
  };
  /**
   * After the first touches, once in a life: the hand shows that the sugar of several leaves is picked in one stroke.
   * It waits for three leaves with sugar (two from the third day on) and for a quiet moment.
   */
  var leccionPasada = function() {
    if (mem.vistos.pasada || gesto || hablando || colaVoz.length || bot || G.night(sim) || (mem.toques || 0) < 3 || mem.ajustes.sinprisa) {
      return;
    }
    var con = [];
    for (var i = 0; i < 9; i++) {
      if (sim.leaves[i] && sim.leaves[i].stored && L[i] && L[i].g) {
        con.push(i);
      }
    }
    if (con.length < (sim.day >= 3 ? 2 : 3)) {
      return;
    }
    con.sort(function(p, q) {
      return L[p].g.x - L[q].g.x;
    });
    manoPasa(con.slice(0, 3));
  };

  // ---------------------------------------------------------------------------------------------- the scene

  var preload = function() {
    A.cargar(this, piezas, hojasDe);
  };

  /** The moon and the stars: of the page of the night when the atlases are there, so they come and go with it. */
  var ponNoche = function() {
    if (!O.estrellas && sc.textures.exists('fx.estrellas')) {
      O.estrellas = pieza(720, 140, 'fx.estrellas', 0).setDepth(2).setAlpha(O.noche.alpha);
      O.estrellas.setScale(E('fx.estrellas') * 2, E('fx.estrellas') * 1.4);
    }
    if (!O.luna && sc.textures.exists('thing.luna')) {
      O.luna = pieza(0, 0, 'thing.luna').setDepth(3).setAlpha(O.noche.alpha);
    }
    O.gesto('spr.figure.embrollo.teje.d', 'e-teje', -1);
    O.gesto('spr.creature.2.fur.sleep.d', 'k-sleep', -1);
  };
  /**
   * The page of the night goes (with the atlases): first what was drawn with it and the two gestures made of its
   * frames, then its keys and the page. The sheets loose by night stay, as before.
   */
  var sueltaNoche = function() {
    if (!A.ATLAS || !A.hayGrupo('noche')) {
      return;
    }
    var suyas = {};
    A.paginas('noche').forEach(function(p) {
      p.claves.forEach(function(k) {
        suyas[k] = 1;
      });
    });
    if (suyas[O.embrollo.texture.key]) {
      O.embrollo.stop();
      O.embrollo.setTexture(EMBQ, 0);
      reposoEmbrollo();
    }
    if (suyas[O.criatura.texture.key]) {
      O.criatura.stop();
      O.criatura.setTexture('spr.creature.2.fur.idle.d', 0).setOrigin(0.5, 0.906);
      if (!menos) {
        O.criatura.play('k-idle');
      }
    }
    ['e-teje', 'k-sleep'].forEach(function(name) {
      if (sc.anims.exists(name)) {
        sc.anims.remove(name);
      }
    });
    ['estrellas', 'luna'].forEach(function(k) {
      if (O[k]) {
        O[k].destroy();
        O[k] = null;
      }
    });
    A.sueltaGrupo(sc, 'noche');
  };
  /** The key of the Embrollo at rest: the first frame of his scheming, or of his old sheet where that one is missing. */
  var EMBQ = 'spr.figure.embrollo.idle.d';

  var create = function() {
    sc = this;
    A.montar(this);
    provisional = A.pintar(this, ['scene.arroyo.dia', 'scene.arroyo.noche', 'scene.arroyo.tarde', 'scene.arroyo.otono', 'scene.arroyo.suelo', 'thing.agua.suelo',
      'fx.agua.borde', 'being.roble.1', 'being.roble.2', 'being.roble.3', 'being.roble.4', 'being.roble.5', 'being.roble.5.rama.2', 'being.roble.5.rama.3',
      'being.roble.raiz.1', 'being.roble.raiz.6', 'being.roble.raiz.fina.1', 'being.roble.raiz.fina.6', 'fx.raiz.punta', 'fx.raiz.punta.fina', 'thing.estaca',
      'spr.hoja.roble.viva', 'spr.hoja.roble.brota', 'spr.hoja.roble.sombra', 'spr.hoja.roble.sed', 'spr.hoja.roble.mordida', 'spr.hoja.roble.noche',
      'spr.hoja.roble.otono', 'spr.hoja.roble.cae', 'fx.hoja.hilos', 'fx.hoja.hilos.salta', 'spr.azucar', 'fx.azucar.pop', 'fx.chispa.ambar', 'fx.sol.motas',
      'fx.agua.cuenta', 'fx.agua.sorbo', 'fx.aire.soplo', 'fx.hoja.motas', 'spr.nube.lana', 'spr.nube.lana.hilo', 'spr.nube.nubarron', 'spr.nube.nubarron.hilo',
      'fx.nube.sombra', 'spr.oruga.d', 'spr.oruga.i', 'fx.oruga.seda', 'spr.herrerillo', 'thing.sol', 'thing.luna', 'fx.estrellas', 'spr.bellota.rama',
      'spr.bellota.cae', 'fx.bellota.anillo']);
    var add = this.add;
    O.dia = pieza(0, 0, 'scene.arroyo.dia').setOrigin(0).setDepth(0);
    O.noche = pieza(0, 0, 'scene.arroyo.noche').setOrigin(0).setDepth(1).setAlpha(0);
    O.estrellas = null;
    O.luna = null;
    O.sol = pieza(0, 0, 'thing.sol', 0).setDepth(3);
    O.tarde = pieza(0, 0, 'scene.arroyo.tarde').setOrigin(0).setDepth(4).setAlpha(0);
    O.otono = pieza(0, 0, 'scene.arroyo.otono').setOrigin(0).setDepth(5).setAlpha(0);
    O.suelo = pieza(0, 560, 'scene.arroyo.suelo').setOrigin(0).setDepth(30);
    O.agua = pieza(0, A.SUELO.agua[2], 'thing.agua.suelo').setOrigin(0).setDepth(31);
    O.borde = pieza(720, A.SUELO.agua[2], 'fx.agua.borde', 0).setDepth(31.5);
    O.raiz = pieza(A.PIE.x, A.PIE.y, 'being.roble.raiz.fina.1').setOrigin(0.5, 0).setDepth(32);
    O.lombriz = add.image(432, 606, 'being.lombriz').setDepth(33).setScale(0.18);
    // The tip of the root: a blue light while it is in the water, a crossed drop while it is not.
    O.puntaAgua = add.image(A.PIE.x, A.PIE.y, 'fx.suave').setDepth(31.8).setTint(0x4fb8ff).setScale(0.6).setAlpha(0);
    O.puntaAzul = add.image(A.PIE.x, A.PIE.y, 'fx.suave').setDepth(33.2).setTint(0x9fe0ff).setScale(0.22).setAlpha(0);
    O.puntaSeca = add.image(A.PIE.x, A.PIE.y, 'fx.gota.no').setDepth(34.5).setScale(0.6).setAlpha(0);
    O.druida = add.sprite(330, 568, 'spr.figure.druida.senala.d', 0).setOrigin(0.375, 0.9583).setDepth(20).setScale(0.63);
    EMBQ = sc.textures.exists('spr.figure.embrollo.trama.d') ? 'spr.figure.embrollo.trama.d' : 'spr.figure.embrollo.idle.d';
    O.embrollo = add.sprite(EMB.x, EMB.y, EMBQ, 0).setOrigin(0.543, 0.9375).setFlipX(true).setDepth(21);
    O.ojos = add.image(EMB.x - 24, EMB.y - 48, 'fx.ojos').setDepth(86).setAlpha(0);
    O.arbol = add.image(A.PIE.x, A.PIE.y, 'being.roble.1').setDepth(40);
    // The stake, driven in with its notch at the level of the ground.
    O.estaca = pieza(A.PIE.x - 70, 560, 'thing.estaca').setOrigin(0.45, 0.45).setDepth(41);
    O.rama = add.image(0, 0, 'being.roble.5.rama.2').setOrigin(0).setDepth(41).setVisible(false);
    O.ramaHojas = [];
    O.escalones = null;
    O.charco = null;
    O.criatura = add.sprite(A.PIE.x - 108, 566, 'spr.creature.2.fur.idle.d', 0).setOrigin(0.5, 0.906).setDepth(45).setScale(0.6);
    pintaCriatura(O.criatura, (GO.pet || {}).filter);
    O.velo = add.image(0, 0, 'fx.velo').setOrigin(0).setDepth(80).setScale(90, 35).setAlpha(0);
    O.veloSuelo = add.image(0, 560, 'fx.velo').setOrigin(0).setDepth(80).setScale(90, 15.7).setAlpha(0);
    O.luci = add.image(0, 0, 'fx.luciernaga').setDepth(96).setVisible(false);
    // The gestures of the three characters, each at the pace its sheet says.
    var gesto = function(key, name, repeat, frames) {
      if (sc.textures.exists(key) && !sc.anims.exists(name)) {
        var m = A.META[key] || {};
        sc.anims.create({key: name, frames: sc.anims.generateFrameNumbers(key, frames ? {frames: frames} : {start: 0, end: (m.frames || hojasDe[key] || 1) - 1}),
          frameRate: m.fps || 14, repeat: repeat});
      }
    };
    O.gesto = gesto;
    gesto('spr.creature.2.fur.idle.d', 'k-idle', -1);
    gesto('spr.creature.2.fur.hop.d', 'k-hop', 0);
    gesto('spr.creature.2.fur.celebrate.d', 'k-celebrate', 0);
    gesto('spr.creature.2.fur.surprise.d', 'k-surprise', 0);
    // The Embrollo at rest schemes (trama); he blows the clouds, throws the caterpillars, spins the lasso and stamps.
    gesto('spr.figure.embrollo.trama.d', 'e-idle', -1);
    gesto('spr.figure.embrollo.idle.d', 'e-idle', -1);
    gesto('spr.figure.embrollo.sopla.d', 'e-sopla', 0);
    gesto('spr.figure.embrollo.lanza.d', 'e-lanza', 0);
    // The lasso of Cumbre: the frames of the spin (2 to 4), again and again for its two seconds, and then he lets go (5).
    gesto('spr.figure.embrollo.lanza.d', 'e-lazo', 0, [0, 1, 2, 3, 4, 2, 3, 4, 2, 3, 4, 2, 3, 4, 2, 3, 4, 2, 3, 4, 5, 6, 7]);
    gesto('spr.figure.embrollo.rabia.d', 'e-rabia', 0);
    gesto('spr.figure.embrollo.laugh.d', 'e-laugh', 0);
    // He runs away rolling: the sheet of the atlases, or the old one where they are not.
    gesto('spr.figure.embrollo.huye.d', 'e-roll', -1);
    gesto('spr.figure.embrollo.roll.d', 'e-roll', -1);
    gesto('spr.figure.druida.anima.d', 'd-anima', 0);
    gesto('spr.figure.druida.senala.d', 'd-senala', 0);
    gesto('spr.figure.druida.susto.d', 'd-susto', 0);
    O.criatura.on('animationcomplete', function() {
      if (fase === 'jugando' && !G.night(sim)) {
        O.criatura.play('k-idle');
      }
    });
    O.embrollo.on('animationcomplete', function() {
      reposoEmbrollo();
    });
    O.druida.on('animationcomplete', function() {
      O.druida.setTexture('spr.figure.druida.senala.d', 0);
    });
    if (!menos) {
      O.criatura.play('k-idle');
      O.embrollo.play('e-idle');
    }
    sc.cameras.main.setBounds(0, 0, W, H);
    sc.input.addPointer(2);
    sc.input.on('pointerdown', function(p) {
      puntero(p, true);
    });
    sc.input.on('pointermove', function(p) {
      if (p.isDown) {
        puntero(p, false);
        if (fase === 'jugando' && !pausado && Math.random() < 0.5) {
          motas('fx.chispa.ambar', p.worldX, p.worldY, 1, {lejos: 6, dura: 320, escala: 0.7});
        }
      }
    });
    // Without the atlases the moon and the stars are loose pieces, there from the start.
    ponNoche();
    preparaTarjeta();
    ponLugar(LUGAR[nivel], function() {
      window.HOJA.listo = true;
    });
  };

  var CAM = {1: [600, 505, 1.87], 2: [800, 468, 1.4], 3: [720, 405, 1], 4: [720, 405, 1], 5: [720, 405, 1]};
  var camara = function(stage, ms) {
    var c = CAM[stage];
    var cam = sc.cameras.main;
    if (menos || !ms) {
      cam.setZoom(c[2]);
      cam.centerOn(c[0], c[1]);
    } else {
      cam.pan(c[0], c[1], ms, 'Sine.easeInOut', true);
      cam.zoomTo(c[2], ms, 'Sine.easeInOut', true);
    }
  };

  var ponArbol = function(stage, anima) {
    var box = A.CAJA[stage];
    var key = A.DIBUJO[stage];
    // The tree measures its own drawing (its frame: with the atlases its texture is the whole page).
    var e = box[0] / sc.textures.get(key).get().realWidth;
    O.arbol.setTexture(key, F(key, 0)).setOrigin(box[2], box[3]).setScale(e);
    O.arbol.baseX = O.arbol.baseY = e;
    vstage = stage;
    // The fine root while it is a sprout or a seedling; the thick one from the sapling on.
    O.raiz.setTexture(raizKey(sim.root), F(raizKey(sim.root), 0)).setScale(E(raizKey(sim.root))).setCrop();
    if (anima && !menos) {
      O.arbol.setScale(0.8 * e, 0.7 * e);
      sc.tweens.add({targets: O.arbol, scaleX: e, scaleY: e, duration: 420, ease: 'Back.easeOut'});
      var f = sc.add.image(A.PIE.x, A.PIE.y - A.ALTO[stage] * 0.6, 'fx.suave').setDepth(58).setScale(stage * 1.3).setAlpha(0.8);
      sc.tweens.add({targets: f, alpha: 0, scale: stage * 2.4, duration: 500, onComplete: function() {
        f.destroy();
      }});
    }
    for (var i = 0; i < 9; i++) {
      if (L[i]) {
        var p = yema(i);
        if (anima && !menos) {
          sc.tweens.add({targets: L[i].img, x: p.x, y: p.y, duration: 420, ease: 'Back.easeOut'});
        } else {
          L[i].img.setPosition(p.x, p.y);
        }
      }
    }
    frutos.forEach(function(fr, i) {
      var q = (A.BELLOTAS[stage] || [])[i];
      if (q && fr.img.scene && fr.anillo.scene) {
        fr.img.setPosition(A.PIE.x + q[0], A.PIE.y + q[1]);
        fr.anillo.setPosition(fr.img.x, fr.img.y + 24);
      }
    });
  };

  var creaHoja = function(slot, brota) {
    var p = yema(slot);
    var az = 'spr.azucar';
    var ang = A.angulo(HOJA + 'viva', p.a);
    var img = sc.add.image(p.x, p.y, HOJA + 'viva', ang.cuadros[0]).setOrigin(ang.anchor[0], ang.anchor[1]).setDepth(50).setScale(0.5 * A.TALLA[vstage]);
    var leaf = {img: img, hilos: sc.add.image(p.x, p.y, 'fx.hoja.hilos', 0).setDepth(51).setVisible(false), hex: [], key: '', estado: '', desde: 0, brota: 0,
      soplo: sc.time.now + 800 + Math.random() * 2500, t0: Math.random() * 6, crece: sc.add.image(0, 0, az, F(az, 0)).setDepth(60).setVisible(false)};
    for (var i = 0; i < G.KEEP; i++) {
      // Over the veil of the night: what was kept still shines, and can be picked.
      leaf.hex.push(sc.add.image(0, 0, az, F(az, 4)).setDepth(82).setVisible(false));
    }
    L[slot] = leaf;
    if (brota && !menos) {
      // From bud to whole leaf, as it is painted.
      leaf.brota = sc.time.now;
      var m = medio(slot);
      efecto('fx.hoja.motas', m.x, m.y, A.TALLA[vstage]);
    }
    return leaf;
  };

  var quitaHoja = function(slot) {
    var leaf = L[slot];
    if (!leaf) {
      return null;
    }
    L[slot] = null;
    leaf.hilos.destroy();
    leaf.crece.destroy();
    leaf.hex.forEach(function(h) {
      h.destroy();
    });
    return leaf.img;
  };

  /** Each leaf as the world says: the painting of its state, in its angle, and its sugar on it. */
  var pintaHojas = function(now) {
    var oscuro = G.night(sim);
    var every = sim.stage <= 2 ? cfg.fast : cfg.make;
    var grupos = [];
    var i, s, leaf;
    for (i = 0; i < 9; i++) {
      s = sim.leaves[i];
      leaf = L[i];
      if (!s || !leaf) {
        continue;
      }
      var p = yema(i);
      var k = A.TALLA[vstage];
      var works = s.lit && s.wet && !s.wrap;
      var state = oscuro ? 'noche' : !s.wet ? 'sed' : s.bites ? 'mordida' : !s.lit ? 'sombra' : 'viva';
      var key = HOJA + state;
      var ang;
      var frame;
      if (leaf.brota && now - leaf.brota < 300) {
        key = HOJA + 'brota';
        ang = A.angulo(key, p.a);
        frame = ang.cuadros[Math.min(ang.cuadros.length - 1, Math.floor((now - leaf.brota) / 50))];
      } else {
        if (state !== leaf.estado) {
          if (state === 'viva' && leaf.estado) {
            bote(leaf.img, 1.2, 110);
          }
          // A leaf that drinks again gets up: the frames of the thirsty one, backwards.
          leaf.sube = leaf.estado === 'sed' && state !== 'noche' && !menos ? now : 0;
          leaf.estado = state;
          leaf.desde = now;
        }
        var alza = leaf.sube ? Math.floor((now - leaf.sube) / 110) : 99;
        if (alza < A.angulo(HOJA + 'sed', p.a).cuadros.length) {
          key = HOJA + 'sed';
        }
        ang = A.angulo(key, p.a);
        var c = ang.cuadros;
        // The living one sways (two painted frames, never two leaves at once); the thirsty one comes down and stays down.
        frame = key === HOJA + 'sed' && state !== 'sed' ? c[c.length - 1 - alza] :
          state === 'viva' ? c[works && !menos ? Math.floor(now / 520 + leaf.t0) % c.length : 0] :
          state === 'sed' ? c[menos ? c.length - 1 : Math.min(c.length - 1, Math.floor((now - leaf.desde) / 110))] :
            state === 'mordida' ? c[Math.min(c.length - 1, s.bites - 1)] : c[0];
      }
      if (leaf.key !== key) {
        leaf.key = key;
        leaf.img.setTexture(key, frame);
      } else if (leaf.img.frame.name !== frame) {
        leaf.img.setFrame(frame, true, false);
      }
      leaf.img.setOrigin(ang.anchor[0], ang.anchor[1]);
      var talla = 0.5 * k;
      leaf.img.baseX = leaf.img.baseY = talla;
      if (!sc.tweens.isTweening(leaf.img)) {
        leaf.img.setScale(talla);
      }
      var m = medio(i);
      var hi = A.angulo('fx.hoja.hilos', p.a);
      leaf.hilos.setVisible(s.wrap > 0);
      if (s.wrap > 0) {
        leaf.hilos.setPosition(leaf.img.x, leaf.img.y).setFrame(hi.cuadros[menos ? 0 : Math.floor(now / 250) % hi.cuadros.length], true, false)
          .setOrigin(hi.anchor[0], hi.anchor[1]).setScale(talla).setAlpha(s.wrap === 1 ? 0.6 : 1);
      }
      // What a working leaf takes and gives: motes of sun on it, and clear little puffs under it.
      if (works && now > leaf.soplo) {
        leaf.soplo = now + 2600 + Math.random() * 2200;
        efecto('fx.sol.motas', m.x, m.y - 14 * k, k, null, 52);
        efecto('fx.aire.soplo', m.x, p.y + 2, k, null, 49);
      }
      // The hexagon that grows is the bar of progress (frames 0 to 4); it stops, grey (9 to 13), when the leaf lacks one of the three.
      var growing = s.stored < G.KEEP && s.prog > 0;
      leaf.trabaja = works;
      leaf.creciendo = growing;
      if (growing) {
        leaf.crece.setFrame((works ? 0 : 9) + Math.min(4, Math.floor(Math.min(1, s.prog / every) * 5)));
        // Grey by day under a cloud: the first time it is seen (and not while the first cloud is being told), a word on it.
        if (!works && !oscuro && s.wet && !s.wrap && !s.lit) {
          leaf.gris = leaf.gris || now;
          if (now - leaf.gris > 700 && fase === 'jugando' && !mem.vistos.gris && !hablando && !nubes[nubeAviso]) {
            aviso('gris', {x: leaf.crece.x, y: leaf.crece.y + 20});
            bote(leaf.crece, 1.25, 160);
          }
        } else {
          leaf.gris = 0;
        }
      }
      var cells = s.stored + (growing ? 1 : 0);
      if (cells) {
        // Sugar that can be picked goes over its leaf; the one that is still growing, alone, on the leaf itself.
        grupos.push({leaf: leaf, slot: i, n: cells, solo: !s.stored, px: m.x, py: s.stored ? m.y - 2 * k : m.y + 14 * k});
      } else {
        leaf.g = null;
      }
    }
    grupos.sort(function(a, b) {
      return (a.solo ? 1 : 0) - (b.solo ? 1 : 0) || a.slot - b.slot;
    });
    colocaAzucar(grupos, now);
    // Each hexagon goes to its cell, sliding; a new one is born in it.
    var zc = fase === 'jugando' ? CAM[vstage][2] : sc.cameras.main.zoom;
    var esc = AZ / zc / 128;
    var lerp = menos ? 1 : 0.24;
    for (i = 0; i < 9; i++) {
      s = sim.leaves[i];
      leaf = L[i];
      if (!s || !leaf) {
        continue;
      }
      var gr = leaf.g;
      var list = leaf.hex.concat([leaf.crece]);
      for (var n = 0; n < list.length; n++) {
        var h = list[n];
        var es = n < G.KEEP;
        var on = !!gr && (es ? n < s.stored : leaf.creciendo);
        if (on) {
          var cell = gr.c[es ? n : s.stored] || gr.c[gr.c.length - 1];
          var tx = gr.x + cell[0];
          var ty = gr.y + cell[1] + (es && s.stored >= G.KEEP && !menos ? Math.sin(now / 160 + n) * 3 / zc : 0);
          if (h.visible) {
            h.setPosition(h.x + (tx - h.x) * lerp, h.y + (ty - h.y) * lerp);
          } else {
            h.setPosition(tx, ty);
          }
          var e1 = esc * (!es && gr.solo ? 0.62 : 1);
          h.baseX = h.baseY = e1;
          if (!sc.tweens.isTweening(h)) {
            h.setScale(e1);
          }
        }
        h.setVisible(on && !sinAzucar);
      }
    }
  };

  /** The side of a frame of sugar on the screen, in pixels of the scene (the hexagon is 70 % of it wide; it was 64). */
  var AZ = 92;
  /** The cells of the sugar of a leaf: one, two side by side or three as a honeycomb. Never one over another. */
  var celdas = function(n, f) {
    var w = 0.7 * f;
    var h = 0.78 * f;
    var sx = w + f * 0.07;
    var sy = 0.75 * h + f * 0.07;
    return n <= 1 ? {c: [[0, 0]], hw: w / 2, hh: h / 2} : n === 2 ? {c: [[-sx / 2, 0], [sx / 2, 0]], hw: (sx + w) / 2, hh: h / 2} :
      {c: [[-sx / 2, sy / 2], [sx / 2, sy / 2], [0, -sy / 2]], hw: (sx + w) / 2, hh: (sy + h) / 2};
  };
  var cajasUi = [];
  var cajasUiDe = -1e9;
  /**
   * What the sugar keeps clear of, as boxes of the world [x0, y0, x1, y1]: the sun or the moon, each cloud where it
   * is going with its yarn, and what the interface has up there (the hollows, the days and the two corner buttons).
   */
  var estorbos = function(now, v, z) {
    var r = 66 / z;
    // The sun, with the stretch of sky it will cross in the next two seconds and a half. A group that has to find a
    // new place also keeps clear of where the sun will be in eight (out.lejos), so it gets out of its way once and
    // not a step ahead of it again and again. The moon is not in the way: it is pale, it crosses in ten seconds and
    // the sugar that is kept shines over it.
    var ahead = (v.right - v.x) * 0.72 * 25 / cfg.day;
    var out = [G.night(sim) ? [-9, -9, -9, -9] : [O.sol.x - r, O.sol.y - r - 8 / z, O.sol.x + r + ahead, O.sol.y + r + 8 / z]];
    out.lejos = G.night(sim) ? null : [O.sol.x - r, O.sol.y - r - 24 / z, O.sol.x + r + ahead * 3.2, O.sol.y + r + 30 / z];
    sim.clouds.forEach(function(c) {
      var n = nubes[c.id];
      if (!n || !n.caja) {
        return;
      }
      var d = destinoNube(c);
      // The wool as it is painted at this size (the cut of its frame), with a margin, and the yarn that hangs from it.
      out.push([d.x + n.caja[0] - 10 / z, d.y + n.caja[1] - 10 / z, d.x + n.caja[2] + 10 / z, d.y + n.caja[3] + 4 / z]);
      out.push([d.x + n.hx - 20, d.y, d.x + n.hx + 20, d.y + n.hy + n.largo]);
    });
    if (now - cajasUiDe > 700 || now < cajasUiDe) {
      cajasUiDe = now;
      var m = marco.getBoundingClientRect();
      var k = m.width / W;
      cajasUi = ['.hh-huecos', '#dias', '#volver', '#ajustes'].map(function(sel) {
        var b = $(sel).getBoundingClientRect();
        return [(b.left - m.left) / k, (b.top - m.top) / k, (b.right - m.left) / k, (b.bottom - m.top) / k];
      });
    }
    cajasUi.forEach(function(b) {
      out.push([v.x + b[0] / z, v.y + b[1] / z, v.x + b[2] / z, v.y + b[3] / z]);
    });
    return out;
  };
  /**
   * Where a group of sugar may go from its place over its leaf: a grid of half steps of its own size, the nearest
   * first and, at the same distance, up before down.
   */
  var CAND = (function() {
    var out = [];
    for (var i = -8; i <= 8; i++) {
      for (var j = -7; j <= 7; j++) {
        out.push([i / 2, j / 2, i * i + j * j * 1.3 + (j > 0 ? 0.6 : 0) + (i > 0 ? 0.01 : 0)]);
      }
    }
    out.sort(function(a, b) {
      return a[2] - b[2];
    });
    return out;
  })();
  /** The part of the world the camera of a stage shows (where it is going, not where its travel has it now). */
  var vistaDe = function(stage) {
    var c = CAM[stage];
    var w = W / c[2];
    var h = H / c[2];
    var x = Math.max(0, Math.min(W - w, c[0] - w / 2));
    var y = Math.max(0, Math.min(H - h, c[1] - h / 2));
    return {x: x, y: y, right: x + w, bottom: y + h, zoom: c[2]};
  };
  /**
   * Puts the sugar of every leaf: over its leaf if that place is free, or in the nearest one that is. A group never
   * lies on another, nor against the sun, a cloud or the top of the interface. One that has a place keeps it while it
   * is free, so the sugar does not hop about; it goes back over its leaf when that is clear again.
   *
   * @param {Array} grupos [{leaf, n, px, py}, …]: how many cells and the place it would like
   * @param {number} now
   */
  var colocaAzucar = function(grupos, now) {
    var v = fase === 'jugando' ? vistaDe(vstage) : sc.cameras.main.worldView;
    var z = fase === 'jugando' ? v.zoom : sc.cameras.main.zoom;
    var f = AZ / z;
    var gap = 9 / z;
    var obst = estorbos(now, v, z);
    var puestos = [];
    var hueco = gap;
    var toca = function(list, x0, y0, x1, y1) {
      for (var n = 0; n < list.length; n++) {
        var b = list[n];
        if (x0 < b[2] + hueco && x1 > b[0] - hueco && y0 < b[3] + hueco && y1 > b[1] - hueco) {
          return true;
        }
      }
      return false;
    };
    var libre = function(x, y, g, mas, nuevo) {
      var x0 = x - g.hw - mas;
      var x1 = x + g.hw + mas;
      var y0 = y - g.hh - mas;
      var y1 = y + g.hh + mas;
      return x0 >= v.x + 4 / z && x1 <= v.right - 4 / z && y0 >= v.y + 4 / z && y1 <= A.PIE.y - 4 && !toca(obst, x0, y0, x1, y1) && !toca(puestos, x0, y0, x1, y1) &&
        !(nuevo && obst.lejos && toca([obst.lejos], x0, y0, x1, y1));
    };
    var en = function(g, k) {
      return {x: g.px + CAND[k][0] * (g.hw * 2 + gap), y: g.py + CAND[k][1] * (g.hh * 2 + gap)};
    };
    var pon = function(g, k, p, lleno) {
      g.ok = true;
      puestos.push([p.x - g.hw, p.y - g.hh, p.x + g.hw, p.y + g.hh]);
      g.leaf.g = {x: p.x, y: p.y, hw: g.hw, hh: g.hh, n: g.n, k: k, c: g.c, lleno: !!lleno, solo: g.solo};
    };
    grupos.forEach(function(g) {
      var shape = celdas(g.n, f);
      g.c = shape.c;
      // The one that only grows is drawn small: it takes less room.
      g.hw = shape.hw * (g.solo ? 0.62 : 1);
      g.hh = shape.hh * (g.solo ? 0.62 : 1);
      g.py -= g.hh;
      g.k = g.leaf.g && !g.leaf.g.lleno && g.leaf.g.solo === g.solo ? g.leaf.g.k : -1;
    });
    var i, k, p, g;
    // First the ones that can stay where they were; then the rest look for a place, the nearest first.
    for (i = 0; i < grupos.length; i++) {
      g = grupos[i];
      if (g.k >= 0) {
        p = en(g, g.k);
        if (libre(p.x, p.y, g, 0) && !(g.k > 0 && libre(g.px, g.py, g, gap, true))) {
          pon(g, g.k, p);
        }
      }
    }
    for (i = 0; i < grupos.length; i++) {
      g = grupos[i];
      if (g.ok) {
        continue;
      }
      for (k = 0; k < CAND.length; k++) {
        p = en(g, k);
        if (libre(p.x, p.y, g, 0, true)) {
          break;
        }
      }
      if (k >= CAND.length) {
        // No place clear of the sun's way for long: one that is clear of it now.
        for (k = 0; k < CAND.length; k++) {
          p = en(g, k);
          if (libre(p.x, p.y, g, 0)) {
            break;
          }
        }
      }
      var justo = false;
      if (k >= CAND.length) {
        // A crown full of sugar under clouds: side by side with what is there, without the gap, but never on it.
        // It looks again for a roomier place in the next frame.
        justo = true;
        hueco = 0;
        for (k = 0; k < CAND.length; k++) {
          p = en(g, k);
          if (libre(p.x, p.y, g, 0)) {
            break;
          }
        }
        hueco = gap;
      }
      if (k >= CAND.length) {
        // Nowhere at all (seen for an instant with nine leaves full, three clouds and nobody picking): over its leaf.
        pon(g, 0, {x: Math.max(v.x + g.hw + 4, Math.min(v.right - g.hw - 4, g.px)), y: Math.max(v.y + g.hh + 4, g.py)}, true);
      } else {
        pon(g, k, p, justo);
      }
    }
  };
  /** Where the sugar of a leaf is (the middle of its group), or where it would be. */
  var grupo = function(slot) {
    var leaf = L[slot];
    if (leaf && leaf.g) {
      return {x: leaf.g.x, y: leaf.g.y};
    }
    var m = medio(slot);
    return {x: m.x, y: m.y - 34 * A.TALLA[vstage]};
  };

  /** A sugar flies from a leaf to the jar; the jar counts it when it lands. */
  var vuela = function(x, y, n, delay) {
    var to = puntoTarro();
    for (var i = 0; i < n; i++) {
      enVuelo++;
      if (menos) {
        aterriza(null);
        continue;
      }
      var e0 = AZ / sc.cameras.main.zoom / 128;
      var h = sc.add.image(x + (i - (n - 1) / 2) * 30, y, 'spr.azucar', F('spr.azucar', 4)).setDepth(90).setScale(1.1 * e0);
      var path = {t: 0, x0: h.x, y0: h.y, cx: (h.x + to.x) / 2 + (i - 1) * 40, cy: Math.min(h.y, to.y) - 90, h: h, e: e0};
      h.tmp = true;
      sc.tweens.add({targets: path, t: 1, duration: 350, delay: 80 + i * 50 + (delay || 0), ease: 'Quad.easeIn', onUpdate: function(tween, target) {
        var u = target.t;
        target.h.setPosition((1 - u) * (1 - u) * target.x0 + 2 * (1 - u) * u * target.cx + u * u * to.x,
          (1 - u) * (1 - u) * target.y0 + 2 * (1 - u) * u * target.cy + u * u * to.y);
        target.h.setScale((1.1 - 0.55 * u) * target.e);
        if (!ligero && Math.random() < 0.3) {
          motas('fx.chispa.ambar', target.h.x, target.h.y, 1, {lejos: 8, dura: 260, escala: 0.8});
        }
      }, onComplete: function(tween, targets) {
        aterriza(targets[0].h);
      }});
    }
  };
  var aterriza = function(h) {
    if (h) {
      h.destroy();
    }
    enVuelo = Math.max(0, enVuelo - 1);
    if (ui.tarroEl.hidden) {
      ui.tarroEl.hidden = false;
    }
  };

  // ---------------------------------------------------------------------------------------------- clouds and caterpillars

  var destinoNube = function(c) {
    var w = A.ANCHO[vstage];
    var x = A.PIE.x + (c.a + (c.z - 1) / 2 - 4) * w;
    // Over the crown, in view; on the left it stays under the three hollows of the acorns.
    return {x: x, y: Math.max(x < 640 ? 186 : 100, A.PIE.y - A.ALTO[vstage] - 100 * A.TALLA[vstage] - 50), w: Math.max(170, c.z * w + 60)};
  };

  var creaNube = function(c) {
    var storm = c.kind === G.STORM;
    var key = storm ? 'spr.nube.nubarron' : 'spr.nube.lana';
    var m = A.META[key];
    if (!sc.textures.exists(key) || !sc.textures.exists(key + '.hilo')) {
      // Its page is still coming (the storm cloud's, in Cumbre): it shows as soon as it is there.
      return null;
    }
    var n = {id: c.id, key: key, m: m, sizes: storm ? 5 : 3, img: pieza(EMB.x, EMB.y - 40, key, m.tramos['hervir.1'].cuadros[0]).setDepth(70),
      hilo: pieza(EMB.x, EMB.y - 40, key + '.hilo').setOrigin(0.5, 0).setDepth(69), sombra: pieza(0, 0, 'fx.nube.sombra').setDepth(55).setAlpha(0),
      golpe: 0, largo: 220, sale: sc.time.now + (menos ? 0 : 333)};
    nubes[c.id] = n;
    animaEmbrollo('sopla');
    S.toca('sound.blow');
    return n;
  };

  /** Each cloud in the size its touches have left it: the sizes are painted, a page of atlas each cloud, never scaled. */
  var pintaNubes = function(now, frac) {
    var es = E('fx.nube.sombra');
    sim.clouds.forEach(function(c) {
      var n = nubes[c.id] || creaNube(c);
      if (!n) {
        return;
      }
      var d = destinoNube(c);
      var u = Math.min(1, (c.age + frac) / 60);
      var e = 1 - (1 - u) * (1 - u);
      var x = EMB.x + (d.x - EMB.x) * e;
      var y = (EMB.y - 40) + (d.y - EMB.y + 40) * e - Math.sin(u * Math.PI) * 60 + (menos ? 0 : Math.sin(now / 600 + c.id) * 5);
      var idx = Math.min(n.sizes, Math.max(1, n.sizes - c.hp + 1));
      var tr = n.m.tramos;
      var boil = tr['hervir.' + idx].cuadros;
      // A touch: the squashed frame of the size it had, and then it boils in the next one.
      var frame = n.golpe > now && tr['aplasta.' + (idx - 1)] ? tr['aplasta.' + (idx - 1)].cuadros[0] : boil[menos ? 0 : Math.floor(now / 166 + c.id) % boil.length];
      var size = tr['hervir.' + idx].tamano || 1;
      n.x = x;
      n.y = y;
      n.w = 340 * size;
      n.h = 170 * size;
      n.img.setFrame(frame, true, false).setOrigin(n.m.anchor[0], n.m.anchor[1]).setPosition(x, y);
      // The yarn hangs behind the cloud, from the point its size says.
      var cu = n.m.hilo.cuelga_de_px['hervir.' + idx];
      n.hx = (cu[0] - n.m.source[0] * n.m.anchor[0]) * n.m.escala;
      n.hy = (cu[1] - n.m.source[1] * n.m.anchor[1]) * n.m.escala;
      n.hilo.setPosition(x + n.hx, y + n.hy);
      // Where the wool really is around its point: the cut of the frame of its size, in the scene.
      var fr = n.img.frame;
      n.caja = [(fr.x - fr.realWidth * n.m.anchor[0]) * n.m.escala, (fr.y - fr.realHeight * n.m.anchor[1]) * n.m.escala,
        (fr.x + fr.width - fr.realWidth * n.m.anchor[0]) * n.m.escala, (fr.y + fr.height - fr.realHeight * n.m.anchor[1]) * n.m.escala];
      n.img.setVisible(now >= n.sale);
      n.hilo.setVisible(now >= n.sale);
      n.sombra.setPosition(d.x, A.PIE.y - A.ALTO[vstage] * 0.6).setScale(es * d.w / 300, es * A.ALTO[vstage] * 0.9 / 300).setAlpha(c.age >= 60 ? 1 : u * 0.35);
    });
  };

  var quitaNube = function(id, porJugador) {
    var n = nubes[id];
    if (!n) {
      return;
    }
    delete nubes[id];
    n.sombra.destroy();
    n.img.destroy();
    if (porJugador) {
      // It comes apart in tufts that fall like wool (painted), and the yarn whips back to the Embrollo.
      efecto(n.key, n.x, n.y, 1, n.m.tramos.deshace.cuadros, 70);
      S.toca('sound.cloud.gone');
      tw({targets: n.hilo, x: EMB.x, y: EMB.y - 40, scaleY: 0.02, duration: 260, ease: 'Quad.easeIn', onComplete: function() {
        n.hilo.destroy();
        // The yarn hits him in the eye, and he stamps.
        animaEmbrollo('rabia');
      }});
    } else {
      tw({targets: n.hilo, alpha: 0, y: '-=60', duration: 700, onComplete: function() {
        n.hilo.destroy();
      }});
    }
  };

  var creaOruga = function(c) {
    var m = medio(c.slot);
    var top = sc.cameras.main.worldView.y - 30;
    // The one that looks left for the leaves of the left, so it always eats towards the trunk.
    var key = yema(c.slot).a === 'izq' ? 'spr.oruga.i' : 'spr.oruga.d';
    var o = {id: c.id, slot: c.slot, fat: c.fat, key: key, x: m.x, y: top, e: E(key) * (c.fat ? 1.3 : 1), es: E('fx.oruga.seda'),
      img: sc.add.image(m.x, top, key, A.META[key].clips.baja.cuadros[0]).setDepth(83), seda: pieza(m.x, top, 'fx.oruga.seda').setOrigin(0.5, 0).setDepth(82.6), y0: top,
      sale: sc.time.now + (menos ? 0 : 417)};
    o.img.setScale(o.e);
    // By night it is seen all the same: a pale light behind it.
    o.halo = sc.add.image(m.x, top, 'fx.suave').setDepth(82.5).setScale(0.95).setAlpha(0);
    if (c.fat) {
      o.img.setTint(0xffd070);
    }
    orugas[c.id] = o;
    S.toca('sound.oruga.baja');
    if (L[c.slot]) {
      bote(L[c.slot].img, 1.12, 90);
    }
    return o;
  };

  var pintaOrugas = function(now, frac) {
    sim.cats.forEach(function(c) {
      var o = orugas[c.id] || creaOruga(c);
      var clips = A.META[o.key].clips;
      var here = sim.leaves[c.slot] && L[c.slot];
      var m = here ? medio(c.slot) : {x: o.x, y: o.y};
      var a = here ? yema(c.slot).a : 'recta';
      var clip;
      if (c.st === 0) {
        // Hanging from its thread by the head, turning (the turn is painted).
        var u = Math.min(1, (c.k + frac) / (sim.steps ? 40 : 30));
        o.x = m.x + (menos ? 0 : Math.sin(u * 9) * 6 * (1 - u));
        o.y = o.y0 + (m.y - 44 - o.y0) * u;
        o.seda.setVisible(true).setPosition(m.x, o.y0).setScale(o.es, Math.max(0.01, (o.y - o.y0) / 400) * o.es);
        clip = clips.baja;
      } else if (c.st === 1) {
        o.x += (m.x - o.x) * 0.2;
        o.y += (m.y + 6 - o.y) * 0.2;
        o.seda.setVisible(false);
        clip = Object.assign({fps: clips.muerde.fps}, clips.muerde.angulos[a]);
      } else {
        // On its way to the next leaf: it creeps towards the trunk at the speed its legs are painted for.
        o.x += Math.sign(A.PIE.x - o.x) * 0.5;
        o.seda.setVisible(false);
        clip = Object.assign({fps: clips.anda.fps}, clips.anda.angulos.recta);
      }
      o.slot = c.slot;
      var list = clip.cuadros;
      o.img.setFrame(list[menos ? 0 : Math.floor(now / (1000 / (clip.fps || 10)) + c.id) % list.length], true, false).setOrigin(clip.anchor[0], clip.anchor[1])
        .setPosition(o.x, o.y).setVisible(now >= o.sale);
      o.halo.setPosition(o.x, o.y - 16).setAlpha(G.night(sim) && now >= o.sale ? 0.6 : 0);
      if (now < o.sale) {
        o.seda.setVisible(false);
      }
    });
  };

  var quitaOruga = function(id, como) {
    var o = orugas[id];
    if (!o) {
      return;
    }
    delete orugas[id];
    o.seda.destroy();
    o.halo.destroy();
    if (como === 0 || menos) {
      o.img.destroy();
      return;
    }
    // It curls into a ball.
    var bola = A.META[o.key].clips.bola;
    o.img.setFrame(bola.cuadros[bola.cuadros.length - 1], true, false).setOrigin(bola.anchor[0], bola.anchor[1]);
    var view = sc.cameras.main.worldView;
    if (como === 2 || Math.random() < 0.34) {
      // The blue tit crosses and takes it in its beak (where its sheet says the beak is).
      var hm = A.META['spr.herrerillo'];
      var he = E('spr.herrerillo');
      var bx = (hm.pico_px[0] - hm.frame[0] / 2) * he;
      var by = (hm.pico_px[1] - hm.frame[1] / 2) * he;
      var b = pieza(view.x - 60, o.y - 90, 'spr.herrerillo', 0).setDepth(92);
      S.toca('sound.chirp');
      var flap = sc.time.addEvent({delay: 62, loop: true, callback: function() {
        if (b.scene) {
          b.setFrame((b.frame.name + 1) % 7, true, false);
        }
      }});
      sc.tweens.add({targets: b, x: o.x - bx, y: o.y - by, duration: 380, ease: 'Quad.easeOut', onComplete: function() {
        var far = view.right + 120 - b.x;
        sc.tweens.add({targets: [b, o.img], x: '+=' + far, y: '-=150', duration: 700, ease: 'Quad.easeIn', onComplete: function() {
          flap.remove();
          b.destroy();
          o.img.destroy();
        }});
      }});
    } else {
      sc.tweens.add({targets: o.img, x: o.x + (o.x < A.PIE.x ? -160 : 160), duration: 680, ease: 'Linear'});
      sc.tweens.add({targets: o.img, y: o.y - 110, duration: 260, ease: 'Quad.easeOut', onComplete: function() {
        sc.tweens.add({targets: o.img, y: o.y + 420, alpha: 0.2, duration: 420, ease: 'Quad.easeIn', onComplete: function() {
          o.img.destroy();
        }});
      }});
    }
  };

  var reposoEmbrollo = function() {
    if (O.embrollo.scene && fase !== 'final' && !menos) {
      O.embrollo.play(sim && fase === 'jugando' && G.night(sim) && sc.anims.exists('e-teje') ? 'e-teje' : 'e-idle');
    }
  };
  var animaEmbrollo = function(name, ms) {
    if (!O.embrollo || menos || !sc.anims.exists('e-' + name)) {
      return;
    }
    O.embrollo.play('e-' + name);
    if (ms) {
      sc.time.delayedCall(ms, function() {
        if (O.embrollo.scene && fase !== 'final') {
          O.embrollo.play('e-idle');
        }
      });
    }
  };
  var animaCriatura = function(name) {
    if (!menos && sc.anims.exists('k-' + name)) {
      O.criatura.play('k-' + name);
    }
  };

  // ---------------------------------------------------------------------------------------------- the sky

  var cielo = function(now) {
    var view = sc.cameras.main.worldView;
    var z = sc.cameras.main.zoom;
    var day = cfg.day;
    var oscuro = G.night(sim);
    var u = oscuro ? (sim.tod - day) / cfg.night : sim.tod / day;
    // The sun and the moon cross the part of the sky that is in view, always the same size on the screen.
    var x = view.x + view.width * (0.14 + 0.72 * u);
    var y = view.y + 70 / z + (1 - Math.sin(u * Math.PI)) * 150 / z;
    O.sol.setPosition(x, y).setScale(E('thing.sol') / z);
    if (O.luna) {
      O.luna.setPosition(x, y).setScale(E('thing.luna') / z);
    }
    if (!menos) {
      O.sol.setFrame(Math.floor(now / 500) % 2);
      if (O.estrellas) {
        O.estrellas.setFrame(Math.floor(now / 330) % 3);
      }
      O.borde.setFrame(Math.floor(now / 166) % 4);
    }
    var a = oscuro ? 1 : 0;
    var k = menos ? 1 : 0.04;
    O.noche.alpha += (a - O.noche.alpha) * k;
    // The veil of the night: soft over the sky, which is painted by night; a deep blue at 42 % over the cut of the soil.
    O.velo.alpha += (a * 0.3 - O.velo.alpha) * k;
    O.veloSuelo.alpha += (a * 0.42 - O.veloSuelo.alpha) * k;
    if (O.estrellas) {
      O.estrellas.alpha = O.noche.alpha;
    }
    if (O.luna) {
      O.luna.alpha = O.noche.alpha;
    }
    // By day again and with the night faded out, its page goes; the next dusk brings it back.
    if (!oscuro && !G.dusk(sim) && O.noche.alpha < 0.02) {
      sueltaNoche();
    }
    O.sol.alpha = 1 - O.noche.alpha;
    O.ojos.alpha = O.noche.alpha;
    var dusk = G.dusk(sim) ? (sim.tod - (day - cfg.dusk)) / cfg.dusk : oscuro ? 1 - Math.min(1, (sim.tod - day) / 20) : 0;
    O.tarde.alpha += (dusk * 0.9 - O.tarde.alpha) * (menos ? 1 : 0.05);
    O.otono.alpha += ((sim.day >= cfg.days && sim.ease < 2 ? 1 : 0) - O.otono.alpha) * 0.01;
    // The water of the soil, with its edge on top, at the height of the stretch of root it is at.
    O.agua.y += (A.SUELO.agua[sim.water] - O.agua.y) * (menos ? 1 : 0.03);
    O.borde.y = O.agua.y;
  };

  /**
   * Whether the root reaches the water, where it is seen: at its tip. In the water the tip is lit blue and drops go
   * up the root, one after another; out of it the light goes off and a crossed drop stays beside the tip. The moment
   * it stops reaching and the moment it reaches again are marked, so the drought is read without words.
   */
  var gotas = 0;
  var pintaRaiz = function(now) {
    var llega = sim.root >= sim.water;
    var tip = punta(sim.root);
    var z = sc.cameras.main.zoom;
    var k = menos ? 1 : 0.12;
    var late = menos ? 0.5 : 0.5 + 0.5 * Math.sin(now / 260);
    O.puntaAgua.setPosition(tip.x, tip.y - 6);
    O.puntaAzul.setPosition(tip.x, tip.y - 4);
    O.puntaAgua.alpha += ((llega ? 0.55 + 0.3 * late : 0) - O.puntaAgua.alpha) * k;
    O.puntaAzul.alpha += ((llega ? 0.85 : 0) - O.puntaAzul.alpha) * k;
    O.puntaSeca.setPosition(tip.x + 34 / z + 10, tip.y - 14 - (menos ? 0 : 4 * late)).setScale(0.55 + 0.45 / z);
    O.puntaSeca.alpha += ((llega || fase === 'tarjeta' ? 0 : 1) - O.puntaSeca.alpha) * k;
    if (vista.llega !== undefined && vista.llega !== llega && fase === 'jugando') {
      if (llega) {
        // It reaches again: the blue light opens from the tip.
        var f = sc.add.image(tip.x, tip.y - 6, 'fx.suave').setDepth(34).setTint(0x7fd0ff).setScale(0.3).setAlpha(0.9);
        tw({targets: f, scale: 1.5, alpha: 0, duration: 520, onComplete: function() {
          f.destroy();
        }});
      } else {
        // The water has gone down and the root is left in the dry: the drop is crossed out with a jump.
        bote(O.puntaSeca, 1.8, 180);
        S.toca('sound.leaf.droop', {vol: 0.6});
        S.toca('sound.nope', {vol: 0.3, rate: 0.7});
      }
    }
    vista.llega = llega;
    // Drops go up the root from the tip to the foot of the tree while it drinks by day.
    if (llega && fase === 'jugando' && !pausado && !menos && !G.night(sim) && now > gotas && vivas < 60) {
      gotas = now + (ligero ? 1600 : 800);
      var path = [];
      for (var n = sim.root; n >= 1; n--) {
        path.push(punta(n));
      }
      path.push({x: A.PIE.x, y: A.PIE.y + 6});
      var b = pieza(path[0].x, path[0].y, 'fx.agua.cuenta', 0).setDepth(33.4).setScale(E('fx.agua.cuenta') * 0.9);
      b.tmp = true;
      vivas++;
      var go = function(i) {
        if (i >= path.length) {
          b.destroy();
          vivas--;
          return;
        }
        var d = Math.hypot(path[i].x - b.x, path[i].y - b.y);
        sc.tweens.add({targets: b, x: path[i].x, y: path[i].y, duration: Math.max(60, d * 4.5), onComplete: function() {
          go(i + 1);
        }});
      };
      go(1);
    }
  };

  // ---------------------------------------------------------------------------------------------- what happened

  var eventos = function(ev) {
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i];
      var fn = SUCESOS[e[0]];
      if (fn) {
        fn(e[1], e[2], e[3]);
      }
    }
  };

  var SUCESOS = {
    sugar: function(slot, stored) {
      var leaf = L[slot];
      if (leaf && leaf.hex[stored - 1]) {
        bote(leaf.hex[stored - 1], 1.18, 110);
      }
      fabrica(slot);
      if (aviso('azucar', medio(slot))) {
        mano(function() {
          var g = grupo(slot);
          return aEscena(g.x, g.y);
        });
      }
    },
    collect: function(slot, n, who) {
      var m = grupo(slot);
      vuela(m.x, m.y, n, who ? 260 : 0);
      efecto('fx.azucar.pop', m.x, m.y, 0.78 / sc.cameras.main.zoom);
      if (L[slot]) {
        bote(L[slot].img, 1.14, 90);
      }
      if (who) {
        // The creature jumps for it.
        animaCriatura('hop');
        if (!menos) {
          sc.tweens.add({targets: O.criatura, y: O.criatura.y - 50, duration: 180, yoyo: true, ease: 'Quad.easeOut'});
        }
        S.toca('sound.hop', {vol: 0.5});
        return;
      }
      var now = sc.time.now;
      combo = now - ultimaRecogida < 1200 ? Math.min(9, combo + 1) : now - ultimaRecogida > 1500 ? 0 : combo;
      ultimaRecogida = now;
      S.escala(combo);
      if (gesto && gesto.tipo === 'toca' && !mem.vistos.hojas) {
        mano(null);
      }
    },
    autoleaf: function(slot, wet) {
      // At dawn, in the first place, the oak spends what was left in the jar on a leaf by itself.
      SUCESOS.leaf(slot, wet);
      aviso('brote');
    },
    leaf: function(slot, wet) {
      ultimaCompra = sc.time.now;
      creaHoja(slot, true);
      S.toca('sound.leaf.pop');
      mano(null);
      if (!wet) {
        // It sprouts all the same, and then it comes down: a crossed drop over it for a second.
        var m = medio(slot);
        sc.time.delayedCall(400, function() {
          S.toca('sound.leaf.droop');
          var d = sc.add.image(m.x, m.y - 50, 'fx.gota.no').setDepth(93).setScale(1.2 / sc.cameras.main.zoom + 0.4);
          sc.tweens.add({targets: d, alpha: 0, delay: 1000, duration: 250, onComplete: function() {
            d.destroy();
          }});
        });
        if (!aviso('seca', m) && mem.partidas < 3) {
          reaccion(false);
        }
      }
    },
    root: function(n, enAgua) {
      ultimaCompra = sc.time.now;
      var prev = punta(n - 1);
      var tip = punta(n);
      var key = raizKey(n);
      O.raiz.setTexture(key, F(key, 0)).setScale(E(key));
      S.toca('sound.root');
      if (!menos) {
        // The new stretch shows from the tip of the last one down, with the tip that wriggles over its end.
        var w = O.raiz.width;
        var h = O.raiz.height;
        var crop = {h: (prev.y - A.PIE.y) / E(key) + 10};
        O.raiz.setCrop(0, 0, w, crop.h);
        sc.tweens.add({targets: crop, h: h, duration: 500, ease: 'Sine.easeOut', onUpdate: function() {
          O.raiz.setCrop(0, 0, w, crop.h);
        }, onComplete: function() {
          O.raiz.setCrop();
        }});
        efecto('fx.raiz.punta' + (/fina/.test(key) ? '.fina' : ''), prev.x, prev.y, 1, null, 33);
        sc.tweens.add({targets: O.lombriz, scaleY: 0.15, duration: 150, yoyo: true});
      }
      mano(null);
      if (enAgua && n === sim.water) {
        // It reaches the water: a splash, a gulp, and blue beads go up the trunk to the leaves that now drink.
        sc.time.delayedCall(menos ? 0 : 420, function() {
          S.toca('sound.water.gulp');
          efecto('fx.agua.sorbo', tip.x, A.SUELO.agua[sim.water] + 6, 1, null, 34);
        });
      }
      if (enAgua) {
        sc.time.delayedCall(menos ? 0 : 520, function() {
          var k = 0;
          for (var s = 0; s < 9; s++) {
            if (sim.leaves[s] && L[s] && sim.leaves[s].wet) {
              cuenta(s, k++ * 120);
            }
          }
        });
        if (n === sim.water && sim.day > 1 && !hablando && sc.time.now - ultimaReaccion > 4000) {
          // In a drought, the stretch that reaches the water again.
          palabra(X.R.queraiz);
        } else if (n > sim.water) {
          reaccion(true);
        }
      }
    },
    stage: function(n) {
      ponArbol(n, true);
      camara(n, 600);
      S.toca('sound.grow');
      animaCriatura('celebrate');
    },
    cloud: function(id, kind) {
      if (kind === G.STORM) {
        S.toca('sound.thunder.wool');
        if (!aviso('nubarron')) {
          unaVez('enubarron');
        }
      } else if (mem.vistos.nube) {
        unaVez('enube');
      }
    },
    shade: function(id) {
      var n = nubes[id];
      if (!n) {
        return;
      }
      if (aviso('nube', {x: n.x, y: n.y + 40})) {
        nubeAviso = id;
        mano(function() {
          var c = nubes[id];
          return c ? aEscena(c.hilo.x, c.hilo.y + 60) : null;
        }, function() {
          var c = nubes[id];
          return c ? aEscena(c.hilo.x, c.hilo.y + 250) : null;
        });
        sc.time.delayedCall(4000 + 2600, function() {
          if (nubes[id] && fase === 'jugando') {
            aviso('hilo', {x: nubes[id].x, y: nubes[id].y + 60});
          }
        });
      }
    },
    cloudhit: function(id, hp) {
      var n = nubes[id];
      if (n) {
        n.golpe = sc.time.now + 140;
        // Three puffs, each one higher.
        S.toca('sound.cloud.puff.' + Math.min(3, Math.max(1, n.sizes - hp)));
      }
    },
    cloudback: function(id) {
      if (nubes[id]) {
        S.toca('sound.thunder.wool');
      }
    },
    cloudgone: function(id, porJugador) {
      quitaNube(id, porJugador);
      mano(null);
      if (porJugador) {
        if (!unaVez('elana')) {
          reaccion(true);
        }
      }
    },
    cat: function(id, slot) {
      animaEmbrollo('lanza');
      if (mem.vistos.oruga) {
        unaVez('eorugas');
      }
    },
    catland: function(id, slot) {
      aviso('oruga', medio(slot));
    },
    bite: function(id, slot, n) {
      var m = medio(slot);
      // The leaf shakes with each bite.
      if (L[slot]) {
        bote(L[slot].img, 1.2, 90);
      }
      motas('fx.hoja.mota', m.x, m.y, 4, {lejos: 40, cae: 30, escala: 1.3});
      // Three bites, each one bigger and louder.
      S.toca('sound.munch.' + Math.min(3, Math.max(1, n)));
      if (n === 1) {
        // The creature growls at it.
        S.toca('sound.growl', {vol: 0.35});
      }
      animaCriatura('surprise');
    },
    leaflost: function(slot, why) {
      var img = quitaHoja(slot);
      if (!img) {
        return;
      }
      S.toca(why === 'cat' ? 'sound.leaf.snap' : 'sound.leaf.fall');
      if (why === 'cat' && !menos) {
        sc.cameras.main.shake(150, 0.004);
      }
      caeHoja(img, 0);
      reaccion(false);
    },
    cathit: function(id) {
      var o = orugas[id];
      if (o) {
        bote(o.img, 0.7, 90);
        S.toca('sound.flick', {rate: 0.8});
      }
    },
    catgone: function(id, como) {
      quitaOruga(id, como);
      if (como === 1) {
        animaEmbrollo('rabia');
        S.toca('sound.flick');
        if (!unaVez('emioruga')) {
          reaccion(true);
        }
      } else if (como === 2) {
        reaccion(false);
      }
    },
    lasso: function(slot) {
      animaEmbrollo('lazo');
      S.toca('sound.tug');
      var m = medio(slot);
      // A dotted line from the Embrollo to the leaf, for the two seconds of warning.
      for (var k = 1; k <= 8; k++) {
        var d = sc.add.image(EMB.x + (m.x - EMB.x) * k / 9, EMB.y - 30 + (m.y - EMB.y + 30) * k / 9 - Math.sin(k / 9 * Math.PI) * 60, 'fx.chispa.ambar', F('fx.chispa.ambar', 0)).setDepth(88)
          .setTint(0xc4aaff).setScale(0.7 * E('fx.chispa.ambar'));
        sc.tweens.add({targets: d, alpha: 0, delay: 1700, duration: 300, onComplete: function(t, objs) {
          objs[0].destroy();
        }});
      }
    },
    wrap: function(slot) {
      if (!aviso('hilos', medio(slot))) {
        unaVez('eregalo');
      }
      S.toca('sound.tug', {rate: 1.3});
    },
    wraphit: function(slot) {
      if (L[slot]) {
        bote(L[slot].img, 1.15, 80);
      }
      S.toca('sound.thread.snap', {rate: 0.8});
    },
    unwrap: function(slot) {
      // The threads jump off in pieces (painted, in the angle of the leaf).
      var p = yema(slot);
      var h = A.angulo('fx.hoja.hilos.salta', p.a);
      efecto('fx.hoja.hilos.salta', p.x, p.y, A.TALLA[vstage], h.cuadros, 63, h.anchor);
      S.toca('sound.thread.snap');
    },
    dusk: function(cost) {
      // What is painted for the night comes with each dusk: the moon, the stars, the Embrollo knitting and the creature asleep.
      A.cargaNoche(sc, ponNoche);
      ponLuna(cost);
      if (aviso('tarde', aMundo(200, 640), true)) {
        // The first dusk: the line is said and written whatever else is being said, the dotted line of the jar blinks
        // until the night, a small label beside it says what it is for, and «−N» says what the night will take.
        vista.raya = true;
        ui.tarroEl.classList.add('jg-raya');
        ui.tarro.falta(cost);
      } else if (sim.day === 3 && sim.bought === 0 && sim.ease < 2) {
        // Going short of acorns with two days left: she says it now, not after losing.
        unaVez('justo');
      }
    },
    night: function(cost) {
      ponLuna(cost);
      ui.tarroEl.classList.remove('jg-raya');
      S.bucle('ambiente', 'sound.ambient.night', 0.45);
      suenaArroyo(0.3);
      if (aviso('noche')) {
        sc.time.delayedCall(3600, function() {
          unaVez('eteje');
        });
      }
      if (sc.anims.exists('k-sleep') && !menos) {
        O.criatura.setOrigin(A.META['spr.creature.2.fur.sleep.d'].anchor[0], A.META['spr.creature.2.fur.sleep.d'].anchor[1]).play('k-sleep');
      } else {
        O.criatura.stop();
        O.criatura.setFrame(15);
      }
      reposoEmbrollo();
      manana();
    },
    nightpay: function() {
      // A spark of amber leaves the jar and goes out in a leaf, in the root or in the trunk: the whole tree spends.
      S.toca('sound.beat', {vol: 0.25});
      if (menos) {
        return;
      }
      var from = puntoTarro();
      var targets = [{x: A.PIE.x, y: A.PIE.y - A.ALTO[vstage] * 0.4}, {x: A.PIE.x, y: A.PIE.y + sim.root * 30}];
      for (var s = 0; s < 9; s++) {
        if (L[s]) {
          targets.push(medio(s));
        }
      }
      var to = targets[Math.floor(Math.random() * targets.length)];
      var sp = sc.add.image(from.x, from.y - 30, 'fx.chispa.ambar', F('fx.chispa.ambar', 0)).setDepth(87).setScale(1.5 * E('fx.chispa.ambar'));
      sc.tweens.add({targets: sp, x: to.x, y: to.y, duration: 700, ease: 'Sine.easeInOut', onComplete: function() {
        sc.tweens.add({targets: sp, alpha: 0, scale: 3 * E('fx.chispa.ambar'), duration: 260, onComplete: function() {
          sp.destroy();
        }});
      }});
    },
    hunger: function() {
      S.toca('sound.leaf.fall', {rate: 0.7});
      ui.tarroEl.classList.remove('hh-bote');
    },
    dawn: function(day) {
      ponLuna(null);
      vista.raya = false;
      ui.tarroEl.classList.remove('jg-raya', 'jg-rotulada');
      S.toca('sound.sting.dawn');
      S.toca('sound.chirp', {vol: 0.6});
      S.bucle('ambiente', 'sound.ambient.claro', 0.35);
      suenaArroyo(0.5);
      ui.globo.quita();
      O.criatura.setOrigin(0.5, 0.906);
      if (!menos) {
        O.criatura.play('k-idle');
      }
      reposoEmbrollo();
      if (day >= cfg.days && sim.ease < 2) {
        // The last day is said out loud, written big, and its sun is lit in another colour.
        rotulo(WD('ultimodia'));
        S.toca('sound.sting.dawn', {rate: 0.8, vol: 0.6});
        if (sim.ripe < 3 && !dicho.otono) {
          dicho.otono = true;
          decir('otono', null, {espera: true, fijo: true});
        }
      }
    },
    water: function(level) {
      var ch = puntosDe(lugar).charco;
      if (!ch) {
        // On the crest there is no puddle for him to drink: only the druid says it.
        if (!aviso('agua', {x: A.PIE.x, y: A.PIE.y + 60}) && lugar !== 'cumbre') {
          unaVez('echarco');
        }
        return;
      }
      // The place has its puddle: the Embrollo drinks it, in sight (drops fly from it to him and the earth shows a
      // little more each time), he says so, and then the druid says what it means for the root.
      animaEmbrollo('sopla');
      S.toca('sound.water.gulp');
      for (var k = 0; k < 7 && !menos; k++) {
        var d = pieza(ch[0] + (k % 3 - 1) * 14, ch[1] - 4, 'fx.agua.cuenta', k % 3).setDepth(22).setAlpha(0);
        d.tmp = true;
        sc.tweens.add({targets: d, x: EMB.x - 10, y: EMB.y - 52, alpha: {from: 1, to: 0.9}, delay: k * 130, duration: 520, ease: 'Quad.easeIn', onComplete: function(t, objs) {
          objs[0].destroy();
        }});
      }
      sc.time.delayedCall(menos ? 0 : 700, function() {
        S.toca('sound.water.gulp', {rate: 1.2});
      });
      if (O.charco) {
        tw({targets: O.charco, alpha: Math.min(0.75, O.charco.alpha + 0.38), duration: 1200});
      }
      var dice = function() {
        aviso('agua', {x: A.PIE.x, y: A.PIE.y + 60});
      };
      if (!unaVez('echarco', {x: ch[0] - 60, y: ch[1] - 30}, {espera: true, luego: dice})) {
        dice();
      }
    },
    acorn: function(n) {
      ultimaCompra = sc.time.now;
      var q = (A.BELLOTAS[vstage] || [])[n - 1] || [0, -120];
      var f = {img: pieza(A.PIE.x + q[0], A.PIE.y + q[1], 'spr.bellota.rama', 0).setDepth(52), n: n};
      f.anillo = pieza(f.img.x, f.img.y + 24, 'fx.bellota.anillo', 0).setDepth(53);
      frutos[n - 1] = f;
      bote(f.img, 1.3, 120);
      S.toca('sound.leaf.pop', {rate: 1.4});
      if (n < 3) {
        subePrecio(cfg.acorn[n - 1], cfg.acorn[n]);
        var c = centro(ui.b.bellota.el);
        aviso('sube', aMundo(c.x, c.y - 40), true);
      }
    },
    ripe: function(n) {
      var f = frutos[n - 1];
      S.toca('sound.acorn');
      S.toca('sound.fanfare.acorn.' + n);
      ui.huecos[n - 1].llega();
      animaCriatura('celebrate');
      if (f && f.img.scene) {
        // The flash of the ring, and the acorn comes off turning (painted), bounces and flies to its hollow.
        f.anillo.setFrame(7, true, false);
        sc.time.delayedCall(140, function() {
          if (f.anillo.scene) {
            f.anillo.destroy();
          }
        });
        if (menos) {
          f.img.destroy();
        } else {
          f.img.setTexture('spr.bellota.cae', 0).setOrigin(0.5);
          var spin = sc.time.addEvent({delay: 80, loop: true, callback: function() {
            if (f.img.scene) {
              f.img.setFrame((f.img.frame.name + 1) % 4, true, false);
            }
          }});
          sc.tweens.add({targets: f.img, y: A.PIE.y - 22, duration: 340, ease: 'Bounce.easeOut', onComplete: function() {
            var c = centro(GO.root.querySelectorAll('.hh-hueco')[n - 1]);
            var to = aMundo(c.x, c.y);
            sc.tweens.add({targets: f.img, x: to.x, y: to.y, alpha: 0.6, duration: 420, ease: 'Quad.easeIn', onComplete: function() {
              spin.remove();
              f.img.destroy();
            }});
          }});
        }
      }
      if (n === 1) {
        decir('una', null, {espera: true, luego: function() {
          if (fase === 'jugando') {
            unaVez('euna');
          }
        }});
      } else if (n === 2) {
        decir('dos', null, {espera: true, luego: function() {
          if (fase === 'jugando') {
            unaVez('edos');
          }
        }});
      }
    },
    nope: function(code, falta) {
      var k = code === 'h' ? 'hoja' : code === 'r' ? 'raiz' : 'bellota';
      ui.b[k].b.no();
      S.toca('sound.nope');
      if (falta > 0) {
        ui.tarro.falta(falta);
      }
    },
    win: function() {
      gana();
    },
    lose: function(cause, acorns) {
      pierde(cause, acorns);
    }
  };

  /**
   * The first times a leaf makes sugar, what goes into it is seen: the light that falls on it, the water that comes
   * up its stalk and the air that goes in. Once big and clear, twice smaller; after that, the quiet ones of always.
   */
  var fabrica = function(slot) {
    if (menos || fabricas >= 3 || !L[slot]) {
      return;
    }
    var k = fabricas === 0 ? 2.2 : 1.3;
    fabricas++;
    var m = medio(slot);
    efecto('fx.sol.motas', m.x, m.y - 26, k, null, 94);
    cuenta(slot, 0);
    efecto('fx.aire.soplo', m.x, yema(slot).y + 4, k, null, 94);
  };

  /** A blue bead goes up the trunk to a leaf that now drinks, and the leaf gets up with a jump. */
  var cuenta = function(slot, delay) {
    if (menos) {
      return;
    }
    var m = yema(slot);
    var b = pieza(A.PIE.x, A.PIE.y + 20, 'fx.agua.cuenta', 0).setDepth(57).setAlpha(0);
    b.tmp = true;
    if (m.agua && m.agua.length > 1) {
      var path = m.agua;
      var go = function(i) {
        if (i >= path.length) {
          b.destroy();
          if (L[slot]) {
            bote(L[slot].img, 1.25, 110);
            S.toca('sound.sugar', {rate: S.ESCALA[slot % 6], vol: 0.3});
          }
          return;
        }
        sc.tweens.add({targets: b, alpha: 1, x: A.PIE.x + path[i][0], y: A.PIE.y + path[i][1], delay: i ? 0 : delay, duration: 70, onComplete: function() {
          go(i + 1);
        }});
      };
      go(0);
      return;
    }
    sc.tweens.add({targets: b, alpha: 1, y: A.PIE.y - A.ALTO[vstage] * 0.35, delay: delay, duration: 260, onComplete: function() {
      sc.tweens.add({targets: b, x: m.x, y: m.y, duration: 220, onComplete: function() {
        b.destroy();
        if (L[slot]) {
          bote(L[slot].img, 1.25, 110);
          S.toca('sound.sugar', {rate: S.ESCALA[slot % 6], vol: 0.3});
        }
      }});
    }});
  };

  /** What the Embrollo prepares for tomorrow: the globe over him while he knits, with the newest danger in it. */
  var manana = function() {
    if (sim.day >= cfg.days) {
      return;
    }
    var kinds = {};
    scr[sim.day][1].forEach(function(e) {
      kinds[e[1]] = 1;
    });
    var k = kinds[G.STORM] ? 'nubarron' : kinds[G.THREADS] ? 'hilos' : cfg.water[sim.day] > sim.water ? 'agua' :
      kinds[G.CAT] || kinds[G.FATCAT] ? 'oruga' : kinds[G.CLOUD] || kinds[G.BIGCLOUD] ? 'nube' : '';
    if (!k) {
      return;
    }
    var p = aEscena(EMB.x, EMB.y);
    $('#globo').style.setProperty('--x', Math.round(p.x - 208) + 'px');
    $('#globo').style.setProperty('--y', Math.round(Math.max(96, p.y - 240)) + 'px');
    ui.globo.pon(k);
    S.toca('sound.giggle', {vol: 0.4});
  };

  // ---------------------------------------------------------------------------------------------- touching

  /**
   * The child's own creature's colour on its sprite (the blind player of the third whole path saw it orange here and
   * green at the camp): the CSS filter of the places (hue-rotate, saturate, brightness, grayscale) as a colour matrix.
   * Without the GPU renderer it keeps its drawn colour.
   *
   * @param {Object} sprite
   * @param {string} css
   */
  function pintaCriatura(sprite, css) {
    if (!css || css === 'none' || !sprite.enableFilters) {
      return;
    }
    sprite.enableFilters();
    if (!sprite.filters) {
      return;
    }
    var m = sprite.filters.internal.addColorMatrix().colorMatrix;
    var re = /([a-z-]+)\(([-\d.]+)(deg)?\)/g, f;
    while ((f = re.exec(css))) {
      var v = parseFloat(f[2]);
      if (f[1] === 'hue-rotate') {
        m.hue(v, true);
      } else if (f[1] === 'saturate') {
        m.saturate(1.5 * (v - 1), true);
      } else if (f[1] === 'grayscale') {
        m.saturate(-1.5 * v, true);
      } else if (f[1] === 'brightness') {
        m.brightness(v, true);
      }
    }
  }

  /** What is under a point of the world: a caterpillar, a cloud or its yarn, wrapped threads or a leaf with sugar. */
  var bajo = function(x, y, soloHojas) {
    var z = sc.cameras.main.zoom * escala;
    var r = function(n) {
      return Math.max(n, 24 / z);
    };
    var id, i, m;
    if (!soloHojas) {
      // The caterpillar is drawn over everything: it goes first, in a small circle.
      for (id in orugas) {
        if (Math.hypot(orugas[id].x - x, orugas[id].y - y) < r(46)) {
          return ['o', +id];
        }
      }
    }
    // The sugar that is seen is what is touched: its own box, before the cloud or the leaf behind it.
    var pad = 10 / z;
    for (i = 0; i < 9; i++) {
      var g = sim.leaves[i] && L[i] && L[i].g;
      if (g && Math.abs(x - g.x) < g.hw + pad && Math.abs(y - g.y) < g.hh + pad) {
        return ['c', i];
      }
    }
    if (!soloHojas) {
      for (id in orugas) {
        if (Math.hypot(orugas[id].x - x, orugas[id].y - y) < r(56)) {
          return ['o', +id];
        }
      }
      for (id in nubes) {
        var n = nubes[id];
        if ((Math.abs(x - n.x) < n.w / 2 + 10 && Math.abs(y - n.y) < n.h / 2 + 10) || (Math.abs(x - n.x) < r(34) && y > n.y && y < n.y + n.h * 0.2 + n.largo + 24)) {
          return ['n', +id];
        }
      }
      for (i = 0; i < 9; i++) {
        if (sim.leaves[i] && sim.leaves[i].wrap && L[i]) {
          m = medio(i);
          if (Math.hypot(m.x - x, m.y - y) < r(70)) {
            return ['e', i];
          }
        }
      }
    }
    var best = null;
    var far = 1e9;
    for (i = 0; i < 9; i++) {
      if (sim.leaves[i] && L[i]) {
        m = medio(i);
        var d = Math.hypot(m.x - x, m.y - 10 * A.TALLA[vstage] - y);
        if (d < r(95) && d < far) {
          far = d;
          best = i;
        }
      }
    }
    return best === null ? null : ['c', best];
  };

  var puntero = function(p, abajo) {
    if (fase !== 'jugando' || pausado) {
      return;
    }
    var hit = bajo(p.worldX, p.worldY, !abajo);
    if (abajo) {
      pasadaDe = hit && hit[0] === 'c' ? hit[1] : -1;
    }
    if (!hit) {
      return;
    }
    if (hit[0] === 'c') {
      if (!sim.leaves[hit[1]].stored) {
        // Nothing to pick yet: the leaf answers all the same.
        if (abajo) {
          bote(L[hit[1]].img, 1.08, 70);
          var cr = L[hit[1]].crece;
          if (L[hit[1]].creciendo && !L[hit[1]].trabaja && !G.night(sim) && !menos && !sc.tweens.isTweening(cr)) {
            // The grey one is stopped, not ready: it shakes its head.
            sc.tweens.add({targets: cr, angle: {from: -14, to: 14}, duration: 70, yoyo: true, repeat: 2, onComplete: function() {
              cr.setAngle(0);
            }});
            S.toca('sound.nope', {vol: 0.25});
          }
          if (G.night(sim)) {
            // By night the leaf sleeps: it says so, softly.
            var zm = medio(hit[1]);
            var zz = sc.add.text(zm.x, zm.y - 36, 'zzz', {fontFamily: 'Lexend, system-ui, sans-serif', fontSize: '28px', fontStyle: 'bold', color: '#cfe0ff',
              stroke: '#0a1533', strokeThickness: 5}).setOrigin(0.5).setDepth(95);
            sc.tweens.add({targets: zz, y: zz.y - 30, alpha: 0, duration: 900, onComplete: function() {
              zz.destroy();
            }});
            S.toca('sound.tap', {vol: 0.25, rate: 0.6});
          }
        }
        return;
      }
      // The same leaf is not asked twice while its sugar is on the way.
      if (pend.some(function(a) {
        return a[0] === 'c' && a[1] === hit[1];
      })) {
        return;
      }
      if (L[hit[1]].hex[0]) {
        bote(L[hit[1]].hex[0], 1.15, 80);
      }
      if (abajo) {
        // The first touches of a life are counted: after three, the hand shows the stroke over several leaves.
        if ((mem.toques || 0) < 3) {
          mem.toques = (mem.toques || 0) + 1;
          guarda();
        }
      } else if (hit[1] !== pasadaDe && !mem.vistos.pasada) {
        // Picked while passing the finger: it is learnt, the hand has nothing to show.
        mem.vistos.pasada = 1;
        guarda();
        if (gesto && gesto.tipo === 'pasa') {
          mano(null);
        }
      }
    }
    toque(hit);
  };

  /** Something the player did: it goes to the next tick (or, in «sin prisa», it moves the world two seconds). */
  var toque = function(a) {
    if (fase !== 'jugando' || pausado) {
      return;
    }
    ultimoToque = sc.time.now;
    if (a[0] !== 'c') {
      S.toca(a[0] === 'w' ? 'sound.tap' : a[0] === 'h' || a[0] === 'r' || a[0] === 'b' ? 'sound.choose' : 'sound.tap', {vol: 0.5});
    }
    if (mem.ajustes.sinprisa) {
      pend = pend.filter(function(q) {
        return q[0] === 'c';
      }).concat([a]);
      if (resto <= 0) {
        pasoQuieto();
      }
      return;
    }
    pend.push(a);
  };

  /** «Sin prisa»: with the world still, picking is done at once and any other touch moves it twenty ticks. */
  var pasoQuieto = function() {
    while (pend.length && resto <= 0 && !sim.over) {
      var a = pend.shift();
      log.push([sim.t, a[0], a[1]]);
      if (G.advances(a[0])) {
        G.step(sim, [a], scr);
        resto = 19;
      } else {
        sim.ev = [];
        G.act(sim, cfg, a);
        sim.rate = 0;
      }
      eventos(sim.ev);
    }
  };

  var tick = function() {
    if (window.HOJA.alto && sim.t >= window.HOJA.alto) {
      // A test asked the world to stop here.
      acc = 0;
      return;
    }
    if (mem.ajustes.sinprisa) {
      if (resto > 0) {
        G.step(sim, [], scr);
        resto--;
        eventos(sim.ev);
        if (resto <= 0) {
          pasoQuieto();
        }
      } else if (bot) {
        // With nothing to do, the automatic player waits: in «sin prisa» the world only moves with a touch.
        // Its pace is of real time: here it is asked until it answers.
        var b = null;
        for (var k = 0; k < 20 && !b; k++) {
          b = bot.think(sim);
        }
        toque(b || ['w']);
      }
      return;
    }
    if (espera) {
      // The first play of a life: the day does not start until the root is touched.
      pend = pend.filter(function(a) {
        return a[0] === 'r';
      });
      if (!pend.length && !bot) {
        return;
      }
      espera = false;
    }
    var actions = pend;
    pend = [];
    if (bot) {
      var t = bot.think(sim);
      if (t) {
        actions.push(t);
        ultimoToque = sc.time.now;
      }
    }
    for (var i = 0; i < actions.length; i++) {
      log.push([sim.t, actions[i][0], actions[i][1]]);
    }
    G.step(sim, actions, scr);
    eventos(sim.ev);
  };

  // ---------------------------------------------------------------------------------------------- the buttons, each frame

  var pon = function(k, o) {
    var b = ui.b[k];
    var sig = JSON.stringify(o);
    if (b.visto !== sig) {
      b.visto = sig;
      o.quieto = menos;
      b.b.pon(o);
      // A button that is done says so with its word, not only with a mark.
      b.el.querySelector('.hh-boton-palabra').textContent = o.estado === 'hecho' ? (k === 'raiz' ? WD('entera') : WD('lastres')) : WD(k);
    }
  };

  var pintaInterfaz = function() {
    var az = Math.max(0, sim.sugar - enVuelo);
    if (vista.az !== az) {
      ui.tarro.pon(az, menos);
      vista.az = az;
    }
    var rc = G.rootcost(sim);
    ui.b.raiz.el.hidden = intro;
    var tiembla = sim.day >= cfg.days && G.dusk(sim) && sim.ripe < 3 && sim.ease < 2;
    if (vista.dia !== sim.day || vista.tiembla !== tiembla) {
      vista.dia = sim.day;
      vista.tiembla = tiembla;
      Array.prototype.forEach.call(GO.root.querySelectorAll('#dias i'), function(el, n) {
        el.className = n + 1 < sim.day ? 'pasado' : n + 1 === sim.day ? 'hoy' : '';
      });
      $('#dias').classList.toggle('tiembla', tiembla);
      $('#dias').classList.toggle('ultimo', sim.day >= cfg.days && sim.ease < 2);
    }
    // The mark of the night follows what the night will take (a leaf more costs more) and, by night, what is left to
    // pay. Its label shows the first dusk of a life and whenever the jar is under the line.
    var oscuro = G.night(sim);
    var tarde = G.dusk(sim) && !(sim.day >= cfg.days && sim.ease < 2);
    var debe = oscuro ? Math.max(0, sim.cost - sim.paid) : tarde ? G.nightcost(sim) : -1;
    if (debe >= 0) {
      ponLuna(debe);
    }
    ui.tarroEl.classList.toggle('jg-rotulada', debe >= 0 && (!!vista.raya || az < debe));
    // A button that would leave the jar under the line at dusk says so before it is touched: a moon on it.
    var trasHoja = function(c) {
      var st = sim.stage;
      while (st < 4 && sim.spent + c >= G.STAGEAT[st + 1]) {
        st++;
      }
      return st;
    };
    var avisaLuna = function(k, precio, hojas) {
      var el = ui.b[k].el;
      var queda = oscuro ? debe : G.idiv(G.alive(sim) + hojas + 1, 2) + trasHoja(precio);
      var si = debe >= 0 && precio > 0 && az >= precio && az - precio < queda && el.getAttribute('data-estado') === 'normal';
      if (si !== el.hasAttribute('data-noche')) {
        el.toggleAttribute('data-noche', si);
      }
    };
    pon('raiz', rc < 0 ? {estado: 'hecho'} : rc === 0 ? {estado: 'sin-precio'} : {azucar: az, precio: rc});
    avisaLuna('raiz', rc, 0);
    var lc = G.leafcost(sim);
    if (ui.b.hoja.el.hidden && (!primera || sim.sugar >= lc) && sim.root >= sim.water) {
      ui.b.hoja.el.hidden = false;
      if (primera && aviso('hojas', aMundo(1000, 560))) {
        mano(function() {
          var c = centro(ui.b.hoja.el);
          return {x: c.x, y: c.y - 22};
        });
      }
    }
    pon('hoja', G.freebud(sim) < 0 ? {estado: 'sin-yemas'} : {azucar: az, precio: lc});
    avisaLuna('hoja', lc, 1);
    if (vista.falta !== sim.stage) {
      vista.falta = sim.stage;
      ui.b.hoja.el.querySelector('.hh-boton-falta img').src = U('arte/being.roble.' + Math.min(5, sim.stage + 1) + '.webp');
    }
    if (ui.b.bellota.el.hidden && sim.stage >= 2 && !ui.b.hoja.el.hidden) {
      ui.b.bellota.el.hidden = false;
    }
    var ac = G.acorncost(sim);
    pon('bellota', sim.stage < 3 ? {estado: 'candado'} : ac < 0 ? {estado: 'hecho'} : {azucar: az, precio: ac});
    avisaLuna('bellota', ac, 0);
    if (ui.sube) {
      // While the price climbs, the tag shows it on its way.
      ui.b.bellota.el.querySelector('.hh-precio b').textContent = String(Math.round(ui.sube.v));
    }
    if (sim.stage >= 3 && ac >= 0 && sim.sugar >= ac && sim.bought === 0) {
      aviso('bellota', aMundo(1100, 560));
    }
    // The acorn that ripens shows in its hollow as a ring that closes.
    for (var i = 0; i < sim.growing.length; i++) {
      var n = sim.ripe + i;
      var p = 1 - sim.growing[i] / G.RIPEN;
      if (ui.huecos[n]) {
        ui.huecos[n].pon('madura', p.toFixed(2));
      }
      var f = frutos[n];
      if (f && f.img.scene) {
        // The acorn in its four drawings, and the ring that closes by sevenths.
        f.img.setFrame(Math.min(3, Math.floor(p * 4)), true, false);
        if (f.anillo.scene) {
          f.anillo.setFrame(Math.min(6, Math.floor(p * 7)), true, false);
        }
      }
    }
  };

  /**
   * In the first place, who keeps filling the jar and buys nothing has not seen that sugar is for growing (the blind
   * player of the whole path lost it twice so): after twelve seconds without buying, with sugar for two leaves and the
   * acorn still locked, the hand goes to the leaf and the druid says it. Three times a play at most.
   */
  var acopio = function(now) {
    if (nivel !== 'sendero' || acopios >= 3 || hablando || espera || G.night(sim) || sim.stage >= 3 || bot) {
      return;
    }
    if (!ultimaCompra) {
      ultimaCompra = now;
    }
    if (now - ultimaCompra < 12000 || now - ultimoAcopio < 20000) {
      return;
    }
    if (G.freebud(sim) < 0 || sim.sugar < 2 * G.leafcost(sim)) {
      return;
    }
    ultimoAcopio = now;
    acopios++;
    mano(function() {
      return centro(ui.b.hoja.el);
    });
    decir('acopio');
  };

  /** Eight seconds without a touch: the hand shows something to do and the druid says it in three words. */
  var ayuda = function(now) {
    if (now - ultimoToque < 8000 || now - ultimaAyuda < 16000 || hablando || espera || G.night(sim)) {
      return;
    }
    ultimaAyuda = now;
    var i;
    for (var id in nubes) {
      if (sim.clouds.some(function(c) {
        return c.id === +id && c.age >= 60;
      })) {
        decir('ayudahilo');
        return;
      }
    }
    for (i = 0; i < 9; i++) {
      if (sim.leaves[i] && sim.leaves[i].stored && L[i]) {
        var slot = i;
        mano(function() {
          var g = grupo(slot);
          return aEscena(g.x, g.y);
        });
        decir('ayudarecoge');
        return;
      }
    }
    var rc = G.rootcost(sim);
    for (i = 0; i < 9; i++) {
      if (sim.leaves[i] && !sim.leaves[i].wet && rc >= 0 && sim.sugar >= rc) {
        mano(function() {
          return centro(ui.b.raiz.el);
        });
        decir('ayudaraiz');
        return;
      }
    }
    if ((G.freebud(sim) >= 0 && sim.sugar >= G.leafcost(sim)) || (sim.stage >= 3 && G.acorncost(sim) >= 0 && sim.sugar >= G.acorncost(sim))) {
      decir('ayudagasta');
    }
  };

  // ---------------------------------------------------------------------------------------------- the frame

  var reloj = 0;
  var update = function(time, delta) {
    var ahora = performance.now();
    var real = reloj ? ahora - reloj : delta;
    reloj = ahora;
    if (fase === 'tarjeta' || !sim) {
      return;
    }
    // A slow device: under 24 frames a second for three seconds, the particles go.
    lento = real > 42 ? lento + real : 0;
    if (lento > 3000 && !ligero) {
      ligero = true;
    }
    if (fase === 'jugando' && !pausado) {
      // The world goes by the clock, not by the frames: a slow device draws fewer of them and plays the same play.
      acc += Math.min(real, 400) * rapido * (mem.ajustes.sinprisa ? 2 : 1);
      var n = 0;
      while (acc >= 100 && n < 40 && fase === 'jugando') {
        acc -= 100;
        tick();
        n++;
      }
      if (fase === 'jugando') {
        ayuda(time);
        acopio(time);
        if (time - (vista.musica || 0) > 800) {
          vista.musica = time;
          S.musica(sim.urgent || 0, G.night(sim) ? 'noche' : G.dusk(sim) ? 'tarde' : 'dia', {corta: sim.sugar < G.nightcost(sim), larga: cfg.night >= 120});
        }
      }
    }
    var frac = fase === 'jugando' && !pausado && !(mem.ajustes.sinprisa && resto <= 0) ? Math.min(1, acc / 100) : 0;
    pintaHojas(time);
    pintaNubes(time, frac);
    pintaOrugas(time, frac);
    cielo(time);
    pintaRaiz(time);
    if (fase === 'jugando') {
      pintaInterfaz();
    }
    if (fase === 'jugando' && !pausado) {
      leccionPasada();
    }
    pintaMano(ahora);
    pintaLuci();
    if (ui.medidas) {
      ui.medidas.textContent = 'fps ' + Math.round(game.loop.actualFps) + (ligero ? ' (ligero)' : '') + ' · tic ' + sim.t + ' · día ' + sim.day + ' carril ' + sim.lane +
        ' · azúcar ' + sim.sugar + ' · gastado ' + sim.spent + ' · etapa ' + sim.stage + '\nurgencias ' + (sim.urgent || 0) + ' · hojas ' + G.alive(sim) +
        ' · raíz ' + sim.root + '/' + sim.water + ' · gestos ' + sim.stats.gestures + ' · comidas ' + sim.stats.eaten + ' caídas ' + sim.stats.fallen +
        ' · semilla ' + semilla + ' · dibujos ' + sc.children.length;
    }
  };

  // ---------------------------------------------------------------------------------------------- start and end

  var limpia = function() {
    var id;
    for (id in nubes) {
      nubes[id].img.destroy();
      nubes[id].hilo.destroy();
      nubes[id].sombra.destroy();
    }
    for (id in orugas) {
      orugas[id].img.destroy();
      orugas[id].seda.destroy();
      orugas[id].halo.destroy();
    }
    nubes = {};
    orugas = {};
    for (var i = 0; i < 9; i++) {
      var img = quitaHoja(i);
      if (img) {
        img.destroy();
      }
    }
    frutos.forEach(function(f) {
      if (f.img.scene) {
        f.img.destroy();
      }
      if (f.anillo.scene) {
        f.anillo.destroy();
      }
    });
    frutos = [];
    ui.globo.quita();
    O.rama.setVisible(false);
    O.ramaHojas.forEach(function(h) {
      h.destroy();
    });
    O.ramaHojas = [];
    O.embrollo.setPosition(EMB.x, EMB.y).setAlpha(1).setVisible(true);
    O.criatura.setPosition(A.PIE.x - 108, 566).setFlipX(false);
    sc.tweens.killAll();
    sc.time.removeAllEvents();
    // What was flying (motes, drops, sugar on its way) goes with its tween.
    sc.children.list.filter(function(o) {
      return o.tmp;
    }).forEach(function(o) {
      o.destroy();
    });
    ui.sube = null;
    ui.b.bellota.el.classList.remove('jg-subiendo');
    $('#rotulo').hidden = true;
    vivas = 0;
    enVuelo = 0;
    colaVoz = [];
    hablando = false;
    turno++;
    bocadillo.hidden = true;
    mano(null);
  };

  /** The card: the scene behind it shows the tree won, at rest. */
  var preparaTarjeta = function() {
    fase = 'tarjeta';
    cfg = G.LEVELS[nivel];
    scr = G.script(nivel, 1);
    sim = G.start(nivel, scr, {});
    limpia();
    // The card is by day: what was of the night goes.
    [O.noche, O.velo, O.veloSuelo, O.tarde, O.ojos].forEach(function(o) {
      o.setAlpha(0);
    });
    O.sol.setAlpha(1);
    sueltaNoche();
    ponArbol(4, false);
    O.raiz.setTexture('being.roble.raiz.4', F('being.roble.raiz.4', 0)).setScale(E('being.roble.raiz.4')).setCrop();
    O.agua.y = A.SUELO.agua[2];
    sim.stage = 4;
    sim.root = 4;
    for (var i = 0; i < 9; i++) {
      sim.leaves[i] = {born: i, prog: 0, stored: 0, bites: 0, wrap: 0, full: 0, wet: 1, lit: 1};
      creaHoja(i, false);
    }
    camara(5, 0);
    pintaHojas(0);
  };

  var tarjeta = function() {
    $('#hud').hidden = true;
    $('#hud').classList.remove('jg-mirando');
    sinAzucar = false;
    $('#final').hidden = true;
    $('#camino').hidden = true;
    $('#entrada').hidden = false;
    $('#esperar').hidden = true;
    S.musica(-1);
    pintaPiedras();
    preparaTarjeta();
    ponLugar(LUGAR[nivel]);
    // Won already: the way on first, and the play again only to better the mark.
    var sigue = $('#seguir-tarjeta');
    var jugar = $('#jugar');
    if (!sigue) {
      sigue = document.createElement('button');
      sigue.type = 'button';
      sigue.id = 'seguir-tarjeta';
      sigue.className = 'btn btn-main hh-jugar';
      sigue.addEventListener('click', function() {
        if (GO.onwon) {
          GO.onwon();
        }
      });
      jugar.parentNode.insertBefore(sigue, jugar);
    }
    sigue.textContent = nivel === 'sendero' ? WD('cruzar') : WD('subir');
    sigue.hidden = !ganadoAqui;
    jugar.classList.toggle('btn-main', !ganadoAqui);
    jugar.classList.toggle('hh-jugar', !ganadoAqui);
    jugar.classList.toggle('mg-mejorar', ganadoAqui);
    jugar.lastChild.textContent = WD(ganadoAqui ? 'mejorar' : 'jugar');
  };

  /** A play starts: the sound is opened with the touch, the place of the level comes, and then the play. */
  var empieza = function() {
    if (!S.abierto) {
      S.abre(listaSonido, listaVoces);
      S.abierto = true;
      aplicaAjustes();
    }
    S.toca('sound.choose');
    if (GO.bet && apuesta === null && !jugadas) {
      apuesta = -1;
      apostar(function() {
        ponLugar(LUGAR[nivel], empiezaYa);
      });
      return;
    }
    ponLugar(LUGAR[nivel], empiezaYa);
  };

  /** The bet of the stake (Sendero, before the first play): -1 while it is asked, then 0, 1 or 2. */
  var apuesta = null;
  /**
   * The druid drives a stake in at the level of the earth by the acorn, and asks: will the earth go down? Three
   * drawings (much, a little, it stays); the Embrollo bets his ball that the oak eats it all. Ten seconds, and the
   * end of the play goes back to the stake.
   *
   * @param {Function} luego
   */
  var apostar = function(luego) {
    var caja = $('#apuesta');
    var linea = X.T.estaca;
    $('#entrada').hidden = true;
    caja.innerHTML = '<div class="hh-velo"></div><div class="jg-apuesta"><p data-nombre="' + esc(GO.names.druida) + '">' +
      esc(X.T.sinpuente[1]) + '</p><ul>' + [0, 1, 2].map(function(k) {
      // The earth around the stake: as far down as the bet says, under the mark where it was driven in.
      return '<li><button type="button" class="btn jg-apuesta-' + k + '" data-apuesta="' + k + '"><i><b></b><img src="' +
        esc(U('arte/thing.estaca.webp') || '') + '" alt=""><s></s></i><span>' + esc(WD('apuesta' + k)) + '</span></button></li>';
    }).join('') + '</ul></div>';
    caja.hidden = false;
    var dicha = false;
    // First «no bridge», alone; then the question of the stake, with the three drawings to choose from.
    var opciones = caja.querySelector('ul');
    opciones.hidden = true;
    var pregunta = function() {
      if (cerrado || dicha || !opciones.hidden) {
        return;
      }
      caja.querySelector('p').textContent = linea[1];
      opciones.hidden = false;
      var first = caja.querySelector('[data-apuesta]');
      if (first) {
        first.focus();
      }
      S.voz(X.clave(linea[0], linea[1]), linea[1]);
    };
    S.voz(X.clave(X.T.sinpuente[0], X.T.sinpuente[1]), X.T.sinpuente[1]).then(pregunta);
    // A touch skips the line before the question.
    caja.addEventListener('click', pregunta);
    Array.prototype.forEach.call(caja.querySelectorAll('[data-apuesta]'), function(el) {
      el.addEventListener('click', function() {
        if (dicha) {
          return;
        }
        dicha = true;
        apuesta = parseInt(el.getAttribute('data-apuesta'), 10);
        el.classList.add('jg-elegida');
        if (GO.onbet) {
          GO.onbet(apuesta);
        }
        S.toca('sound.choose');
        var e = X.T.eapuesta;
        caja.querySelector('p').setAttribute('data-nombre', GO.names.embrollo);
        caja.querySelector('p').textContent = e[1];
        caja.querySelector('.jg-apuesta').classList.add('jg-embrollo');
        S.voz(X.clave(e[0], e[1]), e[1]).then(function() {
          if (!cerrado) {
            caja.hidden = true;
            luego();
          }
        });
      });
    });
  };

  var empiezaYa = function() {
    limpia();
    semilla = semillaDe(jugadas);
    vitorea = !!GO.cheers && !jugadas;
    cfg = G.LEVELS[nivel];
    scr = G.script(nivel, semilla);
    // The page of the storm cloud is only of Cumbre: it comes when Cumbre starts and goes with any other level.
    if (A.ATLAS) {
      if (nivel === 'cumbre') {
        A.cargaGrupo(sc, 'nubarron');
      } else {
        A.sueltaGrupo(sc, 'nubarron');
      }
    }
    // Sendero's nets: after two lost in a row the druid takes a nuisance away; the third time it cannot be lost.
    var ease = nivel === 'sendero' ? (mem.perdidas >= 3 ? 2 : mem.perdidas >= 2 ? 1 : 0) : 0;
    primera = nivel === 'sendero' && !mem.vistos.sed;
    sim = G.start(nivel, scr, {first: primera ? 1 : 0, ease: ease, steps: mem.ajustes.sinprisa ? 1 : 0});
    log = [];
    pend = [];
    acc = 0;
    resto = 0;
    dicho = {};
    vista = {};
    combo = 0;
    espera = primera && !mem.ajustes.sinprisa;
    bot = Q.get('bot') ? window.TesapeGrowBots.make(Q.get('bot'), semilla * 7919 + 13) : null;
    fase = 'jugando';
    pausado = false;
    mem.partidas++;
    guarda();
    $('#entrada').hidden = true;
    $('#final').hidden = true;
    $('#camino').hidden = true;
    $('#hud').hidden = false;
    $('#hud').classList.remove('jg-mirando');
    sinAzucar = false;
    $('#panel-ajustes').hidden = true;
    ui.tarroEl.hidden = primera;
    ponLuna(null);
    ui.tarroEl.classList.remove('jg-raya', 'jg-rotulada');
    $('#rotulo').hidden = true;
    ui.tarro.pon(sim.sugar, true);
    ['hoja', 'raiz', 'bellota'].forEach(function(k) {
      ui.b[k].el.hidden = true;
      ui.b[k].visto = '';
    });
    ui.huecos.forEach(function(h) {
      h.pon('vacia');
    });
    aplicaAjustes();
    O.agua.y = A.SUELO.agua[sim.water];
    O.otono.setAlpha(0);
    ponArbol(sim.stage, false);
    for (var i = 0; i < 9; i++) {
      if (sim.leaves[i]) {
        creaHoja(i, false);
      }
    }
    camara(sim.stage, 0);
    if (!menos) {
      O.criatura.play('k-idle');
      O.embrollo.play('e-idle');
    }
    ultimoToque = sc.time.now;
    ultimaAyuda = sc.time.now;
    S.bucle('ambiente', 'sound.ambient.claro', 0.35);
    suenaArroyo(0.5);
    fabricas = primera ? 0 : 1;
    if (nivel !== 'sendero') {
      // Arriving at a new place, once in a life: what is different here, in five words.
      sc.time.delayedCall(700, function() {
        if (fase === 'jugando') {
          aviso(nivel === 'ladera' ? 'llegaladera' : 'llegacumbre');
        }
      });
    }
    if (primera) {
      // Who is against you, first: the Embrollo on what is left of the bridge, with his lie. Then the first second
      // of always: one button, the hand that taps it, and five words.
      intro = true;
      var sigue = function() {
        intro = false;
        camara(sim.stage, 600);
        sc.time.delayedCall(menos ? 50 : 650, function() {
          // The hand taps the button: touching it is what works (and dragging it to the tree works too).
          mano(function() {
            var c = centro(ui.b.raiz.el);
            return {x: c.x, y: c.y - 22};
          });
          aviso('sed', {x: A.PIE.x - 40, y: A.PIE.y - 40});
        });
      };
      if (!menos) {
        sc.cameras.main.setZoom(1.5);
        sc.cameras.main.centerOn(EMB.x - 150, EMB.y + 40);
      }
      sc.time.delayedCall(300, function() {
        animaEmbrollo('rabia');
        S.toca('sound.branch', {vol: 0.5});
        decir('etierra', null, {espera: true, luego: sigue});
      });
    }
  };

  var fin = function(html, donde) {
    var f = donde || $('#final');
    f.innerHTML = html;
    f.hidden = false;
    Array.prototype.forEach.call(f.querySelectorAll('[data-hace]'), function(el) {
      el.addEventListener('click', function() {
        var k = el.getAttribute('data-hace');
        if (k === 'otra') {
          empieza();
        } else if ((k === 'sube' || k === 'seguir') && GO.onwon) {
          GO.onwon();
        } else if (k === 'sube') {
          // In the adventure, «Cruzar» and «Subir» go on along the path; here, back to the card with the next level chosen.
          nivel = NIVELES[Math.min(2, NIVELES.indexOf(nivel) + 1)];
          tarjeta();
        } else if (k === 'mejorar') {
          // This level again, at once (each level of the way is played in its own place).
          $('#camino').hidden = true;
          empieza();
        } else {
          tarjeta();
        }
      });
    });
  };

  var cierra = function() {
    fase = 'final';
    S.musica(-1);
    mano(null);
    $('#esperar').hidden = true;
    ponLuna(null);
    ui.tarroEl.classList.remove('jg-raya', 'jg-rotulada');
    var r = G.result(sim);
    r.log = G.pack(log);
    r.seed = semilla;
    r.steps = sim.steps;
    window.HOJA.resultado = r;
    // What the node will send as one event of the scene: {"n": …, "grow": {"v": 1, "level": …, "steps": 0, "log": …}}.
    window.HOJA.envio = {grow: {v: G.V, level: nivel, steps: sim.steps, log: r.log, seed: GO.seed, seal: GO.seal, notes: notas()}};
    jugadas++;
    if (GO.onplay) {
      GO.onplay(window.HOJA.envio);
    }
    return r;
  };

  var gana = function() {
    var r = cierra();
    ganadoAqui = true;
    // What was waiting to be said is of the play, not of its end.
    colaVoz = [];
    var antes = mem.ganado[nivel];
    mem.ganado[nivel] = antes ? Math.min(antes, r.day) : r.day;
    if (nivel === 'sendero') {
      mem.perdidas = 0;
    }
    guarda();
    var T0 = menos ? 0 : 1;
    // All the loose sugar flies to the jar by itself.
    for (var i = 0; i < 9; i++) {
      if (sim.leaves[i] && sim.leaves[i].stored && L[i]) {
        var m = grupo(i);
        vuela(m.x, m.y, sim.leaves[i].stored, 0);
        sim.sugar += sim.leaves[i].stored;
        sim.leaves[i].stored = 0;
      }
    }
    for (var id in nubes) {
      quitaNube(id, true);
    }
    for (var oid in orugas) {
      quitaOruga(oid, 1);
    }
    sim.clouds = [];
    sim.cats = [];
    sim.tod = Math.min(sim.tod, cfg.day - cfg.dusk - 1);
    // The end is by day: the Embrollo and the creature leave their night drawings.
    O.criatura.setOrigin(0.5, 0.906);
    if (!menos) {
      O.embrollo.play('e-idle');
      O.criatura.play('k-idle');
    }
    var later = function(ms, fn) {
      sc.time.delayedCall(ms * T0, fn);
    };
    later(500, function() {
      ponArbol(5, true);
      camara(5, 700);
      S.toca('sound.grow');
      S.toca('sound.sting.win', {vol: 0.7});
      for (var s = 0; s < 9; s++) {
        if (!sim.leaves[s]) {
          sim.leaves[s] = {born: 99, prog: 0, stored: 0, bites: 0, wrap: 0, full: 0, wet: 1, lit: 1};
          creaHoja(s, true);
        } else {
          sim.leaves[s].wet = 1;
          sim.leaves[s].lit = 1;
          sim.leaves[s].wrap = 0;
        }
      }
    });
    // The long branch reaches over the stream in three strokes: its three painted lengths, with leaves sprouting in a
    // row. It is the bridge, what Sendero gives; up the slope and on the crest the oak keeps its branch short.
    ui.globo.quita();
    (nivel === 'sendero' ? [1, 2, 3] : [1]).forEach(function(k) {
      later(550 + k * 1250, function() {
        var rx = A.PIE.x + A.RAMA.x;
        var ry = A.PIE.y + A.RAMA.y;
        if (k > 1) {
          var key = 'being.roble.5.rama.' + k;
          O.rama.setTexture(key, F(key, 0)).setScale(E(key)).setPosition(rx, ry).setVisible(true);
        }
        var had = O.ramaHojas.length;
        O.ramaHojas.forEach(function(h) {
          h.destroy();
        });
        O.ramaHojas = (A.RAMA.yemas[k] || []).map(function(y, i) {
          var ang = A.angulo(HOJA + 'viva', y[2]);
          var h = sc.add.image(rx + y[0], ry + y[1], HOJA + 'viva', ang.cuadros[0]).setOrigin(ang.anchor[0], ang.anchor[1]).setDepth(42).setScale(0.5);
          if (i >= had && !menos) {
            h.setScale(0.05);
            sc.tweens.add({targets: h, scale: 0.5, delay: (i - had) * 90, duration: 260, ease: 'Back.easeOut'});
            S.escala(i);
          }
          return h;
        });
        if (k === 1) {
          S.toca('sound.branch');
        }
        if (!menos) {
          sc.cameras.main.shake(120, 0.003);
        }
      });
    });
    // From here the end goes at the pace of its lines, so each thing is seen while it is spoken of.
    var botones = function() {
      if (fase !== 'final') {
        return;
      }
      // The bridge is crossed; the steps are climbed. The crest has no button here: its end is the whole way.
      // «Mejorar marca» apart and small, under the way on: the place is won already, whatever comes after.
      fin('<button type="button" class="btn btn-main" data-hace="sube"><svg viewBox="0 0 48 48" aria-hidden="true"><use href="#hh-cruzar"/></svg>' +
        (nivel === 'sendero' ? WD('cruzar') : WD('subir')) + '</button><div class="hh-fila"><button type="button" class="mg-mejorar" data-hace="mejorar">' +
        '<svg viewBox="0 0 48 48" aria-hidden="true"><use href="#hh-otra"/></svg>' + WD('mejorar') + '</button></div>');
      // On the path of the adventure the slope opens with the lantern: the invitation is said when its stone is touched
      // (by the place, before the game). After the slope, the crest is the next stone.
      if (nivel !== 'sendero') {
        decir('subecumbre', null, {espera: true});
      }
    };
    /** The slope gives steps of root: the roots hold its earth. They show, with the sound of roots, and she names them. */
    var escalones = function(luego) {
      // Their layer is only for this moment: it comes now (it is as big as the sky) and goes with the place.
      var capa = 'layer.' + lugar + '.escalones';
      var mio = turno;
      A.cargaClaves(sc, piezas, [capa], function() {
        if (mio === turno && piezas[capa] && sc.textures.exists(capa) && !O.escalones) {
          O.escalones = pieza(0, 0, capa).setOrigin(0).setDepth(6).setAlpha(0);
          tw({targets: O.escalones, alpha: 1, duration: 900, ease: 'Sine.easeOut'});
        }
      });
      [0, 280, 560].forEach(function(ms, i) {
        later(ms, function() {
          S.toca('sound.root', {rate: 1 + i * 0.12});
        });
      });
      if (!menos) {
        sc.cameras.main.shake(160, 0.003);
      }
      animaCriatura('celebrate');
      decir('escalones', null, {espera: true, luego: luego});
    };
    /** The crest gives the lookout: the camera goes up the oak and nears the tower, far away, and she points at it. */
    var mirador = function(luego) {
      var pt = puntosDe(lugar);
      var t = pt.torre;
      var cam = sc.cameras.main;
      // Near enough for the tower to take four tenths of the height of the view (its box, where the place gives it).
      var z = pt.caja ? Math.max(1.6, Math.min(2.6, 0.4 * H / (pt.caja[3] - pt.caja[1]))) : 2.3;
      var c = pt.caja ? [(pt.caja[0] + pt.caja[2]) / 2, (pt.caja[1] + pt.caja[3]) / 2] : [t[0], t[1] + 30];
      $('#hud').classList.add('jg-mirando');
      sinAzucar = true;
      if (!menos) {
        cam.pan(A.PIE.x + 20, A.PIE.y - A.ALTO[5] * 0.8, 1000, 'Sine.easeInOut', true);
        cam.zoomTo(1.5, 1000, 'Sine.easeInOut', true);
        later(1050, function() {
          cam.pan(c[0], c[1] + 26, 1400, 'Sine.easeInOut', true);
          cam.zoomTo(z, 1400, 'Sine.easeInOut', true);
        });
      }
      // She says it when the camera is there, under the tower and not over it.
      later(menos ? 0 : 2500, function() {
        S.toca('sound.sting.dawn', {vol: 0.5});
        decir('mirador', menos ? {x: t[0], y: t[1] + 40} : {x: t[0], y: t[1], fijo: [W / 2, 628]}, {espera: true, luego: function() {
          later(700, luego);
        }});
      });
    };
    var premio = function() {
      camara(5, 700);
      // Light, water and air, as three drawings, go into a leaf.
      var m = medio(6);
      [['fx.sol.motas', -120, -120, 2], ['fx.agua.cuenta', 0, 150, 3], ['fx.aire.soplo', 130, -60, 2]].forEach(function(t, k) {
        var o = pieza(m.x + t[1], m.y + t[2], t[0], 1).setOrigin(0.5).setDepth(94);
        var e0 = o.scaleX;
        o.setScale(e0 * t[3]);
        tw({targets: o, x: m.x, y: m.y, scale: e0, delay: 500 + k * 300, duration: 600, ease: 'Quad.easeIn', onComplete: function() {
          o.destroy();
          if (L[6]) {
            bote(L[6].img, 1.3, 120);
          }
          S.escala(k * 2);
        }});
      });
      decir(nivel === 'sendero' ? 'premiosendero' : nivel === 'ladera' ? 'premioladera' : 'premiocumbre', null, {espera: true, luego: function() {
        if (nivel === 'sendero' && !antes) {
          decir('fotosintesis', null, {espera: true, luego: botones});
        } else if (nivel === 'cumbre') {
          mirador(caminoHecho);
        } else {
          botones();
        }
      }});
    };
    var estaca = function() {
      // Down to the stake: the earth is still at the mark.
      if (!menos) {
        sc.cameras.main.pan(A.PIE.x - 50, 536, 700, 'Sine.easeInOut', true);
        sc.cameras.main.zoomTo(2, 700, 'Sine.easeInOut', true);
      }
      bote(O.estaca, 1.3, 200);
      if (apuesta === 2 && O.criatura) {
        animaCriatura('hop');
        tw({targets: O.criatura, y: O.criatura.y - 60, duration: 220, yoyo: true, repeat: 1, ease: 'Quad.easeOut'});
      }
      decir('tierra', {x: A.PIE.x - 70, y: 520}, {espera: true, luego: function() {
        decir('eestaca', {x: A.PIE.x + 160, y: 560}, {espera: true, luego: premio});
      }});
    };
    later(nivel === 'sendero' ? 5000 : 2600, function() {
      decir(nivel === 'sendero' ? 'ganasendero' : nivel === 'ladera' ? 'ganaladera' : 'ganacumbre', null, {espera: true, luego: function() {
        // The Embrollo frays and runs away rolling.
        animaEmbrollo('roll');
        tw({targets: O.embrollo, x: 1520, duration: 1500, ease: 'Quad.easeIn'});
        S.toca('sound.music.victory', {vol: 0.6});
        animaCriatura('hop');
        if (nivel === 'sendero') {
          // The creature crosses over the branch, and then the stake: the earth is still there (Sendero's bet).
          tw({targets: O.criatura, x: A.PIE.x + A.RAMA.x + 60, y: A.PIE.y + A.RAMA.y + 78, duration: 500, ease: 'Quad.easeOut', onComplete: function() {
            tw({targets: O.criatura, x: A.PIE.x + A.RAMA.x + 690, y: A.PIE.y + A.RAMA.y + 92, duration: 1400, ease: 'Sine.easeInOut', onComplete: function() {
              tw({targets: O.criatura, x: 1356, y: 520, duration: 300, ease: 'Bounce.easeOut'});
              animaCriatura('celebrate');
            }});
          }});
          decir('epierde', null, {espera: true, luego: estaca});
        } else if (nivel === 'ladera') {
          decir('epierde', null, {espera: true, luego: function() {
            escalones(premio);
          }});
        } else {
          decir('epierde', null, {espera: true, luego: premio});
        }
      }});
    });
  };

  /**
   * The end of the way, after the crest: the three things won on the way up, each with its level and its best mark
   * in days; three cards that turn over one by one with what was found out; and two buttons. In the adventure
   * «Seguir» goes on along the path; here it goes back to the card.
   */
  var CROMOS = [['azucar', ['arte/thing.sol.webp', 'interfaz/azucar.webp']], ['premioladera', ['interfaz/iconos/icon.grow.next.oruga.webp']],
    ['premiocumbre', ['interfaz/iconos/icon.grow.raiz.webp', 'interfaz/iconos/icon.grow.hoja.webp']]];
  var caminoHecho = function() {
    if (fase !== 'final') {
      return;
    }
    var premios = NIVELES.map(function(n) {
      // The bridge has its painted picture (the oak with its branch over the stream); the others, a cut of their place.
      var corte = n === 'sendero' && piezas['icon.grow.premio'] ? 'url("' + U('arte/' + piezas['icon.grow.premio'].file) + '") center / cover no-repeat' :
        recorte(LUGAR[n], 250) || recorte('arroyo', 250);
      return '<li' + (mem.ganado[n] ? '' : ' class="jg-sin"') + '><i style=\'background: ' + corte + '\'><svg viewBox="0 0 160 112" aria-hidden="true"><use href="#hh-piedra-' + n + '"/></svg></i>' +
        '<b>' + PREMIOS[n] + '</b><span>' + NOMBRES[n] + (mem.ganado[n] ? ' · ' + dias(mem.ganado[n]) : '') + '</span></li>';
    }).join('');
    var cromos = CROMOS.map(function(c) {
      return '<li class="jg-cromo"><div class="jg-dorso"><img src="' + U('interfaz/azucar-gris.webp') + '" alt=""></div><div class="jg-frente"><span>' + c[1].map(function(src) {
        return '<img' + (/thing\.sol/.test(src) ? ' class="jg-sol"' : /oruga/.test(src) ? ' class="jg-oruga"' : '') + ' src="' + U(src) + '" alt="">';
      }).join('') + '</span><p>' + X.T[c[0]][1] + '</p></div></li>';
    }).join('');
    fin('<div class="hh-velo"></div><div class="jg-camino"><h1>' + WD('arriba') + '</h1><ul class="jg-premios">' + premios + '</ul><ul class="jg-cromos">' + cromos + '</ul>' +
      '<div class="jg-camino-botones"><button type="button" class="btn btn-main hh-jugar" data-hace="seguir"><svg viewBox="0 0 48 48" aria-hidden="true"><use href="#hh-cruzar"/></svg>' + WD('seguir') + '</button>' +
      '<button type="button" class="btn jg-mejorar" data-hace="mejorar"><svg viewBox="0 0 48 48" aria-hidden="true"><use href="#hh-otra"/></svg>' + WD('mejorar') + '</button></div></div>', $('#camino'));
    S.toca('sound.sting.win', {vol: 0.5});
    // The three cards turn over one by one.
    Array.prototype.forEach.call(GO.root.querySelectorAll('.jg-cromo'), function(el, i) {
      setTimeout(function() {
        if (el.isConnected) {
          el.classList.add('jg-vuelto');
          S.escala(i * 2 + 2);
        }
      }, menos ? 0 : 1100 + i * 950);
    });
  };

  var pierde = function(cause, acorns) {
    cierra();
    if (nivel === 'sendero') {
      mem.perdidas++;
    }
    guarda();
    S.toca('sound.sting.lost', {vol: 0.7});
    // What was after the tree goes away: what is left to see is the tree.
    for (var id in nubes) {
      quitaNube(id, false);
    }
    for (var oid in orugas) {
      quitaOruga(oid, 0);
    }
    sim.clouds = [];
    sim.cats = [];
    ui.globo.quita();
    if (cause === 'autumn') {
      // The wood is yellow and the oak lets its leaves go.
      O.otono.setAlpha(1);
      for (var i = 0; i < 9; i++) {
        var a = L[i] ? yema(i).a : 'recta';
        var img = quitaHoja(i);
        if (img) {
          // Yellow and copper first, and then it lets go.
          var ang = A.angulo(HOJA + 'otono', a);
          img.setTexture(HOJA + 'otono', ang.cuadros[i % ang.cuadros.length]).setOrigin(ang.anchor[0], ang.anchor[1]);
          caeHoja(img, 500 + i * 140);
        }
      }
    }
    // The creature hugs the trunk.
    tw({targets: O.criatura, x: A.PIE.x - 30, duration: 500});
    var k = cause === 'autumn' ? 'otono' + acorns : cause === 'cats' ? 'pierdeorugas' : 'pierdeazucar';
    decir(k, null, {espera: true, luego: function() {
      decir(cause === 'cats' ? 'eganaorugas' : 'eganagrano', null, {espera: true, luego: function() {
        if (fase === 'final') {
          decir(cause === 'cats' ? 'otraorugas' : cause === 'sugar' ? 'otranoche' : (sim.stats.fallen > 1 ? 'otranoche' : 'otrahojas'), null, {espera: true});
        }
      }});
    }});
    // «Otra» is ready at two seconds, and beats.
    setTimeout(function() {
      if (fase === 'final' && ganadoAqui) {
        // A play to better the mark, lost: the place stays won, and the way goes on from here.
        fin('<p class="mg-ya hh-fila">' + esc(WD('ya')) + '</p><button type="button" class="btn btn-main" data-hace="sube"><svg viewBox="0 0 48 48" ' +
          'aria-hidden="true"><use href="#hh-cruzar"/></svg>' + (nivel === 'sendero' ? WD('cruzar') : WD('subir')) + '</button>' +
          '<button type="button" class="btn hh-otra-sec" data-hace="otra"><svg viewBox="0 0 48 48" aria-hidden="true"><use href="#hh-otra"/></svg>' +
          WD('otra') + '</button>');
      } else if (fase === 'final') {
        fin('<button type="button" class="btn hh-volver" data-hace="volver"><svg viewBox="0 0 48 48" aria-hidden="true"><use href="#hh-volver"/></svg>' + WD('volver') + '</button>' +
          '<button type="button" class="btn btn-main hh-late" data-hace="otra"><svg viewBox="0 0 48 48" aria-hidden="true"><use href="#hh-otra"/></svg>' + WD('otra') + '</button>');
      }
    }, 2000 / rapido);
  };

  var congelado = false;
  var congela = function(si) {
    congelado = si;
    pausado = si || !$('#pausa').hidden;
    if (si) {
      sc.tweens.pauseAll();
      sc.time.paused = true;
    } else if (!pausado) {
      sc.tweens.resumeAll();
      sc.time.paused = false;
      ultimoToque = sc.time.now;
    }
  };
  var pausa = function(si) {
    $('#pausa').hidden = !si;
    pausado = si || congelado;
    if (si) {
      sc.tweens.pauseAll();
      sc.time.paused = true;
    } else if (!pausado) {
      sc.tweens.resumeAll();
      sc.time.paused = false;
      ultimoToque = sc.time.now;
    }
  };

  // ---------------------------------------------------------------------------------------------- the keyboard

  /** What can be touched now, the urgent first: for the firefly of the arrow keys. */
  var tocables = function() {
    var out = [];
    var id, i;
    for (id in orugas) {
      out.push({a: ['o', +id], x: orugas[id].x, y: orugas[id].y});
    }
    for (id in nubes) {
      out.push({a: ['n', +id], x: nubes[id].x, y: nubes[id].y});
    }
    for (i = 0; i < 9; i++) {
      if (sim.leaves[i] && L[i] && sim.leaves[i].wrap) {
        out.push({a: ['e', i], x: medio(i).x, y: medio(i).y});
      }
    }
    for (i = 0; i < 9; i++) {
      if (sim.leaves[i] && L[i] && sim.leaves[i].stored) {
        out.push({a: ['c', i], x: grupo(i).x, y: grupo(i).y});
      }
    }
    return out;
  };
  var pintaLuci = function() {
    if (luci < 0 || fase !== 'jugando') {
      O.luci.setVisible(false);
      return;
    }
    var list = tocables();
    if (!list.length) {
      O.luci.setVisible(false);
      return;
    }
    luci = Math.min(luci, list.length - 1);
    O.luci.setVisible(true).setPosition(list[luci].x, list[luci].y).setAngle(menos ? 0 : sc.time.now / 20);
  };
  on(window, 'keydown', function(e) {
    // Escape pauses the play here; it does not leave the place (the moment listens to it too).
    if (e.key === 'Escape' && (fase === 'jugando' || !$('#pausa').hidden)) {
      e.stopPropagation();
      e.preventDefault();
      pausa($('#pausa').hidden);
    }
  }, true);
  on(window, 'keydown', function(e) {
    if (fase !== 'jugando' || e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }
    var k = e.key;
    GO.root.classList.add('con-teclado');
    if (k === '1' || k === '2' || k === '3') {
      var b = ui.b[['hoja', 'raiz', 'bellota'][+k - 1]];
      if (!b.el.hidden) {
        toque([b.code]);
      }
    } else if (k === ' ') {
      // The bar picks the leaf with most sugar.
      var best = -1;
      for (var i = 0; i < 9; i++) {
        if (sim.leaves[i] && sim.leaves[i].stored && (best < 0 || sim.leaves[i].stored > sim.leaves[best].stored)) {
          best = i;
        }
      }
      if (best >= 0) {
        toque(['c', best]);
      }
      e.preventDefault();
    } else if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowUp') {
      var n = tocables().length;
      if (n) {
        luci = luci < 0 ? 0 : (luci + (k === 'ArrowRight' || k === 'ArrowDown' ? 1 : n - 1)) % n;
      }
      e.preventDefault();
    } else if (k === 'Enter' && luci >= 0) {
      var list = tocables();
      if (list[luci]) {
        toque(list[luci].a);
      }
      e.preventDefault();
    } else if ((k === 'e' || k === 'E') && mem.ajustes.sinprisa) {
      toque(['w']);
    } else if (k === 'Escape') {
      return;
    }
  });

  // ---------------------------------------------------------------------------------------------- measures and tuning

  var montaAfinar = function() {
    var form = $('#afinar');
    form.hidden = false;
    var campos = ['make', 'fast', 'day', 'dusk', 'night', 'bite', 'helper', 'helperwait', 'cap', 'acorn', 'water'];
    var pinta = function() {
      form.innerHTML = campos.map(function(c) {
        return '<label for="af-' + c + '">' + c + '</label><input id="af-' + c + '" data-campo="' + c + '" value="' + JSON.stringify(G.LEVELS[nivel][c]).replace(/"/g, '') + '">';
      }).join('');
    };
    pinta();
    form.addEventListener('change', function(e) {
      var c = e.target.getAttribute('data-campo');
      try {
        G.LEVELS[nivel][c] = JSON.parse(e.target.value);
      } catch (err) {
        pinta();
      }
    });
    form.addEventListener('keydown', function(e) {
      e.stopPropagation();
    });
  };

  // ---------------------------------------------------------------------------------------------- for the tests

  /**
   * A sheet with every frame of every piece, drawn as the game draws it (pieza: its scale and its anchor), on a flat
   * ground: page n of as many as it takes. It is what is compared, frame by frame, between the loose pieces and the
   * atlases. Returns how many pages there are and what is on this one.
   */
  var hojaLamina = [];
  var lamina = function(n, only, nombres) {
    hojaLamina.forEach(function(o) {
      o.destroy();
    });
    hojaLamina = [];
    sc.cameras.main.setZoom(1).centerOn(W / 2, H / 2);
    $('#entrada').hidden = true;
    $('#hud').hidden = true;
    $('#volver').hidden = true;
    $('#ajustes').hidden = true;
    hojaLamina.push(sc.add.rectangle(W / 2, H / 2, W, H, 0x6f8f6a).setDepth(200));
    var keys = Object.keys(sc.textures.list).filter(function(k) {
      return /^(being|fx|spr|thing)\./.test(k) && !/^fx\.(velo|suave|ojos|luciernaga|gota|hoja\.mota$)/.test(k) && !/^atlas\./.test(k);
    }).filter(function(k) {
      return !only || only.indexOf(k) >= 0;
    }).sort();
    if (n < 0) {
      // Only the list of what there is.
      return {claves: keys};
    }
    var cells = [];
    keys.forEach(function(key) {
      var t = sc.textures.get(key);
      var names = t.getFrameNames().filter(function(f) {
        return typeof f === 'number' || /^\d+$/.test(f);
      }).map(Number).sort(function(a, b) {
        return a - b;
      });
      // The loose clouds have their frames by name: the list says which is each number.
      if (nombres && nombres[key]) {
        names = nombres[key];
      }
      (names.length ? names : [undefined]).forEach(function(f, i) {
        var fr = t.get(f);
        var e = /^being\.roble\.\d$/.test(key) ? A.CAJA[+key.slice(-1)][0] / fr.realWidth : /^spr\.figure\.druida/.test(key) ? 0.63 : E(key);
        // Big drawings are shown smaller, the same in both: what is compared is the picture.
        var k = Math.min(1, 300 / (fr.realWidth * e), 250 / (fr.realHeight * e));
        cells.push({key: key, f: f, i: i, e: e * k, w: Math.round(fr.realWidth * e * k), h: Math.round(fr.realHeight * e * k)});
      });
    });
    var pages = [[]];
    var x = 6;
    var y = 6;
    var row = 0;
    cells.forEach(function(c) {
      if (x + c.w > W - 6) {
        x = 6;
        y += row + 6;
        row = 0;
      }
      if (y + c.h > H - 6) {
        pages.push([]);
        x = 6;
        y = 6;
        row = 0;
      }
      c.x = x;
      c.y = y;
      x += c.w + 6;
      row = Math.max(row, c.h);
      pages[pages.length - 1].push(c);
    });
    (pages[n] || []).forEach(function(c) {
      hojaLamina.push(sc.add.image(c.x, c.y, c.key, c.f).setOrigin(0).setScale(c.e).setDepth(201));
    });
    return {paginas: pages.length, piezas: (pages[n] || []).map(function(c) {
      return [c.key + '#' + c.i, c.x, c.y, c.w, c.h];
    })};
  };

  window.HOJA = {
    listo: false,
    estado: function() {
      return {lugar: lugar, fondos: sc ? [O.dia, O.noche, O.tarde, O.otono, O.suelo].map(function(o) {
        return o.texture.key;
      }) : [], percha: [EMB.x, EMB.y], escalones: O.escalones ? O.escalones.alpha : -1, fase: fase, nivel: nivel, semilla: semilla, sim: sim, pausado: pausado, espera: espera, ligero: ligero, propias: provisional, faltan: A.FALTAN, maxVoces: S.maxVoces, dichas: S.dichas, cola: colaVoz.length,
        fps: game ? game.loop.actualFps : 0, hablando: hablando, bocadillo: bocadillo.hidden ? '' : bocadillo.querySelector('p').textContent,
        mano: !$('#mano').hidden, gesto: gesto ? gesto.tipo : '', dibujos: sc ? sc.children.length : 0};
    },
    /** Where each thing that can be touched is, in pixels of the page: for a player that only sees the screen. */
    puntos: function() {
      var m = marco.getBoundingClientRect();
      var k = m.width / W;
      var page = function(x, y) {
        var p = aEscena(x, y);
        return {x: m.left + p.x * k, y: m.top + p.y * k};
      };
      var out = {hojas: {}, azucar: {}, nubes: {}, orugas: {}};
      for (var i = 0; i < 9; i++) {
        if (sim.leaves[i] && L[i]) {
          out.hojas[i] = page(medio(i).x, medio(i).y - 20);
          if (L[i].g) {
            // The sugar of the leaf: its middle and its box, to check that nothing lies on anything.
            var g = L[i].g;
            out.azucar[i] = page(g.x, g.y);
            out.azucar[i].caja = [g.x - g.hw, g.y - g.hh, g.x + g.hw, g.y + g.hh];
            out.azucar[i].n = g.n;
            out.azucar[i].k = g.k;
            out.azucar[i].lleno = g.lleno;
          }
        }
      }
      var v = fase === 'jugando' ? vistaDe(vstage) : sc.cameras.main.worldView;
      out.estorbos = estorbos(sc.time.now, v, fase === 'jugando' ? v.zoom : sc.cameras.main.zoom);
      for (var id in nubes) {
        out.nubes[id] = page(nubes[id].x, nubes[id].y + nubes[id].h * 0.2 + nubes[id].largo - 16);
      }
      for (var oid in orugas) {
        out.orugas[oid] = page(orugas[oid].x, orugas[oid].y);
      }
      return out;
    },
    toque: function(a) {
      toque(a);
    },
    tiempo: function(k) {
      rapido = k;
    },
    /** The world stops at this tick (and goes on when another one is given): to look at the same moment twice. */
    alto: 0,
    /** What the textures take in the graphics card, in MB, and the list. */
    memoria: function() {
      return A.memoria(sc);
    },
    /** Brings what is of the night (or of a group of pages) now, for the sheets of frames. */
    trae: function(grupo, done) {
      if (grupo === 'noche') {
        A.cargaNoche(sc, function() {
          ponNoche();
          done();
        });
      } else if (A.ATLAS) {
        A.cargaGrupo(sc, grupo, done);
      } else {
        done();
      }
    },
    lamina: function(n, keys, nombres) {
      return lamina(n, keys, nombres);
    },
    /** An automatic player takes over (torpe, medio or fino), or leaves ('' ). */
    bot: function(kind) {
      bot = kind ? window.TesapeGrowBots.make(kind, semilla * 7919 + 13) : null;
    }
  };

  // ---------------------------------------------------------------------------------------------- go

  var json = function(url, fallback) {
    if (!url) {
      return Promise.resolve(fallback);
    }
    return fetch(url, {credentials: 'same-origin'}).then(function(r) {
      return r.ok ? r.json() : fallback;
    }).catch(function() {
      return fallback;
    });
  };
  var fonts = document.fonts ? Promise.race([
    Promise.all([document.fonts.load('700 26px "Cherry Swash"'), document.fonts.load('700 17px Lexend')]),
    new Promise(function(r) {
      setTimeout(r, 1500);
    })
  ]) : Promise.resolve();
  // The atlases: the index, and the JSON of every page it names.
  var atlas = json(U('arte/atlas/indice.json'), null).then(function(indice) {
    if (!indice || !indice.paginas) {
      return null;
    }
    return Promise.all(indice.paginas.map(function(p) {
      return json(U('arte/atlas/' + p.json), null);
    })).then(function(list) {
      var jsons = {};
      indice.paginas.forEach(function(p, i) {
        jsons[p.pagina] = list[i];
      });
      return list.every(Boolean) ? [indice, jsons] : null;
    });
  });
  /** What the engine had before the game: what the game loads goes with it. */
  var antes = {textures: {}, anims: {}};
  Promise.all([
    json(U('arte/piezas.json'), {}), json(U('arte/hojas.json'), {}), json(U('sonido/piezas.json'), []), json(U('voces/piezas.json'), []),
    // The sprite goes inside the layer (never hidden with display: none: Chrome would not paint its gradients).
    fetch(GO.base + 'interfaz.svg?v=' + (GO.version || 0), {credentials: 'same-origin'}).then(function(r) {
      return r.ok ? r.text() : '';
    }), fonts, json(U('arte/anim.roble.sitios.json'), null), json(U('arte/sitios.suelo.json'), null), atlas, json(U('arte/lugares.json'), {})
  ]).then(function(r) {
    if (cerrado) {
      return;
    }
    lugares = r[9] || {};
    // Only what the packs of the site bring: each piece loose, or in a page of the atlases.
    var enAtlas = r[8] ? r[8][0].claves || {} : {};
    piezas = {};
    Object.keys(r[0] || {}).forEach(function(k) {
      if (enAtlas[k] || U('arte/' + r[0][k].file)) {
        piezas[k] = r[0][k];
      }
    });
    AGUA0 = Object.assign({}, A.SUELO.agua);
    hojasDe = r[1] || {};
    listaSonido = (r[2] || []).filter(function(k) {
      return !!U('sonido/' + k + '.mp3');
    });
    listaVoces = (r[3] || []).filter(function(k) {
      return !!U('voces/' + k + '.mp3');
    });
    $('#sprite').innerHTML = r[4];
    if (r[8]) {
      // With the atlases, the places of the oak are the copy of the index, in pixels of its page.
      A.atlas(r[8][0], r[8][1]);
      var roble = r[8][0].sitios_roble && r[8][0].sitios_roble.datos;
      A.sitios(roble || r[6], r[7], roble ? 1 / r[8][0].claves['being.roble.1'].escala : 0.5);
    } else {
      A.sitios(r[6], r[7]);
    }
    if (piezas['icon.grow.premio']) {
      $('#premio').src = U('arte/' + piezas['icon.grow.premio'].file);
    }
    montaInterfaz();
    if (Q.get('medidas') === '1') {
      ui.medidas = $('#medidas');
      ui.medidas.hidden = false;
    }
    // The engine of the place, lent: a scene of its own, over the place, which sleeps meanwhile.
    game = GO.game;
    game.textures.getTextureKeys().forEach(function(k) {
      antes.textures[k] = true;
    });
    (game.anims.anims ? game.anims.anims.keys() : []).forEach(function(k) {
      antes.anims[k] = true;
    });
    game.scene.add('grow', {key: 'grow', preload: preload, create: create, update: update}, true);
    fit();
  });

  /**
   * The game is left: what it listens to, its sound, its scene and everything it loaded in the engine go; the engine
   * goes back to its place as it was.
   */
  var close = function() {
    if (cerrado) {
      return;
    }
    cerrado = true;
    turno++;
    fase = 'cerrado';
    offs.forEach(function(off) {
      off();
    });
    offs = [];
    try {
      S.cierra();
    } catch (e) {
      // It had not opened.
    }
    if (game) {
      try {
        game.scene.remove('grow');
      } catch (e) {
        // Not added yet.
      }
      var tm = {textures: game.textures};
      if (A.ATLAS) {
        (A.ATLAS.indice.paginas || []).forEach(function(p) {
          A.sueltaGrupo(tm, p.grupo);
        });
      }
      game.textures.getTextureKeys().forEach(function(k) {
        if (!antes.textures[k] && k !== '__DEFAULT' && k !== '__MISSING' && k !== '__WHITE' && k !== '__NORMAL') {
          game.textures.remove(k);
        }
      });
      (game.anims.anims ? game.anims.anims.keys() : []).forEach(function(k) {
        if (!antes.anims[k]) {
          game.anims.remove(k);
        }
      });
    }
    if (window.HOJA === pruebas) {
      window.HOJA = null;
    }
    GO.root.innerHTML = '';
  };
  /** What the tests of the browser read and touch while the game is open (window.HOJA). */
  var pruebas = window.HOJA;
  return {close: close, fit: fit};
  };
})();
