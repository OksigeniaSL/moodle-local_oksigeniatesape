/* «Hoja a hoja», the interface's behaviour (7 December 2026). No dependencies; the game calls it with what the
   world says. It only draws: it never decides prices or counts sugar.
     const jar = HH.tarro(element);      jar.pon(9); jar.luna(6); jar.falta(3);
     const btn = HH.boton(element);      btn.pon({ azucar: 9, precio: 12, estado: 'normal' }); btn.no();
     const hollow = HH.hueco(element);   hollow.pon('madura', 0.4); hollow.llega();
     const thought = HH.globo(element); thought.pon('nube'); thought.quita();
   Button states: 'normal', 'sin-precio' (the first root), 'candado' (the acorn before the sapling), 'sin-yemas' (no
   free bud: the next tree is shown) and 'hecho' (the root has its six lengths). Licence: GPL v3 or later. */
(function () {
  'use strict';
  var otra = function (el, cls, ms) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(function () { el.classList.remove(cls); }, ms); };

  // The sugar inside the jar: rows from the bottom, five and four by turns, each hexagon a little turned and moved so it
  // reads as a heap and not as a grid. Same place for the same count, always. Eighteen fill the jar; past that, the
  // jar stays full and the number keeps counting.
  var FILAS = [5, 4, 5, 4];
  var SITIOS = (function () {
    var out = [], y = 58;
    FILAS.forEach(function (n, f) {
      var x0 = n === 5 ? 1 : 12.5, orden = n === 5 ? [2, 1, 3, 0, 4] : [1, 2, 0, 3];
      orden.forEach(function (i, k) {
        var h = (f * 7 + i * 13 + k * 5) % 11;
        out.push({ x: x0 + i * 23 + (h - 5) * 0.35, y: y + ((h % 3) - 1) * 0.9, g: (h - 5) * 2.6, fila: f });
      });
      y -= 19;
    });
    return out;
  }());
  var CABEN = SITIOS.length;

  var tarro = function (root) {
    var dentro = root.querySelector('.hh-tarro-dentro');
    var numero = root.querySelector('.hh-tarro-numero');
    var luna = root.querySelector('.hh-luna');
    var n = 0, coste = null;
    var pinta = function (nuevo) {
      var quiere = Math.min(nuevo, CABEN), hay = dentro.children.length;
      while (hay > quiere) { dentro.lastChild.remove(); hay--; }
      for (var i = hay; i < quiere; i++) {
        var s = document.createElement('img');
        s.src = window.TesapeGrowUrl('interfaz/azucar.webp');
        s.alt = '';
        if (nuevo > n) { s.className = 'hh-cae'; }
        var p = SITIOS[i];
        s.style.left = p.x + 'px';
        s.style.top = p.y + 'px';
        s.style.setProperty('--g', p.g + 'deg');
        s.style.transform = 'rotate(' + p.g + 'deg)';
        s.style.animationDelay = ((i - hay) * 0.05) + 's';
        dentro.appendChild(s);
      }
    };
    var marca = function () {
      if (coste === null) { root.removeAttribute('data-luna'); root.removeAttribute('data-falta'); return; }
      root.setAttribute('data-luna', '');
      var i = Math.max(0, Math.min(coste, CABEN) - 1);
      luna.style.top = (76 + SITIOS[i].y + 1) + 'px';
      if (n < coste) { root.setAttribute('data-falta', ''); } else { root.removeAttribute('data-falta'); }
    };
    return {
      pon: function (nuevo, quieto) {
        var sube = nuevo > n;
        pinta(nuevo);
        n = nuevo;
        numero.textContent = String(n);
        marca();
        if (sube && !quieto) { otra(root, 'hh-bote', 300); }
      },
      luna: function (c) { coste = (c === null || c === undefined) ? null : c; marca(); },
      falta: function (k) {
        var m = document.createElement('div');
        m.className = 'hh-menos';
        m.textContent = '−' + k;
        root.appendChild(m);
        setTimeout(function () { m.remove(); }, 1000);
      }
    };
  };

  var boton = function (el) {
    var precio = el.querySelector('.hh-precio b');
    var lleno = false;
    return {
      pon: function (o) {
        var estado = o.estado || 'normal';
        el.setAttribute('data-estado', estado);
        var cuenta = estado === 'normal' && o.precio > 0;
        var p = cuenta ? Math.min(1, o.azucar / o.precio) : (estado === 'sin-precio' ? 1 : 0);
        el.style.setProperty('--p', p.toFixed(3));
        if (precio && cuenta) { precio.textContent = String(o.precio); }
        var ahora = estado === 'sin-precio' || (cuenta && o.azucar >= o.precio);
        if (ahora) { el.setAttribute('data-lleno', ''); } else { el.removeAttribute('data-lleno'); }
        if (ahora && !lleno && estado === 'normal' && !o.quieto) { otra(el, 'hh-recien', 520); }
        lleno = ahora;
      },
      no: function () { otra(el, 'hh-no', 340); }
    };
  };

  var hueco = function (el) {
    return {
      pon: function (estado, p) {
        el.setAttribute('data-estado', estado);
        el.style.setProperty('--p', String(p || 0));
      },
      llega: function () { el.setAttribute('data-estado', 'llena'); otra(el, 'hh-llega', 600); }
    };
  };

  // The Embrollo's thought bubble at night: what he is getting ready for tomorrow, with the drawing.
  var MANANA = { nube: 'una nube', oruga: 'orugas', agua: 'el agua baja', hilos: 'hilos en las hojas', nubarron: 'el nubarrón' };
  var globo = function (el) {
    var img = el.querySelector('.hh-globo-dibujo');
    return {
      pon: function (clave) {
        img.src = window.TesapeGrowUrl('interfaz/iconos/icon.grow.next.' + clave + '.webp');
        img.alt = 'Mañana, ' + (MANANA[clave] || clave);
        el.hidden = false;
        otra(el, 'hh-aparece', 520);
      },
      quita: function () { el.hidden = true; }
    };
  };

  window.TesapeGrowUI = { tarro: tarro, boton: boton, hueco: hueco, globo: globo, caben: CABEN };
}());
