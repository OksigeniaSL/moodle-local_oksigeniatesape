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
 * The postcard of the Claro for home: the facts the child can choose (by where they are won), each with its title, its
 * sentence and its pencil drawing, and the cards to choose one.
 *
 *   CL.postal.datos                                    the facts
 *   CL.postal.elegir(place, won, ruta, onChoose)       the choice: big cards with their drawing
 *   CL.postal.pinta(canvas, op) -> Promise             the postcard drawn on a canvas
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function () {
  'use strict';
  var CL = window.CL = window.CL || {};

  // Each fact: the card's short title, the sentence in the postcard and its pencil drawings.
  var DATOS = {
    nido: {titulo: 'La raíz sale primero', dato: 'lo primero que sale de una semilla es la raíz', dibujos: ['raiz']},
    sendero: {titulo: 'El sauce de la maceta', dibujos: ['sauce'],
      dato: 'un sauce plantado en una maceta pasó de 2 a casi 77 kilos en cinco años, y a la tierra solo le faltaron 57 gramos'},
    apuesta: {titulo: 'Un árbol es aire y agua', dato: 'un árbol está hecho, sobre todo, de aire y agua', dibujos: ['aire', 'gota']},
    ladera: {titulo: 'El agua que suelta un roble', dato: 'un roble grande suelta al aire unos 150.000 litros de agua al año',
      dibujos: ['nube']},
    colibri: {titulo: 'Lo que come un colibrí', dato: 'un colibrí toma cada día en azúcar más o menos la mitad de lo que pesa',
      dibujos: ['colibri']},
    letargo: {titulo: 'El colibrí de noche', dato: 'de noche, el corazón de un colibrí baja de 1.200 latidos por minuto a menos de 100',
      dibujos: ['colibri']},
    cumbre: {titulo: 'Casi todo lo vivo son plantas', dato: 'cuatro de cada cinco kilos de todo lo vivo son plantas',
      dibujos: ['ladera']}
  };
  var PAINTS = {gold: 'hue-rotate(17deg) saturate(1.6) brightness(1.18)', night: 'hue-rotate(190deg) saturate(.9) brightness(.75)',
    snow: 'grayscale(.92) brightness(1.25)', ember: 'hue-rotate(-22deg) saturate(1.6) brightness(1.05)',
    moss: 'hue-rotate(75deg) saturate(.9) brightness(.92)', coral: 'hue-rotate(-38deg) saturate(1.2) brightness(1.15)'};

  function cargar(src) {
    return new Promise(function (ok) {
      var i = new Image();
      i.onload = function () {
        ok(i);
      };
      i.onerror = function () {
        ok(null);
      };
      i.src = src;
    });
  }

  CL.postal = {
    datos: DATOS,

    /**
     * The words of the facts, from the game (its language strings): {id: {titulo, dato}}.
     *
     * @param {Object} words
     */
    textos: function (words) {
      Object.keys(words || {}).forEach(function (k) {
        if (DATOS[k]) {
          DATOS[k].titulo = words[k].titulo || DATOS[k].titulo;
          DATOS[k].dato = words[k].dato || DATOS[k].dato;
        }
      });
    },

    elegir: function (sitio, ganados, ruta, alElegir) {
      sitio.innerHTML = '';
      ganados.forEach(function (k) {
        var d = DATOS[k];
        if (!d) {
          return;
        }
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'cl-dato';
        var dib = document.createElement('span');
        dib.className = 'cl-dato-dibujo';
        d.dibujos.forEach(function (f) {
          var i = document.createElement('img');
          // a drawing still on its way (the hummingbird) leaves the card with its words only, never a broken picture
          i.onerror = function () {
            if (i.parentNode) {
              i.parentNode.removeChild(i);
            }
          };
          i.src = CL.src ? CL.src(ruta, f) : ruta + f + '.webp';
          i.alt = '';
          dib.appendChild(i);
        });
        var t = document.createElement('span');
        t.className = 'cl-dato-titulo';
        t.textContent = d.titulo;
        b.appendChild(dib);
        b.appendChild(t);
        b.onclick = function () {
          alElegir(k);
        };
        sitio.appendChild(b);
      });
    },

    pinta: function (lienzo, op) {
      var d = DATOS[op.dato] || DATOS.nido;
      var R = op.rutas || {};
      // The words, from the game (its language strings) or the Spanish of the script.
      var X = Object.assign({titulo: '¡Hoy ha nacido mi criatura!',
        texto: 'Salió de una bellota. Y he hecho crecer un roble hasta que ha dado bellotas.',
        frase: '¿Sabían que {dato}? Lo he visto hoy.', probar: 'Para probarlo juntos:',
        experimento: 'dos lentejas en algodón mojado, una junto a la ventana y otra dentro de un armario. ¿Cuál brota? ¿Y cuál se pone verde?'},
        op.textos || {});
      // Where each picture is: in the folders of the sample pages, or where the game says (op.src(name)).
      var src = function (name, path) {
        return op.src ? op.src(name) : path;
      };
      var apaisada = op.apaisada !== false;
      var W = apaisada ? 1600 : 1000, H = apaisada ? 1000 : 1700;
      // The layout: the picture, the stamp, the words, the fact's box and the experiment, in the card's pixels.
      var L = apaisada ? {
        foto: [46, 46, 760, 560], sello: [W - 226, 56], titulo: [850, 116, 470], texto: [850, 306, 704],
        dato: [850, 420, 704, 200], exp: [46, 640, W - 92, 300], pie: H - 34, t1: 48, t2: 29, paso: 40
      } : {
        foto: [40, 40, 920, 620], sello: [W - 216, 690], titulo: [50, 750, 700], texto: [50, 958, 900],
        dato: [40, 1056, 920, 236], exp: [40, 1320, 920, 440], pie: H - 30, t1: 62, t2: 40, paso: 54
      };
      // Everything is drawn first on a tall clear canvas; the card is then made as tall as what it holds.
      var hoja = document.createElement('canvas');
      hoja.width = W;
      hoja.height = H + 600;
      var ctx = hoja.getContext('2d');

      function lineas(texto, ancho) {
        var out = [], l = '';
        texto.split(' ').forEach(function (p) {
          var t = l ? l + ' ' + p : p;
          if (ctx.measureText(t).width > ancho && l) {
            out.push(l);
            l = p;
          } else {
            l = t;
          }
        });
        out.push(l);
        return out;
      }
      function redondo(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
      }
      function parrafo(texto, x, y, ancho, paso) {
        lineas(texto, ancho).forEach(function (l) {
          ctx.fillText(l, x, y);
          y += paso;
        });
        return y;
      }
      function dibujo(img, x, y, alto) {
        if (img) {
          ctx.drawImage(img, x, y, img.width * alto / img.height, alto);
          return img.width * alto / img.height;
        }
        return 0;
      }

      return Promise.all([
        cargar(src('valle', R.valle + 'valle-fondo.jpg')), cargar(src('luz', R.valle + 'luz-1.webp')),
        op.capas ? Promise.resolve(op.capas) : fetch(R.valle + 'capas.json').then(function (r) {
          return r.json();
        }),
        cargar(src('criatura', R.figuras + 'postal/criatura-olfatea.webp')), cargar(src('bellota', R.figuras + 'being.bellota.webp')),
        cargar(src('heroe', R.figuras + 'postal/heroe-' + (op.heroe === 'chico' ? 'chico' : 'chica') + '.webp')),
        cargar(src('estela', R.figuras + 'estela.svg')),
        Promise.all(d.dibujos.map(function (f) {
          return cargar(src('dibujo.' + f, R.dibujos + f + '.webp'));
        })),
        // the drawings of the experiment to try at home (by default, the lentils of the first day)
        Promise.all((op.probar || ['lentejas-ventana', 'lentejas-armario']).map(function (f) {
          return cargar(src('dibujo.' + f, R.dibujos + f + '.webp'));
        })),
        document.fonts.load('700 40px "Cherry Swash"'), document.fonts.load('500 30px "Lexend"'), document.fonts.load('700 30px "Lexend"')
      ]).then(function (r) {
        var fondo = r[0], luz = r[1], capas = r[2], criatura = r[3], bellota = r[4], heroe = r[5], estela = r[6];
        var dibDato = r[7], probar = r[8];
        // the picture: the valley with the clearing's lantern lit, the hero, the creature sniffing the acorn it came from
        var f = L.foto, px = f[0], py = f[1], pw = f[2], ph = f[3];
        ctx.save();
        redondo(px, py, pw, ph, 22);
        ctx.clip();
        var sh = Math.min(1080, 1060 * ph / pw), sw = sh * pw / ph;
        var sx = Math.max(0, Math.min(1920 - sw, 640 - sw / 2)), sy = 1080 - sh;
        if (fondo) {
          ctx.drawImage(fondo, sx, sy, sw, sh, px, py, pw, ph);
        }
        if (luz && capas) {
          var k = capas['luz-1'].caja;
          ctx.drawImage(luz, px + (k[0] - sx) * pw / sw, py + (k[1] - sy) * ph / sh, (k[2] - k[0]) * pw / sw, (k[3] - k[1]) * ph / sh);
        }
        var g = ctx.createRadialGradient(px + pw * .58, py + ph * .86, 10, px + pw * .58, py + ph * .86, pw * .5);
        g.addColorStop(0, 'rgba(255, 210, 120, .55)');
        g.addColorStop(1, 'rgba(255, 210, 120, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(px, py, pw, ph);
        var hh = ph * .86;
        if (heroe) {
          ctx.drawImage(heroe, px + pw * .02, py + ph - hh, hh * heroe.width / heroe.height, hh);
        }
        var ks = ph * .72, kx = px + pw * .25, ky = py + ph - ks * .98;
        if (criatura) {
          ctx.filter = PAINTS[op.pintura] || 'none';
          ctx.drawImage(criatura, kx, ky, ks, ks);
          ctx.filter = 'none';
        }
        // the trail of the smell, warm, from the acorn to the nose (the creature's nose at .86, .45 of its box)
        var nx = kx + ks * .86, ny = ky + ks * .45, ew = ks * .49, eh = ew / 2;
        var ex = nx - 5, ey = ny - eh * .25, ts = ks * .4;
        if (bellota) {
          ctx.drawImage(bellota, ex + ew * .766 - ts / 2 + 10, ey + eh * .766 + 5, ts, ts);
        }
        if (estela) {
          ctx.save();
          ctx.translate(ex + ew, ey);
          ctx.scale(-1, 1);
          ctx.drawImage(estela, 0, 0, ew, eh);
          ctx.restore();
        }
        ctx.restore();

        // the stamp, with the lantern
        var s0 = L.sello[0], s1 = L.sello[1];
        ctx.fillStyle = '#16304a';
        ctx.fillRect(s0, s1, 170, 200);
        ctx.strokeStyle = '#f3ead4';
        ctx.lineWidth = 10;
        ctx.setLineDash([8, 8]);
        ctx.strokeRect(s0 - 5, s1 - 5, 180, 210);
        ctx.setLineDash([]);
        ctx.strokeStyle = '#ffc857';
        ctx.lineWidth = 4;
        ctx.strokeRect(s0 + 14, s1 + 14, 142, 172);
        var lx = s0 + 85, ly = s1 + 100;
        var gl = ctx.createRadialGradient(lx, ly, 4, lx, ly, 70);
        gl.addColorStop(0, 'rgba(255, 200, 87, .9)');
        gl.addColorStop(1, 'rgba(255, 200, 87, 0)');
        ctx.fillStyle = gl;
        ctx.fillRect(s0 + 14, s1 + 14, 142, 172);
        ctx.fillStyle = '#ffc857';
        ctx.fillRect(lx - 4, ly - 62, 8, 14);
        ctx.fillRect(lx - 26, ly - 48, 52, 8);
        ctx.beginPath();
        ctx.moveTo(lx - 22, ly - 40);
        ctx.lineTo(lx + 22, ly - 40);
        ctx.lineTo(lx + 18, ly + 34);
        ctx.lineTo(lx - 18, ly + 34);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff1bd';
        ctx.beginPath();
        ctx.ellipse(lx, ly - 4, 9, 16, 0, 0, Math.PI * 2);
        ctx.fill();

        // the words, in the child's voice
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#16304a';
        ctx.font = '700 ' + L.t1 + 'px "Cherry Swash", Georgia, serif';
        var y = parrafo(X.titulo, L.titulo[0], L.titulo[1], L.titulo[2], L.t1 + 8);
        ctx.fillStyle = '#2a2219';
        ctx.font = '500 ' + L.t2 + 'px "Lexend", Verdana, sans-serif';
        y = parrafo(X.texto, L.texto[0],
          Math.max(y + 18, L.texto[1]), L.texto[2], L.paso);

        // the fact, in its box, with its pencil drawing on the left
        var b = L.dato, bx = b[0], by = Math.max(b[1], y + 6), bw = b[2], bh = b[3];
        var anchoDib = dibDato.reduce(function (a, img) {
          return a + (img ? img.width * (bh - 48) * (dibDato.length > 1 ? .8 : 1) / img.height + 6 : 0);
        }, 0);
        ctx.font = '700 ' + L.t2 + 'px "Lexend", Verdana, sans-serif';
        var frase = X.frase.replace('{dato}', d.dato);
        var ls = lineas(frase, bx + bw - 26 - (bx + 24 + anchoDib + 18));
        bh = Math.max(bh, ls.length * L.paso + 52);
        ctx.fillStyle = '#fbf5e6';
        redondo(bx, by, bw, bh, 20);
        ctx.fill();
        ctx.strokeStyle = 'rgba(156, 101, 12, .45)';
        ctx.lineWidth = 3;
        ctx.stroke();
        var dx = bx + 24, alto = b[3] - 48;
        dibDato.forEach(function (img) {
          var a = alto * (dibDato.length > 1 ? .8 : 1);
          dx += dibujo(img, dx, by + (bh - a) / 2, a) + 6;
        });
        var tx = dx + 18;
        ctx.fillStyle = '#2a2219';
        ctx.font = '700 ' + L.t2 + 'px "Lexend", Verdana, sans-serif';
        var ty = by + bh / 2 - (ls.length * L.paso) / 2 + L.t2 * .8;
        ls.forEach(function (l) {
          ctx.fillText(l, tx, ty);
          ty += L.paso;
        });

        // the experiment: the two saucers, by the window and in the cupboard, and the words
        var e = L.exp, exx = e[0], exy = Math.max(e[1], by + bh + 20);
        ctx.strokeStyle = 'rgba(42, 34, 25, .16)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(exx + 8, exy);
        ctx.lineTo(exx + e[2] - 8, exy);
        ctx.stroke();
        var ah = apaisada ? 250 : 250;
        var x2 = exx + 10;
        probar.forEach(function (img, i) {
          x2 += dibujo(img, x2, exy + 22, ah) + (i === probar.length - 1 ? 34 : 22);
        });
        var ex2 = apaisada ? x2 : exx + 10;
        var ey2 = apaisada ? exy + 64 : exy + ah + 74;
        var ew2 = apaisada ? exx + e[2] - ex2 - 10 : e[2] - 20;
        ctx.fillStyle = '#2a2219';
        ctx.font = '700 ' + L.t2 + 'px "Lexend", Verdana, sans-serif';
        ey2 = parrafo(X.probar, ex2, ey2, ew2, L.paso);
        ctx.font = '500 ' + L.t2 + 'px "Lexend", Verdana, sans-serif';
        ey2 = parrafo(X.experimento, ex2, ey2, ew2, L.paso);

        // the child's name, signed
        var fin = apaisada ? Math.max(ey2, exy + 22 + ah) : ey2;
        if (op.nombre) {
          ctx.fillStyle = '#16304a';
          ctx.font = '700 ' + (L.t1 - 4) + 'px "Cherry Swash", Georgia, serif';
          ctx.textAlign = 'right';
          ctx.fillText(op.nombre, W - 60, ey2 + 26);
          ctx.textAlign = 'left';
          fin = Math.max(fin, ey2 + 40);
        }
        // the card, parchment with a stitched edge, as tall as what it holds (never less than its layout)
        var alto2 = Math.max(H, Math.round(fin + 84));
        lienzo.width = W;
        lienzo.height = alto2;
        var c2 = lienzo.getContext('2d');
        c2.fillStyle = '#f3ead4';
        c2.beginPath();
        c2.moveTo(36, 0);
        c2.arcTo(W, 0, W, alto2, 36);
        c2.arcTo(W, alto2, 0, alto2, 36);
        c2.arcTo(0, alto2, 0, 0, 36);
        c2.arcTo(0, 0, W, 0, 36);
        c2.closePath();
        c2.fill();
        c2.setLineDash([14, 10]);
        c2.strokeStyle = '#c99a3c';
        c2.lineWidth = 4;
        c2.beginPath();
        c2.moveTo(44, 18);
        c2.arcTo(W - 18, 18, W - 18, alto2 - 18, 26);
        c2.arcTo(W - 18, alto2 - 18, 18, alto2 - 18, 26);
        c2.arcTo(18, alto2 - 18, 18, 18, 26);
        c2.arcTo(18, 18, W - 18, 18, 26);
        c2.closePath();
        c2.stroke();
        c2.setLineDash([]);
        c2.drawImage(hoja, 0, 0);
        c2.fillStyle = '#9c650c';
        c2.font = '600 ' + (apaisada ? 22 : 30) + 'px "Lexend", Verdana, sans-serif';
        c2.fillText('Tesapé, de Oksigenia', apaisada ? 60 : 50, alto2 - 40);
        lienzo.setAttribute('aria-label', 'La postal: ¿Sabían que ' + d.dato + '?');
        return lienzo;
      });
    }
  };
})();
