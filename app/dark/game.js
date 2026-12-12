/**
 * «A oscuras», the bat hunts moths by the echo of its shouts before the dawn: the game of a node `dark` of a scene,
 * played in the moment of its place (app/dark.js opens it). This file draws and listens; the rules are in darksim.js,
 * which the server plays again. What the child sees of the moths and the branches is only what the echoes bring back.
 *
 * - The engine is the place's, lent: the game is a scene of its own in it, at 1440 × 810, and goes with what it loaded
 *   when it closes.
 * - Its pictures and sounds come from the art packs of the site by their key (GO.url); its words, from the language
 *   strings; what the student's character remembers of it, from the server (each night takes its notes back).
 * - Each night ended goes out as one event of the scene, with the seed the server gave and its seal: the server says
 *   whether it was won.
 * - The world goes by the clock in steps of a twentieth of a second (DarkSim.step); Phaser draws as often as it can.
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
   *     (fn(left, top, width, height): where the canvas of the engine goes), base (the address of app/dark/), level,
   *     seed and seal (given by the server), memory (of the character), presented, names (druida, embrollo), text
   *     (fn(key, a)), texts (the lines), url (fn(key): a piece of the art packs), three (fn: three.js), still, muted,
   *     params (of the tests), onplay(event), onwon(), onleave().
   * @return {Object} close()
   */
  window.TesapeDarkGame = function(GO) {
  var D = window.DarkSim;
  var T = GO.texts.T;
  var Q = {get: function(k) {
    var v = (GO.params || {})[k];
    return v === undefined || v === null ? null : String(v);
  }};
  var U = GO.url;
  var WD = GO.text;
  var Sonido = window.TesapeDarkSound;
  var Kapo = window.TesapeFlyKapo;
  Sonido.url = U;
  // How long an echo keeps a moth drawn (steps), and a branch or a rock, longer: what goes out too soon is bumped into.
  var W = 1440, H = 810, STEPMS = 1000 / D.TPS, FADE = 30, FADEO = 56;
  var RAPIDO = parseFloat(Q.get('rapido') || '1') || 1;
  var BOT = Q.get('bot') || '';
  var NIVELES = ['bosque', 'cueva', 'marana'];
  var NOMBRES = {bosque: WD('bosque'), cueva: WD('cueva'), marana: WD('marana')};
  var PIEDRAS = {bosque: U('ui.dark.piedra.bosque'), cueva: U('ui.dark.piedra.cueva'), marana: U('thing.hilo.cruzado')};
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

  // What the character remembers (from the server): levels won and their best catch, lines already said (and whether
  // it has dragged once), lost nights in a row on each level, settings. It goes back with each night (notas): the
  // device keeps nothing. A level never won nor lost is played the first time, as the server decides.
  var M0 = GO.memory || {};
  var mem = {ganado: {}, dicho: {}, derrotas: Object.assign({}, M0.loss || {}), jugado: {},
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
  mem.arrastra = !!mem.dicho.arrastra;
  if (Q.get('sinprisa')) {
    mem.ajustes.sinprisa = true;
  }
  if (GO.still || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    mem.ajustes.menos = true;
  }
  function guarda() {
    // Nothing to keep on the device: the notes go with the next night.
  }
  function notas() {
    return {seen: Object.keys(mem.dicho), set: {calm: !!mem.ajustes.sinprisa, less: !!mem.ajustes.menos,
      mute: !mem.ajustes.sonido}};
  }
  /** The nights of this node so far: the k-th has its own seed, the same the server gives it. */
  var jugadas = 0;
  /** A play won since the game opened: the node can go on from any card, whatever is played after it. */
  var ganadoAqui = false;
  var semillaDe = function(k) {
    return ((GO.seed + k * 104729) & 0x7fffffff) || 1;
  };

  // ---------- The frame: the scene and its interface, over the canvas of the engine ----------
  GO.root.innerHTML = '<div id="sprite"></div><div id="marco"><div class="ao-escena" id="escena">' +
    '<canvas id="kapo" width="300" height="240" aria-hidden="true"></canvas>' +
    '<div class="ao-hud" id="hud" hidden><div class="ao-cena" id="cena"></div>' +
    '<div class="ao-noche" id="noche" aria-label="' + esc(WD('noche_label')) + '"><svg class="ao-luna"><use href="#ao-luna"/>' +
    '</svg><i id="noche-barra"></i><svg class="ao-sol"><use href="#ao-sol"/></svg></div>' +
    '<button type="button" class="ao-nariz" id="nariz" hidden><svg aria-hidden="true"><use href="#ao-nariz"/></svg><span>' +
    esc(WD('oler')) + '</span><kbd>O</kbd><b id="nariz-aro"></b></button>' +
    '<div class="ao-pasos" id="pasos" hidden><button type="button" class="btn btn-main ao-grita" id="grita">' +
    '<svg aria-hidden="true"><use href="#ao-grito"/></svg>' + esc(WD('grita')) + '<kbd>' + esc(WD('espacio')) + '</kbd></button>' +
    '<span class="ao-pista">' + esc(WD('toca_volar')) + '</span></div></div>' +
    '<button type="button" class="btn jg-esquina" id="volver"><svg aria-hidden="true"><use href="#ao-volver"/></svg><span>' +
    esc(WD('volver')) + '</span></button>' +
    '<button type="button" class="btn jg-esquina" id="ajustes" aria-expanded="false" aria-controls="panel-ajustes"><span>' +
    esc(WD('ajustes')) + '</span></button>' +
    '<div id="panel-ajustes" hidden><button type="button" class="btn jg-interruptor" data-ajuste="sinprisa" aria-pressed="false">' +
    '<span>' + esc(WD('sinprisa')) + '</span><i></i></button><button type="button" class="btn jg-interruptor" data-ajuste="menos" ' +
    'aria-pressed="false"><span>' + esc(WD('menos_movimiento')) + '</span><i></i></button><button type="button" class="btn ' +
    'jg-interruptor" data-ajuste="sonido" aria-pressed="true"><span>' + esc(WD('sonido')) + '</span><i></i></button></div>' +
    '<p class="ao-anuncio" id="anuncio" hidden></p>' +
    '<div id="bocadillo" hidden><i></i><div><b class="quien"></b><p></p></div></div>' +
    '<div id="mano" hidden><i></i><img src="' + esc(GO.base + 'mano.svg') + '" alt=""><span></span></div>' +
    '<div id="gira"><p>' + esc(WD('gira')) + '</p></div>' +
    '<div class="ao-entrada" id="entrada"><div class="ao-tarjeta"><div class="ao-premio"><img src="' +
    esc(U('ui.dark.portada')) + '" alt=""></div><h1>' + esc(WD('tarjeta')) + '</h1><p class="ao-meta" id="meta"></p>' +
    '<ul class="ao-piedras" id="piedras" aria-label="' + esc(WD('nivel')) + '"></ul><button type="button" class="btn btn-main ' +
    'ao-jugar" id="jugar"><svg aria-hidden="true"><use href="#ao-jugar"/></svg>' + esc(WD('jugar')) + '</button></div></div>' +
    '<div class="ao-entrada" id="final" hidden></div><pre id="medidas" hidden></pre></div></div>';
  // The pictures the styles name, from the art packs.
  [['--dark-portrait-druida', 'portrait.druida-mayor'], ['--dark-cara-embrollo', 'ui.fly.cara-embrollo']].forEach(function(v) {
    var u = U(v[1]);
    GO.root.style.setProperty(v[0], u ? 'url("' + u + '")' : 'none');
  });
  GO.root.classList.toggle('menos', !!mem.ajustes.menos);

  var $ = function(id) {
    return GO.root.querySelector('#' + id);
  };
  var nivel = GO.level || 'bosque';
  if (NIVELES.indexOf(nivel) < 0) {
    nivel = 'bosque';
  }
  var juego = null;
  var AO = window.AO = {listo: false, juego: null, resultado: null, rapido: 0, envio: null,
    // For the tests: the size the painted scene is drawn at, and the box the touches are measured against.
    fondo: function() {
      return fondo && fondo.visible ? [fondo.displayWidth, fondo.displayHeight] : null;
    },
    caja: function() {
      var r = $('escena').getBoundingClientRect();
      return [r.left, r.top, r.width, r.height];
    }};

  // ---------- The game scales the scene whole; the bands of a screen taller than 16:9 carry on the night ----------
  function escala() {
    var r = GO.host.getBoundingClientRect();
    var k = Math.min(r.width / W, r.height / H) || 1;
    var w = Math.round(W * k), h = Math.round(H * k);
    var left = Math.round((r.width - w) / 2), top = Math.round((r.height - h) / 2);
    GO.root.style.setProperty('--k', k);
    GO.host.style.background = 'linear-gradient(180deg, #0a1422 0 50%, #04080d 50% 100%)';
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
  // The night that comes at this place: the first, after a loss, or after two (a small dinner, said and shown).
  function opciones() {
    return {first: mem.jugado[nivel] || jugadas ? 0 : 1, ease: Math.min(2, mem.derrotas[nivel] || 0),
      steps: mem.ajustes.sinprisa ? 1 : 0};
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
      b.innerHTML = '<img src="' + esc(PIEDRAS[l]) + '" alt="">' +
        (b.disabled ? '<svg class="ao-cerrada" aria-hidden="true"><use href="#ao-candado"/></svg>' : '') +
        '<span>' + esc(NOMBRES[l]) + '</span>' +
        (mem.ganado[l] ? '<span class="ao-marca">' + mem.ganado[l] + '</span>' : '');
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
    var prox = D.start(nivel, D.course(nivel, 1), opciones());
    $('meta').textContent = WD('meta', prox.quota);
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
    if (scene) {
      asegura(nivel);
    }
    Sonido.musica(null);
  }

  // ---------- Phaser: one scene, the backdrop, two Graphics redrawn each frame, and the pieces ----------
  var scene = null, gB = null, gF = null, fondo = null, velo = null, murcielago = null, polillas = [], hilos = [];
  var ANIM = null, ANIMP = null, caida = null, presa = null;
  var PZ = null, fondoAlba = null, delante = null, delanteAlba = null, imgRamas = [], imgTroncos = [], imgOtras = [];
  var fondosDe = null, piezasDe = null, imgDe = [];
  // The scenes of a place, loaded when it is played (each is 2880 × 1620): the other places' are let go.
  function asegura(lv, hecho, n) {
    // «Jugar» touched before the game's scene exists (a slow device): its art is asked for once it does (it stopped the
    // game for good, with an error, under a busy processor).
    if (!scene) {
      if ((n | 0) < 300) {
        setTimeout(function() {
          asegura(lv, hecho, (n | 0) + 1);
        }, 100);
      }
      return;
    }
    var claves = ['scene.oscuras.' + lv, 'scene.oscuras.' + lv + '.alba', 'layer.oscuras.' + lv + '.delante',
      'layer.oscuras.' + lv + '.delante.alba'];
    var listo = function() {
      fondosDe = lv;
      fondo.setTexture('dark.' + claves[0]).setDisplaySize(W, H).setVisible(true);
      fondoAlba.setTexture('dark.' + claves[1]).setDisplaySize(W, H).setVisible(true).setAlpha(0);
      delante.setTexture('dark.' + claves[2]).setVisible(true);
      delanteAlba.setTexture('dark.' + claves[3]).setVisible(true).setAlpha(0);
      NIVELES.forEach(function(otro) {
        if (otro !== lv) {
          ['scene.oscuras.' + otro, 'scene.oscuras.' + otro + '.alba', 'layer.oscuras.' + otro + '.delante',
            'layer.oscuras.' + otro + '.delante.alba'].forEach(function(k) {
            if (scene.textures.exists('dark.' + k)) {
              scene.textures.remove('dark.' + k);
            }
          });
        }
      });
      hecho && hecho();
    };
    if (claves.every(function(k) {
      return scene.textures.exists('dark.' + k);
    })) {
      listo();
      return;
    }
    claves.forEach(function(k) {
      scene.load.image('dark.' + k, U(k));
    });
    scene.load.once('complete', listo);
    scene.load.start();
  }
  // A piece of the art on an obstacle: the variant whose length is nearest, its ancla on [x1, y1] and its punta on
  // [x2, y2], stretched along its axis up to ±20 %, turned; a branch to the left, flipped first.
  function pon(img, clave, x1, y1, x2, y2) {
    var pz = PZ[clave], w = pz.size[0], h = pz.size[1];
    var flip = clave.indexOf('.rama.') > 0 && x2 < x1;
    var ax = flip ? w - pz.ancla[0] : pz.ancla[0], px = flip ? w - pz.punta[0] : pz.punta[0];
    var ex = px - ax, ey = pz.punta[1] - pz.ancla[1];
    var tx = x2 - x1, ty = y2 - y1;
    var k = Math.max(0.8, Math.min(1.2, Math.hypot(tx, ty) / (Math.hypot(ex, ey) * 0.5))) * 0.5;
    var largoX = Math.abs(ex) > Math.abs(ey);
    img.setTexture('dark.' + clave).setVisible(true).setFlipX(flip).setOrigin(ax / w, pz.ancla[1] / h)
      .setPosition(x1, y1).setRotation(Math.atan2(ty, tx) - Math.atan2(ey, ex))
      .setScale(largoX ? k : 0.5, largoX ? 0.5 : k);
  }
  function variante(base, n, largo) {
    var mejor = null, d = 1e9;
    for (var i = 1; i <= n; i++) {
      var k = 'thing.oscuras.' + base + '.' + i;
      if (PZ[k] && Math.abs(PZ[k].largo_juego - largo) < d) {
        d = Math.abs(PZ[k].largo_juego - largo);
        mejor = k;
      }
    }
    return mejor;
  }
  // The pieces of a night, set once: each obstacle has its image (img), and the trunks stand where the forest says.
  function montaPiezas(c) {
    var r = 0, o2 = 0;
    imgDe = [];
    imgRamas.concat(imgTroncos, imgOtras).forEach(function(im) {
      im.setVisible(false);
    });
    c.obst.forEach(function(o, i) {
      var largo = Math.hypot(o[2] - o[0], o[3] - o[1]), img = null;
      if (o[5] === 2 && r < imgRamas.length) {
        img = imgRamas[r++];
        pon(img, variante('rama', 3, largo), o[0], o[1], o[2], o[3]);
      } else if ((o[5] === 3 || o[5] === 5) && o2 < imgOtras.length) {
        img = imgOtras[o2++];
        var base = o[5] === 5 ? 'liana' : (o[1] < 0 ? 'estalactita' : 'estalagmita');
        pon(img, variante(base, base === 'liana' ? 2 : 3, largo), o[0], o[1], o[2], o[3]);
      }
      imgDe[i] = img;
    });
    c.deco.forEach(function(x, i) {
      if (i < imgTroncos.length) {
        pon(imgTroncos[i], 'thing.oscuras.tronco.' + (1 + i % 3), x, -20, x, 740);
      }
    });
    piezasDe = c;
  }
  // The frame of a clip of the sheets, «e» seconds after it started.
  function cuadro(anim, clip, e) {
    var c = anim.clips[clip], n = Math.floor(e * c.fps);
    return c.frames[c.loop ? n % c.frames.length : Math.min(n, c.frames.length - 1)];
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
    game.scene.add('dark', {key: 'dark', preload: carga, create: crea, update: actualiza}, true);
    escala();
  });
  function carga() {
    // The pieces, drawn at double size and set by their ancla and punta (anim.dark.piezas).
    this.load.json('dark.piezas', U('anim.dark.piezas'));
    ['rama.1', 'rama.2', 'rama.3', 'liana.1', 'liana.2', 'estalactita.1', 'estalactita.2', 'estalactita.3',
      'estalagmita.1', 'estalagmita.2', 'estalagmita.3', 'tronco.1', 'tronco.2', 'tronco.3'].forEach(function(k) {
      this.load.image('dark.thing.oscuras.' + k, U('thing.oscuras.' + k));
    }, this);
    // The bat and the moths: drawn at double size and used at 0.5, anchored at the body.
    this.load.spritesheet('dark.murci', U('spr.murcielago.lado'), {frameWidth: 272, frameHeight: 320});
    this.load.spritesheet('dark.polilla', U('spr.polilla'), {frameWidth: 136, frameHeight: 104});
    this.load.spritesheet('dark.tigre', U('spr.polilla.tigre'), {frameWidth: 136, frameHeight: 104});
    this.load.json('dark.anim.murci', U('anim.spr.murcielago.lado'));
    this.load.json('dark.anim.polilla', U('anim.spr.polilla'));
    this.load.image('dark.hilo', U('thing.hilo.cruzado'));
  }
  function crea() {
    scene = this;
    // the order, from the bottom: the scene (night, its dawn above), the branches, the trunks over their base, the
    // vines, the rocks and the wool, the strip in front (night, its dawn above), and the moths and the bat on top.
    PZ = this.cache.json.get('dark.piezas').piezas;
    fondo = this.add.image(0, 0, '__WHITE').setOrigin(0, 0).setScale(0.5).setVisible(false);
    fondoAlba = this.add.image(0, 0, '__WHITE').setOrigin(0, 0).setScale(0.5).setVisible(false);
    velo = this.add.graphics();
    gB = this.add.graphics();
    var i;
    for (i = 0; i < 14; i++) {
      imgRamas.push(this.add.image(0, 0, 'dark.thing.oscuras.rama.1').setVisible(false));
    }
    for (i = 0; i < 5; i++) {
      imgTroncos.push(this.add.image(0, 0, 'dark.thing.oscuras.tronco.1').setVisible(false));
    }
    for (i = 0; i < 12; i++) {
      imgOtras.push(this.add.image(0, 0, 'dark.thing.oscuras.liana.1').setVisible(false));
    }
    for (i = 0; i < 8; i++) {
      hilos.push(this.add.image(0, 0, 'dark.hilo').setVisible(false).setOrigin(0.5, 0.5));
    }
    delante = this.add.image(0, 0, '__WHITE').setOrigin(0, 0).setScale(0.5).setVisible(false);
    delanteAlba = this.add.image(0, 0, '__WHITE').setOrigin(0, 0).setScale(0.5).setVisible(false);
    ANIM = this.cache.json.get('dark.anim.murci');
    ANIMP = this.cache.json.get('dark.anim.polilla');
    for (i = 0; i < 14; i++) {
      polillas.push(this.add.image(0, 0, 'dark.polilla', 0).setVisible(false).setScale(0.5).setOrigin(0.5, 0.5));
    }
    caida = this.add.image(0, 0, 'dark.tigre', 3).setVisible(false).setScale(0.5);
    presa = this.add.image(0, 0, 'dark.polilla', 1).setVisible(false).setScale(0.5);
    gF = this.add.graphics();
    murcielago = this.add.image(0, 0, 'dark.murci', 1).setScale(0.5).setOrigin(136 / 272, 160 / 320).setVisible(false);
    // The child's own creature: its branch (fur, feathers or scales) and its colour, as the places draw it.
    var mio = GO.pet || {};
    Kapo.arranca($('kapo'), U('mdl.creature.2.' + (mio.coat || 'fur')) || U('mdl.creature.2.fur'), GO.three);
    $('kapo').style.filter = mio.filter && mio.filter !== 'none' ? mio.filter : '';
    AO.listo = true;
    if (Q.get('jugar')) {
      empieza();
    } else {
      tarjeta();
    }
  }

  // ---------- A night ----------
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
    var opts = opciones();
    var c = D.course(nivel, seed);
    var s = D.start(nivel, c, opts);
    asegura(nivel);
    $('kapo').classList.toggle('cueva', nivel === 'cueva');
    juego = AO.juego = {
      s: s, c: c, seed: seed, opts: opts, log: [], cola: [], acc: 0, ultimo: performance.now(),
      empezado: !!opts.steps || !!BOT, pausa: false, prev: {x: s.x, y: s.y}, fx: [], gritos: [], objetivo: null,
      ultimaM: -9, sabe: {}, ecos: 0, bot: BOT ? window.DarkBots.make(BOT, seed * 7919 + 13) : null, teclas: {},
      desde: performance.now(), grito: -99
    };
    $('entrada').hidden = true;
    $('final').hidden = true;
    $('hud').hidden = false;
    $('nariz').hidden = nivel !== 'marana';
    // Grita, its own button in both ways: a touch only flies (who thinks the bat sees never shouts, and sees nothing).
    $('pasos').hidden = false;
    $('kapo').classList.toggle('apagado', false);
    pintaCena();
    var an = $('anuncio');
    an.textContent = WD('esta_noche', s.quota);
    an.hidden = false;
    an.classList.toggle('menos', s.ease >= 2);
    setTimeout(function() {
      if (juego && juego.s === s) {
        an.hidden = true;
      }
    }, 4200);
    var t0 = 0;
    if (s.ease >= 2 && di('menos', true)) {
      t0 = 2400;
    } else if (nivel === 'bosque' && !GO.presented && di('e_presenta')) {
      t0 = 2600;
    } else if (nivel === 'cueva' && di('e_cueva')) {
      t0 = 2200;
    } else if (nivel === 'marana' && di('e_lana')) {
      t0 = 2200;
    }
    // The hints, one after the other, in both ways: where to touch to fly, then the Grita button (the druid says both
    // the first night). In the wool, the nose after them.
    var pasos = [];
    pasos.push(function() {
      di('vuelagrita');
      if (!juego.empezado || opts.steps) {
        mano(760, 340, 'aprieta', WD('toca_vuela'));
      }
    });
    pasos.push(function() {
      if (!juego.s.shouts) {
        manoGrita();
      }
    });
    if (nivel === 'marana') {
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
    Sonido.musica('noche');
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
    if (!juego.empezoEn) {
      juego.empezoEn = performance.now();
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
      juego.acc += dt * (AO.rapido || RAPIDO);
      var vueltas = 0;
      while (juego.acc >= STEPMS && !s.over && vueltas < 40) {
        juego.acc -= STEPMS;
        vueltas++;
        paso();
        if (s.steps && D.waiting(s) && !juego.cola.length && !juego.bot) {
          juego.acc = 0;
          break;
        }
      }
    }
    dibuja(s.steps ? 1 : Math.min(1, juego.acc / STEPMS));
    hud();
  }

  function paso() {
    var s = juego.s;
    juego.prev = {x: s.x, y: s.y};
    if (juego.bot) {
      if (s.steps) {
        if (D.waiting(s) && !juego.cola.length) {
          var b = juego.bot.think(s, juego.c);
          juego.bot.wait = 0;
          var aim = juego.bot.lastaim || [720, 360];
          if (b && b[0] === 'o') {
            juego.cola.push(['o']);
          } else if (b && b[0] === 'g') {
            juego.cola.push(['h']);
          }
          juego.cola.push(['f', aim[0], aim[1]]);
        }
      } else {
        var a = juego.bot.think(s, juego.c);
        if (a) {
          juego.cola.push(a);
        }
      }
    } else if (!s.steps) {
      // A finger that drags, or the arrows: where to fly, quietly, at most every other step.
      var obj = juego.objetivo;
      var k = juego.teclas;
      if (k.l || k.r || k.u || k.d) {
        var bx = D.idiv(s.x, D.SUB), by = D.idiv(s.y, D.SUB);
        obj = [bx + ((k.r ? 1 : 0) - (k.l ? 1 : 0)) * 260, by + ((k.d ? 1 : 0) - (k.u ? 1 : 0)) * 260];
      }
      if (obj && s.t - juego.ultimaM >= 2 && (obj[0] !== s.tx || obj[1] !== s.ty)) {
        juego.cola.push(['m', Math.round(obj[0]), Math.round(obj[1])]);
        juego.ultimaM = s.t;
        juego.objetivo = null;
      }
    }
    var acts = [];
    while (juego.cola.length) {
      var x = juego.cola.shift();
      if (x[0] === 'g' || x[0] === 'm' || x[0] === 'f') {
        x = [x[0], Math.max(0, Math.round(x[1])), Math.max(0, Math.round(x[2]))];
      }
      juego.log.push([s.t].concat(x));
      acts.push(x);
    }
    var antes = s.t;
    D.step(s, acts, juego.c);
    if (s.t === antes) {
      return;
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
  function eventos(s) {
    var bx = D.idiv(s.x, D.SUB), by = D.idiv(s.y, D.SUB);
    var i, e;
    // The echoes that come back this step: a pip, softer the farther; the first one is named.
    var oidos = 0;
    for (i = 0; i < s.reveals.length; i++) {
      var r = s.reveals[i];
      if (r[4] !== s.t) {
        continue;
      }
      if (r[0] === 1 && r[6] === 2) {
        // A moth covered in wool, shown by the nose (no echo, no pip): said the first time.
        juego.sabe[r[1]] = [r[2], r[3], s.t, r[6]];
        if (!mem.dicho.enlana) {
          di('enlana', false, r[3] < 430);
        }
      } else if (r[0] === 1) {
        juego.sabe[r[1]] = [r[2], r[3], s.t, r[6]];
        juego.ecos++;
        if (oidos < 2) {
          Sonido.toca('eco', {vol: Math.max(0.15, 0.9 - r[5] / 1300), pan: pan(r[2]), rate: r[6] === 1 ? 0.84 : 1});
          oidos++;
        }
        if (!mem.dicho.eco) {
          di('eco');
        } else if (r[5] < 260 && !mem.dicho.cerca && juego.ecos > 6) {
          di('cerca');
        }
      }
    }
    for (i = 0; i < s.ev.length; i++) {
      e = s.ev[i];
      if (e[0] === 'grito') {
        Sonido.toca('grito', {vol: 0.55, pan: pan(bx)});
        juego.gritos.push(s.t);
        juego.grito = s.t;
      } else if (e[0] === 'caza') {
        Sonido.toca('caza', {pan: pan(e[2])});
        juego.fx.push({k: 'caza', x: e[2], y: e[3], t: s.t, oye: e[4] === 1, lana: e[4] === 2});
        juego.comio = s.t;
        delete juego.sabe[e[1]];
        di('caza');
        pintaCena(true);
      } else if (e[0] === 'cena') {
        Sonido.toca('cena');
        di('cena');
      } else if (e[0] === 'golpe') {
        var kind = juego.c.obst[e[1]][5];
        Sonido.toca(kind === 3 ? 'roca' : 'golpe', {pan: pan(bx)});
        juego.fx.push({k: 'golpe', x: bx, y: by, t: s.t, o: e[1]});
        di('golpe');
      } else if (e[0] === 'lana') {
        Sonido.toca('lana', {pan: pan(bx)});
        juego.fx.push({k: 'lana', x: bx, y: by, t: s.t, o: e[1]});
        di('lana');
      } else if (e[0] === 'oye') {
        var sab = juego.sabe[e[1]];
        Sonido.toca('cae', {vol: 0.6, pan: pan(sab ? sab[0] : bx)});
        if (sab) {
          juego.fx.push({k: 'oye', x: sab[0], y: sab[1], t: s.t});
        }
        juego.oidas = (juego.oidas || 0) + 1;
        if (juego.oidas >= 2 && mem.dicho.oye && !mem.dicho.orejas) {
          // The second that gets away: how to catch it.
          di('orejas');
        }
        if (!mem.dicho.oye) {
          di('oye');
        }
      } else if (e[0] === 'olfato') {
        Sonido.toca('olfato', {pan: -0.6});
        juego.olio = s.t;
      } else if (e[0] === 'clarea') {
        Sonido.musica('prisa');
        di('clarea');
      }
    }
    if (s.level === 'bosque' && !mem.dicho.criatura && !juego.olfateo && s.t >= 170 && s.moths.length && !juego.bot) {
      // The nearest moth, where it really is: the creature's nose finds it (only drawn: the rules do not change).
      var mm = s.moths[0], bd = 1e9;
      s.moths.forEach(function(m2) {
        var d2 = Math.abs(m2.x - s.x) + Math.abs(m2.y - s.y);
        if (d2 < bd) {
          bd = d2;
          mm = m2;
        }
      });
      juego.olfateo = {id: mm.id, t: s.t};
      juego.olio = s.t;
      Sonido.toca('olfato', {pan: -0.6});
      // The bubble goes where it does not cover the moth it shows: at the bottom if the moth is high, else at the top.
      di('criatura', false, mm.y / D.SUB < 430);
    }
  }

  // The hand on the Grita button.
  function manoGrita() {
    var g = $('grita'), p = $('pasos');
    mano(p.offsetLeft + g.offsetLeft + g.offsetWidth / 2, p.offsetTop + g.offsetTop + g.offsetHeight / 2, 'aprieta', '');
  }
  function pintaCena(nueva) {
    if (!juego) {
      return;
    }
    var s = juego.s, el = $('cena');
    var html = '';
    html += '<span class="ao-cuenta">' + esc(WD('cuenta', {got: Math.min(s.got, s.quota), quota: s.quota})) + '</span>';
    for (var i = 0; i < s.quota; i++) {
      html += '<svg class="' + (i < s.got ? 'si' : '') + (i === s.quota - 1 ? ' meta' : '') +
        '" aria-hidden="true"><use href="#ao-polilla"/></svg>';
    }
    html += '<i class="ao-bandera" aria-hidden="true"></i><b>' + (s.got > s.quota ? '+' + (s.got - s.quota) : '') + '</b>';
    el.innerHTML = html;
    el.setAttribute('aria-label', WD('cazadas_label', {got: s.got, quota: s.quota}));
    if (nueva && !mem.ajustes.menos) {
      el.animate([{transform: 'scale(1.06)'}, {transform: 'scale(1)'}], {duration: 260});
    }
  }

  function hud() {
    var s = juego.s;
    if (juego.manoArrastre && performance.now() > juego.manoArrastre) {
      juego.manoArrastre = 0;
      mano(null);
    }
    // Flying for a while and never a shout: it sees nothing. Once in a life, the druid and the hand on Grita.
    if (!juego.bot && juego.empezoEn && !s.shouts && !s.over && !mem.dicho.mudo &&
        performance.now() - juego.empezoEn > 6000) {
      di('mudo');
      manoGrita();
      juego.manoArrastre = performance.now() + 4000;
    }
    Sonido.prisa((s.t - (s.night - 400)) / 300);
    $('noche-barra').style.setProperty('--p', Math.min(100, 100 * s.t / s.night) + '%');
    $('noche').classList.toggle('clarea', s.t >= s.night - 300);
    if (nivel === 'marana') {
      var n = $('nariz');
      var listo = s.t >= s.smellnext;
      n.classList.toggle('espera', !listo);
      var p = listo ? 100 : 100 * (1 - (s.smellnext - s.t) / D.SMELLGAP);
      n.querySelector('b').style.setProperty('--p', p + '%');
    }
    if (Q.get('medidas')) {
      var m = $('medidas');
      m.hidden = false;
      m.textContent = 't ' + s.t + '/' + s.night + '  polillas ' + s.got + '/' + s.quota + '  gritos ' + s.shouts +
        '  golpes ' + s.knocks + '  lana ' + s.tangles + '  caen ' + s.dives + '  semilla ' + juego.seed +
        '  ' + JSON.stringify(juego.opts);
    }
  }

  // ---------- The end ----------
  function termina() {
    var s = juego.s, r = D.result(s);
    AO.resultado = r;
    AO.envio = {dark: {v: D.V, level: nivel, steps: juego.opts.steps, log: D.pack(juego.log), seed: GO.seed, seal: GO.seal,
      notes: notas()}};
    jugadas++;
    mem.jugado[nivel] = 1;
    if (GO.onplay) {
      GO.onplay(AO.envio);
    }
    if (r.won) {
      ganadoAqui = true;
      var primera = !mem.ganado[nivel];
      mem.ganado[nivel] = Math.max(mem.ganado[nivel] || 0, r.got);
      mem.derrotas[nivel] = 0;
      guarda();
      Sonido.toca('gana');
      Sonido.toca('alba');
      Sonido.musica(null);
      setTimeout(function() {
        final(r);
        di('e_gana');
        if (nivel === 'bosque') {
          di('premio_bosque');
          di('dato');
          if (!primera) {
            di('nombre');
          }
        } else {
          di('premio_' + nivel);
        }
      }, 1400);
    } else {
      mem.derrotas[nivel] = (mem.derrotas[nivel] || 0) + 1;
      guarda();
      Sonido.toca('pierde');
      Sonido.musica(null);
      setTimeout(function() {
        final(r);
        di('pierde', true);
      }, 1200);
    }
  }
  function mejorSegundo() {
    var g = juego.gritos, best = 0, j = 0;
    for (var i = 0; i < g.length; i++) {
      while (g[i] - g[j] >= D.TPS) {
        j++;
      }
      best = Math.max(best, i - j + 1);
    }
    return best;
  }
  function final(r) {
    var f = $('final');
    var html = '<div class="ao-tarjeta ao-fin">';
    html += '<h2>' + esc(WD(r.won ? 'ya_cena' : 'amanecio')) + '</h2><div class="ao-polillas" aria-hidden="true">';
    for (var i = 0; i < Math.max(r.quota, r.got); i++) {
      html += '<svg class="' + (i >= r.got ? 'no' : (i >= r.quota ? 'extra' : '')) + '"><use href="#ao-polilla"/></svg>';
    }
    var falta = r.quota - r.got;
    html += '</div><p class="ao-dice">' + esc(r.won ? WD(r.got === 1 ? 'cazo_una' : 'cazo', r.got) :
      WD(falta === 1 ? 'falto_una' : 'faltaron', falta)) + '</p>';
    // The fact in big, in one line; your fastest second beside the bat's (one tick a shout), folded, for who wants it.
    var tu = mejorSegundo();
    html += '<p class="mg-dato"><b>200</b><span>' + esc(WD('dato200')) + '</span></p>';
    html += '<details class="mg-detalle"><summary>' + esc(WD('detalle')) + '</summary>';
    html += '<dl class="ao-segundo"><dt>' + esc(WD(tu === 1 ? 'tu_grito' : 'tu_gritos', tu)) + '</dt><dd class="tu">';
    for (i = 0; i < tu; i++) {
      html += '<i style="--i:' + i + '"></i>';
    }
    html += '</dd><dt>' + esc(WD('murcielago_200')) + '</dt><dd>';
    for (i = 0; i < 200; i++) {
      html += '<i style="--i:' + i + '"></i>';
    }
    html += '</dd></dl></details>' + (ganadoAqui && !r.won ? '<p class="mg-ya">' + esc(WD('ya')) + '</p>' : '') + '<div class="ao-botones">';
    // Won, the node goes on (the place takes it from there); lost, another night or back to the card.
    if (r.won) {
      // «Mejorar marca» apart and small, under «Seguir»: the place is won already, whatever comes after.
      html += '<button type="button" class="btn btn-main" id="seguir">' + esc(WD('seguir')) + '</button></div>' +
        '<div><button type="button" class="mg-mejorar" id="otra">' + esc(WD('mejorar')) + '</button>';
    } else if (ganadoAqui) {
      // A play to better the mark, lost: the place stays won, and «Seguir» goes on from here.
      html += '<button type="button" class="btn btn-main" id="seguir">' + esc(WD('seguir')) + '</button>' +
        '<button type="button" class="btn ao-secundario" id="otra">' + esc(WD('otra')) + '</button>';
    } else {
      html += '<button type="button" class="btn btn-main" id="otra"><svg aria-hidden="true"><use href="#ao-jugar"/></svg>' +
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
  }

  // ---------- Drawing ----------
  var LUNA = {bosque: 1, cueva: 0, marana: 1};
  function lerp(a, b, k) {
    return a + (b - a) * k;
  }
  // A branch, a rock or a vine as a shape: thick where it starts, thin at the tip, with two twigs on a branch.
  function rama(g, o, color, alpha, k) {
    var dx = o[2] - o[0], dy = o[3] - o[1], len = Math.hypot(dx, dy) || 1;
    var nx = -dy / len, ny = dx / len, r0 = o[4] * k, r1 = o[4] * k * (o[5] === 3 ? 0.15 : 0.45);
    g.fillStyle(color, alpha);
    g.fillPoints([{x: o[0] + nx * r0, y: o[1] + ny * r0}, {x: o[2] + nx * r1, y: o[3] + ny * r1},
      {x: o[2] - nx * r1, y: o[3] - ny * r1}, {x: o[0] - nx * r0, y: o[1] - ny * r0}], true);
    if (o[5] === 2) {
      g.lineStyle(Math.max(2, 3 * k), color, alpha);
      [0.45, 0.75].forEach(function(f, n) {
        var bx = o[0] + dx * f, by = o[1] + dy * f, sgn = n ? 1 : -1;
        g.lineBetween(bx, by, bx + dx * 0.16 + nx * 26 * sgn, by + dy * 0.16 + ny * 26 * sgn);
      });
    }
  }
  function estrella(g, x, y, r, color, alpha) {
    var pts = [];
    for (var k = 0; k < 10; k++) {
      var an = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r;
      pts.push({x: x + Math.cos(an) * rr, y: y + Math.sin(an) * rr});
    }
    g.fillStyle(color, alpha);
    g.fillPoints(pts, true);
  }
  function dibuja(a) {
    if (!gB) {
      return;
    }
    gB.clear();
    gF.clear();
    velo.clear();
    var lv = juego ? juego.s.level : nivel;
    var tiempo = performance.now() / 1000;
    var i, o;
    if (!juego) {
      fondoAlba.setAlpha(0);
      delanteAlba.setAlpha(0);
      imgRamas.concat(imgTroncos, imgOtras).forEach(function(im) {
        im.setVisible(false);
      });
      murcielago.setVisible(false);
      caida.setVisible(false);
      presa.setVisible(false);
      polillas.forEach(function(p) {
        p.setVisible(false);
      });
      hilos.forEach(function(p) {
        p.setVisible(false);
      });
      return;
    }
    var s = juego.s, c = juego.c, t = s.t + a;
    if (piezasDe !== c) {
      montaPiezas(c);
    }
    // The dawn: the dawn of the scene and of the strip in front, over the night, in the last fifteen seconds.
    var alba = Math.max(0, Math.min(1, (t - (s.night - 300)) / 300));
    fondoAlba.setAlpha(alba);
    delanteAlba.setAlpha(alba);
    // Each piece: under the moon, dim; lit when its echo comes back (and when the bat knocks it); in the cave, only
    // by its echo. The trunks, painted dim, are always there.
    var luzO = [];
    for (i = 0; i < s.reveals.length; i++) {
      var rv = s.reveals[i];
      if (rv[0] !== 2 || rv[4] > t || t - rv[4] > FADEO) {
        continue;
      }
      var lz = Math.max(0.3, 1 - rv[5] / 1100) * (1 - (t - rv[4]) / FADEO);
      luzO[rv[1]] = Math.max(luzO[rv[1]] || 0, lz);
    }
    juego.fx.forEach(function(f) {
      if (f.k === 'golpe' && t - f.t <= 24) {
        luzO[f.o] = Math.max(luzO[f.o] || 0, 1 - (t - f.t) / 24);
      }
    });
    var base = LUNA[lv] ? 0.42 : 0;
    // A branch or a rock the child can see, in the way of the next half second: it warns, warm.
    var avisa = -1;
    if (s.stun === 0 && s.tangle === 0) {
      var fx0 = D.idiv(s.x, D.SUB), fy0 = D.idiv(s.y, D.SUB);
      for (var paso = 2; paso <= 10 && avisa < 0; paso += 2) {
        var px0 = fx0 + Math.round(s.vx * paso / D.SUB), py0 = fy0 + Math.round(s.vy * paso / D.SUB);
        for (i = 0; i < c.obst.length; i++) {
          var oo = c.obst[i];
          if (oo[5] !== 4 && imgDe[i] && Math.max(base, luzO[i] || 0) > 0.2 && D.segdist(px0, py0, oo) <= oo[4] + 18) {
            avisa = i;
            break;
          }
        }
      }
    }
    for (i = 0; i < c.obst.length; i++) {
      if (!imgDe[i]) {
        continue;
      }
      var l = luzO[i] || 0;
      if (i === avisa) {
        imgDe[i].setVisible(true).setAlpha(1).setTint(Math.floor(tiempo * 8) % 2 ? 0xffd2a0 : 0xffb070);
        continue;
      }
      imgDe[i].setVisible(Math.max(base, l) > 0.01).setAlpha(Math.max(base, Math.min(1, l * 1.2)))
        .setTint(l > base ? 0xd6ecff : 0xffffff);
    }
    // The wool, only while the nose shows it (and a thread that just caught the bat).
    var huele = s.smellto >= s.t ? Math.min(1, (s.smellto - t) / 20) : 0;
    var h = 0;
    for (i = 0; i < c.obst.length; i++) {
      o = c.obst[i];
      if (o[5] !== 4 || !s.wool[i]) {
        continue;
      }
      if (huele > 0) {
        var len = Math.hypot(o[2] - o[0], o[3] - o[1]);
        if (h < hilos.length) {
          hilos[h].setVisible(true).setPosition((o[0] + o[2]) / 2, (o[1] + o[3]) / 2)
            .setRotation(Math.atan2(o[3] - o[1], o[2] - o[0])).setScale(len / 440, 0.42).setAlpha(huele);
          h++;
        }
        gF.lineStyle(14, 0xc9a2ff, 0.22 * huele);
        gF.lineBetween(o[0], o[1], o[2], o[3]);
        // Burrs along the thread: it snags.
        var ux = (o[2] - o[0]) / len, uy = (o[3] - o[1]) / len;
        gF.lineStyle(3, 0xe6d4ff, 0.8 * huele);
        for (var z = 18; z < len - 10; z += 26) {
          var zx = o[0] + ux * z, zy = o[1] + uy * z, sg = (z / 26) % 2 ? 1 : -1;
          gF.lineBetween(zx - uy * 12 * sg, zy + ux * 12 * sg, zx + ux * 8 + uy * 12 * sg, zy + uy * 8 - ux * 12 * sg);
        }
        // The smell going from the creature's nose to the thread, the first second.
        var desde = t - (s.smellto - D.SMELL);
        if (desde < 24) {
          for (var q2 = 0; q2 < 5; q2++) {
            var kk = Math.min(1, Math.max(0, desde / 18 - q2 * 0.08));
            var mx2 = (o[0] + o[2]) / 2, my2 = (o[1] + o[3]) / 2;
            gF.fillStyle(0xd9c2ff, 0.7 * (1 - kk * 0.6));
            gF.fillCircle(lerp(178, mx2, kk) + Math.sin(desde + q2) * 8, lerp(690, my2, kk) - Math.sin(kk * 3.14) * 60, 6 - q2 * 0.6);
          }
        }
        for (var w = 0; w < 4; w++) {
          var k = ((tiempo * 0.4 + w / 4) % 1);
          var wx = lerp(o[0], o[2], k), wy = lerp(o[1], o[3], k) - 16 - 10 * Math.sin(tiempo * 3 + w);
          gF.fillStyle(0xd9c2ff, 0.5 * huele);
          gF.fillCircle(wx, wy, 5);
        }
      }
    }
    for (; h < hilos.length; h++) {
      hilos[h].setVisible(false);
    }
    // The rings of sound going out.
    for (i = 0; i < s.rings.length; i++) {
      var ring = s.rings[i];
      var rad = (t - ring[2]) * D.SOUND;
      if (rad <= 0) {
        continue;
      }
      var alpha = Math.max(0, 0.65 * (1 - rad / D.RINGMAX));
      gF.lineStyle(3, 0x8fd3ff, alpha);
      gF.strokeCircle(ring[0] / D.SUB, ring[1] / D.SUB, rad);
      gF.lineStyle(10, 0x8fd3ff, alpha * 0.18);
      gF.strokeCircle(ring[0] / D.SUB, ring[1] / D.SUB, rad - 6);
    }
    // What the echoes bring back: the thing where the sound found it, brighter the nearer, fading; and the echo
    // itself going back from the thing to the bat.
    var p = 0;
    // Of each moth, the newest echo that has come back: the older ones of the same moth fade four times faster, so that
    // one moth never looks like a group.
    var ultimo = {};
    for (i = 0; i < s.reveals.length; i++) {
      if (s.reveals[i][0] === 1 && s.reveals[i][4] <= t) {
        ultimo[s.reveals[i][1]] = Math.max(ultimo[s.reveals[i][1]] || 0, s.reveals[i][4]);
      }
    }
    for (i = 0; i < s.reveals.length; i++) {
      var r = s.reveals[i];
      var luz = Math.max(0.3, 1 - r[5] / 1100);
      if (r[4] > t) {
        var hit = r[4] - Math.ceil(r[5] / D.SOUND), back = (t - hit) * D.SOUND;
        if (r[0] === 1 && back > 0 && back < r[5]) {
          gF.lineStyle(2, r[6] === 1 ? 0xffb36b : 0x8fd3ff, 0.35 * luz);
          gF.strokeCircle(r[2], r[3], back);
        }
        continue;
      }
      var edad = t - r[4];
      // The first night the echo of a moth lasts twice as long (the blind player of the third whole path saw it only
      // for an instant).
      var fade = s.first ? 2 * FADE : FADE;
      if (r[0] === 1 && ultimo[r[1]] > r[4]) {
        edad = Math.max(edad, fade - 6 + (t - ultimo[r[1]]) * 4);
      }
      if (edad > fade) {
        continue;
      }
      var al = luz * (1 - edad / fade);
      if (r[0] === 1) {
        // Brown cool, the tiger orange, the one in wool lilac (the colour of the nose).
        var col = r[6] === 1 ? 0xffb36b : (r[6] === 2 ? 0xc9b8ff : 0x9fe3ff);
        // Around the one that hears, how far it hears: inside, a shout makes it drop.
        if (r[6] === 1 && ultimo[r[1]] === r[4]) {
          gF.lineStyle(2, 0xffb36b, 0.5 * al);
          gF.strokeCircle(r[2], r[3], D.LEVELS[s.level].hear);
        }
        // A soft halo of the echo, not a bubble.
        gF.fillStyle(col, 0.05 * al);
        gF.fillCircle(r[2], r[3], 36);
        gF.fillStyle(col, 0.07 * al);
        gF.fillCircle(r[2], r[3], 26);
        gF.fillStyle(col, 0.09 * al);
        gF.fillCircle(r[2], r[3], 17);
        if (p < polillas.length) {
          // The moth as the echo drew it: the brown one cool, the tiger one with its orange; its own flutter.
          polillas[p].setVisible(true).setTexture(r[6] === 1 ? 'dark.tigre' : 'dark.polilla', cuadro(ANIMP, 'vuela', tiempo + r[1] * 0.37))
            .setPosition(r[2], r[3]).setAlpha(Math.min(1, al * 1.4))
            .setTint(r[6] === 1 ? 0xfff2e6 : (r[6] === 2 ? 0xe6dcff : 0xdcefff))
            .setFlipX(r[1] % 2 === 1);
          p++;
        }
      }
    }
    for (; p < polillas.length; p++) {
      polillas[p].setVisible(false);
    }
    // The bat, with the clips: tangled, knocked, eating, shouting or flying; it faces where it goes.
    var x = lerp(juego.prev.x, s.x, a) / D.SUB, y = lerp(juego.prev.y, s.y, a) / D.SUB;
    if (s.vx > 30) {
      juego.mira = 1;
    } else if (s.vx < -30) {
      juego.mira = -1;
    }
    var mira = juego.mira || 1;
    var clip = s.tangle > 0 ? 'enredado' : s.stun > 0 ? 'aturdido' : s.t - (juego.comio || -99) <= 6 ? 'come' :
      s.t - juego.grito <= 4 ? 'grita' : 'vuela';
    if (clip !== juego.clip) {
      juego.clip = clip;
      juego.clipDesde = tiempo;
    }
    var fr = cuadro(ANIM, clip, tiempo - juego.clipDesde);
    var giro = Math.max(-0.35, Math.min(0.35, s.vy / 1200)) * mira;
    murcielago.setVisible(true).setFrame(fr).setPosition(x, y).setFlipX(mira < 0).setRotation(giro).setTint(0xffffff);
    if (s.t - juego.grito <= 4) {
      // The arcs come out of the mouth of the frame (boca, in px of the frame).
      var bo = ANIM.boca[fr], ox = (bo[0] - 136) * 0.5 * mira, oy = (bo[1] - 160) * 0.5;
      var mx = x + ox * Math.cos(giro) - oy * Math.sin(giro), my = y + ox * Math.sin(giro) + oy * Math.cos(giro);
      for (var q = 0; q < 3; q++) {
        gF.lineStyle(3, 0xffffff, 0.8 - q * 0.22);
        gF.beginPath();
        gF.arc(mx, my, 10 + q * 12 + (t - juego.grito) * 6, (mira > 0 ? 0 : Math.PI) + giro - 0.6,
          (mira > 0 ? 0 : Math.PI) + giro + 0.6, false);
        gF.strokePath();
      }
    }
    if (s.tangle > 0) {
      gF.fillStyle(0xb48cff, 0.16);
      gF.fillCircle(x, y, 56);
    }
    if (s.stun > 0) {
      // Dizzy: three stars round its head, as long as it does not answer.
      for (var st = 0; st < 3; st++) {
        var an = tiempo * 6 + st * 2.1;
        estrella(gF, x + Math.cos(an) * 30, y - 34 + Math.sin(an) * 9, 7, 0xffe28a, 0.95);
      }
    }
    // The creature's sniff (first night of the forest): wisps to the moth it smelt, then the moth, lilac.
    if (juego.olfateo && t - juego.olfateo.t < 90) {
      var ol = juego.olfateo, mo = null;
      s.moths.forEach(function(m3) {
        if (m3.id === ol.id) {
          mo = m3;
        }
      });
      if (mo) {
        var ex2 = mo.x / D.SUB, ey2 = mo.y / D.SUB, ed = t - ol.t;
        for (var q3 = 0; q3 < 6; q3++) {
          var kq = Math.min(1, Math.max(0, ed / 34 - q3 * 0.06));
          gF.fillStyle(0xd9c2ff, 0.75 * (1 - kq * 0.5));
          gF.fillCircle(lerp(178, ex2, kq) + Math.sin(ed * 0.6 + q3) * 7, lerp(690, ey2, kq) - Math.sin(kq * 3.14) * 70, 6 - q3 * 0.5);
        }
        if (ed >= 30) {
          var ka = 1 - Math.max(0, ed - 70) / 20;
          gF.lineStyle(4, 0xd9c2ff, 0.8 * ka);
          gF.strokeCircle(ex2, ey2, 40 + Math.sin(tiempo * 8) * 4);
          caida.setVisible(true).setTexture(mo.k === 1 ? 'dark.tigre' : 'dark.polilla', cuadro(ANIMP, 'vuela', tiempo)).setPosition(ex2, ey2)
            .setAlpha(ka).setTint(0xe6d9ff).setScale(0.5);
        }
      }
    }
    // The juice: catches, knocks, moths that heard.
    var vivos = [];
    juego.fx.forEach(function(f) {
      var e = t - f.t;
      if (e > 24) {
        return;
      }
      vivos.push(f);
      var k = e / 24;
      if (f.k === 'caza') {
        for (var n = 0; n < 10; n++) {
          var ang = n / 10 * Math.PI * 2;
          gF.fillStyle(f.oye ? 0xffb36b : 0xffe2a0, 1 - k);
          gF.fillCircle(f.x + Math.cos(ang) * (10 + 60 * k), f.y + Math.sin(ang) * (10 + 60 * k), 5 * (1 - k) + 1);
        }
      } else if (f.k === 'golpe') {
        // The knock: a short ring where it hit.
        if (e < 8) {
          gF.lineStyle(4, 0xffe2a0, 1 - e / 8);
          gF.strokeCircle(f.x, f.y, 14 + e * 5);
        }
      } else if (f.k === 'oye') {
        gF.fillStyle(0xffb36b, 1 - k);
        gF.fillRect(f.x - 4, f.y - 70 - e * 2, 8, 26);
        gF.fillCircle(f.x, f.y - 34 - e * 2, 5);
      } else if (f.k === 'lana') {
        o = c.obst[f.o];
        gF.lineStyle(8, 0xc9a2ff, 1 - k);
        gF.lineBetween(o[0], o[1], o[2], o[3]);
      }
    });
    juego.fx = vivos;
    var cz = null, oy2 = null;
    vivos.forEach(function(f) {
      if (f.k === 'caza') {
        cz = f;
      } else if (f.k === 'oye') {
        oy2 = f;
      }
    });
    if (cz && t - cz.t <= 6) {
      var kc = (t - cz.t) / 6;
      presa.setVisible(true).setTexture(cz.oye ? 'dark.tigre' : 'dark.polilla', 1).setPosition(lerp(cz.x, x + 22 * mira, kc), lerp(cz.y, y, kc))
        .setScale(0.5 * (1 - kc * 0.7)).setAlpha(1 - kc * 0.5);
    } else {
      presa.setVisible(false);
    }
    if (oy2) {
      var ko = (t - oy2.t) / 24;
      caida.setVisible(true).setFrame(ko < 0.3 ? 3 : 4).setPosition(oy2.x, oy2.y + (t - oy2.t) * 8).setAlpha(0.8 * (1 - ko));
    } else {
      caida.setVisible(false);
    }
    // Kapo, on the floor: it smells when told.
    if (Kapo.listo()) {
      Kapo.pon({fase: 'quieto', oliendo: juego.olio !== undefined && s.t - juego.olio < 30, tinte: lv === 'cueva' ? 0x55607a : 0x8a97c0});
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
    // In the wool, touching the creature is smelling.
    if (juego.s.level === 'marana' && p[0] < 330 && p[1] > 620) {
      toca(['o']);
      return;
    }
    if (juego.s.steps) {
      toca(['f', p[0], p[1]]);
      return;
    }
    arrastra = true;
    toca(['m', p[0], p[1]]);
  });
  on(window, 'pointermove', function(e) {
    if (arrastra && juego && !juego.s.steps) {
      juego.objetivo = enEscena(e);
      juego.arrastre = (juego.arrastre || 0) + 1;
      if (juego.arrastre >= 8 && !mem.arrastra) {
        // Dragged once: learnt, and the hand goes.
        mem.arrastra = 1;
        mem.dicho.arrastra = 1;
        if (juego.manoArrastre) {
          juego.manoArrastre = 0;
          mano(null);
        }
      }
    }
  });
  function suelta() {
    arrastra = false;
    if (juego) {
      juego.arrastre = 0;
    }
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
    if (FLECHAS[e.code]) {
      e.preventDefault();
      juego.teclas[FLECHAS[e.code]] = 1;
      if (!juego.empezado) {
        toca(['m', D.idiv(juego.s.x, D.SUB) + 200, D.idiv(juego.s.y, D.SUB)]);
      }
      if (juego.s.steps) {
        var bx = D.idiv(juego.s.x, D.SUB), by = D.idiv(juego.s.y, D.SUB), k = FLECHAS[e.code];
        toca(['f', bx + (k === 'r' ? 200 : k === 'l' ? -200 : 0), by + (k === 'd' ? 200 : k === 'u' ? -200 : 0)]);
      }
    } else if (e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      toca(['h']);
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
  $('grita').onclick = function() {
    toca(['h']);
  };
  $('jugar').onclick = empieza;
  $('volver').onclick = function() {
    // In a night, back to the card (the night is not sent); on the card, out of the game.
    if (juego && !juego.s.over && $('entrada').hidden) {
      juego.s.over = 1;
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
      b.setAttribute('aria-pressed', String(!!mem.ajustes[k]));
      guarda();
      GO.root.classList.toggle('menos', !!mem.ajustes.menos);
      Sonido.activo(mem.ajustes.sonido);
      if (k === 'sinprisa' && juego && !juego.s.over && !juego.bot && !!juego.s.steps !== !!mem.ajustes.sinprisa) {
        juego.cola.push(['s']);
        juego.empezado = true;
      }
      if (k === 'sonido' && mem.ajustes.sonido && juego && !juego.s.over) {
        Sonido.musica(juego.s.t >= juego.s.night - 300 ? 'prisa' : 'noche');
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
      game.scene.remove('dark');
    } catch (e) {
      // Not added yet.
    }
    game.textures.getTextureKeys().forEach(function(k) {
      if (!antes.textures[k] && k.indexOf('dark.') === 0) {
        game.textures.remove(k);
      }
    });
    game.cache.json.getKeys().forEach(function(k) {
      if (!antes.json[k] && k.indexOf('dark.') === 0) {
        game.cache.json.remove(k);
      }
    });
    if (window.AO === AO) {
      window.AO = null;
    }
    if (GO.host) {
      GO.host.style.background = '';
    }
    GO.root.innerHTML = '';
  };
  return {close: close};
  };
})();
