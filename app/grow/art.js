/**
 * The art of «Hoja a hoja», by key: every piece of the art pack of the game, listed in its piezas (anim.grow.piezas)
 * with its anim.<key>.json when it is a sheet. This file loads each one as what it is:
 *
 * - a single drawing, scaled to its size in the scene (the artist paints at double size);
 * - a sheet in a grid (frame, cols, rows, frames), with its scale, its anchor and its clips or its three angles;
 * - a page of atlas in Phaser's JSON hash, with trimmed frames and a common sourceSize (the clouds that shrink).
 *
 * When the atlases are there (arte/atlas/indice.json and its pages), every key of the index is taken from its page
 * instead: the page is loaded once and each key gets a texture of its own name that shares the page's source, with
 * its frames 0, 1, 2… cut where the page's JSON says. Nothing else changes for the game: same keys, same frames, and
 * no new upload to the graphics card for each key. The page of the night and the page of the storm cloud come and go
 * (cargaGrupo, sueltaGrupo). The index is read every time: pages change.
 *
 * It also reads where things are: the buds, the acorns and the path of the water of each stage of the oak
 * (anim.roble.sitios.json), the tips of each stretch of root, where the long branch joins the trunk and how high the
 * water of the soil is for each stretch (sitios.suelo.json).
 *
 * Six small things have no painted piece asked of anyone and are drawn here: the veil of the night (one colour,
 * stretched), a soft flash, a crumb of leaf, the crossed drop over a leaf with no water, the Embrollo's eyes in the
 * dark and the ring of the keyboard's firefly.
 *
 * In the plugin, each file comes from the art packs of the site by its key (window.TesapeGrowUrl, app/grow.js).
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function() {
  'use strict';

  var TAU = Math.PI * 2;
  /** Where a file of the game is, in the art packs of the site (app/grow.js). */
  var U = window.TesapeGrowUrl;

  /** The foot of the tree in the scene, how wide a column of buds is at each stage and how big its leaves are shown. */
  var PIE = {x: 600, y: 560};
  var ANCHO = [0, 22, 30, 46, 62, 68];
  var TALLA = [0, 0.5, 0.7, 1, 1, 1];
  /** Filled from anim.roble.sitios.json: buds [x, y, angle, water path], acorns, box of the drawing and height. */
  var SITIOS = {1: [], 2: [], 3: [], 4: [], 5: []};
  var BELLOTAS = {};
  var CAJA = {};
  var ALTO = [0, 100, 230, 350, 440, 420];
  var DIBUJO = {1: 'being.roble.1', 2: 'being.roble.2', 3: 'being.roble.3', 4: 'being.roble.4', 5: 'being.roble.5'};
  /** The root: the tips of each stretch from the foot (thick and fine), and which one each stage uses. */
  var RAIZ = {gruesa: [], fina: [], de: {1: 'fina', 2: 'fina', 3: 'gruesa', 4: 'gruesa', 5: 'gruesa'}};
  /** The long branch: where its top left corner goes from the foot of the fifth stage, and the buds of each length. */
  var RAMA = {x: 28, y: -259, yemas: {1: [], 2: [], 3: []}};
  /** The top of the water of the soil, in the scene, by the stretch of root it is at. */
  var SUELO = {agua: {1: 600, 2: 643, 3: 683, 4: 710, 5: 753, 6: 796}};
  /** The three painted angles of a leaf, as the living one brings them (each sheet may bring its own). */
  var ANGULOS = {izq: {cuadros: [0, 1], anchor: [0.689, 0.948], dx: -26}, recta: {cuadros: [2, 3], anchor: [0.505, 0.945], dx: 0},
    der: {cuadros: [4, 5], anchor: [0.313, 0.946], dx: 26}};
  var META = {};

  /** The size in the scene of the single drawings (the sheets say theirs). */
  var NOMINAL = {'scene.arroyo.dia': [1440, 560], 'scene.arroyo.noche': [1440, 560], 'scene.arroyo.tarde': [1440, 560], 'scene.arroyo.otono': [1440, 560],
    'scene.arroyo.suelo': [1440, 250], 'thing.agua.suelo': [1440, 170], 'thing.estaca': [60, 120], 'thing.luna': [160, 160], 'fx.nube.sombra': [400, 300],
    'spr.nube.lana.hilo': [24, 220], 'spr.nube.nubarron.hilo': [24, 220], 'fx.oruga.seda': [8, 400], 'being.roble.5.rama.1': [720, 160],
    'being.roble.5.rama.2': [720, 160], 'being.roble.5.rama.3': [720, 160]};
  [1, 2, 3, 4, 5, 6].forEach(function(n) {
    NOMINAL['being.roble.raiz.' + n] = [420, 250];
    NOMINAL['being.roble.raiz.fina.' + n] = [420, 250];
  });
  // Each level is a place of the way up, with its own backdrop at the sizes of the stream's (scene.<place>.dia,
  // .noche, .tarde, .otono and .suelo). The steps of root of the slope are a layer the size of the sky, over it.
  ['ladera', 'cumbre'].forEach(function(l) {
    ['dia', 'noche', 'tarde', 'otono'].forEach(function(p) {
      NOMINAL['scene.' + l + '.' + p] = [1440, 560];
    });
    NOMINAL['scene.' + l + '.suelo'] = [1440, 250];
  });
  NOMINAL['layer.ladera.escalones'] = [1440, 560];
  /** The backdrops and layers of the places come when their level does (cargaClaves), never all at the start. */
  var DE_LUGAR = /^(scene|layer)\./;

  function radial(c, x, y, r0, r1, stops) {
    var g = c.createRadialGradient(x, y, r0, x, y, r1);
    for (var i = 0; i < stops.length; i += 2) {
      g.addColorStop(stops[i], stops[i + 1]);
    }
    return g;
  }

  function blob(c, x, y, r, fill) {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fillStyle = fill;
    c.fill();
  }

  /** The six things drawn here: [width, height, painter]. */
  var PROPIAS = {
    'fx.velo': [16, 16, function(c) {
      c.fillStyle = '#0a1533';
      c.fillRect(0, 0, 16, 16);
    }],
    'fx.suave': [128, 128, function(c) {
      blob(c, 64, 64, 64, radial(c, 64, 64, 0, 64, [0, 'rgba(255,255,255,1)', 0.35, 'rgba(255,255,255,.55)', 1, 'rgba(255,255,255,0)']));
    }],
    'fx.hoja.mota': [16, 16, function(c) {
      blob(c, 8, 8, 7, radial(c, 6, 6, 0, 7, [0, '#e4f8a8', 1, '#58ad2c']));
    }],
    'fx.gota.no': [64, 64, function(c) {
      c.beginPath();
      c.moveTo(32, 6);
      c.bezierCurveTo(50, 30, 52, 40, 32, 56);
      c.bezierCurveTo(12, 40, 14, 30, 32, 6);
      var g = c.createLinearGradient(20, 10, 44, 56);
      g.addColorStop(0, '#bfe9ff');
      g.addColorStop(1, '#3d93d6');
      c.fillStyle = g;
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = '#1c5a94';
      c.stroke();
      c.beginPath();
      c.moveTo(10, 52);
      c.lineTo(54, 12);
      c.lineWidth = 7;
      c.lineCap = 'round';
      c.strokeStyle = '#fff';
      c.stroke();
      c.lineWidth = 4;
      c.strokeStyle = '#e0503a';
      c.stroke();
    }],
    'fx.ojos': [64, 32, function(c) {
      [16, 48].forEach(function(x) {
        blob(c, x, 16, 15, radial(c, x, 16, 2, 15, [0, 'rgba(255,196,60,1)', 0.5, 'rgba(255,150,30,.7)', 1, 'rgba(255,150,30,0)']));
        blob(c, x, 16, 3.5, '#201000');
      });
    }],
    'fx.luciernaga': [128, 128, function(c) {
      c.beginPath();
      c.arc(64, 64, 52, 0, TAU);
      c.lineWidth = 14;
      c.strokeStyle = 'rgba(255,236,150,.3)';
      c.stroke();
      c.lineWidth = 5;
      c.setLineDash([14, 10]);
      c.strokeStyle = '#fff6c8';
      c.stroke();
    }]
  };

  /** The groups of pages that do not come at the start: the night's with the first dusk, the storm cloud's only in Cumbre. */
  var APARTE = {noche: 1, nubarron: 1};
  /** Loose pieces no drawing of the game uses: with the atlases they are not loaded (each one is a texture more). */
  var SOBRAN = {'spr.figure.embrollo.idle.d': 1, 'spr.figure.embrollo.roll.d': 1, 'spr.figure.embrollo.throw.d': 1, 'being.bellota': 1, 'being.bellota.raiz': 1,
    'being.lombriz.encogida': 1, 'critter.moth': 1, 'figure.druida-mayor': 1, 'portrait.druida-mayor': 1, 'thing.piedra': 1};

  var Arte = {
    PIE: PIE, TALLA: TALLA, SITIOS: SITIOS, BELLOTAS: BELLOTAS, CAJA: CAJA, ANCHO: ANCHO, ALTO: ALTO, DIBUJO: DIBUJO, RAIZ: RAIZ, RAMA: RAMA, SUELO: SUELO,
    ANGULOS: ANGULOS, META: META, NOMINAL: NOMINAL, FALTAN: [], NOCHE: [], ATLAS: null, MONTADAS: {}, cargandoGrupo: {},

    /**
     * Takes the atlases. indice: arte/atlas/indice.json; jsons: the JSON hash of each page, by the name of the page.
     * From here on, every key of the index comes from its page.
     */
    atlas: function(indice, jsons) {
      Arte.ATLAS = indice && indice.claves && indice.paginas ? {indice: indice, json: jsons} : null;
    },

    /** Is this key one of the atlases? */
    enAtlas: function(key) {
      return !!(Arte.ATLAS && Arte.ATLAS.indice.claves[key]);
    },

    /** The pages of a group of the index ('noche', 'nubarron'…), or the ones that come at the start (no group given). */
    paginas: function(grupo) {
      return Arte.ATLAS ? Arte.ATLAS.indice.paginas.filter(function(p) {
        return grupo ? p.grupo === grupo : !APARTE[p.grupo];
      }) : [];
    },

    /**
     * A page that has just been loaded: each of its keys gets its own texture on the page's source (no copy, no new
     * upload), with its frames by number, trimmed as the page says and with its sourceSize, so each frame falls in
     * its place with the anchor of always. The clouds also keep the name of each frame, which their stretches use.
     */
    monta: function(scene, p) {
      var at = Arte.ATLAS;
      if (!scene.textures.exists(p.pagina) || Arte.MONTADAS[p.pagina]) {
        return;
      }
      var source = scene.textures.get(p.pagina).source[0];
      var frames = at.json[p.pagina].frames;
      p.claves.forEach(function(key) {
        var info = at.indice.claves[key];
        if (!info || scene.textures.exists(key)) {
          return;
        }
        var tex = scene.textures.create(key, [], 0, 0);
        tex.source.push(source);
        info.cuadros.forEach(function(name, n) {
          var d = frames[name];
          var names = info.anim && info.anim.tramos ? [n, name] : [n];
          names.forEach(function(as) {
            var f = tex.add(as, 0, d.frame.x, d.frame.y, d.frame.w, d.frame.h);
            if (d.trimmed) {
              f.setTrim(d.sourceSize.w, d.sourceSize.h, d.spriteSourceSize.x, d.spriteSourceSize.y, d.spriteSourceSize.w, d.spriteSourceSize.h);
            }
          });
        });
        if (info.anim) {
          META[key] = info.anim;
        }
      });
      Arte.MONTADAS[p.pagina] = p.claves.slice();
    },

    /** In create, and after each load: the pages that have come. */
    montar: function(scene) {
      if (Arte.ATLAS) {
        Arte.ATLAS.indice.paginas.forEach(function(p) {
          Arte.monta(scene, p);
        });
      }
    },

    /** Are the pages of a group there? */
    hayGrupo: function(grupo) {
      var ps = Arte.paginas(grupo);
      return ps.length > 0 && ps.every(function(p) {
        return !!Arte.MONTADAS[p.pagina];
      });
    },

    /** Loads the pages of a group if they are not there; done() when they are (at once if they were). */
    cargaGrupo: function(scene, grupo, done) {
      var ps = Arte.paginas(grupo).filter(function(p) {
        return !Arte.MONTADAS[p.pagina];
      });
      if (!ps.length) {
        if (done) {
          done();
        }
        return;
      }
      var wait = Arte.cargandoGrupo[grupo];
      if (wait) {
        wait.push(done);
        return;
      }
      Arte.cargandoGrupo[grupo] = wait = [done];
      var left = ps.length;
      ps.forEach(function(p) {
        // Each page by its own event: the loader may be busy with another group.
        scene.load.once('filecomplete-image-' + p.pagina, function() {
          Arte.monta(scene, p);
          if (--left === 0) {
            delete Arte.cargandoGrupo[grupo];
            wait.forEach(function(fn) {
              if (fn) {
                fn();
              }
            });
          }
        });
        scene.load.image(p.pagina, U('arte/atlas/' + p.imagen));
      });
      scene.load.start();
    },

    /**
     * Lets the pages of a group go: the textures of their keys first (without their source, which is the page's and
     * goes with it) and then the page, whose source is the one that frees the memory of the graphics card. Nothing
     * drawn may be using them. Returns the keys that went.
     */
    sueltaGrupo: function(scene, grupo) {
      var gone = [];
      Arte.paginas(grupo).forEach(function(p) {
        (Arte.MONTADAS[p.pagina] || []).forEach(function(key) {
          if (scene.textures.exists(key)) {
            var tex = scene.textures.get(key);
            tex.source = [];
            scene.textures.remove(key);
            gone.push(key);
          }
        });
        delete Arte.MONTADAS[p.pagina];
        if (scene.textures.exists(p.pagina)) {
          scene.textures.remove(p.pagina);
        }
      });
      return gone;
    },

    /**
     * Loads loose pictures by their key (the backdrop of a place) if they are not there; done() when they are, or
     * when one could not come (the game then keeps what it had).
     */
    cargaClaves: function(scene, piezas, keys, done) {
      var need = keys.filter(function(k, i) {
        return piezas[k] && !scene.textures.exists(k) && keys.indexOf(k) === i;
      });
      if (!need.length) {
        done();
        return;
      }
      var left = need.length;
      var one = function() {
        if (--left === 0) {
          done();
        }
      };
      need.forEach(function(k) {
        var ok = function() {
          scene.load.off('loaderror', bad);
          one();
        };
        var bad = function(file) {
          if (file && file.key === k) {
            scene.load.off('filecomplete-image-' + k, ok);
            scene.load.off('loaderror', bad);
            one();
          }
        };
        scene.load.once('filecomplete-image-' + k, ok);
        scene.load.on('loaderror', bad);
        scene.load.image(k, U('arte/' + piezas[k].file));
      });
      scene.load.start();
    },

    /** Lets loose pictures go (the backdrop of the place that has been left). Nothing drawn may be using them. */
    sueltaClaves: function(scene, keys) {
      keys.forEach(function(k) {
        if (scene.textures.exists(k)) {
          scene.textures.remove(k);
        }
      });
    },

    /**
     * What the textures take in the graphics card: width × height × 4 of each source that is loaded, counted once
     * (the keys of a page share its source). In MB, with the list, the biggest first.
     */
    memoria: function(scene) {
      var seen = [];
      var list = [];
      var total = 0;
      Object.keys(scene.textures.list).forEach(function(key) {
        scene.textures.list[key].source.forEach(function(src) {
          if (seen.indexOf(src) < 0 && key !== '__DEFAULT' && key !== '__MISSING' && key !== '__WHITE' && key !== '__NORMAL') {
            seen.push(src);
            var mb = src.width * src.height * 4 / 1048576;
            total += mb;
            list.push([key, src.width, src.height, Math.round(mb * 100) / 100]);
          }
        });
      });
      list.sort(function(a, b) {
        return b[3] - a[3];
      });
      return {mb: Math.round(total * 10) / 10, texturas: list.length, lista: list};
    },

    /** The sheets painted by night, loaded once; done() when they are there. With the atlases, the page of the night. */
    cargaNoche: function(scene, done) {
      if (Arte.ATLAS) {
        Arte.cargaGrupo(scene, 'noche', done);
        return;
      }
      var list = Arte.NOCHE.filter(function(n) {
        return !scene.textures.exists(n[0]);
      });
      if (!list.length || Arte.cargando) {
        if (!Arte.cargando) {
          done();
        }
        return;
      }
      Arte.cargando = true;
      list.forEach(function(n) {
        scene.load.spritesheet(n[0], n[1], {frameWidth: META[n[0]].frame[0], frameHeight: META[n[0]].frame[1], endFrame: META[n[0]].frames - 1});
      });
      scene.load.once('complete', function() {
        Arte.cargando = false;
        done();
      });
      scene.load.start();
    },


    /** How much to scale a piece to its size in the scene. */
    e: function(scene, key) {
      var m = META[key];
      if (m && m.escala) {
        return m.escala;
      }
      if (m && m.escena) {
        return m.escena[0] / m.frame[0];
      }
      // A single drawing: its size in the scene over the size of its frame (of its own picture, or of its cut of a page).
      var d = NOMINAL[key];
      return d && scene.textures.exists(key) ? d[0] / scene.textures.get(key).get().realWidth : 1;
    },

    /** The frames and the anchor of a sheet with three angles, for one of them. */
    angulo: function(key, a) {
      var m = META[key];
      var own = m && m.angulos && m.angulos[a];
      return {cuadros: own ? own.cuadros : ANGULOS[a].cuadros, anchor: own ? own.anchor : ANGULOS[a].anchor, dx: ANGULOS[a].dx};
    },

    /**
     * Reads where things are. data: anim.roble.sitios.json (painted at double size: k = 0.5) or the copy of the index
     * of the atlases, in pixels of the page (k = 1 / its scale); suelo: sitios.suelo.json. The buds of each stage go
     * to the slots left to right in the order of the columns of GrowSim.BUDX, so a cloud shades neighbours.
     */
    sitios: function(data, suelo, k) {
      k = k || 0.5;
      [1, 2, 3, 4, 5].forEach(function(st) {
        var t = data && data['being.roble.' + st];
        if (!t || !t.yemas) {
          return;
        }
        var order = [7, 4, 2, 0, 6, 1, 3, 5, 8].filter(function(slot) {
          return slot < t.yemas.length;
        });
        SITIOS[st] = [];
        t.yemas.slice().sort(function(a, b) {
          return a.x - b.x;
        }).forEach(function(y, i) {
          SITIOS[st][order[i]] = [(y.x - t.pie[0]) * k, (y.y - t.pie[1]) * k, y.angulo, (y.agua || []).map(function(p) {
            return [(p[0] - t.pie[0]) * k, (p[1] - t.pie[1]) * k];
          })];
        });
        CAJA[st] = [t.tamano[0] * k, t.tamano[1] * k, t.pie[0] / t.tamano[0], t.pie[1] / t.tamano[1]];
        ALTO[st] = Math.round(-Math.min.apply(null, SITIOS[st].map(function(b) {
          return b[1];
        })));
        var xs = SITIOS[st].map(function(b) {
          return b[0];
        });
        ANCHO[st] = Math.max(ANCHO[st], Math.round((Math.max.apply(null, xs) - Math.min.apply(null, xs)) / 8));
        if (t.raiz) {
          RAIZ.de[st] = /fina/.test(t.raiz) ? 'fina' : 'gruesa';
        }
        BELLOTAS[st] = (t.bellotas || []).map(function(b) {
          return [(b.x - t.pie[0]) * k, (b.y - t.pie[1]) * k];
        });
      });
      [['being.roble.raiz', 'gruesa'], ['being.roble.raiz.fina', 'fina']].forEach(function(r) {
        var t = data && data[r[0]];
        if (t && t.tramos) {
          RAIZ[r[1]] = t.tramos.map(function(s) {
            return [(s.punta[0] - t.arranque[0]) * k, (s.punta[1] - t.arranque[1]) * k];
          });
        }
      });
      var rama = data && data['being.roble.5.rama'];
      var tronco = data && data['being.roble.5'];
      if (rama && tronco) {
        var en = rama['en_being.roble.5.tronco'];
        RAMA.x = (en[0] - tronco.pie[0]) * k;
        RAMA.y = (en[1] - tronco.pie[1]) * k;
        Object.keys(rama.largos).forEach(function(n) {
          RAMA.yemas[n] = rama.largos[n].yemas.map(function(y) {
            return [y.x * k, y.y * k, y.angulo];
          });
        });
      }
      if (suelo && suelo.agua_arriba_y_por_tramo) {
        Object.keys(suelo.agua_arriba_y_por_tramo).forEach(function(n) {
          SUELO.agua[n] = suelo.agua_arriba_y_por_tramo[n];
        });
      }
    },

    /** In preload: each piece as what it is. hojas: the old sheets of the characters, in 256 px cells. */
    cargar: function(scene, piezas, hojas) {
      var at = Arte.ATLAS;
      if (at) {
        // The pages of the start; each key of the index is of its page (monta), with the anim the index gives.
        Object.keys(at.indice.claves).forEach(function(key) {
          if (at.indice.claves[key].anim) {
            META[key] = at.indice.claves[key].anim;
          }
        });
        Arte.paginas().forEach(function(p) {
          scene.load.image(p.pagina, U('arte/atlas/' + p.imagen));
        });
      }
      Object.keys(piezas).forEach(function(key) {
        var file = U('arte/' + piezas[key].file);
        var anim = piezas[key].anim;
        if (key.indexOf('icon.') === 0) {
          // The drawings of the interface are of the page, not of the scene.
          return;
        }
        if (at && (at.indice.claves[key] || SOBRAN[key])) {
          return;
        }
        if (DE_LUGAR.test(key) && key.indexOf('scene.arroyo.') !== 0) {
          // Of another place than the stream: it comes with its level.
          return;
        }
        if (anim && anim.light === 'night') {
          // Painted with the light of the night: loaded when the first night comes (cargaNoche).
          META[key] = anim;
          Arte.NOCHE.push([key, file]);
          return;
        }
        if (anim && anim.atlas) {
          META[key] = anim;
          scene.load.atlas(key, file, U('arte/' + anim.atlas));
        } else if (anim && anim.frame) {
          META[key] = anim;
          scene.load.spritesheet(key, file, {frameWidth: anim.frame[0], frameHeight: anim.frame[1], endFrame: anim.frames - 1});
        } else if (hojas[key]) {
          scene.load.spritesheet(key, file, {frameWidth: 256, frameHeight: 256, endFrame: hojas[key] - 1});
        } else {
          scene.load.image(key, file);
        }
      });
    },

    /** In create: the six things drawn here, and the list of the pieces the game asks for that did not come. */
    pintar: function(scene, pide) {
      Object.keys(PROPIAS).forEach(function(key) {
        var d = PROPIAS[key];
        var tex = scene.textures.createCanvas(key, d[0], d[1]);
        d[2](tex.getContext());
        tex.refresh();
      });
      (pide || []).forEach(function(key) {
        if (!scene.textures.exists(key) && !Arte.enAtlas(key)) {
          Arte.FALTAN.push(key);
        }
      });
      return Object.keys(PROPIAS);
    }
  };

  window.TesapeGrowArt = Arte;
})();
