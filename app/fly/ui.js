/* «Sin parar», the interface's behaviour. No dependencies; the game calls it with what the
   world says. It only draws: it never counts sugar nor decides anything. Paths of the images are relative to the page
   (SP.ruta, by default 'interfaz/img/').
     const chest = SP.pecho(el);    chest.pon(6.4, { noche: true, letargo: false }); chest.bebe(3);
     const days = SP.dias(el);      days.pon(1, { p: 0.6, fase: 'dia' | 'tarde' | 'noche' });
     const nose = SP.nariz(el);     nose.pon({ listo: 0.5 }); nose.pon({ oliendo: 0.8 });
     const beat = SP.latidos(el);   beat.pon(1200); beat.pon(640, true);
     SP.piedras(ul, { nivel: 'prado', abiertos: { prado: true }, marcas: { prado: 5 } }, function (nivel) {});
     const end = SP.final(el, { gana: true, empezo: 6, bebido: 41, regalo: 0, gastado: 42, sobra: 5, dias: 3, porDia: 13.7 });
     end.querySelector('[data-accion="seguir"]').onclick = …   (data-accion: seguir, otra, volver)
   Its words are SP.textos (Spanish by default; the game gives them in the language of the page, app_fly_ui_*), and
   the paths of its images, SP.img(name) (the game gives the art packs).
   @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
   @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later */
