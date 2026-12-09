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
 * The smell of the creature in the Claro, «what each one lives on»: over a being the scent rises in a curl and opens in
 * a bubble with what feeds it (a leaf for the snail; the sun, water and air for the moss; old wood for the mushroom).
 *
 *   var b = CL.olfato(scene, {x, y, dibujos: ['hoja'], ruta: folder or function(name), texto: '…'});
 *   b.sale();
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function () {
  'use strict';
  var CL = window.CL = window.CL || {};

  // The rising curl: a ribbon of two strands with three specks, as the camp's trail, standing up.
  var VOLUTA = '<svg class="cl-voluta" viewBox="0 0 48 120" preserveAspectRatio="none" aria-hidden="true">' +
    '<path class="cl-voluta-cinta" d="M22 118c-9-10-9-20 0-30s9-20 0-30-9-20 0-30 6-16 4-26l5 1c2 11-1 19-5 28-8 9-8 18 0 27s8 20 0 31-8 20 0 29z"/>' +
    '<circle cx="36" cy="88" r="3.2"/><circle cx="11" cy="56" r="2.6"/><circle cx="34" cy="26" r="2.2"/></svg>';

  // The bubble: a round puff of scent, with soft lobes along the top and the bottom; wider for three drawings.
  function forma(ancho) {
    var w = ancho, h = 150, r = h / 2;
    var n = Math.max(2, Math.round((w - 2 * r) / 70) + 1);
    var paso = (w - 2 * r) / n;
    var d = 'M ' + r + ' 6 ';
    var i;
    for (i = 0; i < n; i++) {
      d += 'Q ' + (r + paso * (i + .5)).toFixed(1) + ' ' + (i % 2 ? -12 : -7) + ' ' + (r + paso * (i + 1)).toFixed(1) + ' 6 ';
    }
    d += 'A ' + (r - 6) + ' ' + (r - 6) + ' 0 0 1 ' + (w - r).toFixed(1) + ' ' + (h - 6) + ' ';
    for (i = 0; i < n; i++) {
      d += 'Q ' + (w - r - paso * (i + .5)).toFixed(1) + ' ' + (h + (i % 2 ? 10 : 6)) + ' ' + (w - r - paso * (i + 1)).toFixed(1) + ' ' + (h - 6) + ' ';
    }
    d += 'A ' + (r - 6) + ' ' + (r - 6) + ' 0 0 1 ' + r + ' 6 Z';
    return '<svg class="cl-burbuja-forma" viewBox="-8 -14 ' + (w + 16) + ' ' + (h + 28) + '" aria-hidden="true"><path d="' + d + '"/></svg>';
  }

  CL.olfato = function (escena, op) {
    var dibujos = op.dibujos || [];
    // As big as a bubble of one drawing, with several drawings drawn closer together (they share the bubble).
    var ancho = dibujos.length > 1 ? 150 + dibujos.length * 30 : 190;
    var raiz = document.createElement('div');
    raiz.className = 'cl-olfato' + (dibujos.length > 1 ? ' muchos' : '');
    raiz.setAttribute('role', 'img');
    raiz.setAttribute('aria-label', op.texto || '');
    raiz.style.setProperty('--x', op.x + 'px');
    raiz.style.setProperty('--y', op.y + 'px');
    raiz.style.setProperty('--ancho', ancho + 'px');
    raiz.hidden = true;
    var html = VOLUTA + '<div class="cl-burbuja">' + forma(ancho) + '<div class="cl-burbuja-dibujos">';
    dibujos.forEach(function (k, i) {
      html += '<img src="' + (CL.src ? CL.src(op.ruta || '', k) : (op.ruta || '') + k + '.webp') + '" alt="" style="--i: ' + i + '">';
    });
    html += '</div></div>';
    raiz.innerHTML = html;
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
})();
