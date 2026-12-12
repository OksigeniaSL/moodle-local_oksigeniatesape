/**
 * «Eslabón», the lake's food web: the game of a node `pond` of a scene, played in the moment of its place (app/pond.js
 * opens it). The student ties again the arrows the Embrollo cuts, from the food to the one that eats it, so that nobody
 * leaves the lake before the evening. This file draws and listens; the rules are in chainsim.js, which the server plays
 * again.
 *
 * - The engine is the place's, lent: the game is a scene of its own in it, at 1440 × 810, and goes with what it loaded
 *   when it closes.
 * - Its pictures and sounds come from the art packs of the site by their key (GO.url); its words, from the language
 *   strings; what the student's character remembers of it, from the server (each day takes its notes back).
 * - Each day ended goes out as one event of the scene, with the seed the server gave and its seal: the server says
 *   whether it was won and whether the star was kept.
 * - The world goes by the clock in steps of a twentieth of a second (ChainSim.step); Phaser draws as often as it can.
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
   *     (fn(left, top, width, height): where the canvas of the engine goes), base (the address of app/pond/), level,
   *     seed and seal (given by the server), memory (of the character), presented, names (druida, embrollo), text
   *     (fn(key, a)), texts (the lines), url (fn(key): a piece of the art packs), three (fn: three.js), still, muted,
   *     params (of the tests), onplay(event), onwon(), onleave().
   * @return {Object} close()
   */
  window.TesapePondGame = function(GO) {
  var M = window.ChainSim;
  var T = GO.texts.T;
  var Q = {get: function(k) {
    var v = (GO.params || {})[k];
    return v === undefined || v === null ? null : String(v);
  }};
  var U = GO.url;
  var WD = GO.text;
  var Sonido = window.TesapePondSound;
  var Kapo = window.TesapeFlyKapo;
  Sonido.url = U;
  var LANG = document.documentElement.lang || 'es';
  var W = 1440, H = 810, STEPMS = 1000 / M.TPS;
  var RAPIDO = parseFloat(Q.get('rapido') || '1') || 1;
  var BOT = Q.get('bot') || '';
  var NIVELES = ['charca', 'carrizal', 'fondo'];
  var NOMBRES = {charca: WD('charca'), carrizal: WD('carrizal'), fondo: WD('fondo')};
  // Each being: its label, and how a sentence names it.
  var SER = {};
  ['algas', 'ovas', 'pulga', 'caracol', 'renacuajo', 'alevin', 'larva', 'garza', 'cieno'].forEach(function(k) {
    SER[k] = [WD('ser_' + k), WD('ser_' + k + '_frase')];
  });
  var R = 58;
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

  // What the character remembers (from the server): places won and whether with the star, lines already said, days lost
  // in a row on each place, settings. It goes back with each day (notas): the device keeps nothing. A place never won
  // nor lost is played the first time (its practice cut), as the server decides.
  var M0 = GO.memory || {};
  var mem = {ganado: {}, estrella: {}, dicho: {}, derrotas: Object.assign({}, M0.loss || {}), jugado: {},
    ajustes: {sinprisa: GO.calm && GO.calm() !== null ? !!GO.calm() : !!(M0.set || {}).calm, menos: !!(M0.set || {}).less, sonido: !(M0.set || {}).mute && !GO.muted}};
  Object.keys(M0.won || {}).forEach(function(l) {
    mem.ganado[l] = 1;
    mem.jugado[l] = 1;
    if (M0.won[l] >= 2) {
      mem.estrella[l] = 1;
    }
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
    // Nothing to keep on the device: the notes go with the next day.
  }
  function notas() {
    return {seen: Object.keys(mem.dicho).filter(function(k) {
      return /^[a-z0-9_]{1,20}$/.test(k);
    }), set: {calm: !!mem.ajustes.sinprisa, less: !!mem.ajustes.menos, mute: !mem.ajustes.sonido}};
  }
  /** The days of this node so far: the k-th has its own seed, the same the server gives it. */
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
  GO.root.innerHTML = '<div id="sprite"></div><div id="marco"><div class="ao-escena" id="escena">' +
    '<canvas id="kapo" width="300" height="240" aria-hidden="true"></canvas>' +
    '<div class="ao-hud" id="hud" hidden><div class="ao-cena ln-seres" id="seres" aria-label="' + esc(WD('seres_label')) +
    '"></div><div class="ao-noche ln-dia" id="dia" aria-label="' + esc(WD('dia_label')) + '"><svg class="ao-luna">' +
    '<use href="#ln-sol"/></svg><i id="dia-barra"></i><svg class="ao-sol"><use href="#ln-tarde"/></svg>' +
    '<span id="dia-texto"></span></div></div>' +
    '<button type="button" class="btn jg-esquina" id="volver">' + icono('ln-volver') + '<span>' + esc(WD('volver')) +
    '</span></button>' +
    '<button type="button" class="btn jg-esquina" id="pausa" aria-pressed="false">' + icono('ln-pausa') + '<span>' +
    esc(WD('pausa')) + '</span></button>' +
    '<button type="button" class="btn jg-esquina" id="ajustes" aria-expanded="false" aria-controls="panel-ajustes"><span>' +
    esc(WD('ajustes')) + '</span></button>' +
    '<div class="ao-entrada cm-en-pausa" id="en-pausa" hidden><div class="ao-tarjeta"><h2>' + esc(WD('en_pausa')) +
    '</h2><button type="button" class="btn btn-main ao-jugar" id="seguir-pausa">' + icono('ln-jugar') + esc(WD('seguir')) +
    '</button></div></div>' +
    '<div id="panel-ajustes" hidden>' + interruptor('sinprisa', WD('sinprisa')) +
    interruptor('menos', WD('menos_movimiento')) + interruptor('sonido', WD('sonido')) + '</div>' +
    '<div id="bocadillo" hidden><i></i><div><b class="quien"></b><p></p></div></div>' +
    '<div id="mano" hidden><i></i><img src="' + esc(GO.base + 'mano.svg') + '" alt=""><span></span></div>' +
    '<div id="gira"><p>' + esc(WD('gira')) + '</p></div>' +
    '<div class="ao-entrada" id="entrada"><div class="ao-tarjeta"><div class="ao-premio ln-portada" id="portada"><img src="' +
    esc(U('ui.pond.portada')) + '" alt="" width="200" height="160"></div><h1>' + esc(WD('tarjeta_1')) + '<br>' +
    esc(WD('tarjeta_2')) + '</h1><p class="ln-meta" id="meta-tarjeta"></p><ul class="ao-piedras" id="piedras" aria-label="' +
    esc(WD('nivel')) + '"></ul><button type="button" class="btn btn-main ao-jugar" id="jugar">' + icono('ln-jugar') +
    esc(WD('jugar')) + '</button></div></div>' +
    '<div class="ao-entrada" id="final" hidden></div><pre id="medidas" hidden></pre></div></div>';
  // The pictures the styles name, from the art packs.
  [['--pond-portrait-druida', 'portrait.druida-mayor'], ['--pond-cara-embrollo', 'ui.fly.cara-embrollo']].forEach(function(v) {
    var u = U(v[1]);
    GO.root.style.setProperty(v[0], u ? 'url("' + u + '")' : 'none');
  });
  GO.root.classList.toggle('menos', !!mem.ajustes.menos);

  var $ = function(id) {
    return GO.root.querySelector('#' + id);
  };
  var nivel = GO.level || 'charca';
  if (NIVELES.indexOf(nivel) < 0) {
    nivel = 'charca';
  }
  var juego = null;
  var LN = window.LN = {listo: false, juego: null, resultado: null, rapido: 0, envio: null,
    // For the tests: the size the painted scene is drawn at, and the box the touches are measured against.
    fondo: function() {
      return imgFondo && imgFondo.visible ? [imgFondo.displayWidth, imgFondo.displayHeight] : null;
    },
    caja: function() {
      var r = $('escena').getBoundingClientRect();
      return [r.left, r.top, r.width, r.height];
    }};

  // ---------- The game scales the scene whole; the bands of a screen taller than 16:9 carry on the lake ----------
  function escala() {
    var r = GO.host.getBoundingClientRect();
    var k = Math.min(r.width / W, r.height / H) || 1;
    var w = Math.round(W * k), h = Math.round(H * k);
    var left = Math.round((r.width - w) / 2), top = Math.round((r.height - h) / 2);
    GO.root.style.setProperty('--k', k);
    GO.host.style.background = 'linear-gradient(180deg, #a9d6ef 0 22%, #1d4a64 22% 100%)';
    if (GO.place) {
      GO.place(left, top, w, h);
    }
  }
  on(window, 'resize', escala);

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
    b.classList.toggle('abajo', !!abajo);
    b.querySelector('.quien').textContent = l.who === 'embrollo' ? GO.names.embrollo : GO.names.druida;
    b.querySelector('p').textContent = l.t;
    b.hidden = false;
    bocadilloHasta = performance.now() + 1600 + l.t.length * 60;
    return true;
  }
  // Lines in a row: each waits for the one before it to be read.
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
  // For the checks: a point of the curve of arrow k.
  LN.punto = function(k, u) {
    var l = juego.s.links[k];
    return curva(juego.c.beings[l[0]], juego.c.beings[l[1]], k, u);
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

  // The drawn hand: still, pressing, or travelling from one point to another (a drag), in scene pixels.
  function mano(x, y, modo, texto) {
    var m = $('mano');
    if (x === null || Q.get('callado')) {
      m.hidden = true;
      if (juego) {
        juego.guia = null;
      }
      return;
    }
    m.hidden = false;
    m.querySelector('span').textContent = texto || '';
    m.style.left = x + 'px';
    m.style.top = y + 'px';
    m.classList.toggle('aprieta', modo === 'aprieta');
    m.classList.remove('arrastra');
    dentro(m, x);
  }
  // The hand's words stay inside the scene: the span is moved along its line when it would go out by a side.
  function dentro(m, x) {
    var sp = m.querySelector('span'), w = sp.offsetWidth;
    if (!w) {
      return;
    }
    var izq = x - w * 0.3, dx = 0;
    if (izq < 14) {
      dx = 14 - izq;
    } else if (izq + w > W - 14) {
      dx = W - 14 - (izq + w);
    }
    sp.style.marginLeft = dx + 'px';
  }
  function guiaArrastre(a, b, texto) {
    if (Q.get('callado') || !juego) {
      return;
    }
    juego.guia = {a: a, b: b, t0: performance.now(), texto: texto};
  }

  // ---------- The card: the three places ----------
  function abierto(l) {
    // In the adventure, each level is its own place on the path: the card plays the level of the node.
    return l === GO.level || !!Q.get('abre');
  }
  function metaTexto(l) {
    return WD(M.LEVELS[l].miss ? 'meta_uno_txt' : 'meta_nadie_txt') + ' ☆ ' + META_ESTRELLA[l] + '.';
  }
  // The star of each place: in the pond nobody may leave anyway, so its star asks for no ring in red; in the others,
  // for nobody missing.
  var META_ESTRELLA = {charca: WD('estrella_rojo'), carrizal: WD('estrella_nadie'), fondo: WD('estrella_nadie')};
  function estrellaDe(l, r) {
    return !!r.won && (l === 'charca' ? !r.reds : !r.missing);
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
      b.innerHTML = '<img class="ln-icono" src="' + esc(U('piedra.eslabon.' + l)) + '" alt="" width="96" height="72">' +
        (b.disabled ? '<svg class="ao-cerrada" aria-hidden="true"><use href="#ln-candado"/></svg>' : '') +
        '<span>' + esc(NOMBRES[l]) + '</span>' +
        (mem.estrella[l] ? '<span class="ao-marca ln-ganada">★</span>' :
          (abierto(l) ? '<span class="ao-marca ln-por-ganar" title="' + esc(META_ESTRELLA[l]) + '">☆</span>' : ''));
      if (!abierto(l)) {
        return;
      }
      b.onclick = function() {
        nivel = l;
        tarjeta();
      };
      li.appendChild(b);
      ul.appendChild(li);
    });
    $('meta-tarjeta').textContent = metaTexto(nivel);
    if (imgVerde) {
      imgVerde.setAlpha(0);
    }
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
    $('hud').hidden = true;
    $('bocadillo').hidden = true;
    mano(null);
    Sonido.musica(null);
  }

  // ---------- Phaser: one scene; the lake drawn once a place, and Graphics redrawn each frame ----------
  var scene = null, gFondo = null, gAgua = null, gL = null, gLd = null, gB = null, gBub = null, gTop = null, fondoDe = null;
  var imgSer = [], txtSer = [], imgBub = [], txtBub = [], txtFl = [], txtGiro = [], imgEmb = null, rotulos = [];
  var imgFondo = null, imgVerde = null, fondoArteDe = null;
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
    game.scene.add('pond', {key: 'pond', preload: carga, create: crea, update: actualiza}, true);
    escala();
  });
  // The drawn beings (being.eslabon.*, 512 × 512, the figure inside a circle of 470 px) and the Embrollo with scissors
  // (spr.eslabon.embrollo: a sheet of 42 frames drawn at double size, its clips, its anchor and the point where the
  // scissors cut, frame by frame).
  var CODIGOS = ['algas', 'ovas', 'pulga', 'caracol', 'renacuajo', 'alevin', 'larva', 'garza', 'cieno'];
  var AEMB = null;
  function carga() {
    CODIGOS.forEach(function(k) {
      this.load.image('pond.ser.' + k, U('being.eslabon.' + k));
    }, this);
    this.load.json('pond.anim.emb', U('anim.spr.eslabon.embrollo'));
    this.load.spritesheet('pond.emb', U('spr.eslabon.embrollo'), {frameWidth: 274, frameHeight: 334});
  }
  function arteDe(code) {
    return U('being.eslabon.' + code);
  }
  function crea() {
    scene = this;
    AEMB = this.cache.json.get('pond.anim.emb');
    gFondo = this.add.graphics();
    imgFondo = this.add.image(0, 0, '__WHITE').setOrigin(0, 0).setScale(0.5).setVisible(false);
    imgVerde = this.add.image(0, 0, '__WHITE').setOrigin(0, 0).setScale(0.5).setVisible(false).setAlpha(0);
    gAgua = this.add.graphics();
    gLd = this.add.graphics().setAlpha(0.28);
    gL = this.add.graphics();
    gB = this.add.graphics();
    var i;
    for (i = 0; i < 9; i++) {
      imgSer.push(this.add.image(0, 0, 'pond.ser.algas').setVisible(false));
      txtSer.push(this.add.text(0, 0, '', {fontFamily: 'Lexend, sans-serif', fontSize: '22px', fontStyle: '700',
        color: '#ffffff', stroke: '#0b1a26', strokeThickness: 6}).setOrigin(0.5, 0).setVisible(false));
    }
    for (i = 0; i < 8; i++) {
      txtGiro.push(this.add.text(0, 0, '', {fontFamily: 'Lexend, sans-serif', fontSize: '30px', fontStyle: '700',
        color: '#e9defc', stroke: '#261846', strokeThickness: 4}).setOrigin(0.5, 0.5).setVisible(false));
    }
    for (i = 0; i < 10; i++) {
      txtFl.push(this.add.text(0, 0, '', {fontFamily: 'Lexend, sans-serif', fontSize: '17px', fontStyle: '700',
        color: '#fff7e0', stroke: '#3a2a14', strokeThickness: 5}).setOrigin(0.5, 0.5).setVisible(false));
    }
    gBub = this.add.graphics();
    for (i = 0; i < 9; i++) {
      txtBub.push(this.add.text(0, 0, '', {fontFamily: 'Lexend, sans-serif', fontSize: '17px', fontStyle: '700',
        color: '#b8401f'}).setOrigin(0.5, 0.5).setVisible(false));
    }
    for (i = 0; i < 18; i++) {
      imgBub.push(this.add.image(0, 0, 'pond.ser.algas').setVisible(false));
    }
    imgEmb = this.add.image(0, 0, 'pond.emb', 0).setVisible(false).setScale(AEMB.escala)
      .setOrigin(AEMB.ancla[0] / AEMB.frame[0], AEMB.ancla[1] / AEMB.frame[1]);
    gTop = this.add.graphics();
    for (var r = 0; r < 6; r++) {
      rotulos.push(this.add.text(0, 0, '', {fontFamily: 'Lexend, sans-serif', fontSize: '30px', fontStyle: '700',
        color: '#ffffff', stroke: '#1d1410', strokeThickness: 7}).setOrigin(0.5, 0.5).setVisible(false));
    }
    // What a being wants is never under the Embrollo (at 1024 he covered the heron's «Quiere comer»): the bubbles over
    // him, and the warnings over both.
    imgEmb.setDepth(1);
    gBub.setDepth(2);
    txtBub.concat(imgBub).forEach(function(o) {
      o.setDepth(2);
    });
    gTop.setDepth(3);
    rotulos.forEach(function(o) {
      o.setDepth(3);
    });
    // The child's own creature: its branch (fur, feathers or scales) and its colour, as the places draw it.
    var mio = GO.pet || {};
    Kapo.arranca($('kapo'), U('mdl.creature.2.' + (mio.coat || 'fur')) || U('mdl.creature.2.fur'), GO.three);
    $('kapo').style.filter = mio.filter && mio.filter !== 'none' ? mio.filter : '';
    LN.listo = true;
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
  // The lake in cross-section: the sky and the far shore up to the surface (y 150), the water darker as it goes down,
  // the reeds of each place, and the mud at the bottom. The painted lake takes its place when it loads.
  var SUP = 150, LODO = 735;
  // The painted lake for the place being played (the scene and its green water, 2880 × 1620 at 0.5);
  // the other places' are let go. Until they load, the lake drawn here.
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
    var claves = ['scene.eslabon.' + lv, 'layer.eslabon.' + lv + '.verde'];
    var listo = function() {
      if (fondoArteDe === lv) {
        return;
      }
      fondoArteDe = lv;
      imgFondo.setTexture('pond.' + claves[0]).setDisplaySize(W, H).setVisible(true);
      imgVerde.setTexture('pond.' + claves[1]).setVisible(true);
      NIVELES.forEach(function(otro) {
        if (otro !== lv) {
          ['scene.eslabon.' + otro, 'layer.eslabon.' + otro + '.verde'].forEach(function(k) {
            if (scene.textures.exists('pond.' + k)) {
              scene.textures.remove('pond.' + k);
            }
          });
        }
      });
    };
    if (claves.every(function(k) {
      return scene.textures.exists('pond.' + k);
    })) {
      listo();
      return;
    }
    imgFondo.setVisible(false);
    imgVerde.setVisible(false);
    fondoArteDe = null;
    claves.forEach(function(k) {
      scene.load.image('pond.' + k, U(k));
    });
    scene.load.once('complete', listo);
    scene.load.start();
  }
  function fondo(lv) {
    asegura(lv);
    if (fondoDe === lv) {
      return;
    }
    fondoDe = lv;
    var g = gFondo, i;
    g.clear();
    g.fillGradientStyle(0x9fd4f2, 0x9fd4f2, 0xe8f4e0, 0xe8f4e0, 1);
    g.fillRect(0, 0, W, SUP);
    g.fillStyle(0x7fae78, 1);
    for (i = 0; i < 14; i++) {
      var hx = i * 110 + hash(i + 3) * 60;
      g.fillEllipse(hx, SUP + 4, 260, 70 + hash(i + 9) * 50);
    }
    g.fillGradientStyle(0x4f9fc4, 0x4f9fc4, 0x1d4a64, 0x1d4a64, 1);
    g.fillRect(0, SUP, W, LODO - SUP);
    // Light from above, in soft bands.
    for (i = 0; i < 7; i++) {
      var lx = 120 + i * 210 + hash(i + 40) * 80;
      g.fillStyle(0xffffff, 0.05);
      g.fillTriangle(lx - 30, SUP, lx + 50, SUP, lx + 160, LODO);
    }
    g.lineStyle(3, 0xd9f2ff, 0.7);
    g.beginPath();
    g.moveTo(0, SUP);
    for (var xx = 0; xx <= W; xx += 30) {
      g.lineTo(xx, SUP + Math.sin(xx / 45) * 3);
    }
    g.strokePath();
    // The reeds: a few at the pond's edge, a bed of them in the reed bed.
    var juncos = lv === 'carrizal' ? 26 : 9;
    for (i = 0; i < juncos; i++) {
      var jx = (i < juncos / 2 ? 20 + i * 22 : W - 20 - (i - juncos / 2) * 22) + hash(i + 70) * 14;
      var top = SUP - 70 - hash(i + 80) * 60;
      g.lineStyle(7, i % 2 ? 0x5f8d3e : 0x4f7a34, 1);
      g.beginPath();
      g.moveTo(jx, LODO);
      g.lineTo(jx + (hash(i + 90) - 0.5) * 30, top);
      g.strokePath();
      if (i % 3 === 0) {
        g.fillStyle(0x7a4a24, 1);
        g.fillRoundedRect(jx - 7 + (hash(i + 90) - 0.5) * 24, top + 10, 14, 44, 6);
      }
    }
    g.fillStyle(0x4a3a2a, 1);
    g.fillRect(0, LODO, W, H - LODO);
    g.fillStyle(0x5d4a34, 1);
    for (i = 0; i < 40; i++) {
      g.fillEllipse(hash(i + 300) * W, LODO + 8 + hash(i + 400) * 60, 30 + hash(i + 500) * 50, 10 + hash(i + 600) * 10);
    }
    if (lv === 'fondo') {
      g.fillStyle(0x6b5238, 1);
      g.fillEllipse(720, LODO + 20, 520, 70);
    }
  }

  // ---------- A day ----------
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
    imgVerde.setAlpha(0);
    var botones = BOT ? null : 1;
    juego = LN.juego = {
      s: s, c: c, seed: seed, opts: opts, log: [], cola: [], acc: 0, ultimo: performance.now(), pausa: false,
      bot: BOT ? window.ChainBots.make(BOT, seed * 7919 + 13) : null, fx: [], lineas: [], lineaHasta: 0, sel: -1,
      arr: null, guia: null, faltas: [], nota: [], cortes: {}, giro: {}, ultimoPulso: 0, olfato: null,
      tarde10: 0, prevE: s.e.slice(), botones: botones, rebote: {}, hambreVisto: {}
    };
    $('entrada').hidden = true;
    $('final').hidden = true;
    $('hud').hidden = false;
    $('kapo').classList.remove('apagado');
    pintaSeres();
    // The opening: the Embrollo boasts the mistake of the age; the druid says the goal and the rule of the place.
    var abre = {charca: [GO.presented ? 'meta_nadie' : 'e_presenta', 'meta_nadie', 'flecha', 'aro'], carrizal: ['e_carrizal', 'meta_uno', 'dos'],
      fondo: ['e_fondo', 'meta_uno', 'restos']}[nivel];
    if (opts.ease === 1) {
      abre.push('ayuda');
    } else if (opts.ease === 2) {
      abre.push('ayuda2');
    }
    if (s.steps) {
      abre.push('sinprisa_on');
    }
    enCola(abre);
    // The day waits for the first touch: the hand shows where, on open water far from every being and its name.
    if (!juego.bot) {
      var libres = [[1060, 600], [720, 430], [620, 660], [1250, 660], [880, 560]], lejos = libres[0], dmax = -1;
      libres.forEach(function(q) {
        var d = Math.min.apply(null, c.beings.map(function(b) {
          return Math.min(Math.hypot(q[0] - b.x, q[1] - b.y), Math.hypot(q[0] - b.x, q[1] + 96 - b.y - R - 30));
        }));
        if (d > dmax) {
          dmax = d;
          lejos = q;
        }
      });
      setTimeout(function() {
        if (juego && !juego.s.started && !juego.s.over) {
          juego.manoInicio = 1;
          mano(lejos[0], lejos[1], 'aprieta', WD('toca_empezar'));
        }
      }, 2600);
    }
    Sonido.musica('dia');
    Sonido.prisa(0);
  }

  function toca(a) {
    if (!juego || juego.s.over) {
      return;
    }
    if (!juego.s.started && a[0] !== 'g' && a[0] !== 's') {
      juego.cola.push(['g']);
    }
    juego.cola.push(a);
  }

  // The druid's bubble never hides a hunger cloud, an arrow cut, turned or under the scissors, the hand or the creature:
  // of six places along the top and the bottom, the first that touches none of them (or the one that touches least).
  function colocaBocadillo() {
    var b = $('bocadillo'), s = juego.s, c = juego.c, w = b.offsetWidth, h = b.offsetHeight;
    if (!w) {
      return;
    }
    var malos = (juego.nubes || []).slice();
    s.links.forEach(function(l, k) {
      if ((l[3] !== 1 || k === s.warnk || k === s.warnk2) && !s.gone[l[0]] && !s.gone[l[1]]) {
        var m = curva(c.beings[l[0]], c.beings[l[1]], k, 0.5);
        malos.push([m[0] - 60, m[1] - 70, m[0] + 60, m[1] + 40]);
      }
    });
    if (!$('mano').hidden) {
      var mx = parseFloat($('mano').style.left) || 0, my = parseFloat($('mano').style.top) || 0;
      malos.push([mx - 60, my - 20, mx + 60, my + 140]);
    }
    malos.push([0, 520, 260, 700]);
    // And the beings with their names, so that it covers none if it can help it.
    c.beings.forEach(function(be) {
      malos.push([be.x - R - 10, be.y - R - 10, be.x + R + 10, be.y + R + 46]);
    });
    var arriba = 104, abajo = H - 112 - h;
    var sitios = [[720, arriba], [168 + w / 2, arriba], [W - 20 - w / 2, arriba], [720, abajo], [290 + w / 2, abajo],
      [W - 20 - w / 2, abajo], [720, H - 20 - h], [720, 330]];
    var mejor = sitios[0], menos = 1e12;
    for (var i = 0; i < sitios.length; i++) {
      var x0 = sitios[i][0] - w / 2, y0 = sitios[i][1], x1 = x0 + w, y1 = y0 + h, area = 0;
      malos.forEach(function(r) {
        var ox = Math.min(x1, r[2]) - Math.max(x0, r[0]), oy = Math.min(y1, r[3]) - Math.max(y0, r[1]);
        if (ox > 0 && oy > 0) {
          area += ox * oy;
        }
      });
      if (area < menos) {
        menos = area;
        mejor = sitios[i];
      }
      if (!area) {
        break;
      }
    }
    b.classList.remove('abajo');
    b.style.left = mejor[0] + 'px';
    b.style.top = mejor[1] + 'px';
    b.style.bottom = 'auto';
  }

  function actualiza() {
    var now = performance.now();
    if (bocadilloHasta && now > bocadilloHasta) {
      $('bocadillo').hidden = true;
      bocadilloHasta = 0;
    }
    if (juego && !$('bocadillo').hidden) {
      colocaBocadillo();
    }
    if (!juego) {
      dibuja();
      return;
    }
    // The lines in a row.
    if (juego.lineas.length && now > juego.lineaHasta && !juego.s.over) {
      var k = juego.lineas.shift();
      if (di(k, k === 'ayuda' || k === 'ayuda2' || k === 'espera' || k.indexOf('meta') === 0)) {
        juego.lineaHasta = now + 1700 + T[k].t.length * 60;
      }
    }
    var s = juego.s;
    var dt = Math.min(now - juego.ultimo, 250);
    juego.ultimo = now;
    if (!s.over && !juego.pausa) {
      // In «Sin prisa» the lake goes at half pace (and the Embrollo, in the simulator, waits for everyone to eat).
      juego.acc += dt * (LN.rapido || RAPIDO) * (s.steps ? 0.5 : 1);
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
    dibuja();
    hud();
  }

  function paso() {
    var s = juego.s;
    if (juego.bot) {
      if (s.steps && s.started && M.waiting(s) && !juego.cola.length) {
        var b = juego.bot;
        b.busy = 0;
        b.look = 0;
        b.plan = null;
        b.think(s, juego.c);
        juego.cola.push(b.plan || ['w']);
        b.plan = null;
        b.busy = 0;
      } else if (!s.steps || !s.started) {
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
    juego.prevE = s.e.slice();
    M.step(s, acts, juego.c);
    if (s.started && juego.manoInicio) {
      juego.manoInicio = 0;
      if (!juego.guia) {
        mano(null);
      }
    }
    eventos(s);
    if (s.over) {
      termina();
    }
  }

  function pan(x) {
    return Math.max(-0.8, Math.min(0.8, (x - W / 2) / (W / 2)));
  }
  function medio(k) {
    var l = juego.s.links[k], c = juego.c;
    return curva(c.beings[l[0]], c.beings[l[1]], k, 0.5);
  }
  function palabra(texto, x, y, color) {
    juego.fx.push({k: 'txt', txt: texto, x: x, y: y, ms: performance.now(), color: color || '#ffffff'});
  }
  function eventos(s) {
    var c = juego.c;
    s.ev.forEach(function(e) {
      var k = e[0], p;
      if (k === 'aviso') {
        p = medio(e[1]);
        Sonido.toca('aviso', {pan: pan(p[0])});
        if (s.warnk2 >= 0 && e[1] === s.warnk2) {
          di('dos_tijeras');
        }
        if (e[2] === 'corta') {
          di('aviso');
        }
      } else if (k === 'corta') {
        p = medio(e[1]);
        juego.cortes[e[1]] = performance.now();
        juego.embClip = {name: 'corta', ms: performance.now()};
        Sonido.toca('corta', {pan: pan(p[0])});
        juego.fx.push({k: 'snip', x: p[0], y: p[1], ms: performance.now()});
        // The first cut of the first day is the practice: the day stands still, the hand drags the thread again from the
        // food to the one that eats it, and the druid says so.
        if (s.practice && !juego.bot) {
          var l = s.links[e[1]];
          di('corte', true);
          guiaArrastre(l[0], l[1], WD('de_la_comida'));
          enCola(['arrastra']);
        } else if (nivel !== 'charca' && !juego.bot && !mem.dicho.dos_mano) {
          // In the web, the first cut of a being that eats two things: the hand ties the other food.
          var be = c.beings[s.links[e[1]][1]];
          if (be.k === 'c' && be.foods.length > 1) {
            var otra = be.foods.filter(function(f) {
              return f !== s.links[e[1]][0] && !s.gone[f];
            })[0];
            if (otra !== undefined) {
              mem.dicho.dos_mano = 1;
              guarda();
              guiaArrastre(otra, s.links[e[1]][1], WD('otra_comida'));
              enCola(['dos']);
            }
          }
        }
      } else if (k === 'gira') {
        p = medio(e[1]);
        juego.giro[e[1]] = performance.now();
        juego.embClip = {name: 'gira', ms: performance.now()};
        Sonido.toca('gira', {pan: pan(p[0])});
        if (di('gira') && !juego.bot) {
          mano(p[0], p[1], 'aprieta', WD('tocala'));
          setTimeout(function() {
            if (juego && juego.guia === null) {
              mano(null);
            }
          }, 3500);
        }
      } else if (k === 'arregla') {
        p = medio(e[1]);
        Sonido.toca('arregla', {pan: pan(p[0])});
        palabra(WD('bien'), p[0], p[1] - 30, '#c9f2a0');
        di('arregla');
        if (!mem.arreglo) {
          mem.arreglo = 1;
          guarda();
        }
        mano(null);
      } else if (k === 'ata') {
        var la = s.links[e[1]];
        p = medio(e[1]);
        Sonido.toca('ata', {pan: pan(p[0])});
        juego.fx.push({k: 'ata', link: e[1], ms: performance.now()});
        juego.rebote[la[1]] = performance.now();
        di('ata');
        if (e[2] && la[2] === 'f' && M.fed(s, la[1]) >= 2) {
          palabra(WD('otra_comida_ex'), p[0], p[1] - 30, '#c9f2a0');
        }
        if (la[2] === 'r' || la[2] === 'n') {
          di('nutrientes');
        }
        if (juego.guia && juego.guia.a === la[0] && juego.guia.b === la[1]) {
          mano(null);
        }
      } else if (k === 'practica') {
        di('practica', true);
        juego.olioSolo = 1;
        // Now the creature shows what it is for: it smells the arrow the Embrollo will go for next.
        if (!juego.bot) {
          setTimeout(function() {
            if (juego && !juego.s.over) {
              olfatea(true);
            }
          }, 2200);
        }
      } else if (k === 'enfada') {
        juego.enfado = performance.now();
        Sonido.toca('reves', {vol: 0.8});
        palabra(WD('grrr'), juego.emb[0], juego.emb[1] - 80, '#ffb0a0');
        di('enfada');
      } else if (k === 'esquiva') {
        juego.susto = performance.now();
        palabra(WD('jeje'), juego.emb[0], juego.emb[1] - 70, '#e9defc');
        di('no_espanta');
      } else if (k === 'ya') {
        p = medio(e[1]);
        palabra(WD('ya_atado'), p[0], p[1] - 30);
      } else if (k === 'deshilachado') {
        // A cut thread whose eater has another food: frayed for a while. The other food can be tied.
        p = medio(e[1]);
        Sonido.toca('reves', {vol: 0.6});
        palabra(WD('deshilachado'), p[0], p[1] - 30, '#ffd27a');
        di('deshilachado');
      } else if (k === 'reves') {
        var ra = c.beings[e[1]], rb = c.beings[e[2]];
        Sonido.toca('reves', {pan: pan((ra.x + rb.x) / 2)});
        juego.fx.push({k: 'mal', a: e[1], b: e[2], ms: performance.now()});
        palabra(WD('al_reves'), (ra.x + rb.x) / 2, (ra.y + rb.y) / 2 - 30, '#ffb0a0');
        di('reves');
      } else if (k === 'nocome') {
        var na = c.beings[e[1]], nb = c.beings[e[2]];
        Sonido.toca('reves', {pan: pan((na.x + nb.x) / 2)});
        juego.fx.push({k: 'mal', a: e[1], b: e[2], ms: performance.now()});
        palabra(WD(nb.k === 'p' ? 'plantas_no' : 'no_se_lo_come'), (na.x + nb.x) / 2, (na.y + nb.y) / 2 - 30,
          '#ffb0a0');
        di('nocome');
      } else if (k === 'sefue') {
        var sb = c.beings[e[1]];
        palabra(WD('se_fue_lago'), sb.x, sb.y - R - 20, '#cfe6ff');
      } else if (k === 'hambre') {
        var hb = c.beings[e[1]];
        Sonido.toca('hambre', {pan: pan(hb.x)});
        if (hb.k === 'd') {
          di('cieno_hambre');
        } else {
          di('hambre');
        }
        // The first time someone is hungry, the creature smells it out by itself, with a trail of smell from its nose:
        // so the child sees what it is for. The next time, if the child has not touched it yet, the hand shows where.
        if (!juego.bot && !juego.olioSolo && !mem.tocoKapo) {
          juego.olioSolo = 1;
          olfatea(true);
        } else if (!juego.bot && !mem.tocoKapo && !juego.manoKapo) {
          juego.manoKapo = 1;
          mano(150, 590, 'aprieta', WD('toca_criatura_mano'));
          enCola(['toca_criatura']);
          setTimeout(function() {
            if (juego && juego.manoKapo === 1 && !juego.guia) {
              mano(null);
            }
          }, 5000);
        }
      } else if (k === 'falta') {
        var fb = c.beings[e[1]];
        Sonido.toca('falta', {pan: pan(fb.x)});
        juego.faltas.push({i: e[1], why: e[2], who: e[3].slice()});
        juego.fx.push({k: 'sefue', i: e[1], ms: performance.now()});
        e[3].forEach(function(j) {
          juego.fx.push({k: 'nota', i: j, ms: performance.now() + 900});
        });
        di('sefue', false, true);
        if (e[3].length) {
          enCola(['notan']);
        }
      } else if (k === 'flor') {
        Sonido.toca('flor');
        enCola(['flor', 'oscuro']);
      } else if (k === 'clara') {
        Sonido.toca('clara');
        di('clara');
      } else if (k === 'espera' && !juego.esperaVista) {
        juego.esperaVista = 1;
      }
    });
    // Energy that arrives: a tiny bell now and then, not on every step.
    if (s.t - juego.ultimoPulso > 24 && !s.over && s.started) {
      juego.ultimoPulso = s.t;
      var vivos = 0;
      s.links.forEach(function(l) {
        if (l[3] === 1 && !s.gone[l[0]] && !s.gone[l[1]]) {
          vivos++;
        }
      });
      if (vivos) {
        Sonido.toca('pulso', {rate: [1, 1.1225, 1.2599, 1.3348, 1.4983][s.t % 5], vol: 0.6});
      }
    }
    // In the bottom: a plant without the mud's nutrients goes pale.
    if (c.decomposer >= 0 && !juego.bot) {
      for (var i = 0; i < c.beings.length; i++) {
        if (c.beings[i].k === 'p' && !s.gone[i] && !M.nourished(s, c, i) && s.e[i] < 500) {
          di('palida');
        }
      }
    }
    var cfg = M.LEVELS[nivel];
    if (!juego.tarde10 && s.t >= cfg.day - 10 * M.TPS && !s.over) {
      juego.tarde10 = 1;
      di('quedan');
    }
    Sonido.prisa(Math.max(0, (s.t / cfg.day - 0.6) / 0.4));
  }

  // ---------- The end ----------
  function termina() {
    var s = juego.s, r = M.result(s);
    LN.resultado = r;
    mem.jugado[nivel] = 1;
    // The day goes out as an event of the node, with the seed the server gave: the server plays it again.
    LN.envio = {pond: {v: M.V, level: nivel, steps: juego.opts.steps, log: M.pack(juego.log), seed: GO.seed,
      seal: GO.seal, notes: notas()}};
    jugadas++;
    if (GO.onplay) {
      GO.onplay(LN.envio);
    }
    Sonido.musica(null);
    juego.pausa = false;
    $('en-pausa').hidden = true;
    mano(null);
    var estrella = estrellaDe(nivel, r), nueva = estrella && !mem.estrella[nivel];
    if (r.won) {
      ganadoAqui = true;
      mem.ganado[nivel] = 1;
      if (estrella) {
        mem.estrella[nivel] = 1;
      }
      mem.derrotas[nivel] = 0;
      guarda();
      Sonido.toca('gana');
      di(r.missing ? 'gana_uno' : 'gana', true);
      if (estrella) {
        Sonido.toca('clara');
      }
      setTimeout(function() {
        di('e_gana');
      }, 2200);
      setTimeout(function() {
        final(r, nueva);
      }, 3600);
    } else {
      mem.derrotas[nivel] = (mem.derrotas[nivel] || 0) + 1;
      guarda();
      Sonido.toca('pierde');
      setTimeout(function() {
        final(r, false);
        di(nivel === 'charca' ? 'pierde_cadena' : 'pierde', true);
      }, 1800);
    }
  }
  function lista(nombres) {
    if (nombres.length < 2) {
      return nombres.join('');
    }
    return nombres.slice(0, -1).join(', ') + WD('y') + nombres[nombres.length - 1];
  }
  // The end card, read at a glance: the title, the star, the fact in big letters with the child's own chain under it,
  // and one sentence. On a loss, who left and the one piece of advice that would have helped most.
  function final(r, nueva) {
    var s = juego.s, c = juego.c, f = $('final');
    var cara = function(code, txt, clase) {
      return '<figure class="' + (clase || '') + '"><i style="background-image:url(' + esc(arteDe(code)) + ')"></i><span>' +
        esc(txt) + '</span></figure>';
    };
    var html = '<div class="ao-tarjeta ao-fin">';
    html += '<h2>' + esc(WD(r.won ? (r.missing ? 'fin_vivo' : 'fin_nadie') :
      (nivel === 'charca' ? 'fin_cadena' : 'fin_demasiados'))) + '</h2>';
    if (estrellaDe(nivel, r)) {
      html += '<p class="ln-estrella' + (nueva ? ' nueva' : '') + '"><b>★</b> ' + esc(WD(nivel === 'charca' ? 'sin_rojo' :
        'sin_faltar')) + (nueva ? ': ' + esc(WD('nueva_' + nivel)) : '') + '</p>';
    } else if (r.won) {
      html += '<p class="ln-estrella sin"><b>☆</b> ' + esc(WD(nivel === 'charca' ? 'otra_rojo' : 'otra_nadie')) + '</p>';
    }
    if (!r.won) {
      // Who left and who noticed (the first to leave), and the advice.
      html += '<div class="ln-cadena">';
      c.beings.forEach(function(b, i) {
        if (s.gone[i]) {
          html += cara(b.code, WD('se_fue'), 'fuera');
        }
      });
      html += '</div>';
      var fa = juego.faltas[0];
      if (fa) {
        var nombre = SER[c.beings[fa.i].code][1];
        nombre = nombre.charAt(0).toUpperCase() + nombre.slice(1);
        html += '<p class="ln-dato">' + esc(WD(fa.why === 0 ? 'sin_comida' : fa.why === 1 ? 'sin_fuerza' : 'sin_luz', nombre) +
          (fa.who.length ? WD(fa.who.length > 1 ? 'lo_notaron' : 'lo_noto', lista(fa.who.map(function(j) {
            return SER[c.beings[j].code][1];
          }))) : WD('punto'))) + '</p>';
      }
      var consejo;
      if (r.reverses >= 2) {
        consejo = 'consejo_reves';
      } else if (nivel === 'fondo' && juego.faltas.some(function(q) {
        return c.beings[q.i].k !== 'c';
      })) {
        consejo = 'consejo_cieno';
      } else if (nivel !== 'charca' && !r.news) {
        consejo = 'consejo_dos';
      } else {
        consejo = 'consejo_tijeras';
      }
      html += '<p class="ln-consejo">' + esc(WD(consejo)) + '</p>';
    } else if (nivel === 'charca') {
      var kg = function(n) {
        return WD('kg', n.toLocaleString(LANG));
      };
      html += '<p class="ln-grande">' + esc(WD('charca_grande')) + '</p><div class="ln-cadena">' +
        cara('algas', kg(1000)) + '<b>÷10</b>' + cara('pulga', kg(100)) + '<b>÷10</b>' + cara('alevin', kg(10)) +
        '<b>÷10</b>' + cara('garza', kg(1)) + '</div><p class="ln-dato">' + esc(WD('dato_charca_txt')) + '</p>';
    } else if (nivel === 'carrizal') {
      html += '<p class="ln-grande">' + esc(WD('carrizal_grande')) + '</p><div class="ln-cadena">' +
        cara('alevin', WD('carrizal_a')) + '<b>→</b>' + cara('pulga', WD('carrizal_b')) + '<b>→</b>' +
        cara('algas', WD('carrizal_c')) + '</div><p class="ln-dato">' + esc(WD('dato_carrizal_txt')) + '</p>';
    } else {
      html += '<p class="ln-grande">' + esc(WD('fondo_grande')) + '</p><div class="ln-cadena">' +
        cara('caracol', WD('fondo_a')) + '<b>→</b>' + cara('cieno', WD('fondo_b')) + '<b>→</b>' + cara('algas', WD('fondo_c')) +
        '</div><p class="ln-dato">' + esc(WD('dato_fondo_txt')) + '</p>';
    }
    html += '' + (ganadoAqui && !r.won ? '<p class="mg-ya">' + esc(WD('ya')) + '</p>' : '') + '<div class="ao-botones">';
    // Won, the node goes on (the place takes it from there); lost, another day or back to the card.
    if (r.won) {
      // «Mejorar marca» apart and small, under «Seguir»: the place is won already, whatever comes after.
      html += '<button type="button" class="btn btn-main" id="seguir">' + esc(WD('seguir')) + '</button></div>' +
        '<div><button type="button" class="mg-mejorar" id="otra">' + esc(WD('mejorar')) + '</button>';
    } else if (ganadoAqui) {
      // A play to better the mark, lost: the place stays won, and «Seguir» goes on from here.
      html += '<button type="button" class="btn btn-main" id="seguir">' + esc(WD('seguir')) + '</button>' +
        '<button type="button" class="btn ao-secundario" id="otra">' + esc(WD('otra')) + '</button>';
    } else {
      html += '<button type="button" class="btn btn-main" id="otra"><svg aria-hidden="true"><use href="#ln-jugar"/></svg>' +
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
      di(nivel === 'charca' ? 'record_rojo' : 'record', true);
    }
    if (r.won) {
      di('dato_' + nivel);
    }
  }

  // ---------- The HUD ----------
  function pintaSeres() {
    var box = $('seres'), c = juego.c;
    var html = '';
    c.beings.forEach(function(b, i) {
      html += '<i class="ln-ser" id="ser-' + i + '" title="' + esc(SER[b.code][0]) + '" style="background-image:url(' +
        esc(arteDe(b.code)) + ')"></i>';
    });
    html += '<b id="seres-meta"></b>';
    box.innerHTML = html;
  }
  function hud() {
    var s = juego.s, c = juego.c, cfg = M.LEVELS[nivel];
    c.beings.forEach(function(b, i) {
      var el = $('ser-' + i);
      if (!el) {
        return;
      }
      el.classList.toggle('fuera', !!s.gone[i]);
      el.classList.toggle('hambre', !s.gone[i] && necesita(i));
    });
    var quedan = c.beings.length - s.missing;
    var viva = nivel === 'charca' ? !s.reds : !s.missing;
    $('seres-meta').innerHTML = esc(WD('en_lago', {q: quedan, n: c.beings.length})) + '<small>' +
      esc(WD(cfg.miss ? 'puede_faltar' : 'que_no_falte')) + '</small><small class="ln-meta-estrella' + (viva ? '' :
      ' perdida') + '">' + (viva ? '☆ ' + esc(META_ESTRELLA[nivel]) : esc(WD('estrella_perdida'))) + '</small>';
    var k = Math.min(1, s.t / cfg.day);
    $('dia-barra').style.setProperty('--p', (k * 100) + '%');
    var seg = Math.ceil((cfg.day - s.t) / M.TPS);
    $('dia-texto').textContent = s.started ? (seg > 0 ? WD('tarde_en', seg) : WD('la_tarde')) : WD('hasta_tarde');
    $('dia').classList.toggle('clarea', seg <= 10 && s.started && !s.over);
    if (Q.get('medidas')) {
      $('medidas').hidden = false;
      $('medidas').textContent = 't ' + s.t + '  ' + c.beings.map(function(b, i) {
        return b.code + ' ' + s.e[i] + (s.gone[i] ? 'x' : '');
      }).join('  ') + '  bloom ' + s.bloom + '  links ' + s.links.map(function(l) {
        return l[0] + '>' + l[1] + ':' + l[3];
      }).join(' ');
    }
  }
  // What a being needs now that is drawn in its bubble: a consumer without an arrow of food, the mud without remains, a
  // plant without the mud's nutrients.
  function necesita(i) {
    var s = juego.s, c = juego.c, b = c.beings[i];
    if (s.gone[i]) {
      return 0;
    }
    if (b.k === 'c') {
      return M.fed(s, i) ? 0 : 1;
    }
    var kind = b.k === 'd' ? 'r' : 'n';
    if (b.k === 'p' && (c.decomposer < 0 || s.gone[c.decomposer])) {
      return 0;
    }
    for (var k = 0; k < s.links.length; k++) {
      var l = s.links[k];
      if (l[1] === i && l[2] === kind && l[3] === 1 && !s.gone[l[0]]) {
        return 0;
      }
    }
    return 1;
  }

  // ---------- Drawing ----------
  // The arrow from a to b: a soft curve that goes round the other medallions and their names, leaving each medallion
  // from its rim. Its bend is chosen once for each arrow (the beings do not move): the first of a few, from gentle to
  // wide and from one side to the other, that touches nothing else; failing that, the one that touches least.
  var BENDS = [0.12, -0.12, 0.3, -0.3, 0.5, -0.5, 0.72, -0.72, 0.95, -0.95];
  function geom(a, b, bend) {
    var dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    var cx = (a.x + b.x) / 2 - uy * bend * L, cy = (a.y + b.y) / 2 + ux * bend * L;
    var sx = cx - a.x, sy = cy - a.y, sl = Math.hypot(sx, sy) || 1;
    var ex = cx - b.x, ey = cy - b.y, el = Math.hypot(ex, ey) || 1;
    return [a.x + sx / sl * (R + 10), a.y + sy / sl * (R + 10), cx, cy, b.x + ex / el * (R + 16), b.y + ey / el * (R + 16)];
  }
  function enCurva(gm, u) {
    var v = 1 - u;
    return [v * v * gm[0] + 2 * v * u * gm[2] + u * u * gm[4], v * v * gm[1] + 2 * v * u * gm[3] + u * u * gm[5]];
  }
  function choques(gm, a, b) {
    var c = juego.c, n = 0;
    for (var j = 1; j < 20; j++) {
      var p = enCurva(gm, j / 20);
      if (p[0] < 20 || p[0] > W - 20 || p[1] < 110 || p[1] > H - 20) {
        n++;
      }
      for (var i = 0; i < c.beings.length; i++) {
        var o = c.beings[i];
        if (o === a || o === b) {
          continue;
        }
        var nombre = SER[o.code][0].length * 6.5 + 10;
        if (Math.hypot(p[0] - o.x, p[1] - o.y) < R + 24 ||
            (Math.abs(p[0] - o.x) < nombre && p[1] > o.y + R + 10 && p[1] < o.y + R + 50)) {
          n++;
        }
      }
    }
    return n;
  }
  function curvaDe(a, b, k) {
    juego.curvas = juego.curvas || {};
    var key = k + ':' + a.code + '>' + b.code;
    if (!juego.curvas[key]) {
      var mejor = null, menos = 1e9;
      for (var q = 0; q < BENDS.length; q++) {
        var gm = geom(a, b, BENDS[q]), ch = choques(gm, a, b);
        if (ch < menos) {
          menos = ch;
          mejor = gm;
        }
        if (!ch) {
          break;
        }
      }
      juego.curvas[key] = mejor;
    }
    return juego.curvas[key];
  }
  function curva(a, b, k, u) {
    return enCurva(curvaDe(a, b, k), u);
  }
  function trazo(g, a, b, k, u0, u1) {
    var N = 18;
    g.beginPath();
    for (var j = 0; j <= N; j++) {
      var p = curva(a, b, k, u0 + (u1 - u0) * j / N);
      if (j === 0) {
        g.moveTo(p[0], p[1]);
      } else {
        g.lineTo(p[0], p[1]);
      }
    }
    g.strokePath();
  }
  // Where a sign of an arrow goes (its ↺, its word): the first place along its curve that covers no being, no name and no
  // sign already placed; failing that, the one that covers least. The room it takes is kept for the next.
  function sitio(a, b, k, w, h) {
    var mejor = null, menos = 1e9;
    [0.5, 0.4, 0.6, 0.32, 0.68, 0.25, 0.75].some(function(u) {
      var p = curva(a, b, k, u), n = 0;
      juego.ocup.forEach(function(r) {
        if (p[0] - w / 2 < r[2] && p[0] + w / 2 > r[0] && p[1] - h / 2 < r[3] && p[1] + h / 2 > r[1]) {
          n++;
        }
      });
      if (n < menos) {
        menos = n;
        mejor = p;
      }
      return !n;
    });
    juego.ocup.push([mejor[0] - w / 2, mejor[1] - h / 2, mejor[0] + w / 2, mejor[1] + h / 2]);
    return mejor;
  }
  // The head of a turned arrow: at the food's end of the same curve, pointing at the food.
  function puntaAlReves(g, a, b, k, color) {
    var p = curva(a, b, k, 0), q = curva(a, b, k, 0.04), ang = Math.atan2(p[1] - q[1], p[0] - q[0]), t2 = 22;
    g.fillStyle(color, 1);
    g.fillTriangle(p[0] + Math.cos(ang) * 6, p[1] + Math.sin(ang) * 6,
      p[0] - Math.cos(ang - 0.5) * t2, p[1] - Math.sin(ang - 0.5) * t2,
      p[0] - Math.cos(ang + 0.5) * t2, p[1] - Math.sin(ang + 0.5) * t2);
  }
  function punta(g, a, b, k, u, color, talla) {
    var p = curva(a, b, k, u), q = curva(a, b, k, u - 0.04);
    var ang = Math.atan2(p[1] - q[1], p[0] - q[0]), t = talla || 22;
    g.fillStyle(color, 1);
    g.fillTriangle(p[0] + Math.cos(ang) * 6, p[1] + Math.sin(ang) * 6,
      p[0] - Math.cos(ang - 0.5) * t, p[1] - Math.sin(ang - 0.5) * t,
      p[0] - Math.cos(ang + 0.5) * t, p[1] - Math.sin(ang + 0.5) * t);
  }
  var COLOR_LINK = {f: 0xf6c64a, r: 0xc9a46a, n: 0x7fe0c8};
  function dibuja() {
    if (!scene) {
      return;
    }
    gAgua.clear();
    gL.clear();
    gLd.clear();
    gB.clear();
    gBub.clear();
    gTop.clear();
    var r;
    for (r = 0; r < imgSer.length; r++) {
      imgSer[r].setVisible(false);
      txtSer[r].setVisible(false);
    }
    imgBub.forEach(function(im) {
      im.setVisible(false);
    });
    txtBub.forEach(function(tb) {
      tb.setVisible(false);
    });
    txtFl.forEach(function(tf) {
      tf.setVisible(false);
    });
    txtGiro.forEach(function(tg) {
      tg.setVisible(false);
    });
    rotulos.forEach(function(t) {
      t.setVisible(false);
    });
    imgEmb.setVisible(false);
    if (!juego) {
      return;
    }
    var s = juego.s, c = juego.c, now = performance.now(), tt = now / 1000, menos = mem.ajustes.menos;
    // The water turns green when the algae fill it, and the light no longer reaches the bottom.
    var verde = s.bloom ? 1 : Math.min(0.7, s.bloomc / 140);
    juego.verde = (juego.verde || 0) + (verde - (juego.verde || 0)) * 0.05;
    if (fondoArteDe === nivel) {
      imgVerde.setAlpha(juego.verde);
    } else if (juego.verde > 0.01) {
      gAgua.fillStyle(0x6f9a2a, juego.verde * 0.42);
      gAgua.fillRect(0, SUP, W, LODO - SUP);
    }
    // The sun's light into each plant, when it gets it.
    c.beings.forEach(function(b, i) {
      if (b.k !== 'p' || s.gone[i]) {
        return;
      }
      var oscuro = b.role === 'fondo' && s.bloom;
      var debil = !M.nourished(s, c, i);
      gAgua.fillStyle(0xfff1a8, oscuro ? 0.04 : (debil ? 0.08 : 0.16));
      gAgua.fillTriangle(b.x - 40 - (b.y - SUP) * 0.15, SUP, b.x + 40 - (b.y - SUP) * 0.15, SUP, b.x + 30, b.y - 10);
    });
    // The arrows. With a being chosen (a tap, or a drag from it), its arrows light up and the rest go dim.
    var foco = juego.arr ? juego.arr.from : juego.sel;
    juego.ocup = [];
    c.beings.forEach(function(b) {
      var nw = SER[b.code][0].length * 6.5 + 8;
      juego.ocup.push([b.x - R - 12, b.y - R - 12, b.x + R + 12, b.y + R + 12], [b.x - nw, b.y + R + 14, b.x + nw, b.y + R + 46]);
    });
    var ng = 0;
    s.links.forEach(function(l, k) {
      var a = c.beings[l[0]], b = c.beings[l[1]];
      var gg = foco >= 0 && l[0] !== foco && l[1] !== foco ? gLd : gL;
      if (s.gone[l[0]] || s.gone[l[1]]) {
        gg.lineStyle(4, 0xffffff, 0.12);
        trazo(gg, a, b, k, 0, 1);
        return;
      }
      var col = COLOR_LINK[l[2]];
      var aviso = s.warnk === k || s.warnk2 === k;
      if (l[3] === 1) {
        var parpadeo = aviso && Math.floor(tt * 8) % 2;
        gg.lineStyle(14, 0x0b1a26, 0.35);
        trazo(gg, a, b, k, 0, 1);
        gg.lineStyle(8, parpadeo ? 0xb48cff : col, 1);
        trazo(gg, a, b, k, 0, 1);
        punta(gg, a, b, k, 1, parpadeo ? 0xb48cff : col);
        // The energy that runs along it, while the eater has room for more.
        // The energy that runs along it: brisk while the eater has room for more, slow once it is full.
        if (s.started) {
          var lleno = l[2] === 'f' && s.e[l[1]] >= M.CAP, nd = 4, vel = lleno ? 0.18 : 0.55;
          for (var j = 0; j < nd; j++) {
            var u = menos ? (j + 0.5) / nd : ((tt * vel + j / nd) % 1);
            var p = curva(a, b, k, u);
            gg.fillStyle(0xfffbe0, lleno ? 0.55 : 0.95);
            gg.fillCircle(p[0], p[1], 5);
            gg.fillStyle(col, 0.35);
            gg.fillCircle(p[0], p[1], 10);
          }
        }
      } else if (l[3] === 0) {
        // Cut: two loose ends of coral thread, longer, that tremble and hang; the middle is empty. Coral, so that it is
        // seen at once and not taken for an arrow (gold is alive, lilac is turned round).
        var caida = Math.min(1, (now - (juego.cortes[k] || 0)) / 500), tiembla2 = menos ? 0 : Math.sin(tt * 18 + k) * 3;
        var pa = curva(a, b, k, 0.3), pb = curva(a, b, k, 0.7), qa = curva(a, b, k, 0.26), qb = curva(a, b, k, 0.74);
        gg.lineStyle(8, 0x0b1a26, 0.4);
        trazo(gg, a, b, k, 0, 0.26);
        trazo(gg, a, b, k, 0.74, 1);
        gg.lineStyle(6, 0xff7a5a, 1);
        trazo(gg, a, b, k, 0, 0.26);
        trazo(gg, a, b, k, 0.74, 1);
        gg.lineStyle(5, 0xff7a5a, 1);
        gg.lineBetween(qa[0], qa[1], pa[0] + 6 + tiembla2, pa[1] + 26 * caida);
        gg.lineBetween(qb[0], qb[1], pb[0] - 6 - tiembla2, pb[1] + 26 * caida);
        gg.fillStyle(0xff7a5a, 1);
        gg.fillCircle(pa[0] + 6 + tiembla2, pa[1] + 26 * caida, 5);
        gg.fillCircle(pb[0] - 6 - tiembla2, pb[1] + 26 * caida, 5);
      } else {
        // Turned round: the head at the food's end, lilac and dashed, nothing running; it asks to be touched.
        gg.lineStyle(8, 0xb48cff, 0.9);
        for (var d = 0; d < 1; d += 0.12) {
          trazo(gg, a, b, k, d, Math.min(1, d + 0.07));
        }
        puntaAlReves(gg, a, b, k, 0xb48cff);
        var m = sitio(a, b, k, 56, 56), lat = menos ? 0 : Math.sin(tt * 5) * 4;
        gg.fillStyle(0x261846, 0.95);
        gg.fillCircle(m[0], m[1], 22 + lat);
        gg.lineStyle(3, 0xb48cff, 1);
        gg.strokeCircle(m[0], m[1], 22 + lat);
        if (ng < txtGiro.length) {
          txtGiro[ng++].setText('↺').setFontSize(30).setPosition(m[0], m[1]).setVisible(true);
        }
        if (!mem.arreglo && ng < txtGiro.length) {
          txtGiro[ng++].setText(WD('toca_giro')).setFontSize(22).setPosition(m[0], m[1] + 40).setVisible(true);
        }
      }
    });
    // The creature's smell of the Embrollo's next arrow: a trail of lilac from its nose, and the arrow glowing lilac.
    if (juego.olfato && juego.olfato.k !== undefined && now - juego.olfato.ms < 3200 && s.links[juego.olfato.k]) {
      var lk = s.links[juego.olfato.k], A2 = c.beings[lk[0]], B2 = c.beings[lk[1]], mk = curva(A2, B2, juego.olfato.k, 0.5);
      gTop.lineStyle(16, 0xc9b8ff, 0.35 + 0.25 * Math.sin(tt * 8));
      trazo(gTop, A2, B2, juego.olfato.k, 0, 1);
      for (var dd2 = 0; dd2 < 10; dd2++) {
        var u2 = ((now - juego.olfato.ms) / 900 + dd2 / 10) % 1, nx2 = 165, ny2 = 585;
        gTop.fillStyle(0xc9b8ff, 0.85 * (1 - u2 * 0.5));
        gTop.fillCircle(nx2 + (mk[0] - nx2) * u2, ny2 + (mk[1] - ny2) * u2 - Math.sin(u2 * Math.PI) * 90, 7 - u2 * 3);
      }
    }
    // A drag in the making: a glowing thread from the being to the finger.
    if (juego.arr && juego.arr.moved) {
      var fa = c.beings[juego.arr.from];
      gTop.lineStyle(9, 0xfff1a8, 0.9);
      gTop.lineBetween(fa.x, fa.y, juego.arr.x, juego.arr.y);
      gTop.fillStyle(0xfff1a8, 1);
      gTop.fillCircle(juego.arr.x, juego.arr.y, 12);
    }
    // The beings.
    c.beings.forEach(function(b, i) {
      var gone = s.gone[i];
      var rebote = juego.rebote[i] ? Math.max(0, 1 - (now - juego.rebote[i]) / 500) : 0;
      var falta = gone ? juego.fx.filter(function(f) {
        return f.k === 'sefue' && f.i === i;
      })[0] : null;
      var huye = falta ? Math.min(1, (now - falta.ms) / 1400) : 0;
      var x = b.x, y = b.y - huye * 40;
      var esc = 1 + rebote * 0.18 * Math.sin(rebote * Math.PI);
      var necesitaYa = necesita(i);
      var tiembla = !menos && !gone && necesitaYa && s.e[i] < M.HUNGRY ? Math.sin(tt * 30) * 3 : 0;
      x += tiembla;
      gB.fillStyle(0x0b1a26, gone ? 0.25 : 0.45);
      gB.fillCircle(x + 3, y + 6, R * esc);
      gB.fillStyle(gone ? 0x5a6670 : 0xeaf5fb, gone ? 0.5 : 1);
      gB.fillCircle(x, y, R * esc);
      gB.lineStyle(4, gone ? 0x7a8690 : 0xd8e4ec, gone ? 0.6 : 1);
      gB.strokeCircle(x, y, R * esc);
      // The ring of strength: full and green, low and red.
      if (!gone) {
        var e = s.e[i] / M.CAP, colE = e > 0.6 ? 0x7fd85a : e > 0.35 ? 0xffc247 : 0xff5a3a;
        gB.lineStyle(13, 0x0b1a26, 0.6);
        gB.beginPath();
        gB.arc(x, y, R * esc + 11, 0, Math.PI * 2);
        gB.strokePath();
        gB.lineStyle(10, colE, 1);
        gB.beginPath();
        gB.arc(x, y, R * esc + 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * e, false);
        gB.strokePath();
      }
      if (juego.sel === i || (juego.arr && juego.arr.from === i)) {
        gB.lineStyle(5, 0xfff1a8, 0.9 + 0.1 * Math.sin(tt * 8));
        gB.strokeCircle(x, y, R * esc + 26);
      }
      if (juego.olfato && juego.olfato.i === i && now - juego.olfato.ms < 2600) {
        // A trail of lilac smell from the creature's nose to this one.
        for (var dd = 0; dd < 9; dd++) {
          var uu = ((now - juego.olfato.ms) / 900 + dd / 9) % 1, nx = 165, ny = 585;
          var px2 = nx + (x - nx) * uu, py2 = ny + (y - ny) * uu - Math.sin(uu * Math.PI) * 80;
          gB.fillStyle(0xc9b8ff, 0.85 * (1 - uu * 0.5));
          gB.fillCircle(px2, py2, 7 - uu * 3);
        }
        gB.lineStyle(6, 0xc9b8ff, 0.5 + 0.5 * Math.sin(tt * 10));
        gB.strokeCircle(x, y, R * esc + 30);
      }
      var im = imgSer[i];
      im.setTexture('pond.ser.' + b.code).setVisible(huye < 1).setPosition(x, y).setScale((R * 1.85 / 512) * esc)
        .setAlpha(gone ? 0.35 * (1 - huye) + 0.15 : 1);
      if (b.code === 'ovas' || b.code === 'algas') {
        im.setTint(b.role === 'fondo' && s.bloom ? 0x557755 : (!gone && !M.nourished(s, c, i) ? 0xb8c8a0 : 0xffffff));
      } else {
        im.clearTint();
      }
      var t = txtSer[i];
      t.setText(gone ? WD('se_fue') : SER[b.code][0]).setPosition(b.x, b.y + R + 18).setVisible(true)
        .setColor(gone ? '#9fb0bf' : '#ffffff');
    });
    // The bubbles: what each one that has nothing would eat; the mud asks for remains, a pale plant for the mud.
    var nb = 0;
    juego.nubes = [];
    c.beings.forEach(function(b, i) {
      if (!necesita(i)) {
        return;
      }
      var quiere = b.k === 'c' ? b.foods.filter(function(f) {
        return !s.gone[f];
      }) : b.k === 'd' ? [] : [c.decomposer];
      // A thought cloud over the medallion, with what it wants written over the drawings; a being high up has it at
      // its side, away from the top bars.
      var ancho = Math.max(2, quiere.length) * 64 + 24, alto = 100;
      var bx = b.x, by = b.y - R - 84;
      if (by - alto / 2 < 100) {
        by = b.y - 10;
        bx = b.x + R + 36 + ancho / 2;
        if (bx + ancho / 2 > W - 10) {
          bx = b.x - R - 36 - ancho / 2;
        }
      }
      bx = Math.max(ancho / 2 + 10, Math.min(W - ancho / 2 - 10, bx));
      gBub.fillStyle(0xffffff, 0.97);
      gBub.lineStyle(3, 0xff7a5a, 1);
      juego.nubes.push([bx - ancho / 2 - 10, by - alto / 2 - 10, bx + ancho / 2 + 10, by + alto / 2 + 10]);
      gBub.fillRoundedRect(bx - ancho / 2, by - alto / 2, ancho, alto, 40);
      gBub.strokeRoundedRect(bx - ancho / 2, by - alto / 2, ancho, alto, 40);
      var dx = b.x - bx, dy = b.y - by;
      [[0.42, 9], [0.62, 6]].forEach(function(q) {
        gBub.fillCircle(bx + dx * q[0], by + dy * q[0], q[1]);
        gBub.strokeCircle(bx + dx * q[0], by + dy * q[0], q[1]);
      });
      var rot = txtBub[i];
      rot.setText(WD(b.k === 'c' ? (quiere.length ? 'quiere_comer' : 'ya_no_queda') : b.k === 'd' ? 'quiere_restos' :
        'falta_cieno')).setPosition(bx, by - alto / 2 + 16).setVisible(true);
      if (!quiere.length) {
        pon(1 + (i % 3), WD(b.k === 'd' ? 'de_cualquier' : 'ninguna_comida'), bx, by + 14, '#6b4a2a', 22);
      }
      quiere.forEach(function(f, j) {
        if (nb < imgBub.length) {
          imgBub[nb++].setTexture('pond.ser.' + c.beings[f].code).setVisible(true)
            .setPosition(bx - (quiere.length - 1) * 32 + j * 64, by + 14).setScale(62 / 512);
        }
      });
    });
    // The Embrollo: over the arrow he is about to cut he opens his scissors (abre, the 1.5 s
    // of the warning) with their point on it, then cuts (corta) or twists it (gira), and flies on (vuela).
    // Between his moves he waits in the mud at the bottom right, clear of the beings, bobbing over his patch.
    var ex = 1335 + Math.sin(tt * 0.6) * 25, ey = 700 + Math.sin(tt * 1.3) * 10;
    var clip = juego.embClip && now - juego.embClip.ms < duracion(juego.embClip.name) ? juego.embClip : null;
    var fr = cuadroEmb(clip ? clip.name : 'vuela', clip ? now - clip.ms : now);
    if (s.warnk >= 0 && !s.over) {
      var wm = medio(s.warnk);
      if (!clip || clip.name !== 'abre' || clip.k !== s.warnk) {
        juego.embClip = clip = {name: 'abre', ms: now, k: s.warnk};
      }
      fr = cuadroEmb('abre', now - clip.ms);
      juego.embEn = [wm[0] - (AEMB.tijeras[fr][0] - AEMB.ancla[0]) * AEMB.escala,
        wm[1] - (AEMB.tijeras[fr][1] - AEMB.ancla[1]) * AEMB.escala];
      ex = juego.embEn[0];
      ey = juego.embEn[1];
      if (s.warnmode === 'gira') {
        pon(3, '↺', wm[0] + 44, wm[1] - 44, '#e9defc', 34);
      }
    } else if (clip && (clip.name === 'corta' || clip.name === 'gira') && juego.embEn) {
      ex = juego.embEn[0];
      ey = juego.embEn[1];
    }
    // He glides to where he goes, fast when he dives at an arrow, softly when he flies off.
    var pe = juego.embPos || [ex, ey], kk2 = s.warnk >= 0 ? 0.35 : 0.08;
    pe = [pe[0] + (ex - pe[0]) * kk2, pe[1] + (ey - pe[1]) * kk2];
    juego.embPos = pe;
    ex = pe[0];
    ey = pe[1];
    if (s.started) {
      var susto = juego.susto ? Math.max(0, 1 - (now - juego.susto) / 500) : 0;
      var enfado = juego.enfado ? Math.max(0, 1 - (now - juego.enfado) / 700) : 0;
      imgEmb.setFrame(fr).setVisible(true).setPosition(ex + susto * 30 * Math.sin(tt * 40) + enfado * 8 * Math.sin(tt * 60),
        ey - susto * 20).setRotation(menos || s.warnk >= 0 ? 0 : Math.sin(tt * 2) * 0.06);
      if (enfado > 0) {
        imgEmb.setTint(0xff8a8a);
      } else {
        imgEmb.clearTint();
      }
    }
    juego.emb = [ex, ey];
    // The second pair of scissors, when he cuts two at once: drawn on its arrow, opening as the warning runs.
    if (s.warnk2 >= 0 && !s.over) {
      var w2 = medio(s.warnk2);
      tijeras(w2[0], w2[1], Math.min(1, 1 - (s.warnuntil - s.t) / M.WARN));
    }
    // The arrows of remains and of what the mud gives back say what they carry.
    var nf = 0;
    s.links.forEach(function(l, k) {
      if ((l[2] === 'r' || l[2] === 'n') && l[3] === 1 && !s.gone[l[0]] && !s.gone[l[1]] && nf < txtFl.length) {
        var lab = WD(l[2] === 'r' ? 'restos' : 'nutrientes');
        var pm = sitio(c.beings[l[0]], c.beings[l[1]], k, lab.length * 10 + 12, 26);
        txtFl[nf++].setText(lab).setPosition(pm[0], pm[1]).setVisible(true)
          .setAlpha(foco >= 0 && l[0] !== foco && l[1] !== foco ? 0.3 : 1);
      }
    });
    // The juice: snips, ties that light up, drags that were wrong, words.
    var vivo = [];
    juego.fx.forEach(function(f) {
      var dt = now - f.ms;
      if (dt < 0) {
        vivo.push(f);
        return;
      }
      if (f.k === 'snip' && dt < 600) {
        for (var q = 0; q < 8; q++) {
          var an = q / 8 * Math.PI * 2, rr = 10 + dt / 12;
          gTop.fillStyle(0xb48cff, 1 - dt / 600);
          gTop.fillCircle(f.x + Math.cos(an) * rr, f.y + Math.sin(an) * rr, 4);
        }
        vivo.push(f);
      } else if (f.k === 'ata' && dt < 700 && juego.s.links[f.link]) {
        var l = juego.s.links[f.link];
        gTop.lineStyle(14, 0xfffbe0, 0.6 * (1 - dt / 700));
        trazo(gTop, c.beings[l[0]], c.beings[l[1]], f.link, 0, 1);
        vivo.push(f);
      } else if (f.k === 'mal' && dt < 800) {
        var a2 = c.beings[f.a], b2 = c.beings[f.b];
        gTop.lineStyle(7, 0xff6a4a, 0.9 * (1 - dt / 800));
        gTop.lineBetween(a2.x, a2.y, b2.x, b2.y);
        vivo.push(f);
      } else if (f.k === 'nota' && dt < 2200) {
        var nbg = c.beings[f.i];
        gTop.fillStyle(0xffd34a, 1);
        gTop.fillCircle(nbg.x + R - 6, nbg.y - R + 6, 20);
        pon(4, '!', nbg.x + R - 6, nbg.y - R + 6, '#3a2a00', 32);
        vivo.push(f);
      } else if (f.k === 'txt' && dt < 1600) {
        var rr2 = rotulos[5];
        for (var z = 1; z < rotulos.length; z++) {
          if (!rotulos[z].visible) {
            rr2 = rotulos[z];
            break;
          }
        }
        rr2.setText(f.txt).setColor(f.color).setAlpha(1 - Math.max(0, dt - 1000) / 600).setVisible(true).setFontSize(30);
        var hw = rr2.width / 2 + 14;
        rr2.setPosition(Math.max(hw, Math.min(W - hw, f.x)), Math.max(130, Math.min(H - 40, f.y - dt / 40)));
        vivo.push(f);
      } else if (f.k === 'sefue' && dt < 2000) {
        vivo.push(f);
      } else if (f.k === 'sefue') {
        vivo.push(f);
      }
    });
    juego.fx = vivo;
    // The hand that teaches a drag: from the food to the one that eats it, again and again.
    if (juego.guia) {
      var gd = juego.guia, A = c.beings[gd.a], B = c.beings[gd.b];
      var ph = ((now - gd.t0) % 2200) / 2200, kk = Math.min(1, Math.max(0, (ph - 0.15) / 0.6));
      kk = kk * kk * (3 - 2 * kk);
      var m2 = $('mano');
      m2.hidden = false;
      m2.classList.remove('aprieta');
      m2.querySelector('span').textContent = gd.texto || '';
      m2.style.left = (A.x + (B.x - A.x) * kk) + 'px';
      m2.style.top = (A.y + (B.y - A.y) * kk) + 'px';
      dentro(m2, A.x + (B.x - A.x) * kk);
      if (ph > 0.15 && ph < 0.8) {
        gTop.lineStyle(7, 0xfff1a8, 0.7);
        gTop.lineBetween(A.x, A.y, A.x + (B.x - A.x) * kk, A.y + (B.y - A.y) * kk);
      }
    }
    if (Kapo.listo()) {
      Kapo.pon({fase: 'quieto', oliendo: juego.olfato && now - juego.olfato.ms < 1500, tinte: 0xffffff});
    }
  }
  // The frame of a clip of the Embrollo at ms milliseconds into it (a loop goes round; the others stay on their last).
  function cuadroEmb(name, ms) {
    var c = AEMB.clips[name], n = Math.floor(ms / 1000 * c.fps);
    return c.frames[c.loop ? n % c.frames.length : Math.min(c.frames.length - 1, n)];
  }
  function duracion(name) {
    var c = AEMB.clips[name];
    return c.loop ? Infinity : c.frames.length / c.fps * 1000 + (name === 'abre' ? 400 : 0);
  }
  // A pair of drawn scissors with red rings (as in the sheet), opening and closing as k runs from 0 to 1.
  function tijeras(x, y, k) {
    var ab = 0.15 + 0.45 * Math.abs(Math.sin(k * Math.PI * 3));
    for (var sgn = -1; sgn <= 1; sgn += 2) {
      var an = -Math.PI / 2 + sgn * ab;
      gTop.lineStyle(7, 0xc8d2da, 1);
      gTop.lineBetween(x, y, x + Math.cos(an) * 44, y + Math.sin(an) * 44);
      gTop.lineStyle(5, 0xd8333a, 1);
      gTop.strokeCircle(x - Math.cos(an) * 16, y - Math.sin(an) * 16, 10);
    }
  }
  function pon(n, texto, x, y, color, talla) {
    var t = rotulos[n];
    t.setText(texto).setPosition(x, y).setColor(color).setFontSize(talla || 30).setAlpha(1).setVisible(true);
  }

  // ---------- Touches ----------
  function esBoton(e) {
    return e.target.closest && e.target.closest('button, .ao-tarjeta, #panel-ajustes');
  }
  function enEscena(e) {
    var r = $('escena').getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H];
  }
  function serEn(p) {
    var c = juego.c, best = -1, bd = (R + 16) * (R + 16);
    for (var i = 0; i < c.beings.length; i++) {
      var d = (c.beings[i].x - p[0]) * (c.beings[i].x - p[0]) + (c.beings[i].y - p[1]) * (c.beings[i].y - p[1]);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }
  function flechaEn(p) {
    var s = juego.s, c = juego.c, best = -1, bd = 26 * 26;
    for (var k = 0; k < s.links.length; k++) {
      var l = s.links[k];
      for (var j = 0; j <= 12; j++) {
        var q = curva(c.beings[l[0]], c.beings[l[1]], k, j / 12);
        var d = (q[0] - p[0]) * (q[0] - p[0]) + (q[1] - p[1]) * (q[1] - p[1]);
        if (d < bd) {
          bd = d;
          best = k;
        }
      }
    }
    return best;
  }
  // Touching the creature: it smells out who is hungriest, and the ring of that one shines lilac.
  // Touching the creature: it smells the arrow the Embrollo will go for next, and a trail of lilac smell goes from its
  // nose to that arrow, which says so. If he is already at an arrow, or has none in mind, it smells the hungriest being.
  function olfatea(solo) {
    var s = juego.s, c = juego.c, best = -1;
    if (s.nextk >= 0 && s.warnk < 0 && s.links[s.nextk] && s.links[s.nextk][3] === 1) {
      juego.olfato = {k: s.nextk, ms: performance.now()};
      var m = medio(s.nextk);
      palabra(WD('ira_esta'), m[0], m[1] - 40, '#e9defc');
    } else {
      for (var i = 0; i < c.beings.length; i++) {
        if (!s.gone[i] && (best < 0 || (necesita(i) * 2000 - s.e[i]) > (necesita(best) * 2000 - s.e[best]))) {
          best = i;
        }
      }
      juego.olfato = {i: best, ms: performance.now()};
    }
    Sonido.toca('olfato');
    di('criatura');
    if (solo) {
      return;
    }
    if (!mem.tocoKapo) {
      mem.tocoKapo = 1;
      guarda();
    }
    if (juego.manoKapo === 1) {
      juego.manoKapo = 2;
      mano(null);
    }
  }
  on($('marco'), 'pointerdown', function(e) {
    if (esBoton(e) || !juego || juego.s.over || juego.bot || juego.pausa) {
      return;
    }
    var p = enEscena(e);
    if (!juego.s.started) {
      mano(null);
    }
    if (p[0] < 260 && p[1] > 520) {
      toca(['g']);
      olfatea();
      return;
    }
    // Touching the Embrollo: while he warns, his cut waits half a second more (once a cut) and he gets cross; otherwise
    // he dodges. The simulator decides, and it goes in the log.
    if (juego.emb && juego.s.started && Math.hypot(p[0] - juego.emb[0], p[1] - juego.emb[1]) < 75) {
      toca(['e']);
      return;
    }
    var i = serEn(p);
    if (i >= 0) {
      juego.arr = {from: i, x: p[0], y: p[1], x0: p[0], y0: p[1], moved: false};
      if (juego.s.gone[i]) {
        palabra(WD('se_fue_lago'), juego.c.beings[i].x, juego.c.beings[i].y - R - 20, '#cfe6ff');
        juego.arr = null;
      }
      return;
    }
    var k = flechaEn(p);
    if (k >= 0) {
      var l = juego.s.links[k];
      if ((juego.s.warnk === k || juego.s.warnk2 === k) && l[3] === 1) {
        toca(['e']);
      } else if (l[3] === 2) {
        toca(['v', k]);
      } else if (l[3] === 0) {
        var m = medio(k);
        palabra(WD('arrastra_mano'), m[0], m[1] - 30);
        guiaArrastre(l[0], l[1], WD('de_la_comida'));
        setTimeout(function() {
          if (juego && juego.guia && juego.guia.a === l[0] && juego.guia.b === l[1]) {
            mano(null);
          }
        }, 4400);
      } else {
        var m2 = medio(k);
        palabra(WD(juego.s.gone[l[0]] || juego.s.gone[l[1]] ? 'no_lleva' : 'hilo_bien'), m2[0], m2[1] - 30);
      }
      toca(['g']);
      return;
    }
    toca(['g']);
    if (juego.sel >= 0) {
      juego.sel = -1;
    } else if (juego.s.started) {
      palabra(WD('toca_ser'), p[0], p[1]);
    }
  });
  on(window, 'pointermove', function(e) {
    if (juego && juego.arr) {
      var p = enEscena(e);
      juego.arr.x = p[0];
      juego.arr.y = p[1];
      if (Math.hypot(p[0] - juego.arr.x0, p[1] - juego.arr.y0) > 14) {
        juego.arr.moved = true;
      }
    }
  });
  function suelta(e) {
    if (!juego || !juego.arr) {
      return;
    }
    var a = juego.arr;
    juego.arr = null;
    var p = e && e.clientX !== undefined ? enEscena(e) : [a.x, a.y];
    var j = serEn(p);
    if (a.moved) {
      if (j >= 0 && j !== a.from) {
        juego.sel = -1;
        toca(['t', a.from, j]);
      } else if (j !== a.from) {
        palabra(WD('suelta'), p[0], p[1]);
        toca(['g']);
      }
      return;
    }
    // A tap: the first chooses the food, the second the one that eats it.
    if (juego.sel < 0) {
      juego.sel = a.from;
      Sonido.toca('elige');
      toca(['g']);
    } else if (juego.sel === a.from) {
      juego.sel = -1;
    } else {
      var from = juego.sel;
      juego.sel = -1;
      toca(['t', from, a.from]);
    }
  }
  on(window, 'pointerup', suelta);
  on(window, 'pointercancel', function() {
    if (juego) {
      juego.arr = null;
    }
  });
  on(window, 'keydown', function(e) {
    GO.root.classList.add('teclado');
    if (!juego || juego.bot || juego.s.over) {
      return;
    }
    // The keys 1 to 9 choose beings in their order: the first the food, the second the one that eats it.
    var d = /^Digit([1-9])$/.exec(e.code) || /^Numpad([1-9])$/.exec(e.code);
    if (d) {
      var i = parseInt(d[1], 10) - 1;
      if (i < juego.c.beings.length) {
        if (juego.sel < 0) {
          juego.sel = i;
          toca(['g']);
        } else if (juego.sel !== i) {
          toca(['t', juego.sel, i]);
          juego.sel = -1;
        } else {
          juego.sel = -1;
        }
      }
    } else if (e.code === 'Escape') {
      juego.sel = -1;
    } else if (e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      toca(['g']);
    } else if (e.code === 'KeyO' && !e.repeat) {
      olfatea();
    }
  });
  $('jugar').onclick = empieza;
  $('volver').onclick = function() {
    // In a day, back to the card (the day is not sent); on the card, out of the game.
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
      // «Sin prisa» on or off in the middle of a day: it changes at once, the log says so and the druid too. The touches
      // stay the same.
      if (k === 'sinprisa' && juego && !juego.s.over) {
        toca(['s', mem.ajustes.sinprisa ? 1 : 0]);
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
      game.scene.remove('pond');
    } catch (e) {
      // Not added yet.
    }
    game.textures.getTextureKeys().forEach(function(k) {
      if (!antes.textures[k] && k.indexOf('pond.') === 0) {
        game.textures.remove(k);
      }
    });
    game.cache.json.getKeys().forEach(function(k) {
      if (!antes.json[k] && k.indexOf('pond.') === 0) {
        game.cache.json.remove(k);
      }
    });
    if (window.LN === LN) {
      window.LN = null;
    }
    if (GO.host) {
      GO.host.style.background = '';
    }
    GO.root.innerHTML = '';
  };
  return {close: close};
  };
})();