(function () {
  'use strict';
  var SP = { ruta: 'interfaz/img/' };
  SP.img = function (name) { return SP.ruta + name + '.webp'; };
  SP.textos = {
    prado: 'Prado', bosque: 'Bosque', viento: 'Viento', fuerzas: 'Fuerzas del colibrí: {$a} de 10',
    hexagono: 'hexágono', hexagonos: 'hexágonos', dia: 'Día {$a} de 3', oler: 'Oler', oler_label: 'Oler el néctar',
    latidos: 'latidos por minuto', lesobro_titulo: 'Lo que le sobró la mejor vez', lesobro: 'Le sobró {$a}',
    ha_llegado: '¡Ha llegado!', mas: 'más', menos: 'menos', igual: 'igual a', empezo: 'Empezó con', bebido: 'Bebido',
    regalo: 'Le trajo la criatura', gastado: 'Gastado', sobro: 'Le sobró',
    azucar_dia_label: 'Azúcar de un día: {$a} de 12 hexágonos, la mitad de lo que pesa', azucar_dia: 'Azúcar de un día',
    mitad: 'La mitad de lo que pesa', bebe_mitad: 'Cada día bebe la mitad de lo que pesa.',
    bebe_casi: 'Cada día bebe casi la mitad de lo que pesa.', seguir: 'Seguir', mejorar: 'Mejorar marca',
    pierde_noche: 'Se le acabó lo guardado de noche', pierde_dia: 'Se quedó sin fuerzas volando', de3dias: 'de 3 días',
    otra: 'Otra', volver: 'Volver', detalle: 'Ver las cuentas', ya: 'Ya lo ganaste: tu marca sigue.'
  };
  var X = function (k, a) { return String(SP.textos[k] || k).replace('{$a}', a === undefined ? '' : a); };
  var NIVELES = { prado: 'prado', bosque: 'bosque', viento: 'viento' };
  var otra = function (el, cls, ms) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(function () { el.classList.remove(cls); }, ms); };
  var marca = function (el, nombre, si) { if (si) { el.setAttribute(nombre, ''); } else { el.removeAttribute(nombre); } };
  var celdaSvg = '<svg aria-hidden="true"><use href="#sp-celda"/></svg>';

  // The comb: the bottom row (cells 1 to 5) from the left, then the top row, half a cell to the right.
  var SITIOS = [];
  for (var i = 0; i < 10; i++) {
    var arriba = i >= 5;
    SITIOS.push({ x: (i % 5) * 50 + (arriba ? 25 : 0), y: arriba ? 0 : 42 });
  }

  SP.pecho = function (root) {
    root.innerHTML = '<span class="sp-pecho-cara"><img src="' + SP.img('colibri-pecho') + '" alt=""></span><span class="sp-panal"></span>';
    root.setAttribute('role', 'img');
    var panal = root.querySelector('.sp-panal');
    var celdas = SITIOS.map(function (s) {
      var c = document.createElement('span');
      c.className = 'sp-celda';
      c.style.left = s.x + 'px';
      c.style.top = s.y + 'px';
      c.innerHTML = '<span class="sp-celda-fondo"><img src="' + SP.img('azucar-gris') + '" alt=""></span>'
        + '<span class="sp-celda-azucar"><img src="' + SP.img('azucar') + '" alt=""></span>' + celdaSvg;
      panal.appendChild(c);
      return c;
    });
    var antes = 0;
    var api = {
      // hex: the hexagons in the chest, with their fraction (0 to 10); noche: night; letargo: in torpor.
      pon: function (hex, o) {
        o = o || {};
        hex = Math.max(0, Math.min(10, hex));
        celdas.forEach(function (c, k) {
          var h = Math.max(0, Math.min(1, hex - k));
          c.style.setProperty('--h', h.toFixed(3));
          c.setAttribute('data-h', h >= 1 ? '1' : (h > 0 ? 'medio' : '0'));
          if (h >= 1 && antes < k + 1 && hex > antes) { otra(c, 'sp-entra', 400); }
        });
        antes = hex;
        marca(root, 'data-lleno', hex >= 10);
        marca(root, 'data-poco', hex <= 3);
        marca(root, 'data-late', !!o.noche && !o.letargo);
        marca(root, 'data-letargo', !!o.noche && !!o.letargo);
        var entero = Math.floor(hex + 1e-6);
        root.setAttribute('aria-label', X('fuerzas', entero + ' ' + (entero === 1 ? X('hexagono') : X('hexagonos'))));
      },
      // What it drank comes in: «+3» over the chest.
      bebe: function (n) {
        var m = document.createElement('span');
        m.className = 'sp-mas';
        m.textContent = '+' + n;
        root.appendChild(m);
        setTimeout(function () { m.remove(); }, 1000);
      }
    };
    return api;
  };

  SP.dias = function (root) {
    root.innerHTML = [0, 1, 2].map(function () {
      return '<span class="sp-dia"><i></i><svg aria-hidden="true"><use href="#sp-luna"/></svg></span>';
    }).join('');
    var dias = [].slice.call(root.children);
    return {
      // dia: today, 0 to 2; p: how much of the day has gone by (0 to 1); fase: 'dia', 'tarde' or 'noche'.
      pon: function (dia, o) {
        o = o || {};
        dias.forEach(function (d, k) {
          d.setAttribute('data-estado', k < dia ? 'hecho' : (k === dia ? 'hoy' : 'falta'));
          if (k === dia) {
            d.style.setProperty('--p', (o.p || 0).toFixed(3));
            d.setAttribute('data-fase', o.fase || 'dia');
          } else {
            d.removeAttribute('data-fase');
          }
        });
        root.setAttribute('aria-label', X('dia', dia + 1));
      }
    };
  };

  SP.nariz = function (root) {
    root.innerHTML = '<span class="sp-nariz-aro"></span><span class="sp-nariz-sello"><svg aria-hidden="true"><use href="#sp-olfato"/></svg></span>'
      + '<span class="sp-nariz-rotulo">' + X('oler') + '<kbd>O</kbd></span>';
    root.setAttribute('aria-label', X('oler_label'));
    return {
      // listo: how much of the wait has gone by (1, it can smell); oliendo: how much scent is left (0, not smelling).
      pon: function (o) {
        var oliendo = o.oliendo > 0;
        marca(root, 'data-oliendo', oliendo);
        marca(root, 'data-listo', !oliendo && o.listo >= 1);
        root.style.setProperty('--listo', Math.max(0, Math.min(1, o.listo == null ? 1 : o.listo)).toFixed(3));
        root.style.setProperty('--queda', Math.max(0, Math.min(1, o.oliendo || 0)).toFixed(3));
      }
    };
  };

  SP.latidos = function (root) {
    root.innerHTML = '<svg class="sp-viva" aria-hidden="true"><use href="#sp-corazon"/></svg><svg class="sp-calma" aria-hidden="true"><use href="#sp-corazon-calma"/></svg>'
      + '<span><b>1.200</b><span>' + X('latidos') + '</span></span>';
    var b = root.querySelector('b');
    return {
      // The heart: 1.200 a minute awake, down to 100 in torpor. The drawing beats as if it were a hundred times slower.
      pon: function (bpm, letargo) {
        // «1.200», with its point: es-ES leaves four figures without one.
        b.textContent = String(bpm).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        marca(root, 'data-letargo', !!letargo);
        root.style.setProperty('--latido', Math.max(0.3, Math.min(1.6, 360 / bpm)).toFixed(2) + 's');
      }
    };
  };

  // The three stones of the entry card. o.nivel: the chosen one; o.abiertos: which can be played; o.marcas: what was left
  // the best time of each level won.
  SP.piedras = function (ul, o, elige) {
    ul.innerHTML = '';
    Object.keys(NIVELES).forEach(function (l) {
      var li = document.createElement('li');
      var b = document.createElement('button');
      var abierto = !!(o.abiertos && o.abiertos[l]);
      var m = o.marcas && o.marcas[l];
      b.type = 'button';
      b.className = 'sp-piedra';
      b.disabled = !abierto;
      b.setAttribute('aria-pressed', l === o.nivel ? 'true' : 'false');
      b.innerHTML = '<svg class="sp-roca" aria-hidden="true"><use href="#sp-piedra-' + l + '"/></svg><span>' + X(NIVELES[l]) + '</span>'
        + (abierto ? '' : '<svg class="sp-sello" aria-hidden="true"><use href="#sp-candado"/></svg>')
        + (m != null ? '<span class="sp-marca" title="' + X('lesobro_titulo') + '"><img src="' + SP.img('azucar') + '" alt="">' + X('lesobro', m) + '</span>' : '');
      if (m != null) { b.setAttribute('aria-label', X(NIVELES[l]) + '. ' + X('lesobro', m)); }
      b.onclick = function () { if (elige) { elige(l); } };
      li.appendChild(b);
      ul.appendChild(li);
    });
  };

  // The end card. Won: the sum of the trip (what it started with, drank and was brought, less what it spent, is what it
  // kept), and a day's sugar against half its weight (12 hexagons are half its weight in the game's numbers).
  // Lost: what happened, and «Otra» ready at once.
  SP.final = function (root, r) {
    var img = '<img src="' + SP.img('azucar') + '" alt="">';
    var op = function (signo, dicho) {
      return '<li class="sp-op"><span aria-hidden="true">' + signo + '</span><span class="sp-oculto">' + dicho + '</span></li>';
    };
    var html;
    if (r.gana) {
      var llenas = Math.max(0, Math.min(12, Math.round(r.porDia)));
      var fila = '';
      for (var k = 0; k < 12; k++) {
        fila += '<i style="--i:' + k + '">' + img + '</i>';
      }
      html = '<div class="sp-velo"></div><div class="sp-tarjeta sp-fin sp-gana" role="dialog" aria-labelledby="sp-fin-titulo">'
        + '<h1 id="sp-fin-titulo">' + X('ha_llegado') + '</h1>'
        // The sum shows where what is left comes from: started + drunk (+ what the creature brought) − spent = left.
        // The signs are said too, for readers.
        + '<details class="mg-detalle"><summary>' + X('detalle') + '</summary>'
        + '<ul class="sp-cuenta sp-suma"><li class="sp-empezo"><b>' + img + r.empezo + '</b><span>' + X('empezo') + '</span></li>'
        + op('+', X('mas')) + '<li><b>' + img + r.bebido + '</b><span>' + X('bebido') + '</span></li>'
        + (r.regalo ? op('+', X('mas')) + '<li class="sp-regalo"><b>' + img + r.regalo + '</b><span>' + X('regalo') + '</span></li>' : '')
        + op('−', X('menos')) + '<li class="sp-gastado"><b>' + img + r.gastado + '</b><span>' + X('gastado') + '</span></li>'
        + op('=', X('igual')) + '<li class="sp-sobra"><b>' + img + r.sobra + '</b><span>' + X('sobro') + '</span></li></ul>'
        + '</details>'
        + '<div class="sp-peso" role="img" aria-label="' + X('azucar_dia_label', llenas) + '">'
        + '<div class="sp-peso-ave"><img class="sp-atras" src="' + SP.img('colibri-entero') + '" alt=""><img class="sp-delante" src="' + SP.img('colibri-entero') + '" alt=""></div>'
        + '<span class="sp-peso-raya"></span>'
        + '<div class="sp-fila" data-llenas="' + llenas + '">' + fila + '</div>'
        + '<p class="sp-peso-dia">' + X('azucar_dia') + '</p><p class="sp-peso-mitad">' + X('mitad') + '</p></div>'
        + '<p class="sp-peso-dice">' + (llenas >= 12 ? X('bebe_mitad') : X('bebe_casi')) + '</p>'
        // «Mejorar marca» apart and small, under «Seguir»: the place is won already, whatever comes after.
        + '<div class="sp-botones"><button type="button" class="btn btn-main" data-accion="seguir"><svg aria-hidden="true"><use href="#sp-seguir"/></svg>' + X('seguir') + '</button></div>'
        + '<button type="button" class="mg-mejorar" data-accion="otra"><svg aria-hidden="true"><use href="#sp-otra"/></svg>' + X('mejorar') + '</button></div>';
    } else if (r.ya) {
      // A play to better the mark, lost: the place stays won, and «Seguir» goes on from here.
      html = '<div class="sp-velo"></div><div class="sp-tarjeta sp-fin" role="dialog" aria-labelledby="sp-fin-titulo">'
        + '<h1 id="sp-fin-titulo">' + (r.porque === 'noche' ? X('pierde_noche') : X('pierde_dia')) + '</h1>'
        + '<p class="mg-ya">' + X('ya') + '</p>'
        + '<div class="sp-botones"><button type="button" class="btn btn-main" data-accion="seguir"><svg aria-hidden="true"><use href="#sp-seguir"/></svg>' + X('seguir') + '</button>'
        + '<button type="button" class="btn sp-secundario" data-accion="otra"><svg aria-hidden="true"><use href="#sp-otra"/></svg>' + X('otra') + '</button></div></div>';
    } else {
      html = '<div class="sp-velo"></div><div class="sp-tarjeta sp-fin" role="dialog" aria-labelledby="sp-fin-titulo">'
        + '<h1 id="sp-fin-titulo">' + (r.porque === 'noche' ? X('pierde_noche') : X('pierde_dia')) + '</h1>'
        + '<ul class="sp-cuenta"><li><b>' + (r.dia || 1) + '</b><span>' + X('de3dias') + '</span></li>'
        + '<li><b>' + img + r.bebido + '</b><span>' + X('bebido') + '</span></li></ul>'
        + '<div class="sp-botones"><button type="button" class="btn btn-main" data-accion="otra"><svg aria-hidden="true"><use href="#sp-otra"/></svg>' + X('otra') + '</button>'
        + '<button type="button" class="btn sp-secundario" data-accion="volver"><svg aria-hidden="true"><use href="#sp-volver"/></svg>' + X('volver') + '</button></div></div>';
    }
    root.innerHTML = html;
    var filas = root.querySelector('.sp-fila');
    if (filas) {
      // The row fills one cell after another, once the card is on screen.
      setTimeout(function () {
        [].slice.call(filas.children, 0, +filas.getAttribute('data-llenas')).forEach(function (c) { c.classList.add('sp-si'); });
      }, 350);
    }
    // With the keys, the main button takes the focus; with a finger or a mouse, no ring is drawn.
    var boton = root.querySelector('.btn-main');
    if (boton && document.body.classList.contains('teclado')) { setTimeout(function () { boton.focus({ preventScroll: true }); }, 50); }
    return root;
  };

  window.TesapeFlyUI = SP;
}());
