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
 * the attic, which are the rooms of «Estantes revueltos» for whoever gets there. And (10 December 2026) the names on
 * any side of the stone, and the place done folded into one stone, that unfolds when touched; the signs of the cave
 * and the tangle of the Bosque; and the signs of the Jardín: the milkweed with its caterpillar, the wasp, the swapped
 * leaves and the greenhouse of the Jardín folded; and the signs of the Lago: the pond with a fish leaping out of it, the
 * reeds and the bottom of the lake; and of the Torre: the birch with its moth, the soot, the two trunks and the Torre
 * folded, and the creature's five verbs for the stones of the duel on its roof (CL.verbos, verbos.js).
 *
 *   CL.camino.piedra(map, {x, y, signo, nombre, demas (the words of a place of more), estado: 'hecha'|'ahora'|'luego'|'cerrada',
 *     lado: ''|'abajo'|'izq'|'der'|'arriba'});   // '' and 'abajo', the name under the stone
 *   CL.camino.rama(map, [[x, y], …], {dibuja: true});
 *   CL.camino.lugar(map, {x, y, signo, nombre, lado, pendiente});   a place done, folded into one stone
 *   CL.camino.despliega(map, [elements], [x, y]);  CL.camino.pliega(map, [elements], [x, y]).then(…);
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
    // the Claro as a whole place, folded: the oak, its round crown over its trunk
    claro: ABRE + '<path d="M8.2 15.5a4.3 4.3 0 0 1-2.6-7.7A5.2 5.2 0 0 1 12 3.5a5.2 5.2 0 0 1 6.4 4.3 4.3 4.3 0 0 1-2.6 7.7z" ' +
      'fill="currentColor" fill-opacity=".3"/><path d="M12 21v-6.5M12 17.5l-2.6-2.4M12 16.6l2.2-1.6M7.5 21h9"/></svg>',
    // the Library: its dome, its door and its two windows, as it stands in the valley
    biblioteca: ABRE + '<path d="M3 20.5h18"/><path d="M5.5 20.5v-8h13v8"/><path d="M6.5 12.5a5.5 5.5 0 0 1 11 0"/>' +
      '<path d="M12 7V4.5"/><path d="M10.2 20.5v-4a1.8 1.8 0 0 1 3.6 0v4"/><path d="M8 15.3v1.7M16 15.3v1.7"/></svg>',
    // the Bosque as a whole place, folded: its tall pine under the moon (the two trees are the wood of a step)
    pinar: ABRE + '<path d="M2.5 21h19"/><path d="M14 3.5 10.3 9h1.5l-3.5 5h1.6l-3.6 4.5h15.4L18.1 14h1.6l-3.5-5h1.5z" ' +
      'fill="currentColor" fill-opacity=".3"/><path d="M14 18.5V21"/>' +
      '<path d="M6.6 3a3.3 3.3 0 1 0 2.6 5.5A2.7 2.7 0 0 1 6.6 3z" fill="currentColor"/></svg>',
    // the Jardín as a whole place, folded: its greenhouse a little from the side, as it stands in the valley, its gable
    // and its long side of glass, with a sprout inside (from the front, with its frames, it read as a temple)
    jardin: ABRE + '<path d="M2.5 20.5h19"/><path d="M3.5 20.5v-8.2L8 7.4l4.5 4.9v8.2z" fill="currentColor" fill-opacity=".3"/>' +
      '<path d="M12.5 12.3 8 7.4h10l3 4.9v8.2h-8.5" fill="currentColor" fill-opacity=".15"/>' +
      '<path d="M15 7.4l3 4.9M12.5 12.3H21M16.8 12.3v8.2" stroke-width="1"/><path d="M8 20.5v-3.6" stroke-width="1.7"/>' +
      '<path d="M8 17.2c-.2-1.6-1.3-2.6-3-2.6.2 1.6 1.3 2.6 3 2.6zM8 17.2c.2-1.6 1.3-2.6 3-2.6-.2 1.6-1.3 2.6-3 2.6z" ' +
      'fill="currentColor" stroke-width="1"/></svg>',
    // the Lago as a whole place, folded: its pier over the water, with its lamppost and the lantern hanging from its arm
    lago: ABRE + '<path d="M3 17.5c1.5-1.3 3-1.3 4.5 0s3 1.3 4.5 0 3-1.3 4.5 0 3 1.3 4.5 0"/>' +
      '<path d="M3 21c1.5-1.3 3-1.3 4.5 0s3 1.3 4.5 0 3-1.3 4.5 0 3 1.3 4.5 0"/>' +
      '<path d="M3.5 10.5h13M6 10.5v4.5M10.5 10.5v4.5M15 10.5v4.5"/>' +
      '<path d="M19.5 14.5V4.5h-3.2v1.2"/><path d="M15.3 5.7h2l-.3 2.6h-1.4z" fill="currentColor"/></svg>',
    // the big room: a bookcase with its books
    estantes: ABRE + '<rect x="4.5" y="3" width="15" height="18" rx="1.2"/><path d="M4.5 9.2h15M4.5 15.2h15"/>' +
      '<path d="M7.6 4.6v3.6M10 5.3v2.9M12.6 4.8v3.4M15.2 5.4l1.3 2.8M7.6 10.8v3.4M10.4 11.4v2.8M13.2 10.9v3.3M16 11.6v2.6"/></svg>',
    // the cellar: a low arch and the steps going down into it
    sotano: ABRE + '<path d="M3.5 21V11.5a8.5 8.5 0 0 1 17 0V21"/><path d="M7.5 12.5h3v3h3v3h3V21"/></svg>',
    // the attic: the roof's two slopes and its round window
    atico: ABRE + '<path d="M2.5 19.5 12 4l9.5 15.5z"/><circle cx="12" cy="13.5" r="3"/><path d="M12 10.5v6M9 13.5h6"/></svg>',
    // the cave of the Bosque: a crag with its cracks, and the mouth at its foot, rough and dark, with no moon inside
    cueva: ABRE + '<path d="M2 20.5h20"/><path d="M3 20.5 4.4 14.2l2.8-3.6.8-3.2 3.2-2.2 2.6 1 2.4-1.4 2.6 2.8.6 3.4 2 2.4.6 7.1"/>' +
      '<path d="M6.8 20.5c.4-3.6 1.8-6 3.8-6.6l1.2 1.2 1.3-.9c1.7.9 2.8 3.4 3 6.3z" fill="currentColor" fill-opacity=".35"/>' +
      '<path d="M15 8.6l-1.2 2.4 1.4 1.2M18.4 13.4l-1.6.8"/></svg>',
    // the tangle: the Embrollo's ball of wool, and its thread loose on the ground in a loop
    marana: ABRE + '<circle cx="12" cy="9" r="6.2" fill="currentColor" fill-opacity=".3"/>' +
      '<path d="M6.4 6.4c4 .2 8 3 10 7.2M8.8 3.6c3.4 1 6.8 3.6 9 7M6 11.6c1-3.8 3.6-7 6.8-8.6"/>' +
      '<path d="M7.6 13.4c-2.4 1.6-4.6 3.8-3.6 5.6 1 1.8 4 1 4.2-1 .2-1.8-2.2-2.2-2.8-.2-.6 2.4 2.4 3.4 6 3l10-.9"/></svg>',
    // the milkweed of «Cinco mudas»: its stem with its ball of flowers and a leaf, and the monarch's striped caterpillar
    // climbing beside it, with its two horns
    algodoncillo: ABRE + '<path d="M7.5 21.5V7.6"/><path d="M7.5 7.6 5 5.8M7.5 7.6V4.6M7.5 7.6 10 5.8" stroke-width="1.3"/>' +
      '<circle cx="4.7" cy="5.3" r="1.5" fill="currentColor" stroke="none"/>' +
      '<circle cx="7.5" cy="3.8" r="1.5" fill="currentColor" stroke="none"/>' +
      '<circle cx="10.3" cy="5.3" r="1.5" fill="currentColor" stroke="none"/>' +
      '<path d="M7.5 15c-2.4-.1-4.2-1.3-4.8-3.3 2.2-.4 4 .7 4.8 3.3z" fill="currentColor" fill-opacity=".3" stroke-width="1.6"/>' +
      '<path d="M12.6 21c2.4-.6 3.8-2.4 4.2-4.6.4-2.2 1.6-3.8 3.6-4.6" stroke-width="3.8" stroke-dasharray="1.2 1.7"/>' +
      '<path d="M20.6 11.6l1.2-2.2M20.4 11.4l-1.2-2" stroke-width="1.2"/></svg>',
    // the wasps: a wasp from above, slim, its head and feelers, the thorax, the thin waist, the long body with three
    // stripes to its sting, and its two narrow wings laid back (from the side, round, it read as a bee)
    avispas: ABRE + '<circle cx="12" cy="3.9" r="1.7" fill="currentColor" stroke="none"/>' +
      '<path d="M11.1 2.6 9.6 1M12.9 2.6 14.4 1" stroke-width="1.1"/>' +
      '<ellipse cx="12" cy="7.4" rx="1.8" ry="1.9" fill="currentColor" fill-opacity=".45" stroke-width="1.5"/>' +
      '<path d="M12 9.3v1.5" stroke-width="1.3"/><path d="M12 10.9c2 0 3 2 3 4.4 0 2.6-1.2 4.6-3 6.4-1.8-1.8-3-3.8-3-6.4 ' +
      '0-2.4 1-4.4 3-4.4z" fill="currentColor" fill-opacity=".3" stroke-width="1.5"/>' +
      '<path d="M9.4 14.2h5.2M9.4 17h5.2M10.2 19.6h3.6" stroke-width="1.5"/><path d="M12 21.8v1.6" stroke-width="1.2"/>' +
      '<path d="M10.4 7.6c-2.8.4-5.2 2.4-6 5 2.6.2 4.8-1.8 6-5zM13.6 7.6c2.8.4 5.2 2.4 6 5-2.6.2-4.8-1.8-6-5z" ' +
      'stroke-width="1.4"/></svg>',
    // the swapped leaves: the milkweed's long leaf and the broad leaf of another plant, and over them the arrow of the
    // swap, one way and the other
    hojas: ABRE + '<path d="M6 22c-2.6-2.8-3.2-8.2 0-12.6 3.2 4.4 2.6 9.8 0 12.6z" fill="currentColor" fill-opacity=".3"/>' +
      '<path d="M6 22v-8" stroke-width="1.2"/>' +
      '<path d="M17.6 22c-3-.4-5-2.8-4.6-5.8.4-2.8 2.2-5 4.6-6.4 2.4 1.4 4.2 3.6 4.6 6.4.4 3-1.6 5.4-4.6 5.8z" ' +
      'fill="currentColor" fill-opacity=".3"/><path d="M17.6 22v-8.6" stroke-width="1.2"/>' +
      '<path d="M5.4 6.6c3.4-4.2 9.4-4.2 12.8 0"/><path d="M5.4 6.6l-.2-3M5.4 6.6l2.8-1M18.2 6.6l.2-3M18.2 6.6l-2.8-1"/></svg>',
    // the pond of «Eslabón»: the pool a little from above, and a fish leaping out of it, level, with its forked tail and
    // its trail of drops (the lily pad on the water read as an eye)
    charca: ABRE + '<ellipse cx="11" cy="17.6" rx="9" ry="4.4" fill="currentColor" fill-opacity=".3"/>' +
      '<path d="M5 14.8c.4-3 2-5.2 4.6-6.4" stroke-width="1.3" stroke-dasharray="1 1.8"/>' +
      '<path d="M13.4 8.2c2-1.8 5-1.9 7.4.1-2.2 2-5.4 2.1-7.4-.1z" fill="currentColor" stroke-width="1.4"/>' +
      '<path d="M13.6 8.2 10.6 6v4.4z" fill="currentColor" stroke-width="1.2"/></svg>',
    // the reeds: three cattails on the water, their brown heads and two long leaves
    carrizal: ABRE + '<path d="M3 21.2c1.6-.9 3.2-.9 4.8 0s3.2.9 4.8 0 3.2-.9 4.8 0 2.4.6 3.6.3" stroke-width="1.5"/>' +
      '<path d="M7 20V12.6M12 20V9.6M17 20v-6.4" stroke-width="1.4"/>' +
      '<rect x="5.6" y="7.4" width="2.8" height="5.6" rx="1.4" fill="currentColor"/>' +
      '<rect x="10.6" y="4.4" width="2.8" height="5.6" rx="1.4" fill="currentColor"/>' +
      '<rect x="15.6" y="8.6" width="2.8" height="5.4" rx="1.4" fill="currentColor"/>' +
      '<path d="M7 7.4V5.4M12 4.4V2.4M17 8.6V6.8" stroke-width="1.2"/>' +
      '<path d="M9.4 20c-.2-3.6.8-6.4 2.4-8.6M14.8 20c.6-3 2.2-5 4.6-6.2" stroke-width="1.2"/></svg>',
    // the bottom of the lake: the water's top, a dotted arrow down, and the mud with an earthworm in it
    fondo: ABRE + '<path d="M2.5 4.6c1.6-1.2 3.2-1.2 4.8 0s3.2 1.2 4.8 0 3.2-1.2 4.8 0 3.2 1.2 4.8 0" stroke-width="1.6"/>' +
      '<path d="M12 7.6v6" stroke-width="1.6" stroke-dasharray="1.2 2"/><path d="M9.6 12.2 12 14.6l2.4-2.4" stroke-width="1.6"/>' +
      '<path d="M2.5 21.5c2.2-3.4 5.4-4.8 9.5-4.8s7.3 1.4 9.5 4.8z" fill="currentColor" fill-opacity=".3"/>' +
      '<path d="M7.6 19.6c1-.9 2-.9 3 0s2 .9 3 0 1.6-.7 2.4-.2" stroke-width="1.8"/></svg>',
    // the birch of «Ojo de pájaro»: a piece of its pale bark with its black dashes (with an outline it read as a
    // ladder) and a big dark moth at rest on it, its wings spread and its feelers up
    abedul: ABRE + '<path d="M6.5 2h11v20h-11z" fill="currentColor" fill-opacity=".22" stroke="none"/>' +
      '<path d="M6.5 4.4h3v1.3h-3zM14 6.6h3.5v1.3H14zM6.5 18.4h2.6v1.3H6.5zM13.6 19.6h3.9v1.3h-3.9z" ' +
      'fill="currentColor" stroke="none"/>' +
      '<path d="M11.40 10.20C8.40 9.20 4.20 9.60 2.40 11.80C4.60 13.40 8.20 13.80 11.40 13.00ZM12.60 10.20C15.60 ' +
      '9.20 19.80 9.60 21.60 11.80C19.40 13.40 15.80 13.80 12.60 13.00ZM11.40 13.20C9.00 13.80 6.40 15.40 5.80 ' +
      '17.20C8.00 17.60 10.40 16.40 11.60 14.80ZM12.60 13.20C15.00 13.80 17.60 15.40 18.20 17.20C16.00 17.60 13.60 ' +
      '16.40 12.40 14.80Z" fill="currentColor" stroke-width="1.10"/><path d="M12 9.60v6.40" stroke-width="1.80"/>' +
      '<path d="M11.60 9.60l-1.80 -2.40M12.40 9.60l1.80 -2.40" stroke-width="1.10"/></svg>',
    // the soot: a tall chimney, its smoke going off to the side in puffs that grow, and its specks coming down
    hollin: ABRE + '<path d="M3 21.5h18"/><path d="M5.4 21.5V11.6h3.6v9.9" fill="currentColor" fill-opacity=".3"/>' +
      '<circle cx="7.6" cy="8.8" r="1.7" fill="currentColor" stroke="none"/>' +
      '<circle cx="10.6" cy="6.6" r="2.3" fill="currentColor" stroke="none"/>' +
      '<circle cx="15" cy="4.8" r="2.9" fill="currentColor" stroke="none"/>' +
      '<circle cx="13.4" cy="11" r="1" fill="currentColor" stroke="none"/>' +
      '<circle cx="17.2" cy="10.6" r="1" fill="currentColor" stroke="none"/>' +
      '<circle cx="15.6" cy="14.6" r="1" fill="currentColor" stroke="none"/>' +
      '<circle cx="19.4" cy="14.2" r="1" fill="currentColor" stroke="none"/>' +
      '<circle cx="17.6" cy="18" r="1" fill="currentColor" stroke="none"/></svg>',
    // the two trunks: a pale one with a dark moth, and a black one with a pale moth cut out of the black
    troncos: ABRE + '<path d="M2.5 2h8v20h-8z" fill="currentColor" fill-opacity=".22" stroke="none"/>' +
      '<path d="M2.5 4.4h2.4v1.2H2.5zM8 18.6h2.5v1.2H8z" fill="currentColor" stroke="none"/>' +
      '<path d="M6.26 11.04C5.06 10.64 3.38 10.80 2.66 11.68C3.54 12.32 4.98 12.48 6.26 12.16ZM6.74 11.04C7.94 ' +
      '10.64 9.62 10.80 10.34 11.68C9.46 12.32 8.02 12.48 6.74 12.16ZM6.26 12.24C5.30 12.48 4.26 13.12 4.02 ' +
      '13.84C4.90 14.00 5.86 13.52 6.34 12.88ZM6.74 12.24C7.70 12.48 8.74 13.12 8.98 13.84C8.10 14.00 7.14 13.52 ' +
      '6.66 12.88Z" fill="currentColor" stroke-width="0.77"/><path d="M6.5 10.80v2.56" stroke-width="0.72"/>' +
      '<path d="M6.34 10.80l-0.72 -0.96M6.66 10.80l0.72 -0.96" stroke-width="0.77"/>' +
      '<path d="M13.5 2h8v20h-8zM17.26 11.04C16.06 10.64 14.38 10.80 13.66 11.68C14.54 12.32 15.98 12.48 17.26 ' +
      '12.16ZM17.74 11.04C18.94 10.64 20.62 10.80 21.34 11.68C20.46 12.32 19.02 12.48 17.74 12.16ZM17.26 ' +
      '12.24C16.30 12.48 15.26 13.12 15.02 13.84C15.90 14.00 16.86 13.52 17.34 12.88ZM17.74 12.24C18.70 12.48 ' +
      '19.74 13.12 19.98 13.84C19.10 14.00 18.14 13.52 17.66 12.88Z" fill="currentColor" fill-rule="evenodd" ' +
      'stroke="none"/></svg>',
    // the Torre as a whole place, folded: the tower with its battlements, its door and a slit window
    torre: ABRE + '<path d="M3.5 21.5h17"/><path d="M7 21.5V8.5h10v13" fill="currentColor" fill-opacity=".3"/>' +
      '<path d="M6 8.5V4h2.5v2h2V4h3v2h2V4H18v4.5z" fill="currentColor" fill-opacity=".3"/>' +
      '<path d="M10.2 21.5v-3.4a1.8 1.8 0 0 1 3.6 0v3.4" fill="currentColor"/>' +
      '<path d="M12 11.2v2.6" stroke-width="1.8"/></svg>',
    // the verbs of the creature, for the five stones of the duel on the Tower's roof: sniff, its nose as the game
    // draws it by the sniff button (app/climb.js), with a wisp of smell
    nariz: ABRE + '<path d="M9.4 3c0 4.5-1.5 7.5-3.4 9.8-1.5 2-.4 4.5 2.1 4.2M14.6 3c0 4.5 1.5 7.5 3.4 9.8 1.5 2 .4 4.5-2.1 ' +
      '4.2"/><path d="M10.1 16.5c1 1.1 2.8 1.1 3.8 0"/>' +
      '<circle cx="9.2" cy="15.2" r="1" fill="currentColor" stroke="none"/>' +
      '<circle cx="14.8" cy="15.2" r="1" fill="currentColor" stroke="none"/>' +
      '<path d="M8 21.6c1-.8 2-.8 3 0s2 .8 3 0 2-.8 3 0" stroke-width="1.5"/></svg>',
    // look closer: a magnifier, its glass lit
    lupa: ABRE + '<circle cx="10" cy="10" r="6.5" fill="currentColor" fill-opacity=".22"/>' +
      '<path d="M7 8.4a3.4 3.4 0 0 1 3-2.2" stroke-width="1.5"/><path d="M14.8 14.8l6.2 6.2" stroke-width="3.4"/>' +
      '</svg>',
    // track: a paw print, its pad and four toes
    huella: ABRE + '<path d="M12 21c-3.6 0-5.6-2-5.2-4.4.4-2.6 2.8-4.6 5.2-4.6s4.8 2 5.2 4.6c.4 2.4-1.6 4.4-5.2 4.4z" ' +
      'fill="currentColor"/>' +
      '<ellipse cx="5" cy="10.6" rx="1.9" ry="2.5" fill="currentColor" stroke="none" transform="rotate(-20 5 ' +
      '10.6)"/>' +
      '<ellipse cx="9.2" cy="6.2" rx="2" ry="2.7" fill="currentColor" stroke="none" transform="rotate(-8 9.2 ' +
      '6.2)"/>' +
      '<ellipse cx="14.8" cy="6.2" rx="2" ry="2.7" fill="currentColor" stroke="none" transform="rotate(8 14.8 ' +
      '6.2)"/>' +
      '<ellipse cx="19" cy="10.6" rx="1.9" ry="2.5" fill="currentColor" stroke="none" transform="rotate(20 19 ' +
      '10.6)"/></svg>',
    // light: a glow with its rays
    luz: ABRE + '<circle cx="12" cy="12" r="4.4" fill="currentColor" fill-opacity=".45"/>' +
      '<path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 ' +
      '16.6l-2.1 2.1"/></svg>',
    // call: a mouth that calls and its waves going out
    onda: ABRE + '<circle cx="5" cy="12" r="2" fill="currentColor"/><path d="M9 8.6a5 5 0 0 1 0 6.8"/>' +
      '<path d="M12.6 5.6a9.2 9.2 0 0 1 0 12.8"/><path d="M16.4 2.8a13.4 13.4 0 0 1 0 18.4"/></svg>'
  };
  var CANDADO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" ' +
    'stroke-width="2.4" stroke-linecap="round"/><rect x="5.5" y="10.5" width="13" height="10" rx="2.5" fill="currentColor"/></svg>';

  function at(el, x, y) {
    el.style.left = (x / 1920 * 100).toFixed(3) + '%';
    el.style.top = (y / 1080 * 100).toFixed(3) + '%';
    return el;
  }

  // The sound of the stones folding into their place's stone or coming out of it, from the art packs (each starts with
  // its animation); without the packs or the sound, nothing.
  function suena(name) {
    var T = window.Tesape;
    if (T && T.fx && T.fx.sound) {
      T.fx.sound(name);
    }
  }

  // Less movement: the player's choice or the system's.
  function quieto() {
    return document.documentElement.getAttribute('data-movimiento') === 'menos' ||
      document.body.classList.contains('menos') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  // A branch of dots (rama), which only fades in and out.
  function esRama(el) {
    return el.tagName.toLowerCase() === 'svg';
  }

  // From where a stone or a name of the map is to a point of the master, in pixels of the page.
  function hasta(mapa, el, xy) {
    var w = mapa.offsetWidth, h = mapa.offsetHeight;
    return [Math.round(xy[0] / 1920 * w - parseFloat(el.style.left) / 100 * w),
      Math.round(xy[1] / 1080 * h - parseFloat(el.style.top) / 100 * h)];
  }

  /*
   * The lilac thread of the Embrollo's escape (escapadas.md, §3): a strand of his wool coming out of the stone of the
   * place where he is loose today, which now and then is tugged, as if someone pulled from the other end. Out of the
   * stone on the side where its name is not and where it touches no other name, stone or lantern of the map; still with
   * less movement. Sizes in hundredths of the stone: it grows and shrinks with the map.
   */
  var HILO = {
    // the strand, from the stone's edge (50) outwards, waving; and pulled almost straight
    suelto: 'M47 0C70 -16 88 12 110 2S144 -12 160 -3',
    tirante: 'M47 0C70 -6 90 6 112 1S146 -4 166 -1',
    // the frayed end, two short fibres
    punta: 'M160 -3l9 -7M160 -3l10 2',
    // the directions it tries, in degrees (0 to the right, 90 down), first those away from the name
    lados: {'': [-45, -135, 0, 180, -90, 45, 135], izq: [0, -45, 45, -90, 90, -135, 135], der: [180, -135, 135, -90, 90, -45, 45],
      arriba: [45, 135, 0, 180, 90, -45, -135]}
  };

  // The thread's box on the page at an angle: from the stone's edge to its end, a little wider for its waves.
  function cajaHilo(piedra, angulo) {
    var r = piedra.getBoundingClientRect(), cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2, d = r.width / 100;
    var a = angulo * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), ancho = 18 * d;
    var p0 = [cx + ux * 47 * d, cy + uy * 47 * d], p1 = [cx + ux * 172 * d, cy + uy * 172 * d];
    return {x0: Math.min(p0[0], p1[0]) - ancho, y0: Math.min(p0[1], p1[1]) - ancho, x1: Math.max(p0[0], p1[0]) + ancho,
      y1: Math.max(p0[1], p1[1]) + ancho};
  }

  // The first direction, in the order of the name's side, whose thread touches nothing else of the map and stays in the
  // window; the first one if none is free.
  function ladoLibre(piedra) {
    var nombre = piedra.nextSibling && piedra.nextSibling.classList && piedra.nextSibling.classList.contains('cl-rotulo') ?
      piedra.nextSibling : null;
    var lado = nombre ? ['izq', 'der', 'arriba'].filter(function (k) {
      return nombre.classList.contains(k);
    })[0] || '' : '';
    var otros = [].slice.call((piedra.parentNode || document).querySelectorAll('.pl-marca')).filter(function (el) {
      return el !== piedra && el !== nombre && !piedra.contains(el);
    }).map(function (el) {
      return el.getBoundingClientRect();
    }).filter(function (b) {
      return b.width && b.height;
    });
    var probar = HILO.lados[lado];
    for (var i = 0; i < probar.length; i++) {
      var c = cajaHilo(piedra, probar[i]);
      var libre = c.x0 >= 0 && c.y0 >= 0 && c.x1 <= innerWidth && c.y1 <= innerHeight && !otros.some(function (b) {
        return c.x0 < b.right && b.left < c.x1 && c.y0 < b.bottom && b.top < c.y1;
      });
      if (libre) {
        return probar[i];
      }
    }
    return probar[0];
  }

  // Where it goes again when the window changes (the names keep their size; the map does not).
  var conHilo = [];
  window.addEventListener('resize', function () {
    conHilo = conHilo.filter(function (p) {
      return p.isConnected && p.querySelector('.cl-hilo');
    });
    conHilo.forEach(function (p) {
      if (!p.dataset.hiloFijo) {
        p.querySelector('.cl-hilo').style.setProperty('--angulo', ladoLibre(p) + 'deg');
      }
    });
  });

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
      // a place of more (op.demas, its words): said under its name, so nobody thinks the path waits for it
      if (op.demas) {
        b.classList.add('cl-demas');
        var tag = document.createElement('small');
        tag.className = 'cl-demas-tag';
        tag.textContent = op.demas;
        n.appendChild(tag);
        b.setAttribute('aria-label', b.getAttribute('aria-label') + '. ' + op.demas);
      }
      // under the stone by default: its radius (5 % of the master's width, 96 px) and a little air; or on its left, on
      // its right or over it, where the stone is near the foot of the painting (what a short window cuts) or near another
      if (op.lado === 'izq') {
        n.classList.add('izq');
        mapa.appendChild(at(n, op.x - 58, op.y));
      } else if (op.lado === 'der') {
        n.classList.add('der');
        mapa.appendChild(at(n, op.x + 58, op.y));
      } else if (op.lado === 'arriba') {
        n.classList.add('arriba');
        mapa.appendChild(at(n, op.x, op.y - 64));
      } else {
        mapa.appendChild(at(n, op.x, op.y + 56));
      }
      return b;
    },
    // The lilac thread on a stone, unfolded or folded, the day the Embrollo is loose in its place (on), or taken away
    // (off): its name for whoever does not see it says it too (op.texto, «Algo se mueve aquí.»). op.angulo fixes its
    // direction; by default it finds a free one.
    hilo: function (piedra, on, op) {
      op = op || {};
      var viejo = piedra.querySelector('.cl-hilo');
      if (viejo) {
        piedra.removeChild(viejo);
      }
      if (piedra.dataset.etiqueta !== undefined) {
        piedra.setAttribute('aria-label', piedra.dataset.etiqueta);
        delete piedra.dataset.etiqueta;
      }
      piedra.classList.toggle('cl-con-hilo', !!on);
      if (!on) {
        return null;
      }
      if (op.texto) {
        var base = piedra.getAttribute('aria-label') || '';
        piedra.dataset.etiqueta = base;
        piedra.setAttribute('aria-label', base.replace(/[.\s]*$/, '') + '. ' + op.texto);
      }
      var NS = 'http://www.w3.org/2000/svg';
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'cl-hilo');
      svg.setAttribute('viewBox', '-180 -180 360 360');
      svg.setAttribute('aria-hidden', 'true');
      var g = document.createElementNS(NS, 'g');
      var hebra = document.createElementNS(NS, 'path');
      hebra.setAttribute('class', 'cl-hilo-hebra');
      hebra.setAttribute('d', HILO.suelto);
      var fibra = document.createElementNS(NS, 'path');
      fibra.setAttribute('class', 'cl-hilo-fibra');
      fibra.setAttribute('d', HILO.suelto);
      var punta = document.createElementNS(NS, 'path');
      punta.setAttribute('class', 'cl-hilo-punta');
      punta.setAttribute('d', HILO.punta);
      if (!quieto()) {
        // now and then a tug: pulled almost straight, quickly, and let go slowly
        [hebra, fibra].forEach(function (p) {
          var an = document.createElementNS(NS, 'animate');
          an.setAttribute('attributeName', 'd');
          an.setAttribute('values', HILO.suelto + ';' + HILO.suelto + ';' + HILO.tirante + ';' + HILO.suelto);
          an.setAttribute('keyTimes', '0;.62;.7;1');
          an.setAttribute('calcMode', 'spline');
          an.setAttribute('keySplines', '0 0 1 1;.3 0 .6 1;.2 .6 .4 1');
          an.setAttribute('dur', '3.2s');
          an.setAttribute('repeatCount', 'indefinite');
          p.appendChild(an);
        });
      }
      g.appendChild(hebra);
      g.appendChild(fibra);
      g.appendChild(punta);
      svg.appendChild(g);
      piedra.appendChild(svg);
      if (op.angulo !== undefined) {
        piedra.dataset.hiloFijo = '1';
      } else {
        delete piedra.dataset.hiloFijo;
      }
      svg.style.setProperty('--angulo', (op.angulo !== undefined ? op.angulo : ladoLibre(piedra)) + 'deg');
      if (conHilo.indexOf(piedra) < 0) {
        conHilo.push(piedra);
      }
      return svg;
    },
    // A place already done, folded into one stone: its sign, its name, a double ring that says it holds several stones,
    // and a little light when something of it is still open to play. Touched, the game unfolds it (despliega).
    lugar: function (mapa, op) {
      var b = CL.camino.piedra(mapa, {x: op.x, y: op.y, signo: op.signo, nombre: op.nombre, estado: 'hecha', lado: op.lado,
        estadoTexto: op.estadoTexto});
      b.classList.add('cl-lugar');
      b.setAttribute('aria-expanded', 'false');
      b.nextSibling.classList.add('cl-lugar-nombre');
      if (op.pendiente) {
        var luz = document.createElement('span');
        luz.className = 'cl-pendiente';
        b.appendChild(luz);
      }
      return b;
    },
    // The stones of a place (and their names) coming out of its folded stone to their places, one after another, and
    // then its branches lighting up; with less movement, at once.
    despliega: function (mapa, cosas, desde) {
      suena('camino.despliega');
      if (!quieto()) {
        var piedras = cosas.filter(function (el) {
          return !esRama(el);
        });
        cosas.filter(esRama).forEach(function (el) {
          el.animate([{opacity: 0}, {opacity: 1}], {duration: 400, delay: 250 + Math.min(piedras.length, 12) * 35,
            fill: 'backwards'});
        });
        piedras.forEach(function (el, i) {
          var d = hasta(mapa, el, desde);
          var base = getComputedStyle(el).transform;
          base = base === 'none' ? '' : base;
          el.animate([{transform: 'translate(' + d[0] + 'px, ' + d[1] + 'px) ' + base + ' scale(.3)', opacity: 0},
            {transform: base || 'none', opacity: 1}], {duration: 420, delay: Math.min(i, 12) * 35,
            easing: 'cubic-bezier(.2, 1.3, .4, 1)', fill: 'backwards'});
        });
      }
    },
    // And back into it: the promise ends when they are in (the game draws the folded stone then).
    pliega: function (mapa, cosas, hacia) {
      if (cosas.length) {
        suena('camino.pliega');
      }
      if (quieto() || !cosas.length) {
        return Promise.resolve();
      }
      return Promise.all(cosas.map(function (el, i) {
        if (esRama(el)) {
          var r = el.animate([{opacity: 1}, {opacity: 0}], {duration: 160, fill: 'forwards'});
          return new Promise(function (ok) {
            r.onfinish = ok;
          });
        }
        var d = hasta(mapa, el, hacia);
        var base = getComputedStyle(el).transform;
        base = base === 'none' ? '' : base;
        var a = el.animate([{transform: base || 'none', opacity: 1},
          {transform: 'translate(' + d[0] + 'px, ' + d[1] + 'px) ' + base + ' scale(.3)', opacity: 0}],
          {duration: 300, delay: Math.min(i, 12) * 20, easing: 'ease-in', fill: 'forwards'});
        return new Promise(function (ok) {
          a.onfinish = ok;
        });
      }));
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
