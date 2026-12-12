/* «Estantes revueltos», the interface's behaviour (9 December 2026), as the node shelf of the plugin uses it
   (app/shelf/game.js): the pictures come by key (EST.src, the art packs of the site) and the words by key (EST.t, the
   language strings). No dependencies; the game calls it with what the simulator says. It only draws: it never counts,
   places nor decides anything.
     EST.seres = 'arte/seres/being.';  EST.caras = { d: 'arte/portrait.druida-mayor.webp', e: 'arte/cara-embrollo.webp' };
     const libros = EST.libros($('libros'));  libros.pon(5);  libros.coloca({ nombre: 'Vertebrados', clave: 'vert', grupo: 'vert', cuenta: 4 });
     const despues = EST.despues($('despues'));  despues.pon([{ ser: 'ardilla', rasgo: 'pelo' }, { ser: 'tiburon', rasgo: 'aletas' }], 41);
     const habla = EST.bocadillo($('bocadillo'));  habla.di('e', '¡El que vuela, con los que vuelan!');  habla.calla();
     const mano = EST.mano($('mano'));  mano.pon(674, 602, 'Toca una balda');  mano.quita();
     EST.premio($('premio'));  EST.salas($('salas'), { sala: 'sala', abiertas: { sala: true }, marcas: { sala: 28 } }, elige);   (marcas: beings used)
     EST.final($('final'), { gana: true, sala: 'sala', libros: 5, meta: 5, usados: 28, marca: 28, nueva: true });
     EST.ph.conRasgo(scene, cont, img, 'ardilla', 'pelo', 82);  EST.ph.lupa(scene, 82);  EST.ph.dibujo('ardilla', 82, 0)
   Licence: GPL v3 or later. */
