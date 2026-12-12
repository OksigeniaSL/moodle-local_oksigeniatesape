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
 * The postcard for home, of the Claro and of the Library, and of every place after them: the facts the child can
 * choose (by where they are won), each with its title, its sentence and its pencil drawing, and the cards to choose
 * one. And the postcard of the valley, the end of the adventure (torre-sesion.md, 2.9): bigger, with the six facts and
 * the experiment's table, on a screen, on a phone and on paper. Each place has its words, its experiment and its
 * photo: the Claro's, the creature sniffing the acorn by the first lantern; the Library's (biblioteca.md 2.9,
 * 9 December 2026), the creature looking closer at a beetle by the second one. A drawing still on its way leaves its
 * gap empty, never a broken picture.
 *
 *   CL.postal.datos                                    the facts
 *   CL.postal.elegir(place, won, ruta, onChoose)       the choice: big cards with their drawing
 *   CL.postal.pinta(canvas, op) -> Promise             the postcard drawn on a canvas (op.lugar: 'claro'|'biblioteca'|'prado'|'bosque'|'jardin'|'lago')
 *   CL.postal.valle(canvas, op) -> Promise             the postcard of the valley, the end (op.forma: 'ancho'|'alto'|'papel';
 *                                                      op.datos: {claro, biblioteca, bosque, jardin, lago, torre}: a fact each)
 *   CL.postal.imprime(op) -> Promise                   the postcard of the valley on paper, printed alone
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
      dibujos: ['libelula']},
    orquidea: {titulo: 'La polilla de Darwin', dato: 'Darwin adivinó una polilla por la forma de una flor', dibujos: ['orquidea']},
    mimosa: {titulo: 'La planta que se encoge', dato: 'hay plantas que pliegan las hojas si las tocas', dibujos: ['mimosa']},
    lampazo: {titulo: 'El velcro', dato: 'el velcro se inventó copiando una semilla', dibujos: ['lampazo']},
    atrapamoscas: {titulo: 'La planta que cuenta', dato: 'la atrapamoscas cuenta: un toque no la cierra; dos, sí',
      dibujos: ['atrapamoscas']},
    pepinillo: {titulo: 'Semillas disparadas', dato: 'hay una planta que dispara sus semillas', dibujos: ['pepinillo']},
    semillas: {titulo: 'Cien años dormidas', dato: 'hay semillas que esperan más de cien años para brotar', dibujos: ['semillas']},
    // The Lago's (lago-sesion.md, 2.9): the pond of «Eslabón», the second bet, the reed bed, the bottom, the duel, the
    // four secrets, the surprise and the sleeper.
    garza: {titulo: 'Mil kilos de algas', dibujos: ['pececillo-garza-algas'],
      dato: 'para un kilo de garza hacen falta unos mil kilos de algas'},
    pulgas: {titulo: 'Si faltan las pulgas', dibujos: ['pulga'], dato: 'si faltan las pulgas de agua, lo nota todo el lago'},
    carrizal: {titulo: 'El agua que se aclaró', dibujos: ['pececillo'],
      dato: 'en unos lagos del norte de Estados Unidos, al meter peces grandes, el agua se aclaró'},
    lombrices: {titulo: 'Las que mueven la tierra', dibujos: ['lombrices'],
      dato: 'las lombrices de una hectárea mueven unas 25 toneladas de tierra al año'},
    algas: {titulo: 'Comida hecha de luz', dibujos: ['pececillo-garza-algas'], dato: 'las algas fabrican su comida con la luz'},
    rio: {titulo: 'El río que volvió', dibujos: ['rio'],
      dato: 'un río que se dio por muerto en 1957 tiene hoy más de 115 clases de peces'},
    corazon: {titulo: 'Un corazón que se ve', dibujos: ['pulga'], dato: 'a la pulga de agua se le ve latir el corazón'},
    zapatero: {titulo: 'Ondas en el agua', dibujos: ['zapatero'], dato: 'el zapatero encuentra su comida por las ondas del agua'},
    espinoso: {titulo: 'El padre que cuida', dibujos: ['espinoso'], dato: 'en el pez espinoso, el padre hace el nido y cuida los huevos'},
    arana: {titulo: 'Una casa de aire', dibujos: ['arana'], dato: 'hay una araña que vive bajo el agua, en una burbuja de aire'},
    rana: {titulo: 'Helada y viva', dibujos: ['rana'], dato: 'hay ranas que pasan el invierno heladas y en primavera se despiertan'},
    // The Torre's (torre-sesion.md, 2.9): the birch, the soot, the two trunks, the second bet, the duel, the sleeper,
    // the surprise and the four secrets. The frog's and the butterfly's are `piel` and `ojos`: `rana` and `mariposa`
    // were the Lago's and the Bosque's.
    abedul: {titulo: 'Ninguna cambió de color', dibujos: ['polilla-cambia'],
      dato: 'ninguna polilla cambió de color: quedaron las que no se veían'},
    hollin: {titulo: 'Las polillas negras', dibujos: ['polillas-oscuras'],
      dato: 'en Manchester, hacia 1895, de cada 100 polillas moteadas, 98 eran negras'},
    troncos: {titulo: 'Los pájaros y las polillas', dibujos: ['polilla-vuela'],
      dato: 'un científico soltó 4.864 polillas en un bosque limpio, y los pájaros se comieron más de las oscuras'},
    cambio: {titulo: 'Nadie cambia de cuerpo', dibujos: ['abedul'], dato: 'ningún animal cambia de cuerpo porque le haga falta'},
    piel: {titulo: 'La rana respira por la piel', dibujos: ['piel'],
      dato: 'la rana respira también por la piel, y por eso necesita agua'},
    tardigrado: {titulo: 'Secos durante años', dibujos: ['tardigrado'],
      dato: 'hay animales diminutos que aguantan secos años, y con agua se despiertan'},
    piedras: {titulo: 'Plantas que parecen piedras', dibujos: ['piedras'],
      dato: 'hay plantas que parecen piedras para que nadie se las coma'},
    tarros: {titulo: 'Los dos tarros', dibujos: ['tarros'],
      dato: 'en 1668, un científico tapó un tarro con una gasa y no salieron gusanos'},
    cactus: {titulo: 'Agua para cuando no llueve', dibujos: ['cactus'], dato: 'hay plantas que guardan agua dentro para cuando no llueve'},
    picos: {titulo: 'Un pico para cada comida', dibujos: ['picos'], dato: 'cada pájaro tiene el pico para su comida'},
    ojos: {titulo: 'Ojos pintados', dibujos: ['ojos'], dato: 'hay mariposas que asustan a los pájaros con ojos pintados en las alas'}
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

  /*
   * The postcard of the valley (torre-sesion.md, 2.9): the end of the adventure, bigger than the others. The photo is
   * the whole valley at dawn with its six lanterns lit, the hero and the grown-up creature with its name, and the stone
   * where the druid wrote the child's name in chalk; then what the child says, the six facts chosen on the way (each with
   * the sign of its place), and the experiment of the two beans, with its bet, a table to measure and what happened.
   * Three shapes: `ancho` for a screen on its side (two columns, the whole card in sight), `alto` for a phone held upright
   * (one column, big letters, to scroll) and `papel` for printing (an A4 page standing).
   */
  var VALLE = {
    lugares: [['claro', 'claro', 'El Claro'], ['biblioteca', 'biblioteca', 'La Biblioteca'], ['bosque', 'pinar', 'El Bosque'],
      ['jardin', 'jardin', 'El Jardín'], ['lago', 'lago', 'El Lago'], ['torre', 'torre', 'La Torre']],
    textos: {
      titulo: '¡He encendido el valle entero!',
      texto: 'El Embrollo decía que los animales cambian cuando quieren. Ninguno cambió: cada uno nace con su cuerpo.',
      visto: 'Por el camino he visto que…',
      investigar: 'Para investigar juntos:',
      experimento: 'planten dos judías iguales en dos vasos iguales, con la misma tierra y la misma agua. Uno, a la luz; ' +
        'el otro, dentro de un armario.',
      apuesta: 'Antes, apuesten: ¿cuál crecerá más?',
      opciones: ['La de la luz', 'La del armario'],
      medir: 'Midan cada dos días, en centímetros, y apúntenlo en la tabla.',
      tabla: ['Día', 'A la luz', 'En el armario'],
      final: 'Al final, digan qué ha pasado:',
      cambio: 'Solo hemos cambiado una cosa: la luz.',
      piedra: 'Aquí encendió el valle',
      pie: 'Tesapé, de Oksigenia'
    },
    // The layouts, in the card's pixels: its width, its margin, the letters (title, words, small), the columns (x and
    // width) and what goes in each, one after the other; `foto` across the top when the layout says so. On a screen it
    // is shown up to 1240 px wide and scrolls (biblioteca.css, .pl-valle): squeezed into the screen's height its letters
    // fell to 11 px.
    formas: {
      ancho: {W: 1800, m: 50, t1: 54, t2: 28, t3: 25, paso: 38, icono: 58, fila: 46,
        cols: [[50, 830, ['foto', 'visto', 'firma']], [930, 820, ['titulo', 'texto', 'experimento']]]},
      alto: {W: 1000, m: 40, t1: 64, t2: 42, t3: 40, paso: 56, icono: 80, fila: 70, foto: true,
        cols: [[40, 920, ['titulo', 'texto', 'visto', 'experimento', 'firma']]]},
      papel: {W: 1240, m: 50, t1: 50, t2: 26, t3: 23, paso: 35, icono: 52, fila: 44, foto: true,
        cols: [[50, 545, ['titulo', 'texto', 'visto', 'firma']], [640, 550, ['experimento']]]}
    }
  };

  // A sign of the path (CL.camino.SIGNOS) as a picture, in the colour of a stone done.
  function signo(nombre) {
    var s = window.CL.camino && window.CL.camino.SIGNOS[nombre];
    if (!s) {
      return Promise.resolve(null);
    }
    s = s.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" ').replace(/currentColor/g, '#2b1d05');
    return cargar('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s));
  }

  function pintaValle(lienzo, op) {
    var X = Object.assign({}, VALLE.textos, op.textos || {});
    var F = VALLE.formas[op.forma] || VALLE.formas[op.apaisada === false ? 'alto' : 'ancho'];
    var R = op.rutas || {};
    var src = function (name, path) {
      return op.src ? op.src(name) : path;
    };
    var W = F.W;
    var hoja = document.createElement('canvas');
    hoja.width = W;
    hoja.height = 5000;
    var ctx = hoja.getContext('2d');
    var datos = VALLE.lugares.map(function (l) {
      var id = (op.datos || {})[l[0]];
      return {lugar: l, dato: DATOS[id] ? DATOS[id].dato : ''};
    }).filter(function (d) {
      return d.dato;
    });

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
      if (l) {
        out.push(l);
      }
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
    // A paragraph from its first baseline; returns the y under its last line.
    function parrafo(texto, x, y, ancho, paso) {
      lineas(texto, ancho).forEach(function (l) {
        ctx.fillText(l, x, y);
        y += paso;
      });
      return y - paso;
    }
    function letra(peso, tam, titulo) {
      ctx.font = peso + ' ' + tam + 'px ' + (titulo ? '"Cherry Swash", Georgia, serif' : '"Lexend", Verdana, sans-serif');
    }

    var luces = ['luz-1', 'luz-2', 'luz-3', 'luz-4', 'luz-5', 'luz-6'];
    return Promise.all([
      cargar(src('valle-despierto', R.valle + 'despierto.webp')),
      cargar(src('valle', R.valle + 'fondo.webp')),
      Promise.all(luces.map(function (n) {
        return cargar(src(n, R.valle + n + '.webp'));
      })),
      op.capas ? Promise.resolve(op.capas) : fetch(R.valle + 'capas.json').then(function (r) {
        return r.json();
      }).catch(function () {
        return null;
      }),
      cargar(src('heroe', R.figuras + 'postal/heroe-' + (op.heroe || 'chica') + '.webp')),
      cargar(src('criatura', R.figuras + 'postal/criatura-mayor.webp')),
      Promise.all(VALLE.lugares.map(function (l) {
        return signo(l[1]);
      })),
      Promise.all((op.probar || ['judia-ventana', 'judia-armario']).map(function (f) {
        return cargar(src('dibujo.' + f, R.dibujos + f + '.webp'));
      })),
      document.fonts.load('700 40px "Cherry Swash"'), document.fonts.load('500 30px "Lexend"'),
      document.fonts.load('700 30px "Lexend"')
    ]).then(function (r) {
      var despierto = r[0], fondo = r[1], luz = r[2], capas = r[3], heroe = r[4], criatura = r[5], signos = r[6];
      var probar = r[7].filter(Boolean);

      // The photo: the whole valley (16:9), at dawn: the painted valley awake or, while it is on its way, the valley with its
      // six lights and the warmth of the first sun; the hero and the creature at the front on the right, the creature's
      // name over it, and the stone with the chalk on the left.
      function foto(x, y, w) {
        var h = Math.round(w * 1080 / 1920);
        ctx.save();
        redondo(x, y, w, h, 22);
        ctx.clip();
        if (despierto) {
          ctx.drawImage(despierto, x, y, w, h);
        } else if (fondo) {
          ctx.drawImage(fondo, x, y, w, h);
          luz.forEach(function (img, i) {
            var c = capas && capas[luces[i]] && capas[luces[i]].caja;
            if (img && c) {
              ctx.drawImage(img, x + c[0] * w / 1920, y + c[1] * h / 1080, (c[2] - c[0]) * w / 1920, (c[3] - c[1]) * h / 1080);
            }
          });
          var g = ctx.createLinearGradient(x + w, y, x + w * .35, y + h * .7);
          g.addColorStop(0, 'rgba(255, 196, 140, .42)');
          g.addColorStop(1, 'rgba(255, 196, 140, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(x, y, w, h);
        } else {
          ctx.fillStyle = '#16304a';
          ctx.fillRect(x, y, w, h);
        }
        var hh = h * .5;
        if (heroe) {
          ctx.drawImage(heroe, x + w - hh * heroe.width / heroe.height - w * .02, y + h - hh, hh * heroe.width / heroe.height, hh);
        }
        var ks = h * .42, kx = x + w * .62, ky = y + h - ks * .98;
        if (criatura) {
          ctx.filter = op.color || PAINTS[op.pintura] || 'none';
          ctx.drawImage(criatura, kx, ky, ks, ks);
          ctx.filter = 'none';
          if (op.criatura) {
            letra(700, Math.round(ks * .14), true);
            var tw = ctx.measureText(op.criatura).width, tx = kx + ks * .5, ty = ky + ks * .02;
            ctx.fillStyle = 'rgba(243, 234, 212, .94)';
            redondo(tx - tw / 2 - 16, ty - ks * .12, tw + 32, ks * .17, ks * .085);
            ctx.fill();
            ctx.fillStyle = '#16304a';
            ctx.textAlign = 'center';
            ctx.fillText(op.criatura, tx, ty);
            ctx.textAlign = 'left';
          }
        }
        if (op.nombre) {
          // the stone of the lantern, the chalk of the druid
          var sw = w * .36, sh = h * .23, sx = x + w * .03, sy = y + h - sh - h * .04;
          var pg = ctx.createLinearGradient(sx, sy, sx, sy + sh);
          pg.addColorStop(0, '#8d979e');
          pg.addColorStop(1, '#4b555d');
          ctx.fillStyle = pg;
          redondo(sx, sy, sw, sh, sh * .28);
          ctx.fill();
          ctx.strokeStyle = 'rgba(0, 0, 0, .35)';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.fillStyle = 'rgba(247, 244, 236, .95)';
          ctx.textAlign = 'center';
          letra(700, Math.round(sh * .2), true);
          ctx.fillText(X.piedra, sx + sw / 2, sy + sh * .4);
          var tn = Math.round(sh * .34);
          letra(700, tn, true);
          while (ctx.measureText(op.nombre).width > sw * .88 && tn > 12) {
            letra(700, --tn, true);
          }
          ctx.fillText(op.nombre, sx + sw / 2, sy + sh * .8);
          ctx.textAlign = 'left';
        }
        ctx.restore();
        return y + h;
      }

      // The stamp with the lantern, as on the other postcards (170 × 200).
      function sello(s0, s1) {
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
      }

      // Each block draws itself at (x, y) in a column of width w and returns where the next one starts.
      var bloques = {
        foto: function (x, y, w) {
          return foto(x, y, w) + F.fila * .6;
        },
        titulo: function (x, y, w) {
          // the stamp on the right, the title beside it
          sello(x + w - 175, y + 5);
          ctx.fillStyle = '#16304a';
          letra(700, F.t1, true);
          var fin = parrafo(X.titulo, x, y + F.t1 + 8, w - 210, F.t1 + 10);
          return Math.max(fin + F.paso * .8, y + 215);
        },
        texto: function (x, y, w) {
          ctx.fillStyle = '#2a2219';
          letra(500, F.t2, false);
          return parrafo(X.texto, x, y + F.t2, w, F.paso) + F.paso * 1.1;
        },
        // the six facts, each with the sign of its place in a stone of gold
        visto: function (x, y, w) {
          ctx.fillStyle = '#16304a';
          letra(700, F.t2, false);
          y = parrafo(X.visto, x, y + F.t2, w, F.paso) + F.paso * .5;
          datos.forEach(function (d) {
            var i = VALLE.lugares.indexOf(d.lugar), s = F.icono;
            var tx = x + s + 18, tw = w - s - 18;
            letra(500, F.t3, false);
            var ls = lineas(d.dato, tw);
            var alto = Math.max(s, ls.length * (F.t3 + 10));
            var cy = y + alto / 2;
            var g = ctx.createRadialGradient(x + s * .38, cy - s * .2, 1, x + s / 2, cy, s / 2);
            g.addColorStop(0, '#fff1bd');
            g.addColorStop(.45, '#ffc857');
            g.addColorStop(1, '#c98d1c');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(x + s / 2, cy, s / 2, 0, Math.PI * 2);
            ctx.fill();
            if (signos[i]) {
              ctx.drawImage(signos[i], x + s * .22, cy - s * .28, s * .56, s * .56);
            }
            ctx.fillStyle = '#2a2219';
            var ty = cy - (ls.length * (F.t3 + 10)) / 2 + F.t3 * .82;
            ls.forEach(function (l) {
              ctx.fillText(l, tx, ty);
              ty += F.t3 + 10;
            });
            y += alto + F.fila * .32;
          });
          return y + F.paso * .4;
        },
        // the experiment: in its box, the words, the two glasses, the bet with its two squares to mark, the table to
        // measure, the lines for what happened and the one thing changed
        experimento: function (x, y, w) {
          var y0 = y, pad = Math.round(F.m * .5), ix = x + pad, iw = w - 2 * pad;
          y += pad;
          ctx.fillStyle = '#2a2219';
          letra(700, F.t2, false);
          y = parrafo(X.investigar, ix, y + F.t2, iw, F.paso);
          letra(500, F.t2, false);
          y = parrafo(X.experimento, ix, y + F.paso, iw, F.paso) + F.paso * .4;
          if (probar.length) {
            var ah = Math.round(F.fila * 3.4), dx = ix;
            var natural = probar.reduce(function (t, img) {
              return t + img.width * ah / img.height + 24;
            }, 0);
            if (natural > iw) {
              ah = ah * iw / natural;
            }
            probar.forEach(function (img) {
              ctx.drawImage(img, dx, y, img.width * ah / img.height, ah);
              dx += img.width * ah / img.height + 24;
            });
            y += ah + F.paso * .3;
          }
          letra(700, F.t2, false);
          y = parrafo(X.apuesta, ix, y + F.t2, iw, F.paso) + F.paso * .35;
          // the two squares of the bet
          letra(500, F.t2, false);
          var cx = ix, q = Math.round(F.t2 * 1.05);
          X.opciones.forEach(function (o) {
            ctx.strokeStyle = '#2a2219';
            ctx.lineWidth = 3;
            ctx.strokeRect(cx, y, q, q);
            ctx.fillText(o, cx + q + 12, y + q * .82);
            cx += q + 12 + ctx.measureText(o).width + q * 1.4;
          });
          y += q + F.paso * .35;
          y = parrafo(X.medir, ix, y + F.t2, iw, F.paso) + F.paso * .45;
          // the table, lying down: the days across (every two days, two weeks), a row for each bean; the names of the
          // rows on two lines where they do not fit, so the days keep room to write in
          letra(700, F.t3, false);
          var dias = [2, 4, 6, 8, 10, 12, 14];
          var anchoNombre = Math.max.apply(null, X.tabla.map(function (t) {
            return Math.max.apply(null, t.split(' ').map(function (p) {
              return ctx.measureText(p).width;
            }));
          })) + 20;
          var nombres = X.tabla.map(function (t) {
            return lineas(t, anchoNombre - 20);
          });
          var cd = (iw - anchoNombre) / dias.length, rh = F.fila;
          var altos = nombres.map(function (n) {
            return Math.max(rh, n.length * (F.t3 + 6) + 16);
          });
          var total = altos.reduce(function (a, b) {
            return a + b;
          }, 0);
          ctx.fillStyle = 'rgba(255, 200, 87, .28)';
          ctx.fillRect(ix, y, iw, altos[0]);
          ctx.fillRect(ix, y, anchoNombre, total);
          ctx.strokeStyle = 'rgba(42, 34, 25, .55)';
          ctx.lineWidth = 2;
          ctx.strokeRect(ix, y, iw, total);
          var fy = y;
          altos.forEach(function (a, i) {
            if (i) {
              ctx.beginPath();
              ctx.moveTo(ix, fy);
              ctx.lineTo(ix + iw, fy);
              ctx.stroke();
            }
            fy += a;
          });
          for (var c = 0; c <= dias.length; c++) {
            ctx.beginPath();
            ctx.moveTo(ix + anchoNombre + c * cd, y);
            ctx.lineTo(ix + anchoNombre + c * cd, y + total);
            ctx.stroke();
          }
          ctx.fillStyle = '#2a2219';
          fy = y;
          nombres.forEach(function (n, i) {
            var ty = fy + (altos[i] - n.length * (F.t3 + 6)) / 2 + F.t3 * .85;
            n.forEach(function (l) {
              ctx.fillText(l, ix + 10, ty);
              ty += F.t3 + 6;
            });
            fy += altos[i];
          });
          ctx.textAlign = 'center';
          dias.forEach(function (d, i) {
            ctx.fillText(String(d), ix + anchoNombre + (i + .5) * cd, y + altos[0] / 2 + F.t3 * .35);
          });
          ctx.textAlign = 'left';
          y += total + F.paso * .5;
          letra(500, F.t2, false);
          y = parrafo(X.final, ix, y + F.t2, iw, F.paso) + F.paso * .4;
          ctx.strokeStyle = 'rgba(42, 34, 25, .45)';
          for (var l = 1; l <= 2; l++) {
            ctx.beginPath();
            ctx.moveTo(ix, y + l * F.paso * 1.1);
            ctx.lineTo(ix + iw, y + l * F.paso * 1.1);
            ctx.stroke();
          }
          y += 2 * F.paso * 1.1 + F.paso * .4;
          letra(700, F.t2, false);
          y = parrafo(X.cambio, ix, y + F.t2, iw, F.paso) + pad;
          // the box, under what it holds
          ctx.save();
          ctx.globalCompositeOperation = 'destination-over';
          ctx.fillStyle = '#fbf5e6';
          redondo(x, y0, w, y - y0, 20);
          ctx.fill();
          ctx.restore();
          ctx.strokeStyle = 'rgba(156, 101, 12, .45)';
          ctx.lineWidth = 3;
          redondo(x, y0, w, y - y0, 20);
          ctx.stroke();
          return y + F.paso * .6;
        },
        firma: function (x, y, w) {
          if (!op.nombre) {
            return y;
          }
          ctx.fillStyle = '#16304a';
          letra(700, F.t1 - 4, true);
          ctx.textAlign = 'right';
          ctx.fillText(op.nombre, x + w - 10, y + F.t1);
          ctx.textAlign = 'left';
          return y + F.t1 + 20;
        }
      };

      var arriba = F.m;
      if (F.foto) {
        arriba = foto(F.m, F.m, W - 2 * F.m) + F.fila * .8;
      }
      var fin = arriba;
      F.cols.forEach(function (c) {
        var y = arriba;
        c[2].forEach(function (b) {
          y = bloques[b](c[0], y, c[1]);
        });
        fin = Math.max(fin, y);
      });

      // the card, parchment with a stitched edge, as tall as what it holds; on paper, an A4 page at least
      var alto2 = Math.round(fin + 70);
      if (op.forma === 'papel') {
        alto2 = Math.max(alto2, Math.round(W * 297 / 210));
      }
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
      c2.font = '600 ' + F.t3 + 'px "Lexend", Verdana, sans-serif';
      c2.fillText(X.pie, F.m + 10, alto2 - 34);
      lienzo.setAttribute('aria-label', X.titulo + ' ' + X.visto + ' ' + datos.map(function (d) {
        return d.dato;
      }).join('; ') + '.');
      return lienzo;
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
        // a card with no drawing yet is a card of words, its title big in the middle (never an empty box over it)
        var solo = function () {
          if (!dib.querySelector('img')) {
            b.classList.add('cl-dato-solo');
          }
        };
        d.dibujos.forEach(function (f) {
          var u = CL.src ? CL.src(ruta, f) : ruta + f + '.webp';
          if (!u) {
            return;
          }
          var i = document.createElement('img');
          // a drawing still on its way (the hummingbird) leaves the card with its words only, never a broken picture
          i.onerror = function () {
            if (i.parentNode) {
              i.parentNode.removeChild(i);
            }
            solo();
          };
          i.src = u;
          i.alt = '';
          dib.appendChild(i);
        });
        solo();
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
      if (op.lugar === 'valle') {
        return pintaValle(lienzo, op);
      }
      var lugar = LUGARES[op.lugar] || LUGARES.claro;
      var d = DATOS[op.dato] || DATOS[lugar.dato];
      var R = op.rutas || {};
      // The words, from the game (its language strings) or the Spanish of the script.
      var X = Object.assign({frase: '¿Sabían que {dato}? Lo he visto hoy.', probar: 'Para probarlo juntos:',
        firma: 'Tesapé, de Oksigenia', etiqueta: 'La postal: ¿Sabían que {dato}?'}, lugar.textos,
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
        c2.fillText(X.firma, apaisada ? 60 : 50, alto2 - 40);
        lienzo.setAttribute('aria-label', X.etiqueta.replace('{dato}', d.dato));
        return lienzo;
      });
    },

    valle: pintaValle,

    /**
     * The postcard of the valley printed: drawn on paper (an A4 page standing), alone on the page (biblioteca.css,
     * .cl-postal-papel), and the browser's print. Resolved once printed or given up.
     *
     * @param {Object} op as for CL.postal.valle
     * @return {Promise}
     */
    imprime: function (op) {
      var c = document.createElement('canvas');
      return pintaValle(c, Object.assign({}, op, {forma: 'papel'})).then(function () {
        return new Promise(function (ok) {
          var caja = document.createElement('div');
          caja.className = 'cl-postal-papel';
          var img = new Image();
          img.alt = c.getAttribute('aria-label') || '';
          caja.appendChild(img);
          img.onload = function () {
            document.body.appendChild(caja);
            document.body.classList.add('cl-imprimiendo');
            var hecho = function () {
              window.removeEventListener('afterprint', hecho);
              document.body.classList.remove('cl-imprimiendo');
              if (caja.parentNode) {
                caja.parentNode.removeChild(caja);
              }
              ok();
            };
            window.addEventListener('afterprint', hecho);
            window.print();
          };
          img.src = c.toDataURL('image/png');
        });
      });
    }
  };
})();
