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
 * The five stones of the creature's verbs, on the floor of the Tower's roof in front of the creature (torre-sesion.md,
 * 2.6): sniff, look closer, track, light and call. Each one is a button with its sign (CL.camino.SIGNOS) or the painted
 * stone with the sign on its face, a target of 96 px at least and the verb's name for whoever does not see it. They
 * stand over their places in the painting; where the screen is too small for five targets of 96 px there without
 * touching (a phone), they go in a row at the foot of the screen, or in two rows on a phone held upright.
 *
 *   var v = CL.verbos(layer, {piedras: [{id: 'sniff', signo: 'nariz', nombre: 'Olfatear', at: [x, y]}, …],
 *     dibujo: function(id) { return the url of its stone, or ''; }, alTocar: function(id) { … }});
 *   v.coloca(function(x, y) { return [left, top, k]; });   // a point of the painting on the layer, and px per its px
 *   v.activa(false);              // while the Embrollo speaks: seen, not answered
 *   v.brilla('look');             // the rematch: the good verb shines a little
 *   v.marca('look', 'bien');      // a touch answered: 'bien' glows, 'mal' trembles
 *   v.boton('look');              // the button, for the hand that points
 *   v.quita();
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function () {
  'use strict';
  var CL = window.CL = window.CL || {};

  // The five verbs, in the order of the guion, with their places on the roof (1440 × 810): an arc in front of the
  // creature, 136 px of the painting from one to the next, so that even on a 1366 × 643 window (a Chromebook) their
  // targets of 96 px do not touch, and high enough for its foot; the stone is 88 px of the painting.
  var PIEDRAS = [
    {id: 'sniff', signo: 'nariz', nombre: 'Olfatear', at: [488, 690]},
    {id: 'look', signo: 'lupa', nombre: 'Mirar de cerca', at: [624, 712]},
    {id: 'track', signo: 'huella', nombre: 'Rastrear', at: [760, 720]},
    {id: 'light', signo: 'luz', nombre: 'Alumbrar', at: [896, 712]},
    {id: 'call', signo: 'onda', nombre: 'Llamar', at: [1032, 690]}
  ];
  var BLANCO = 96, HUECO = 10, PIEDRA = 88;

  function menos() {
    return document.documentElement.getAttribute('data-movimiento') === 'menos' ||
      (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  CL.verbos = function (capa, op) {
    op = op || {};
    var piedras = op.piedras || PIEDRAS;
    var activo = true;
    var raiz = document.createElement('div');
    raiz.className = 'cl-verbos';
    raiz.setAttribute('role', 'group');
    if (op.titulo) {
      raiz.setAttribute('aria-label', op.titulo);
    }
    capa.appendChild(raiz);
    var botones = {};
    piedras.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'cl-verbo';
      b.setAttribute('data-verbo', p.id);
      b.setAttribute('aria-label', p.nombre);
      var piedra = document.createElement('span');
      piedra.className = 'cl-verbo-piedra';
      piedra.innerHTML = (CL.camino && CL.camino.SIGNOS[p.signo]) || '';
      var url = op.dibujo ? op.dibujo(p.id) : '';
      if (url) {
        // The painted stone carries the sign on its face: once it is here, the drawn sign steps aside
        var img = new Image();
        img.onload = function () {
          piedra.style.backgroundImage = 'url("' + url + '")';
          b.classList.add('con-dibujo');
        };
        img.src = url;
      }
      b.appendChild(piedra);
      b.onclick = function () {
        if (activo && op.alTocar) {
          op.alTocar(p.id);
        }
      };
      raiz.appendChild(b);
      botones[p.id] = b;
    });

    var donde = null;

    // Where each stone goes: over its place, as big as the painting makes it (its target never under 96 px), or, if
    // two targets would touch there, in a row at the foot (two rows if one does not fit).
    function coloca(f) {
      donde = f || donde;
      if (!donde) {
        return;
      }
      var w = capa.clientWidth, h = capa.clientHeight;
      var sitios = piedras.map(function (p) {
        return donde(p.at[0], p.at[1]);
      });
      var k = sitios[0] ? sitios[0][2] : 1;
      var lado = Math.max(BLANCO, Math.round(PIEDRA * k));
      var juntas = sitios.some(function (s, i) {
        return i > 0 && Math.abs(s[0] - sitios[i - 1][0]) < lado + HUECO && Math.abs(s[1] - sitios[i - 1][1]) < lado + HUECO;
      });
      var fuera = sitios.some(function (s) {
        return s[0] < lado / 2 + 12 || s[0] > w - lado / 2 - 12 || s[1] > h - lado / 2 - 12;
      });
      var fila = juntas || fuera;
      raiz.classList.toggle('en-fila', fila);
      if (fila) {
        lado = BLANCO;
        var porFila = piedras.length * (lado + HUECO) - HUECO <= w - 24 ? piedras.length : Math.ceil(piedras.length / 2);
        var filas = Math.ceil(piedras.length / porFila);
        var abajo = Math.max(16, h * .03);
        sitios = piedras.map(function (p, i) {
          var r = Math.floor(i / porFila), enFila = r < filas - 1 ? porFila : piedras.length - porFila * (filas - 1);
          var c = i - r * porFila;
          var x0 = (w - (enFila * (lado + HUECO) - HUECO)) / 2;
          return [x0 + c * (lado + HUECO) + lado / 2, h - abajo - (filas - r - 1) * (lado + HUECO) - lado / 2];
        });
      }
      piedras.forEach(function (p, i) {
        var b = botones[p.id];
        b.style.left = Math.round(sitios[i][0]) + 'px';
        b.style.top = Math.round(sitios[i][1]) + 'px';
        b.style.setProperty('--lado', lado + 'px');
        b.style.setProperty('--piedra', (fila ? lado - 8 : Math.round(PIEDRA * k)) + 'px');
      });
    }

    var alCambiar = function () {
      coloca();
    };
    window.addEventListener('resize', alCambiar);

    return {
      coloca: coloca,
      activa: function (si) {
        activo = si !== false;
        raiz.classList.toggle('quietas', !activo);
        Object.keys(botones).forEach(function (k) {
          botones[k].setAttribute('aria-disabled', activo ? 'false' : 'true');
        });
      },
      brilla: function (id) {
        Object.keys(botones).forEach(function (k) {
          botones[k].classList.toggle('brilla', k === id);
        });
      },
      marca: function (id, como) {
        var b = botones[id];
        if (!b) {
          return;
        }
        b.classList.remove('bien', 'mal');
        void b.offsetWidth;
        b.classList.add(como === 'bien' ? 'bien' : 'mal');
        setTimeout(function () {
          b.classList.remove('mal');
        }, menos() ? 0 : 700);
      },
      boton: function (id) {
        return botones[id] || null;
      },
      quita: function () {
        window.removeEventListener('resize', alCambiar);
        if (raiz.parentNode) {
          raiz.parentNode.removeChild(raiz);
        }
      },
      elemento: raiz
    };
  };
  CL.verbos.PIEDRAS = PIEDRAS;
})();