(function () {
  'use strict';
  var EST = {
    seres: 'arte/seres/being.',
    // The drawn spines (icon.shelf.book.<clave>); the 2x ones are sharper on a big screen
    lomos: 'arte/estantes/libros/icon.shelf.book.',
    // each book's spine by its name, when the game does not send its key
    CLAVES: { Vertebrados: 'vert', Invertebrados: 'inv', 'Mamíferos': 'mam', Aves: 'ave', Peces: 'pez', Anfibios: 'anf', Reptiles: 'rep',
      Insectos: 'ins', 'Arácnidos': 'ara', Moluscos: 'mol', 'Crustáceos': 'cru', Gusanos: 'gus' },
    caras: { d: 'arte/portrait.druida-mayor.webp', e: 'arte/cara-embrollo.webp' },
    quien: { d: 'La druida', e: 'El Embrollo' },
    SALAS: { sala: 'La sala grande', sotano: 'El sótano', atico: 'El ático' },
    ORDEN: ['sala', 'sotano', 'atico'],
    // The datum of each room on the end card (estantes.md, §4); the game may send its own text in r.dato.
    DATOS: {
      sala: 'El murciélago es un mamífero: pelo y leche.',
      sotano: 'De cada cien animales, unos 97 no tienen huesos.',
      atico: 'Uno de cada cuatro animales con nombre es un escarabajo.'
    }
  };
  // A picture by its kind and key: the game points it at the art packs of the site.
  EST.src = function (kind, key) {
    if (kind === 'lomo') { return EST.lomos + key + '.webp'; }
    if (kind === 'cara') { return EST.caras[key]; }
    if (kind === 'mano') { return 'arte/mano.svg'; }
    return EST.seres + key + '.webp';
  };
  // A text by its key, with the words of the page apart if the game gives none.
  EST.t = function (key, dflt) { return dflt; };
  var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var icono = function (id, cls) { return '<svg class="' + (cls || '') + '" aria-hidden="true"><use href="#' + id + '"/></svg>'; };
  var teclado = function () { return !!document.querySelector('.tesape-shelf.teclado'); };

  // How tall each being is in its drawing (a share of the 256 px image; all stand on its foot): the drawing is sized so
  // that the being stands on its label and fills what is left of the card, wide ones (the dolphin) as wide ones.
  EST.ALTO = { abeja: .92, aguila: .87, almeja: .72, anguila: .25, arana: .91, ardilla: .92, avestruz: .92, babosa: .43, buho: .92, caballitodemar: .92, calamar: .39, camaleon: .76, cangrejo: .74, caracol: .56, cocodrilo: .41, conejo: .92, culebra: .71, delfin: .43, escarabajo: .52, escorpion: .80, garrapata: .87, gorrion: .77, hormiga: .60, lagartija: .61, libelula: .73, lombriz: .77, mariposa: .64, mariquita: .70, murcielago: .73, opilion: .76, ornitorrinco: .41, paloma: .92, pezcolores: .67, pinguino: .92, pulpo: .82, rana: .70, raton: .88, salamandra: .60, salmon: .62, saltamontes: .54, sanguijuela: .63, sapo: .70, tiburon: .36, tortuga: .66, triton: .30, trucha: .37, zorro: .64 };
  // The label's lines: two words that do not fit one line (piel húmeda, toma leche), two; the rest, one.
  var lineas = function (t) { return String(t).indexOf(' ') > 0 && String(t).length > 8 ? 2 : 1; };
  // A word of nine letters or more (caparazón) does not fit a card's label at the usual size: it goes a little smaller.
  var largo = function (t) { return String(t).split(' ').some(function (w) { return w.length >= 9; }); };

  // A being on its card. With its trait written under it, or the magnifier of the attic (and the trait once looked at).
  EST.piezaHtml = function (ser, o) {
    o = o || {};
    var at = ' class="es-pieza' + (o.cls ? ' ' + o.cls : '') + '" style="--alto:' + (EST.ALTO[ser] || 0.92) + (o.s ? ';--s:' + o.s : '') + '"'
      + (o.rasgo ? ' data-rasgo="' + lineas(o.rasgo) + '"' : '') + (o.lupa ? ' data-lupa' : '') + (o.mirado ? ' data-mirado' : '');
    return '<figure' + at + '><img src="' + EST.src('ser', ser) + '" alt="">'
      + (o.rasgo ? '<figcaption class="es-rasgo' + (largo(o.rasgo) ? ' es-rasgo-largo' : '') + '">' + esc(o.rasgo) + '</figcaption>' : '')
      + (o.lupa ? '<span class="es-lupa" title="Míralo de cerca">' + icono('es-lupa') + '</span>' : '') + '</figure>';
  };
  EST.pieza = function (ser, o) {
    var d = document.createElement('div');
    d.innerHTML = EST.piezaHtml(ser, o);
    return d.firstChild;
  };

  // A book: the drawn spine of its group or class, its name on the label and how many came in.
  // de: under the name of a book of a big group, the two classes it joined («mamíferos y aves»).
  var lomo = function (clave, nombre, cuenta, de) {
    return '<span class="es-lomo"><img class="es-lomo-img" src="' + EST.src('lomo', clave) + '" alt="">'
      + (cuenta != null ? '<span class="es-cuantos">' + cuenta + '</span>' : '') + '<span class="es-tejuelo' + (de ? ' es-tejuelo-de' : '') + '">' + esc(nombre)
      + (de ? '<small>' + esc(de) + '</small>' : '') + '</span></span>';
  };

  // The books of the room: one hollow per book; placed in order, each with its name and how many came in.
  EST.libros = function (el) {
    el.classList.add('es-libros');
    el.innerHTML = '<div class="es-libros-cabeza"><h2>' + esc(EST.t('libros', 'Libros')) + '</h2><span class="es-libros-van"></span></div><ol class="es-estante" aria-label="' + esc(EST.t('librosdelasala', 'Libros de la sala')) + '"></ol>';
    var van = el.querySelector('.es-libros-van'), ol = el.querySelector('ol');
    var meta = 0, puestos = 0;
    var cuenta = function () {
      van.innerHTML = '<b>' + puestos + '</b> de ' + meta;
      if (puestos >= meta && meta) { el.setAttribute('data-lleno', ''); } else { el.removeAttribute('data-lleno'); }
    };
    return {
      pon: function (n) {
        meta = n; puestos = 0;
        ol.setAttribute('data-n', n > 8 ? 10 : (n > 5 ? 8 : 5));
        var h = '';
        for (var i = 0; i < n; i++) { h += '<li class="es-libro es-hueco" aria-label="Libro ' + (i + 1) + ', por colocar"><span class="es-lomo"></span></li>'; }
        ol.innerHTML = h;
        cuenta();
      },
      // { nombre: 'Vertebrados' | 'Insectos'…, clave: 'vert' | 'inv' | the class ('ins'…), grupo: 'vert' | 'inv',
      //   cuenta: how many beings came in }; i, if not the next
      coloca: function (b, i) {
        var li = ol.children[i == null ? puestos : i];
        if (!li) { return; }
        li.className = 'es-libro es-puesto';
        li.setAttribute('data-grupo', b.grupo);
        li.setAttribute('aria-label', b.nombre + (b.de ? ' (' + b.de + ')' : '') + ', ' + b.cuenta + (b.cuenta === 1 ? ' ser' : ' seres'));
        li.innerHTML = lomo(b.clave || EST.CLAVES[b.nombre] || b.grupo, b.nombre, b.cuenta, b.de);
        if (!b.quieto) {
          li.setAttribute('data-recien', '');
          setTimeout(function () { li.removeAttribute('data-recien'); }, 1500);
        }
        puestos = Math.min(meta, (i == null ? puestos : i) + 1);
        cuenta();
      }
    };
  };

  // «Después»: the two that come, the next one bigger, and how many are left in the sack. In the attic, no trait:
  // lista = [{ ser, rasgo: null }].
  EST.despues = function (el) {
    el.classList.add('es-despues');
    el.innerHTML = '<h2>' + esc(EST.t('despues', 'Después')) + '</h2><div class="es-cola"></div><p class="es-saco">' + icono('es-saco') + '<span>' + esc(EST.t('saco', 'En el saco')) + '</span><b></b></p>';
    var cola = el.querySelector('.es-cola'), saco = el.querySelector('.es-saco b');
    return {
      pon: function (lista, enSaco) {
        if (enSaco != null) { saco.textContent = enSaco; }
        var h = '';
        for (var i = 0; i < lista.length; i++) {
          if (i) { h += '<svg class="es-cola-flecha" aria-hidden="true" viewBox="0 0 48 36"><path d="M10 26 24 12 38 26" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>'; }
          h += EST.piezaHtml(lista[i].ser, { rasgo: lista[i].rasgo });
        }
        cola.innerHTML = h;
      }
    };
  };

  // Who speaks: the face and the name, so the Embrollo's lie never reads as a rule of the game.
  EST.bocadillo = function (el) {
    if (!el.querySelector('p')) { el.innerHTML = '<i></i><div><b class="quien"></b><p></p></div>'; }
    var cara = el.querySelector('i');
    return {
      di: function (quien, texto) {
        el.className = quien === 'e' ? 'embrollo' : '';
        cara.style.backgroundImage = 'url("' + EST.src('cara', quien) + '")';
        el.querySelector('.quien').textContent = EST.quien[quien];
        el.querySelector('p').textContent = texto;
        el.hidden = false;
      },
      calla: function () { el.hidden = true; }
    };
  };

  // The hand that shows: (x, y) is its fingertip, in scene pixels; under it, two words at most.
  EST.mano = function (el) {
    if (!el.querySelector('img')) { el.innerHTML = '<i></i><img src="' + EST.src('mano', '') + '" alt=""><span></span>'; }
    return {
      pon: function (x, y, texto) {
        el.style.left = x + 'px';
        el.style.top = y + 'px';
        el.querySelector('span').textContent = texto || '';
        el.hidden = false;
      },
      quita: function () { el.hidden = true; }
    };
  };

  // The prize of the way in: three relatives on a plank, each with its trait, one that flies, one that climbs and one
  // that swims; all three, mammals. That is the game. lista: [{ ser, rasgo }], or these three.
  EST.premio = function (el, lista) {
    el.classList.add('es-premio');
    lista = lista || [{ ser: 'murcielago', rasgo: 'pelo' }, { ser: 'ardilla', rasgo: 'pelo' }, { ser: 'delfin', rasgo: 'toma leche' }];
    el.innerHTML = lista.map(function (b) { return EST.piezaHtml(b.ser, { rasgo: b.rasgo }); }).join('');
  };

  // The three rooms, each with its drawing; its best mark under it (with how few beings it was put in order), or locked.
  EST.salas = function (ul, o, elige) {
    ul.classList.add('es-salas');
    ul.innerHTML = '';
    EST.ORDEN.forEach(function (s) {
      var abierta = !!(o.abiertas && o.abiertas[s]);
      var m = o.marcas ? o.marcas[s] : null;
      var li = document.createElement('li');
      var b = document.createElement('button');
      b.type = 'button';
      // With soloEsta, only the room chosen is played from here: the others open are played from their own stone.
      b.disabled = !abierta || (!!o.soloEsta && s !== o.sala);
      b.setAttribute('aria-pressed', s === o.sala ? 'true' : 'false');
      b.innerHTML = icono('es-sala-' + (s === 'sala' ? 'grande' : s), 'es-sala') + '<span>' + EST.SALAS[s] + '</span>'
        + (abierta ? '' : icono('es-candado', 'es-candado'))
        + (m != null ? '<span class="es-marca" title="' + esc(EST.t('marcatitulo', 'Los seres que usaste la mejor vez')) + '">' + esc(EST.t('ordenadacon', 'Ordenada con {n} seres').replace('{n}', m)).replace(/ (\d+) /, ' $1&nbsp;') + '</span>'
          : '<span class="es-marca es-marca-nueva">' + esc(abierta ? EST.t('porordenar', 'Por ordenar') : EST.t('cerrada', 'Cerrada')) + '</span>');
      if (m != null) { b.setAttribute('aria-label', EST.SALAS[s] + '. ' + EST.t('ordenadacon', 'Ordenada con {n} seres').replace('{n}', m)); }
      b.onclick = function () { if (elige) { elige(s); } };
      li.appendChild(b);
      ul.appendChild(li);
    });
  };

  // The datum of each room, drawn.
  var DIBUJO = {
    // the bat goes to the mammals' book (it has hair), not to the birds' (though it flies)
    sala: function () {
      return '<div class="es-dato es-dato-sala" role="img" aria-label="El murciélago va al libro de los mamíferos, no al de las aves">'
        + EST.piezaHtml('murcielago', { rasgo: 'pelo' })
        + '<svg class="es-flechas" viewBox="0 0 150 170" aria-hidden="true">'
        + '<path d="M8 82C40 70 70 40 112 36" stroke="#f3d79a" stroke-width="4" stroke-dasharray="3 9" stroke-linecap="round" fill="none" opacity=".6"/>'
        + '<path d="M8 90C44 102 76 130 116 132" stroke="#f3d79a" stroke-width="6" stroke-linecap="round" fill="none"/>'
        + '<path d="M104 120 120 132 104 144" stroke="#f3d79a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
        + '<use href="#es-no" x="52" y="30" width="34" height="34"/><use href="#es-hecho" x="52" y="96" width="38" height="38"/></svg>'
        + '<div class="es-dos"><div class="es-libro es-puesto es-no-va" data-grupo="vert">' + lomo('ave', EST.t('ave', 'Aves')) + '</div>'
        + '<div class="es-libro es-puesto" data-grupo="vert">' + lomo('mam', EST.t('mam', 'Mamíferos')) + '</div></div></div>';
    },
    // a hundred animals: ninety-seven in the green of the books without bones, three in the gold of the ones with
    sotano: function () {
      var h = '', oro = { 27: 1, 64: 1, 91: 1 };
      for (var i = 0; i < 100; i++) { h += '<i' + (oro[i] ? ' class="es-hueso"' : '') + '></i>'; }
      return '<div class="es-dato es-dato-sotano" role="img" aria-label="De cien animales, 97 sin huesos y 3 con huesos">'
        + '<div class="es-cien">' + h + '</div><ul class="es-leyenda"><li class="es-sin"><b>97</b>sin huesos</li><li class="es-con"><b>3</b>con huesos</li></ul></div>';
    },
    // four named animals, and one of them is a beetle
    atico: function () {
      return '<div class="es-dato es-dato-atico" role="img" aria-label="De cada cuatro animales con nombre, uno es un escarabajo"><div class="es-cuatro">'
        + EST.piezaHtml('mariposa') + EST.piezaHtml('escarabajo', { cls: 'es-este' }) + EST.piezaHtml('rana') + EST.piezaHtml('gorrion')
        + '</div><div class="es-llave"><span>1 de cada 4</span></div></div>';
    }
  };

  // The end card. Won: the count (the books, the beings used, and the mark: with how few the room was ever ordered,
  // «Nueva» when it is this time's), the datum of the room drawn and said, Seguir and Mejorar marca. Lost: what
  // happened, how far it got, Otra and Volver.
  // r = { gana, sala, libros, meta, usados, marca, nueva, porque: 'lleno' | 'saco', dato, ya (won before, in this opening) }
  EST.final = function (root, r) {
    var h = '<div class="es-velo"></div><div class="es-tarjeta es-fin' + (r.gana ? '' : ' es-fin-pierde') + '" role="dialog" aria-labelledby="es-fin-titulo">';
    if (r.gana) {
      h += '<h1 id="es-fin-titulo">' + esc(EST.t('ordenada', '¡Sala ordenada!')) + '</h1>'
        + '<ul class="es-cuenta"><li><b>' + icono('es-libro') + esc(EST.t('nde', '{a} de {b}').replace('{a}', r.libros).replace('{b}', r.meta)) + '</b><span>' + esc(EST.t('libros', 'Libros')) + '</span></li>'
        + '<li><b>' + r.usados + '</b><span>' + esc(EST.t('usados', 'Seres que usaste')) + '</span></li>'
        + '<li class="es-marca-fin">' + (r.nueva ? '<span class="es-nueva">' + esc(EST.t('nueva', 'Nueva')) + '</span>' : '') + '<b>' + r.marca + '</b><span>' + esc(EST.t('marca', 'Tu mejor marca')) + '</span></li></ul>'
        + (DIBUJO[r.sala] ? DIBUJO[r.sala]() : '')
        + '<p class="es-dato-dice">' + esc(r.dato || EST.DATOS[r.sala] || '') + '</p>'
        // «Mejorar marca» apart and small, under «Seguir»: the room is won already, whatever comes after.
        + '<div class="es-botones"><button type="button" class="btn btn-main" data-accion="seguir">' + icono('es-seguir') + esc(EST.t('seguir', 'Seguir')) + '</button></div>'
        + '<button type="button" class="mg-mejorar" data-accion="otra">' + icono('es-otra') + esc(EST.t('mejorar', 'Mejorar marca')) + '</button>';
    } else {
      h += '<h1 id="es-fin-titulo">' + esc(r.porque === 'saco' ? EST.t('finsaco', 'Se acabó el saco') : EST.t('finlleno', 'El estante se llenó')) + '</h1>'
        + '<ul class="es-cuenta"><li><b>' + icono('es-libro') + esc(EST.t('nde', '{a} de {b}').replace('{a}', r.libros).replace('{b}', r.meta)) + '</b><span>' + esc(EST.t('libros', 'Libros')) + '</span></li>'
        + '<li><b>' + r.usados + '</b><span>' + esc(EST.t('usados', 'Seres que usaste')) + '</span></li></ul>'
        // A play to better the mark, lost: the room stays won, and «Seguir» goes on from here.
        + (r.ya ? '<p class="mg-ya">' + esc(EST.t('ya', 'Ya lo ganaste: tu marca sigue.')) + '</p>'
          + '<div class="es-botones"><button type="button" class="btn btn-main" data-accion="seguir">' + icono('es-seguir') + esc(EST.t('seguir', 'Seguir')) + '</button>'
          + '<button type="button" class="btn es-secundario" data-accion="otra">' + icono('es-otra') + esc(EST.t('otra', 'Otra')) + '</button></div>'
          : '<div class="es-botones"><button type="button" class="btn btn-main" data-accion="otra">' + icono('es-otra') + esc(EST.t('otra', 'Otra')) + '</button>'
          + '<button type="button" class="btn es-secundario" data-accion="volver">' + icono('es-volver') + esc(EST.t('volver', 'Volver')) + '</button></div>');
    }
    root.innerHTML = h + '</div>';
    root.hidden = false;
    if (teclado()) {
      var b = root.querySelector('.btn-main');
      if (b) { b.focus(); }
    }
    return root;
  };

  // ---------- For the Phaser pieces: the same label and magnifier, drawn on the canvas ----------
  // Everything relative to the centre of a card of side `lado` (82 on the shelf).
  EST.ph = {
    TINTA: 0x4a2f17, LETRA: '#fff1cf', LATON: 0xd9a441, FAROL: 0xffc857, OSCURO: 0x3a2a14,
    // Where the being's drawing goes on its card, as on the page: standing on its label (altoRasgo, the label's height,
    // 0 if none), as big as fits between the label and the card's top. Returns the image's centre y and its side.
    dibujo: function (ser, lado, altoRasgo) {
      lado = lado || 82;
      var suelo = altoRasgo ? lado / 2 - lado * 0.05 - altoRasgo - lado * 0.02 : lado / 2 - lado * 0.06;
      var area = suelo - (-lado / 2 + lado * 0.05);
      var s = Math.min(lado * 0.98, area / (EST.ALTO[ser] || 0.92));
      return { y: suelo - s / 2, lado: s };
    },
    // The label and the drawing at once: adds the label to the card's container and puts the image over it.
    conRasgo: function (scene, cont, img, ser, texto, lado) {
      var r = EST.ph.rasgo(scene, texto, lado);
      cont.add(r);
      var d = EST.ph.dibujo(ser, lado, r.getData('alto'));
      img.y = d.y;
      img.setDisplaySize(d.lado, d.lado);
      return r;
    },
    // The trait: a dark label across the foot of the card, one or two lines, never wider than the card.
    rasgo: function (scene, texto, lado) {
      lado = lado || 82;
      var ancho = lado * 0.9, pie = lado / 2 - lado * 0.05;
      var cabe = ancho - lado * 0.08, cuerpo = lado * 0.175;
      var t = scene.add.text(0, 0, texto, {
        fontFamily: 'Lexend', fontSize: Math.round(cuerpo) + 'px', fontStyle: '700', color: EST.ph.LETRA, align: 'center',
        lineSpacing: -2, wordWrap: { width: cabe }
      }).setOrigin(0.5, 1);
      // no word is ever cut: the longest word must fit on its line, or the letters go smaller
      var palabra = String(texto).split(' ').reduce(function (a, w) { return w.length > a.length ? w : a; }, '');
      var mide = scene.add.text(0, 0, palabra, { fontFamily: 'Lexend', fontSize: Math.round(cuerpo) + 'px', fontStyle: '700' });
      if (mide.width > cabe) { t.setFontSize(Math.floor(cuerpo * cabe / mide.width) + 'px'); }
      mide.destroy();
      var alto = t.height + lado * 0.05;
      t.setPosition(0, pie - lado * 0.02);
      var g = scene.add.graphics();
      g.fillStyle(EST.ph.TINTA, 1);
      g.fillRoundedRect(-ancho / 2, pie - alto, ancho, alto, lado * 0.08);
      var c = scene.add.container(0, 0, [g, t]);
      c.setData('alto', alto);
      return c;
    },
    // The magnifier on the card's corner: lantern disc, brass ring, clear glass, wooden handle. o.late: it breathes.
    lupa: function (scene, lado, o) {
      lado = lado || 82;
      var r = lado * 0.25, x = lado * 0.39, y = -lado * 0.39;
      var g = scene.add.graphics();
      g.fillStyle(0x000000, 0.3); g.fillCircle(0, 4, r + 3);
      g.fillStyle(EST.ph.OSCURO, 1); g.fillCircle(0, 0, r + 3);
      g.fillStyle(EST.ph.FAROL, 1); g.fillCircle(0, 0, r);
      var hx = r * 0.18, hy = r * 0.18, ex = r * 0.62, ey = r * 0.62;
      g.lineStyle(r * 0.3, EST.ph.OSCURO, 1); g.lineBetween(hx, hy, ex, ey);
      g.fillStyle(EST.ph.OSCURO, 1); g.fillCircle(ex, ey, r * 0.15);
      g.lineStyle(r * 0.16, 0x8a5a2c, 1); g.lineBetween(hx + 1, hy + 1, ex - 1, ey - 1);
      g.fillStyle(EST.ph.OSCURO, 1); g.fillCircle(-r * 0.14, -r * 0.14, r * 0.52);
      g.fillStyle(0xcfeaf7, 1); g.fillCircle(-r * 0.14, -r * 0.14, r * 0.43);
      g.lineStyle(r * 0.11, EST.ph.LATON, 1); g.strokeCircle(-r * 0.14, -r * 0.14, r * 0.38);
      g.lineStyle(r * 0.09, 0xffffff, 0.95); g.beginPath(); g.arc(-r * 0.14, -r * 0.14, r * 0.24, Math.PI * 1.05, Math.PI * 1.45); g.strokePath();
      var c = scene.add.container(x, y, [g]);
      if (!o || o.late !== false) {
        scene.tweens.add({ targets: c, scale: 1.12, angle: -8, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
      return c;
    }
  };

  window.TesapeShelfUI = EST;
})();
