/**
 * «Estantes revueltos», the game of the node `shelf`: drop each being next to its kin; two of a class fuse into its card,
 * a card of six goes to its book, and two cards of the same big group fuse into the book of the vertebrates or the
 * invertebrates. The rules are app/shelfsim.js (the same the server plays again); this only draws what the state says,
 * plays the sounds and says the lines, as the page apart did (prototipos/estantes, 9-12-2026).
 *
 * It plays in the engine of a place, lent (app/shelf.js): a scene of its own over the place, which sleeps meanwhile, and
 * the frame of its interface over it, at 1440 × 810 scaled whole. What it remembers comes from the server (GO.memory)
 * and goes back with each play (notes); its pictures and voices come from the art packs of the site by key.
 *
 *   var g = window.TesapeShelfGame(GO);   // GO: root, game, host, level, seed, seal, memory, cheers, text, says, src,
 *   g.close();                            //     voice, still, muted, params, place, onplay, onwon, onleave
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function() {
  'use strict';

  window.TesapeShelfGame = function(GO) {
    var E = window.ShelfSim;
    var EST = window.TesapeShelfUI;
    var Sonido = window.TesapeShelfSound;
    var Q = GO.params || {};
    var W = 1440, H = 810;
    var CELL = 92, GX = 444, GBOT = 786;
    // Where the Embrollo of the corner stands (his feet), and his thread's mouth in each frame (atlas «hilo»).
    var EMBX = 1196, EMBY = 132;
    var GTOP = GBOT - E.ROWS * CELL;
    var HANGY = GTOP - 66;
    var STEPMS = 1000 / E.TPS;
    var RAPIDO = parseFloat(Q.rapido || '1') || 1;
    var BOT = Q.bot || '';
    var COLORS = {mam: 0xc98b5a, ave: 0x5f9fd6, pez: 0x3fa89e, anf: 0x74b552, rep: 0xa39a3c, ins: 0xe0ad2e,
      ara: 0x9466c4, mol: 0xd47fa0, cru: 0xdc6f3e, gus: 0xa98160};
    var sala = GO.level;
    var cerrado = false;
    var timers = [];
    var offs = [];
    var antes = {textures: {}, anims: {}};
    var game = null;

    /** A text of the interface. */
    var TX = function(key, dflt) {
      var s = GO.text ? GO.text(key) : '';
      return s || dflt || '';
    };
    /** A line of the druid ('d') or the Embrollo ('e'): [who, text]. */
    var L = function(key) {
      return (GO.says && GO.says[key]) || ['d', ''];
    };
    var later = function(fn, ms) {
      var id = setTimeout(function() {
        timers.splice(timers.indexOf(id), 1);
        if (!cerrado) {
          fn();
        }
      }, ms);
      timers.push(id);
      return id;
    };
    var on = function(el, ev, fn) {
      el.addEventListener(ev, fn);
      offs.push(function() {
        el.removeEventListener(ev, fn);
      });
    };
    var esc = function(t) {
      return String(t).replace(/[&<>"]/g, function(c) {
        return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c];
      });
    };

    // ---------- What the character remembers (the server keeps it; the plays send what changed) ----------
    var memory = GO.memory || {};
    var mem = {
      ganado: Object.assign({}, memory.won || {}),
      dicho: {},
      derrotas: {sala: memory.loss | 0},
      ajustes: {sinprisa: GO.calm && GO.calm() !== null ? !!GO.calm() : !!(memory.set || {}).calm, menos: !!(memory.set || {}).less || !!GO.still,
        sonido: !(memory.set || {}).mute && !GO.muted}
    };
    (memory.seen || []).concat(GO.said || []).forEach(function(k) {
      mem.dicho[k] = 1;
    });
    /** Plays sent in this opening of the node: the k-th has its own seed, as the server derives it. */
    var enviadas = 0;
    /** A play won since the game opened: the node can go on from any card, whatever is played after it. */
    var ganadoAqui = false;
    var semillaDe = function(k) {
      return ((((GO.seed | 0) + k * 104729) & 0x7fffffff) || 1);
    };

    // ---------- The frame: the interface over the canvas of the place ----------
    EST.src = GO.src;
    EST.t = function(key, dflt) {
      return TX('ui_' + key, dflt);
    };
    EST.quien = {d: GO.names.druida || TX('quien_d', 'La druida'), e: GO.names.embrollo || TX('quien_e', 'El Embrollo')};
    EST.SALAS = {sala: TX('sala_sala', 'La sala grande'), sotano: TX('sala_sotano', 'El sótano'),
      atico: TX('sala_atico', 'El ático')};
    EST.DATOS = {sala: TX('dato_sala'), sotano: TX('dato_sotano'), atico: TX('dato_atico')};
    // The names and traits of the classes in the language of the page.
    E.CLASS_ORDER.forEach(function(c) {
      E.CLASSES[c].name = TX('clase_' + c, E.CLASSES[c].name);
      E.CLASSES[c].trait = TX('rasgo_' + c, E.CLASSES[c].trait);
    });
    E.GROUPS.vert.name = TX('grupo_vert', E.GROUPS.vert.name);
    E.GROUPS.inv.name = TX('grupo_inv', E.GROUPS.inv.name);
    EST.CLAVES = {};
    E.CLASS_ORDER.forEach(function(c) {
      EST.CLAVES[E.CLASSES[c].name] = c;
    });
    EST.CLAVES[E.GROUPS.vert.name] = 'vert';
    EST.CLAVES[E.GROUPS.inv.name] = 'inv';
    var RASGOS = {delfin: TX('rasgo_delfin', 'toma leche')};

    GO.root.innerHTML = '<div id="sprite">' + (GO.sprite || '') + '</div><div id="marco"><div class="es-escena" id="escena">' +
      '<button type="button" class="btn jg-esquina" id="volver"><span aria-hidden="true">&lsaquo;</span><span>' +
      esc(TX('ui_volver', 'Volver')) + '</span></button>' +
      '<button type="button" class="btn jg-esquina" id="ajustes" aria-expanded="false" aria-controls="panel-ajustes"><span>' +
      esc(TX('ui_ajustes', 'Ajustes')) + '</span></button>' +
      '<div id="panel-ajustes" hidden>' +
      '<button type="button" class="btn jg-interruptor" data-ajuste="sinprisa" aria-pressed="false"><span>' +
      esc(TX('ui_sinprisa', 'Sin prisa')) + '</span><i></i></button>' +
      '<button type="button" class="btn jg-interruptor" data-ajuste="menos" aria-pressed="false"><span>' +
      esc(TX('ui_menos', 'Menos movimiento')) + '</span><i></i></button>' +
      '<button type="button" class="btn jg-interruptor" data-ajuste="sonido" aria-pressed="true"><span>' +
      esc(TX('ui_sonido', 'Sonido')) + '</span><i></i></button></div>' +
      '<div class="es-libros" id="libros" hidden></div><div class="es-despues" id="despues" hidden></div>' +
      '<div id="bocadillo" hidden><i></i><div><b class="quien"></b><p></p></div></div><div id="mano" hidden></div>' +
      '<div class="es-entrada" id="entrada"><div class="es-velo"></div><div class="es-tarjeta"><div class="es-premio" id="premio">' +
      '</div><h1 id="titulo"></h1><ul class="es-salas" id="salas"></ul><button type="button" class="btn btn-main es-jugar" ' +
      'id="jugar"><span aria-hidden="true">&#9654;</span>' + esc(TX('ui_jugar', 'Jugar')) + '</button></div></div>' +
      '<div class="es-entrada" id="final" hidden></div></div></div>';
    var $ = function(id) {
      return GO.root.querySelector('#' + id);
    };
    $('salas').setAttribute('aria-label', TX('ui_sala', 'Sala'));
    var ui = {libros: EST.libros($('libros')), despues: EST.despues($('despues')), habla: EST.bocadillo($('bocadillo')),
      mano: EST.mano($('mano'))};
    GO.root.classList.toggle('menos', !!mem.ajustes.menos);
    Sonido.url(function(key) {
      return GO.src('sonido', key);
    });
    Sonido.activo(!!mem.ajustes.sonido);

    var marco = $('marco');
    var escena = $('escena');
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
      if (GO.place) {
        GO.place(left, top, w, h);
      }
    };
    on(window, 'resize', fit);

    // ---------- Voices: one at a time, none cut ----------
    var sonando = null, colaVoz = [];
    function voz(quien, texto) {
      var src = mem.ajustes.sonido && GO.voice ? GO.voice(quien === 'e' ? 'embrollo' : 'druida-mayor', texto) : '';
      if (!src) {
        return;
      }
      colaVoz.push(src);
      if (!sonando) {
        sigueVoz();
      }
    }
    function sigueVoz() {
      var src = colaVoz.shift();
      if (!src || cerrado) {
        sonando = null;
        return;
      }
      sonando = new Audio(src);
      sonando.onended = sonando.onerror = sigueVoz;
      var p = sonando.play();
      if (p && p.catch) {
        p.catch(sigueVoz);
      }
    }

    // ---------- Lines ----------
    var hablaHasta = 0, colaHabla = [];
    function di(quien, texto, ms) {
      if (!texto) {
        return;
      }
      colaHabla.push([quien, texto, ms || Math.max(1800, 700 + texto.length * 55)]);
      if (colaHabla.length === 1 && Date.now() >= hablaHasta) {
        sigueHablando();
      }
    }
    function sigueHablando() {
      var b = $('bocadillo');
      if (!colaHabla.length) {
        b.hidden = true;
        return;
      }
      var l = colaHabla[0];
      ui.habla.di(l[0], l[1]);
      voz(l[0], l[1]);
      hablaHasta = Date.now() + l[2];
      later(function() {
        colaHabla.shift();
        sigueHablando();
      }, l[2]);
    }
    /** A line by its key, once in a life (or once a play, with 'p:'). */
    function unaVez(clave, key) {
      var l = L(key);
      if (clave.indexOf('p:') === 0) {
        if (juego.dicho[clave]) {
          return;
        }
        juego.dicho[clave] = 1;
      } else {
        if (mem.dicho[clave]) {
          return;
        }
        mem.dicho[clave] = 1;
      }
      di(l[0], l[1]);
    }

    function mano(x, y, texto) {
      if (x === null) {
        ui.mano.quita();
      } else {
        ui.mano.pon(x, y, texto);
      }
    }

    // ---------- Phaser: a scene of its own in the engine of the place ----------
    var scene = null, sprites = {}, colgado = null, hilo = null, embro = null, nudos = {}, aim = 2;
    /** @var {boolean} «Jugar» was touched before the scene was ready. */
    var quiere = false;
    var ocupado = 0, acum = 0, juego = null;

    function cellX(c) {
      return GX + c * CELL + CELL / 2;
    }
    function cellY(r) {
      return GBOT - r * CELL - CELL / 2;
    }
    function claseDe(n) {
      return E.classOf(n);
    }
    function rasgoDe(n) {
      return RASGOS[n] || E.CLASSES[claseDe(n)].trait;
    }

    // A piece: a card with the being's drawing, its trait when the room prints it; a class card, drawn, with its name
    // and how many it gathers out of the six of its own book.
    /** The sprite of the card of a class on the shelf, if there is one. */
    function cardSprite(cls) {
      var ids = Object.keys(sprites);
      for (var i = 0; i < ids.length; i++) {
        var sp = sprites[ids[i]];
        if (sp && sp.getData && sp.getData('n') === 'c:' + cls) {
          return sp;
        }
      }
      return null;
    }

    function pieza(n, k, cara) {
      var cont = scene.add.container(0, 0);
      var cls = claseDe(n);
      var esClase = E.rank(n) === 1;
      cont.setDepth(10);
      if (esClase && scene.textures.exists('shelf.f.' + cls)) {
        cont.add(scene.add.image(0, 0, 'shelf.f.' + cls).setDisplaySize(84, 84));
        cont.add(scene.add.text(0, 27, E.CLASSES[cls].name, {fontFamily: 'Lexend', fontSize: '13px', fontStyle: '700',
          color: '#2b1a00'}).setOrigin(0.5));
        cont.add(scene.add.text(24, -32, k + '/' + E.CLASS_BOOK, {fontFamily: 'Lexend', fontSize: '16px',
          fontStyle: '800', color: '#ffffff', stroke: '#2b1a00', strokeThickness: 4}).setOrigin(0.5));
        cont.setSize(84, 84);
        cont.setData('n', n);
        return cont;
      }
      var g = scene.add.graphics();
      var col = esClase ? COLORS[cls] : 0xf3e6c8;
      g.fillStyle(0x000000, 0.25);
      g.fillRoundedRect(-41, -37, 82, 82, 14);
      g.fillStyle(col, 1);
      g.fillRoundedRect(-41, -41, 82, 82, 14);
      cont.add(g);
      var key = 'shelf.b.' + (esClase ? (cara || '') : n);
      var img = scene.add.image(0, esClase ? -8 : -4, scene.textures.exists(key) ? key : '__MISSING');
      if (!scene.textures.exists(key)) {
        img.setVisible(false);
      }
      var lado = esClase ? 50 : 66;
      if (!esClase) {
        var dd = EST.ph.dibujo(n, 82, 0);
        img.y = dd.y;
        lado = dd.lado;
      }
      img.setDisplaySize(lado, lado);
      cont.add(img);
      if (esClase) {
        cont.add(scene.add.text(0, 24, E.CLASSES[cls].name, {fontFamily: 'Lexend', fontSize: '14px', fontStyle: '700',
          color: '#2b1a00'}).setOrigin(0.5));
        cont.add(scene.add.text(24, -32, k + '/' + E.CLASS_BOOK, {fontFamily: 'Lexend', fontSize: '16px',
          fontStyle: '800', color: '#ffffff', stroke: '#2b1a00', strokeThickness: 4}).setOrigin(0.5));
      } else if (juego && juego.s.badge) {
        EST.ph.conRasgo(scene, cont, img, n, rasgoDe(n), 82);
      }
      cont.setSize(84, 84);
      cont.setData('n', n);
      return cont;
    }

    function preload() {
      var ld = this.load;
      var add = function(kind, key, as) {
        var src = GO.src(kind, key);
        if (src) {
          ld.image(as, src);
        }
      };
      Object.keys(E.BEINGS).forEach(function(b) {
        add('ser', b, 'shelf.b.' + b);
      });
      add('pieza', 'scene.shelf', 'shelf.fondo');
      E.CLASS_ORDER.forEach(function(c) {
        add('pieza', 'icon.shelf.class.' + c, 'shelf.f.' + c);
      });
      ['idle', 'roll', 'laugh'].forEach(function(g) {
        var src = GO.src('pieza', 'spr.shelf.embrollo.' + g);
        var json = GO.src('dato', 'anim.spr.shelf.embrollo.' + g);
        if (src) {
          ld.spritesheet('shelf.emb.' + g, src, {frameWidth: 230, frameHeight: 230});
        }
        if (json) {
          ld.json('shelf.emb.' + g + '.json', json);
        }
      });
      add('pieza', 'tex.hilo.lana', 'shelf.hilo.lana');
      var sheet = function(key, as, w, h) {
        var src = GO.src('pieza', key);
        if (src) {
          ld.spritesheet(as, src, {frameWidth: w, frameHeight: h});
        }
      };
      sheet('fx.shelf.fuse', 'shelf.fx.fuse', 256, 256);
      sheet('fx.shelf.pages', 'shelf.fx.pages', 256, 256);
      sheet('fx.shelf.knot', 'shelf.fx.knot', 256, 224);
    }

    function create() {
      scene = this;
      if (this.textures.exists('shelf.fondo')) {
        this.add.image(0, 0, 'shelf.fondo').setOrigin(0, 0).setDepth(0).setDisplaySize(W, H);
      } else {
        var g = this.add.graphics();
        g.fillStyle(0x2a1a0e, 1);
        g.fillRect(0, 0, W, H);
        g.lineStyle(4, 0xd4583c, 0.9);
        g.lineBetween(GX - 6, GBOT - (E.ROWS - 1) * CELL, GX + E.COLS * CELL + 6, GBOT - (E.ROWS - 1) * CELL);
      }
      var an = this.anims;
      function anim(key, sheet, from, to, fps, rep) {
        if (an.exists(key) || !scene.textures.exists(sheet)) {
          return;
        }
        an.create({key: key, frames: an.generateFrameNumbers(sheet, {start: from, end: to}), frameRate: fps, repeat: rep});
      }
      anim('shelf-emb-idle', 'shelf.emb.idle', 0, 35, 12, -1);
      anim('shelf-emb-roll', 'shelf.emb.roll', 0, 23, 24, -1);
      anim('shelf-emb-laugh', 'shelf.emb.laugh', 0, 28, 12, 0);
      anim('shelf-knot-in', 'shelf.fx.knot', 0, 9, 20, 0);
      anim('shelf-knot-loop', 'shelf.fx.knot', 10, 15, 20, -1);
      anim('shelf-knot-out', 'shelf.fx.knot', 16, 27, 20, 0);
      anim('shelf-fx-fuse', 'shelf.fx.fuse', 0, 13, 24, 0);
      anim('shelf-fx-pages', 'shelf.fx.pages', 0, 17, 24, 0);
      // The thread: a rope of the drawn wool from the Embrollo's mouth to the hanging being; a line if there is no rope.
      if (this.add.rope && this.textures.exists('shelf.hilo.lana') && !this.textures.exists('shelf.hilo.fino')) {
        var src = this.textures.get('shelf.hilo.lana').getSourceImage();
        var cv = this.textures.createCanvas('shelf.hilo.fino', src.width, 8);
        cv.context.drawImage(src, 0, 0, src.width, src.height, 0, 0, src.width, 8);
        cv.refresh();
      }
      if (this.add.rope && this.textures.exists('shelf.hilo.fino')) {
        var pts = [];
        for (var i = 0; i < 12; i++) {
          pts.push(new Phaser.Math.Vector2(0, 0));
        }
        hilo = this.add.rope(0, 0, 'shelf.hilo.fino', null, pts).setDepth(15);
        hilo.esCuerda = true;
      } else {
        hilo = this.add.graphics().setDepth(15);
      }
      if (this.textures.exists('shelf.emb.idle')) {
        embro = this.add.sprite(EMBX, EMBY, 'shelf.emb.idle').setOrigin(124.8 / 230, 216 / 230).setDepth(25);
        embro.play('shelf-emb-idle');
        embro.on('animationcomplete', function(a) {
          if (a.key === 'shelf-emb-laugh') {
            embro.play('shelf-emb-idle');
          }
        });
      } else {
        embro = this.add.circle(EMBX, EMBY - 60, 40, 0x6a54b8).setDepth(25);
      }
      this.input.on('pointermove', function(p) {
        if (!juego || juego.s.over) {
          return;
        }
        var c = Math.floor((p.x - GX) / CELL);
        if (c >= 0 && c < E.COLS) {
          aim = c;
        }
      });
      this.input.on('pointerdown', function(p) {
        if (!juego || juego.s.over || ocupado || BOT || pausa() || Date.now() < juego.listo) {
          return;
        }
        if (!juego.s.badge && colgado && Math.abs(p.x - colgado.x) < 50 && Math.abs(p.y - colgado.y) < 50) {
          mira();
          return;
        }
        var c = Math.floor((p.x - GX) / CELL);
        if (c < 0 || c >= E.COLS || p.y < GTOP - 120 || p.y > GBOT + 10) {
          return;
        }
        suelta(c);
      });
      if (Q.jugar) {
        empieza();
      }
      // «Jugar» touched while the scene was still being made: the play starts now.
      if (quiere) {
        quiere = false;
        empieza();
      }
    }

    // ---------- A play ----------
    function nuevoJuego() {
      var semilla = semillaDe(enviadas);
      var ease = sala === 'sala' ? Math.min(2, mem.derrotas.sala || 0) : 0;
      var calm = mem.ajustes.sinprisa ? 1 : 0;
      var s = E.start(sala, E.sack(sala, semilla), {ease: ease, calm: calm});
      return {s: s, semilla: semilla, log: [], dicho: {}, ease: ease, calm: calm, hang: 0, listo: 0,
        bot: BOT && window.TesapeShelfBots ? window.TesapeShelfBots.make(BOT, semilla * 7 + 3) : null, plan: null,
        primera: !(memory.plays | 0) && !enviadas};
    }

    var librosVistos = 0;
    function empieza() {
      // Closed already, or its scene gone (a bot or a late touch asking for another play): nothing to start. Not
      // made yet: it starts when it is.
      if (!scene && !cerrado) {
        quiere = true;
        return;
      }
      if (cerrado || !scene.add) {
        return;
      }
      limpia();
      librosVistos = 0;
      juego = nuevoJuego();
      $('entrada').hidden = true;
      $('final').hidden = true;
      $('libros').hidden = false;
      $('despues').hidden = false;
      ui.libros.pon(juego.s.goal);
      nuevoColgado();
      if (!juego.s.touched) {
        unaVez('inicio.e', 'inicioe');
        unaVez('inicio.d', 'iniciod');
        mano(cellX(2), GBOT - 2 * CELL, TX('ui_mano', 'Toca una balda'));
      }
      if (!juego.s.badge) {
        unaVez('mira', 'mira');
      }
    }

    function limpia() {
      Object.keys(sprites).forEach(function(id) {
        sprites[id].destroy();
      });
      sprites = {};
      Object.keys(nudos).forEach(function(k) {
        nudos[k].destroy();
      });
      nudos = {};
      if (colgado) {
        colgado.destroy();
        colgado = null;
      }
      ocupado = 0;
      mano(null);
    }

    function nuevoColgado() {
      // Closed, or its scene gone with the place that lent it: nothing to draw.
      if (cerrado || !scene || !scene.add) {
        return;
      }
      if (colgado) {
        colgado.destroy();
        colgado = null;
      }
      var b = E.hanging(juego.s);
      if (!b) {
        return;
      }
      colgado = pieza(b, 1);
      colgado.setDepth(20);
      colgado.setPosition(cellX(aim), HANGY);
      colgado.setData('visto', juego.s.badge ? 1 : 0);
      if (!juego.s.badge) {
        var lupa = EST.ph.lupa(scene, 82, {late: !mem.ajustes.menos});
        colgado.add(lupa);
        colgado.setData('lupa', lupa);
      }
      juego.hang = 0;
      juego.listo = Date.now() + 350;
      ui.despues.pon(E.coming(juego.s).map(function(n) {
        return {ser: n, rasgo: juego.s.badge ? rasgoDe(n) : null};
      }), juego.s.sack.length - juego.s.next);
      avisos();
    }

    // The two rules nobody says: the first time each one can be seen, a short line and the hand on it.
    function avisos() {
      var s = juego.s, porGrupo = {};
      for (var c = 0; c < E.COLS; c++) {
        for (var r = 0; r < s.grid[c].length; r++) {
          var n = s.grid[c][r].n;
          if (E.rank(n) === 1) {
            var g = E.CLASSES[claseDe(n)].g;
            (porGrupo[g] = porGrupo[g] || []).push([c, r]);
          }
        }
      }
      ['vert', 'inv'].forEach(function(g) {
        if (porGrupo[g] && porGrupo[g].length >= 2 && !mem.dicho['dos.' + g]) {
          unaVez('dos.' + g, 'dos_' + g);
          manoUnRato(cellX(porGrupo[g][1][0]), cellY(porGrupo[g][1][1]));
        }
      });
    }
    var manoT = 0;
    function manoUnRato(x, y) {
      mano(x, y, '');
      clearTimeout(manoT);
      manoT = later(function() {
        mano(null);
      }, 2600);
    }

    // Settings pause the play, and so does a hidden page.
    function pausa() {
      return !$('panel-ajustes').hidden || document.hidden;
    }

    function mira() {
      if (!colgado || colgado.getData('visto')) {
        return;
      }
      colgado.setData('visto', 1);
      var l = colgado.getData('lupa');
      if (l) {
        l.destroy();
      }
      var hn = E.hanging(juego.s);
      EST.ph.conRasgo(scene, colgado, colgado.list[1], hn, rasgoDe(hn), 82);
      juego.s.looks++;
      juego.log.push([juego.s.t, 'l']);
      Sonido.toca('mira');
      if (!mem.ajustes.menos) {
        scene.tweens.add({targets: colgado, scale: 1.25, duration: 120, yoyo: true});
      }
    }

    // The student drops the hanging being.
    function suelta(c) {
      var s = juego.s;
      if (E.knotted(s, c) || E.height(s, c) >= E.ROWS) {
        Sonido.toca('nope');
        if (colgado && !mem.ajustes.menos) {
          scene.tweens.add({targets: colgado, x: colgado.x + 10, duration: 50, yoyo: true, repeat: 2});
        }
        return;
      }
      var b = E.hanging(s);
      var below = s.grid[c].length ? s.grid[c][s.grid[c].length - 1] : null;
      var step = s.t;
      if (!E.drop(s, c, 's')) {
        return;
      }
      juego.log.push([step, c]);
      mano(null);
      anima(s.ev.slice(), b, below ? below.n : '');
    }

    // The Embrollo drops it, when the thread ran out.
    function soltoEmbrollo(evs, b) {
      var m = E.BEINGS[b][1];
      unaVez('p:auto', m === 'nada' ? 'autonada' : (m === 'vuela' ? 'auto' : 'autoanda'));
      Sonido.toca('risa');
      if (embro && embro.anims && scene.anims.exists('shelf-emb-laugh')) {
        embro.play('shelf-emb-laugh');
      }
      juego.log.push([juego.s.thread, 'e']);
      anima(evs, b, '');
    }

    // The creature cheers the first play in the adventure (`cheers`): a short sound, no words of the druid.
    function reaccion(cadena) {
      if (GO.cheers && juego.primera) {
        Sonido.toca('funde', Math.min(6, cadena + 2));
        return;
      }
      var keys = ['react_toma', 'react_cadena', 'react_bienvisto', 'react_menudafila'];
      var l = L(keys[Math.min(cadena - 2, keys.length - 1)]);
      di(l[0], l[1], 1200);
    }

    // What the events say, one after another: the being falls, the kin fuse, the books leave, the columns close up.
    function anima(evs, b, belowN) {
      ocupado = 1;
      if (colgado) {
        colgado.destroy();
        colgado = null;
      }
      var i = 0;
      var lento = mem.ajustes.menos ? 0.01 : 1;
      function siguiente() {
        if (i >= evs.length) {
          fin();
          return;
        }
        var ev = evs[i++];
        var wait = 0;
        if (ev[0] === 'drop') {
          var p = pieza(ev[1], 1);
          p.setPosition(cellX(ev[2]), HANGY);
          sprites[ev[5]] = p;
          var dur = (140 + 30 * (E.ROWS - ev[3])) * lento;
          scene.tweens.add({targets: p, y: cellY(ev[3]), duration: dur, ease: 'Quad.easeIn', onComplete: function() {
            Sonido.toca('cae');
            if (!mem.ajustes.menos) {
              scene.tweens.add({targets: p, scaleY: 0.86, duration: 60, yoyo: true});
            }
          }});
          wait = dur + 60;
        } else if (ev[0] === 'fuse') {
          var me = sprites[ev[8]], other = sprites[ev[9]];
          var cls = ev[1].substring(2);
          if (other) {
            scene.tweens.add({targets: other, x: cellX(ev[2]), y: cellY(ev[3]), scale: 0.4, alpha: 0,
              duration: 150 * lento, onComplete: function() {
                other.destroy();
              }});
            delete sprites[ev[9]];
          }
          var cara = E.rank(ev[6]) === 0 ? ev[6] : (me ? me.getData('cara') : '') || (E.rank(ev[7]) === 0 ? ev[7] : '');
          later(function() {
            if (me) {
              me.destroy();
            }
            var nuevo = pieza(ev[1], ev[4], cara);
            nuevo.setData('cara', cara);
            nuevo.setPosition(cellX(ev[2]), cellY(ev[3]));
            sprites[ev[8]] = nuevo;
            if (!mem.ajustes.menos) {
              nuevo.setScale(1.3);
              scene.tweens.add({targets: nuevo, scale: 1, duration: 220, ease: 'Back.easeOut'});
              efecto('shelf-fx-fuse', 'shelf.fx.fuse', cellX(ev[2]), cellY(ev[3]), true);
            }
            letrero(cellX(ev[2]), cellY(ev[3]) - 54, E.CLASSES[cls].name + ' ' + ev[4] + '/' + E.CLASS_BOOK, ev[5]);
            Sonido.toca('funde', ev[5]);
            unaVez('clase.' + cls, 'clase_' + cls);
            if (ev[5] >= 2 && !juego.dicho['p:cadena' + ev[5]]) {
              juego.dicho['p:cadena' + ev[5]] = 1;
              reaccion(ev[5]);
            }
            var trampa = (E.rank(ev[6]) === 0 && E.BEINGS[ev[6]][2]) || (E.rank(ev[7]) === 0 && E.BEINGS[ev[7]][2]);
            if (trampa) {
              unaVez('p:trampa', 'trampa');
            }
            coloca(ev[10]);
          }, 150 * lento);
          wait = (150 + 260) * lento;
        } else if (ev[0] === 'book') {
          var a = sprites[ev[8]], bb = sprites[ev[9]];
          var ty = 110 + 46 + (librosVistos * 66) + 28;
          [a, bb].forEach(function(spr) {
            if (!spr) {
              return;
            }
            scene.tweens.add({targets: spr, x: 200, y: ty, scale: 0.5, alpha: 0.2, duration: 520 * lento,
              ease: 'Cubic.easeIn', onComplete: function() {
                spr.destroy();
              }});
          });
          delete sprites[ev[8]];
          delete sprites[ev[9]];
          if (!mem.ajustes.menos) {
            efecto('shelf-fx-pages', 'shelf.fx.pages', cellX(ev[2]), cellY(ev[3]), false);
          }
          Sonido.toca('libro');
          var g = ev[1];
          var de = [ev[6], ev[7]];
          later(function() {
            librosVistos++;
            poneLibroN(g, ev[4], de);
            coloca(ev[10]);
          }, 520 * lento);
          if (g.indexOf('c:') !== 0) {
            unaVez('libro.' + g, 'libro_' + g);
          }
          wait = 640 * lento;
        } else if (ev[0] === 'knot') {
          nudo(ev[1]);
          unaVez('p:nudo', 'nudo');
          if (!mem.dicho.nudoaviso) {
            unaVez('nudoaviso', 'nudoaviso');
            manoUnRato(cellX(ev[1]), GTOP + 34);
          }
          Sonido.toca('nudo');
          wait = 200 * lento;
        } else if (ev[0] === 'untie') {
          if (nudos[ev[1]]) {
            if (nudos[ev[1]].anims && scene.anims.exists('shelf-knot-out')) {
              nudos[ev[1]].play('shelf-knot-out');
            } else {
              nudos[ev[1]].destroy();
            }
            delete nudos[ev[1]];
          }
          Sonido.toca('suelta');
        } else if (ev[0] === 'hold') {
          var h = sprites[ev[3]];
          if (h) {
            scene.tweens.add({targets: h, y: H + 80, alpha: 0, duration: 400 * lento, onComplete: function() {
              h.destroy();
            }});
            delete sprites[ev[3]];
          }
          unaVez('p:sujeta', 'sujeta');
          Sonido.toca('sujeta');
          later(function() {
            coloca(ev[4]);
          }, 400 * lento);
          wait = 450 * lento;
        } else if (ev[0] === 'kin') {
          // Two loose ones of a class that has its card: they do not fuse, each goes to its card. The card nods.
          unaVez('p:aficha', 'aficha');
          var ficha = cardSprite(ev[1]);
          if (ficha && !mem.ajustes.menos) {
            scene.tweens.add({targets: ficha, scale: 1.18, duration: 160, yoyo: true, repeat: 1});
          }
        }
        later(siguiente, wait);
      }
      // The Embrollo's lie, seen: a being that fools, on one of another class that moves like it, and nothing fuses.
      var fused = evs.some(function(ev) {
        return ev[0] === 'fuse' || ev[0] === 'book';
      });
      if (!fused && belowN && E.classOf(belowN) !== E.BEINGS[b][0] && E.moves(belowN) === E.BEINGS[b][1]) {
        if (GO.says && GO.says['engana_' + b]) {
          unaVez('engana.' + b, 'engana_' + b);
        } else {
          unaVez('nofunden', 'nofunden');
        }
      }
      siguiente();
    }

    function poneLibroN(g, cuenta, de) {
      var esClase = g.indexOf('c:') === 0;
      var nombre = esClase ? E.CLASSES[g.substring(2)].name : E.GROUPS[g].name;
      var grupo = esClase ? E.CLASSES[g.substring(2)].g : g;
      // A book of a big group says the two classes it joined: two «Vertebrados» on the shelf read as a mistake to the
      // blind player of the fourth whole path.
      var clases = esClase ? [] : (de || []).filter(function(n) {
        return String(n).indexOf('c:') === 0 && E.CLASSES[String(n).substring(2)];
      }).map(function(n) {
        return E.CLASSES[n.substring(2)].name.toLowerCase();
      });
      ui.libros.coloca({nombre: nombre, clave: esClase ? g.substring(2) : g, grupo: grupo, cuenta: cuenta,
        de: clases.length === 2 ? EST.t('juntos', '{a} y {b}').replace('{a}', clases[0]).replace('{b}', clases[1]) : '',
        quieto: mem.ajustes.menos}, librosVistos - 1);
    }

    // Every piece to where the state says it is.
    function coloca(snap) {
      for (var i = 0; i < snap.length; i++) {
        var spr = sprites[snap[i][0]];
        if (!spr) {
          continue;
        }
        var x = cellX(snap[i][1]), y = cellY(snap[i][2]);
        if (spr.x !== x || spr.y !== y) {
          scene.tweens.add({targets: spr, x: x, y: y, duration: mem.ajustes.menos ? 1 : 160, ease: 'Quad.easeIn'});
        }
      }
    }

    function embroAnda(anda) {
      if (!embro || !embro.anims) {
        return;
      }
      var k = embro.anims.currentAnim ? embro.anims.currentAnim.key : '';
      if (k === 'shelf-emb-laugh' && embro.anims.isPlaying) {
        return;
      }
      if (anda && k !== 'shelf-emb-roll' && scene.anims.exists('shelf-emb-roll')) {
        embro.play('shelf-emb-roll');
      } else if (!anda && k !== 'shelf-emb-idle' && scene.anims.exists('shelf-emb-idle')) {
        embro.play('shelf-emb-idle');
      }
    }
    // The point of the Embrollo's mouth now, from the atlas of the gesture he is playing.
    function boca() {
      if (!embro || !embro.anims || !embro.anims.currentAnim) {
        return [embro ? embro.x : EMBX, embro ? embro.y - 40 : EMBY - 40];
      }
      var g = embro.anims.currentAnim.key.replace('shelf-emb-', '');
      var meta = scene.cache.json.get('shelf.emb.' + g + '.json');
      var i = embro.anims.currentFrame ? embro.anims.currentFrame.index - 1 : 0;
      var h = meta && meta.meta && meta.meta.hilo ? meta.meta.hilo[Math.max(0, i) % meta.meta.hilo.length] : [92, 190];
      return [embro.x + (h[0] - 124.8), embro.y + (h[1] - 216)];
    }
    function cuerda(card) {
      if (!hilo) {
        return;
      }
      if (!card) {
        if (hilo.esCuerda) {
          hilo.setVisible(false);
        } else {
          hilo.clear();
        }
        return;
      }
      var a = boca(), bx = card.x, by = card.y - 41;
      var n = 12, pts = [];
      for (var i = 0; i < n; i++) {
        var u = i / (n - 1);
        pts.push([a[0] + (bx - a[0]) * u, a[1] + (by - a[1]) * u + 46 * 4 * u * (1 - u)]);
      }
      if (hilo.esCuerda) {
        hilo.setVisible(true);
        for (var j = 0; j < n; j++) {
          hilo.points[j].x = pts[j][0];
          hilo.points[j].y = pts[j][1];
        }
        if (hilo.setDirty) {
          hilo.setDirty();
        } else if (hilo.setPoints) {
          hilo.setPoints(hilo.points);
        }
      } else {
        hilo.clear();
        hilo.lineStyle(6, 0x8a72e8, 1);
        hilo.beginPath();
        hilo.moveTo(pts[0][0], pts[0][1]);
        for (var k = 1; k < n; k++) {
          hilo.lineTo(pts[k][0], pts[k][1]);
        }
        hilo.strokePath();
      }
    }
    function efecto(key, sheet, x, y, add) {
      if (mem.ajustes.menos || !scene.textures.exists(sheet) || !scene.anims.exists(key)) {
        return;
      }
      var fx = scene.add.sprite(x, y, sheet).setScale(230 / 256).setDepth(30);
      if (add) {
        fx.setBlendMode(Phaser.BlendModes.ADD);
      }
      fx.play(key);
      fx.on('animationcomplete', function() {
        fx.destroy();
      });
    }
    function nudo(c) {
      if (scene.textures.exists('shelf.fx.knot') && scene.anims.exists('shelf-knot-in')) {
        var k = scene.add.sprite(cellX(c), GTOP + 46, 'shelf.fx.knot').setScale(0.5).setOrigin(0.5, 0.42857).setDepth(12);
        k.play('shelf-knot-in');
        k.on('animationcomplete', function(a) {
          if (a.key === 'shelf-knot-in') {
            k.play('shelf-knot-loop');
          } else if (a.key === 'shelf-knot-out') {
            k.destroy();
          }
        });
        nudos[c] = k;
        return;
      }
      var g = scene.add.graphics();
      g.lineStyle(10, 0x7d5ec9, 1);
      var x0 = GX + c * CELL + 8, x1 = GX + (c + 1) * CELL - 8;
      for (var i = 0; i < 3; i++) {
        g.lineBetween(x0, GTOP + 18 + i * 16, x1, GTOP + 24 + i * 16);
      }
      nudos[c] = g;
    }
    function letrero(x, y, texto, cadena) {
      var t = scene.add.text(x, y, texto + (cadena >= 2 ? '  x' + cadena : ''), {fontFamily: 'Lexend', fontSize: '22px',
        fontStyle: '800', color: '#fff4c8', stroke: '#2b1a00', strokeThickness: 6}).setOrigin(0.5).setDepth(40);
      scene.tweens.add({targets: t, y: y - 40, alpha: 0, duration: 900, delay: 200, onComplete: function() {
        t.destroy();
      }});
    }

    function fin() {
      ocupado = 0;
      // A drop that ends once the game was closed (its tween outlived it): nothing more to draw.
      if (cerrado) {
        return;
      }
      if (juego.s.over) {
        termina();
        return;
      }
      nuevoColgado();
    }

    /** What the play sends: the server plays it again and keeps what the character remembers. */
    function envio() {
      var seen = Object.keys(mem.dicho).filter(function(k) {
        return /^[a-z0-9.]{1,24}$/.test(k);
      });
      return {shelf: {v: E.V, level: sala, log: E.pack(juego.log), seed: GO.seed | 0, seal: GO.seal || '',
        calm: juego.calm, notes: {seen: seen, set: {calm: !!mem.ajustes.sinprisa, less: !!mem.ajustes.menos,
          mute: !mem.ajustes.sonido}}}};
    }

    function termina() {
      var r = E.result(juego.s);
      enviadas++;
      if (GO.onplay) {
        GO.onplay(envio());
      }
      if (window.TESAPE_SHELF_TEST) {
        window.TESAPE_SHELF_TEST.result = r;
      }
      if (r.won) {
        ganadoAqui = true;
        mem.derrotas.sala = 0;
        var antes2 = mem.ganado[sala];
        if (antes2 === undefined || r.used < antes2) {
          mem.ganado[sala] = r.used;
        }
        Sonido.toca('gana');
        di(L('gana')[0], L('gana')[1], 3600);
      } else {
        if (sala === 'sala') {
          mem.derrotas.sala = (mem.derrotas.sala || 0) + 1;
        }
        Sonido.toca('pierde');
        var lp = L(r.why === 'empty' ? 'pierdevacio' : 'pierdelleno');
        di(lp[0], lp[1], 2600);
      }
      later(function() {
        tarjetaFinal(r);
      }, 1400);
    }

    function tarjetaFinal(r) {
      var f = $('final');
      EST.final(f, {gana: r.won, sala: sala, libros: r.books, meta: r.goal, usados: r.used, marca: mem.ganado[sala],
        nueva: r.won && mem.ganado[sala] === r.used, porque: r.why === 'empty' ? 'saco' : 'lleno', dato: EST.DATOS[sala],
        ya: ganadoAqui && !r.won});
      f.hidden = false;
      Array.prototype.forEach.call(f.querySelectorAll('[data-accion]'), function(b) {
        var accion = b.getAttribute('data-accion');
        b.onclick = function() {
          Sonido.toca('toque');
          if (accion === 'otra') {
            empieza();
          } else if (r.won || accion === 'seguir') {
            // «Seguir»: the room in order, the node goes on.
            if (GO.onwon) {
              GO.onwon();
            }
          } else {
            entrada();
          }
        };
      });
    }

    // ---------- The way in: the room of the node, and the others as the character has them ----------
    function abierta(nombre) {
      var i = E.LEVEL_ORDER.indexOf(nombre);
      return nombre === sala || i === 0 || mem.ganado[E.LEVEL_ORDER[i - 1]] !== undefined;
    }
    function entrada() {
      limpia();
      juego = null;
      librosVistos = 0;
      $('final').hidden = true;
      $('libros').hidden = true;
      $('despues').hidden = true;
      $('entrada').hidden = false;
      $('titulo').textContent = TX('ui_titulo', 'Junta a los parientes.');
      // Won already: «Seguir» first, and the play again only to better the mark.
      var sigue = $('seguir-tarjeta');
      var jugar = $('jugar');
      if (!sigue) {
        sigue = document.createElement('button');
        sigue.type = 'button';
        sigue.id = 'seguir-tarjeta';
        sigue.className = 'btn btn-main es-jugar';
        sigue.textContent = TX('ui_seguir', 'Seguir');
        on(sigue, 'click', function() {
          if (GO.onwon) {
            GO.onwon();
          }
        });
        jugar.parentNode.insertBefore(sigue, jugar);
      }
      sigue.hidden = !ganadoAqui;
      jugar.classList.toggle('btn-main', !ganadoAqui);
      jugar.classList.toggle('es-jugar', !ganadoAqui);
      jugar.classList.toggle('mg-mejorar', ganadoAqui);
      jugar.lastChild.textContent = ganadoAqui ? TX('ui_mejorar', 'Mejorar marca') : TX('ui_jugar', 'Jugar');
      EST.premio($('premio'));
      var abiertas = {}, marcas = {};
      E.LEVEL_ORDER.forEach(function(nombre) {
        // Only the room of this node is played here; the others show how the character has them: open (from its own
        // stone) or locked (the blind player of the fourth whole path saw the cellar open on the map and «Cerrada» here).
        abiertas[nombre] = nombre === sala || abierta(nombre);
        if (mem.ganado[nombre] !== undefined) {
          marcas[nombre] = mem.ganado[nombre];
        }
      });
      EST.salas($('salas'), {sala: sala, abiertas: abiertas, marcas: marcas, soloEsta: true}, function() {
        // The room of the node is the one chosen.
      });
    }

    on($('jugar'), 'click', function() {
      Sonido.init();
      Sonido.toca('toque');
      empieza();
    });
    on($('volver'), 'click', function() {
      if (juego || $('entrada').hidden) {
        entrada();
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
    });
    on($('ajustes'), 'click', function() {
      var p = $('panel-ajustes');
      p.hidden = !p.hidden;
      $('ajustes').setAttribute('aria-expanded', p.hidden ? 'false' : 'true');
    });
    Array.prototype.forEach.call(GO.root.querySelectorAll('[data-ajuste]'), function(bt) {
      var k = bt.getAttribute('data-ajuste');
      bt.setAttribute('aria-pressed', mem.ajustes[k] ? 'true' : 'false');
      on(bt, 'click', function() {
        mem.ajustes[k] = !mem.ajustes[k];
        if (k === 'sinprisa' && GO.calm) {
          // «Sin prisa», once chosen, for the whole adventure.
          GO.calm(!!mem.ajustes.sinprisa);
        }
        bt.setAttribute('aria-pressed', mem.ajustes[k] ? 'true' : 'false');
        GO.root.classList.toggle('menos', !!mem.ajustes.menos);
        Sonido.activo(!!mem.ajustes.sonido);
        // «Sin prisa» counts from the next play: the server plays each one with the settings it began with.
      });
    });
    on(window, 'keydown', function(e) {
      GO.root.classList.add('teclado');
      if (!juego || juego.s.over || ocupado) {
        return;
      }
      var n = parseInt(e.key, 10);
      if (n >= 1 && n <= E.COLS) {
        suelta(n - 1);
      } else if (e.key === 'ArrowLeft') {
        aim = Math.max(0, aim - 1);
      } else if (e.key === 'ArrowRight') {
        aim = Math.min(E.COLS - 1, aim + 1);
      } else if (e.key === ' ' || e.key === 'Enter') {
        suelta(aim);
        e.preventDefault();
      } else if (e.key === 'm' || e.key === 'M') {
        mira();
      }
    });

    // ---------- The clock: the thread runs only once the first being is down ----------
    function update(time, delta) {
      if (!scene) {
        return;
      }
      if (!juego || juego.s.over) {
        if (embro && embro.setPosition) {
          embro.setPosition(EMBX, EMBY);
          embroAnda(false);
        }
        cuerda(null);
        return;
      }
      var s = juego.s;
      if (colgado && !ocupado) {
        colgado.x += (cellX(aim) - colgado.x) * 0.3;
      }
      if (colgado) {
        var frac = s.thread && s.touched ? Math.min(1, s.t / s.thread) : 0;
        var ex = EMBX - (EMBX - (colgado.x + 120)) * frac * frac;
        var antesX = embro.x;
        embro.setPosition(ex, EMBY);
        embroAnda(Math.abs(embro.x - antesX) > 0.3);
        cuerda(colgado);
      } else {
        cuerda(null);
      }
      if (ocupado || pausa()) {
        return;
      }
      acum += delta * RAPIDO;
      while (acum >= STEPMS && !ocupado) {
        acum -= STEPMS;
        juego.hang++;
        // The automatic player (the tests of the browser).
        if (juego.bot && !s.over) {
          if (!juego.plan) {
            juego.plan = juego.bot.decide(s);
          }
          if (juego.hang >= juego.plan.wait) {
            var pl = juego.plan;
            juego.plan = null;
            if (pl.look && !s.badge) {
              mira();
            }
            if (!(s.thread && s.touched && pl.wait >= s.thread)) {
              suelta(pl.col);
              return;
            }
          }
        }
        if (!s.touched && juego.hang === 80) {
          unaVez('p:ayuda', 'ayuda');
        }
        var b = E.hanging(s);
        if (E.tick(s)) {
          soltoEmbrollo(s.ev.slice(), b);
          return;
        }
      }
    }

    // ---------- The engine of the place, lent ----------
    game = GO.game;
    game.textures.getTextureKeys().forEach(function(k) {
      antes.textures[k] = true;
    });
    (game.anims.anims ? game.anims.anims.keys() : []).forEach(function(k) {
      antes.anims[k] = true;
    });
    game.scene.add('shelf', {key: 'shelf', preload: preload, create: create, update: update}, true);
    fit();
    entrada();
    if (window.TESAPE_SHELF_TEST) {
      window.TESAPE_SHELF_TEST.game = {play: function() {
        empieza();
      }, state: function() {
        return juego ? juego.s : null;
      }};
    }

    /** The game is left: what it listens to, its scene and everything it loaded go; the engine goes back as it was. */
    var close = function() {
      if (cerrado) {
        return;
      }
      cerrado = true;
      timers.forEach(clearTimeout);
      timers = [];
      offs.forEach(function(off) {
        off();
      });
      offs = [];
      if (sonando) {
        sonando.pause();
        sonando = null;
      }
      colaVoz = [];
      if (game) {
        try {
          game.scene.remove('shelf');
        } catch (e) {
          // Not added yet.
        }
        game.textures.getTextureKeys().forEach(function(k) {
          if (!antes.textures[k] && k.indexOf('shelf.') === 0) {
            game.textures.remove(k);
          }
        });
        (game.anims.anims ? game.anims.anims.keys() : []).forEach(function(k) {
          if (!antes.anims[k] && k.indexOf('shelf-') === 0) {
            game.anims.remove(k);
          }
        });
        ['idle', 'roll', 'laugh'].forEach(function(g) {
          if (game.cache && game.cache.json && game.cache.json.exists('shelf.emb.' + g + '.json')) {
            game.cache.json.remove('shelf.emb.' + g + '.json');
          }
        });
      }
      GO.root.innerHTML = '';
    };
    return {close: close, fit: fit};
  };
})();
