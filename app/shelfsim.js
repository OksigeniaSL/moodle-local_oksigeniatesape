/**
 * shelfsim: the rules of «Estantes revueltos» and nothing else. No Phaser, no DOM, no clock, no Math.random.
 *
 * - Whole numbers only. One step is a tenth of a second.
 * - The same seed gives the same sack of beings; the same sack and the same drops give the same play, here and in
 *   PHP. Ported line by line to classes/local/shelfsim.php: plain arrays and objects, idiv(), the
 *   31-bit generator of rnd(), fixed orders everywhere.
 *
 * The shelf is a grid of COLS columns and ROWS rows. A being hangs from the Embrollo's thread; the student drops it in a
 * column and it falls to the lowest free cell. Two neighbours fuse when they are kin:
 *   - two beings of the same class make the class card (two mammals: «Mamíferos», 2);
 *   - a being next to the card of its class joins it (the card counts one more);
 *   - two cards of the same class join;
 *   - two cards of different classes of the same big group (Mamíferos and Aves: vertebrates) make the big group, which
 *     goes to its book on the library wall and leaves the shelf: that is a book placed.
 * A being next to a card of another class does not fuse, even inside the same big group: the bat joins the mammals,
 * not the birds. The chain goes on while something fuses; each link counts for the score.
 *
 * The page draws what the state says and what state.ev tells (the events of the last move); it never decides.
 *
 *   var sack = ShelfSim.sack('sala', seed);
 *   var s = ShelfSim.start('sala', sack, {ease: 0, calm: 0});
 *   ShelfSim.drop(s, 3);          // the student drops the hanging being in column 3
 *   ShelfSim.tick(s);             // a tenth of a second: when the thread runs out, the Embrollo drops it
 *   ShelfSim.replay('sala', seed, log, opts)  // what the server does with the log
 *
 * The log travels as text (pack): each entry the step within the being, then c and a column, l (looked closer) or e
 * (the thread ran out), entries joined by «;»: «0c2;34l;41c5;120e».
 */
