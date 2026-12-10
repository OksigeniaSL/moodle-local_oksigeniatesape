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
 * The creature's magnifier in the Library (biblioteca.md, 2.6 and 2.7, 9 December 2026): a round lens with its
 * brass rim and its handle, and in the glass the drawing of what the closer look shows, with its word under it.
 * - In the duel (El impostor), the intruder's plate comes to the front and two lenses come out of it, beside it: how it
 *   moves (the Embrollo's lie) and its trait. Both are the same lens, so only what is drawn in them tells them apart,
 *   and both are touched (150 px of the painting, more than the 96 of the guion).
 * - When the lantern lights up, the creature looks closer at three beings and a lens rises over each one.
 * - The spider's legs, counted in pencil from 1 to 8 next to the ant's 6.
 *
 *   var par = CL.lupa.par(scene, {x, y, aparte: 300, ruta, burbujas: [{clave: 'vuela', dibujo: 'mov.alas', palabra: 'Vuela'},
 *     {clave: 'pelo', dibujo: 'rasgo.pelo', palabra: 'Pelo'}], alToque: function(clave) {…}});
 *   par.sale();  par.elige('pelo');  par.quita();
 *   var b = CL.lupa(scene, {x, y, ruta, dibujo: 'rasgo.pluma', palabra: 'Plumas', texto: 'El búho tiene plumas'});  b.sale();
 *   CL.lapiz.cuenta(scene, {centro: [x, y], puntas: [[x, y], …], fuera: 34}).then(…);
 *
 * x and y are in the scene's pixels (the painting's), as in CL.olfato.
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function () {
  'use strict';
  var CL = window.CL = window.CL || {};
  // where a drawing is: in a folder, or where a function says (the game: by its key in the art packs), as CL.src
  var src = function (ruta, name) {
    return typeof ruta === 'function' ? ruta(name) : (ruta || '') + name + '.webp';
  };
  function menos() {
    return document.documentElement.getAttribute('data-movimiento') === 'menos' ||
      document.body.getAttribute('data-movimiento') === 'menos' ||
      (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function lente(op) {
    return '<span class="cl-lente" aria-hidden="true"><span class="cl-mango"></span><span class="cl-cristal">' +
      '<img src="' + src(op.ruta, op.dibujo) + '" alt=""></span></span>' +
      (op.palabra ? '<span class="cl-lupa-palabra">' + op.palabra + '</span>' : '');
  }

  // One lens over a being, only to be seen (the lantern's three: the owl, the bat, the lizard).
  CL.lupa = function (escena, op) {
    var raiz = document.createElement('div');
    raiz.className = 'cl-lupa';
    raiz.setAttribute('role', 'img');
    raiz.setAttribute('aria-label', op.texto || op.palabra || '');
    raiz.style.setProperty('--x', op.x + 'px');
    raiz.style.setProperty('--y', op.y + 'px');
    if (op.lado) {
      raiz.style.setProperty('--d', op.lado + 'px');
    }
    raiz.hidden = true;
    raiz.innerHTML = '<span class="cl-lupa-mira" aria-hidden="true"></span><span class="cl-lupa-cuerpo">' + lente(op) + '</span>';
    escena.appendChild(raiz);
    return {
      sale: function () {
        raiz.hidden = false;
        void raiz.offsetWidth;
        raiz.classList.add('fuera');
      },
      quita: function () {
        raiz.classList.remove('fuera');
        raiz.hidden = true;
      },
      elemento: raiz
    };
  };

  // The duel's two lenses, out of the intruder's plate (x, y: the plate's centre), one each side, in the order the game
  // gives them (it shuffles them, so the trait is not always on the same side). Or where op.sitios says, [[x, y], …].
  CL.lupa.par = function (escena, op) {
    var raiz = document.createElement('div');
    raiz.className = 'cl-lupa-par';
    raiz.hidden = true;
    escena.appendChild(raiz);
    var botones = {};
    var n = op.burbujas.length;
    op.burbujas.forEach(function (b, i) {
      var sitio = op.sitios && op.sitios[i] ? op.sitios[i] :
        [op.x + (n === 1 ? 0 : (i / (n - 1) * 2 - 1) * (op.aparte || 300)), op.y];
      var bt = document.createElement('button');
      bt.type = 'button';
      bt.className = 'cl-lupa-boton';
      bt.setAttribute('data-clave', b.clave);
      bt.setAttribute('aria-label', b.texto || b.palabra || b.clave);
      bt.style.setProperty('--x', sitio[0] + 'px');
      bt.style.setProperty('--y', sitio[1] + 'px');
      // where it comes from: the plate's centre, seen from its own place
      bt.style.setProperty('--dx', (op.x - sitio[0]) + 'px');
      bt.style.setProperty('--dy', (op.y - sitio[1]) + 'px');
      bt.style.setProperty('--i', i);
      if (op.lado) {
        bt.style.setProperty('--d', op.lado + 'px');
      }
      bt.innerHTML = lente({ruta: op.ruta, dibujo: b.dibujo, palabra: b.palabra});
      bt.onclick = function () {
        if (raiz.classList.contains('cerrado')) {
          return;
        }
        if (op.alToque) {
          op.alToque(b.clave);
        }
      };
      raiz.appendChild(bt);
      botones[b.clave] = bt;
    });
    return {
      sale: function () {
        raiz.hidden = false;
        raiz.classList.remove('cerrado');
        void raiz.offsetWidth;
        raiz.classList.add('fuera');
      },
      // The touched one grows a moment and stays; the other fades. No colour says right or wrong: the world answers.
      elige: function (clave) {
        raiz.classList.add('cerrado');
        Object.keys(botones).forEach(function (k) {
          botones[k].classList.toggle('elegida', k === clave);
          botones[k].classList.toggle('otra', k !== clave);
        });
      },
      quita: function () {
        raiz.classList.remove('fuera');
        raiz.hidden = true;
        raiz.classList.remove('cerrado');
        Object.keys(botones).forEach(function (k) {
          botones[k].classList.remove('elegida', 'otra');
        });
      },
      boton: function (clave) {
        return botones[clave] || null;
      },
      elemento: raiz
    };
  };

  // The pencil counts the legs: a number next to each leg's tip, out from the body, one after the other. Resolves when
  // the last is written.
  CL.lapiz = CL.lapiz || {};
  CL.lapiz.cuenta = function (escena, op) {
    var raiz = document.createElement('div');
    raiz.className = 'cl-cuenta-lapiz';
    raiz.setAttribute('role', 'img');
    raiz.setAttribute('aria-label', op.texto || String(op.puntas.length));
    var c = op.centro, fuera = op.fuera || 34, desde = op.desde || 1;
    op.puntas.forEach(function (p, i) {
      var dx = p[0] - c[0], dy = p[1] - c[1], l = Math.sqrt(dx * dx + dy * dy) || 1;
      var s = document.createElement('span');
      s.className = 'cl-num-lapiz';
      s.setAttribute('aria-hidden', 'true');
      s.textContent = String(desde + i);
      s.style.left = (p[0] + dx / l * fuera) + 'px';
      s.style.top = (p[1] + dy / l * fuera) + 'px';
      // a hand never writes two numbers at the same angle
      s.style.setProperty('--r', ((i * 37) % 13 - 6) + 'deg');
      s.style.setProperty('--i', i);
      raiz.appendChild(s);
    });
    escena.appendChild(raiz);
    var quieta = menos();
    void raiz.offsetWidth;
    raiz.classList.add('escribe');
    return new Promise(function (ok) {
      setTimeout(ok, quieta ? 0 : 260 * op.puntas.length + 200);
    });
  };
})();
