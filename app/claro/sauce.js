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
 * The willow in the pot, on a page of the druid's notebook: a willow of 2 kilos planted in 90 kilos of soil, given
 * only water. Each touch of «Un año más» is a year: the willow grows in its pot (six drawings, the pot always the same)
 * and its kilos go up; after five, the soil is weighed: 57 grams less. The duel said the oak does not eat soil; here it
 * is seen with the numbers of the real experiment.
 *
 *   var w = CL.sauce(frame, {dibujos: folder or function(name), textos: {}, alPaso: function(paso) {…}});
 *   w.abre().then(function() { … });   // resolved on «Seguir», once the soil is weighed
 *   w.cierra();
 *
 * alPaso is told 'empieza', 'anio1' to 'anio5', 'pesada' and 'fin', and may return a promise (what the druid says
 * then): the page waits for it before the next button shows.
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function () {
  'use strict';
  var CL = window.CL = window.CL || {};
  CL.src = CL.src || function (ruta, name) {
    return typeof ruta === 'function' ? ruta(name) : ruta + name + '.webp';
  };

  // The kilos of the willow at the start and after each year (the experiment's 5 pounds to 169, in kilos; the years
  // between, as its six drawings grow: more leaves, more growth), and the soil before and after.
  var SAUCE = [2, 8, 20, 38, 57, 77];
  var TIERRA = [90, 89.943];
  var TEXTOS = {titulo: 'El sauce de la maceta', anio: 'Un año más', cuenta: 'Año {$a} de 5', sauce: 'El sauce',
    tierra: 'La tierra', pesar: 'Pesar la tierra', kilos: '{$a} kg', menos: '57 g menos', seguir: 'Seguir'};

  function menos() {
    return document.documentElement.getAttribute('data-movimiento') === 'menos' ||
      document.body.getAttribute('data-movimiento') === 'menos' ||
      (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function el(tag, cls, padre, texto) {
    var e = document.createElement(tag);
    if (cls) {
      e.className = cls;
    }
    if (texto !== undefined) {
      e.textContent = texto;
    }
    if (padre) {
      padre.appendChild(e);
    }
    return e;
  }

  CL.sauce = function (marco, op) {
    op = op || {};
    var ruta = op.dibujos || 'dibujos/';
    var tx = {};
    Object.keys(TEXTOS).forEach(function (k) {
      tx[k] = (op.textos && op.textos[k]) || TEXTOS[k];
    });
    var X = function (k, a) {
      return String(tx[k]).replace('{$a}', a);
    };
    // The kilos in the page's language (89,943 here is 89.943 in English).
    var lang = document.documentElement.lang || 'es';
    var kg = function (n) {
      return X('kilos', Number(n).toLocaleString(lang, {minimumFractionDigits: n % 1 ? 3 : 0, maximumFractionDigits: 3}));
    };
    var paso = function (nombre) {
      var r = op.alPaso ? op.alPaso(nombre) : null;
      return r && r.then ? r : Promise.resolve();
    };
    // Six drawings of the willow growing, where they have come; else the one willow of the notebook, growing whole.
    var propios = [1, 2, 3, 4, 5, 6].map(function (n) {
      return CL.src(ruta, 'sauce-' + n);
    });
    var tiene = typeof ruta === 'function' ? !!ruta('sauce-1') : true;

    var raiz = el('div', 'cl-cuaderno cl-sauce', marco);
    raiz.hidden = true;
    el('div', 'cl-cuaderno-velo', raiz);
    var caja = el('div', 'cl-cuaderno-caja', raiz);
    var hoja = el('div', 'cl-hoja', caja);
    hoja.style.backgroundImage = 'url("' + CL.src(ruta, 'pagina') + '")';
    hoja.setAttribute('role', 'group');
    hoja.setAttribute('aria-label', tx.titulo);
    el('p', 'cl-hoja-pregunta cl-sauce-titulo', hoja, tx.titulo);

    // The willow in its pot, with its kilos under it.
    var izq = el('div', 'cl-sauce-lado cl-sauce-arbol', hoja);
    var marcoArbol = el('div', 'cl-sauce-dibujo', izq);
    var dibujos = [];
    if (tiene) {
      propios.forEach(function (src, i) {
        var img = el('img', 'cl-sauce-fase' + (i === 0 ? ' cl-sauce-ahora' : ''), marcoArbol);
        img.src = src;
        img.alt = '';
        dibujos.push(img);
      });
    } else {
      var uno = el('img', 'cl-sauce-fase cl-sauce-ahora cl-sauce-uno', marcoArbol);
      uno.src = CL.src(ruta, 'sauce');
      uno.alt = '';
      dibujos.push(uno);
    }
    var pesoSauce = el('p', 'cl-sauce-peso', izq);
    el('span', '', pesoSauce, tx.sauce);
    var kgSauce = el('b', '', pesoSauce, kg(SAUCE[0]));

    // The soil, weighed at the start; weighed again at the end.
    var der = el('div', 'cl-sauce-lado cl-sauce-tierra', hoja);
    var marcoBascula = el('div', 'cl-sauce-dibujo', der);
    var bascula = el('img', 'cl-sauce-bascula', marcoBascula);
    bascula.src = CL.src(ruta, typeof ruta === 'function' && !ruta('bascula') ? 'terron-grande' : 'bascula');
    bascula.alt = '';
    var pesoTierra = el('p', 'cl-sauce-peso', der);
    el('span', '', pesoTierra, tx.tierra);
    var kgTierra = el('b', '', pesoTierra, kg(TIERRA[0]));
    var resta = el('p', 'cl-sauce-menos', der, tx.menos);
    resta.hidden = true;

    var pie = el('div', 'cl-sauce-pie', caja);
    var cuenta = el('p', 'cl-sauce-cuenta', pie, '');
    cuenta.setAttribute('aria-live', 'polite');
    var boton = el('button', 'btn btn-main cl-sauce-boton', pie, tx.anio);
    boton.type = 'button';
    boton.hidden = true;

    var anio = 0;
    var forma = '';
    function ajusta() {
      var w = marco.clientWidth, h = marco.clientHeight;
      if (!w || !h) {
        return;
      }
      var nueva = w >= h ? 'ancho' : 'alto';
      var pw = nueva === 'ancho' ? 1040 : 640, ph = nueva === 'ancho' ? 600 : 900, pieAlto = 128;
      // Under the counter of the path and the way out, as the notebook.
      var arriba = 0;
      var top0 = marco.getBoundingClientRect().top;
      document.querySelectorAll('.pl-contador, .pl-salida').forEach(function (e) {
        var r = e.getBoundingClientRect();
        if (r.height && r.bottom > top0) {
          arriba = Math.max(arriba, r.bottom - top0 + 6);
        }
      });
      var k = Math.min(w * .94 / pw, ((h - arriba) * .96) / (ph + pieAlto));
      caja.style.width = pw + 'px';
      caja.style.height = (ph + pieAlto) + 'px';
      caja.style.transform = 'translate(-50%, -50%) translateY(' + (arriba / 2).toFixed(1) + 'px) scale(' + k.toFixed(4) + ')';
      if (nueva !== forma) {
        forma = nueva;
        raiz.setAttribute('data-forma', forma);
        hoja.style.width = pw + 'px';
        hoja.style.height = ph + 'px';
      }
    }

    // The kilos go up one by one to the year's, as a scale needle does.
    function cuentaHasta(b, desde, hasta) {
      if (menos()) {
        b.textContent = kg(hasta);
        return;
      }
      var t0 = performance.now(), dura = 700;
      (function anda() {
        var f = Math.min(1, (performance.now() - t0) / dura);
        b.textContent = kg(Math.round(desde + (hasta - desde) * f));
        if (f < 1 && raiz.isConnected) {
          requestAnimationFrame(anda);
        }
      })();
    }

    function crece() {
      var antes = SAUCE[anio];
      anio++;
      cuenta.textContent = X('cuenta', anio);
      if (dibujos.length > 1) {
        dibujos.forEach(function (d, i) {
          d.classList.toggle('cl-sauce-ahora', i === anio);
        });
      } else {
        // One drawing only: it grows whole, from a little one.
        dibujos[0].style.setProperty('--crece', String(.45 + anio * .11));
      }
      raiz.classList.remove('cl-sauce-brota');
      void raiz.offsetWidth;
      raiz.classList.add('cl-sauce-brota');
      cuentaHasta(kgSauce, antes, SAUCE[anio]);
    }

    var listo = null;
    var abierta = new Promise(function (r) {
      listo = r;
    });
    boton.onclick = function () {
      boton.disabled = true;
      if (anio < 5) {
        crece();
        paso('anio' + anio).then(function () {
          boton.textContent = anio < 5 ? tx.anio : tx.pesar;
          boton.disabled = false;
          boton.focus();
        });
      } else if (anio === 5) {
        anio = 6;
        raiz.classList.add('cl-sauce-pesando');
        setTimeout(function () {
          kgTierra.textContent = kg(TIERRA[1]);
          resta.hidden = false;
          raiz.classList.add('cl-sauce-pesada');
          paso('pesada').then(function () {
            return paso('fin');
          }).then(function () {
            boton.textContent = tx.seguir;
            boton.disabled = false;
            boton.focus();
          });
        }, menos() ? 0 : 900);
      } else {
        listo();
      }
    };

    var observa = window.ResizeObserver ? new ResizeObserver(ajusta) : null;
    return {
      abre: function () {
        raiz.hidden = false;
        ajusta();
        if (observa) {
          observa.observe(marco);
        } else {
          window.addEventListener('resize', ajusta);
        }
        void raiz.offsetWidth;
        raiz.classList.add('abierto');
        if (dibujos.length === 1) {
          dibujos[0].style.setProperty('--crece', '.45');
        }
        paso('empieza').then(function () {
          boton.hidden = false;
          boton.focus();
        });
        return abierta;
      },
      cierra: function () {
        if (observa) {
          observa.disconnect();
        } else {
          window.removeEventListener('resize', ajusta);
        }
        raiz.remove();
      },
      boton: function () {
        return boton;
      }
    };
  };
})();