(function(root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ShelfSim = root.EstanteSim = factory();
  }
})(this, function() {
  'use strict';

  /** The version of the rules: it changes when a rule or a number does. */
  var V = 3;
  var COLS = 6;
  var ROWS = 7;
  var TPS = 10;
  /** A class card that gathers this many goes to its own book. */
  var CLASS_BOOK = 6;

  function idiv(a, b) {
    return (a - a % b) / b;
  }

  function rnd(x) {
    return (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
  }

  /** The classes: name, big group, the trait that decides, how most of them move (for the Embrollo's lie). */
  var CLASSES = {
    mam: {name: 'Mamíferos', g: 'vert', trait: 'pelo', moves: 'anda'},
    ave: {name: 'Aves', g: 'vert', trait: 'plumas', moves: 'vuela'},
    pez: {name: 'Peces', g: 'vert', trait: 'aletas', moves: 'nada'},
    anf: {name: 'Anfibios', g: 'vert', trait: 'piel húmeda', moves: 'salta'},
    rep: {name: 'Reptiles', g: 'vert', trait: 'escamas secas', moves: 'repta'},
    ins: {name: 'Insectos', g: 'inv', trait: '6 patas', moves: 'vuela'},
    ara: {name: 'Arácnidos', g: 'inv', trait: '8 patas', moves: 'anda'},
    mol: {name: 'Moluscos', g: 'inv', trait: 'cuerpo blando', moves: 'repta'},
    cru: {name: 'Crustáceos', g: 'inv', trait: 'caparazón', moves: 'anda'},
    gus: {name: 'Gusanos', g: 'inv', trait: 'anillos', moves: 'repta'}
  };
  var CLASS_ORDER = ['mam', 'ave', 'pez', 'anf', 'rep', 'ins', 'ara', 'mol', 'cru', 'gus'];

  var GROUPS = {
    vert: {name: 'Vertebrados', trait: 'esqueleto por dentro'},
    inv: {name: 'Invertebrados', trait: 'sin huesos'}
  };

  /** The beings: class, how it moves, and whether it is one of those that fool (it moves like another class). */
  var BEINGS = {
    ardilla: ['mam', 'anda', 0], conejo: ['mam', 'anda', 0], raton: ['mam', 'anda', 0], zorro: ['mam', 'anda', 0],
    murcielago: ['mam', 'vuela', 1], delfin: ['mam', 'nada', 1], ornitorrinco: ['mam', 'nada', 1],
    gorrion: ['ave', 'vuela', 0], aguila: ['ave', 'vuela', 0], paloma: ['ave', 'vuela', 0], buho: ['ave', 'vuela', 0],
    pinguino: ['ave', 'nada', 1], avestruz: ['ave', 'anda', 1],
    trucha: ['pez', 'nada', 0], salmon: ['pez', 'nada', 0], tiburon: ['pez', 'nada', 0], pezcolores: ['pez', 'nada', 0],
    caballitodemar: ['pez', 'nada', 1], anguila: ['pez', 'repta', 1],
    rana: ['anf', 'salta', 0], sapo: ['anf', 'salta', 0], triton: ['anf', 'nada', 0], salamandra: ['anf', 'anda', 1],
    lagartija: ['rep', 'anda', 0], culebra: ['rep', 'repta', 0], tortuga: ['rep', 'anda', 0],
    cocodrilo: ['rep', 'nada', 0], camaleon: ['rep', 'anda', 0],
    abeja: ['ins', 'vuela', 0], mariposa: ['ins', 'vuela', 0], libelula: ['ins', 'vuela', 0],
    mariquita: ['ins', 'vuela', 0], hormiga: ['ins', 'anda', 0], escarabajo: ['ins', 'anda', 0],
    saltamontes: ['ins', 'salta', 0],
    arana: ['ara', 'anda', 0], escorpion: ['ara', 'anda', 0], garrapata: ['ara', 'anda', 0], opilion: ['ara', 'anda', 0],
    caracol: ['mol', 'repta', 0], babosa: ['mol', 'repta', 0], pulpo: ['mol', 'nada', 1], calamar: ['mol', 'nada', 1],
    almeja: ['mol', 'nada', 0],
    cangrejo: ['cru', 'anda', 0],
    lombriz: ['gus', 'repta', 0], sanguijuela: ['gus', 'nada', 0]
  };
  var BEING_ORDER = Object.keys(BEINGS);

  /**
   * The three levels, three rooms of the library.
   * classes: those that come; tricky: the beings that fool that may come; n: beings in the sack; goal: books to place;
   * thread: steps the being hangs before the Embrollo drops it (0: never); badge: the trait is printed on each being
   * (otherwise it is seen looking closer); knot: every so many beings the Embrollo ties a column for three beings;
   * pair: in thousandths, how often the next being is of the same class; calm: beings in the sack in «sin prisa», where
   * the thread never runs: the sack that runs out is what presses; kin: once a class has its card on the shelf, two
   * loose beings of that class do not fuse with each other: each goes to its card (who does not know the classes
   * cannot win by stacking look-alikes).
   */
  var LEVELS = {
    sala: {classes: ['mam', 'ave', 'pez', 'ins'], tricky: ['murcielago', 'delfin', 'pinguino'], n: 56, goal: 5,
      thread: 120, badge: 1, knot: 0, pair: 380, calm: 40, kin: 1},
    sotano: {classes: ['mam', 'ave', 'pez', 'anf', 'rep', 'ins', 'ara', 'mol'],
      tricky: ['murcielago', 'delfin', 'pinguino', 'avestruz', 'salamandra', 'pulpo'], n: 80, goal: 10,
      thread: 60, badge: 1, knot: 4, pair: 150, calm: 76},
    atico: {classes: CLASS_ORDER,
      tricky: ['murcielago', 'delfin', 'ornitorrinco', 'pinguino', 'avestruz', 'caballitodemar', 'anguila',
        'salamandra', 'pulpo', 'calamar'], n: 84, goal: 9, thread: 50, badge: 0, knot: 5, pair: 200,
      calm: 70}
  };
  var LEVEL_ORDER = ['sala', 'sotano', 'atico'];

  function classOf(node) {
    if (node.indexOf('c:') === 0) {
      return node.substring(2);
    }
    return BEINGS[node][0];
  }

  function rank(node) {
    return node.indexOf('c:') === 0 ? 1 : 0;
  }

  function moves(node) {
    if (node.indexOf('c:') === 0) {
      return CLASSES[node.substring(2)].moves;
    }
    return BEINGS[node][1];
  }

  /**
   * The sack: the beings of a play, in the order they come, from the seed. The first two are always kin, so the first
   * fusion comes at once; the beings that fool come from the fourth on.
   *
   * @param {string} level
   * @param {number} seed
   * @return {string[]}
   */
  function sack(level, seed) {
    var L = LEVELS[level];
    var x = rnd((seed | 0) + 7777);
    var out = [];
    var last = '';
    var i;
    var pool = {};
    for (i = 0; i < L.classes.length; i++) {
      var c = L.classes[i];
      pool[c] = [];
      for (var b = 0; b < BEING_ORDER.length; b++) {
        var k = BEING_ORDER[b];
        if (BEINGS[k][0] === c && (!BEINGS[k][2] || L.tricky.indexOf(k) >= 0)) {
          pool[c].push(k);
        }
      }
    }
    // How many of each class have come: the next class favours those that came least, so that kin keep coming.
    var seen = {};
    var recent = {};
    for (i = 0; i < L.classes.length; i++) {
      seen[L.classes[i]] = 0;
    }
    while (out.length < L.n) {
      var cls;
      x = rnd(x);
      if (last !== '' && ((x >>> 8) % 1000) < L.pair) {
        cls = last;
      } else {
        // Weighted: the least seen weigh more.
        var most = 0;
        for (i = 0; i < L.classes.length; i++) {
          if (seen[L.classes[i]] > most) {
            most = seen[L.classes[i]];
          }
        }
        var total = 0;
        for (i = 0; i < L.classes.length; i++) {
          total += most - seen[L.classes[i]] + 2;
        }
        x = rnd(x);
        var r = (x >>> 8) % total;
        cls = L.classes[L.classes.length - 1];
        for (i = 0; i < L.classes.length; i++) {
          var w = most - seen[L.classes[i]] + 2;
          if (r < w) {
            cls = L.classes[i];
            break;
          }
          r -= w;
        }
      }
      var p = pool[cls];
      var pick;
      x = rnd(x);
      pick = p[(x >>> 12) % p.length];
      // Variety: not one of the last two of its class, when the class has more.
      var tries = 0;
      while (p.length > 2 && tries < p.length && recent[cls] && recent[cls].indexOf(pick) >= 0) {
        pick = p[((x >>> 12) + 1 + tries) % p.length];
        tries++;
      }
      // The beings that fool wait until the fourth.
      if (out.length < 3 && BEINGS[pick][2]) {
        for (i = 0; i < p.length; i++) {
          if (!BEINGS[p[i]][2]) {
            pick = p[i];
            break;
          }
        }
      }
      if (out.length === 1) {
        // The second, kin of the first.
        cls = BEINGS[out[0]][0];
        p = pool[cls];
        pick = p[(x >>> 4) % p.length];
        if (BEINGS[pick][2]) {
          pick = out[0];
        }
      }
      out.push(pick);
      seen[BEINGS[pick][0]]++;
      recent[BEINGS[pick][0]] = (recent[BEINGS[pick][0]] || []).concat([pick]).slice(-2);
      last = cls;
    }
    return out;
  }

  /**
   * A new play.
   *
   * @param {string} level
   * @param {string[]} beings The sack.
   * @param {object} opts ease (0, 1 or 2: lost plays in a row in the first room, as the server counts them) and calm
   *   (1: «sin prisa», the thread never runs out).
   * @return {object}
   */
  function start(level, beings, opts) {
    var L = LEVELS[level];
    opts = opts || {};
    if (opts.calm && L.calm && beings.length > L.calm) {
      beings = beings.slice(0, L.calm);
    }
    var ease = level === 'sala' ? (opts.ease | 0) : 0;
    var grid = [];
    for (var c = 0; c < COLS; c++) {
      grid.push([]);
    }
    return {
      v: V, level: level, sack: beings, next: 0, grid: grid, ids: 0,
      goal: L.goal - (ease >= 2 ? 1 : 0),
      thread: (opts.calm || ease >= 1) ? 0 : L.thread,
      badge: L.badge, ease: ease,
      t: 0, touched: 0, knots: {}, books: 0, booksBy: {vert: 0, inv: 0, cls: 0}, score: 0, best: 0,
      over: 0, won: 0, why: '', ev: [],
      // What the teacher gets: drops next to a different class that moves the same way (the Embrollo's way), fusions
      // of the beings that fool, and how many times the trait was looked at.
      lie: 0, tricky: 0, looks: 0, autos: 0, held: 0
    };
  }

  function height(s, col) {
    return s.grid[col].length;
  }

  function knotted(s, col) {
    return s.knots[col] ? 1 : 0;
  }

  /** Columns where a being can go now. */
  function open(s) {
    var out = [];
    for (var c = 0; c < COLS; c++) {
      if (!knotted(s, c) && height(s, c) < ROWS) {
        out.push(c);
      }
    }
    return out;
  }

  function hanging(s) {
    return s.next < s.sack.length ? s.sack[s.next] : '';
  }

  /** The two that come after the one hanging, as the page shows them. */
  function coming(s) {
    var out = [];
    for (var i = s.next + 1; i < s.sack.length && out.length < 2; i++) {
      out.push(s.sack[i]);
    }
    return out;
  }

  /**
   * Whether two pieces fuse, and into what: '' (no), 'c:<class>' (the class card) or 'g:<group>' (the big group, which
   * leaves for its book).
   */
  function fuse(a, b) {
    var ca = classOf(a), cb = classOf(b);
    var ra = rank(a), rb = rank(b);
    if (ca === cb) {
      return 'c:' + ca;
    }
    if (ra === 1 && rb === 1 && CLASSES[ca].g === CLASSES[cb].g) {
      return 'g:' + CLASSES[ca].g;
    }
    return '';
  }

  /** Whether the card of a class is on the shelf. */
  function hasCard(s, cls) {
    for (var c = 0; c < COLS; c++) {
      for (var r = 0; r < s.grid[c].length; r++) {
        if (s.grid[c][r].n === 'c:' + cls) {
          return 1;
        }
      }
    }
    return 0;
  }

  /** Where a piece is now, by id. */
  function find(s, id) {
    for (var c = 0; c < COLS; c++) {
      for (var r = 0; r < s.grid[c].length; r++) {
        if (s.grid[c][r].id === id) {
          return [c, r];
        }
      }
    }
    return null;
  }

  /**
   * Fusions from one piece on, until nothing fuses. Neighbours are looked at in a fixed order: below, left, right,
   * above. What fuses stays in the place of the piece that was looking; the other leaves and its column closes up.
   */
  function settle(s, id) {
    var queue = [id];
    var chain = 0;
    var guard = 0;
    while (queue.length && guard < 5000) {
      guard++;
      var cur = queue.shift();
      var at = find(s, cur);
      if (!at) {
        continue;
      }
      var c = at[0], r = at[1];
      var me = s.grid[c][r];
      var dirs = [[0, -1], [-1, 0], [1, 0], [0, 1]];
      var done = false;
      for (var d = 0; d < 4 && !done; d++) {
        var nc = c + dirs[d][0], nr = r + dirs[d][1];
        if (nc < 0 || nc >= COLS || nr < 0 || nr >= s.grid[nc].length) {
          continue;
        }
        var other = s.grid[nc][nr];
        var into = fuse(me.n, other.n);
        if (into !== '' && LEVELS[s.level].kin && rank(me.n) === 0 && rank(other.n) === 0 &&
            hasCard(s, classOf(me.n))) {
          // Its class has a card already: each being goes to its card.
          s.ev.push(['kin', classOf(me.n), c, r, nc, nr]);
          into = '';
        }
        if (into === '') {
          continue;
        }
        done = true;
        chain++;
        var count = me.k + other.k;
        if (rank(me.n) === 0 && BEINGS[me.n][2]) {
          s.tricky++;
        }
        if (rank(other.n) === 0 && BEINGS[other.n][2]) {
          s.tricky++;
        }
        // The other leaves its place; the columns close up.
        s.grid[nc].splice(nr, 1);
        if (into.indexOf('g:') === 0) {
          var g = into.substring(2);
          var at2 = find(s, me.id);
          s.grid[at2[0]].splice(at2[1], 1);
          s.books++;
          s.booksBy[g]++;
          s.score += count * chain;
          s.ev.push(['book', g, at2[0], at2[1], count, chain, me.n, other.n, me.id, other.id, snap(s)]);
          // Whatever was above the two falls and looks again, lowest first.
          queue = movers(s);
        } else {
          var fromn = me.n;
          me.n = into;
          me.k = count;
          s.score += count * chain;
          var at3 = find(s, me.id);
          s.ev.push(['fuse', into, at3[0], at3[1], count, chain, fromn, other.n, me.id, other.id, snap(s)]);
          if (count >= CLASS_BOOK) {
            // A class card of six is a book by itself: «el libro de los insectos».
            s.grid[at3[0]].splice(at3[1], 1);
            s.books++;
            s.booksBy.cls++;
            s.score += count;
            s.ev.push(['book', into, at3[0], at3[1], count, chain, into, '', me.id, 0, snap(s)]);
            queue = movers(s);
          } else {
            queue = [me.id].concat(movers(s));
          }
        }
      }
    }
    if (chain > s.best) {
      s.best = chain;
    }
    return chain;
  }

  /** Where every piece is, for the page to move them: [id, column, row, what, count]. */
  function snap(s) {
    var out = [];
    for (var c = 0; c < COLS; c++) {
      for (var r = 0; r < s.grid[c].length; r++) {
        out.push([s.grid[c][r].id, c, r, s.grid[c][r].n, s.grid[c][r].k]);
      }
    }
    return out;
  }

  /** Every piece, bottom to top and left to right: after a piece leaves, any of them may have a new neighbour. */
  function movers(s) {
    var out = [];
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        if (r < s.grid[c].length) {
          out.push(s.grid[c][r].id);
        }
      }
    }
    return out;
  }

  /** The Embrollo's column: over a different being that moves the same way («el que vuela, con los que vuelan»). */
  function embrollo(s) {
    var b = hanging(s);
    var cols = open(s);
    if (!cols.length) {
      return -1;
    }
    var m = BEINGS[b][1];
    var cls = BEINGS[b][0];
    var i;
    for (i = 0; i < cols.length; i++) {
      var col = s.grid[cols[i]];
      if (col.length && moves(col[col.length - 1].n) === m && classOf(col[col.length - 1].n) !== cls) {
        return cols[i];
      }
    }
    for (i = 0; i < cols.length; i++) {
      var col2 = s.grid[cols[i]];
      if (col2.length && moves(col2[col2.length - 1].n) === m) {
        return cols[i];
      }
    }
    // Otherwise the lowest column, the leftmost of them.
    var best = cols[0];
    for (i = 1; i < cols.length; i++) {
      if (height(s, cols[i]) < height(s, best)) {
        best = cols[i];
      }
    }
    return best;
  }

  /**
   * Drops the hanging being. col: the column; by: 's' (the student) or 'e' (the Embrollo, when the thread ran out).
   * Returns 0 if the column cannot take it (tied, or full): nothing happens.
   */
  function drop(s, col, by) {
    s.ev = [];
    if (s.over) {
      return 0;
    }
    if (col < 0 || col >= COLS || knotted(s, col) || height(s, col) >= ROWS) {
      return 0;
    }
    var b = hanging(s);
    s.ids++;
    var piece = {id: s.ids, n: b, k: 1};
    // Next to a different class that moves the same way: what the Embrollo would do.
    var below = s.grid[col].length ? s.grid[col][s.grid[col].length - 1] : null;
    if (by !== 'e' && below && classOf(below.n) !== BEINGS[b][0] && moves(below.n) === BEINGS[b][1]) {
      s.lie++;
    }
    s.grid[col].push(piece);
    s.ev.push(['drop', b, col, s.grid[col].length - 1, by || 's', piece.id, snap(s)]);
    if (by === 'e') {
      s.autos++;
    }
    s.touched = 1;
    s.next++;
    s.t = 0;
    settle(s, piece.id);
    // Knots: every so many beings, the Embrollo ties the lowest open column for three beings.
    var k;
    for (k in s.knots) {
      if (s.knots.hasOwnProperty(k)) {
        s.knots[k]--;
        if (s.knots[k] <= 0) {
          delete s.knots[k];
          s.ev.push(['untie', k | 0]);
        }
      }
    }
    var L = LEVELS[s.level];
    if (L.knot && s.next % L.knot === 0 && s.next < s.sack.length) {
      var cols = open(s);
      if (cols.length > 2) {
        var low = cols[0];
        for (var i = 1; i < cols.length; i++) {
          if (height(s, cols[i]) < height(s, low)) {
            low = cols[i];
          }
        }
        s.knots[low] = 3;
        s.ev.push(['knot', low]);
      }
    }
    // The end: the books are placed, or the shelf is full, or the sack is empty.
    if (s.books >= s.goal) {
      s.over = 1;
      s.won = 1;
      s.why = 'books';
    } else if (full(s)) {
      if (s.ease >= 2) {
        // The druid holds the shelf: the top of the tallest column falls to the floor.
        var tall = 0;
        for (var c2 = 1; c2 < COLS; c2++) {
          if (height(s, c2) > height(s, tall)) {
            tall = c2;
          }
        }
        var gone = s.grid[tall].pop();
        s.held++;
        s.ev.push(['hold', tall, gone.n, gone.id, snap(s)]);
      } else {
        s.over = 1;
        s.why = 'full';
      }
    }
    if (!s.over && s.next >= s.sack.length) {
      s.over = 1;
      s.why = 'empty';
    }
    if (!s.over && !open(s).length) {
      s.over = 1;
      s.why = 'full';
    }
    return 1;
  }

  /** The shelf is full when a column reaches the top row. */
  function full(s) {
    for (var c = 0; c < COLS; c++) {
      if (height(s, c) >= ROWS) {
        return 1;
      }
    }
    return 0;
  }

  /**
   * A tenth of a second. The thread only runs once the student has dropped the first being, and never in «sin prisa».
   * When it runs out, the Embrollo drops the being himself.
   */
  function tick(s) {
    s.ev = [];
    if (s.over || !s.thread || !s.touched) {
      return 0;
    }
    s.t++;
    if (s.t >= s.thread) {
      var col = embrollo(s);
      if (col < 0) {
        s.over = 1;
        s.why = 'full';
        return 1;
      }
      drop(s, col, 'e');
      return 1;
    }
    return 0;
  }

  /** What is kept and what the teacher sees. */
  function result(s) {
    return {
      v: V, level: s.level, won: s.won, why: s.why, books: s.books, goal: s.goal, used: s.next,
      left: s.sack.length - s.next, score: s.score, best: s.best,
      signals: {lie: s.lie, tricky: s.tricky, looks: s.looks, autos: s.autos, held: s.held}
    };
  }

  /** The most characters of a log sent: some 400 entries. */
  var LOGMAX = 4000;

  /**
   * The log as text, to send it.
   *
   * @param {Array} log [[step, column or 'l' or 'e'], …]
   * @return {string}
   */
  function pack(log) {
    var out = [];
    for (var i = 0; i < log.length; i++) {
      var what = log[i][1];
      out.push((log[i][0] | 0) + (what === 'l' || what === 'e' ? what : 'c' + (what | 0)));
    }
    return out.join(';');
  }

  /**
   * The log from its text: entries of another shape are left out.
   *
   * @param {string} text
   * @return {Array}
   */
  function unpack(text) {
    var out = [];
    var parts = String(text || '').split(';');
    for (var i = 0; i < parts.length; i++) {
      var m = /^(\d{1,6})(?:c([0-5])|([le]))$/.exec(parts[i]);
      if (m) {
        out.push([parseInt(m[1], 10), m[3] ? m[3] : parseInt(m[2], 10)]);
      }
    }
    return out;
  }

  /**
   * What the server does: plays the log again. Each entry is [step, what]: the step within the being (tenths of a
   * second since it began to hang), and what: a column (0 to 5), 'l' (looked closer at the hanging being) or 'e' (the
   * thread ran out). A drop after the thread ran out, or in a column that cannot take it, is ignored.
   */
  function replay(level, seed, log, opts) {
    if (typeof log === 'string') {
      log = unpack(log);
    }
    var s = start(level, sack(level, seed), opts);
    for (var i = 0; i < log.length && !s.over; i++) {
      var step = log[i][0] | 0, what = log[i][1];
      if (what === 'l') {
        s.looks++;
        continue;
      }
      if (what === 'e') {
        if (s.thread && s.touched) {
          while (!s.over && s.t < s.thread) {
            if (tick(s)) {
              break;
            }
          }
        }
        continue;
      }
      if (s.thread && s.touched && step >= s.thread) {
        continue;
      }
      drop(s, what | 0, 's');
    }
    return result(s);
  }

  /** A copy of the state, for the automatic players that look ahead. */
  function clone(s) {
    var g = [];
    for (var c = 0; c < COLS; c++) {
      var col = [];
      for (var r = 0; r < s.grid[c].length; r++) {
        col.push({id: s.grid[c][r].id, n: s.grid[c][r].n, k: s.grid[c][r].k});
      }
      g.push(col);
    }
    var k = {};
    for (var key in s.knots) {
      if (s.knots.hasOwnProperty(key)) {
        k[key] = s.knots[key];
      }
    }
    var o = {};
    for (var p in s) {
      if (s.hasOwnProperty(p)) {
        o[p] = s[p];
      }
    }
    o.grid = g;
    o.knots = k;
    o.booksBy = {vert: s.booksBy.vert, inv: s.booksBy.inv, cls: s.booksBy.cls};
    o.ev = [];
    return o;
  }

  return {
    V: V, COLS: COLS, ROWS: ROWS, TPS: TPS, CLASS_BOOK: CLASS_BOOK, CLASSES: CLASSES, CLASS_ORDER: CLASS_ORDER, GROUPS: GROUPS,
    BEINGS: BEINGS, LEVELS: LEVELS, LEVEL_ORDER: LEVEL_ORDER,
    sack: sack, start: start, drop: drop, tick: tick, embrollo: embrollo, open: open, hanging: hanging,
    coming: coming, fuse: fuse, classOf: classOf, rank: rank, moves: moves, height: height, knotted: knotted,
    result: result, replay: replay, clone: clone, rnd: rnd, idiv: idiv, pack: pack, unpack: unpack, LOGMAX: LOGMAX
  };
});
