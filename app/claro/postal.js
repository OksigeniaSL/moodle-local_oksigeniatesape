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
 * The postcard for home, of the Claro and of the Library: the facts the child can choose (by where they are won), each
 * with its title, its sentence and its pencil drawing, and the cards to choose one. Each place has its words, its
 * experiment and its photo: the Claro's, the creature sniffing the acorn by the first lantern; the Library's
 * (biblioteca.md 2.9, 9 December 2026), the creature looking closer at a beetle by the second one. A drawing still on
 * its way leaves its gap empty, never a broken picture.
 *
 *   CL.postal.datos                                    the facts
 *   CL.postal.elegir(place, won, ruta, onChoose)       the choice: big cards with their drawing
 *   CL.postal.pinta(canvas, op) -> Promise             the postcard drawn on a canvas (op.lugar: 'claro'|'biblioteca'|'prado'|'bosque'|'jardin'|'lago')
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
      dibujos: ['ladera']},
    // The Library's (biblioteca.md, 2.9): the big room, the second bet, the cellar, the attic and the three secrets.
    murcielago: {titulo: 'El murciélago es un mamífero', dibujos: ['murcielago'],
      dato: 'el murciélago es un mamífero: tiene pelo y cría a sus hijos con leche'},
    ballena: {titulo: 'Pariente de la ballena', dato: 'el murciélago es más pariente de la ballena que del búho',
      dibujos: ['murcielago', 'ballena']},
    sotano: {titulo: 'Casi todos, sin huesos', dato: 'de cada cien especies de animales, unas 97 no tienen huesos',
      dibujos: ['sin-huesos']},
    atico: {titulo: 'Un escarabajo de cada cuatro', dato: 'uno de cada cuatro animales con nombre es un escarabajo',
      dibujos: ['escarabajo']},
    cochinilla: {titulo: 'La cochinilla y el cangrejo', dibujos: ['cochinilla'],
      dato: 'las cochinillas de la humedad son parientes de los cangrejos y respiran con branquias'},
    caballito: {titulo: 'El caballito de mar', dato: 'el caballito de mar es un pez, y sus crías las lleva el padre',
      dibujos: ['caballito']},
    moho: {titulo: 'El moho no es una planta', dato: 'los hongos son más parientes de los animales que de las plantas',
      dibujos: ['moho']},
    // The Bosque's (bosque-sesion.md, 2.9): the wood, the second bet, the cave, the duel, the four secrets and the
    // owl's pellet.
    eco: {titulo: 'El grito del murciélago', dibujos: ['murcielago'],
      dato: 'un murciélago, al acercarse a su presa, grita hasta 200 veces por segundo'},
    orejas: {titulo: 'Caza con las orejas', dato: 'el murciélago caza con las orejas: oye el eco de sus gritos',
      dibujos: ['oreja']},
    cueva: {titulo: 'Polillas que oyen', dato: 'muchas polillas oyen el grito del murciélago y se dejan caer',
      dibujos: ['polilla']},
    cigarra: {titulo: 'La piel de la cigarra', dato: 'la cigarra deja su piel dura entera al crecer', dibujos: ['cigarra']},
    mariposa: {titulo: 'Saborear con las patas', dato: 'las mariposas saborean con las patas', dibujos: ['mariposa']},
    flor: {titulo: 'Lo que ve la abeja', dato: 'las abejas ven un color que nosotros no vemos', dibujos: ['abeja']},
    lechuza: {titulo: 'La lechuza a oscuras', dibujos: ['lechuza'],
      dato: 'una lechuza puede cazar un ratón en completa oscuridad, solo con el oído'},
    caracol: {titulo: 'El caracol al revés', dato: 'hay caracoles con la concha enrollada al revés', dibujos: ['caracol']},
    bolita: {titulo: 'La bolita del búho', dato: 'el búho devuelve en una bolita los huesos de lo que come',
      dibujos: ['bolita-abierta']},
    // The Jardín's (jardin-sesion.md, 2.9): the milkweed, the second bet, the wasps, the swapped leaves, the duel, the
    // four secrets, the surprise and the sleeper.
    peso: {titulo: 'La oruga que crece', dibujos: ['oruga-dormida'],
      dato: 'una oruga de monarca multiplica su peso unas 2.000 veces en dos semanas'},
    crisalida: {titulo: 'Dentro de la crisálida', dibujos: ['crisalida'],
      dato: 'dentro de la crisálida, la oruga deshace buena parte de su cuerpo'},
    avispas: {titulo: 'Mudar sin huir', dato: 'mientras muda, una oruga no puede huir', dibujos: ['oruga-dormida']},
    algodoncillo: {titulo: 'Solo algodoncillo', dato: 'la oruga de la monarca solo come algodoncillo',
      dibujos: ['oruga-dormida']},
    libelula: {titulo: 'Años bajo el agua', dato: 'una libélula pasa uno o dos años bajo el agua antes de volar',
      dibujos: []},
    orquidea: {titulo: 'La polilla de Darwin', dato: 'Darwin adivinó una polilla por la forma de una flor', dibujos: []},
    mimosa: {titulo: 'La planta que se encoge', dato: 'hay plantas que pliegan las hojas si las tocas', dibujos: []},
    lampazo: {titulo: 'El velcro', dato: 'el velcro se inventó copiando una semilla', dibujos: []},
    atrapamoscas: {titulo: 'La planta que cuenta', dato: 'la atrapamoscas cuenta: un toque no la cierra; dos, sí',
      dibujos: []},
    pepinillo: {titulo: 'Semillas disparadas', dato: 'hay una planta que dispara sus semillas', dibujos: []},
    semillas: {titulo: 'Cien años dormidas', dato: 'hay semillas que esperan más de cien años para brotar', dibujos: []},
    // The Lago's (lago-sesion.md, 2.9): the pond of «Eslabón», the second bet, the reed bed, the bottom, the duel, the
    // four secrets, the surprise and the sleeper.
    garza: {titulo: 'Mil kilos de algas', dibujos: ['pececillo-garza-algas'],
      dato: 'para un kilo de garza hacen falta unos mil kilos de algas'},
    pulgas: {titulo: 'Si faltan las pulgas', dibujos: ['pulga'], dato: 'si faltan las pulgas de agua, lo nota todo el lago'},
    carrizal: {titulo: 'El agua que se aclaró', dibujos: ['pececillo'],
      dato: 'en unos lagos del norte de Estados Unidos, al meter peces grandes, el agua se aclaró'},
    lombrices: {titulo: 'Las que mueven la tierra', dibujos: [],
      dato: 'las lombrices de una hectárea mueven unas 25 toneladas de tierra al año'},
    algas: {titulo: 'Comida hecha de luz', dibujos: ['pececillo-garza-algas'], dato: 'las algas fabrican su comida con la luz'},
    rio: {titulo: 'El río que volvió', dibujos: [],
      dato: 'un río que se dio por muerto en 1957 tiene hoy más de 115 clases de peces'},
    corazon: {titulo: 'Un corazón que se ve', dibujos: ['pulga'], dato: 'a la pulga de agua se le ve latir el corazón'},
    zapatero: {titulo: 'Ondas en el agua', dibujos: [], dato: 'el zapatero encuentra su comida por las ondas del agua'},
    espinoso: {titulo: 'El padre que cuida', dibujos: [], dato: 'en el pez espinoso, el padre hace el nido y cuida los huevos'},
    arana: {titulo: 'Una casa de aire', dibujos: [], dato: 'hay una araña que vive bajo el agua, en una burbuja de aire'},
    rana: {titulo: 'Helada y viva', dibujos: [], dato: 'hay ranas que pasan el invierno heladas y en primavera se despiertan'}
  };
  // Each place: its words, its experiment's two drawings, and its photo (where the valley is cut, its lantern's light,
  // and what the creature does: sniff the acorn or look closer at a beetle).
  var LUGARES = {
    claro: {dato: 'nido', centro: 640, luz: 'luz-1', mira: false, experimento: ['lentejas-ventana', 'lentejas-armario'],
      textos: {titulo: '¡Hoy ha nacido mi criatura!',
        texto: 'Salió de una bellota. Y he hecho crecer un roble hasta que ha dado bellotas.',
        experimento: 'dos lentejas en algodón mojado, una junto a la ventana y otra dentro de un armario. ¿Cuál brota? ¿Y cuál se pone verde?'}},
    // the Library's photo is cut so that the Library stands right of the creature, over its magnifier
    biblioteca: {dato: 'murcielago', centro: 750, luz: 'luz-2', mira: true, experimento: ['maceta-levantada', 'patas-contadas'],
      textos: {titulo: '¡Hoy he ordenado la Biblioteca del valle!',
        texto: 'El Embrollo lo tenía todo revuelto por cómo se mueve cada animal.',
        experimento: 'levanten una maceta o una piedra y cuenten las patas del primer animalito que salga. ¿Seis, ocho o muchas más? Luego, déjenlo donde estaba.'}},
    // The Claro's second day (claro-2.md, 2.6): the meadow of «Sin parar», the hummingbird drinking at a honeysuckle
    // flower over the creature, and the creature's name on the photo.
    prado: {dato: 'colibri', prado: true, experimento: ['colibri'],
      textos: {titulo: '¡Mi criatura ya huele el néctar!',
        texto: 'Hoy he llevado a un colibrí de flor en flor, de día y de noche.',
        experimento: 'pongan la mano en el pecho y cuenten sus latidos durante un minuto. ¿Cuántos les salen? El de un colibrí da 1.200.'}},
    // The Bosque (bosque-sesion.md, 2.9): the valley with its third lantern lit, the hero and the creature with its nose
    // to the ground, tracking.
    bosque: {dato: 'eco', centro: 745, luz: 'luz-3', rastrea: true, experimento: ['cochinillas-caja'],
      textos: {titulo: '¡Hoy he cazado a oscuras en el Bosque del valle!',
        texto: 'El Embrollo tapó la luna y había que encontrar las polillas sin luz.',
        experimento: 'pongan cinco cochinillas en una caja con un lado húmedo y a oscuras y otro seco y con luz. ¿Dónde están a los diez minutos? Luego, devuélvanlas a su piedra.'}},
    // The Jardín (jardin-sesion.md, 2.9): the valley with its fourth lantern lit by the greenhouse, the hero and the
    // creature, without the acorn and its trail (as the Bosque's).
    jardin: {dato: 'peso', centro: 1169, luz: 'luz-4', rastrea: true, experimento: ['crisalida'],
      textos: {titulo: '¡Hoy he ayudado a una oruga a hacerse mariposa en el Jardín del valle!',
        texto: 'El Embrollo decía que eran bichos distintos, y era la misma.',
        experimento: 'abran una flor grande, como un lirio o una del patio, y busquen el polvillo del polen y, en el centro, el sitio donde crecerán las semillas. ¿Cuántas partes encuentran?'}},
    // The Lago (lago-sesion.md, 2.9): the valley with its fifth lantern lit at the end of the jetty, the hero and the
    // creature, as the Jardín's.
    lago: {dato: 'garza', centro: 900, luz: 'luz-5', rastrea: true, experimento: ['pececillo-garza-algas'],
      textos: {titulo: '¡Hoy he vuelto a atar el Lago del valle!',
        texto: 'El Embrollo decía que quitar un bicho no importa, y lo notaban todos.',
        experimento: 'miren un rato una maceta, un charco o un rincón del patio y apunten quién se come a quién. Dibujen las flechas hacia quien come. ¿Qué pasaría si faltara uno?'}}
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
      var lugar = LUGARES[op.lugar] || LUGARES.claro;
      var d = DATOS[op.dato] || DATOS[lugar.dato];
      var R = op.rutas || {};
      // The words, from the game (its language strings) or the Spanish of the script.
      var X = Object.assign({frase: '¿Sabían que {dato}? Lo he visto hoy.', probar: 'Para probarlo juntos:'}, lugar.textos,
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
      // The Library's photo: a beetle on the grass in front of the creature and, over it, what the creature's magnifier
      // eye sees: the beetle bigger in a round glass with a brass rim, as the lenses of the game.
      function lupa(ser, cx, cy, ks) {
        var r = ks * .2, t = ks * .26;
        if (ser) {
          ctx.drawImage(ser, cx - t / 2, cy - t / 2, t, t);
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.save();
        ctx.clip();
        ctx.fillStyle = 'rgba(214, 236, 246, .55)';
        ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
        if (ser) {
          ctx.drawImage(ser, cx - t * .85, cy - t * .78, t * 1.7, t * 1.7);
        }
        var b = ctx.createRadialGradient(cx - r * .4, cy - r * .45, 1, cx - r * .4, cy - r * .45, r * .7);
        b.addColorStop(0, 'rgba(255, 255, 255, .55)');
        b.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = b;
        ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
        ctx.restore();
        ctx.lineWidth = r * .16;
        ctx.strokeStyle = '#c9a24a';
        ctx.stroke();
        ctx.lineWidth = r * .05;
        ctx.strokeStyle = '#3a2a14';
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.08, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      function dibujo(img, x, y, alto) {
        if (img) {
          ctx.drawImage(img, x, y, img.width * alto / img.height, alto);
          return img.width * alto / img.height;
        }
        return 0;
      }

      // the Library's creature looking closer, while its own is on its way, is the sniffing one; it looks at a beetle
      var olfatea = R.figuras + 'postal/criatura-olfatea.webp';
      var criaturaSrc = lugar.mira ? cargar(src('criatura-mira', (R.postal || R.figuras + 'postal/') + 'criatura-mira.webp'))
        .then(function (i) {
          return i || cargar(src('criatura', olfatea));
        }) : cargar(src('criatura', olfatea));
      return Promise.all([
        cargar(src('valle', R.valle + 'valle-fondo.jpg')),
        cargar(src(lugar.luz === 'luz-1' ? 'luz' : lugar.luz, R.valle + lugar.luz + '.webp')),
        op.capas ? Promise.resolve(op.capas) : fetch(R.valle + 'capas.json').then(function (r) {
          return r.json();
        }),
        criaturaSrc,
        lugar.mira ? cargar(src('escarabajo', R.seres + 'being.escarabajo.webp')) : lugar.prado || lugar.rastrea ?
          Promise.resolve(null) :
          cargar(src('bellota', R.figuras + 'being.bellota.webp')),
        cargar(src('heroe', R.figuras + 'postal/heroe-' + (op.heroe === 'chico' ? 'chico' : 'chica') + '.webp')),
        lugar.mira || lugar.prado || lugar.rastrea ? Promise.resolve(null) : cargar(src('estela', R.figuras + 'estela.svg')),
        Promise.all(d.dibujos.map(function (f) {
          return cargar(src('dibujo.' + f, R.dibujos + f + '.webp'));
        })),
        // the drawings of the experiment to try at home: the place's, or the ones the game gives (another day's)
        Promise.all((op.probar || lugar.experimento).map(function (f) {
          return cargar(src('dibujo.' + f, R.dibujos + f + '.webp'));
        })),
        document.fonts.load('700 40px "Cherry Swash"'), document.fonts.load('500 30px "Lexend"'), document.fonts.load('700 30px "Lexend"'),
        // the meadow's photo: its four layers, the hummingbird and the flower
        lugar.prado ? Promise.all(['prado.lejos', 'prado.medio', 'prado.cerca', 'prado.delante', 'colibri', 'flor'].map(function (n) {
          return cargar(src(n, (R.prado || '') + n + '.webp'));
        })) : Promise.resolve(null)
      ]).then(function (r) {
        var prado = r[12];
        var fondo = r[0], luz = r[1], capas = r[2], criatura = r[3], bellota = r[4], heroe = r[5], estela = r[6];
        var dibDato = r[7].filter(Boolean), probar = r[8].filter(Boolean);
        // the picture: the valley with the place's lantern lit, the hero, and the creature sniffing the acorn it came
        // from (the Claro) or looking closer at a beetle through its magnifier (the Library)
        var f = L.foto, px = f[0], py = f[1], pw = f[2], ph = f[3];
        ctx.save();
        redondo(px, py, pw, ph, 22);
        ctx.clip();
        var sh = Math.min(1080, 1060 * ph / pw), sw = sh * pw / ph;
        var sx = Math.max(0, Math.min(1920 - sw, lugar.centro - sw / 2)), sy = 1080 - sh;
        if (prado) {
          // the meadow as the game draws it (1440 × 810: the sky and its hills, then the strips repeated side to side)
          var m = document.createElement('canvas');
          m.width = 1440;
          m.height = 810;
          var mc = m.getContext('2d');
          [[prado[0], 0, 1520, 810], [prado[1], 355, 2194.5, 456], [prado[2], 407.5, 1737, 325.5],
            [prado[3], 589, 525.5, 221]].forEach(function (c) {
            for (var x = 0; c[0] && x < 1440; x += c[2]) {
              mc.drawImage(c[0], x, c[1], c[2], c[3]);
            }
          });
          var mw = Math.min(1440, 810 * pw / ph), mh = mw * ph / pw;
          ctx.drawImage(m, (1440 - mw) / 2, 810 - mh, mw, mh, px, py, pw, ph);
        } else if (fondo) {
          ctx.drawImage(fondo, sx, sy, sw, sh, px, py, pw, ph);
        }
        if (!prado && luz && capas && capas[lugar.luz]) {
          var k = capas[lugar.luz].caja;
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
          // the child's creature: its colour as the game gives it (op.color, a filter), or its paint
          ctx.filter = op.color || PAINTS[op.pintura] || 'none';
          ctx.drawImage(criatura, kx, ky, ks, ks);
          ctx.filter = 'none';
        }
        if (lugar.mira) {
          lupa(bellota, kx + ks * 1.08, ky + ks * .74, ks);
        }
        if (prado) {
          // the honeysuckle hanging from the top, its flowers just in front of the creature's nose, and the hummingbird
          // drinking at them from the other side (both drawings turned: the flowers look left, the bird right)
          var flip = function (img, x, y, w, h) {
            ctx.save();
            ctx.translate(x + w, y);
            ctx.scale(-1, 1);
            ctx.drawImage(img, 0, 0, w, h);
            ctx.restore();
          };
          var nose = [kx + ks * .86, ky + ks * .45];
          var vh = (nose[1] - py) / .88, vw = vh * 460 / 1156, mouth = nose[0] + ks * .15;
          if (prado[5]) {
            flip(prado[5], mouth - vw * .96, py, vw, vh);
          }
          if (prado[4]) {
            var bw = ks * .38, bh = bw * prado[4].height / prado[4].width;
            flip(prado[4], mouth + ks * .01, nose[1] - bh * .35, bw, bh);
          }
          if (op.criatura) {
            ctx.font = '700 ' + Math.round(ks * .13) + 'px "Cherry Swash", Georgia, serif';
            var tw = ctx.measureText(op.criatura).width, tx = kx + ks * .5, ty = ky + ks * .04;
            ctx.fillStyle = 'rgba(243, 234, 212, .92)';
            redondo(tx - tw / 2 - 16, ty - ks * .11, tw + 32, ks * .16, ks * .08);
            ctx.fill();
            ctx.fillStyle = '#16304a';
            ctx.textAlign = 'center';
            ctx.fillText(op.criatura, tx, ty);
            ctx.textAlign = 'left';
          }
        }
        // the trail of the smell, warm, from the acorn to the nose (the creature's nose at .86, .45 of its box)
        var nx = kx + ks * .86, ny = ky + ks * .45, ew = ks * .49, eh = ew / 2;
        var ex = nx - 5, ey = ny - eh * .25, ts = ks * .4;
        if (bellota && !lugar.mira) {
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
        // wide drawings (the bat, the whale) take two fifths of the box at most: the words need the rest
        var encoge = anchoDib > bw * .4 ? bw * .4 / anchoDib : 1;
        anchoDib *= encoge;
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
          var a = alto * (dibDato.length > 1 ? .8 : 1) * encoge;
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

        // the experiment: its drawings (the Claro's saucers by the window and in the cupboard; the Library's pot
        // lifted and the legs to count; the ones of another day), and the words
        var e = L.exp, exx = e[0], exy = Math.max(e[1], by + bh + 20);
        ctx.strokeStyle = 'rgba(42, 34, 25, .16)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(exx + 8, exy);
        ctx.lineTo(exx + e[2] - 8, exy);
        ctx.stroke();
        // the two drawings at 250 px, or smaller if they would leave the words a narrow column (the Library's legs
        // to count are wide): at most a little over half the row when the words go beside them
        var ah = 250;
        var natural = probar.reduce(function (t, img) {
          return t + img.width * ah / img.height + 22;
        }, 0);
        var cabe = apaisada ? e[2] * .52 : e[2] - 20;
        if (natural > cabe) {
          ah = ah * cabe / natural;
        }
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
