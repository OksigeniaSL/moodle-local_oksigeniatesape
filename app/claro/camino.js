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
 * The stones of the path of the Claro, with their names under them, and the branch of the slope and the crest. And of
 * the Library (9 December 2026): the Library itself, its big room, its lantern, and the branch of the cellar and
 * the attic, which are the rooms of «Estantes revueltos» for whoever gets there.
 *
 *   CL.camino.piedra(map, {x, y, signo, nombre, estado: 'hecha'|'ahora'|'luego'|'cerrada', lado});
 *   CL.camino.rama(map, [[x, y], …], {dibuja: true});
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function () {
  'use strict';
  var CL = window.CL = window.CL || {};
  var NS = 'http://www.w3.org/2000/svg';
  var ABRE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true">';

  var SIGNOS = {
    // the nest with the acorn in it (the game's SVG.nest, with its flat rim and dome, read as a hat at this size)
    nido: ABRE + '<path d="M3 12.4c.6 5.6 17.4 5.6 18 0z" fill="currentColor" fill-opacity=".3"/>' +
      '<path d="M9.7 8.6c0 2.7 1 3.8 2.3 4.2 1.3-.4 2.3-1.5 2.3-4.2"/><path d="M9.1 8.8a2.9 2.4 0 0 1 5.8 0z" fill="currentColor"/>' +
      '<path d="M12 5.5v.9"/><ellipse cx="12" cy="12.4" rx="9" ry="2.6"/>' +
      '<path d="M1.8 11l2.6 1.4M22.2 11l-2.6 1.4M6.5 15.1c1.8.7 3.7.8 5.5.2s3.7-.6 5.5.1M5.6 17.6l-1.9 1.6M18.4 17.6l1.9 1.6"/></svg>',
    // the stream: water under the logs of a little bridge
    arroyo: ABRE + '<path d="M3 17c1.5-1.5 3-1.5 4.5 0s3 1.5 4.5 0 3-1.5 4.5 0 3 1.5 4.5 0"/>' +
      '<path d="M3 21c1.5-1.5 3-1.5 4.5 0s3 1.5 4.5 0 3-1.5 4.5 0 3 1.5 4.5 0"/>' +
      '<circle cx="6" cy="10" r="2.6"/><circle cx="12" cy="10" r="2.6"/><circle cx="18" cy="10" r="2.6"/></svg>',
    // the lantern on its post
    linterna: ABRE + '<path d="M12 2v2.5M8.5 4.5h7l-1 2h-5z"/><path d="M8.5 6.5h7l-1 11h-5z"/><path d="M8 20.5h8"/>' +
      '<path d="M12 9.5c1.4 1.4 1.4 3.6 0 5-1.4-1.4-1.4-3.6 0-5z" fill="currentColor" stroke="none"/></svg>',
    // the slope, and the water coming down it
    ladera: ABRE + '<path d="M2 20c5-.5 8-4 11-8.5S18 5 22 4.5"/><path d="M2 20h20"/>' +
      '<path d="M16 8.5c-.8 2 .8 3-.2 5s.6 3 .2 4.5" stroke-width="1.6"/></svg>',
    // the peak, with its snow
    cumbre: ABRE + '<path d="M2 20 9.5 7l3.8 6.2L16 9l6 11z"/><path d="M7.6 10.3 9.5 7l1.9 3.2-1.2-.6-.7.8-.7-.8z" ' +
      'fill="currentColor"/></svg>',
    // the hummingbird at its flower (Sin parar: the meadow)
    colibri: ABRE + '<path d="M3 9.5c2.6-.4 4.4.2 5.6 1.5"/><path d="M8.4 10.6c1.6-2.4 4.6-3.2 6.8-1.4 1.2 1 1.4 2.8.4 4.2' +
      '-1.4 2-4.4 2.6-6.6 1.6"/><path d="M12 9.4c.6-2.6 2.6-4.6 5.2-5.4-1 2.6-2.4 4.4-4.4 5.6" fill="currentColor" ' +
      'fill-opacity=".3"/><path d="M9 15l-3 4.5M18 15.5c1.2 1.2 1.6 2.8 1.2 4.5M18 15.5c-1 .8-1.4 2-1.2 3.4"/></svg>',
    // two trees (Sin parar: the wood)
    bosque: ABRE + '<path d="M7 21v-4M7 17H3l2.5-4H4l3-5 3 5H8.5L11 17z"/><path d="M16.5 21v-5M16.5 16H12l3-5h-1.5l3-6 ' +
      '3 6H18l3 5z"/></svg>',
    // gusts of wind (Sin parar: the wind)
    viento: ABRE + '<path d="M3 9h11a2.5 2.5 0 1 0-2.5-2.5"/><path d="M3 13h15a2.5 2.5 0 1 1-2.5 2.5"/><path d="M3 17h6"/></svg>',
    // the Library: its dome, its door and its two windows, as it stands in the valley
    biblioteca: ABRE + '<path d="M3 20.5h18"/><path d="M5.5 20.5v-8h13v8"/><path d="M6.5 12.5a5.5 5.5 0 0 1 11 0"/>' +
      '<path d="M12 7V4.5"/><path d="M10.2 20.5v-4a1.8 1.8 0 0 1 3.6 0v4"/><path d="M8 15.3v1.7M16 15.3v1.7"/></svg>',
    // the big room: a bookcase with its books
    estantes: ABRE + '<rect x="4.5" y="3" width="15" height="18" rx="1.2"/><path d="M4.5 9.2h15M4.5 15.2h15"/>' +
      '<path d="M7.6 4.6v3.6M10 5.3v2.9M12.6 4.8v3.4M15.2 5.4l1.3 2.8M7.6 10.8v3.4M10.4 11.4v2.8M13.2 10.9v3.3M16 11.6v2.6"/></svg>',
    // the cellar: a low arch and the steps going down into it
    sotano: ABRE + '<path d="M3.5 21V11.5a8.5 8.5 0 0 1 17 0V21"/><path d="M7.5 12.5h3v3h3v3h3V21"/></svg>',
    // the attic: the roof's two slopes and its round window
    atico: ABRE + '<path d="M2.5 19.5 12 4l9.5 15.5z"/><circle cx="12" cy="13.5" r="3"/><path d="M12 10.5v6M9 13.5h6"/></svg>'
  };
  var CANDADO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" ' +
    'stroke-width="2.4" stroke-linecap="round"/><rect x="5.5" y="10.5" width="13" height="10" rx="2.5" fill="currentColor"/></svg>';

  function at(el, x, y) {
    el.style.left = (x / 1920 * 100).toFixed(3) + '%';
    el.style.top = (y / 1080 * 100).toFixed(3) + '%';
    return el;
  }

  CL.camino = {
    SIGNOS: SIGNOS,
    piedra: function (mapa, op) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pl-marca pl-piedra ' + (op.estado === 'cerrada' ? 'luego cerrada' : op.estado);
      b.innerHTML = (SIGNOS[op.signo] || '') + (op.estado === 'cerrada' ? '<span class="cl-candado">' + CANDADO + '</span>' : '');
      b.setAttribute('aria-label', op.nombre + (op.estadoTexto ? ', ' + op.estadoTexto : ''));
      if (op.estado === 'cerrada') {
        b.setAttribute('aria-disabled', 'true');
      }
      mapa.appendChild(at(b, op.x, op.y));
      var n = document.createElement('span');
      n.className = 'pl-marca cl-rotulo ' + op.estado;
      n.textContent = op.nombre;
      n.setAttribute('aria-hidden', 'true');
      // under the stone: its radius (5 % of the master's width, 96 px) and a little air
      if (op.lado === 'izq') {
        n.classList.add('izq');
        mapa.appendChild(at(n, op.x - 58, op.y));
      } else {
        mapa.appendChild(at(n, op.x, op.y + 56));
      }
      return b;
    },
    rama: function (mapa, puntos, op) {
      op = op || {};
      var s = document.createElementNS(NS, 'svg');
      s.setAttribute('class', 'cl-rama' + (op.dibuja ? ' dibuja' : ''));
      s.setAttribute('viewBox', '0 0 1920 1080');
      s.setAttribute('preserveAspectRatio', 'none');
      s.setAttribute('aria-hidden', 'true');
      // a smooth line through the points
      var d = 'M' + puntos[0][0] + ' ' + puntos[0][1];
      for (var i = 1; i < puntos.length; i++) {
        var a = puntos[i - 1], b = puntos[i];
        var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        d += ' Q' + a[0] + ' ' + a[1] + ' ' + mx + ' ' + my;
      }
      d += ' T' + puntos[puntos.length - 1][0] + ' ' + puntos[puntos.length - 1][1];
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d);
      s.appendChild(p);
      mapa.appendChild(s);
      return s;
    }
  };
})();
