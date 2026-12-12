/**
 * «Cinco mudas», the caterpillar of a monarch eats, moults five times and hangs its chrysalis before the days run out:
 * the game of a node `molt` of a scene, played in the moment of its place (app/molt.js opens it). This file draws and
 * listens; the rules are in moltsim.js, which the server plays again.
 *
 * - The engine is the place's, lent: the game is a scene of its own in it, at 1440 × 810, and goes with what it loaded
 *   when it closes.
 * - Its pictures and sounds come from the art packs of the site by their key (GO.url); its words, from the language
 *   strings; what the student's character remembers of it, from the server (each game takes its notes back).
 * - Each game ended goes out as one event of the scene, with the seed the server gave and its seal: the server says
 *   whether it was won. The first time a place is won, the bet on what comes out of the chrysalis goes with it.
 * - The world goes by the clock in steps of a twentieth of a second (MoltSim.step); Phaser draws as often as it can.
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
   *     (fn(left, top, width, height): where the canvas of the engine goes), base (the address of app/molt/), level,
   *     seed and seal (given by the server), memory (of the character), presented, names (druida, embrollo), text
   *     (fn(key, a)), texts (the lines), url (fn(key): a piece of the art packs), three (fn: three.js), still, muted,
   *     params (of the tests), onplay(event), onwon(), onleave().
   * @return {Object} close()
   */
  window.TesapeMoltGame = function(GO) {
  var M = window.MoltSim;
  var T = GO.texts.T;
  var Q = {get: function(k) {
    var v = (GO.params || {})[k];
    return v === undefined || v === null ? null : String(v);
  }};
  var U = GO.url;
  var WD = GO.text;
  var Sonido = window.TesapeMoltSound;
  var Kapo = window.TesapeFlyKapo;
  Sonido.url = U;
  var LANG = document.documentElement.lang || 'es';
  var W = 1440, H = 810, STEPMS = 1000 / M.TPS;
  var RAPIDO = parseFloat(Q.get('rapido') || '1') || 1;
  var BOT = Q.get('bot') || '';
  var NIVELES = ['algodoncillo', 'avispas', 'cambiadas'];
  var NOMBRES = {algodoncillo: WD('algodoncillo'), avispas: WD('avispas'), cambiadas: WD('cambiadas')};
  var ICONOS = {algodoncillo: 'cm-hoja', avispas: 'cm-avispa', cambiadas: 'cm-cambiada'};
  // The caterpillar of each skin: length and radius of a segment, in pixels, and how many segments.
  var LARGO = [60, 74, 90, 107, 125], RADIO = [6, 7.5, 9.5, 12, 14], SEGS = [6, 7, 8, 9, 10];
  // The record's goal of each place: before this day (a real monarch takes about two weeks).
  var META = {algodoncillo: 12, avispas: 14, cambiadas: 13};
  var NARIZ = [178, 690];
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

  // What the character remembers (from the server): places won and their best day, lines already said, lost games in a
  // row on each place, settings and the bet on the chrysalis. It goes back with each game (notas): the device keeps
  // nothing. A place never won nor lost is played the first time, as the server decides.
  var M0 = GO.memory || {};
  var mem = {ganado: {}, dicho: {}, derrotas: Object.assign({}, M0.loss || {}), jugado: {}, apuesta: M0.bet || '',
    acierto: M0.bet === 'mariposa' ? 1 : 0,
    ajustes: {sinprisa: GO.calm && GO.calm() !== null ? !!GO.calm() : !!(M0.set || {}).calm, menos: !!(M0.set || {}).less, sonido: !(M0.set || {}).mute && !GO.muted}};
  Object.keys(M0.won || {}).forEach(function(l) {
    mem.ganado[l] = M0.won[l];
    mem.jugado[l] = 1;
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
    var n = {seen: Object.keys(mem.dicho), set: {calm: !!mem.ajustes.sinprisa, less: !!mem.ajustes.menos,
      mute: !mem.ajustes.sonido}};
    if (mem.apuesta) {
      n.bet = mem.apuesta;
    }
    return n;
  }
  /** The games of this node so far: the k-th has its own seed, the same the server gives it. */
  var jugadas = 0;
  /** A play won since the game opened: the node can go on from any card, whatever is played after it. */
  var ganadoAqui = false;
  var semillaDe = function(k) {
    return ((GO.seed + k * 104729) & 0x7fffffff) || 1;
  };

  // ---------- The frame: the scene and its interface, over the canvas of the engine ----------
  var icono = function(id) {
    return '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
  };
  var interruptor = function(k, label) {
    return '<button type="button" class="btn jg-interruptor" data-ajuste="' + k + '" aria-pressed="false"><span>' +
      esc(label) + '</span><i></i></button>';
  };
  var opcion = function(k, label) {
    return '<button type="button" class="cm-opcion" data-apuesta="' + k + '"><img src="' +
      esc(U('icon.mudas.apuesta.' + k)) + '" alt="" width="200" height="200"><span>' + esc(label) + '</span></button>';
  };
  GO.root.innerHTML = '<div id="sprite"></div><div id="marco"><div class="ao-escena" id="escena">' +
    '<canvas id="kapo" width="300" height="240" aria-hidden="true"></canvas>' +
    '<div class="ao-hud" id="hud" hidden><div class="ao-cena cm-pieles" id="pieles" aria-label="' +
    esc(WD('pieles_label')) + '"></div><div class="ao-noche cm-dias" id="dias" aria-label="' + esc(WD('dias_label')) +
    '"><svg class="ao-luna"><use href="#cm-sol"/></svg><i id="dias-barra"></i><svg class="ao-sol"><use href="#cm-crisalida"/>' +
    '</svg><span id="dias-texto"></span></div>' +
    '<button type="button" class="ao-nariz" id="nariz" hidden>' + icono('cm-nariz') + '<span>' + esc(WD('oler')) +
    '</span><kbd>O</kbd><b id="nariz-aro"></b></button>' +
    '<div class="ao-pasos" id="pasos" hidden><span class="ao-pista">' + esc(WD('pista_toca')) + '<br>' +
    esc(WD('pista_dias')) + '</span><button type="button" class="btn btn-main ao-grita" id="quieta">' + icono('cm-quieta') +
    esc(WD('quieta')) + '<kbd>' + esc(WD('espacio')) + '</kbd></button></div></div>' +
    '<button type="button" class="btn jg-esquina" id="volver">' + icono('cm-volver') + '<span>' + esc(WD('volver')) +
    '</span></button>' +
    '<button type="button" class="btn jg-esquina" id="pausa" aria-pressed="false">' + icono('cm-quieta') + '<span>' +
    esc(WD('pausa')) + '</span></button>' +
    '<button type="button" class="btn jg-esquina" id="ajustes" aria-expanded="false" aria-controls="panel-ajustes"><span>' +
    esc(WD('ajustes')) + '</span></button>' +
    '<div class="ao-entrada cm-en-pausa" id="en-pausa" hidden><div class="ao-tarjeta"><h2>' + esc(WD('en_pausa')) +
    '</h2><button type="button" class="btn btn-main ao-jugar" id="seguir-pausa">' + icono('cm-jugar') + esc(WD('seguir')) +
    '</button></div></div>' +
    '<div id="panel-ajustes" hidden>' + interruptor('sinprisa', WD('sinprisa')) +
    interruptor('menos', WD('menos_movimiento')) + interruptor('sonido', WD('sonido')) + '</div>' +
    '<div id="bocadillo" hidden><i></i><div><b class="quien"></b><p></p></div></div>' +
    '<div id="mano" hidden><i></i><img src="' + esc(GO.base + 'mano.svg') + '" alt=""><span></span></div>' +
    '<div id="gira"><p>' + esc(WD('gira')) + '</p></div>' +
    '<div class="ao-entrada" id="entrada"><div class="ao-tarjeta"><div class="ao-premio cm-portada" id="portada"><img src="' +
    esc(U('ui.molt.portada')) + '" alt="" width="200" height="160"></div><h1>' + esc(WD('tarjeta_1')) + '<br>' +
    esc(WD('tarjeta_2')) + '</h1><ul class="ao-piedras" id="piedras" aria-label="' + esc(WD('nivel')) + '"></ul>' +
    '<button type="button" class="btn btn-main ao-jugar" id="jugar">' + icono('cm-jugar') + esc(WD('jugar')) +
    '</button></div></div>' +
    '<div class="ao-entrada cm-apuesta" id="apuesta" hidden><div class="ao-tarjeta"><h2>' + esc(WD('apuesta')) +
    '</h2><div class="cm-opciones">' + opcion('oruga', WD('ap_oruga')) + opcion('mariposa', WD('ap_mariposa')) +
    opcion('nada', WD('ap_nada')) + '</div></div></div>' +
    '<div class="ao-entrada" id="final" hidden></div><pre id="medidas" hidden></pre></div></div>';
  // The pictures the styles name, from the art packs.
  [['--molt-portrait-druida', 'portrait.druida-mayor'], ['--molt-cara-embrollo', 'ui.fly.cara-embrollo']].forEach(function(v) {
    var u = U(v[1]);
    GO.root.style.setProperty(v[0], u ? 'url("' + u + '")' : 'none');
  });
  GO.root.classList.toggle('menos', !!mem.ajustes.menos);

  var $ = function(id) {
    return GO.root.querySelector('#' + id);
  };
  var nivel = GO.level || 'algodoncillo';
  if (NIVELES.indexOf(nivel) < 0) {
    nivel = 'algodoncillo';
  }
  var juego = null;
  var CM = window.CM = {listo: false, juego: null, resultado: null, rapido: 0, envio: null,
    // For the tests: the size the painted scene is drawn at, and the box the touches are measured against.
    fondo: function() {
      return imgFondo && imgFondo.visible ? [imgFondo.displayWidth, imgFondo.displayHeight] : null;
    },
    caja: function() {
      var r = $('escena').getBoundingClientRect();
      return [r.left, r.top, r.width, r.height];
    }};

  // ---------- The game scales the scene whole; the bands of a screen taller than 16:9 carry on the garden ----------
  function escala() {
    var r = GO.host.getBoundingClientRect();
    var k = Math.min(r.width / W, r.height / H) || 1;
    var w = Math.round(W * k), h = Math.round(H * k);
    var left = Math.round((r.width - w) / 2), top = Math.round((r.height - h) / 2);
    GO.root.style.setProperty('--k', k);
    GO.host.style.background = 'linear-gradient(180deg, #bfe3f2 0 50%, #7a5a36 50% 100%)';
    if (GO.place) {
      GO.place(left, top, w, h);
    }
  }
  on(window, 'resize', escala);
  escala();

  // ---------- Lines: each said once in the life of the player, unless «siempre» ----------
  var bocadilloHasta = 0;
  function di(clave, siempre, abajo) {
    var l = T[clave];
    if (Q.get('callado') || !l || (!siempre && mem.dicho[clave])) {
      return false;
    }
    mem.dicho[clave] = 1;
    guarda();
    var b = $('bocadillo');
    voz(l);
    if (!$('final').hidden) {
      return true;
    }
    b.classList.toggle('embrollo', l.who === 'embrollo');
    // The bubble never hides what it talks about: with the caterpillar (or its chrysalis) up high, it goes down.
    if (juego && !abajo) {
      var arriba = M.idiv(juego.s.y, M.SUB) < 300 || juego.s.chry > 0 || (juego.s.full && juego.s.inst === 4);
      abajo = arriba;
    }
    b.classList.toggle('abajo', !!abajo);
    b.querySelector('.quien').textContent = l.who === 'embrollo' ? GO.names.embrollo : GO.names.druida;
    b.querySelector('p').textContent = l.t;
    b.hidden = false;
    bocadilloHasta = performance.now() + 1600 + l.t.length * 60;
    return true;
  }
  // ---------- Voices: voice.say.<who>.<FNV-1a of the text>, from the packs; in another language, read ----------
  var sonando = null, cola = [];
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
    m.classList.toggle('arrastra', modo === 'arrastra');
  }

  // ---------- The card: the three places ----------
  function abierto(l) {
    // In the adventure, each level is its own place on the path: the card plays the level of the node.
    return l === GO.level || !!Q.get('abre');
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
      b.innerHTML = '<svg class="cm-icono" aria-hidden="true"><use href="#' + ICONOS[l] + '"/></svg>' +
        (b.disabled ? '<svg class="ao-cerrada" aria-hidden="true"><use href="#cm-candado"/></svg>' : '') +
        '<span>' + esc(NOMBRES[l]) + '</span>' +
        (mem.ganado[l] ? '<span class="ao-marca">' + (mem.ganado[l] <= META[l] ? '★ ' : '') +
          esc(WD('record_dia', mem.ganado[l])) + '</span>' :
          (abierto(l) ? '<span class="ao-marca">' + esc(WD('meta_antes', META[l])) + '</span>' : ''));
      b.onclick = function() {
        if (!abierto(l)) {
          return;
        }
        nivel = l;
        tarjeta();
      };
      li.appendChild(b);
      ul.appendChild(li);
    });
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
    $('apuesta').hidden = true;
    $('hud').hidden = true;
    $('bocadillo').hidden = true;
    mano(null);
    Sonido.musica(null);
  }

  // ---------- Phaser: one scene; the backdrop drawn once a place, and four Graphics redrawn each frame ----------
  var scene = null, gFondo = null, gB = null, gC = null, gF = null, fondoDe = null;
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
    game.scene.add('molt', {key: 'molt', preload: carga, create: crea, update: actualiza}, true);
    escala();
  });
  var rotulos = [];
    var PZ = null, imgFondo = null, imgDelante = null, imgHojas = [], imgRamitas = [], imgGrandes = [], gH = null, fondoArteDe = null;
  var ORU = null, ACRI = null, AMON = null, AVUE = null, AAVI = null;
  var imgPieles = [], imgCri = null, imgOruga = [], imgAvispa = null, imgAviso = null, imgVuela = null;
  function carga() {
    // The creatures, drawn at double size and used at 0.5, each by its ancla (anim.molt.oruga and their anim.*).
    this.load.json('molt.oruga', U('anim.molt.oruga'));
    this.load.json('molt.anim.cri', U('anim.spr.mudas.crisalida'));
    this.load.json('molt.anim.mon', U('anim.spr.mudas.monarca'));
    this.load.json('molt.anim.vue', U('anim.spr.mudas.monarca.vuela'));
    this.load.json('molt.anim.avi', U('anim.spr.mudas.avispa'));
    this.load.spritesheet('molt.cabeza', U('spr.mudas.oruga.cabeza'), {frameWidth: 140, frameHeight: 108});
    this.load.image('molt.segmento', U('spr.mudas.oruga.segmento'));
    this.load.image('molt.cola', U('spr.mudas.oruga.cola'));
    this.load.image('molt.piel', U('thing.mudas.piel'));
    this.load.spritesheet('molt.cri', U('spr.mudas.crisalida'), {frameWidth: 144, frameHeight: 168});
    this.load.spritesheet('molt.mon', U('spr.mudas.monarca'), {frameWidth: 168, frameHeight: 296});
    this.load.spritesheet('molt.vue', U('spr.mudas.monarca.vuela'), {frameWidth: 304, frameHeight: 216});
    this.load.spritesheet('molt.avi', U('spr.mudas.avispa'), {frameWidth: 168, frameHeight: 112});
    // The plant (anim.molt.piezas): the leaves and their states, the leaves of other plants, the big leaves that hide
    // and the twigs. The scenes, each 2880 × 1620, come when their place is played (asegura).
    this.load.json('molt.piezas', U('anim.molt.piezas'));
    ['hoja', 'hoja.1', 'hoja.2', 'hoja.3', 'otra.1', 'otra.1.mordida', 'otra.2', 'otra.2.mordida', 'hoja.grande.1',
      'hoja.grande.2', 'hoja.grande.3', 'ramita.1', 'ramita.2'].forEach(function(k) {
      this.load.image('molt.thing.mudas.' + k, U('thing.mudas.' + k));
    }, this);
  }
  function crea() {
    scene = this;
    ORU = this.cache.json.get('molt.oruga').piezas;
    ACRI = this.cache.json.get('molt.anim.cri');
    AMON = this.cache.json.get('molt.anim.mon');
    AVUE = this.cache.json.get('molt.anim.vue');
    AAVI = this.cache.json.get('molt.anim.avi');
    // The order of drawing, from the bottom: the backdrop, the leaves and twigs, the shed skins, the chrysalis, the
    // caterpillar (tail, four segments, head: the head on top), the big leaves that hide, the wasp, the juice, the
    // butterfly that flies away and the words.
    PZ = this.cache.json.get('molt.piezas').piezas;
    gFondo = this.add.graphics();
    imgFondo = this.add.image(0, 0, '__WHITE').setOrigin(0, 0).setScale(0.5).setVisible(false);
    gB = this.add.graphics();
    var i;
    for (i = 0; i < 9; i++) {
      imgHojas.push(this.add.image(0, 0, 'molt.thing.mudas.hoja').setVisible(false).setScale(0.5));
    }
    for (i = 0; i < 2; i++) {
      var rz = PZ['thing.mudas.ramita.' + (i + 1)];
      imgRamitas.push(this.add.image(0, 0, 'molt.thing.mudas.ramita.' + (i + 1)).setVisible(false).setScale(0.5)
        .setOrigin(rz.ancla[0] / rz.size[0], rz.ancla[1] / rz.size[1]));
    }
    gH = this.add.graphics();
    for (i = 0; i < 6; i++) {
      imgPieles.push(this.add.image(0, 0, 'molt.piel').setVisible(false).setOrigin(0.5, 0.5));
    }
    imgCri = this.add.image(0, 0, 'molt.cri', 0).setVisible(false).setOrigin(ACRI.ancla[0] / ACRI.frame[0], ACRI.ancla[1] / ACRI.frame[1]);
    var cola = ORU['spr.mudas.oruga.cola'], seg = ORU['spr.mudas.oruga.segmento'], cab = ORU['spr.mudas.oruga.cabeza'];
    imgOruga.push(this.add.image(0, 0, 'molt.cola').setVisible(false).setOrigin(cola.ancla[0] / cola.frame[0], cola.ancla[1] / cola.frame[1]));
    for (i = 0; i < 4; i++) {
      imgOruga.push(this.add.image(0, 0, 'molt.segmento').setVisible(false).setOrigin(seg.ancla[0] / seg.frame[0], seg.ancla[1] / seg.frame[1]));
    }
    imgOruga.push(this.add.image(0, 0, 'molt.cabeza', 0).setVisible(false).setOrigin(cab.ancla[0] / cab.frame[0], cab.ancla[1] / cab.frame[1]));
    imgDelante = this.add.image(0, 0, '__WHITE').setOrigin(0, 0).setScale(0.5).setVisible(false);
    for (i = 0; i < 3; i++) {
      imgGrandes.push(this.add.image(0, 0, 'molt.thing.mudas.hoja.grande.' + (i + 1)).setVisible(false).setScale(0.5));
    }
    gC = this.add.graphics();
    imgAviso = this.add.image(0, 0, 'molt.avi', 0).setVisible(false).setScale(0.6).setOrigin(AAVI.ancla[0] / AAVI.frame[0], AAVI.ancla[1] / AAVI.frame[1]);
    imgAvispa = this.add.image(0, 0, 'molt.avi', 0).setVisible(false).setScale(0.6).setOrigin(AAVI.ancla[0] / AAVI.frame[0], AAVI.ancla[1] / AAVI.frame[1]);
    gF = this.add.graphics();
    imgVuela = this.add.image(0, 0, 'molt.vue', 0).setVisible(false).setScale(0.5).setOrigin(AVUE.ancla[0] / AVUE.frame[0], AVUE.ancla[1] / AVUE.frame[1]);
    for (var r = 0; r < 4; r++) {
      rotulos.push(this.add.text(0, 0, '', {fontFamily: 'Lexend, sans-serif', fontSize: '34px', fontStyle: '700',
        color: '#ffffff', stroke: '#1d1410', strokeThickness: 7}).setOrigin(0.5, 0.5).setVisible(false));
    }
    // The child's own creature: its branch (fur, feathers or scales) and its colour, as the places draw it.
    var mio = GO.pet || {};
    Kapo.arranca($('kapo'), U('mdl.creature.2.' + (mio.coat || 'fur')) || U('mdl.creature.2.fur'), GO.three);
    $('kapo').style.filter = mio.filter && mio.filter !== 'none' ? mio.filter : '';
    CM.listo = true;
    fondo(nivel);
    if (Q.get('jugar')) {
      empieza();
    } else {
      tarjeta();
    }
  }

  // A soft random of its own for what is only drawn (never the simulator's).
  function hash(n) {
    n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
    n ^= n >>> 13;
    n = Math.imul(n, 0xc2b2ae35);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  // The milkweed thicket by day: sky, far foliage, stems, pink umbels, the ground strip. Each place its touch: the
  // wasps' paper nest far in a corner, the Embrollo's lilac threads.
  // The painted scene and its strip in front, for the place being played; the other places' are let go.
  function asegura(lv, n) {
    // «Jugar» touched before the game's scene exists (a slow device): its art is asked for once it does (it stopped the
    // game for good, with an error, under a busy processor).
    if (!scene) {
      if ((n | 0) < 300) {
        setTimeout(function() {
          asegura(lv, (n | 0) + 1);
        }, 100);
      }
      return;
    }
    var claves = ['scene.mudas.' + lv, 'layer.mudas.' + lv + '.delante'];
    var listo = function() {
      if (fondoArteDe === lv) {
        return;
      }
      fondoArteDe = lv;
      imgFondo.setTexture('molt.' + claves[0]).setDisplaySize(W, H).setVisible(true);
      imgDelante.setTexture('molt.' + claves[1]).setVisible(true);
      NIVELES.forEach(function(otro) {
        if (otro !== lv) {
          ['scene.mudas.' + otro, 'layer.mudas.' + otro + '.delante'].forEach(function(k) {
            if (scene.textures.exists('molt.' + k)) {
              scene.textures.remove('molt.' + k);
            }
          });
        }
      });
    };
    if (claves.every(function(k) {
      return scene.textures.exists('molt.' + k);
    })) {
      listo();
      return;
    }
    imgFondo.setVisible(false);
    imgDelante.setVisible(false);
    fondoArteDe = null;
    claves.forEach(function(k) {
      scene.load.image('molt.' + k, U(k));
    });
    scene.load.once('complete', listo);
    scene.load.start();
  }
  function fondo(lv) {
    // Before the scene is made (a game started at once) there is nothing to draw on: its create() draws it.
    if (!scene || !imgFondo) {
      return;
    }
    asegura(lv);
    if (fondoDe === lv) {
      return;
    }
    fondoDe = lv;
    var g = gFondo, i;
    g.clear();
    g.fillGradientStyle(0xbfe3f2, 0xbfe3f2, 0xd9efc8, 0xd9efc8, 1);
    g.fillRect(0, 0, W, H);
    for (i = 0; i < 46; i++) {
      var x = hash(i * 7 + 1) * W, y = 120 + hash(i * 7 + 2) * 560, r = 70 + hash(i * 7 + 3) * 110;
      g.fillStyle([0x9fcf8a, 0x8cc47a, 0xaad79a][i % 3], 0.5);
      g.fillEllipse(x, y, r * 1.6, r);
    }
    g.lineStyle(10, 0x6f9a52, 0.55);
    for (i = 0; i < 9; i++) {
      var sx = 90 + i * 160 + hash(i + 50) * 60;
      g.beginPath();
      g.moveTo(sx, 720);
      g.lineTo(sx + (hash(i + 60) - 0.5) * 120, 90 + hash(i + 70) * 120);
      g.strokePath();
    }
    for (i = 0; i < 9; i++) {
      var ux = 120 + i * 150 + hash(i + 80) * 80, uy = 80 + hash(i + 90) * 60;
      for (var k = 0; k < 14; k++) {
        var an = k / 14 * Math.PI * 2;
        g.fillStyle(k % 2 ? 0xf2a6c4 : 0xe684aa, 0.8);
        g.fillCircle(ux + Math.cos(an) * 16, uy + Math.sin(an) * 9, 6);
      }
    }
    if (lv === 'avispas') {
      g.fillStyle(0xcdc4b4, 1);
      g.fillEllipse(1392, 330, 80, 110);
      g.lineStyle(2, 0x8d8270, 0.8);
      for (i = 0; i < 4; i++) {
        g.strokeEllipse(1392, 336 + i * 5, 60 - i * 12, 90 - i * 18);
      }
      g.lineStyle(4, 0x6b4a2a, 1);
      g.lineBetween(1392, 276, 1420, 230);
    }
    if (lv === 'cambiadas') {
      g.lineStyle(5, 0xb48cff, 0.45);
      for (i = 0; i < 7; i++) {
        g.beginPath();
        var y0 = 100 + i * 80;
        g.moveTo(0, y0);
        for (var xx = 0; xx <= W; xx += 60) {
          g.lineTo(xx, y0 + Math.sin(xx / 90 + i) * 40);
        }
        g.strokePath();
      }
    }
    g.fillStyle(0x7a5a36, 1);
    g.fillRect(0, 700, W, 110);
    g.fillStyle(0x5f8d3e, 1);
    for (i = 0; i < 90; i++) {
      var gx = i * 16 + hash(i + 200) * 10;
      g.fillTriangle(gx, 712, gx + 8, 676 - hash(i + 300) * 30, gx + 16, 712);
    }
  }

  // ---------- A game ----------
  // A play asked for before the game's scene exists (a slow device, a busy processor) starts once it does: only once,
  // however many times «Jugar» is touched meanwhile.
  var esperaEscena = false;
  function empieza() {
    if (!scene) {
      if (!esperaEscena) {
        esperaEscena = true;
        var intentos = 0;
        var espera = function() {
          if (scene) {
            esperaEscena = false;
            empieza();
          } else if (++intentos < 300) {
            setTimeout(espera, 100);
          } else {
            esperaEscena = false;
          }
        };
        setTimeout(espera, 100);
      }
      return;
    }
    Sonido.arranca();
    Sonido.activo(mem.ajustes.sonido);
    var seed = semillaDe(jugadas);
    var opts = {first: mem.jugado[nivel] || jugadas ? 0 : 1, ease: Math.min(2, mem.derrotas[nivel] || 0),
      steps: mem.ajustes.sinprisa ? 1 : 0};
    var c = M.course(nivel, seed);
    var s = M.start(nivel, c, opts);
    fondo(nivel);
    var hx = M.idiv(s.x, M.SUB), hy = M.idiv(s.y, M.SUB), tr = [];
    for (var i = 0; i < 40; i++) {
      tr.push([hx - i * 4, hy]);
    }
    juego = CM.juego = {
      s: s, c: c, seed: seed, opts: opts, log: [], cola: [], acc: 0, ultimo: performance.now(),
      empezado: !!opts.steps || !!BOT, pausa: false, prev: {x: s.x, y: s.y}, fx: [], objetivo: null, ultimaM: -9,
      bot: BOT ? window.MoltBots.make(BOT, seed * 7919 + 13) : null, teclas: {}, rastro: tr, b0: {}, pieles: [],
      prevW: null, comio: -99, mira: 0, revela: null
    };
    s.leaves.forEach(function(l) {
      juego.b0[l[0]] = l[3];
    });
    $('entrada').hidden = true;
    $('final').hidden = true;
    $('apuesta').hidden = true;
    $('hud').hidden = false;
    $('nariz').hidden = nivel !== 'cambiadas';
    $('pasos').hidden = !opts.steps;
    pintaPieles();
    var t0 = 0;
    if (opts.ease >= 1 && !s.steps) {
      // After a loss the days are two more: said, so the number that changes in the bar is not a surprise.
      setTimeout(function() {
        if (juego && juego.s === s) {
          di('mas_dias', true, true);
        }
      }, 400);
    }
    if (nivel === 'algodoncillo' && mem.ganado.algodoncillo && di('meta')) {
      t0 = 3200;
    } else if (nivel === 'algodoncillo' && !GO.presented && di('e_presenta')) {
      t0 = 3000;
    } else if (nivel === 'avispas' && di('e_avispas')) {
      t0 = 2400;
    } else if (nivel === 'cambiadas' && di('e_cambiadas')) {
      t0 = 2800;
    }
    // The hints, one after the other: the order with the hand on the nearest leaf; in «Sin prisa», first where to
    // touch and then the Quieta button (the controls change, and the blind players of «A oscuras» were not told). In
    // the changed leaves, the nose after them, in both ways.
    var hoja = cercana(s);
    var pasos = [];
    pasos.push(function() {
      if (!juego.empezado || opts.steps) {
        di('orden');
        mano(hoja[1], hoja[2], 'aprieta', WD(opts.steps ? 'toca_avanza' : 'toca'));
      }
    });
    if (opts.steps) {
      pasos.push(function() {
        var q = $('quieta'), p = $('pasos');
        mano(p.offsetLeft + q.offsetLeft + q.offsetWidth / 2, p.offsetTop + q.offsetTop + q.offsetHeight / 2, 'aprieta',
          '');
      });
    }
    if (nivel === 'cambiadas') {
      pasos.push(function() {
        if (di('oler', false, true)) {
          mano(318, 700, 'aprieta', '');
        }
      });
    }
    var sigue = function(n) {
      if (!juego || juego.s !== s || n >= pasos.length) {
        if (juego && juego.s === s && juego.empezado) {
          mano(null);
        }
        return;
      }
      pasos[n]();
      setTimeout(function() {
        sigue(n + 1);
      }, 2600);
    };
    setTimeout(function() {
      sigue(0);
    }, t0);
    Sonido.musica('dia');
  }
  function cercana(s) {
    var hx = M.idiv(s.x, M.SUB), hy = M.idiv(s.y, M.SUB), best = null, bd = 1e12;
    s.leaves.forEach(function(l) {
      var d = (l[1] - hx) * (l[1] - hx) + (l[2] - hy) * (l[2] - hy);
      if (l[4] === 0 && d < bd) {
        bd = d;
        best = l;
      }
    });
    return best || [0, 720, 400];
  }

  function toca(a) {
    if (!juego || juego.s.over) {
      return;
    }
    juego.cola.push(a);
    if (!juego.empezado) {
      juego.empezado = true;
      juego.ultimo = performance.now();
      mano(null);
    }
  }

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
    var dt = Math.min(now - juego.ultimo, 250);
    juego.ultimo = now;
    if (!s.over && !juego.pausa && juego.empezado) {
      juego.acc += dt * (CM.rapido || RAPIDO);
      var vueltas = 0;
      while (juego.acc >= STEPMS && !s.over && vueltas < 40) {
        juego.acc -= STEPMS;
        vueltas++;
        paso();
        if (s.steps && M.waiting(s) && !juego.cola.length && !juego.bot) {
          juego.acc = 0;
          break;
        }
      }
    }
    dibuja(s.steps || s.over ? 1 : Math.min(1, juego.acc / STEPMS));
    hud();
  }

  function paso() {
    var s = juego.s;
    juego.prev = {x: s.x, y: s.y};
    juego.prevW = s.wasp.length ? [s.wasp[0], s.wasp[1]] : null;
    if (juego.bot) {
      if (s.steps) {
        if (M.waiting(s) && !juego.cola.length) {
          juego.bot.wait = 0;
          var b = juego.bot.think(s, juego.c);
          var hx = M.idiv(s.x, M.SUB), hy = M.idiv(s.y, M.SUB);
          if (!b) {
            b = ['g', s.tx, s.ty];
          }
          if (b[0] === 'o') {
            juego.cola.push(['o'], ['f', s.tx, s.ty]);
          } else if (Math.abs(b[1] - hx) < 4 && Math.abs(b[2] - hy) < 4) {
            juego.cola.push(['q']);
          } else {
            juego.cola.push(['f', b[1], b[2]]);
          }
        }
      } else {
        var a = juego.bot.think(s, juego.c);
        if (a) {
          juego.cola.push(a);
        }
      }
    } else if (!s.steps) {
      // A finger that drags, or the arrows: where to crawl, at most every other step.
      var obj = juego.objetivo;
      var k = juego.teclas;
      if (k.l || k.r || k.u || k.d) {
        var bx = M.idiv(s.x, M.SUB), by = M.idiv(s.y, M.SUB);
        obj = [bx + ((k.r ? 1 : 0) - (k.l ? 1 : 0)) * 200, by + ((k.d ? 1 : 0) - (k.u ? 1 : 0)) * 200];
      }
      if (obj && s.t - juego.ultimaM >= 2 && (Math.round(obj[0]) !== s.tx || Math.round(obj[1]) !== s.ty)) {
        juego.cola.push(['g', obj[0], obj[1]]);
        juego.ultimaM = s.t;
        juego.objetivo = null;
      }
    }
    var acts = [];
    while (juego.cola.length) {
      var x = juego.cola.shift();
      if (x[0] === 'g' || x[0] === 'f') {
        x = [x[0], Math.max(0, Math.round(x[1])), Math.max(0, Math.round(x[2]))];
      }
      juego.log.push([s.t].concat(x));
      acts.push(x);
    }
    var antes = s.t;
    M.step(s, acts, juego.c);
    if (s.t === antes) {
      return;
    }
    // The trail the body follows.
    var hx2 = s.x / M.SUB, hy2 = s.y / M.SUB, r0 = juego.rastro[0];
    if (Math.hypot(hx2 - r0[0], hy2 - r0[1]) >= 2) {
      juego.rastro.unshift([hx2, hy2]);
      if (juego.rastro.length > 120) {
        juego.rastro.pop();
      }
    }
    eventos(s);
    if (s.over) {
      termina();
    }
  }

  // ---------- What the events of a step set off: sounds, juice and lines ----------
  function pan(x) {
    return (x - W / 2) / (W / 2) * 0.8;
  }
  function hoja(s, id) {
    for (var i = 0; i < s.leaves.length; i++) {
      if (s.leaves[i][0] === id) {
        return s.leaves[i];
      }
    }
    return null;
  }
  function eventos(s) {
    // Taken to a twig before its last skin, it stops there and nothing happens: the druid says why (the blind player
    // of the third whole path thought it had hung and was stuck).
    if (juego && juego.movia && !s.moving && !s.full && s.inst < 4 && s.molt === 0 && M.atperch(s, juego.c)) {
      di('pronto', true);
    }
    if (juego) {
      juego.movia = !!s.moving;
    }
    var hx = M.idiv(s.x, M.SUB), hy = M.idiv(s.y, M.SUB);
    for (var i = 0; i < s.ev.length; i++) {
      var e = s.ev[i];
      if (e[0] === 'bocado') {
        Sonido.toca('mordisco', {vol: 0.6, pan: pan(hx), rate: 1.25 - s.inst * 0.08});
        juego.comio = s.t;
        var l = hoja(s, e[1]);
        juego.fx.push({k: 'migas', x: l ? l[1] : hx, y: l ? l[2] : hy, t: s.t});
        juego.bocados = (juego.bocados || 0) + 1;
        if (juego.bocados === 3) {
          di('come');
        }
        pintaPieles(true);
      } else if (e[0] === 'comida') {
        juego.fx.push({k: 'acabada', x: hx, y: hy, t: s.t});
      } else if (e[0] === 'brota') {
        var nl = hoja(s, e[1]);
        if (nl) {
          juego.b0[nl[0]] = nl[3];
          juego.fx.push({k: 'brota', x: nl[1], y: nl[2], t: s.t, id: nl[0]});
        }
        Sonido.toca('brota', {vol: 0.35, pan: pan(nl ? nl[1] : hx)});
      } else if (e[0] === 'llena') {
        Sonido.toca('aprieta', {pan: pan(hx)});
        pintaPieles(true);
        if (e[1] === 4) {
          // Full in the last skin: to a twig, now. The hand shows the nearest one at once.
          di('ultima', true);
          var pu = cercanaRama(juego.s, juego.c);
          mano(pu[0], pu[1] + 30, 'aprieta', '');
          setTimeout(function() {
            mano(null);
          }, 2600);
        } else if (nivel === 'avispas' && !mem.dicho.esconde) {
          // The rule of the moult, when it matters: full, about to moult, wasps about. The hand shows the nearest big
          // leaf.
          di('esconde');
          var cv = cercanaHojaGrande(juego.s, juego.c);
          mano(cv[0], cv[1], 'aprieta', '');
          setTimeout(function() {
            mano(null);
          }, 2800);
        } else {
          di('aprieta');
        }
      } else if (e[0] === 'quieta') {
        juego.mudaDesde = s.t;
      } else if (e[0] === 'muda') {
        Sonido.toca('muda', {pan: pan(hx)});
        var lv = LARGO[e[1] - 1], pm = enRastro(juego.rastro, lv * 0.5), p1 = enRastro(juego.rastro, lv * 0.2),
          p2 = enRastro(juego.rastro, lv * 0.8);
        juego.pieles.push({x: pm[0], y: pm[1], a: Math.atan2(p1[1] - p2[1], p1[0] - p2[0]), inst: e[1] - 1, t: s.t});
        juego.fx.push({k: 'muda', x: hx, y: hy, t: s.t});
        if (e[1] === 4) {
          // The last skin starts: its twig is shown already, with margin.
          di('ultima_piel', true);
        } else {
          di('muda');
        }
        pintaPieles(true);
      } else if (e[0] === 'busca') {
        di('aqui_no', false);
        var pr = cercanaRama(s, juego.c);
        mano(pr[0], pr[1], 'aprieta', '');
        setTimeout(function() {
          mano(null);
        }, 2200);
      } else if (e[0] === 'cri') {
        Sonido.toca('crisalida', {pan: pan(hx)});
        juego.criDesde = s.t;
        di('cuelga');
      } else if (e[0] === 'dia') {
        Sonido.toca('dia', {vol: 0.3});
        var quedan = Math.round((s.end - s.t) / M.DAY);
        if (quedan === 3 && !s.mercy) {
          di('quedan');
          Sonido.musica('prisa');
        }
      } else if (e[0] === 'aviso') {
        Sonido.toca('aviso', {pan: pan(Math.max(0, Math.min(W, e[1])))});
        juego.aviso = {x: e[1], y: e[2], t: s.t};
        di('aviso');
      } else if (e[0] === 'avispa') {
        juego.zumbido = true;
      } else if (e[0] === 'pica') {
        Sonido.toca('pica', {pan: pan(hx)});
        Sonido.toca('seda', {pan: pan(hx)});
        juego.fx.push({k: 'pica', x: hx, y: hy, t: s.t});
        juego.cuelga = {x: hx, y: hy, t: s.t};
        juego.mudaDesde = null;
        di('pica');
      } else if (e[0] === 'vuelve') {
        Sonido.toca('vuelve', {pan: pan(hx)});
      } else if (e[0] === 'escapa') {
        if (M.hidden(s, juego.c)) {
          di('escondida');
        }
      } else if (e[0] === 'puaj') {
        Sonido.toca('puaj', {pan: pan(hx)});
        juego.mordida = juego.mordida || {};
        juego.mordida[e[1]] = 1;
        var pl = hoja(s, e[1]);
        juego.fx.push({k: 'puaj', x: pl ? pl[1] : hx, y: pl ? pl[2] : hy, t: s.t, hx: hx, hy: hy});
        if (di('puaj')) {
          // The first time, what it costs: days spitting. The nose is what saves them.
          var sp = s;
          setTimeout(function() {
            if (juego && juego.s === sp && !sp.over) {
              di('puajdias');
            }
          }, 2600);
        }
      } else if (e[0] === 'olfato') {
        Sonido.toca('olfato', {pan: -0.6});
        juego.olio = s.t;
      } else if (e[0] === 'espera') {
        di('ayuda');
      } else if (e[0] === 'llega') {
        di('llega', true);
      } else if (e[0] === 'rechaza') {
        // Next to a leaf of another plant it already knows: it turns its head away, and says so.
        Sonido.toca('puaj', {pan: pan(hx)});
        var rl = hoja(s, e[1]);
        juego.fx.push({k: 'puaj', x: rl ? rl[1] : hx, y: rl ? rl[2] : hy, t: s.t, hx: hx, hy: hy});
        di('no_esa', true);
      }
    }
  }
  function cercanaHojaGrande(s, c) {
    var hx = M.idiv(s.x, M.SUB), hy = M.idiv(s.y, M.SUB), best = c.covers[0];
    c.covers.forEach(function(cv) {
      if (Math.hypot(cv[0] - hx, cv[1] - hy) < Math.hypot(best[0] - hx, best[1] - hy)) {
        best = cv;
      }
    });
    return best;
  }
  function cercanaRama(s, c) {
    var hx = M.idiv(s.x, M.SUB), hy = M.idiv(s.y, M.SUB);
    var p = c.perches[0];
    if (Math.hypot(c.perches[1][0] - hx, c.perches[1][1] - hy) < Math.hypot(p[0] - hx, p[1] - hy)) {
      p = c.perches[1];
    }
    return p;
  }
  function angulo() {
    var r = juego.rastro, a = r[0], b = r[Math.min(r.length - 1, 6)];
    return Math.atan2(a[1] - b[1], a[0] - b[0]);
  }

  // The skins: five caterpillars from small to big; the current one fills as it eats, and glows tight when full.
  function pintaPieles(nueva) {
    if (!juego) {
      return;
    }
    var s = juego.s, el = $('pieles');
    var html = '';
    for (var i = 0; i < 5; i++) {
      var cls = i < s.inst ? 'hecha' : (i === s.inst ? (s.full ? 'ahora llena' : 'ahora') : '');
      var p = i < s.inst ? 100 : (i === s.inst ? Math.round(100 * s.eaten / M.CAP[i]) : 0);
      html += '<span class="cm-piel ' + cls + '" style="--p:' + p + '%;--z:' + (0.55 + i * 0.12) + '">' +
        '<svg aria-hidden="true"><use href="#cm-oruga"/></svg><i></i></span>';
    }
    html += '<b class="cm-peso"><small>' + esc(WD('pesa')) + '</small>×' + s.w.toLocaleString(LANG) + '</b>';
    el.innerHTML = html;
    el.setAttribute('aria-label', WD(s.full ? 'piel_llena_label' : 'piel_label', {n: s.inst + 1, w: s.w}));
    if (nueva && !mem.ajustes.menos) {
      var a = el.querySelector('.ahora');
      if (a) {
        a.animate([{transform: 'scale(1.15)'}, {transform: 'scale(1)'}], {duration: 260});
      }
    }
  }

  function hud() {
    var s = juego.s;
    var quedan = s.end - s.t;
    Sonido.prisa(1 - quedan / (3 * M.DAY));
    $('dias-barra').style.setProperty('--p', Math.min(100, 100 * s.t / s.end) + '%');
    $('dias').classList.toggle('clarea', quedan <= 3 * M.DAY && !s.mercy);
    var dia = Math.min(s.end / M.DAY, Math.floor(s.t / M.DAY) + 1);
    $('dias-texto').textContent = s.t >= s.end ? WD(s.grace ? 'dias_corre' : 'dias_espera') :
      WD('dia_de', {d: dia, n: s.end / M.DAY}) + (s.ease >= 1 ? ' (+2)' : '') + ' · ★ ' + WD('antes_del', META[nivel]);
    $('dias-barra').style.setProperty('--meta', Math.min(100, 100 * META[nivel] * M.DAY / s.end) + '%');
    if (nivel === 'cambiadas') {
      var n = $('nariz');
      var listo = s.t >= s.smellnext;
      n.classList.toggle('espera', !listo);
      var p = listo ? 100 : 100 * (1 - (s.smellnext - s.t) / M.SMELLGAP);
      n.querySelector('b').style.setProperty('--p', p + '%');
    }
    if (Q.get('medidas')) {
      var m = $('medidas');
      m.hidden = false;
      m.textContent = 't ' + s.t + '/' + s.end + '  piel ' + (s.inst + 1) + ' ' + s.eaten + '/' + M.CAP[s.inst] +
        '  peso ' + s.w + '  picadas ' + s.stings + '  puaj ' + s.puajs + '  semilla ' + juego.seed + '  ' +
        JSON.stringify(juego.opts);
    }
  }

  // ---------- The end: the chrysalis opens (and, the first time, the bet before) ----------
  function termina() {
    var s = juego.s, r = M.result(s);
    CM.resultado = r;
    var esta = juego;
    var envia = function(apuesta) {
      if (esta.enviado) {
        return;
      }
      esta.enviado = true;
      if (apuesta) {
        mem.apuesta = apuesta;
      }
      CM.envio = {molt: {v: M.V, level: nivel, steps: esta.opts.steps, log: M.pack(esta.log), seed: GO.seed,
        seal: GO.seal, notes: notas()}};
      if (GO.onplay) {
        GO.onplay(CM.envio);
      }
    };
    jugadas++;
    mem.jugado[nivel] = 1;
    Sonido.musica(null);
    // The end never plays behind the pause card: the butterfly is to be seen.
    juego.pausa = false;
    $('en-pausa').hidden = true;
    if (r.won) {
      ganadoAqui = true;
      var primera = !mem.ganado[nivel];
      var antes = mem.ganado[nivel] || 0;
      juego.record = antes && r.day < antes ? antes : 0;
      mem.ganado[nivel] = mem.ganado[nivel] ? Math.min(mem.ganado[nivel], r.day) : r.day;
      mem.derrotas[nivel] = 0;
      guarda();
      Sonido.toca('gana');
      var abre = function(apuesta) {
        envia(apuesta);
        juego.revela = {t0: performance.now(), apuesta: apuesta};
        // The sounds of the opening, in time with the pictures: the case that clears, the butterfly that comes out
        // (1.8 s), and its first flight (3.6 s).
        Sonido.toca('crisalida');
        setTimeout(function() {
          Sonido.toca('sale');
        }, 1800);
        setTimeout(function() {
          Sonido.toca('vuelve');
        }, 3600);
        setTimeout(function() {
          if (apuesta === 'mariposa') {
            mem.acierto = 1;
            di('acierto', true);
          } else if (apuesta) {
            di('ella', true);
          }
          setTimeout(function() {
            final(r, primera, apuesta);
          }, 2100);
        }, 3000);
      };
      setTimeout(function() {
        di('e_gana');
        if (nivel === 'algodoncillo' && primera && !Q.get('callado') && (!juego.bot || Q.get('apuesta'))) {
          setTimeout(function() {
            di('apuesta', true);
            $('apuesta').hidden = false;
            // The question is the card's title: the bubble would say it twice.
            $('bocadillo').hidden = true;
            bocadilloHasta = 0;
            Array.prototype.forEach.call(GO.root.querySelectorAll('[data-apuesta]'), function(b) {
              b.onclick = function() {
                $('apuesta').hidden = true;
                abre(b.getAttribute('data-apuesta'));
              };
            });
          }, 1800);
        } else {
          abre(null);
        }
      }, 900);
    } else {
      mem.derrotas[nivel] = (mem.derrotas[nivel] || 0) + 1;
      envia(null);
      Sonido.toca('pierde');
      setTimeout(function() {
        final(r, false, null);
        di('pierde', true);
      }, 1200);
    }
  }
  function final(r, primera, apuesta) {
    var f = $('final');
    var html = '<div class="ao-tarjeta ao-fin">';
    html += '<h2>' + esc(WD(r.won ? 'ya_mariposa' : 'se_acabaron')) + '</h2>';
    html += '<div class="cm-fin-pieles" aria-hidden="true">';
    for (var i = 0; i < 5; i++) {
      html += '<span class="cm-piel ' + (i < r.molts || r.won ? 'hecha' : (i === r.inst ? 'ahora' : '')) +
        '" style="--z:' + (0.55 + i * 0.12) + '"><svg><use href="#cm-oruga"/></svg></span>';
    }
    html += '<span class="cm-piel ' + (r.won ? 'hecha' : '') + '"><svg><use href="#cm-crisalida"/></svg></span></div>';
    html += '<p class="ao-dice">' + esc(r.won ? WD(apuesta && apuesta !== 'mariposa' ? 'colgo_ella' : 'colgo', r.day) :
      WD(r.inst === 4 ? 'llego_colgarse' : 'llego_comer', r.inst + 1)) + '</p>';
    if (apuesta === 'mariposa') {
      html += '<p class="cm-acierto"><b>★</b> ' + esc(WD('acerto')) + '</p>';
    }
    if (r.won && juego.record) {
      html += '<p class="cm-acierto"><b>★</b> ' + esc(WD('record_nuevo', juego.record)) + '</p>';
    }
    if (r.won) {
      html += '<p class="cm-meta-fin">' + (r.day <= META[nivel] ? '<b>★</b> ' + esc(WD('meta_cumplida', META[nivel])) :
        esc(WD('meta_falta', META[nivel]))) + '</p>';
    }
    // What the place teaches, with the child's own numbers, as the game counted them: the Embrollo said otherwise.
    var n = function(k, clave) {
      return WD(k === 1 ? clave + '_1' : clave + '_n', k);
    };
    if (nivel === 'cambiadas') {
      html += '<p class="cm-leccion">' + esc(WD('leccion_cambiadas', {puajs: n(r.puajs, 'hojas'), refusals: r.refusals,
        smells: n(r.smells, 'veces')})) + ' <b>' + esc(WD('solo_algodoncillo')) + '</b>' + esc(WD('mentia')) + '</p>';
    } else if (nivel === 'avispas') {
      html += '<p class="cm-leccion">' + esc(WD('leccion_avispas', {stings: n(r.stings, 'picadas'),
        hid: n(r.hidmolts, 'escondidas'), seen: r.molts - r.hidmolts})) + ' <b>' + esc(WD('no_huye')) + '</b>' +
        esc(WD('escondela')) + '</p>';
    } else {
      html += '<p class="cm-leccion"><b>' + esc(WD('mismo_animal')) + '</b>' + esc(WD('mentia')) + '</p>';
    }
    // Where the days went: walking, eating, moulting, hanging from its silk, spitting, stopped. On a loss, the advice
    // that would have saved most.
    var paso = 1 / M.DAY, partes = [['andando', r.walk], ['comiendo', r.eat], ['mudando', r.molts * (M.MOLT + M.STILL)],
      ['colgada', r.stings * M.DROP], ['escupiendo', r.puajs * M.PUAJ]];
    var usado = partes.reduce(function(a2, q) {
      return a2 + q[1];
    }, 0);
    partes.push(['parada', Math.max(0, r.t - usado)]);
    // The days, folded: at nine years old the title, the fact and the button are read; the parts, for who opens them.
    var tiempo = '<details class="mg-detalle"><summary>' + esc(WD('detalle')) + '</summary>';
    // Its title is the summary's: said twice, the card did not fit at 1366 × 768 (the blind player of the fourth whole
    // path).
    tiempo += '<div class="cm-tiempo"><div class="cm-barras">';
    partes.forEach(function(q) {
      if (q[1] * paso >= 0.15) {
        // A narrow part keeps only its days; its name goes in its tooltip.
        var ancho = 100 * q[1] / r.t, dias = (q[1] * paso).toLocaleString(LANG, {maximumFractionDigits: 1});
        var nombre = WD('parte_' + q[0]);
        tiempo += '<span class="cm-trozo cm-t-' + q[0] + '" style="--w:' + ancho + '%" title="' +
          esc(nombre + ': ' + WD('dias_n', dias)) + '">' + (ancho >= 17 ? esc(nombre) + ' ' : '') + dias + '</span>';
      }
    });
    tiempo += '</div></div></details>';
    if (!r.won) {
      var peor = partes.filter(function(q) {
        return q[0] !== 'comiendo' && q[0] !== 'mudando';
      }).sort(function(a2, b2) {
        return b2[1] - a2[1];
      })[0][0];
      html += '<p class="cm-consejo">' + esc(WD('consejo_' + peor)) + '</p>';
    }
    // The fact: from 1 to its weight, a dot and a disc of the same area; and a real monarch beside it.
    var w = r.w, d = Math.max(6, Math.round(Math.sqrt(w) * 1.4));
    html += '<dl class="cm-peso-fin"><dt>' + esc(WD('al_nacer')) + '</dt><dd><i class="cm-punto"></i><span>1</span></dd>' +
      '<dt>' + esc(r.won ? WD('tu_oruga_dias', r.day) : WD('tu_oruga')) + '</dt><dd><i class="cm-disco" style="--d:' + d +
      'px"></i><span>' + esc(WD('su_peso', w.toLocaleString(LANG))) + '</span></dd>' +
      '<dt>' + esc(WD('monarca_real')) + '</dt><dd><i class="cm-disco real" style="--d:' +
      Math.round(Math.sqrt(2000) * 1.4) + 'px"></i><span>×' + (2000).toLocaleString(LANG) + '</span></dd></dl>';
    html += tiempo + '' + (ganadoAqui && !r.won ? '<p class="mg-ya">' + esc(WD('ya')) + '</p>' : '') + '<div class="ao-botones">';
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
      html += '<button type="button" class="btn btn-main" id="otra"><svg aria-hidden="true"><use href="#cm-jugar"/></svg>' +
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
    if (r.won && juego.record) {
      di('record', true);
    }
    if (r.won) {
      if (nivel === 'algodoncillo') {
        di('premio_algodoncillo');
        di('dato');
        if (!primera) {
          di('nombre');
        }
        di('huevos');
      } else {
        di('premio_' + nivel);
      }
    }
  }

  // ---------- Drawing ----------
  function lerp(a, b, k) {
    return a + (b - a) * k;
  }
  // A milkweed leaf: a long oval with its pale midrib, bitten from the edge as it is eaten.
  function hojaDibujo(g, l, b0, t, conocida) {
    var x = l[1], y = l[2], a = ((l[6] * 37) % 12 - 6) * 0.14, k = l[3] / Math.max(1, b0);
    var otra = l[4] === 1;
    var ca = Math.cos(a), sa = Math.sin(a);
    var pts = [];
    for (var i = 0; i < 28; i++) {
      var an = i / 28 * Math.PI * 2;
      var rx = 42, ry = otra ? 26 : 22;
      var px = Math.cos(an) * rx, py = Math.sin(an) * ry;
      if (otra) {
        // Another plant: rounder, toothed.
        var tooth = i % 2 ? 0.86 : 1.05;
        px *= tooth * 0.9;
        py *= tooth * 1.1;
      }
      // Bites: the tip side goes as it is eaten.
      var mordido = 1 - k;
      if (px > 42 - 84 * mordido) {
        px = Math.min(px, 42 - 84 * mordido + Math.sin(an * 5) * 5);
      }
      pts.push({x: x + px * ca - py * sa, y: y + px * sa + py * ca});
    }
    var col = otra ? (conocida ? 0x8f86a8 : 0x4f9a5a) : 0x62b04e;
    g.fillStyle(0x1f4a2a, 0.25);
    g.fillPoints(pts.map(function(p) {
      return {x: p.x + 3, y: p.y + 4};
    }), true);
    g.fillStyle(col, 1);
    g.fillPoints(pts, true);
    g.lineStyle(2.4, otra ? 0x1f4a2a : 0x1f5a2a, 1);
    g.strokePoints(pts, true);
    var len = 40 * (1 - (1 - k) * 0.9);
    g.lineStyle(2, 0xd8f0c0, 0.9);
    g.lineBetween(x - 38 * ca, y - 38 * sa, x + (len - 6) * ca, y + (len - 6) * sa);
    if (!otra) {
      for (var v = -1; v <= 1; v += 2) {
        for (var n = 0; n < 3; n++) {
          var f = -20 + n * 16;
          if (f > len - 10) {
            continue;
          }
          g.lineBetween(x + f * ca, y + f * sa, x + (f + 10) * ca - v * 11 * sa, y + (f + 10) * sa + v * 11 * ca);
        }
      }
    }
    if (otra && conocida) {
      // Known: the Embrollo's lilac thread round it.
      g.lineStyle(4, 0xb48cff, 0.95);
      g.beginPath();
      g.moveTo(x - 46, y + 10);
      g.lineTo(x - 10, y - 18);
      g.lineTo(x + 14, y + 16);
      g.lineTo(x + 46, y - 12);
      g.strokePath();
    }
  }
  function ramita(g, p, brillo, hueco) {
    g.lineStyle(9, 0x6b4a2a, 1);
    g.lineBetween(p[0] - 70, p[1] - 22, p[0] + 60, p[1] - 30);
    g.lineStyle(6, 0x6b4a2a, 1);
    g.lineBetween(p[0] - 10, p[1] - 26, p[0] + 4, p[1] - 4);
    g.fillStyle(0x5aa04a, 1);
    g.fillEllipse(p[0] + 64, p[1] - 38, 30, 14);
    if (hueco) {
      // The place of the chrysalis, from the start: a pale dashed shape that waits for it.
      g.lineStyle(2.5, 0xffffff, 0.75);
      for (var d = 0; d < 16; d += 2) {
        var a0 = d / 16 * Math.PI * 2, a1 = (d + 1) / 16 * Math.PI * 2;
        g.lineBetween(p[0] + Math.cos(a0) * 17, p[1] + 10 + Math.sin(a0) * 28, p[0] + Math.cos(a1) * 17, p[1] + 10 + Math.sin(a1) * 28);
      }
      g.fillStyle(0xffffff, 0.18);
      g.fillEllipse(p[0], p[1] + 10, 34, 56);
    }
    if (brillo > 0) {
      g.lineStyle(4, 0xffd34a, brillo);
      g.strokeCircle(p[0], p[1], M.PERCH);
    }
  }
  // The body along its trail: a segment every so many pixels, its bands, the head with its front filaments.
  function oruga(g, s, x, y, inst, crece, aprieta, tiempo) {
    var len = lerp(LARGO[inst], LARGO[Math.min(4, inst + 1)], crece);
    var rad = lerp(RADIO[inst], RADIO[Math.min(4, inst + 1)], crece);
    var n = SEGS[inst], paso = len / n;
    var r = juego.rastro, pts = [[x, y]], acum = 0, j = 0, prev = [x, y];
    for (var i = 1; i <= n; i++) {
      var quiere = i * paso;
      while (j < r.length - 1) {
        var seg = Math.hypot(r[j + 1][0] - prev[0], r[j + 1][1] - prev[1]);
        if (acum + seg >= quiere) {
          var k = (quiere - acum) / (seg || 1);
          prev = [lerp(prev[0], r[j + 1][0], k), lerp(prev[1], r[j + 1][1], k)];
          acum = quiere;
          break;
        }
        acum += seg;
        prev = r[j + 1];
        j++;
      }
      if (j >= r.length - 1) {
        prev = [prev[0] - paso, prev[1]];
        acum = quiere;
      }
      pts.push(prev);
    }
    var hinch = aprieta ? 1.08 + 0.05 * Math.sin(tiempo * 12) : 1;
    // Its shadow, then the segments from the tail.
    for (i = pts.length - 1; i >= 0; i--) {
      g.fillStyle(0x1d3a20, 0.18);
      g.fillCircle(pts[i][0] + 3, pts[i][1] + 5, rad * hinch);
    }
    for (i = pts.length - 1; i >= 1; i--) {
      var p = pts[i], q = pts[i - 1], ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
      var rr = rad * hinch * (i === pts.length - 1 ? 0.8 : 1);
      g.fillStyle(0xf6d53e, 1);
      g.fillCircle(p[0], p[1], rr);
      g.lineStyle(Math.max(2, rr * 0.42), 0x1d1410, 1);
      var nx = -Math.sin(ang), ny = Math.cos(ang);
      g.lineBetween(p[0] + nx * rr * 0.95, p[1] + ny * rr * 0.95, p[0] - nx * rr * 0.95, p[1] - ny * rr * 0.95);
      if (i % 2 === 0) {
        g.lineStyle(Math.max(1.5, rr * 0.22), 0xfbfaf2, 1);
        var ox = Math.cos(ang) * rr * 0.45, oy = Math.sin(ang) * rr * 0.45;
        g.lineBetween(p[0] + ox + nx * rr * 0.9, p[1] + oy + ny * rr * 0.9, p[0] + ox - nx * rr * 0.9, p[1] + oy - ny * rr * 0.9);
      }
      g.lineStyle(1.6, 0x1d1410, 0.9);
      g.strokeCircle(p[0], p[1], rr);
    }
    // The back filaments.
    var cola = pts[pts.length - 1], antes = pts[pts.length - 2];
    var ca = Math.atan2(cola[1] - antes[1], cola[0] - antes[0]);
    g.lineStyle(Math.max(1.5, rad * 0.25), 0x1d1410, 1);
    [-0.5, 0.5].forEach(function(d) {
      g.lineBetween(cola[0], cola[1], cola[0] + Math.cos(ca + d) * rad * 1.6, cola[1] + Math.sin(ca + d) * rad * 1.6);
    });
    // The head, chewing when it eats.
    var h = pts[0], h2 = pts[1], ha = Math.atan2(h[1] - h2[1], h[0] - h2[0]);
    var come = s.t - juego.comio < 8 ? Math.sin(tiempo * 30) * rad * 0.12 : 0;
    var hr = rad * 1.02;
    g.fillStyle(0x1d1410, 1);
    g.fillCircle(h[0] + Math.cos(ha) * come, h[1] + Math.sin(ha) * come, hr);
    g.fillStyle(0xf6d53e, 1);
    g.fillCircle(h[0] + Math.cos(ha) * hr * 0.35, h[1] + Math.sin(ha) * hr * 0.35, hr * 0.38);
    g.lineStyle(Math.max(1.5, rad * 0.25), 0x1d1410, 1);
    [-0.7, 0.7].forEach(function(d) {
      var bx = h[0] + Math.cos(ha + d) * hr * 0.8, by = h[1] + Math.sin(ha + d) * hr * 0.8;
      g.lineBetween(bx, by, bx + Math.cos(ha + d * 0.6) * rad * 1.7, by + Math.sin(ha + d * 0.6) * rad * 1.7);
    });
    if (aprieta) {
      // Tight: little marks round it that throb.
      g.lineStyle(3, 0xff8a3a, 0.6 + 0.4 * Math.sin(tiempo * 10));
      for (i = 1; i < pts.length; i += 2) {
        g.strokeCircle(pts[i][0], pts[i][1], rad * hinch + 4);
      }
    }
    return pts;
  }
  // The shed skin: crumpled, see-through, where it was left.
  function pielVieja(g, p) {
    var len = LARGO[p.inst] * 0.8, rad = RADIO[p.inst] * 0.8;
    var ca = Math.cos(p.a), sa = Math.sin(p.a);
    for (var i = 0; i < 6; i++) {
      var f = -i / 6 * len;
      g.fillStyle(0xcfc59a, 0.45);
      g.fillEllipse(p.x + f * ca, p.y + f * sa + (i % 2 ? 2 : -2), rad * 1.6, rad * 1.2);
    }
  }
  // The paper wasp, half as big again as the caterpillar's head: wings that blur, the bands, the sting.
  function avispa(g, x, y, mira, tiempo, alfa) {
    var al = Math.sin(tiempo * 60) * 0.5 + 0.5, k = 1.5;
    g.fillStyle(0xeef6ff, 0.55 * alfa);
    g.fillEllipse(x - 4 * k * mira, y - (12 + al * 4) * k, 26 * k, (12 + al * 6) * k);
    g.fillEllipse(x + 6 * k * mira, y - (12 + al * 4) * k, 22 * k, (10 + al * 6) * k);
    g.fillStyle(0xf3c21b, alfa);
    g.fillEllipse(x - 6 * k * mira, y, 34 * k, 16 * k);
    g.lineStyle(4 * k, 0x1d1410, alfa);
    [-14, -6, 2].forEach(function(o) {
      g.lineBetween(x + o * k * mira, y - 7 * k, x + o * k * mira, y + 7 * k);
    });
    g.fillStyle(0x1d1410, alfa);
    g.fillCircle(x + 14 * k * mira, y - k, 7 * k);
    g.fillTriangle(x - 24 * k * mira, y - 3 * k, x - 24 * k * mira, y + 3 * k, x - 32 * k * mira, y + k);
    g.lineStyle(2, 0x1d1410, alfa);
    g.lineBetween(x + 18 * k * mira, y - 6 * k, x + 26 * k * mira, y - 14 * k);
  }
  function mariposa(g, x, y, abre, escala, tiempo) {
    var al = abre;
    g.fillStyle(0x1d1410, 1);
    var s = escala;
    [-1, 1].forEach(function(lado) {
      var wx = x + lado * 30 * s * al;
      g.fillStyle(0xf08a1c, 1);
      g.fillEllipse(wx, y - 12 * s, 54 * s * al, 40 * s);
      g.fillEllipse(x + lado * 22 * s * al, y + 16 * s, 40 * s * al, 30 * s);
      g.lineStyle(3 * s, 0x1d1410, 1);
      g.strokeEllipse(wx, y - 12 * s, 54 * s * al, 40 * s);
      g.strokeEllipse(x + lado * 22 * s * al, y + 16 * s, 40 * s * al, 30 * s);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(x + lado * 52 * s * al, y - 20 * s, 2.6 * s);
      g.fillCircle(x + lado * 38 * s * al, y + 26 * s, 2.2 * s);
    });
    g.fillStyle(0x1d1410, 1);
    g.fillEllipse(x, y, 8 * s, 48 * s);
  }
  function crisalida(g, p, k, transparente) {
    var x = p[0], y = p[1];
    g.lineStyle(2.4, 0x1d1410, 1);
    g.lineBetween(x, y - 28, x, y - 18);
    var col = transparente > 0 ? Phaser.Display.Color.GetColor(
      Math.round(lerp(0x6f, 0x8a, transparente)), Math.round(lerp(0xcf, 0x5a, transparente)),
      Math.round(lerp(0x7d, 0x2a, transparente))) : 0x6fcf7d;
    g.fillStyle(col, 1);
    g.fillEllipse(x, y + 8 * k, 34 * k, 56 * k);
    g.lineStyle(2.2, 0x1f5a2a, 1);
    g.strokeEllipse(x, y + 8 * k, 34 * k, 56 * k);
    g.fillStyle(0xffd34a, 1);
    g.fillCircle(x - 8 * k, y - 2 * k, 2.4 * k);
    g.fillCircle(x + 8 * k, y - 2 * k, 2.4 * k);
    g.fillCircle(x, y + 26 * k, 2 * k);
  }

  // A word over the scene (the wasp's «!», «¡Ay!» at a sting, «¡Puaj!»): a few labels kept, set each frame.
  var nrot = 0;
  function pon(n, texto, x, y, color, talla) {
    var r = rotulos[nrot++];
    if (!r) {
      return;
    }
    r.setVisible(true).setText(texto).setPosition(x, y).setColor(color).setFontSize((talla || 34) + 'px');
  }
  // ---------- The drawn creatures ----------
  // The frame of a clip of the drawn sheets, «e» seconds after it started.
  function cuadro(clips, clip, e) {
    var c = clips[clip], n = Math.floor(Math.max(0, e) * c.fps);
    return c.frames[c.loop ? n % c.frames.length : Math.min(n, c.frames.length - 1)];
  }
  // A point of the trail, «d» pixels behind the head; past its end, straight on the way it was going.
  function enRastro(r, d) {
    var acum = 0, j;
    for (j = 0; j < r.length - 1; j++) {
      var seg = Math.hypot(r[j + 1][0] - r[j][0], r[j + 1][1] - r[j][1]);
      if (acum + seg >= d) {
        var k = seg ? (d - acum) / seg : 0;
        return [lerp(r[j][0], r[j + 1][0], k), lerp(r[j][1], r[j + 1][1], k)];
      }
      acum += seg;
    }
    var u = r[r.length - 1], v = r.length > 1 ? r[r.length - 2] : [u[0] + 1, u[1]];
    var l = Math.hypot(u[0] - v[0], u[1] - v[1]) || 1;
    return [u[0] + (u[0] - v[0]) / l * (d - acum), u[1] + (u[1] - v[1]) / l * (d - acum)];
  }
  // The drawn caterpillar along its trail: the head's ancla on the head, each joint on the one before, the tail last,
  // each piece turned along the trail where it lies. Painted for the fifth skin (125 px); the skins before, smaller.
  var LARGO_DIBUJO = 125;
  function orugaArte(r, inst, crece, aprieta, tiempo, clip, alfa) {
    var f = lerp(LARGO[inst], LARGO[Math.min(4, inst + 1)], crece) / LARGO_DIBUJO;
    var k = 0.5 * f, hinch = aprieta && !mem.ajustes.menos ? 1.06 + 0.04 * Math.sin(tiempo * 12) : 1;
    var cab = ORU['spr.mudas.oruga.cabeza'], seg = ORU['spr.mudas.oruga.segmento'], cola = ORU['spr.mudas.oruga.cola'];
    var hA = (cab.ancla[0] - cab.atras[0]) * k;
    // [image, where its ancla goes, a point behind it, a point ahead of it], in pixels along the trail.
    var piezas = [[5, 0, hA, 0]], d = hA, i;
    var sl = (seg.frente[0] - seg.atras[0]) * k, sa = (seg.frente[0] - seg.ancla[0]) * k;
    for (i = 0; i < 4; i++) {
      piezas.push([4 - i, d + sa, d + sl, d]);
      d += sl;
    }
    var ca = (cola.frente[0] - cola.ancla[0]) * k;
    piezas.push([0, d + ca, d + 2 * ca, d]);
    // Tight: the whole body flushes orange and back, in time with its swelling.
    var tinte = aprieta && !mem.ajustes.menos ? (Math.sin(tiempo * 12) > 0 ? 0xffb27a : 0xffffff) : (aprieta ? 0xffc89a : 0xffffff);
    piezas.forEach(function(p) {
      var pa = enRastro(r, p[1]), pb = enRastro(r, p[2]), pf = enRastro(r, p[3]);
      imgOruga[p[0]].setVisible(true).setPosition(pa[0], pa[1]).setRotation(Math.atan2(pf[1] - pb[1], pf[0] - pb[0]))
        .setScale(k * hinch).setAlpha(alfa === undefined ? 1 : alfa).setTint(tinte);
    });
    if (clip !== juego.clip) {
      juego.clip = clip;
      juego.clipDesde = tiempo;
    }
    imgOruga[5].setFrame(cuadro(cab.clips, clip, tiempo - juego.clipDesde));
    return d + 2 * ca;
  }
  // Where a chrysalis hangs from a twig: its silk button on the twig's.
  function enganche(p) {
    return [p[0], p[1]];
  }
  function escondeArte() {
    imgPieles.concat(imgOruga, imgHojas, imgRamitas, imgGrandes, [imgCri, imgAvispa, imgAviso, imgVuela]).forEach(function(im) {
      im.setVisible(false);
    });
  }

  function dibuja(a) {
    if (!gB) {
      return;
    }
    gB.clear();
    gC.clear();
    gF.clear();
    gH.clear();
    nrot = 0;
    rotulos.forEach(function(r) {
      r.setVisible(false);
    });
    escondeArte();
    var tiempo = performance.now() / 1000;
    var i;
    if (!juego) {
      return;
    }
    var s = juego.s, c = juego.c, t = s.t + a;
    // The twigs: they shine when the last skin is full and looks for one.
    var busca = s.full && s.inst === 4 && s.chry === 0 && !s.won ? 0.5 + 0.5 * Math.sin(tiempo * 5) : 0;
    var colgada = s.chry > 0 || s.won || juego.revela;
    c.perches.forEach(function(p, n) {
      // The drawn twig, its ancla (the tip of the little stick that hangs) on the perch; the place of the chrysalis
      // waits below it, dashed, until one hangs there; the twigs shine when the last skin is full.
      imgRamitas[n].setVisible(true).setPosition(p[0], p[1]).setTint(busca > 0 ? (busca > 0.5 ? 0xfff0a0 : 0xffffff) : 0xffffff);
      if (!colgada) {
        gH.lineStyle(2.5, 0xffffff, 0.8);
        for (var dd = 0; dd < 16; dd += 2) {
          var a0 = dd / 16 * Math.PI * 2, a1 = (dd + 1) / 16 * Math.PI * 2;
          gH.lineBetween(p[0] + Math.cos(a0) * 17, p[1] + 38 + Math.sin(a0) * 32, p[0] + Math.cos(a1) * 17, p[1] + 38 + Math.sin(a1) * 32);
        }
        gH.fillStyle(0xffffff, 0.16);
        gH.fillEllipse(p[0], p[1] + 38, 34, 64);
      }
      if (busca === 0 && !colgada) {
        // The goal, from the start: a soft gold ring round the place of the chrysalis; stronger in the last skin.
        gH.lineStyle(3, 0xffd34a, s.inst === 4 ? 0.55 + 0.35 * Math.sin(tiempo * 4) : 0.35);
        gH.strokeCircle(p[0], p[1] + 38, 40);
      }
      if (busca > 0) {
        gH.lineStyle(4, 0xffd34a, busca);
        gH.strokeCircle(p[0], p[1] + 20, M.PERCH);
      }
    });
    // The shed skins.
    juego.pieles.slice(-imgPieles.length).forEach(function(p, n) {
      imgPieles[n].setVisible(true).setPosition(p.x, p.y).setRotation(p.a).setScale(0.5 * LARGO[p.inst] / LARGO_DIBUJO).setAlpha(0.8);
    });
    // The leaves; the ones of another plant look like it once known (spat out or smelled).
    // The drawn leaves: the milkweed eaten from its tip in four states; another plant's (ivy or bramble), whole or with
    // its bite; once known (spat out or smelled), with the Embrollo's lilac thread round it.
    s.leaves.forEach(function(l, n) {
      if (n >= imgHojas.length) {
        return;
      }
      var b0 = juego.b0[l[0]] || l[3], comido = 1 - l[3] / b0, clave;
      if (l[4] === 1) {
        clave = 'thing.mudas.otra.' + (1 + l[0] % 2) + (juego.mordida && juego.mordida[l[0]] ? '.mordida' : '');
      } else {
        clave = 'thing.mudas.hoja' + (comido < 0.125 ? '' : comido < 0.375 ? '.1' : comido < 0.625 ? '.2' : '.3');
      }
      var pz = PZ[clave], ang = ((l[6] * 37) % 12 - 6) * 0.14;
      var nace = juego.fx.filter(function(f) {
        return f.k === 'brota' && f.id === l[0] && t - f.t < 10;
      })[0];
      var kk = nace && !mem.ajustes.menos ? 0.4 + 0.6 * (t - nace.t) / 10 : 1;
      imgHojas[n].setVisible(true).setTexture('molt.' + clave).setOrigin(pz.ancla[0] / pz.size[0], pz.ancla[1] / pz.size[1])
        .setPosition(l[1], l[2]).setRotation(ang).setScale(0.5 * kk).setTint(l[4] === 1 && l[5] ? 0xd9ccf2 : 0xffffff);
      if (l[4] === 1 && l[5]) {
        gH.lineStyle(4, 0xb48cff, 0.95);
        gH.beginPath();
        gH.moveTo(l[1] - 46, l[2] + 10);
        gH.lineTo(l[1] - 10, l[2] - 18);
        gH.lineTo(l[1] + 14, l[2] + 16);
        gH.lineTo(l[1] + 46, l[2] - 12);
        gH.strokePath();
      }
    });
    // The caterpillar: its body along the trail; hanging from its silk after a sting; the chrysalis at the end.
    var x = lerp(juego.prev.x, s.x, a) / M.SUB, y = lerp(juego.prev.y, s.y, a) / M.SUB;
    var r0 = juego.rastro[0];
    if (Math.hypot(x - r0[0], y - r0[1]) >= 1) {
      juego.rastro[0] = [x, y];
    }
    var crece = s.molt > 0 ? 1 - s.molt / M.MOLT : 0;
    var clip = s.puaj > 0 ? 'puaj' : s.molt > 0 ? 'muda' : s.t - juego.comio < 8 ? 'come' : 'anda';
    if (juego.revela || s.chry > 0 || s.won) {
      // The drawn chrysalis on its twig: the J, the shape, still; then see-through, open, the butterfly that comes out
      // and dries hanging from the empty case, and flies away.
      var rp = enganche(cercanaRama(s, c));
      var kc = s.chry > 0 ? 1 - s.chry / M.CHRY : 1;
      imgCri.setVisible(true).setPosition(rp[0], rp[1]).setScale(0.5);
      if (!juego.revela) {
        imgCri.setTexture('molt.cri', s.won ? 4 : (kc < 0.25 ? 0 : kc < 0.5 ? 1 : kc < 0.75 ? 2 : 3))
          .setOrigin(ACRI.ancla[0] / ACRI.frame[0], ACRI.ancla[1] / ACRI.frame[1]);
      } else {
        var e = (performance.now() - juego.revela.t0) / 1000;
        if (e < 1.8) {
          imgCri.setTexture('molt.cri', e < 1.2 ? 5 : 6).setOrigin(ACRI.ancla[0] / ACRI.frame[0], ACRI.ancla[1] / ACRI.frame[1]);
        } else if (e < 3.6) {
          imgCri.setTexture('molt.mon', e < 2.4 ? 0 : e < 3 ? 1 : 2).setOrigin(AMON.ancla[0] / AMON.frame[0], AMON.ancla[1] / AMON.frame[1]);
        } else {
          imgCri.setTexture('molt.cri', 7).setOrigin(ACRI.ancla[0] / ACRI.frame[0], ACRI.ancla[1] / ACRI.frame[1]);
          var fl = Math.min(1, (e - 3.6) / 2.2);
          var bx = lerp(rp[0], 720, fl), by = lerp(rp[1] + 90, 300, fl) - Math.sin(fl * 3.14) * 90;
          var bx2 = lerp(rp[0], 720, fl + 0.02), by2 = lerp(rp[1] + 90, 300, fl + 0.02) - Math.sin((fl + 0.02) * 3.14) * 90;
          imgVuela.setVisible(true).setPosition(bx, by).setFrame(mem.ajustes.menos ? 1 : cuadro(AVUE.clips, 'vuela', e))
            .setRotation(fl < 1 ? Math.atan2(by2 - by, bx2 - bx) + Math.PI / 2 : 0).setScale(0.5 * (0.8 + 0.3 * fl));
        }
      }
    } else if (s.drop > 0 && juego.cuelga) {
      // Hanging from its silk after a sting, head up: it drops and climbs back.
      var dk = 1 - s.drop / M.DROP, baja = (dk < 0.7 ? Math.min(1, dk / 0.2) : 1 - (dk - 0.7) / 0.3) * 110;
      var cx = juego.cuelga.x + Math.sin(tiempo * 3) * 6, cy = juego.cuelga.y + baja;
      gB.lineStyle(1.6, 0xffffff, 0.9);
      gB.lineBetween(juego.cuelga.x, juego.cuelga.y - 6, cx, cy);
      var colgado = [];
      for (i = 0; i < 60; i++) {
        colgado.push([cx + Math.sin(i * 0.3 + tiempo * 2) * 2, cy + i * 3]);
      }
      orugaArte(colgado, s.inst, 0, false, tiempo, 'anda');
    } else {
      orugaArte(juego.rastro, s.inst, crece, s.full && s.molt === 0, tiempo, clip);
      if (s.molt > 0) {
        // Moulting: the old skin shines.
        gB.lineStyle(3, 0xffffff, 0.5 + 0.4 * Math.sin(tiempo * 14));
        gB.strokeCircle(enRastro(juego.rastro, LARGO[s.inst] / 2)[0], enRastro(juego.rastro, LARGO[s.inst] / 2)[1], LARGO[s.inst] * 0.6 + crece * 8);
      }
    }
    // The big leaves that hide, above the caterpillar; the one it is under, a little lighter.
    var bajo = M.hidden(s, c);
    var peligro = s.warn.length > 0 || s.wasp.length > 0;
    c.covers.forEach(function(cv, n) {
      // The drawn big leaf, its see-through in its own alpha (the page does not touch it); it glows while a wasp is about.
      var dentro = M.incover(cv, x, y, 0);
      imgGrandes[n % imgGrandes.length].setVisible(true).setPosition(cv[0], cv[1]).setRotation(((n * 5) % 3 - 1) * 0.06);
      if (peligro && !dentro) {
        gC.lineStyle(7, 0xfff2a8, 0.35 + 0.3 * Math.sin(tiempo * 6));
        gC.strokeEllipse(cv[0], cv[1], cv[2] * 2 + 16, cv[3] * 2 + 16);
      }
    });
    // The wasp's warning at the edge, and the wasp.
    if (s.warn.length) {
      // Danger, not a prize: a red warning sign with its «!», the wasp coming in beside it.
      var ax = Math.max(60, Math.min(W - 60, s.warn[0])), ay = Math.max(150, Math.min(640, s.warn[1]));
      var pul = 0.65 + 0.35 * Math.sin(tiempo * 12);
      gF.fillStyle(0xd8341e, pul);
      gF.fillTriangle(ax, ay - 46, ax - 44, ay + 30, ax + 44, ay + 30);
      gF.lineStyle(5, 0xffffff, pul);
      gF.strokeTriangle(ax, ay - 46, ax - 44, ay + 30, ax + 44, ay + 30);
      gF.fillStyle(0xffffff, 1);
      gF.fillRect(ax - 4, ay - 22, 8, 30);
      gF.fillCircle(ax, ay + 18, 5);
      var dentro2 = ax < W / 2 ? 1 : -1;
      imgAviso.setVisible(true).setPosition(ax + dentro2 * 80, ay).setFlipX(dentro2 < 0).setAlpha(0.75)
        .setFrame(cuadro(AAVI.clips, 'vuela', tiempo));
    }
    if (s.wasp.length) {
      var wx = (juego.prevW ? lerp(juego.prevW[0], s.wasp[0], a) : s.wasp[0]) / M.SUB;
      var wy = (juego.prevW ? lerp(juego.prevW[1], s.wasp[1], a) : s.wasp[1]) / M.SUB;
      var mira = juego.prevW && s.wasp[0] < juego.prevW[0] ? -1 : 1;
      wy += Math.sin(tiempo * 7) * 4;
      imgAvispa.setVisible(true).setPosition(wx, wy).setFlipX(mira < 0).setAlpha(1).setFrame(cuadro(AAVI.clips, 'vuela', tiempo));
      // Above it, whether it sees the caterpillar: a red «!» when it does, a grey «?» when it is hidden.
      var ve = !bajo && s.drop === 0 && s.chry === 0;
      pon(0, ve ? '!' : '?', wx, wy - 46, ve ? '#ff5a3a' : '#e4e8ec');
    }
    Sonido.zumbido(s.wasp.length ? Math.max(0.1, 1 - Math.hypot((s.wasp[0] / M.SUB) - x, (s.wasp[1] / M.SUB) - y) / 900) : 0,
      s.wasp.length ? pan(s.wasp[0] / M.SUB) : 0);
    // The smell, from the creature's nose to each leaf of another plant, the first second.
    if (juego.olio !== undefined && t - juego.olio < 24) {
      var desde = t - juego.olio;
      s.leaves.forEach(function(l) {
        if (l[4] !== 1) {
          return;
        }
        for (var q2 = 0; q2 < 5; q2++) {
          var kk = Math.min(1, Math.max(0, desde / 18 - q2 * 0.08));
          gF.fillStyle(0xd9c2ff, 0.7 * (1 - kk * 0.6));
          gF.fillCircle(lerp(NARIZ[0], l[1], kk) + Math.sin(desde + q2) * 8, lerp(NARIZ[1], l[2], kk) - Math.sin(kk * 3.14) * 60,
            6 - q2 * 0.6);
        }
      });
    }
    // Where a touch that waits will take it: a ring that throbs there until it goes.
    if ((s.queued || s.puaj > 0) && (s.tx * M.SUB !== s.x || s.ty * M.SUB !== s.y) && !s.over) {
      gF.lineStyle(3, 0xfff2c8, 0.55 + 0.35 * Math.sin(tiempo * 8));
      gF.strokeCircle(s.tx, s.ty, 16);
      gF.strokeCircle(s.tx, s.ty, 4);
    }
    // Its own caterpillar, always in sight: under a big leaf, a white outline over the leaf; before the first touch,
    // a ring that throbs round it. The outline is clear only when it is hidden for the wasp (and a moult there counts
    // as hidden): with its head still out, it is faint (the blind player of the fourth whole path moulted «under the
    // big leaf» with the head out, and the card said «0 moults hidden»).
    if (!s.won && s.chry === 0 && s.drop === 0) {
      var cerca = c.covers.some(function(cv) {
        return M.incover(cv, x, y, -LARGO[s.inst]);
      });
      if (cerca) {
        gF.lineStyle(2, 0xffffff, bajo ? 0.85 : 0.3);
        for (var sg = 0; sg <= 4; sg++) {
          var sp2 = enRastro(juego.rastro, sg * LARGO[s.inst] / 4);
          gF.strokeCircle(sp2[0], sp2[1], RADIO[s.inst] * 0.9);
        }
      }
      if (!juego.empezado || (s.steps && s.t === 0)) {
        gF.lineStyle(4, 0xfff2a8, 0.5 + 0.4 * Math.sin(tiempo * 5));
        gF.strokeCircle(x - LARGO[s.inst] * 0.3, y, LARGO[s.inst] * 0.75 + 6 * Math.sin(tiempo * 5));
      }
    }
    // The juice.
    var vivos = [];
    juego.fx.forEach(function(f) {
      var e2 = t - f.t;
      // A word for a touch it could not obey lives on the clock, not on the steps: in «Sin prisa» the steps stop.
      if (f.k === 'no' ? performance.now() - f.ms > 1400 : e2 > 30) {
        return;
      }
      vivos.push(f);
      var k = e2 / 30;
      if (f.k === 'migas' && e2 < 14) {
        for (var n = 0; n < 5; n++) {
          var an = n * 1.3 + f.t;
          gF.fillStyle(0x7cc464, 1 - e2 / 14);
          gF.fillCircle(f.x + Math.cos(an) * (8 + e2 * 3), f.y + Math.sin(an) * (8 + e2 * 3) + e2 * 1.5, 3);
        }
      } else if (f.k === 'muda') {
        for (var m2 = 0; m2 < 10; m2++) {
          var ang = m2 / 10 * Math.PI * 2;
          gF.fillStyle(0xfff2a8, 1 - k);
          gF.fillCircle(f.x + Math.cos(ang) * (14 + 70 * k), f.y + Math.sin(ang) * (14 + 70 * k), 5 * (1 - k) + 1);
        }
      } else if (f.k === 'brota' && e2 < 16) {
        gF.lineStyle(3, 0xd8ffb0, 1 - e2 / 16);
        gF.strokeCircle(f.x, f.y, 20 + e2 * 3);
      } else if (f.k === 'pica' && e2 < 24) {
        if (e2 < 12) {
          gF.lineStyle(5, 0xff5a3a, 1 - e2 / 12);
          gF.strokeCircle(f.x, f.y, 12 + e2 * 4);
        }
        pon(0, WD('ay'), f.x, f.y - 50 - e2 * 1.5, '#ff6a4a');
      } else if (f.k === 'no') {
        pon(0, f.txt, f.x, f.y - 30, '#fff2c8', 24);
      } else if (f.k === 'puaj' && e2 < 24) {
        pon(0, WD('puaj'), f.hx, f.hy - 46 - e2 * 1.5, '#b4f07a');
        for (var p2 = 0; p2 < 6; p2++) {
          gF.fillStyle(0x9adf5a, 1 - e2 / 24);
          gF.fillCircle(lerp(f.hx, f.hx + (p2 - 2.5) * 14, e2 / 24), f.hy - e2 * 2 - p2 * 3, 4);
        }
      }
    });
    juego.fx = vivos;
    // Kapo, on the floor: it smells when told.
    if (Kapo.listo()) {
      Kapo.pon({fase: 'quieto', oliendo: juego.olio !== undefined && s.t - juego.olio < 30, tinte: 0xffffff});
    }
  }

  // ---------- Touches ----------
  function esBoton(e) {
    return e.target.closest && e.target.closest('button, .ao-tarjeta, #panel-ajustes');
  }
  function enEscena(e) {
    var r = $('escena').getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H];
  }
  var arrastra = false;
  on($('marco'), 'pointerdown', function(e) {
    if (esBoton(e) || !juego || juego.s.over || juego.bot) {
      return;
    }
    var p = enEscena(e);
    // In the changed leaves, touching the creature is smelling.
    if (juego.s.level === 'cambiadas' && p[0] < 330 && p[1] > 620) {
      toca(['o']);
      return;
    }
    // A touch it cannot obey now leaves a small word where it fell, instead of getting lost.
    var s0 = juego.s, porque = s0.molt > 0 ? WD('no_mudando') : s0.drop > 0 ? WD('no_hilo') :
      s0.chry > 0 ? WD('no_colgando') : s0.puaj > 0 ? WD('no_escupiendo') :
      (p[0] < M.MINX - 30 || p[0] > M.MAXX + 30 || p[1] < M.MINY - 30 || p[1] > M.MAXY + 30) ? WD('no_llega') : '';
    if (porque && (juego.empezado || s0.steps)) {
      juego.fx.push({k: 'no', x: Math.max(160, Math.min(1280, p[0])), y: Math.max(140, Math.min(640, p[1])), t: s0.t,
        txt: porque, ms: performance.now()});
    }
    if (juego.s.steps) {
      var hx = M.idiv(juego.s.x, M.SUB), hy = M.idiv(juego.s.y, M.SUB);
      toca(Math.hypot(p[0] - hx, p[1] - hy) < 30 ? ['q'] : ['f', p[0], p[1]]);
      return;
    }
    arrastra = true;
    toca(['g', p[0], p[1]]);
  });
  on(window, 'pointermove', function(e) {
    if (arrastra && juego && !juego.s.steps) {
      juego.objetivo = enEscena(e);
    }
  });
  function suelta() {
    arrastra = false;
  }
  on(window, 'pointerup', suelta);
  on(window, 'pointercancel', suelta);
  on(window, 'blur', suelta);
  var FLECHAS = {ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd'};
  on(window, 'keydown', function(e) {
    GO.root.classList.add('teclado');
    if (!juego || juego.bot) {
      return;
    }
    var s = juego.s, bx = M.idiv(s.x, M.SUB), by = M.idiv(s.y, M.SUB);
    if (FLECHAS[e.code]) {
      e.preventDefault();
      juego.teclas[FLECHAS[e.code]] = 1;
      if (s.steps) {
        var k = FLECHAS[e.code];
        toca(['f', bx + (k === 'r' ? 200 : k === 'l' ? -200 : 0), by + (k === 'd' ? 200 : k === 'u' ? -200 : 0)]);
      } else if (!juego.empezado) {
        toca(['g', bx + 200, by]);
      }
    } else if (e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      toca(s.steps ? ['q'] : ['g', bx, by]);
    } else if (e.code === 'KeyO' && !e.repeat) {
      toca(['o']);
    }
  });
  on(window, 'keyup', function(e) {
    if (FLECHAS[e.code] && juego) {
      juego.teclas[FLECHAS[e.code]] = 0;
    }
  });
  $('nariz').onclick = function() {
    toca(['o']);
  };
  $('quieta').onclick = function() {
    toca(['q']);
  };
  $('jugar').onclick = empieza;
  $('volver').onclick = function() {
    // In a game, back to the card (the game is not sent); on the card, out of the game.
    if (juego && !juego.s.over && $('entrada').hidden) {
      juego.s.over = 1;
      juego = null;
      Sonido.zumbido(0, 0);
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
      if (k === 'sonido' && mem.ajustes.sonido && juego && !juego.s.over) {
        Sonido.musica('dia');
      }
      // «Sin prisa» in the middle of a game: the log says so, and the hand shows the new controls at once.
      if (k === 'sinprisa' && juego && !juego.s.over && !!juego.s.steps !== !!mem.ajustes.sinprisa) {
        toca(['s']);
        $('pasos').hidden = !mem.ajustes.sinprisa;
        if (mem.ajustes.sinprisa) {
          var q = $('quieta'), pp = $('pasos');
          setTimeout(function() {
            mano(pp.offsetLeft + q.offsetLeft + q.offsetWidth / 2, pp.offsetTop + q.offsetTop + q.offsetHeight / 2,
              'aprieta', '');
            setTimeout(function() {
              mano(null);
            }, 2400);
          }, 300);
        }
      }
    };
  });
  on(document, 'visibilitychange', function() {
    if (document.hidden && juego) {
      juego.pausa = true;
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
      game.scene.remove('molt');
    } catch (e) {
      // Not added yet.
    }
    game.textures.getTextureKeys().forEach(function(k) {
      if (!antes.textures[k] && k.indexOf('molt.') === 0) {
        game.textures.remove(k);
      }
    });
    game.cache.json.getKeys().forEach(function(k) {
      if (!antes.json[k] && k.indexOf('molt.') === 0) {
        game.cache.json.remove(k);
      }
    });
    if (window.CM === CM) {
      window.CM = null;
    }
    if (GO.host) {
      GO.host.style.background = '';
    }
    GO.root.innerHTML = '';
  };
  return {close: close};
  };
})();
