// This file is part of Moodle - https://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

/**
 * The notebook of the bets of the Claro: the oak with the sun, water, air and soil (a drawing touched jumps to the
 * trunk with a pencil arrow), the stake (how much the soil goes down) and the druid's own page (the oak and a huge clod
 * with her arrow into the trunk). And of the Library (biblioteca.md, 2.2 and 2.8): the bat in the middle with the owl,
 * the mouse and the butterfly around it; one is chosen and a pencil line joins it to the bat, and the druid's page has
 * her thick line to the owl. And of the Bosque (bosque-sesion.md, 2.2 and 2.8): the same bat with an eye, a nose and
 * an ear around it, how it hunts moths without light, and the druid's page with her thick line to the eye. And of the
 * Jardín (jardin-sesion.md, 2.2 and 2.8): a chrysalis cut in half in the middle, what is inside it, with a sleeping
 * caterpillar, a little folded butterfly and a jar of thick soup around it, and the druid's page with her thick line to
 * the butterfly. And of the Lago (lago-sesion.md, 2.2 and 2.8): the question written at the top, a water flea in the
 * middle and, around it, who would notice if the fleas were missing (the little fish alone, the fish and the heron, all
 * of them down to the algae), and the druid's page with her thick line to the little fish alone. And of the Torre
 * (torre-sesion.md, 2.2 and 2.8): the question at the top, a birch trunk blackened from the middle down and, around it,
 * what happens to the moths (they turn dark, they go to another trunk, the dark ones and their young stay), and the
 * druid's page with her thick line to the ones that turn dark. It fits its frame, landscape or upright, and keeps still
 * with less movement.
 *
 *   var c = CL.cuaderno(frame, {tipo: 'roble'|'estaca'|'druida'|'murcielago'|'murcielago-druida'|'sentidos'|
 *     'sentidos-druida'|'crisalida'|'crisalida-druida'|'pulga'|'pulga-druida'|'polilla'|
 *     'polilla-druida',
 *     dibujos: folder or function(name), elegidos: [],
 *     embrollo: null, textos: {}, alCambiar: fn, unToque: bool});   // unToque: on a page of one drawing, a touch bets
 *   c.abre().then(function(chosen) { … });   // resolved on «Apostado» (on the druid's page, once it is all drawn)
 *   c.boton('sol');                          // the drawing, for the hand that points
 *   c.resultado();                           // the second bet seen: the right drawing marked and the stamp; true
 *                                            // if the child got it right
 *   c.cierra();
 *
 * And the page of each place where the Embrollo's escapes are written down, after the end (CL.cuaderno.diario, below).
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function () {
  'use strict';
  var CL = window.CL = window.CL || {};
  /**
   * Where a drawing is: in a folder (the sample pages) or where a function says (the game: by its key in the art packs).
   *
   * @param {string|Function} ruta
   * @param {string} name
   * @return {string}
   */
  CL.src = CL.src || function (ruta, name) {
    return typeof ruta === 'function' ? ruta(name) : ruta + name + '.webp';
  };
  var NS = 'http://www.w3.org/2000/svg';

  function menos() {
    return document.documentElement.getAttribute('data-movimiento') === 'menos' ||
      document.body.getAttribute('data-movimiento') === 'menos' ||
      (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  // The drawings of each kind, in order, with their words (the game passes its own strings in textos).
  var CLAVES = {roble: ['sol', 'gota', 'aire', 'terron'], estaca: ['mucho', 'poco', 'igual'], druida: [],
    murcielago: ['buho', 'raton', 'mariposa'], 'murcielago-druida': ['buho', 'raton', 'mariposa'],
    sentidos: ['ojo', 'nariz', 'oreja'], 'sentidos-druida': ['ojo', 'nariz', 'oreja'],
    crisalida: ['oruga', 'doblada', 'sopa'], 'crisalida-druida': ['oruga', 'doblada', 'sopa'],
    pulga: ['pececillo', 'garza', 'algas'], 'pulga-druida': ['pececillo', 'garza', 'algas'],
    polilla: ['cambia', 'vuela', 'crias'], 'polilla-druida': ['cambia', 'vuela', 'crias']};
  // The kinds where one drawing only is chosen, and the druid's pages, where nothing is.
  var UNO = {estaca: 1, murcielago: 1, sentidos: 1, crisalida: 1, pulga: 1, polilla: 1};
  var SUYA = {druida: 1, 'murcielago-druida': 1, 'sentidos-druida': 1, 'crisalida-druida': 1, 'pulga-druida': 1,
    'polilla-druida': 1};
  // The pages with a drawing in the middle, by their layout; the drawing in the middle of each layout; the drawing the
  // druid's thick line goes to on hers; and the question written at the top of the page, where there is one.
  var CENTRO = {murcielago: 'murcielago', 'murcielago-druida': 'murcielago', sentidos: 'sentidos', 'sentidos-druida': 'sentidos',
    crisalida: 'crisalida', 'crisalida-druida': 'crisalida', pulga: 'pulga', 'pulga-druida': 'pulga', polilla: 'polilla',
    'polilla-druida': 'polilla'};
  var MEDIO = {murcielago: 'murcielago', sentidos: 'murcielago', crisalida: 'crisalida', pulga: 'pulga', polilla: 'abedul'};
  var LINEA_SUYA = {'murcielago-druida': 'buho', 'sentidos-druida': 'ojo', 'crisalida-druida': 'doblada',
    'pulga-druida': 'pececillo', 'polilla-druida': 'cambia'};
  var PREGUNTA = {pulga: 'pulga-pregunta', polilla: 'polilla-pregunta', roble: 'roble-pregunta',
    murcielago: 'murcielago-pregunta', sentidos: 'sentidos-pregunta', crisalida: 'crisalida-pregunta'};
  // The right answer of each page, for the second bet seen (the blind player of the third whole path never knew whether
  // he had got it right): the drawings that must be chosen and, for the oak, the one that must not (the sun may be).
  var BUENAS = {roble: {si: ['aire', 'gota'], no: ['terron']}, murcielago: {si: ['raton']}, sentidos: {si: ['oreja']},
    crisalida: {si: ['sopa']}, pulga: {si: ['algas']}, polilla: {si: ['crias']}};
  var TEXTOS = {
    apostado: 'Apostado', sol: 'Sol', gota: 'Agua', aire: 'Aire', terron: 'Tierra',
    'roble-pregunta': 'Este roble no come. ¿De dónde saca tanto peso?',
    'murcielago-pregunta': 'Vuela como el búho. ¿De quién es pariente?',
    'sentidos-pregunta': '¿Cómo caza polillas sin luz?', 'crisalida-pregunta': '¿Qué pasa dentro de la crisálida?',
    acierto: '★ ¡Acertaste!', fallo: 'Era esta', fallos: 'Eran estas',
    mucho: 'Baja mucho', poco: 'Baja un poco', igual: 'Sigue igual', roble: 'El roble', embrollo: 'La apuesta del Embrollo',
    druida: 'La apuesta de la druida: un terrón enorme, con su flecha al roble',
    murcielago: 'El murciélago', buho: 'El búho', raton: 'El ratón', mariposa: 'La mariposa',
    'murcielago-druida': 'La apuesta de la druida: el murciélago, con una línea gruesa al búho',
    ojo: 'Los ojos', nariz: 'La nariz', oreja: 'Las orejas',
    'sentidos-druida': 'La apuesta de la druida: el murciélago, con una línea gruesa a los ojos',
    crisalida: 'Una crisálida, cortada por la mitad', oruga: 'Una oruga dormida', doblada: 'Una mariposa doblada',
    sopa: 'Casi una sopa',
    'crisalida-druida': 'La apuesta de la druida: la crisálida, con una línea gruesa a la mariposa doblada',
    pulga: 'Una pulga de agua', 'pulga-pregunta': 'Si faltan las pulgas, ¿quién lo nota?',
    pececillo: 'Solo el pececillo', garza: 'El pececillo y la garza', algas: 'Todos, hasta las algas',
    'pulga-druida': 'La apuesta de la druida: la pulga de agua, con una línea gruesa al pececillo solo',
    abedul: 'Un tronco de abedul, tiznado de la mitad para abajo',
    'polilla-pregunta': 'Si el tronco se tizna, ¿qué pasa con las polillas?',
    cambia: 'Se vuelven oscuras', vuela: 'Se van a otro tronco', crias: 'Quedan las oscuras y sus crías',
    'polilla-druida': 'La apuesta de la druida: el tronco, con una línea gruesa a las polillas que se vuelven oscuras'
  };
  var FICHEROS = {sol: 'sol', gota: 'gota', aire: 'aire', terron: 'terron', mucho: 'estaca-mucho', poco: 'estaca-poco',
    igual: 'estaca-igual', buho: 'buho', raton: 'raton', mariposa: 'mariposa', ojo: 'ojo', nariz: 'nariz', oreja: 'oreja',
    oruga: 'oruga-dormida', doblada: 'mariposa-doblada', sopa: 'sopa', pececillo: 'pececillo', garza: 'pececillo-garza',
    algas: 'pececillo-garza-algas', cambia: 'polilla-cambia', vuela: 'polilla-vuela', crias: 'polillas-oscuras'};

  /*
   * The layouts, in page pixels. Each drawing: its home [x, y] (its centre), its bet place and, for the oak, the point of
   * the trunk its arrow goes into. Sizes are of the drawing's box (its height; the width follows the drawing).
   */
  var PAGINAS = {
    roble: {
      ancho: {w: 960, h: 640, roble: {x: 480, y: 300, alto: 570}, casa: 140, apuesta: 100,
        sitios: {
          sol: {casa: [130, 150], apuesta: [300, 432], punta: [420, 430]},
          gota: {casa: [830, 150], apuesta: [640, 432], punta: [516, 430]},
          aire: {casa: [130, 480], apuesta: [355, 556], punta: [440, 482]},
          terron: {casa: [830, 480], apuesta: [585, 556], punta: [500, 482]}
        }},
      alto: {w: 640, h: 960, roble: {x: 320, y: 430, alto: 700}, casa: 160, apuesta: 120,
        sitios: {
          sol: {casa: [140, 96], apuesta: [118, 600], punta: [250, 596]},
          gota: {casa: [500, 96], apuesta: [522, 600], punta: [364, 596]},
          aire: {casa: [140, 868], apuesta: [196, 742], punta: [280, 656]},
          terron: {casa: [500, 868], apuesta: [430, 742], punta: [336, 656]}
        }}
    },
    // The druid's page (2.8), the drawing and its places:
    // the oak, the huge clod and her arrow into the trunk, where the child's sun goes in.
    druida: {
      ancho: {w: 960, h: 640, roble: {x: 640, y: 300, alto: 540}, terron: {x: 246, y: 392, alto: 290},
        flecha: {desde: [410, 322], punta: [583, 423], curva: -.2}},
      alto: {w: 640, h: 960, roble: {x: 392, y: 330, alto: 600}, terron: {x: 236, y: 772, alto: 300},
        flecha: {desde: [304, 622], punta: [329, 467], curva: .2}}
    },
    // The bat's page: the bat in the middle (centro; its drawing is wide, ancho its width over its height) and its
    // three possible relatives around it. Two of them fly, and the relative is the one that does not. Each line leaves
    // the drawing's edge (desde, a share of its box) and stops at the bat's (hasta, a share of its width and height).
    murcielago: {
      ancho: {w: 960, h: 640, centro: {x: 480, y: 285, alto: 210, ancho: 2.18}, casa: 180, desde: .44, hasta: .4, pie: 50,
        sitios: {buho: {casa: [150, 170]}, mariposa: {casa: [810, 170]}, raton: {casa: [480, 515]}}},
      alto: {w: 640, h: 960, centro: {x: 320, y: 440, alto: 220, ancho: 2.18}, casa: 200, desde: .44, hasta: .4, pie: 50,
        sitios: {buho: {casa: [140, 150]}, mariposa: {casa: [500, 150]}, raton: {casa: [320, 790]}}}
    },
    // The Bosque's page: the same bat, and how it could find a moth in the dark around it: the eye and the ear up, on
    // either side of its head, and the nose under it.
    sentidos: {
      ancho: {w: 960, h: 640, centro: {x: 480, y: 285, alto: 210, ancho: 2.18}, casa: 170, desde: .44, hasta: .4, pie: 50,
        sitios: {ojo: {casa: [150, 170]}, oreja: {casa: [810, 170]}, nariz: {casa: [480, 515]}}},
      alto: {w: 640, h: 960, centro: {x: 320, y: 440, alto: 220, ancho: 2.18}, casa: 190, desde: .44, hasta: .4, pie: 50,
        sitios: {ojo: {casa: [140, 150]}, oreja: {casa: [500, 150]}, nariz: {casa: [320, 790]}}}
    },
    // The Jardín's page: the chrysalis cut in half, upright in the middle (its width follows its drawing), and what could
    // be inside it around it: the sleeping caterpillar and the folded butterfly up, on either side, and the soup under it.
    // The jar is lower than its box, so its line leaves nearer its middle (desde of its own).
    crisalida: {
      ancho: {w: 960, h: 640, centro: {x: 480, y: 250, alto: 290}, casa: 200, desde: .44, hasta: .42, pie: 50,
        sitios: {oruga: {casa: [165, 165]}, doblada: {casa: [795, 165]}, sopa: {casa: [480, 530], desde: .3}}},
      alto: {w: 640, h: 960, centro: {x: 320, y: 440, alto: 330}, casa: 220, desde: .44, hasta: .42, pie: 50,
        sitios: {oruga: {casa: [170, 150]}, doblada: {casa: [470, 150]}, sopa: {casa: [320, 800], desde: .3}}}
    },
    // The Lago's page: the question written across the top (pregunta, the top of its first line; upright, it goes on two
    // lines), the water flea in the middle and who would notice around it, one, two and three beings: the little fish on
    // the left, the fish and the heron on the right, all of them under the flea. The lines end on the flea's shell
    // (cuerpo: its middle and half-sizes, shares of the drawing's box), not on its box: its feelers go up to the right and
    // its tail spine down to the left, and a line reaching them seemed one more; so the drawing under it stands a little
    // to the right of the flea. Upright, the fish and the heron stay on either side, level with the shell, their words on
    // two lines (partir).
    pulga: {
      ancho: {w: 960, h: 640, pregunta: {y: 34}, centro: {x: 455, y: 262, alto: 280, cuerpo: [.336, .538, .28, .25]},
        casa: 200, desde: .44, pie: 50,
        sitios: {pececillo: {casa: [170, 300]}, garza: {casa: [775, 300]}, algas: {casa: [505, 525]}}},
      alto: {w: 640, h: 960, pregunta: {y: 40}, centro: {x: 320, y: 440, alto: 320, cuerpo: [.336, .538, .28, .25]},
        casa: 170, desde: .44, pie: 50, partir: true,
        sitios: {pececillo: {casa: [112, 452]}, garza: {casa: [528, 452]}, algas: {casa: [385, 770]}}}
    },
    // The Torre's page: the question across the top, smaller (tam: it is longer), the birch trunk upright in the
    // middle, and around it what happens to the moths: they turn dark on the left, they go to another trunk on the
    // right, and the dark ones and their young stay, under the trunk. Upright, as the Lago's: the two on either side,
    // their words on two lines.
    polilla: {
      ancho: {w: 960, h: 640, pregunta: {y: 34, tam: 30}, centro: {x: 480, y: 268, alto: 300}, casa: 200, desde: .44,
        hasta: .42, pie: 50, sitios: {cambia: {casa: [170, 300]}, vuela: {casa: [790, 300]}, crias: {casa: [480, 528]}}},
      alto: {w: 640, h: 960, pregunta: {y: 40, tam: 30}, centro: {x: 320, y: 430, alto: 320}, casa: 170, desde: .44,
        hasta: .42, pie: 50, partir: true,
        sitios: {cambia: {casa: [112, 440]}, vuela: {casa: [528, 440]}, crias: {casa: [320, 770]}}}
    },
    estaca: {
      ancho: {w: 960, h: 640, casa: 290,
        sitios: {mucho: {casa: [172, 316]}, poco: {casa: [480, 316]}, igual: {casa: [788, 316]}}},
      alto: {w: 640, h: 960, casa: 240,
        sitios: {mucho: {casa: [320, 160]}, poco: {casa: [320, 480]}, igual: {casa: [320, 800]}}}
    }
  };

  function el(tag, cls, padre) {
    var e = document.createElement(tag);
    if (cls) {
      e.className = cls;
    }
    if (padre) {
      padre.appendChild(e);
    }
    return e;
  }

  function svg(tag, attrs, padre) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) {
      e.setAttribute(k, attrs[k]);
    });
    if (padre) {
      padre.appendChild(e);
    }
    return e;
  }

  // A hand-drawn arrow from a to b: a slight bow, and the head as two short strokes. Returns the path data.
  function flecha(a, b, curva, cabeza) {
    var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / l, uy = dy / l, k = curva * l;
    var c = [(a[0] + b[0]) / 2 - uy * k, (a[1] + b[1]) / 2 + ux * k];
    // The head follows the curve's last direction.
    var tx = b[0] - c[0], ty = b[1] - c[1], tl = Math.sqrt(tx * tx + ty * ty) || 1;
    tx /= tl;
    ty /= tl;
    var h = cabeza || 20, s = Math.sin(.5), co = Math.cos(.5);
    var h1 = [b[0] - h * (tx * co - ty * s), b[1] - h * (ty * co + tx * s)];
    var h2 = [b[0] - h * (tx * co + ty * s), b[1] - h * (ty * co - tx * s)];
    var r = function (p) {
      return p[0].toFixed(1) + ' ' + p[1].toFixed(1);
    };
    return 'M' + r(a) + ' Q' + r(c) + ' ' + r(b) + ' M' + r(h1) + ' L' + r(b) + ' L' + r(h2);
  }

  // A pencil line from drawing a to drawing b, leaving a's edge (ra) and stopping at b's, an ellipse of half-sizes
  // rb = [rx, ry], with a slight bow. Going down, it leaves under a's word (pie, the word's height), not across it.
  function linea(a, b, ra, rb, pie) {
    var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy) || 1;
    var ux = dx / l, uy = dy / l;
    ra += (pie || 0) * Math.max(0, uy);
    var tb = 1 / Math.sqrt(Math.pow(ux / rb[0], 2) + Math.pow(uy / rb[1], 2));
    rb = tb;
    var p = [a[0] + ux * ra, a[1] + uy * ra], q = [b[0] - ux * rb, b[1] - uy * rb];
    var k = .06 * (l - ra - rb);
    var c = [(p[0] + q[0]) / 2 - uy * k, (p[1] + q[1]) / 2 + ux * k];
    var r = function (v) {
      return v[0].toFixed(1) + ' ' + v[1].toFixed(1);
    };
    return 'M' + r(p) + ' Q' + r(c) + ' ' + r(q);
  }

  // The edge of the drawing in the middle, for the lines: half its width and half its height, a little inside (hasta).
  // Its width over its height is the layout's (ancho) or, where the layout has none, the drawing's own once loaded.
  function borde(p, aspecto) {
    return [p.centro.alto * (p.centro.ancho || aspecto || 1) * p.hasta, p.centro.alto * p.hasta];
  }

  // Where the lines end on the drawing in the middle: its middle and that edge or, where the layout names its body
  // (cuerpo), the body's middle and outline. Returns [x, y, rx, ry].
  function diana(p, aspecto) {
    var c = p.centro, k = c.cuerpo;
    if (!k) {
      return [c.x, c.y].concat(borde(p, aspecto));
    }
    var w = c.alto * (c.ancho || aspecto || 1);
    return [c.x + (k[0] - .5) * w, c.y + (k[1] - .5) * c.alto, k[2] * w, k[3] * c.alto];
  }

  // A word on two lines: after its comma or, without one, at the space nearest its middle.
  function partida(t) {
    var i = t.indexOf(', ');
    if (i >= 0) {
      return [t.slice(0, i + 1), t.slice(i + 2)];
    }
    var m = t.length / 2;
    t.replace(/ /g, function (x, j) {
      if (i < 0 || Math.abs(j - m) < Math.abs(i - m)) {
        i = j;
      }
      return x;
    });
    return i < 0 ? [t] : [t.slice(0, i), t.slice(i + 1)];
  }

  // A pencil ring around a drawing: two loops that do not quite close, as a hand circles an answer.
  function anillo(x, y, rx, ry) {
    var p = [];
    for (var i = 0; i <= 64; i++) {
      var t = -2.2 + i / 64 * Math.PI * 2 * 1.12;
      var w = 1 + .045 * Math.sin(t * 3 + 1) - i / 64 * .06;
      p.push((x + Math.cos(t) * rx * w).toFixed(1) + ' ' + (y + Math.sin(t) * ry * w).toFixed(1));
    }
    return 'M' + p.join(' L');
  }

  // The Embrollo's wool around his bet: a loose violet loop with a tail, three turns.
  function lana(x, y, rx, ry) {
    var p = [];
    for (var i = 0; i <= 120; i++) {
      var t = .6 + i / 120 * Math.PI * 2 * 2.6;
      var w = 1.04 + .07 * Math.sin(t * 2.3) + .05 * Math.cos(t * 5.1);
      p.push((x + Math.cos(t) * rx * w).toFixed(1) + ' ' + (y + Math.sin(t) * ry * w).toFixed(1));
    }
    return 'M' + p.join(' L') + ' q 30 26 64 18';
  }

  CL.cuaderno = function (marco, op) {
    op = op || {};
    var tipo = CLAVES[op.tipo] ? op.tipo : 'roble';
    var centrada = CENTRO[tipo] || null;
    var claves = CLAVES[tipo];
    var textos = {};
    Object.keys(TEXTOS).forEach(function (k) {
      textos[k] = (op.textos && op.textos[k]) || TEXTOS[k];
    });
    var ruta = op.dibujos || 'dibujos/';
    var elegidos = (op.elegidos || []).filter(function (k) {
      return claves.indexOf(k) >= 0;
    });
    if (UNO[tipo]) {
      elegidos = elegidos.slice(0, 1);
    }

    // cl-centrada: a page with a drawing in the middle; cl-suya, the druid's, which turns over towards the child.
    var raiz = el('div', 'cl-cuaderno cl-tipo-' + tipo + (centrada ? ' cl-centrada' : '') + (SUYA[tipo] ? ' cl-suya' : ''), marco);
    raiz.hidden = true;
    el('div', 'cl-cuaderno-velo', raiz);
    var caja = el('div', 'cl-cuaderno-caja', raiz);
    var hoja = el('div', 'cl-hoja', caja);
    // The ruled paper, found as the drawings are.
    hoja.style.backgroundImage = 'url("' + CL.src(ruta, 'pagina') + '")';
    hoja.setAttribute('role', 'group');
    var lienzo = svg('svg', {'class': 'cl-hoja-trazos', 'aria-hidden': 'true'}, hoja);
    var defs = svg('defs', {}, lienzo);
    // The pencil: a little grain shakes the edge of every stroke.
    var filtro = svg('filter', {id: 'cl-lapiz-' + tipo, x: '-10%', y: '-10%', width: '120%', height: '120%'}, defs);
    svg('feTurbulence', {type: 'fractalNoise', baseFrequency: '.8', numOctaves: '2', seed: '7', result: 'ruido'}, filtro);
    svg('feDisplacementMap', {'in': 'SourceGraphic', in2: 'ruido', scale: '2.6', xChannelSelector: 'R', yChannelSelector: 'G'}, filtro);
    var capa = svg('g', {filter: 'url(#cl-lapiz-' + tipo + ')'}, lienzo);

    var roble = null, terron = null, suya = null, aspecto = null;
    // the question written at the top of the page (the Lago); where it does not fit on one line, it breaks after its
    // comma, not inside a part
    var pregunta = null;
    var cabeza = null;
    var clavePregunta = SUYA[tipo] ? '' : PREGUNTA[centrada || tipo];
    if (clavePregunta && !PAGINAS[centrada || tipo].ancho.pregunta) {
      // Written over the page, in a band of its own (the blind player of the third whole path did not know what the oak
      // and the bat were asking).
      cabeza = el('p', 'cl-cabeza-pregunta', caja);
      caja.insertBefore(cabeza, hoja);
      cabeza.textContent = textos[clavePregunta];
    } else if (clavePregunta) {
      pregunta = el('p', 'cl-hoja-pregunta', hoja);
      var partes = textos[clavePregunta].split(/,\s+/);
      partes.forEach(function (t, i) {
        el('span', '', pregunta).textContent = t + (i < partes.length - 1 ? ',' : '');
        if (i < partes.length - 1) {
          pregunta.appendChild(document.createTextNode(' '));
        }
      });
    }
    if (centrada) {
      // the drawing in the middle of the page (it takes the oak's place): the bat, the chrysalis, the water flea or the
      // birch; once loaded, its shape gives the lines their end where the layout does not say it
      roble = el('img', 'cl-hoja-roble cl-hoja-centro', hoja);
      roble.onload = function () {
        aspecto = roble.naturalWidth / roble.naturalHeight || null;
        if (forma && !PAGINAS[centrada][forma].centro.ancho) {
          trazado();
        }
      };
      roble.src = CL.src(ruta, MEDIO[centrada]);
      roble.alt = SUYA[tipo] ? '' : textos[MEDIO[centrada]];
    } else if (tipo !== 'estaca') {
      roble = el('img', 'cl-hoja-roble', hoja);
      roble.src = CL.src(ruta, 'roble');
      roble.alt = tipo === 'druida' ? '' : textos.roble;
    }
    if (tipo === 'druida') {
      hoja.setAttribute('role', 'img');
      hoja.setAttribute('aria-label', textos.druida);
      terron = el('img', 'cl-hoja-roble', hoja);
      terron.src = CL.src(ruta, 'terron-grande');
      terron.alt = '';
      suya = svg('path', {'class': 'cl-trazo cl-flecha cl-flecha-druida'}, capa);
    }
    if (LINEA_SUYA[tipo]) {
      // her page: nothing to touch, her thick line from the middle to the owl (the Library), to the eye (the Bosque), to
      // the folded butterfly (the Jardín), to the little fish alone (the Lago) or to the moths that turn dark (the
      // Torre)
      hoja.setAttribute('role', 'img');
      hoja.setAttribute('aria-label', textos[tipo]);
      suya = svg('path', {'class': 'cl-trazo cl-linea cl-flecha-druida'}, capa);
    }

    var botones = {};
    var trazos = {};
    var palabras = {};
    claves.forEach(function (k) {
      var b = el('button', 'cl-dibujo', hoja);
      b.type = 'button';
      b.setAttribute('data-clave', k);
      b.setAttribute('aria-pressed', 'false');
      var img = el('img', '', b);
      if (tipo === 'estaca') {
        // the stakes stand on one ground line, each as tall as it is drawn (the tallest, «mucho», is 440 px)
        img.onload = function () {
          img.style.height = (img.naturalHeight / 440 * 76).toFixed(1) + '%';
        };
      }
      img.src = CL.src(ruta, FICHEROS[k]);
      img.alt = '';
      palabras[k] = el('span', 'cl-dibujo-palabra', b);
      palabras[k].textContent = textos[k];
      b.onclick = function () {
        toca(k);
      };
      if (SUYA[tipo]) {
        // on the druid's page the drawings are only drawn
        b.disabled = true;
        b.tabIndex = -1;
        b.classList.add('cl-quieto');
      }
      botones[k] = b;
      trazos[k] = svg('path', {'class': 'cl-trazo' + (tipo === 'estaca' ? ' cl-anillo' : (centrada ? ' cl-linea' : ' cl-flecha'))}, capa);
    });
    var lanaEl = null;
    if (tipo === 'estaca' && op.embrollo && botones[op.embrollo]) {
      lanaEl = svg('path', {'class': 'cl-lana'}, lienzo);
      botones[op.embrollo].setAttribute('data-embrollo', '');
      botones[op.embrollo].setAttribute('aria-description', textos.embrollo);
    }

    var pie = el('div', 'cl-cuaderno-pie', caja);
    var apostado = el('button', 'btn btn-main cl-apostado', pie);
    apostado.type = 'button';
    apostado.textContent = textos.apostado;

    var forma = null;
    var resuelve = null;

    // Where each drawing is now, in page pixels, for the layout of now.
    function coloca(k, animar) {
      var p = PAGINAS[centrada || tipo][forma];
      var s = p.sitios[k];
      var dentro = elegidos.indexOf(k) >= 0;
      var en = dentro && s.apuesta ? s.apuesta : s.casa;
      var alto = dentro && s.apuesta ? p.apuesta : p.casa;
      var b = botones[k];
      b.classList.toggle('sin-salto', !animar || menos());
      b.style.left = en[0] + 'px';
      b.style.top = en[1] + 'px';
      b.style.setProperty('--alto', alto + 'px');
      b.classList.toggle('elegido', dentro);
      b.setAttribute('aria-pressed', dentro ? 'true' : 'false');
      var t = trazos[k];
      if (tipo === 'roble') {
        // The arrow leaves the drawing's edge on the side of the trunk and goes into the trunk.
        var dx = s.punta[0] - s.apuesta[0], dy = s.punta[1] - s.apuesta[1], l = Math.sqrt(dx * dx + dy * dy);
        var r = p.apuesta * .5;
        var desde = [s.apuesta[0] + dx / l * r, s.apuesta[1] + dy / l * r];
        t.setAttribute('d', flecha(desde, s.punta, s.apuesta[1] < s.punta[1] ? -.18 : .18));
      } else if (centrada) {
        var d = diana(p, aspecto);
        t.setAttribute('d', linea(s.casa, [d[0], d[1]], p.casa * (s.desde || p.desde), [d[2], d[3]], p.pie));
      } else {
        t.setAttribute('d', anillo(s.casa[0], s.casa[1] + 14, p.casa * .62, p.casa * .66));
      }
      dibuja(t, dentro, animar);
    }

    function dibuja(t, si, animar) {
      var l = t.getTotalLength ? t.getTotalLength() : 600;
      t.style.strokeDasharray = l + ' ' + l;
      t.classList.toggle('sin-salto', !animar || menos());
      // Shown: drawn from its start, a moment after the drawing lands; hidden: rubbed out at once.
      t.style.transitionDelay = si && animar && !menos() ? (tipo === 'roble' ? '.32s' : '0s') : '0s';
      t.style.strokeDashoffset = si ? '0' : String(l);
      t.style.opacity = si ? '1' : '0';
    }

    function toca(k) {
      if (UNO[tipo]) {
        elegidos = elegidos[0] === k ? [] : [k];
      } else if (elegidos.indexOf(k) >= 0) {
        elegidos = elegidos.filter(function (x) {
          return x !== k;
        });
      } else {
        elegidos = elegidos.concat([k]);
      }
      claves.forEach(function (x) {
        coloca(x, true);
      });
      pie.classList.toggle('listo', elegidos.length > 0);
      apostado.disabled = !elegidos.length;
      if (op.alCambiar) {
        op.alCambiar(elegidos.slice());
      }
      // The second bet with one touch (op.unToque): on a page of one drawing, the one touched is the bet, at once.
      if (op.unToque && UNO[tipo] && elegidos.length) {
        apostado.disabled = true;
        setTimeout(function () {
          apostado.disabled = false;
          apostado.onclick();
        }, menos() ? 0 : 450);
      }
    }

    // The page fits its frame whole: the layout by the frame's shape, the scale by its size.
    function ajusta() {
      var w = marco.clientWidth, h = marco.clientHeight;
      if (!w || !h) {
        return;
      }
      var nueva = w >= h ? 'ancho' : 'alto';
      var p = PAGINAS[centrada || tipo][nueva];
      var pieAlto = SUYA[tipo] ? 24 : 128;
      var cabezaAlto = cabeza ? 76 : 0;
      // The counter of the path and the way out stay over the notebook, at the top corners: the page starts under
      // them, so the question written at its top is never under them (on a squarer window it reached the top).
      var arriba = 0;
      var top0 = marco.getBoundingClientRect().top;
      document.querySelectorAll('.pl-contador, .pl-salida').forEach(function(el) {
        var r = el.getBoundingClientRect();
        if (r.height && r.bottom > top0) {
          arriba = Math.max(arriba, r.bottom - top0 + 6);
        }
      });
      var k = Math.min(w * .94 / p.w, ((h - arriba) * .96) / (p.h + pieAlto + cabezaAlto));
      caja.style.width = p.w + 'px';
      caja.style.height = (p.h + pieAlto + cabezaAlto) + 'px';
      caja.style.transform = 'translate(-50%, -50%) translateY(' + (arriba / 2).toFixed(1) + 'px) scale(' +
        k.toFixed(4) + ')';
      if (nueva !== forma) {
        forma = nueva;
        raiz.setAttribute('data-forma', forma);
        hoja.style.width = p.w + 'px';
        hoja.style.height = p.h + 'px';
        lienzo.setAttribute('viewBox', '0 0 ' + p.w + ' ' + p.h);
        var centro = centrada ? p.centro : p.roble;
        if (pregunta) {
          pregunta.style.top = p.pregunta.y + 'px';
          pregunta.style.fontSize = p.pregunta.tam ? p.pregunta.tam + 'px' : '';
        }
        if (PAGINAS[centrada || tipo].alto.partir) {
          claves.forEach(function (x) {
            // the words on two lines where this layout says so, on one in the other
            var w = palabras[x];
            w.textContent = '';
            (p.partir ? partida(textos[x]) : [textos[x]]).forEach(function (t) {
              el('span', 'cl-renglon', w).textContent = t;
            });
          });
        }
        if (roble) {
          roble.style.left = centro.x + 'px';
          roble.style.top = centro.y + 'px';
          roble.style.height = centro.alto + 'px';
        }
        claves.forEach(function (x) {
          coloca(x, false);
        });
        if (terron) {
          terron.style.left = p.terron.x + 'px';
          terron.style.top = p.terron.y + 'px';
          terron.style.height = p.terron.alto + 'px';
          suya.setAttribute('d', flecha(p.flecha.desde, p.flecha.punta, p.flecha.curva, 34));
          dibuja(suya, false, false);
        }
        if (LINEA_SUYA[tipo]) {
          suya.setAttribute('d', lineaSuya(p));
          dibuja(suya, false, false);
        }
        if (lanaEl) {
          var s = p.sitios[op.embrollo].casa;
          lanaEl.setAttribute('d', lana(s[0], s[1] + 14, p.casa * .7, p.casa * .74));
        }
      }
    }

    function lineaSuya(p) {
      var s = p.sitios[LINEA_SUYA[tipo]], d = diana(p, aspecto);
      return linea(s.casa, [d[0], d[1]], p.casa * (s.desde || p.desde), [d[2], d[3]], p.pie);
    }

    // The lines again, as they are (the child's drawn or not, hers drawn or not), once the drawing in the middle is
    // loaded and its shape is known.
    function trazado() {
      claves.forEach(function (x) {
        coloca(x, false);
      });
      if (LINEA_SUYA[tipo]) {
        var dibujada = suya.style.strokeDashoffset === '0';
        suya.setAttribute('d', lineaSuya(PAGINAS[centrada][forma]));
        dibuja(suya, dibujada, false);
      }
    }

    var observa = window.ResizeObserver ? new ResizeObserver(ajusta) : null;

    apostado.onclick = function () {
      if (!elegidos.length) {
        return;
      }
      raiz.classList.add('apostado');
      var r = resuelve;
      resuelve = null;
      if (r) {
        r(elegidos.slice());
      }
    };

    return {
      abre: function () {
        raiz.hidden = false;
        raiz.classList.remove('apostado');
        forma = null;
        ajusta();
        if (observa) {
          observa.observe(marco);
        } else {
          window.addEventListener('resize', ajusta);
        }
        pie.classList.toggle('listo', elegidos.length > 0);
        apostado.disabled = !elegidos.length;
        void raiz.offsetWidth;
        raiz.classList.add('abierto');
        // What is being said moves beside «Apostado» (climb.js): it may have started before the notebook opened.
        window.dispatchEvent(new CustomEvent('cl-cuaderno'));
        if (SUYA[tipo]) {
          var quieta = menos();
          return new Promise(function (ok) {
            setTimeout(function () {
              dibuja(suya, true, !quieta);
              setTimeout(ok, quieta ? 0 : 600);
            }, quieta ? 0 : 650);
          });
        }
        return new Promise(function (ok) {
          resuelve = ok;
        });
      },
      cierra: function () {
        raiz.classList.remove('abierto');
        if (observa) {
          observa.disconnect();
        } else {
          window.removeEventListener('resize', ajusta);
        }
        setTimeout(function () {
          raiz.hidden = true;
          window.dispatchEvent(new CustomEvent('cl-cuaderno'));
        }, menos() ? 0 : 320);
      },
      boton: function (k) {
        return botones[k] || null;
      },
      resultado: function () {
        var b = BUENAS[tipo];
        if (!b) {
          return null;
        }
        var acierto = b.si.every(function (k) {
          return elegidos.indexOf(k) >= 0;
        }) && !(b.no || []).some(function (k) {
          return elegidos.indexOf(k) >= 0;
        }) && (!UNO[tipo] || elegidos.length === 1);
        raiz.classList.add('visto');
        claves.forEach(function (k) {
          botones[k].disabled = true;
          botones[k].classList.toggle('cl-buena', b.si.indexOf(k) >= 0);
        });
        pie.classList.remove('listo');
        var sello = el('div', 'cl-sello ' + (acierto ? 'cl-sello-bien' : 'cl-sello-no'), pie);
        sello.setAttribute('role', 'status');
        sello.textContent = acierto ? textos.acierto : b.si.length > 1 ? textos.fallos : textos.fallo;
        // What is being said moves beside the stamp (climb.js).
        window.dispatchEvent(new CustomEvent('cl-cuaderno'));
        return acierto;
      },
      elegidos: function () {
        return elegidos.slice();
      },
      elemento: raiz
    };
  };

  /*
   * The page of a place in the notebook where the Embrollo's escapes are written down (escapadas.md, §6): its sign and
   * its name at the top and, on the lines of the paper, one line for each escape given back to the basket («Martes: el
   * Embrollo lió las algas. Lo encontré llamando.»). No count and no score. There can be many: the page holds the last
   * ones, and the older ones are on the pages before, turned with the dog-ear of its corners; no page numbers. The newest
   * one is written in pencil as the page opens.
   *
   *   var d = CL.cuaderno.diario(frame, {lugar: 'lago', lineas: state.climb.escape.log ([{day, place, verb}]),
   *     nueva: true, dibujos: folder or function(name), textos: {}});
   *   d.abre().then(function() { … });   // on «Seguir»
   *   d.cierra();
   */
  var DIARIO = {
    textos: {
      frase: '{dia}: el Embrollo lió {lio}. Lo encontré {verbo}.',
      dias: ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'],
      lios: {claro: 'los cartelitos', biblioteca: 'los estantes', bosque: 'las polillas', jardin: 'la luz de la judía',
        lago: 'las algas', torre: 'a la rana'},
      verbos: {sniff: 'olfateando', look: 'mirando de cerca', track: 'rastreando', light: 'alumbrando', call: 'llamando'},
      lugares: {claro: 'El Claro', biblioteca: 'La Biblioteca', bosque: 'El Bosque', jardin: 'El Jardín', lago: 'El Lago',
        torre: 'La Torre'},
      pagina: 'Lo que lió el Embrollo en {lugar}',
      antes: 'Hoja anterior',
      despues: 'Hoja siguiente',
      seguir: 'Seguir'
    },
    signos: {claro: 'claro', biblioteca: 'biblioteca', bosque: 'pinar', jardin: 'jardin', lago: 'lago', torre: 'torre'},
    // The layouts, in page pixels, by the lines of the paper (1440 × 960, covering the page): the first line written on
    // (primera), the step to the next one written on, how many fit, the margins, the letters and where the head goes.
    // On a short screen on its side (a phone), one line of the paper of every two, with bigger letters. The last line
    // written on stays clear of the dog-ears of the corners.
    formas: {
      ancho: {w: 960, h: 640, primera: 154.7, paso: 30.67, filas: 14, izq: 74, der: 60, letra: 22, titulo: 34, cabeza: 50},
      bajo: {w: 960, h: 640, primera: 185.3, paso: 61.33, filas: 7, izq: 74, der: 60, letra: 31, titulo: 40, cabeza: 46},
      alto: {w: 640, h: 960, primera: 186, paso: 46, filas: 16, izq: 52, der: 40, letra: 27, titulo: 40, cabeza: 34}
    }
  };

  // The day of an escape in words: a date (YYYY-MM-DD), the number of the day of the week (0, Sunday), or as it comes.
  function diaDe(d, dias) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d));
    if (m) {
      return dias[new Date(+m[1], +m[2] - 1, +m[3]).getDay()];
    }
    return typeof d === 'number' && dias[d] ? dias[d] : String(d || '');
  }

  CL.cuaderno.diario = function (marco, op) {
    op = op || {};
    var X = {};
    Object.keys(DIARIO.textos).forEach(function (k) {
      var v = DIARIO.textos[k], o = (op.textos || {})[k];
      X[k] = o && typeof v === 'object' && !Array.isArray(v) ? Object.assign({}, v, o) : o || v;
    });
    var lugar = op.lugar;
    // each line as its sentences, its day in bold; where it does not fit on one line of the paper (partida), each
    // sentence goes on its own, the second a little in, so each escape reads as one
    function escribe(p, f) {
      p.textContent = '';
      var partes = f.texto.replace(/\.\s+/g, '.\n').split('\n');
      partes.forEach(function (t, i) {
        var s = el('span', 'cl-diario-frase', p);
        if (i === 0 && f.dia && t.indexOf(f.dia) === 0) {
          el('b', 'cl-diario-dia', s).textContent = f.dia;
          s.appendChild(document.createTextNode(t.slice(f.dia.length)));
        } else {
          s.textContent = t;
        }
        if (i < partes.length - 1) {
          p.appendChild(document.createTextNode(' '));
        }
      });
    }
    var frases = (op.lineas || []).filter(function (e) {
      return e && e.place === lugar;
    }).map(function (e) {
      var dia = diaDe(e.day, X.dias);
      return {dia: dia, texto: X.frase.replace('{dia}', dia).replace('{lio}', X.lios[e.place] || '')
        .replace('{verbo}', X.verbos[e.verb] || e.verb || '')};
    });
    var nombre = X.lugares[lugar] || '';
    var ruta = op.dibujos || 'dibujos/';

    var raiz = el('div', 'cl-cuaderno cl-diario', marco);
    raiz.hidden = true;
    el('div', 'cl-cuaderno-velo', raiz);
    var caja = el('div', 'cl-cuaderno-caja', raiz);
    var hoja = el('div', 'cl-hoja', caja);
    hoja.style.backgroundImage = 'url("' + CL.src(ruta, 'pagina') + '")';
    hoja.setAttribute('role', 'region');
    hoja.setAttribute('aria-label', X.pagina.replace('{lugar}', nombre));
    var cabeza = el('div', 'cl-diario-cabeza', hoja);
    var signo = el('span', 'cl-diario-signo', cabeza);
    signo.innerHTML = (CL.camino && CL.camino.SIGNOS[DIARIO.signos[lugar]]) || '';
    signo.setAttribute('aria-hidden', 'true');
    el('h2', 'cl-diario-lugar', cabeza).textContent = nombre;
    var lineas = el('div', 'cl-diario-lineas', hoja);
    var antes = el('button', 'cl-diario-esquina cl-diario-antes', hoja);
    antes.type = 'button';
    antes.setAttribute('aria-label', X.antes);
    var despues = el('button', 'cl-diario-esquina cl-diario-despues', hoja);
    despues.type = 'button';
    despues.setAttribute('aria-label', X.despues);
    var pie = el('div', 'cl-cuaderno-pie listo', caja);
    var seguir = el('button', 'btn btn-main cl-apostado', pie);
    seguir.type = 'button';
    seguir.textContent = X.seguir;

    var forma = null, hojas = [], partidas = {}, hojaAhora = 0, escrita = false, resuelve = null;

    // The pages: each line takes the lines of the paper its words need; a page holds what fits between its first and
    // last lines, and a line is never split between two pages. They are filled from the newest backwards, so the page
    // that opens holds the last ones and the one left short is the oldest.
    function pagina() {
      var F = DIARIO.formas[forma];
      var ancho = F.w - F.izq - F.der, caben = F.filas;
      var mide = el('p', 'cl-diario-linea', lineas);
      mide.style.visibility = 'hidden';
      mide.style.width = ancho + 'px';
      hojas = [[]];
      partidas = {};
      var usadas = 0;
      for (var i = frases.length - 1; i >= 0; i--) {
        escribe(mide, frases[i]);
        mide.classList.remove('partida');
        var n = Math.max(1, Math.round(mide.offsetHeight / F.paso));
        if (n > 1) {
          partidas[i] = true;
          mide.classList.add('partida');
          n = Math.max(1, Math.round(mide.offsetHeight / F.paso));
        }
        if (usadas + n > caben && hojas[0].length) {
          hojas.unshift([]);
          usadas = 0;
        }
        hojas[0].unshift(i);
        usadas += n;
      }
      lineas.removeChild(mide);
    }

    function pinta(animar) {
      lineas.textContent = '';
      var ultima = frases.length - 1;
      hojas[hojaAhora].forEach(function (i) {
        var p = el('p', 'cl-diario-linea' + (partidas[i] ? ' partida' : ''), lineas);
        escribe(p, frases[i]);
        if (i === ultima && op.nueva && animar && !escrita) {
          // the newest, written in pencil, once
          escrita = true;
          if (!menos()) {
            p.classList.add('cl-escribe');
          }
        }
      });
      antes.hidden = hojaAhora === 0;
      despues.hidden = hojaAhora >= hojas.length - 1;
    }

    // The page fits its frame whole, as the other pages of the notebook.
    function ajusta() {
      var w = marco.clientWidth, h = marco.clientHeight;
      if (!w || !h) {
        return;
      }
      var nueva = w < h ? 'alto' : h < 560 ? 'bajo' : 'ancho';
      var F = DIARIO.formas[nueva];
      var k = Math.min(w * .94 / F.w, (h * .96) / (F.h + 128));
      caja.style.width = F.w + 'px';
      caja.style.height = (F.h + 128) + 'px';
      caja.style.transform = 'translate(-50%, -50%) scale(' + k.toFixed(4) + ')';
      if (nueva !== forma) {
        forma = nueva;
        raiz.setAttribute('data-forma', forma);
        hoja.style.width = F.w + 'px';
        hoja.style.height = F.h + 'px';
        cabeza.style.left = F.izq + 'px';
        cabeza.style.top = F.cabeza + 'px';
        cabeza.style.setProperty('--titulo', F.titulo + 'px');
        lineas.style.left = F.izq + 'px';
        lineas.style.width = (F.w - F.izq - F.der) + 'px';
        // each line of words sits on a line of the paper: its letters' foot some 8 px over it
        lineas.style.top = (F.primera - F.paso / 2 - F.letra * .32 - 8).toFixed(1) + 'px';
        lineas.style.setProperty('--paso', F.paso + 'px');
        lineas.style.setProperty('--letra', F.letra + 'px');
        var era = hojas.length ? hojas[hojaAhora][0] : -1;
        pagina();
        hojaAhora = hojas.length - 1;
        if (era >= 0) {
          // after a turn of the phone, the page that holds the line that was first
          hojas.forEach(function (hj, i) {
            if (hj.indexOf(era) >= 0) {
              hojaAhora = i;
            }
          });
        }
        pinta(false);
      }
    }

    function pasa(d) {
      hojaAhora = Math.max(0, Math.min(hojas.length - 1, hojaAhora + d));
      if (!menos()) {
        hoja.classList.remove('cl-pasa');
        void hoja.offsetWidth;
        hoja.classList.add('cl-pasa');
      }
      pinta(false);
      (d < 0 ? (antes.hidden ? despues : antes) : (despues.hidden ? antes : despues)).focus();
    }
    antes.onclick = function () {
      pasa(-1);
    };
    despues.onclick = function () {
      pasa(1);
    };
    seguir.onclick = function () {
      var r = resuelve;
      resuelve = null;
      if (r) {
        r();
      }
    };
    var observa = window.ResizeObserver ? new ResizeObserver(ajusta) : null;

    return {
      abre: function () {
        raiz.hidden = false;
        forma = null;
        ajusta();
        hojaAhora = hojas.length - 1;
        pinta(true);
        if (observa) {
          observa.observe(marco);
        } else {
          window.addEventListener('resize', ajusta);
        }
        void raiz.offsetWidth;
        raiz.classList.add('abierto');
        return new Promise(function (ok) {
          resuelve = ok;
        });
      },
      cierra: function () {
        raiz.classList.remove('abierto');
        if (observa) {
          observa.disconnect();
        } else {
          window.removeEventListener('resize', ajusta);
        }
        setTimeout(function () {
          raiz.hidden = true;
        }, menos() ? 0 : 320);
      },
      elemento: raiz
    };
  };
})();
