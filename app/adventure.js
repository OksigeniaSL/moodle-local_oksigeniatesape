/**
 * A scene played in its place, as an adventure: the hero walks the place and does what is decided there with their
 * hands (takes a passenger and puts it in the barge, carries the salamander to the water, points the way) instead of
 * choosing among buttons of text. Who lives there says what is wanted and answers in a line with their voice; what
 * was done wrong is seen and said by the world. The role of the student is a way of looking (the lens of the sage, the
 * ear of the healer, the trail of the scout, the firm hand of the protector) with a clue of its own for each thing, and
 * a way out of its own where the scene has one.
 *
 * Only the way it is played changes: the nodes, their events and the server are those of the scene (scene.js asks
 * this player for the nodes it plays, and keeps the events, the flags, the branches, the ending and what is won). A
 * scene is played here when it brings its place (`adventure` in the scene: the painting, the ground, who speaks, and for
 * each decision how it is played) and every decision on its way has its play; if not, as always.
 *
 * @package    local_oksigeniatesape
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function() {
  'use strict';

  var T = window.Tesape;
  var t = T.t;
  var esc = T.esc;

  /** @var {number} Width and height of the pictures of the places. */
  var W = 1440;
  var H = 810;
  /** @var {Object} The ways of looking of each role: its icon, and who says what it finds (the hero, or the being). */
  var VERBS = {
    sage: {icon: 'lens', who: 'hero'},
    healer: {icon: 'cheer', who: 'being'},
    scout: {icon: 'trail', who: 'hero'},
    protector: {icon: 'shield', who: 'hero'}
  };
  /** @var {Object} How each node type is played here. */
  var PLAYS = {classify: ['board'], choice: ['rescue', 'route'], nest: ['nest'], hunt: ['hunt'], duel: ['duel'],
    rescue: ['freeing'], grow: ['oak'], fly: ['hummingbird'],
    dark: ['bat'], molt: ['caterpillar'], pond: ['lake'], peck: ['tower'], shelf: ['shelves']};
  /** @var {Object} The sheets of frames each play may show over the place. */
  var FX = {
    nest: ['nudo', 'burbuja.revienta', 'semilla.latido', 'semilla.anillo', 'semilla.frio', 'semilla.destello',
      'criatura.estornudo', 'nido.chorro', 'nido.escurre', 'nido.burbujas', 'nido.tierra', 'nido.granos'],
    hunt: ['hallazgo.dorado', 'hallazgo.claro'],
    duel: ['nudo'],
    freeing: ['criatura.estela', 'criatura.estornudo']
  };

  /**
   * One of the ways of saying something, not the one said last time.
   *
   * @param {string|string[]} ways
   * @param {Object} memory Where the last one of each list is kept.
   * @param {string} name
   * @return {string}
   */
  function oneOf(ways, memory, name) {
    if (!Array.isArray(ways)) {
      return ways || '';
    }
    if (ways.length < 2) {
      return ways[0] || '';
    }
    var i;
    do {
      i = Math.floor(Math.random() * ways.length);
    } while (i === memory[name]);
    memory[name] = i;
    return ways[i];
  }

  /**
   * A colour of the engine from its three parts.
   *
   * @param {number} r
   * @param {number} g
   * @param {number} b
   * @return {number}
   */
  function rgb(r, g, b) {
    return (r << 16) | (g << 8) | b;
  }

  function point(p) {
    return {x: p[0], y: p[1]};
  }

  function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  /**
   * A sound of the art, if the pack has it; else the one drawn by the game, if any.
   *
   * @param {string} name
   * @param {string} [fallback]
   */
  function sound(name, fallback) {
    if (T.fx && !T.fx.sound(name) && fallback) {
      T.fx.sound(fallback);
    }
  }

  T.adventure = {
    /**
     * Whether a scene can be played in its place here: it brings it, the device moves and draws, and every decision on
     * its way has its play (after a branch, only endings).
     *
     * @param {Object} sc The scene.
     * @return {boolean}
     */
    can: function(sc) {
      var q = sc && sc.adventure;
      if (!q || !q.nodes || !q.walk || !T.stage || !T.stage.available() || !T.walk || !T.walk.parts ||
          !T.artUrl(['scene.' + q.place])) {
        return false;
      }
      var ok = true;
      var seen = {};
      var visit = function(id, past) {
        if (!ok || !id || seen[id]) {
          return;
        }
        seen[id] = true;
        var n = sc.nodes[id];
        if (!n) {
          ok = false;
          return;
        }
        if (n.type === 'ending') {
          return;
        }
        if (n.type === 'branch') {
          if (n.pick) {
            ok = false;
            return;
          }
          (n.rules || []).forEach(function(rule) {
            visit(rule.next, true);
          });
          visit(n.else, true);
          return;
        }
        var play = (q.nodes[id] || {}).play;
        if (past || (n.type !== 'story' && (PLAYS[n.type] || []).indexOf(play) < 0)) {
          ok = false;
          return;
        }
        visit(n.next, false);
        (n.options || []).forEach(function(o) {
          visit(o.next, false);
        });
      };
      visit(sc.start, false);
      return ok;
    },

    /**
     * Opens the place of a scene.
     *
     * @param {Object} o data (the scene as get_scene gives it, parsed), sc (the scene), world, tx (a text of the scene in
     *     the skin of the mission), has (whether what a thing requires is there), name (of the student, as the scene
     *     says it), creature (its name), onlist (the
     *     student goes to the scene as it was), onclose (the place was left before the end).
     * @return {Promise} The player: plays(id, n), play(id, n, run, go), finish(n, run, done), close().
     */
    open: function(o) {
      var sc = o.sc;
      var q = sc.adventure;
      var data = o.data;
      var world = o.world || {};
      var c = world.character || {};
      if (q.creature) {
        // A place where everybody's creature is the same one (the climb, where it is born): its stage and its coat.
        var traits = {};
        try {
          traits = JSON.parse(c.creature || '{}') || {};
        } catch (e) {
          traits = {};
        }
        if (!(c.creaturestage >= 1) && c.creaturebirth) {
          // Born here: the look and the name it is born with (the same as in every place after).
          try {
            traits = Object.assign(JSON.parse(c.creaturebirth) || {}, traits);
          } catch (e) {
            traits = traits || {};
          }
        }
        traits.coat = q.creature.coat || traits.coat;
        c = Object.assign({}, c, {creaturestage: q.creature.stage || c.creaturestage, creature: JSON.stringify(traits)});
      }
      var role = data.role || c.role || '';
      var P = T.walk.parts;
      var place = {walk: q.walk, start: q.start};
      var said = {};
      var moment = null;
      var S = null;
      var ready = null;
      var ended = false;
      // The student went to the list or left: nothing of the place speaks or goes on any more.
      var gone = false;
      // The ending, while the boat sails: what to call with how it went, at the end of the crossing or as soon as it closes.
      var pending = null;
      // What the hero can do now: walk (explore), nothing (busy), or nothing at all (over).
      var state = {phase: 'busy', solved: false};
      var tx = o.tx;
      var speakerName = (data.speakers || {})[q.speaker.who] || q.speaker.who;
      var petName = o.creature || t('app_stage_creature');

      /**
       * Who says what: in the box at the bottom and, if the pack has it, in their voice; their figure talks while it
       * sounds. What was still being said goes.
       *
       * @param {string} who The speaker of the place, hero, pet, or a being (being:<id>).
       * @param {string} text
       * @param {Function} [end] When it has been said.
       */
      var say = function(who, text, end, voiced) {
        if (gone) {
          return;
        }
        text = tx(text);
        if (!text || !moment) {
          if (end) {
            end();
          }
          return;
        }
        var name;
        var key;
        var figure = null;
        // A line with a name in it (the creature's) is heard as its line without the name.
        var hash = T.lineKey(voiced || text).replace(/^voice\.line\./, '');
        if (who === 'hero') {
          name = o.name || t('app_adventure_you');
          key = q.heroVoice === 'role' ? heroByRole(hash) : T.heroKey(c, world.classstage, text);
        } else if (who === 'pet') {
          name = petName;
          key = 'voice.say.creature.' + hash;
          figure = S && S.pet;
        } else if (who.indexOf('being:') === 0) {
          var id = who.slice(6);
          var b = S && S.beings[id];
          name = b ? b.name : id;
          // Its own voice of the casting where the place says so (the things of the nest); else, a passenger's.
          key = 'voice.say.' + ((q.cast || {})[id] || 'pasajero-' + id) + '.' + hash;
          figure = b;
        } else {
          // Who lives here, or another who speaks in the place (the Embrollo): each with their name and their figure.
          name = who === q.speaker.who ? speakerName : (data.speakers || {})[who] || who;
          key = 'voice.say.' + who + '.' + hash;
          figure = S && (who === q.speaker.who ? S.speaker : (S.figures || {})[who] || null);
        }
        moment.hush();
        moment.say(name, text, true);
        // Once, whether it was said aloud or only shown.
        var over = false;
        var done = function() {
          if (!over) {
            over = true;
            if (end) {
              end();
            }
          }
        };
        var spoke = false;
        spoke = !!(T.fx && key && T.fx.voice(key, function() {
          // A voice that could not sound says so at once: then the words wait to be read.
          if (spoke) {
            done();
          }
        }, function(seconds) {
          if (figure && figure.puppet) {
            T.cast.says(figure, seconds * 1000);
          } else if (figure && figure.sprite) {
            talkBob(figure, seconds * 1000);
          }
        }));
        if (!spoke) {
          // Without a voice, long enough to read it.
          setTimeout(done, Math.max(1600, text.length * 55));
        }
        if (who === 'hero' && S && S.hero) {
          T.cast.says(S.hero, Math.max(1200, text.length * 50));
        }
      };

      /**
       * The voice of the hero by their role, where the place asks for it (the climb): who heals or follows trails, with
       * the younger voices; who studies or protects, with the others; a girl or a boy as their character.
       *
       * @param {string} hash
       * @return {string|null}
       */
      var heroByRole = function(hash) {
        if (T.adapted && T.adapted.readaloud) {
          return null;
        }
        var key = 'voice.hero.' + (c.nameform === 'f' ? 'f' : 'm') + (['healer', 'scout'].indexOf(role) >= 0 ? '1' : '2') +
          '.' + hash;
        return T.artUrl([key]) ? key : null;
      };

      /**
       * A being that is a picture talks: it bobs while its voice sounds.
       *
       * @param {Object} b
       * @param {number} ms
       */
      var talkBob = function(b, ms) {
        if (!S || moment.still) {
          return;
        }
        S.tweens.add({targets: b.sprite, scaleY: b.sprite.scaleY * 1.06, duration: 140, yoyo: true,
          repeat: Math.max(1, Math.round(ms / 280)), ease: 'Sine.easeInOut'});
      };

      /**
       * What is wanted now, up there: in words, and how much of it is done.
       *
       * @param {string} goal
       * @param {Array} [dots] true for what is done.
       */
      var goal = function(text, dots, marks) {
        if (!moment) {
          return;
        }
        if (!text) {
          moment.hud('');
          return;
        }
        if (marks) {
          // A play that shows what it counts its own way (the ribbon of the climb).
          moment.hud('<span class="adventure-goal"><b>' + esc(tx(text)) + '</b>' + marks + '</span>');
          return;
        }
        moment.hud('<span class="adventure-goal"><b>' + esc(tx(text)) + '</b>' + (dots && dots.length ?
          '<span class="stage-prints" role="img" aria-label="' + esc(t('app_adventure_done', dots.filter(Boolean).length + '/' +
          dots.length)) + '">' + dots.map(function(on) {
            return '<i class="' + (on ? 'on' : '') + '"></i>';
          }).join('') + '</span>' : '') + '</span>');
      };

      /** @var {Object} The little signs of the ribbon: a thread of the Embrollo, a knot of wool, a gem. */
      var SIGN = {
        thread: '<svg viewBox="0 0 28 22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" ' +
          'aria-hidden="true"><path d="M2 16c4-10 8-10 10-2s6 8 9-1 5-8 5-8"/></svg>',
        knot: '<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<g stroke="#ede8f3" stroke-width="3"><path d="M2.5 8 21.5 16.5"/><path d="M2.5 16.5 21.5 8"/></g><g ' +
          'stroke="#7056d6" stroke-width="1.8"><path d="M2.5 8 21.5 16.5"/><path d="M2.5 16.5 21.5 8"/></g><g ' +
          'stroke="#ede8f3" stroke-width="2.4"><path d="M12 11.6C10.6 8.2 6.2 7.6 6 10.2 5.8 12.9 10 13.6 12 11.6z"/>' +
          '<path d="M12 11.6C13.4 8.2 17.8 7.6 18 10.2 18.2 12.9 14 13.6 12 11.6z"/></g><g stroke="#7056d6" ' +
          'stroke-width="1.3"><path d="M12 11.6C10.6 8.2 6.2 7.6 6 10.2 5.8 12.9 10 13.6 12 11.6z"/><path d="M12 11.6C13.4 ' +
          '8.2 17.8 7.6 18 10.2 18.2 12.9 14 13.6 12 11.6z"/></g></svg>',
        gem: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12l4 6-10 12L2 9z" fill="currentColor"/>' +
          '<path d="M2 9h20M9 3 7 9l5 12 5-12-2-6" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.2"/></svg>'
      };

      /**
       * What a play counts, in the ribbon: the nest (the gaps by the seed filled, the tries left), the search (the shine
       * of the find, out after a miss) or the duel (the threads the Embrollo has left, the knots it tied).
       *
       * @param {string} kind nest, hunt or duel.
       * @param {Object} o
       * @return {string}
       */
      var ribbonMarks = function(kind, o) {
        var h = '';
        var i;
        if (kind === 'nest') {
          for (i = 0; i < o.gaps; i++) {
            h += '<i class="adv-gap' + (i < o.filled ? ' on' : '') + '"></i>';
          }
          h += '<i class="adv-sep"></i>';
          for (i = 0; i < o.of; i++) {
            h += '<i class="adv-try' + (i < o.left ? '' : ' spent') + '"></i>';
          }
          return '<span class="adv-marks" role="img" aria-label="' + esc(t('app_adventure_marks_nest', o)) + '">' + h +
            '</span>';
        }
        if (kind === 'hunt') {
          for (i = 0; i < o.of; i++) {
            h += '<i class="' + (!o.out && i < o.shine ? '' : 'off') + '"></i>';
          }
          return '<span class="adv-marks adv-shine' + (o.out ? ' out' : '') + '" role="img" aria-label="' +
            esc(t('app_adventure_marks_hunt', {shine: o.out ? 0 : o.shine, of: o.of})) + '" style="--adv-shine: ' +
            (o.out ? 0 : 3 + o.shine * 3) + 'px">' + SIGN.gem + h + '</span>';
        }
        for (i = 0; i < o.threads; i++) {
          h += '<span class="adv-thread' + (i < o.left ? '' : ' cut') + '">' + SIGN.thread + '</span>';
        }
        h += '<i class="adv-sep"></i>';
        for (i = 0; i < o.of; i++) {
          h += '<span class="adv-knot' + (i < o.knots ? ' on' : '') + '">' + SIGN.knot + '</span>';
        }
        return '<span class="adv-marks" role="img" aria-label="' + esc(t('app_adventure_marks_duel', o)) + '">' + h + '</span>';
      };

      /** The button of the way of looking of the role, at hand; nothing for who has no role. */
      var verbButton = function(on, label) {
        var box = moment.layer.querySelector('[data-adventure-verb]');
        if (!box && VERBS[role]) {
          box = document.createElement('div');
          box.className = 'adventure-verb';
          box.setAttribute('data-adventure-verb', '');
          box.innerHTML = '<button type="button" class="btn btn-main" data-verb>' + T.icon(VERBS[role].icon) + '<span>' +
            esc(t('app_adventure_verb_' + role)) + '</span></button>';
          moment.layer.querySelector('.stage-ui').appendChild(box);
          box.querySelector('[data-verb]').onclick = function() {
            if (S && S.onVerb && state.phase === 'explore') {
              S.onVerb();
            }
          };
        }
        if (box) {
          box.hidden = !on;
          box.classList.toggle('armed', !!label);
          box.querySelector('[data-verb]').setAttribute('aria-pressed', label ? 'true' : 'false');
        }
      };

      var player = {
        /**
         * Whether this player plays a node: the decisions it has a play for, and what is told (said by who lives here,
         * or nothing: the place tells it).
         *
         * @param {string} id
         * @param {Object} n
         * @return {boolean}
         */
        plays: function(id, n) {
          if (ended) {
            return false;
          }
          if (n.type === 'story') {
            return true;
          }
          return (PLAYS[n.type] || []).indexOf((q.nodes[id] || {}).play) >= 0;
        },

        /**
         * Plays a node, and goes on to the next one.
         *
         * @param {string} id
         * @param {Object} n
         * @param {Object} run Of scene.js: events and flags.
         * @param {Function} go To the next node.
         */
        play: function(id, n, run, go) {
          ready.then(function() {
            var how = q.nodes[id] || {};
            if (n.type === 'story') {
              tell(how.say, function() {
                go(n.next);
              });
            } else if (how.play === 'board') {
              board(id, n, how, run, go);
            } else if (how.play === 'rescue') {
              rescue(id, n, how, run, go);
            } else if (how.play === 'nest') {
              nest(id, n, how, run, go);
            } else if (how.play === 'hunt') {
              hunt(id, n, how, run, go);
            } else if (how.play === 'duel') {
              duel(id, n, how, run, go);
            } else if (how.play === 'freeing') {
              freeing(id, n, how, run, go);
            } else if (how.play === 'oak') {
              oak(id, n, how, run, go);
            } else if (how.play === 'hummingbird') {
              hummingbird(id, n, how, run, go);
            } else if (how.play === 'bat') {
              bat(id, n, how, run, go);
            } else if (how.play === 'caterpillar') {
              caterpillar(id, n, how, run, go);
            } else if (how.play === 'lake') {
              lake(id, n, how, run, go);
            } else if (how.play === 'tower') {
              birch(id, n, how, run, go);
            } else if (how.play === 'shelves') {
              shelves(id, n, how, run, go);
            } else {
              route(id, n, how, run, go);
            }
          });
        },

        /**
         * The end: the boat sails with everybody on it, who speaks says how it went, and the place goes.
         *
         * @param {string} id
         * @param {Object} n The ending.
         * @param {Function} done Whether the ending was told here, and the place where it ended up (a painting).
         */
        finish: function(id, n, done) {
          ended = true;
          pending = done;
          ready.then(function() {
            if (q.boat) {
              sail(id, n);
            } else {
              land(id, n);
            }
          });
        },

        /** The place goes, now. */
        close: function() {
          ended = true;
          if (moment) {
            var m = moment;
            moment = null;
            m.close();
          }
        }
      };

      /**
       * What is told, said by who lives here, one line after another; then on.
       *
       * @param {string|string[]} lines
       * @param {Function} next
       */
      var tell = function(lines, next) {
        lines = [].concat(lines || []);
        var i = 0;
        var one = function() {
          if (gone) {
            return;
          }
          if (i >= lines.length) {
            next();
            return;
          }
          // A line is its text (said by who lives here) or a pair [who, text]: the Embrollo's lie before a game is a
          // pair (said as the word «embrollo» before, by the druid).
          var l = lines[i++];
          var who = Array.isArray(l) ? (l[0] === 'heroe' ? 'hero' : l[0]) : q.speaker.who;
          say(who, Array.isArray(l) ? l[1] : l, function() {
            setTimeout(one, 250);
          });
        };
        one();
      };

      /**
       * The layers of the painting shown with some flags of the mission (`layers` of the place: key, `if` a flag and
       * `unless` any of some flags), in their order.
       *
       * @param {string[]} flags
       * @return {string[]}
       */
      var layersFor = function(flags) {
        return (q.layers || []).filter(function(l) {
          return (!l.if || flags.indexOf(l.if) >= 0) && ![].concat(l.unless || []).some(function(f) {
            return flags.indexOf(f) >= 0;
          });
        }).map(function(l) {
          return l.key;
        });
      };
      /**
       * The flags the endings after the games of this scene leave: what the place shows once a game is won.
       *
       * @return {string[]}
       */
      var wonFlags = function() {
        var out = [];
        Object.keys(sc.nodes).forEach(function(id) {
          var n = sc.nodes[id];
          var end = n.type === 'grow' || n.type === 'shelf' ? sc.nodes[n.next] || {} : {};
          (end.effects || []).forEach(function(e) {
            if (e.flag) {
              out.push(e.flag);
            }
          });
        });
        return out;
      };

      /* ---------- The barge: who goes where ---------- */

      /**
       * A classify played as boarding: each thing waits on the shore, and the hero takes it to its place (dragging it,
       * or touching it and then its place). In its place, it stays; in another, it complains and goes back.
       *
       * @param {string} id
       * @param {Object} n
       * @param {Object} how
       * @param {Object} run
       * @param {Function} go
       */
      var board = function(id, n, how, run, go) {
        var right = {};
        var tried = {};
        var used = {};
        var items = n.items.filter(function(it) {
          return o.has(it.requires) && !(data.aided && it.hard);
        });
        var dots = function() {
          return items.map(function(it) {
            return !!right[it.id];
          });
        };
        goal(how.goal, dots());
        items.forEach(function(it) {
          S.addBeing(it, how);
        });
        // The creature runs to the first of them and waits there: they are to be taken.
        var first = items[0] && S.beings[items[0].id];
        if (first) {
          S.pet.mode = 'lead';
          S.pet.goal = {x: first.x - 60, y: Math.max(first.y + 14, 600)};
        }
        S.spots = how.spots;
        S.mode = {kind: 'board'};
        state.phase = 'explore';
        S.last = S.time.now;
        verbButton(true, false);
        // If nothing happens for a while, the help that comes by itself: the first note of the node, free, once.
        var idle = setInterval(function() {
          if (!S || ended) {
            clearInterval(idle);
            return;
          }
          if (S.time.now - S.last > 18000 && !run.idleHint && n.hints && n.hints.length) {
            run.idleHint = true;
            run.events.push({n: id, hint: 0, idle: 1});
            S.hop(S.pet);
            say(q.speaker.who, how.idle || n.hints[0]);
          }
        }, 1000);
        S.onPlace = function(b, bin) {
          run.events.push({n: id, item: b.id, bin: bin});
          var first = !tried[b.id];
          tried[b.id] = true;
          if (bin === b.item.bin) {
            right[b.id] = true;
            b.first = first;
            S.settle(b, bin);
            goal(how.goal, dots());
            var all = items.every(function(it) {
              return right[it.id];
            });
            if (all) {
              clearInterval(idle);
              state.phase = 'busy';
              verbButton(false);
              S.mode = null;
              S.time.delayedCall(700, function() {
                S.cheer(true);
                say(q.speaker.who, oneOf(how.done, said, 'done'), function() {
                  go(n.next);
                });
              });
            } else if (Math.random() < 0.6) {
              S.time.delayedCall(500, function() {
                say(q.speaker.who, oneOf(how.right, said, 'right'));
              });
            }
          } else {
            S.refuse(b, bin, function() {
              var times = (b.wrong = (b.wrong || 0) + 1);
              // The complaint of the thing; the second time, who lives here says something too.
              say('being:' + b.id, (how.protest || {})[b.id] || tx(b.item.feedback && b.item.feedback[bin] || ''),
                function() {
                  if (times > 1) {
                    say(q.speaker.who, oneOf(how.wrong, said, 'wrong'));
                  }
                });
            });
          }
        };
        S.onVerb = function(b) {
          b = b || S.carried;
          if (!b) {
            // Armed: the next thing touched is looked at.
            S.armed = !S.armed;
            verbButton(true, S.armed);
            if (S.armed) {
              say('pet', t('app_adventure_verb_whom'));
            }
            return;
          }
          S.armed = false;
          verbButton(true, false);
          var line = ((how.verbs || {})[role] || {})[b.id];
          if (!line) {
            return;
          }
          if (!used[b.id]) {
            used[b.id] = true;
            run.events.push({n: id, verb: b.id});
          }
          S.look(b, role, function() {
            say(VERBS[role].who === 'being' ? 'being:' + b.id : 'hero', line);
          });
        };
      };

      /* ---------- Someone in trouble: what the hero does for them ---------- */

      /**
       * A choice played on a being in trouble: the hero takes it to a place of the scene (each place, an option), or
       * uses on it the way of looking of their role, which is the option of the role where the scene has one.
       *
       * @param {string} id
       * @param {Object} n
       * @param {Object} how
       * @param {Object} run
       * @param {Function} go
       */
      var rescue = function(id, n, how, run, go) {
        var b = S.beings[how.being];
        if (!b) {
          var board0 = Object.keys(q.nodes).filter(function(k) {
            return q.nodes[k].play === 'board';
          })[0];
          var item = ((sc.nodes[board0] || {}).items || []).filter(function(it) {
            return it.id === how.being;
          })[0] || {id: how.being, label: how.being};
          b = S.addBeing(item, q.nodes[board0] || {});
          b.bin = item.bin;
          b.state = 'aboard';
        }
        var options = {};
        n.options.forEach(function(op) {
          options[op.id] = op;
        });
        var mine = (how.verbs || {})[role];
        if (mine && (!options[mine] || !o.has(options[mine].requires))) {
          mine = null;
        }
        state.phase = 'busy';
        S.trouble(b, how.at, function() {
          goal(how.goal);
          say(q.speaker.who, how.say, function() {
            state.phase = 'explore';
            S.spots = {};
            Object.keys(how.spots || {}).forEach(function(k) {
              if (options[k]) {
                S.spots[k] = how.spots[k].at;
              }
            });
            S.showSpots(how.spots);
            S.mode = {kind: 'rescue', being: b};
            verbButton(!!mine, false);
          });
        });
        var chosen = false;
        var choose = function(option, then) {
          if (chosen) {
            return;
          }
          chosen = true;
          state.phase = 'busy';
          S.mode = null;
          S.carried = null;
          S.glowSpots(false);
          verbButton(false);
          S.hideSpots();
          var op = options[option];
          run.events.push({n: id, pick: [option]});
          (op.effects || []).forEach(function(e) {
            if (e.flag && run.flags.indexOf(e.flag) < 0) {
              run.flags.push(e.flag);
            }
          });
          then(op, function() {
            var line = (how.lines || {})[option];
            var who = (how.who || {})[option] || q.speaker.who;
            say(who, line || op.say || '', function() {
              S.recover(b, function() {
                say(q.speaker.who, how.back, function() {
                  go(op.next || n.next);
                });
              });
            });
          });
        };
        S.onPlace = function(being, spot) {
          if (being !== b || !options[spot]) {
            // Not this one, or not one of its places: the hero is free again.
            state.phase = chosen ? state.phase : 'explore';
            return;
          }
          choose(spot, function(op, after) {
            S.react(b, spot, op.correct !== false, after);
          });
        };
        S.onVerb = function() {
          if (!mine) {
            return;
          }
          S.walkNear(b, function() {
            choose(mine, function(op, after) {
              S.look(b, role, after);
            });
          });
        };
      };

      /* ---------- The nest: what is alive, found out by trying ---------- */

      /**
       * A nest played in its place (the climb): the things wait around the clearing. Touching one, the hero looks at it
       * their way and it says a trait of its own; then it is brought to the seed (which beats or stays cold, a few times
       * only), put next to the seed or put aside. A mistake ties a knot of the Embrollo on it and it waits apart, at the
       * edge; touched again, it says why and its site is chosen again. It ends when the living things are next to the
       * seed, and the seed opens. Every touch is a button too: dragging is never needed.
       *
       * Where the place brings its destinations (`how.destinations`), the Nest is played with things in the hands: the
       * things wait in their places of the clearing; touched, the hero goes, looks at it the way of their role, it says its
       * trait and goes up to the hero's hands; then one of three destinations, always in the same place, is touched: the
       * druid's staff («Does it beat?», with the lights left), the nest or the stone, their words agreeing with the thing.
       * The first plays go by the hand (`n.guided`), with free lights; the first time a thing is tried or put in its site,
       * it does its trick (its drawing changes and a flash comes out where its drawing says), and the druid tells it.
       *
       * @param {string} id
       * @param {Object} n
       * @param {Object} how
       * @param {Object} run
       * @param {Function} go
       */
      /**
       * The Nest of the energy (a nest with `awaken`): the seed does not wake, and the student finds out what it lacks
       * by trying the things of the place on it, one at a time, in any order; nothing punishes and there is no clock.
       * What each thing `does`: water (a leaf pours it: the seed swells and goes smooth, but the nest floods and it gets
       * no air), air (the edge of the flooded nest opens: the water runs off and a row of bubbles comes up), warm (the
       * dry leaves tuck it in: the frost goes); light (the druid's staff), soil and feed (the Embrollo's sack) do nothing:
       * it snores. With water, warmth and air, the nest drained, it lies down and cracks: the root first, then the
       * shoot, and the creature peeps out and is born. Each try goes as an event, {n, try}; the server plays it again.
       *
       * @param {string} id
       * @param {Object} n
       * @param {Object} how
       * @param {Object} run
       * @param {Function} go
       */
      var awaken = function(id, n, how, run, go) {
        var lines = n.say || {};
        // What is touched waits at the bottom of the place: what is said goes up.
        moment.layer.classList.add('decir-arriba');
        var does = {};
        n.items.forEach(function(it) {
          does[it.id] = it.does;
        });
        var st = {water: false, air: false, warm: false, flooded: false, tried: {}, said: {}};
        var fig = S.figures && S.figures.seed;
        var sd = S.seed;
        var nestAt = point(how.spots.seed);
        var rim = point(how.rim || [how.spots.seed[0] - 190, how.spots.seed[1] + 10]);
        var layers = {};
        var glows = {};
        var lastTouch = Date.now();
        // An effect of the nest where its sheet says it goes on this painting (places), else where it is given.
        var nestFx = function(name, x, y, w, opts) {
          var meta = S.cache.json.get('anim.fx.' + name) || {};
          var at = ((meta.places || {})['scene.' + (q.place || '')]) || null;
          return S.fxPlay(name, at ? at.at[0] * W : x, at ? at.at[1] * H : y, at ? at.width * W : w,
            Object.assign({depth: nestAt.y + 30}, opts || {}));
        };
        var hints = 0;
        var speak = function(pair, end) {
          if (pair && Array.isArray(pair[0])) {
            var rest = pair.slice(1);
            speak(pair[0], function() {
              speak(rest.length ? rest : null, end);
            });
            return;
          }
          if (!pair || !pair[1]) {
            if (end) {
              end();
            }
            return;
          }
          say(pair[0] === 'heroe' ? 'hero' : pair[0], pair[1], end);
        };
        // The state of the seed's shell: wrinkled or smooth, with frost or without.
        var shell = function() {
          return (st.water ? 'lisa' : 'seca') + (st.warm ? '' : '.fria');
        };
        // What it does when nothing happens: dry, it sleeps; flooded, it sinks and hardly breathes; drained, it breathes.
        var rest = function() {
          return st.flooded ? 'encharcada' : st.water ? 'breathe' : 'idle';
        };
        // Without 3D the acorn is its sheets, and its state is in their names (creature.acorn.<gesture>,
        // .seca.<gesture>, .lisa-fria.<gesture>, .lisa.<gesture>): a gesture is asked for under the state it is in.
        var is3d = !!(fig && fig.puppet && T.model && T.model.is(fig.puppet));
        var named = function(clip, state) {
          if (is3d) {
            return clip;
          }
          return ({'seca.fria': '', 'seca': 'seca.', 'lisa.fria': 'lisa-fria.', 'lisa': 'lisa.'}[state || shell()] || '') + clip;
        };
        // The state a gesture starts from: soaking starts dry, warming starts cold.
        var before = function(clip) {
          if (clip === 'soak') {
            return 'seca' + (st.warm ? '' : '.fria');
          }
          if (clip === 'warm') {
            return (st.water ? 'lisa' : 'seca') + '.fria';
          }
          return shell();
        };
        var gesture = function(clip, secs, then) {
          if (fig && fig.puppet && !moment.still) {
            fig.pose = named(rest(), before(clip));
            fig.puppet.play(named(clip, before(clip)), true);
          }
          setTimeout(function() {
            if (fig && fig.puppet) {
              if (fig.puppet.state) {
                fig.puppet.state(shell());
              }
              fig.pose = named(rest());
            }
            if (then) {
              then();
            }
          }, moment.still ? 0 : secs * 1000);
        };
        // A layer of the nest (flooded, drained), over the painting and under the seed.
        var nestLayer = function(key, show) {
          var spec = (how.layers || {})[key];
          if (!spec || !S.textures.exists(key)) {
            return;
          }
          if (!layers[key]) {
            layers[key] = S.add.image(spec[0], spec[1], key).setOrigin(0, 0).setDepth(nestAt.y - 2).setAlpha(0);
            layers[key].setDisplaySize(spec[2], spec[3]);
          }
          S.tweens.add({targets: layers[key], alpha: show ? 1 : 0, duration: moment.still ? 0 : 600});
        };
        // A soft light that breathes over what can be touched and is not a drawing (the edge, the staff).
        var glow = function(name, at, w, h, on) {
          if (on && !glows[name]) {
            var g = S.add.ellipse(at.x, at.y, w, h, 0xffd27a, 0.32).setDepth(at.y + 40);
            glows[name] = {g: g, tw: moment.still ? null : S.tweens.add({targets: g, alpha: 0.1, duration: 900, yoyo: true,
              repeat: -1})};
          } else if (!on && glows[name]) {
            if (glows[name].tw) {
              glows[name].tw.stop();
            }
            glows[name].g.destroy();
            delete glows[name];
          }
        };
        var staff = function() {
          var sp = S.speaker;
          if (!sp) {
            return null;
          }
          var tall = sp.sprite ? sp.sprite.displayHeight : 170;
          return {x: sp.x + (sp.facing || 1) * tall * 0.22, y: sp.y - tall * 0.92};
        };
        var ribbon = function() {
          goal(how.goal, [st.water, st.warm, st.air], ribbonMarks('nest', {gaps: 3, filled: [st.water, st.warm, st.air]
            .filter(Boolean).length, of: 0, left: 0}));
        };
        var done = function() {
          return st.water && st.warm && st.air && !st.flooded;
        };
        // A thing flies from where it waits to over the seed, and goes back.
        var flyTo = function(b, then) {
          if (!b || moment.still) {
            then();
            return;
          }
          S.tweens.add({targets: b.sprite, x: nestAt.x + 40, y: nestAt.y - 90, duration: 520, ease: 'Sine.easeInOut',
            onComplete: function() {
              then();
              S.tweens.add({targets: b.sprite, x: b.home.x, y: b.home.y, duration: 600, delay: 900, ease: 'Sine.easeInOut'});
            }});
        };
        var tryIt = function(thing) {
          if (state.phase !== 'explore') {
            return;
          }
          var what = does[thing];
          if (what === 'air' && !st.flooded) {
            return;
          }
          state.phase = 'busy';
          lastTouch = Date.now();
          st.tried[thing] = true;
          run.events.push({n: id, try: thing});
          var after = function(pair) {
            ribbon();
            if (done()) {
              wake();
              return;
            }
            var go2 = function() {
              state.phase = 'explore';
              lastTouch = Date.now();
            };
            if (pair && pair[1] && !st.said[pair[1]]) {
              st.said[pair[1]] = true;
              speak(pair, go2);
            } else {
              go2();
            }
          };
          if (what === 'water') {
            var leaf = S.beings[how.pour || ''];
            flyTo(leaf, function() {
              nestFx('nido.chorro', nestAt.x - 80, nestAt.y - 100, 81);
              sound('splash', 'tap');
              st.water = true;
              st.flooded = true;
              nestLayer(how.flooded, true);
              gesture('soak', 1.58, function() {
                glow('rim', rim, 150, 70, true);
                after(lines.flooded);
              });
            });
          } else if (what === 'air') {
            st.air = true;
            st.flooded = false;
            glow('rim', rim, 0, 0, false);
            nestLayer(how.flooded, false);
            nestLayer(how.drained, true);
            var flow = nestFx('nido.escurre', rim.x, rim.y, 85, {loop: true, keep: true});
            setTimeout(function() {
              if (flow && flow.active) {
                S.tweens.add({targets: flow, alpha: 0, duration: 600, onComplete: function() {
                  flow.destroy();
                }});
              }
            }, moment.still ? 0 : 3200);
            sound('pour', 'tap');
            gesture('breathe', 2.5, function() {
              nestFx('nido.burbujas', nestAt.x, nestAt.y - 80, 77);
              after(lines.drained);
            });
          } else if (what === 'warm') {
            var blanket = how.blanket && S.textures.exists(how.blanket) ? S.add.image(S.beings[thing].x, S.beings[thing].y,
              how.blanket).setOrigin(0.5, 1).setDepth(nestAt.y + 20) : null;
            if (blanket) {
              blanket.setScale(110 / blanket.height);
              S.tweens.add({targets: blanket, x: nestAt.x, y: nestAt.y + 10, duration: moment.still ? 0 : 700,
                ease: 'Sine.easeInOut', onComplete: function() {
                  S.tweens.add({targets: blanket, alpha: 0, delay: moment.still ? 0 : 1800, duration: 600, onComplete:
                    function() {
                      blanket.destroy();
                    }});
                }});
            }
            sound('rustle', 'tap');
            st.warm = true;
            gesture('warm', 1.58, function() {
              after(lines.warmed);
            });
          } else {
            // Light, soil or feed: it snores. The staff bathes it in light; the clod and the grains fall on the nest.
            if (what === 'light') {
              var at = staff();
              if (at) {
                S.sparks.explode(12, at.x, at.y);
              }
              var bath = S.add.ellipse(nestAt.x, nestAt.y - 40, 220, 160, 0xfff0b0, 0.45).setDepth(nestAt.y + 25);
              S.tweens.add({targets: bath, alpha: 0, duration: moment.still ? 0 : 1600, onComplete: function() {
                bath.destroy();
              }});
              sound('chime', 'tap');
            } else if (what === 'soil') {
              flyTo(S.beings[thing], function() {
                nestFx('nido.tierra', nestAt.x - 40, nestAt.y, 144);
              });
              sound('thud', 'tap');
            } else {
              flyTo(S.beings[thing], function() {
                nestFx('nido.granos', nestAt.x - 30, nestAt.y, 144);
              });
              sound('giggle', 'tap');
            }
            gesture('snore', 2.42, function() {
              after((lines.nothing || {})[what]);
            });
          }
        };
        // The seed wakes: it lies down and cracks (the root first, then the shoot), the creature peeps out and is born.
        var wake = function() {
          clearInterval(idle);
          S.onTouch = null;
          S.onNestPlace = null;
          glow('staff', null, 0, 0, false);
          state.phase = 'busy';
          sound('grow', 'chime');
          gesture('crack', 4, function() {
            if (fig) {
              fig.pose = named('brotada');
            }
            speak(lines.woke, function() {
              gesture('peep', 2.58, function() {
                if (S.pet && sd) {
                  var h = (S.figures && S.figures.seed && S.figures.seed.puppet && S.figures.seed.puppet.tall) ||
                    sd.displayHeight || 90;
                  S.pet.x = nestAt.x + h * 1.47;
                  S.pet.y = nestAt.y + h * 0.17;
                  S.pet.facing = 1;
                  if (!T.cast.act(S.pet, 'hatch.bellota') && !T.cast.act(S.pet, 'hatch')) {
                    S.hop(S.pet);
                  }
                  setTimeout(function() {
                    if (T.cast.act(S.pet, 'sneeze')) {
                      sound('sneeze', '');
                    }
                    S.pet.mode = 'follow';
                  }, moment.still ? 0 : 2300);
                }
                S.cheer(true);
                setTimeout(function() {
                  speak(lines.hello, function() {
                    // Its name, as soon as it is born: the same creature from here to the camp, where another can be
                    // given (the blind player saw a name in the duel and never knew when it got it).
                    var called = T.cast.creature(c).name;
                    var greet = called ? function(next) {
                      say('druida-mayor', t('app_adventure_pet_named', called), next, t('app_adventure_pet_named_voice'));
                    } : function(next) {
                      next();
                    };
                    // What it is and why it comes out of an acorn, once (nobody told the blind player of the third
                    // whole path).
                    var what = t('app_adventure_pet_what');
                    var explain = what.charAt(0) === '[' ? function(next) {
                      next();
                    } : function(next) {
                      say('druida-mayor', what, next);
                    };
                    greet(function() {
                      explain(function() {
                        speak(lines.born, function() {
                          S.tally = {text: t('app_adventure_tally_awaken'), dots: 3, knot: false};
                          moment.layer.classList.remove('decir-arriba');
                          go(n.next);
                        });
                      });
                    });
                  });
                }, moment.still ? 0 : 2600);
              });
            });
          });
        };
        n.items.forEach(function(it) {
          if (it.art !== false && does[it.id] !== 'air' && does[it.id] !== 'light') {
            S.addBeing(it, how);
          }
        });
        // The leaf that pours the water waits on the edge of the pond.
        if (how.pour && how.wait[how.pour]) {
          S.addBeing({id: how.pour, label: ''}, how);
          S.beings[how.pour].state = 'tool';
        }
        if (how.hatch) {
          S.pet.mode = 'still';
          S.pet.x = -400;
          S.pet.y = 700;
        }
        if (fig && fig.puppet && fig.puppet.state) {
          fig.puppet.state(shell());
        }
        S.touchable = ['wait'];
        S.mode = {kind: 'nest'};
        // What is touched, once the seed is in the nest (bring() uses the touch of the place until then).
        var listen = function() {
          S.onTouch = function(b) {
            if (state.phase === 'explore' && does[b.id]) {
              tryIt(b.id);
            }
          };
          // The place itself (the edge of the nest, the staff): the nest hands it what is not a thing.
          S.onNestPlace = onTouchAt;
        };
        var onTouchAt = function(x, y) {
          if (state.phase !== 'explore') {
            return true;
          }
          if (st.flooded && Math.hypot(x - rim.x, (y - rim.y) * 1.6) < 120) {
            tryIt(Object.keys(does).filter(function(k) {
              return does[k] === 'air';
            })[0]);
            return true;
          }
          var at = staff();
          var light = Object.keys(does).filter(function(k) {
            return does[k] === 'light';
          })[0];
          if (at && light && Math.hypot(x - at.x, y - at.y) < 100) {
            tryIt(light);
            return true;
          }
          return false;
        };
        // The help, by steps and without giving the rule: the hand on a thing not tried yet after a while, then the
        // line in other words; with the nest flooded, the hand on the edge.
        var idle = setInterval(function() {
          if (!S || ended) {
            clearInterval(idle);
            return;
          }
          if (state.phase !== 'explore') {
            return;
          }
          var still = Date.now() - lastTouch;
          if (still > 8000 && hints < 1 + Object.keys(st.tried).length) {
            hints++;
            if (st.flooded) {
              S.handAt(rim.x, rim.y - 10, 4500);
            } else {
              var useful = n.items.filter(function(it) {
                return !st.tried[it.id] && ['water', 'warm'].indexOf(it.does) >= 0 && S.beings[it.id];
              })[0];
              if (useful) {
                var b = S.beings[useful.id];
                S.handAt(b.x, b.y - b.sprite.displayHeight * 0.6, 4500);
              }
            }
          }
          if (still > 16000) {
            lastTouch = Date.now();
            speak(st.flooded ? lines.again_flooded : lines.again);
          }
        }, 1000);
        var begin = function() {
          // Out of the way of the nest and its edge, on the side of the leaves.
          if (S.hero) {
            S.walkTo(P.onGround(place, how.heroAside ? how.heroAside[0] : 1180, how.heroAside ? how.heroAside[1] : 745),
              function() {
                S.hero.facing = -1;
              });
          }
          // The seed in the nest: someone inside opens its eyes and closes them; the hero says so.
          gesture('peek', 2.42, function() {
            speak(lines.inside, function() {
              ribbon();
              var at = staff();
              if (at) {
                glow('staff', at, 70, 70, true);
              }
              speak(lines.start, function() {
                speak((lines.hint || {})[role], function() {
                  listen();
                  state.phase = 'explore';
                  lastTouch = Date.now();
                });
              });
            });
          });
        };
        bring(how, begin, 0, null);
      };

      var nest = function(id, n, how, run, go) {
        if (how.awaken) {
          awaken(id, n, how, run, go);
          return;
        }
        var items = {};
        n.items.forEach(function(it) {
          items[it.id] = it;
        });
        var alive = n.items.filter(function(it) {
          return it.alive;
        }).length;
        var probes = n.probes || 4;
        var lines = n.say || {};
        var st = {probed: 0, placed: {}, tied: {}, knots: 0, warned: false, looked: {}, said: {}, ring: 0, aside: 0,
          misses: 0};
        var EDGE = [[110, 770], [1330, 770], [1190, 792], [250, 792], [960, 796]];
        var menu = null;
        // The Nest with things in the hands and three destinations (see above), and its plays by the hand.
        var places = !!how.destinations;
        var guide = {left: places ? n.guided || 0 : 0, want: null, lock: null, first: null};
        var holding = null;
        var tricked = {};
        var dests = null;
        var nudges = [];
        var hole = point(q.start);
        // Who says a line of the scene: [who, text], who being a thing of the place, the hero or someone who speaks.
        var speak = function(pair, end) {
          if (pair && Array.isArray(pair[0])) {
            // Several lines (the start of the Nest), one after another.
            var rest = pair.slice(1);
            speak(pair[0], function() {
              speak(rest.length ? rest : null, end);
            });
            return;
          }
          if (!pair || !pair[1]) {
            if (end) {
              end();
            }
            return;
          }
          var who = pair[0] === 'heroe' ? 'hero' : S.beings[pair[0]] ? 'being:' + pair[0] : pair[0];
          say(who, pair[1], end);
        };
        var once = function(key, end) {
          if (st.said[key]) {
            if (end) {
              end();
            }
            return;
          }
          st.said[key] = true;
          speak(lines[key], end);
        };
        var atSeed = function() {
          return Object.keys(st.placed).filter(function(k) {
            return st.placed[k] === 'seed';
          }).length;
        };
        var ribbon = function() {
          var dots = [];
          for (var i = 0; i < alive; i++) {
            dots.push(i < atSeed());
          }
          goal(how.goal, dots, ribbonMarks('nest', {gaps: alive, filled: atSeed(), of: probes, left: Math.max(0,
            probes - st.probed)}));
        };
        // The seed answers: it beats, stays cold, shivers, leans to a thing or opens.
        var seed = function(kind, toward) {
          var sd = S.seed;
          if (!sd || moment.still) {
            return;
          }
          var fig = S.figures && S.figures.seed;
          if (fig && fig.pose !== 'opened') {
            // Its gesture, and then back to rest (the engine plays its pose when the gesture ends); once open, it stays
            // open.
            var clip = {beat: 'beat', cold: 'cold', shiver: 'shiver', open: 'open'}[kind] ||
              (kind === 'lean' ? (toward && toward.x < sd.x ? 'lean.l' : 'lean.r') : null);
            if (clip && fig.puppet.play(clip, true) && kind === 'open') {
              fig.pose = 'opened';
            }
          }
          var halo = sd.displayHeight * 0.8 / 0.3;
          if (kind === 'beat') {
            S.fxPlay('semilla.latido', sd.x, sd.y, halo, {depth: sd.depth - 1});
            S.fxPlay('semilla.anillo', sd.x, sd.y, halo, {depth: sd.depth - 1});
            S.tweens.add({targets: sd, scale: sd.base * 1.25, duration: 220, yoyo: true, repeat: 2, ease: 'Sine.easeOut'});
            S.sparks.explode(10, sd.x, sd.y - 30);
            sound('beat', 'chime');
          } else if (kind === 'cold') {
            S.fxPlay('semilla.frio', sd.x, sd.y, halo, {depth: sd.depth + 1});
            sound('shiver', 'wrong');
            sd.setTint(0x9fd3ff);
            S.tweens.add({targets: sd, angle: 4, duration: 60, yoyo: true, repeat: 5, onComplete: function() {
              sd.clearTint();
              sd.setAngle(0);
            }});
          } else if (kind === 'shiver') {
            S.tweens.add({targets: sd, x: sd.x + 3, duration: 50, yoyo: true, repeat: 7});
          } else if (kind === 'lean' && toward) {
            S.tweens.add({targets: sd, angle: toward.x < sd.x ? -14 : 14, duration: 500, yoyo: true, hold: 900});
          } else if (kind === 'open') {
            S.fxPlay('semilla.destello', sd.x, sd.y, halo, {depth: sd.depth + 1});
            S.tweens.add({targets: sd, scale: sd.base * 1.8, alpha: 0, duration: 900, ease: 'Back.easeIn'});
            S.sparks.explode(28, sd.x, sd.y - 30);
            S.hearts.explode(8, sd.x, sd.y - 40);
          }
        };
        // A knot of the Embrollo: a thread from the tower to the thing, which takes its colour.
        var knotOn = function(b) {
          var w = b.sprite.displayWidth;
          var sheet = S.fxPlay('nudo', b.x, b.y, w, {part: 'aparece', keep: true, depth: b.y + 2});
          if (sheet) {
            b.knot = sheet;
            sheet.once('animationcomplete', function() {
              if (b.knot === sheet) {
                S.fxPlay('nudo', b.x, b.y, w, {part: 'queda', loop: true, sprite: sheet});
              }
            });
            return;
          }
          var g = S.add.graphics().setDepth(4300);
          g.lineStyle(4, 0xa98bff, 0.9);
          var top = {x: W - 90, y: -20};
          var mid = {x: (top.x + b.x) / 2 + 60, y: (top.y + b.y) / 2 - 80};
          var curve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(top.x, top.y),
            new Phaser.Math.Vector2(mid.x, mid.y), new Phaser.Math.Vector2(b.x, b.y - b.sprite.displayHeight * 0.6));
          curve.draw(g, 32);
          g.lineStyle(5, 0xa98bff, 1);
          g.strokeCircle(b.x, b.y - b.sprite.displayHeight * 0.5, Math.max(18, b.sprite.displayWidth * 0.35));
          b.knot = g;
          b.sprite.setTint(0xc8b6ff);
        };
        var knotOff = function(b) {
          if (b.knot) {
            var g = b.knot;
            b.knot = null;
            if (g.anims) {
              // The bow comes loose and the thread flies off.
              S.fxPlay('nudo', g.x, g.y, g.displayWidth, {part: 'deshace', sprite: g});
            } else {
              S.tweens.add({targets: g, alpha: 0, duration: 500, onComplete: function() {
                g.destroy();
              }});
            }
          }
          b.sprite.clearTint();
        };
        var hideMenu = function() {
          if (menu) {
            menu.remove();
            menu = null;
          }
        };
        var showMenu = function(b, untangle) {
          hideMenu();
          // The three, always in the same places: when no tries are left (or a knot is undone) the first one stays,
          // off, so that the others do not move under the finger. All three look alike: none seems off when it is not.
          var noProbe = untangle || st.probed >= probes;
          menu = document.createElement('div');
          menu.className = 'adventure-choices';
          menu.setAttribute('role', 'group');
          menu.setAttribute('aria-label', b.name);
          menu.innerHTML = ['probe', 'seed', 'aside'].map(function(a) {
            return '<button type="button" class="btn btn-main" data-act="' + a + '"' + (a === 'probe' && noProbe ?
              ' disabled' : '') + '>' + esc(t('app_adventure_nest_' + a)) + '</button>';
          }).join('');
          moment.layer.querySelector('.stage-ui').appendChild(menu);
          menu.querySelectorAll('[data-act]').forEach(function(btn) {
            btn.onclick = function() {
              if (state.phase !== 'explore') {
                return;
              }
              var act = btn.dataset.act;
              hideMenu();
              if (act === 'probe') {
                probe(b);
              } else if (untangle) {
                undo(b, act);
              } else {
                leave(b, act);
              }
            };
          });
          var first = menu.querySelector('button');
          if (first) {
            first.focus();
          }
        };
        var free = function() {
          state.phase = 'explore';
          S.last = S.time.now;
          ribbon();
          if (places) {
            drawDests();
            // Back to their place, at the front, out of the way of what is played.
            if (S.hero && distance(S.hero, hole) > 40 && atSeed() < alive) {
              S.walkTo(P.onGround(place, hole.x, hole.y), null);
            }
          }
        };
        // Put in its site: next to the seed, in a gap of the ring; aside, on the stone.
        var put = function(b, to, done) {
          st.placed[b.id] = to;
          var at = to === 'seed' ? how.ring[st.ring++ % how.ring.length] :
            [how.spots.aside[0] + (st.aside++ % 3 - 1) * 54, how.spots.aside[1]];
          b.state = 'jump';
          S.jump(b, at[0], at[1], null, function() {
            b.state = 'placed';
            b.home = {x: at[0], y: at[1]};
            if (to === 'seed') {
              S.sparks.explode(moment.still ? 3 : 8, at[0], at[1] - 20);
              // A note that rises with each living thing next to the seed: F, G, A, C, D (in tune with the music).
              var rates = [1, 1.122, 1.26, 1.498, 1.682];
              if (!(T.fx && T.fx.note && T.fx.note('settle', rates[Math.min(atSeed(), rates.length) - 1] || 1))) {
                sound('settle', 'chime');
              }
            }
            if (done) {
              done();
            }
          });
        };
        var tie = function(b, done) {
          st.tied[b.id] = true;
          st.misses++;
          st.knots++;
          var at = EDGE[(st.knots - 1) % EDGE.length];
          b.state = 'jump';
          S.jump(b, at[0], at[1], null, function() {
            b.state = 'tied';
            b.home = {x: at[0], y: at[1]};
            knotOn(b);
            var knot = lines.knot || [];
            // The first knot is said by the druid alone, what it means and how it is undone; the Embrollo's lines come
            // from the second one.
            var first = st.knots === 1 && lines.first_knot;
            speak(first ? null : knot[Math.min(st.knots, knot.length) - 1], function() {
              if (st.knots === 1) {
                once('first_knot', done);
              } else {
                done();
              }
            });
          });
        };
        var probe = function(b) {
          state.phase = 'busy';
          st.probed++;
          ribbon();
          run.events.push({n: id, probe: b.id});
          var it = items[b.id];
          var home = {x: b.home.x, y: b.home.y};
          b.state = 'jump';
          S.jump(b, how.spots.seed[0] + 70, how.spots.seed[1] + 10, null, function() {
            seed(it.alive ? 'beat' : 'cold');
            speak(it.probe, function() {
              var back = function() {
                S.jump(b, home.x, home.y, null, function() {
                  b.state = 'wait';
                  free();
                });
              };
              if (st.probed === 1) {
                once('first_probe', back);
              } else if (st.probed >= probes) {
                once('no_probes', back);
              } else {
                back();
              }
            });
          });
        };
        var leave = function(b, to) {
          state.phase = 'busy';
          var it = items[b.id];
          run.events.push({n: id, leave: b.id, to: to});
          var after = function() {
            free();
            check();
          };
          if (to === (it.alive ? 'seed' : 'aside')) {
            put(b, to, function() {
              if (places) {
                var told = function() {
                  free();
                  check();
                  byTheHand(it);
                };
                if (!tricked[b.id] && it.trick) {
                  // Put without trying it: its trick, now, and the druid tells it.
                  if (it.alive) {
                    seed('beat');
                  }
                  trick(b);
                  speak(it.probe, told);
                  return;
                }
                told();
                return;
              }
              once('first_leave', after);
            });
            return;
          }
          if (to === 'seed') {
            seed('shiver');
          }
          speak(it.wrong, function() {
            // With the aids, the first mistake is only a warning: the thing stays where it was, with no knot.
            if (data.aided && !st.warned) {
              st.warned = true;
              if (places) {
                b.state = 'jump';
                S.jump(b, b.home.x, b.home.y, null, function() {
                  b.state = 'wait';
                });
              }
              speak(lines.aided, after);
              return;
            }
            tie(b, after);
          });
        };
        var undo = function(b, to) {
          state.phase = 'busy';
          var it = items[b.id];
          var good = it.alive ? 'seed' : 'aside';
          run.events.push({n: id, untangle: b.id, to: to});
          delete st.tied[b.id];
          knotOff(b);
          if (to !== good) {
            // The wrong site is crossed out, and the thing goes by itself to the right one.
            S.emote(b, '✕');
          }
          put(b, good, function() {
            if (it.pop) {
              // What floats bursts when its knot is undone: it goes, and its drops fall.
              var w = b.sprite.displayWidth * 1.5;
              if (S.fxPlay('burbuja.revienta', b.x, b.y, w, {depth: b.y + 2})) {
                b.sprite.setVisible(false);
                b.state = 'gone';
              }
            }
            speak(lines.undone, function() {
              free();
              check();
            });
          });
        };
        // The living things next to the seed: the rest goes aside by itself, the five beat and the seed opens.
        var check = function() {
          var left = n.items.filter(function(it) {
            return it.alive && st.placed[it.id] !== 'seed';
          });
          if (left.length) {
            if (left.every(function(it) {
              return st.tied[it.id];
            })) {
              once('missing');
            }
            return;
          }
          clearInterval(idle);
          hideMenu();
          if (places) {
            hush();
            Object.keys(dests || {}).forEach(function(k) {
              dests[k].remove();
            });
            dests = null;
            S.onTick = null;
            S.onNestPlace = null;
          }
          state.phase = 'busy';
          S.mode = null;
          S.onTouch = null;
          verbButton(false);
          n.items.forEach(function(it) {
            if (!st.placed[it.id] && !st.tied[it.id]) {
              put(S.beings[it.id], 'aside');
            }
          });
          // The hero steps aside, to the side the creature does not land on: it is seen being born, alone.
          if (how.hatch && S.seed && S.hero) {
            S.walkTo(P.onGround(place, S.seed.x - 340, S.seed.y + 70), function() {
              S.hero.facing = 1;
            });
          }
          S.time.delayedCall(how.hatch ? 1600 : 900, function() {
            seed('open');
            if (how.hatch && S.seed) {
              // The creature is born out of the seed and lands at its side (where the model of the seed says), and from
              // now on goes with the hero.
              var h = S.seed.displayHeight || 90;
              setTimeout(function() {
                S.pet.x = S.seed.x + h * 1.29;
                S.pet.y = S.seed.y + h * 0.17;
                S.pet.facing = 1;
                if (!T.cast.act(S.pet, 'hatch')) {
                  S.hop(S.pet);
                }
                setTimeout(function() {
                  if (T.cast.act(S.pet, 'sneeze')) {
                    sound('sneeze', '');
                    S.fxPlay('criatura.estornudo', S.pet.x + 40, S.pet.y - 40, 160, {depth: S.pet.y + 5});
                  }
                  S.pet.mode = 'follow';
                }, moment.still ? 0 : 2300);
              }, moment.still ? 0 : 1460);
            }
            S.cheer(true);
            var said = (lines.opened || []).slice();
            var next = function() {
              var l = said.shift();
              if (l) {
                speak(l, function() {
                  setTimeout(next, 250);
                });
                return;
              }
              T.cast.act(S.pet, 'happy');
              // What the end counts, in the ribbon itself: the living things by the seed and the knots it cost.
              S.tally = {text: t('app_adventure_tally_nest', {alive: alive, knots: st.knots ? t(st.knots === 1 ?
                'app_adventure_tally_knot' : 'app_adventure_tally_knots', st.knots) : t('app_adventure_tally_noknots')}),
              dots: alive, knot: st.knots > 0};
              // The creature just born stays in sight until the child goes on: a moment to look at it (touched, it
              // is happy).
              var onward = function() {
                var stay = document.createElement('div');
                stay.className = 'adventure-choices adventure-seguir';
                stay.innerHTML = '<button type="button" class="btn btn-main">' + esc(t('app_adventure_go_on')) + '</button>';
                moment.layer.querySelector('.stage-ui').appendChild(stay);
                var born = lines.born || [];
                var again = 0;
                if (born[0]) {
                  speak(born[0], function() {
                    again = setTimeout(function() {
                      if (stay.isConnected) {
                        speak(born[1]);
                      }
                    }, 16000);
                  });
                }
                S.waitPet = true;
                S.onTouchAt = function(x, y) {
                  // Anywhere on its body: its feet are at (x, y), its middle half its height above.
                  var tall = S.pet && S.pet.sprite ? S.pet.sprite.displayHeight : 120;
                  if (S.pet && Math.hypot(x - S.pet.x, y - (S.pet.y - tall / 2)) < Math.max(120, tall * 0.7)) {
                    clearTimeout(again);
                    if (!T.cast.act(S.pet, 'happy')) {
                      S.hop(S.pet);
                    }
                    sound('joy', 'heart');
                  }
                };
                var btn = stay.querySelector('button');
                btn.focus();
                btn.onclick = function() {
                  clearTimeout(again);
                  S.waitPet = false;
                  S.onTouchAt = null;
                  stay.remove();
                  go(n.next);
                };
              };
              var after = how.hatch ? onward : function() {
                go(n.next);
              };
              if (st.knots) {
                after();
              } else {
                speak(lines.no_knot, after);
              }
            };
            next();
          });
        };
        n.items.forEach(function(it) {
          S.addBeing(it, how);
        });
        if (how.hatch) {
          // The creature is still the seed: it is not in the place until the seed opens.
          S.pet.mode = 'still';
          S.pet.x = -400;
          S.pet.y = 700;
        }
        S.spots = how.spots;
        S.touchable = ['wait', 'tied', 'placed'];
        S.mode = {kind: 'nest'};
        S.onTouch = function(b) {
          if (state.phase !== 'explore') {
            return;
          }
          S.last = S.time.now;
          if (places) {
            touchThing(b);
            return;
          }
          var it = items[b.id];
          if (b.state === 'placed') {
            // The why, also for who does not fail: a thing already in its site says it again.
            speak(it.why);
            return;
          }
          state.phase = 'busy';
          hideMenu();
          var tied = b.state === 'tied';
          var look = (it.looks || {})[role];
          S.look(b, role, function() {
            if (look && !st.looked[b.id]) {
              st.looked[b.id] = true;
              run.events.push({n: id, verb: b.id});
            }
            speak(tied ? it.why : look, function() {
              var open = function() {
                state.phase = 'explore';
                showMenu(b, tied);
              };
              if (tied) {
                open();
              } else {
                once('first_touch', open);
              }
            });
          });
        };
        // The help comes by itself, free and without giving the rule: the seed leans to a thing not looked at; with
        // two knots or a while more, the druid compares a living thing with one that is not, both still to be placed.
        var idle = setInterval(function() {
          if (!S || ended) {
            clearInterval(idle);
            return;
          }
          if (state.phase !== 'explore' || holding || guide.left > 0) {
            return;
          }
          var still = S.time.now - S.last;
          var help = lines.idle || {};
          if (!st.said.lean && still > (help.after || 40) * 1000) {
            st.said.lean = true;
            var unseen = n.items.filter(function(it) {
              return !st.looked[it.id] && !st.placed[it.id] && !st.tied[it.id];
            })[0];
            if (unseen) {
              seed('lean', S.beings[unseen.id]);
              var lean = S.beings[unseen.id];
              if (lean && lean.sprite) {
                S.handAt(lean.x, lean.y - lean.sprite.displayHeight * 0.6);
              }
            }
            S.last = S.time.now;
            return;
          }
          var cmp = lines.compare || {};
          if (!st.said.compare && (st.knots >= (cmp.knots || 2) || (st.said.lean && still > (cmp.after || 40) * 1000))) {
            var pair = (cmp.pairs || []).filter(function(p) {
              return !st.placed[p.alive] && !st.placed[p.not];
            })[0];
            if (pair) {
              st.said.compare = true;
              speak(pair.line);
            }
          }
        }, 1000);
        var begin = function() {
          state.phase = 'explore';
          S.last = S.time.now;
          ribbon();
          verbButton(false);
          if (places) {
            if (how.druid && S.speaker) {
              stroll(S.speaker, point(how.druid), -1);
            }
            showDests();
          }
          speak(lines.start);
        };
        if (places) {
          nestPlaces();
        }
        bring(how, begin, 0, lines.carry);

        /* The Nest with things in the hands: its destinations, the plays by the hand and the tricks. */

        /** The plays by the hand, the guide and the tricks of the Nest with destinations. */
        function nestPlaces() {
          // What the hero holds goes in their hands: in front of them, at the height of their hands.
          S.onTick = function() {
            if (holding && holding.state === 'held') {
              var h = handsAt();
              S.size(holding, S.hero.y + 6, 0.8);
              // Its middle in the hands, a little in front of the body.
              holding.x = h.x + S.hero.facing * 12;
              holding.y = S.hero.y + 6;
              holding.lift = h.y + holding.sprite.displayHeight * 0.55 - holding.y;
              holding.sprite.setPosition(holding.x, holding.y + holding.lift).setDepth(holding.y + 2);
            }
            placeDests();
          };
          // Touching the painting of the nest or of the stone, or the druid, is touching their destination.
          S.onNestPlace = function(x, y) {
            if (!holding) {
              return false;
            }
            var hit = Object.keys(how.boxes || {}).filter(function(k) {
              var bx = how.boxes[k];
              return x > bx[0] && x < bx[2] && y > bx[1] - 30 && y < bx[3];
            })[0];
            if (!hit && S.speaker && Math.abs(x - S.speaker.x) < 70 && y < S.speaker.y + 10 &&
                y > S.speaker.y - S.speaker.sprite.displayHeight - 40) {
              hit = 'probe';
            }
            if (hit) {
              destTouch(hit);
              return true;
            }
            return false;
          };
        }

        /** Where the hands of the hero are: those of their model, or in front of their chest. */
        function handsAt() {
          var p = S.hero.puppet;
          var h = p && T.model && T.model.is(p) && p.root && p.hands ? p.hands() : null;
          if (h) {
            return {x: h.x, y: h.y};
          }
          return {x: S.hero.x + S.hero.facing * 34, y: S.hero.y - S.hero.sprite.displayHeight * 0.45};
        }

        /** The words of the destinations agree with the thing in the hands (with nothing, as the first one would). */
        function genderOf(b) {
          return b && (items[b.id] || {}).gender === 'm' ? 'm' : 'f';
        }

        /** The three destinations: a drawing and a word each, over their place, lit when they can be touched. */
        function showDests() {
          if (dests) {
            return;
          }
          dests = {};
          ['probe', 'seed', 'aside'].forEach(function(k) {
            var el = document.createElement('button');
            el.type = 'button';
            el.className = 'adventure-destino';
            el.dataset.dest = k;
            el.onclick = function() {
              destTouch(k);
            };
            moment.layer.querySelector('.stage-ui').appendChild(el);
            dests[k] = el;
          });
          drawDests();
          placeDests();
        }

        /** What each destination says now, and whether it is lit. */
        function drawDests() {
          if (!dests) {
            return;
          }
          var g = genderOf(holding);
          var all = how.destinations === true ? n.destinations || {} : how.destinations;
          var left = Math.max(0, probes - st.probed);
          Object.keys(dests).forEach(function(k) {
            var label = (all[k] || {}).label;
            label = label && typeof label === 'object' ? label[g] || label.f || '' : label || '';
            var dots = '';
            if (k === 'probe') {
              for (var i = 0; i < probes; i++) {
                dots += '<i class="' + (i < left ? 'on' : '') + '"></i>';
              }
              dots = '<span class="adventure-luces" aria-hidden="true">' + dots + '</span>';
            }
            var open = !!holding && state.phase === 'explore' && (!guide.lock || guide.lock === k) &&
              !(k === 'probe' && holding.untangle);
            var el = dests[k];
            el.innerHTML = DEST_ICON[k] + '<span>' + esc(tx(label)) + '</span>' + dots;
            el.classList.toggle('on', open);
            el.setAttribute('aria-disabled', open ? 'false' : 'true');
            el.setAttribute('aria-label', tx(label) + (k === 'probe' ? ' · ' + left : ''));
          });
        }

        /** The destinations over their places, wherever the camera is. */
        function placeDests() {
          if (!dests || !S.game || !S.game.canvas) {
            return;
          }
          var cam = S.cameras.main;
          var r = S.game.canvas.getBoundingClientRect();
          var k = r.width / S.game.canvas.width;
          var at = {probe: [S.speaker ? S.speaker.x : how.labels.probe[0], how.labels.probe[1]], seed: how.labels.seed,
            aside: how.labels.aside};
          Object.keys(dests).forEach(function(d) {
            var x = Math.round(r.left + (at[d][0] - cam.worldView.x) * cam.zoom * k);
            var y = Math.round(r.top + (at[d][1] - cam.worldView.y) * cam.zoom * k);
            var el = dests[d];
            // On a narrow screen (a phone held upright) a destination out of sight stays at its edge, where it can be
            // touched: what is there is still taken there.
            var half = (el.offsetWidth || 120) / 2 + 8;
            var far = x < r.left + half || x > r.right - half;
            x = Math.max(r.left + half, Math.min(r.right - half, x));
            y = Math.max(r.top + 130, Math.min(r.bottom - 95, y));
            el.classList.toggle('lejos', far);
            if (el.dataset.x !== String(x) || el.dataset.y !== String(y)) {
              el.dataset.x = x;
              el.dataset.y = y;
              el.style.left = x + 'px';
              el.style.top = y + 'px';
            }
          });
        }

        /** A destination that cannot be touched now says so with a little shake. */
        function shake(k) {
          st.misses++;
          var el = dests && dests[k];
          if (el) {
            el.classList.remove('tiembla');
            void el.offsetWidth;
            el.classList.add('tiembla');
          }
        }

        /**
         * The guide of the plays by the hand, in three steps: the hand after a while (at once, if asked), the order in
         * other words after a while more, and the hand again, longer, on what is to be touched. Then it is quiet.
         */
        function nudge(where, again, now) {
          hush();
          var hand = function(ms) {
            var p = where === 'probe' ? {x: S.speaker ? S.speaker.x : how.labels.probe[0], y: how.labels.probe[1] + 40} :
              how.labels[where] ? point(how.labels[where]) : S.beings[where] ? {x: S.beings[where].x, y: S.beings[where].y -
              S.beings[where].sprite.displayHeight * 0.6} : null;
            if (p && S && S.handAt && !ended && state.phase === 'explore') {
              S.handAt(p.x, p.y, ms);
            }
          };
          // The hand on the answer only when asked, or after two touches that missed: waiting is not playing (the blind
          // player of the whole path found that waiting for the hand was enough). Before, only the order in other words.
          var shows = now || st.misses >= 2;
          if (shows) {
            nudges.push(setTimeout(function() {
              hand(4500);
            }, now ? 300 : 8000));
          }
          if (again) {
            nudges.push(setTimeout(function() {
              if (!ended && state.phase === 'explore') {
                speak(again);
              }
            }, 16000));
          }
          // Who does not touch at all is not left alone: the hand all the same, much later.
          nudges.push(setTimeout(function() {
            hand(6000);
          }, shows ? 24000 : 40000));
        }

        /** The guide is quiet: something was done. */
        function hush() {
          nudges.forEach(clearTimeout);
          nudges = [];
        }

        /**
         * A thing touched: the hero goes, looks at it the way of their role, it says its trait (or, tangled, its trick
         * again and why), and it goes up to the hero's hands.
         *
         * @param {Object} b
         */
        function touchThing(b) {
          var it = items[b.id];
          if (b === holding) {
            return;
          }
          if (b.state === 'placed') {
            speak(it.why);
            return;
          }
          if (holding) {
            // What is held is played first by the hand, or when its knot is being undone; else it goes back to its place.
            if (guide.left > 0 || holding.untangle) {
              shake(guide.lock || 'probe');
              return;
            }
            putDown(holding);
          }
          if (guide.want && b.id !== guide.want) {
            return;
          }
          hush();
          state.phase = 'busy';
          drawDests();
          var tied = b.state === 'tied';
          var look = (it.looks || {})[role];
          S.look(b, role, function() {
            if (look && !st.looked[b.id]) {
              st.looked[b.id] = true;
              run.events.push({n: id, verb: b.id});
            }
            if (tied) {
              trick(b, true);
            }
            speak(tied ? it.why : look, function() {
              pickUp(b, tied);
              state.phase = 'explore';
              S.last = S.time.now;
              if (guide.left > 0) {
                guide.want = null;
                guide.lock = 'probe';
                drawDests();
                var ft = lines.first_touch || [];
                if (!st.said.first_touch) {
                  st.said.first_touch = true;
                  speak(ft[0], function() {
                    nudge('probe', ft[1]);
                  });
                } else {
                  nudge('probe', ft[1], true);
                }
                return;
              }
              drawDests();
            });
          });
        }

        /** Up to the hero's hands. */
        function pickUp(b, untangle) {
          holding = b;
          b.state = 'held';
          b.untangle = !!untangle;
          if (untangle) {
            knotOff(b);
          }
          if (b.breath) {
            b.breath.pause();
          }
          S.hero.pose = 'carry';
          S.hero.walkClip = 'carry.walk';
          sound('pick', 'tap');
          // Back to their place at the front with it, where it is seen and the three destinations are far from them.
          if (distance(S.hero, hole) > 40) {
            S.walkTo(P.onGround(place, hole.x, hole.y), function() {
              S.hero.facing = -1;
            });
          }
        }

        /** Out of the hands. */
        function letGo() {
          var b = holding;
          holding = null;
          S.hero.pose = null;
          S.hero.walkClip = null;
          if (b && b.breath) {
            b.breath.resume();
          }
          return b;
        }

        /** Back to its place of the clearing, untouched. */
        function putDown(b) {
          letGo();
          b.state = 'jump';
          S.jump(b, b.home.x, b.home.y, null, function() {
            b.state = 'wait';
          });
        }

        /**
         * A destination touched with a thing in the hands: the light of the staff asks the seed, or the thing is taken
         * to the nest or to the stone.
         *
         * @param {string} k probe, seed or aside.
         */
        function destTouch(k) {
          if (state.phase !== 'explore') {
            return;
          }
          S.last = S.time.now;
          if (!holding || (guide.lock && guide.lock !== k)) {
            shake(k);
            return;
          }
          var b = holding;
          if (k === 'probe') {
            if (b.untangle) {
              shake(k);
              return;
            }
            var spends = guide.left <= 0;
            if (spends && st.probed >= probes) {
              speak(lines.no_probes);
              return;
            }
            lightUp(b, spends);
            return;
          }
          hush();
          state.phase = 'busy';
          drawDests();
          var spot = k === 'seed' ? how.spots.seed : how.spots.aside;
          var side = S.hero.x < spot[0] ? -1 : 1;
          // The hero takes it there, and it jumps from their hands.
          S.walkTo(P.onGround(place, spot[0] + side * (k === 'seed' ? 230 : 150), spot[1] + 70), function() {
            S.hero.facing = -side;
            var untangle = b.untangle;
            letGo();
            b.untangle = false;
            if (untangle) {
              undo(b, k);
            } else {
              leave(b, k);
            }
          });
        }

        /**
         * The light of the staff asks the seed: it flies to the thing in the hands and, through it, to the seed, which
         * beats or stays cold; the thing does its trick the first time, and the druid tells it. By the hand, it is free,
         * and the druid says where it goes.
         *
         * @param {Object} b
         * @param {boolean} spends
         */
        function lightUp(b, spends) {
          hush();
          state.phase = 'busy';
          if (spends) {
            st.probed++;
          }
          run.events.push({n: id, probe: b.id});
          ribbon();
          drawDests();
          var it = items[b.id];
          var tip = S.speaker ? {x: S.speaker.x + (S.speaker.facing || 1) * 24, y: S.speaker.y -
            S.speaker.sprite.displayHeight * 0.92} : point(how.labels.probe);
          var mid = {x: b.sprite.x, y: b.sprite.y - b.sprite.displayHeight * 0.5};
          var to = {x: S.seed ? S.seed.x : how.spots.seed[0], y: (S.seed ? S.seed.y : how.spots.seed[1]) - 30};
          T.cast.act(S.speaker, 'point');
          sound('look', 'chime');
          glide(tip, mid, function() {
            glide(mid, to, function() {
              seed(it.alive ? 'beat' : 'cold');
              trick(b);
              speak(it.probe, function() {
                if (guide.left > 0) {
                  guide.lock = it.alive ? 'seed' : 'aside';
                  state.phase = 'explore';
                  drawDests();
                  var said = ((lines.guided || {})[it.alive ? 'alive' : 'not'] || {})[genderOf(b)];
                  speak(said, function() {
                    nudge(guide.lock, null, true);
                  });
                  return;
                }
                state.phase = 'explore';
                drawDests();
              });
            });
          });
        }

        /** A little light that flies from a point to another. */
        function glide(from, to, done) {
          var glow = S.add.image(from.x, from.y, 'soft').setTint(0xffe9a8).setBlendMode('ADD').setScale(0.9)
            .setDepth(4650);
          S.tweens.add({targets: glow, x: to.x, y: to.y, duration: moment.still ? 1 : 480, ease: 'Sine.easeInOut',
            onComplete: function() {
              glow.destroy();
              done();
            }});
        }

        /**
         * The trick of a thing, the first time it is tried or put in its site (or again, touched with its knot): its
         * drawing changes, a flash comes out where its drawing says, and it may go back to its usual drawing after.
         *
         * @param {Object} b
         * @param {boolean} [again]
         */
        function trick(b, again) {
          var tk = (items[b.id] || {}).trick;
          if (!tk || (tricked[b.id] && !again)) {
            return;
          }
          tricked[b.id] = true;
          var base = 'being.' + b.id;
          var factor = b.state === 'held' ? 0.8 : 1;
          var swap = function(key) {
            if (key && S.textures.exists(key)) {
              b.sprite.setTexture(key);
              S.size(b, b.y, factor);
            }
          };
          if (tk.shimmer) {
            // Its colours turn: no drawing of its own.
            var tints = [0xffd1f0, 0xc8f0ff, 0xfff1bd, 0xd7ffd0];
            tints.forEach(function(c, i) {
              S.time.delayedCall(moment.still ? 0 : i * 260, function() {
                b.sprite.setTint(c);
              });
            });
            S.time.delayedCall(moment.still ? 400 : 1300, function() {
              b.sprite.clearTint();
            });
            S.sparks.explode(moment.still ? 2 : 6, b.sprite.x, b.sprite.y - b.sprite.displayHeight * 0.5);
            return;
          }
          var flash = function() {
            var fx = tk.flash || [0.5, 0.45];
            var w = b.sprite.displayWidth;
            var h = b.sprite.displayHeight;
            var px = b.sprite.x - w * 0.5 + fx[0] * w;
            var py = b.sprite.y - h + fx[1] * h;
            var glow = S.add.image(px, py, 'soft').setTint(0xfff1bd).setBlendMode('ADD').setScale(0.3).setDepth(4700);
            S.tweens.add({targets: glow, scale: 1.7, alpha: 0, duration: moment.still ? 1 : 750, onComplete: function() {
              glow.destroy();
            }});
            S.sparks.explode(moment.still ? 2 : 9, px, py);
          };
          var main = function() {
            swap(tk.art);
            flash();
            if (tk.back) {
              S.time.delayedCall(moment.still ? 1800 : 2600, function() {
                swap(base);
              });
            }
          };
          if (tk.before && S.textures.exists(tk.before) && !moment.still) {
            swap(tk.before);
            S.time.delayedCall(700, main);
          } else {
            main();
          }
        }

        /**
         * The plays by the hand, after a thing put in its site: the second, a thing of the other kind; then the child
         * plays alone.
         *
         * @param {Object} it The thing just put.
         */
        function byTheHand(it) {
          if (guide.left <= 0) {
            return;
          }
          guide.left--;
          guide.lock = null;
          if (guide.left > 0) {
            // A thing of the other kind, still to be played.
            var next = (lines.guided || {}).next || {};
            var want = Object.keys(next).filter(function(k) {
              return items[k] && !!items[k].alive !== !!it.alive && !st.placed[k] && !st.tied[k];
            })[0];
            if (!want) {
              guide.left = 0;
            } else {
              guide.want = want;
              drawDests();
              // What the druid said of the thing just put ends first: the next one waits for it.
              T.fx.whenQuiet(function() {
                speak(next[want][0], function() {
                  nudge(want, next[want][1]);
                });
              });
              return;
            }
          }
          guide.want = null;
          drawDests();
          T.fx.whenQuiet(function() {
            speak(lines.lights);
          });
        }
      };

      /** @var {Object} The drawings of the destinations of the Nest: the staff with its light, the beat and the frost. */
      var DEST_ICON = {
        probe: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 22 15 6" fill="none" stroke="currentColor" ' +
          'stroke-width="2.2" stroke-linecap="round"/><circle cx="16" cy="4.5" r="3.2" fill="#ffe08a"/></svg>',
        seed: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 13h5l2-5 3 10 3-8 2 3h5" fill="none" ' +
          'stroke="#ff8fb3" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        aside: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="#a9dcff" stroke-width="2" ' +
          'stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7"/><path d="m9.5 3.5 2.5 2 2.5-2M9.5 ' +
          '20.5l2.5-2 2.5 2"/></g></svg>'
      };

      /**
       * A figure of the place walks to a point (who lives here going to her place): it faces where it goes, its feet
       * keep step, and it faces as asked when it arrives.
       *
       * @param {Object} f
       * @param {Object} to {x, y}
       * @param {number} [face]
       * @param {Function} [done]
       */
      var stroll = function(f, to, face, done) {
        var d = distance(f, to);
        if (d < 4 || moment.still) {
          f.x = to.x;
          f.y = to.y;
          f.facing = face || f.facing;
          if (done) {
            done();
          }
          return;
        }
        f.facing = Math.sign(to.x - f.x) || f.facing;
        f.moving = true;
        S.tweens.add({targets: f, x: to.x, y: to.y, duration: d / 150 * 1000, ease: 'Linear', onComplete: function() {
          f.moving = false;
          f.facing = face || f.facing;
          if (done) {
            done();
          }
        }});
      };

      /**
       * The seed comes to the hands of the hero and the hero leaves it in the nest (the first minute, touches 6 and 7):
       * it flies from the bottom edge (the hands of who plays) and reaches the hero's hands as it catches it (`receive`);
       * the hero holds it (`carry`) while the nest shines; touched, the hero carries it there (`carry.walk`), leaves it
       * (`place`) and it slides to the middle of the nest. Where the hero or the seed is not a model with hands, the seed
       * is in the nest from the start.
       *
       * @param {Object} how
       * @param {Function} done
       */
      var bring = function(how, done, waited, carry) {
        var fig = S.figures && S.figures.seed;
        var hero = S.hero;
        var is = function(p) {
          return !!(p && T.model && T.model.is(p));
        };
        var holder = hero && is(hero.puppet) ? hero.puppet : null;
        var seedModel = fig && is(fig.puppet) ? fig.puppet : null;
        if (how.bring && !moment.still && holder && seedModel && (!holder.root || !seedModel.root) && (waited || 0) < 40) {
          // The models are still coming: a little more, up to eight seconds.
          state.phase = 'busy';
          setTimeout(function() {
            if (S && moment) {
              bring(how, done, (waited || 0) + 1, carry);
            }
          }, 200);
          return;
        }
        if (!how.bring || moment.still || !holder || !seedModel || !holder.hands()) {
          done();
          return;
        }
        state.phase = 'busy';
        var home = {x: fig.x, y: fig.y};
        var rest = seedModel.tall;
        var cam = S.cameras.main;
        var clip = function(name, key, fallback) {
          var v = ((holder.info || {})[name] || {})[key];
          return typeof v === 'number' ? v : fallback;
        };
        // From the bottom edge of the screen to the hero's hands, as tall as it will be in them.
        fig.x = cam.worldView.centerX;
        fig.y = cam.worldView.bottom + 60;
        fig.lift = 0;
        hero.pose = 'carry';
        holder.play('receive', true);
        // Held perhaps smaller than it stands (extras.sostener.escala), and the arms out before it flies: the gesture
        // starts 0.3 s before the flight, so that the hands are there when it comes.
        var held = (seedModel.metres || 0.3) * holder.perMetre() *
          (Number((((seedModel.extras || {}).sostener) || {}).escala) || 1);
        var hands = holder.hands();
        // Its ground stays just in front of the hero's feet and the height of the hands goes in its lift: what is in
        // front is what stands lower on the screen, so a seed at the height of the hands went behind the body.
        var front = hero.y + 6;
        S.tweens.add({targets: fig, x: hands.x, y: front, lift: hands.y + held * 0.45 - front,
          duration: clip('receive', 'catch', 1) * 1000, delay: 300,
          ease: 'Sine.easeOut', onUpdate: function(tw) {
            seedModel.tall = rest + (held - rest) * tw.progress;
          }, onComplete: function() {
            holder.hold(seedModel);
            // The nest shines, and waits to be touched.
            var glow = S.add.ellipse(home.x, home.y - 10, 260, 90, 0xffd27a, 0.35).setDepth(home.y - 1);
            var shine = S.tweens.add({targets: glow, alpha: 0.12, duration: 900, yoyo: true, repeat: -1});
            S.waitNest = home;
            // Where it goes, said; said again in other words if the nest is not touched.
            var tell = function(pair) {
              if (pair && pair[1] && S && S.waitNest) {
                say(pair[0], pair[1]);
              }
            };
            if (!how.autoPlace) {
              tell((carry || [])[0]);
            }
            // The guide, by steps: the hand on the nest after a while, then the line in other words.
            var pointing = setTimeout(function() {
              if (S && S.waitNest && S.handAt) {
                S.handAt(home.x, home.y - 30, 4500);
              }
            }, 8000);
            var again = setTimeout(function() {
              tell((carry || [])[1]);
            }, 16000);
            S.onTouchAt = function(x, y) {
              if (Math.hypot(x - home.x, (y - home.y) * 1.8) > 200) {
                return;
              }
              clearTimeout(again);
              clearTimeout(pointing);
              S.onTouchAt = null;
              S.waitNest = null;
              shine.stop();
              glow.destroy();
              var side = hero.x < home.x ? -1 : 1;
              hero.walkClip = 'carry.walk';
              // Beside the nest, on the grass, not on its rim.
              S.walkTo(P.onGround(place, home.x + side * 215, home.y + 62), function() {
                hero.walkClip = null;
                hero.pose = null;
                hero.facing = -side;
                holder.play('place', true);
                setTimeout(function() {
                  var at = holder.letGo(seedModel);
                  if (at) {
                    // Out of the hands in front of the hero, at their height; down into the nest.
                    fig.x = at.x;
                    fig.y = hero.y + 6;
                    fig.lift = at.y - fig.y;
                  }
                  seedModel.tall = held;
                  S.tweens.add({targets: fig, x: home.x, y: home.y, lift: 0, duration: 600, ease: 'Sine.easeInOut',
                    onUpdate: function(tw) {
                      seedModel.tall = held + (rest - held) * tw.progress;
                    }, onComplete: function() {
                      seedModel.tall = rest;
                      seedModel.play('idle', true);
                      // Out of the way of what goes next to the seed.
                      S.walkTo(P.onGround(place, home.x + side * 330, home.y + 70), function() {
                        hero.facing = -side;
                      });
                      done();
                    }});
                }, clip('place', 'release', 1.35) * 1000);
              });
            };
            if (how.autoPlace) {
              // The hero catches it and leaves it in the nest by themself (the acorn of the Claro): no touch asked.
              setTimeout(function() {
                if (S && S.onTouchAt) {
                  S.onTouchAt(home.x, home.y);
                }
              }, moment.still ? 0 : 500);
            }
          }});
      };

      /* ---------- The rescue of the place: what is alive keeps still, what moves is not ---------- */

      /**
       * The rescue of a place (the climb): the junk of the Embrollo crosses it, and among it a living being keeps still,
       * quiet with fear. The child brings their creature to one of them, touching it or dragging the creature there: the
       * living one notices it and flinches, a thing is only pushed. There, sniffing takes a few seconds while the rest goes
       * on moving, and daring is at once. Right, the being is set free, does what it does and goes to its corner, where it
       * stays; wrong, the thing shows what it is, the creature sneezes and the being hides; if the things leave, the round
       * goes by and its being hides. With no time or with no movement, nothing leaves. Those set free in an earlier play are
       * in their corners already, and their rounds are not played again.
       *
       * @param {string} id
       * @param {Object} n
       * @param {Object} how
       * @param {Object} run
       * @param {Function} go
       */
      /**
       * «Hoja a hoja» (a node `grow`): the game over the place (app/grow.js), with the engine of the place lent and
       * the place asleep under it. Each play that ends goes as an event of the node, the bet of the stake too; the
       * button that goes on («Cruzar», «Subir», «Seguir») gives the place back and goes to the next node. If the game
       * cannot open, the scene goes on as a list.
       *
       * @param {string} id
       * @param {Object} n
       * @param {Object} how
       * @param {Object} run
       * @param {Function} go
       */
      /**
       * The shoot of the Nest planted on the bank of the stream, before its game: the spot shines with a hand on it;
       * touched (or anywhere near), the hero walks there, bends to leave it, and the shoot is in the ground.
       *
       * @param {Object} how plant: {at: [x, y], picture, say: [who, text] (the second form)}.
       * @param {Function} done
       */
      var plant = function(how, done) {
        var p = how.plant;
        var at = point(p.at || [470, 700]);
        var glow = S.add.ellipse(at.x, at.y - 6, 120, 44, 0xffd27a, 0.4).setDepth(at.y - 1);
        var shine = moment.still ? null : S.tweens.add({targets: glow, alpha: 0.12, duration: 900, yoyo: true, repeat: -1});
        var pointing = setTimeout(function() {
          if (S && S.handAt) {
            S.handAt(at.x, at.y - 20, 4500);
          }
        }, 1200);
        var again = setTimeout(function() {
          if (p.say) {
            say(p.say[0] === 'heroe' ? 'hero' : p.say[0], p.say[1]);
          }
        }, 16000);
        S.waitNest = at;
        // The spot in sight on a narrow screen too: the camera looks at it, not at the hero, until it is planted.
        S.camFocus = {x: at.x, y: at.y - 160};
        state.phase = 'explore';
        S.onTouchAt = function(x, y) {
          if (Math.hypot(x - at.x, (y - at.y) * 1.6) > 160) {
            return;
          }
          clearTimeout(pointing);
          clearTimeout(again);
          S.onTouchAt = null;
          S.waitNest = null;
          S.camFocus = null;
          state.phase = 'busy';
          if (shine) {
            shine.stop();
          }
          glow.destroy();
          S.walkTo(P.onGround(place, at.x + 70, at.y + 30), function() {
            S.hero.facing = -1;
            var bent = S.hero.puppet && S.hero.puppet.play && S.hero.puppet.play('place', true);
            setTimeout(function() {
              if (S.textures.exists('plant.shoot')) {
                var shoot = S.add.image(at.x, at.y, 'plant.shoot').setOrigin(0.5, 0.95).setDepth(at.y);
                shoot.setScale(64 / (shoot.height || 64));
                if (!moment.still) {
                  shoot.setScale(0.01);
                  S.tweens.add({targets: shoot, scale: 64 / (shoot.height || 64), duration: 500, ease: 'Back.easeOut'});
                }
              }
              // Where the painting already has its shoot, the shoot planted is that one: a sparkle over it.
              S.sparks.explode(moment.still ? 4 : 12, at.x, at.y - 24);
              sound('plant', 'tap');
              S.planted = true;
              setTimeout(done, moment.still ? 0 : 700);
            }, moment.still || !bent ? 0 : 1200);
          });
        };
      };

      var oak = function(id, n, how, run, go) {
        state.phase = 'busy';
        // Before the game, the shoot of the acorn is planted on the bank: a hand on the spot; touched, the hero goes
        // and plants it; «Plántala aquí» if nothing is touched for a while.
        if (how.plant && !S.planted) {
          plant(how, function() {
            oak(id, n, how, run, go);
          });
          return;
        }
        // What who lives here says before the game, when its stone is touched (the invitation to the slope).
        if (how.say && !how.said) {
          how.said = true;
          tell(how.say, function() {
            oak(id, n, how, run, go);
          });
          return;
        }
        T.grow.open({
          moment: moment,
          scene: S,
          level: n.level,
          grow: data.grow,
          bet: !!n.bet,
          cheers: !!n.creaturecheers,
          names: {druida: (data.speakers || {})['druida-mayor'] || t('app_grow_ui_druida'),
            embrollo: (data.speakers || {}).embrollo || t('app_grow_ui_embrollo')},
          onplay: function(ev) {
            run.events.push({n: id, grow: ev.grow});
          },
          onbet: function(k) {
            run.events.push({n: id, bet: k});
          },
          onwon: function() {
            // The place as the game left it (the oak's branch over the stream), before its ending is told.
            if (S.placeLayers) {
              var end = sc.nodes[n.next] || {};
              S.placeLayers((data.flags || []).concat((end.effects || []).map(function(e) {
                return e.flag || '';
              })));
            }
            go(n.next);
          },
          onleave: function() {
            var x = moment.layer.querySelector('[data-stage-close]');
            if (x) {
              x.click();
            }
          }
        }).catch(function(e) {
          window.console.error(e);
          if (moment.toList) {
            moment.toList();
          }
        });
      };

      /**
       * The hummingbird of «Sin parar» before its game, in the place (the other bank, with the lantern lit): it comes
       * back to the honeysuckle of the post and drinks; the creature smells its two flowers when it is touched (one with
       * nectar, one wilted: what it will use in the game); then the hummingbird flies off toward the path and comes back,
       * it cannot stop eating, and the Embrollo says its lie from afar. Without the sheet of the bird, only the words.
       *
       * @param {Object} intro back, smell, ask, wants, lie (lines [who, text]), flower and wilted ([x, y]).
       * @param {Function} done
       */
      var birdIntro = function(intro, done) {
        // With no movement, the hummingbird is where it goes at once.
        var still = !!moment.still;
        var clips = (S.cache.json.get('anim.spr.colibri') || {}).clips || {};
        var bird = null;
        var flower = point(intro.flower || [1265, 518]);
        var wilted = point(intro.wilted || [1153, 628]);
        var clip = function(name) {
          var c = clips[name];
          if (!bird || !c) {
            return;
          }
          var key = 'colibri.' + name;
          if (!S.anims.exists(key)) {
            S.anims.create({key: key, frames: c.cuadros.map(function(f) {
              return {key: 'spr.colibri', frame: f};
            }), frameRate: c.fps || 24, repeat: c.loop ? -1 : 0});
          }
          bird.setOrigin(c.anchor[0], c.anchor[1]).play(key);
        };
        if (S.textures.exists('spr.colibri') && clips.vuela) {
          bird = S.add.sprite(W + 160, flower.y - 120, 'spr.colibri', 0).setScale(0.5).setDepth(flower.y + 40);
        }
        // Why the meadow, before «look who's back»: the Embrollo ran off that way and the hummingbird knows where (the
        // blind player of the second whole path went from the oak to a hummingbird with no reason).
        var leadKey = 'app_climb_bridge_prado';
        var lead = t(leadKey);
        lead = lead && lead !== '[' + leadKey + ']' && intro.back ? ['druida-mayor', lead] : null;
        var line = function(l, next) {
          if (!l) {
            next();
            return;
          }
          if (l === intro.back && lead) {
            var first = lead;
            lead = null;
            line(first, function() {
              line(l, next);
            });
            return;
          }
          say(l[0] === 'druida-mayor' ? q.speaker.who : l[0], l[1], function() {
            setTimeout(next, 250);
          });
        };
        var fly = function(x, y, ms, name, next) {
          if (!bird) {
            next();
            return;
          }
          clip(name);
          if (still) {
            bird.setPosition(x, y);
            next();
            return;
          }
          S.tweens.add({targets: bird, x: x, y: y, duration: ms, ease: 'Sine.easeInOut', onComplete: next});
        };
        var bubbles = [];
        // A bubble over a flower, as the nose of the game shows them: drops of nectar, or a cross for a wilted one.
        var bubble = function(at, good) {
          var g = S.add.graphics().setDepth(4600);
          var x = at.x;
          var y = at.y - 90;
          g.fillStyle(0xfff6e0, 0.96);
          g.fillCircle(x, y, 38);
          g.fillTriangle(x - 9, y + 32, x + 9, y + 32, x, y + 52);
          if (good) {
            for (var i = 0; i < 3; i++) {
              var cx = x - 24 + i * 24;
              var pts = [];
              for (var k = 0; k < 6; k++) {
                var an = Math.PI / 3 * k + Math.PI / 6;
                pts.push({x: cx + 11 * Math.cos(an), y: y + 11 * Math.sin(an)});
              }
              g.fillStyle(0xffc33d, 1);
              g.fillPoints(pts, true);
            }
          } else {
            g.lineStyle(6, 0xa58b8b, 1);
            g.lineBetween(x - 16, y - 16, x + 16, y + 16);
            g.lineBetween(x + 16, y - 16, x - 16, y + 16);
          }
          if (!still) {
            g.setAlpha(0);
            S.tweens.add({targets: g, alpha: 1, duration: 300});
          }
          bubbles.push(g);
        };
        // 2.1: it comes back like an arrow and drinks at the open flower. The creature knows it if it found its secret
        // the first day (a mark of the path): a jump of joy; if not, it looks at it with its head tilted.
        fly(flower.x, flower.y, 1300, 'llega', function() {
          clip('liba');
          if (S.pet) {
            var climbed = T.climb && T.climb.state ? T.climb.state() || {} : {};
            var knew = (climbed.marks || []).indexOf(intro.secret || 'secretbird') >= 0;
            if (!T.cast.act(S.pet, knew ? 'celebrate' : 'think') && knew) {
              T.cast.act(S.pet, 'happy');
            }
            if (knew) {
              sound('chime', 'tap');
            }
          }
          line(intro.back, function() {
            // 2.3: the creature smells the two flowers of the post, when it is touched.
            if (!S.pet) {
              ask();
              return;
            }
            var pet = S.pet;
            if (S.handAt) {
              S.handAt(pet.x, pet.y - 60, 6000);
            }
            var again = setTimeout(function() {
              line(intro.touch, function() {
                return null;
              });
            }, 12000);
            var smelt = false;
            var sniff = function() {
              if (smelt) {
                return;
              }
              smelt = true;
              clearTimeout(again);
              S.onTouchAt = null;
              S.waitPet = false;
              if (!T.cast.act(pet, 'smell')) {
                pet.pose = 'smell';
              }
              sound('rustle', 'tap');
              setTimeout(function() {
                pet.pose = null;
                bubble(flower, true);
                bubble(wilted, false);
                T.cast.act(pet, 'happy');
                line(intro.smell, ask);
              }, still ? 300 : 1600);
            };
            // The place waits for the creature: a touch goes only to it.
            S.waitPet = true;
            S.onTouchAt = function(x, y) {
              if (Math.hypot(x - pet.x, y - (pet.y - 40)) < 170) {
                sniff();
              }
            };
            // Nobody touches: after a while it smells by itself, so that nobody is stuck before the game.
            setTimeout(sniff, 24000);
          });
        });
        // 2.4: it wants to guide the creature, flies off toward the path and comes back to eat; the Embrollo, from afar.
        var ask = function() {
          fly(flower.x - 520, flower.y - 140, 1100, 'vuela', function() {
            fly(flower.x, flower.y, 1100, 'vuela', function() {
              clip('liba');
              line(intro.wants, function() {
                line(intro.lie, function() {
                  bubbles.forEach(function(g) {
                    g.destroy();
                  });
                  if (bird) {
                    bird.destroy();
                  }
                  done();
                });
              });
            });
          });
        };
      };

      /**
       * «Sin parar» (a node `fly`): the game over the place (app/fly.js), with the engine of the place lent and the place
       * asleep under it, after the hummingbird has come back to the post (`intro`, the first time). Each play that ends
       * goes as an event of the node; «Seguir» gives the place back and goes to the next node. If the game cannot open,
       * the scene goes on as a list.
       *
       * @param {string} id
       * @param {Object} n
       * @param {Object} how
       * @param {Object} run
       * @param {Function} go
       */
      var hummingbird = function(id, n, how, run, go) {
        state.phase = 'busy';
        if (how.intro && !how.introduced) {
          how.introduced = true;
          birdIntro(how.intro, function() {
            hummingbird(id, n, how, run, go);
          });
          return;
        }
        if (how.say && !how.said) {
          how.said = true;
          tell(how.say, function() {
            hummingbird(id, n, how, run, go);
          });
          return;
        }
        T.fly.open({
          moment: moment,
          scene: S,
          level: n.level,
          fly: data.fly,
          cheers: !!n.creaturecheers,
          presented: !!n.presented || !!how.intro,
          names: {druida: (data.speakers || {})['druida-mayor'] || t('app_fly_ui_druida'),
            embrollo: (data.speakers || {}).embrollo || t('app_fly_ui_embrollo')},
          onplay: function(ev) {
            run.events.push({n: id, fly: ev.fly});
          },
          onwon: function() {
            go(n.next);
          },
          onleave: function() {
            var x = moment.layer.querySelector('[data-stage-close]');
            if (x) {
              x.click();
            }
          }
        }).catch(function(e) {
          window.console.error(e);
          if (moment.toList) {
            moment.toList();
          }
        });
      };

      /**
       * «A oscuras» (a node `dark`): the game over the place (app/dark.js), with the engine of the place lent and the place
       * asleep under it, after what the place says first (`say`). Each night that ends goes as an event of the node;
       * «Seguir» gives the place back and goes to the next node. If the game cannot open, the scene goes on as a list.
       *
       * @param {string} id
       * @param {Object} n
       * @param {Object} how
       * @param {Object} run
       * @param {Function} go
       */
      var bat = function(id, n, how, run, go) {
        state.phase = 'busy';
        if (how.say && !how.said) {
          how.said = true;
          tell(how.say, function() {
            bat(id, n, how, run, go);
          });
          return;
        }
        T.dark.open({
          moment: moment,
          scene: S,
          level: n.level,
          dark: data.dark,
          presented: !!n.presented,
          names: {druida: (data.speakers || {})['druida-mayor'] || t('app_dark_ui_druida'),
            embrollo: (data.speakers || {}).embrollo || t('app_dark_ui_embrollo')},
          onplay: function(ev) {
            run.events.push({n: id, dark: ev.dark});
          },
          onwon: function() {
            go(n.next);
          },
          onleave: function() {
            var x = moment.layer.querySelector('[data-stage-close]');
            if (x) {
              x.click();
            }
          }
        }).catch(function(e) {
          window.console.error(e);
          if (moment.toList) {
            moment.toList();
          }
        });
      };

      /**
       * «Cinco mudas» (a node `molt`): the game over the place (app/molt.js), with the engine of the place lent and the place
       * asleep under it, after what the place says first (`say`). Each game that ends goes as an event of the node;
       * «Seguir» gives the place back and goes to the next node. If the game cannot open, the scene goes on as a list.
       *
       * @param {string} id
       * @param {Object} n
       * @param {Object} how
       * @param {Object} run
       * @param {Function} go
       */
      var caterpillar = function(id, n, how, run, go) {
        state.phase = 'busy';
        if (how.say && !how.said) {
          how.said = true;
          tell(how.say, function() {
            caterpillar(id, n, how, run, go);
          });
          return;
        }
        T.molt.open({
          moment: moment,
          scene: S,
          level: n.level,
          molt: data.molt,
          presented: !!n.presented,
          names: {druida: (data.speakers || {})['druida-mayor'] || t('app_molt_ui_druida'),
            embrollo: (data.speakers || {}).embrollo || t('app_molt_ui_embrollo')},
          onplay: function(ev) {
            run.events.push({n: id, molt: ev.molt});
          },
          onwon: function() {
            go(n.next);
          },
          onleave: function() {
            var x = moment.layer.querySelector('[data-stage-close]');
            if (x) {
              x.click();
            }
          }
        }).catch(function(e) {
          window.console.error(e);
          if (moment.toList) {
            moment.toList();
          }
        });
      };

      /**
       * «Eslabón» (a node `pond`): the game over the place (app/pond.js), with the engine of the place lent and the place
       * asleep under it, after what the place says first (`say`). Each day that ends goes as an event of the node;
       * «Seguir» gives the place back and goes to the next node. If the game cannot open, the scene goes on as a list.
       *
       * @param {string} id
       * @param {Object} n
       * @param {Object} how
       * @param {Object} run
       * @param {Function} go
       */
      var lake = function(id, n, how, run, go) {
        state.phase = 'busy';
        if (how.say && !how.said) {
          how.said = true;
          tell(how.say, function() {
            lake(id, n, how, run, go);
          });
          return;
        }
        T.pond.open({
          moment: moment,
          scene: S,
          level: n.level,
          pond: data.pond,
          presented: !!n.presented,
          names: {druida: (data.speakers || {})['druida-mayor'] || t('app_pond_ui_druida'),
            embrollo: (data.speakers || {}).embrollo || t('app_pond_ui_embrollo')},
          onplay: function(ev) {
            run.events.push({n: id, pond: ev.pond});
          },
          onwon: function() {
            go(n.next);
          },
          onleave: function() {
            var x = moment.layer.querySelector('[data-stage-close]');
            if (x) {
              x.click();
            }
          }
        }).catch(function(e) {
          window.console.error(e);
          if (moment.toList) {
            moment.toList();
          }
        });
      };

      /**
       * «Ojo de pájaro» (a node `peck`): the game over the place (app/peck.js), with the engine of the place lent and the place
       * asleep under it, after what the place says first (`say`). Each game that ends goes as an event of the node;
       * «Seguir» gives the place back and goes to the next node. If the game cannot open, the scene goes on as a list.
       *
       * @param {string} id
       * @param {Object} n
       * @param {Object} how
       * @param {Object} run
       * @param {Function} go
       */
      var birch = function(id, n, how, run, go) {
        state.phase = 'busy';
        if (how.say && !how.said) {
          how.said = true;
          tell(how.say, function() {
            birch(id, n, how, run, go);
          });
          return;
        }
        T.peck.open({
          moment: moment,
          scene: S,
          level: n.level,
          peck: data.peck,
          presented: !!n.presented,
          names: {druida: (data.speakers || {})['druida-mayor'] || t('app_peck_ui_druida'),
            embrollo: (data.speakers || {}).embrollo || t('app_peck_ui_embrollo')},
          onplay: function(ev) {
            run.events.push({n: id, peck: ev.peck});
          },
          onwon: function() {
            go(n.next);
          },
          onleave: function() {
            var x = moment.layer.querySelector('[data-stage-close]');
            if (x) {
              x.click();
            }
          }
        }).catch(function(e) {
          window.console.error(e);
          if (moment.toList) {
            moment.toList();
          }
        });
      };

      /**
       * «Estantes revueltos» (a node `shelf`): the game over the place (app/shelf.js), as «Hoja a hoja», with the engine
       * of the place lent and the place asleep under it. Each play that ends goes as an event of the node; «Seguir»,
       * with the room in order, gives the place back and goes to the next node. If the game cannot open, the scene goes
       * on as a list.
       *
       * @param {string} id
       * @param {Object} n
       * @param {Object} how
       * @param {Object} run
       * @param {Function} go
       */
      var shelves = function(id, n, how, run, go) {
        state.phase = 'busy';
        // What is said before the game ([who, text] each: the Embrollo turns the room upside down, the druid answers).
        if (how.say && !how.said) {
          how.said = true;
          var lines = [].concat(how.say);
          var one = function() {
            if (!lines.length) {
              shelves(id, n, how, run, go);
              return;
            }
            var l = lines.shift();
            say(l[0] === 'heroe' ? 'hero' : l[0], l[1], function() {
              setTimeout(one, 250);
            });
          };
          one();
          return;
        }
        T.shelf.open({
          moment: moment,
          scene: S,
          level: n.level,
          shelf: data.shelf,
          cheers: !!n.creaturecheers,
          said: how.heard || [],
          names: {druida: (data.speakers || {})['druida-mayor'] || '', embrollo: (data.speakers || {}).embrollo || ''},
          onplay: function(ev) {
            run.events.push({n: id, shelf: ev.shelf});
          },
          onwon: function() {
            // The room in order, in the place (the layers of its ending's flags), and what is said then.
            var end = sc.nodes[n.next] || {};
            var lines = [].concat(how.won || []);
            var one = function() {
              if (!lines.length) {
                if (how.secret) {
                  stayFor(how.secret, function() {
                    go(n.next);
                  });
                  return;
                }
                go(n.next);
                return;
              }
              var l = lines.shift();
              say(l[0] === 'heroe' ? 'hero' : l[0], l[1], function() {
                setTimeout(one, 250);
              });
            };
            tidy(how.tidy, function() {
              if (S.placeLayers) {
                S.placeLayers((data.flags || []).concat((end.effects || []).map(function(e) {
                  return e.flag || '';
                })));
              }
              one();
            });
          },
          onleave: function() {
            var x = moment.layer.querySelector('[data-stage-close]');
            if (x) {
              x.click();
            }
          }
        }).catch(function(e) {
          window.console.error(e);
          if (moment.toList) {
            moment.toList();
          }
        });
      };

      /**
       * The room put in order, won «Estantes revueltos» (`tidy` of the place): the signs of wool fall from the emblems
       * and each plate of the pile jumps back to its shelf; then the layers of the room in order take their place.
       *
       * @param {Object|undefined} how signs [[key, x, y, w, h]], plates [[being, shelf, pile]] (x, y, turn, width), hide.
       * @param {Function} done
       */
      var tidy = function(how, done) {
        if (!how || moment.still) {
          done();
          return;
        }
        var bits = [];
        (how.hide || []).forEach(function(key) {
          if (S.layers && S.layers[key]) {
            S.layers[key].setVisible(false);
          }
        });
        (how.signs || []).forEach(function(sg, i) {
          if (!S.textures.exists(sg[0])) {
            return;
          }
          var im = S.add.image(sg[1] + sg[3] / 2, sg[2] + sg[4] / 2, sg[0]).setDisplaySize(sg[3], sg[4]).setDepth(1.5);
          bits.push(im);
          S.tweens.add({targets: im, y: im.y + 90, angle: (i % 2 ? 25 : -25), alpha: 0, delay: 120 * i, duration: 600,
            ease: 'Quad.easeIn'});
        });
        (how.plates || []).forEach(function(pl, i) {
          var key = 'thing.lamina.' + pl[0];
          if (!S.textures.exists(key)) {
            return;
          }
          var from = pl[2];
          var to = pl[1];
          var im = S.add.image(from[0], from[1], key).setDisplaySize(from[3], from[3] * 1.25).setAngle(from[2]).setDepth(1.6);
          bits.push(im);
          var k = to[3] / from[3];
          S.tweens.add({targets: im, x: to[0], y: to[1], angle: to[2], scaleX: im.scaleX * k, scaleY: im.scaleY * k,
            delay: 500 + 110 * i, duration: 650, ease: 'Back.easeOut', onStart: function() {
              sound('tap');
            }});
        });
        S.time.delayedCall(500 + 110 * (how.plates || []).length + 750, function() {
          done();
          bits.forEach(function(im) {
            im.destroy();
          });
        });
      };

      /**
       * A secret of the place for who has won its game (the mould of the cellar): the place stays, with «Seguir»; the
       * thing touched, the creature sniffs it and looks closer at it, a lens over it, and the druid says what it is.
       * Once; no gems. It is noted on the path (a mark of the climb), where the game is one.
       *
       * @param {Object} sec zone [x, y, r], art, say [who, text], mark.
       * @param {Function} done
       */
      var stayFor = function(sec, done) {
        state.phase = 'explore';
        var stay = document.createElement('div');
        stay.className = 'adventure-choices adventure-seguir';
        stay.innerHTML = '<button type="button" class="btn btn-main">' + esc(t('app_adventure_go_on')) + '</button>';
        moment.layer.querySelector('.stage-ui').appendChild(stay);
        var found = false;
        var z = sec.zone || [W / 2, H / 2, 100];
        // The room in sight, from who plays to the secret's corner (on a narrow screen the camera follows the hero).
        if (S.hero) {
          S.camFocus = {x: (S.hero.x + z[0]) / 2, y: H / 2};
        }
        // A touch elsewhere walks, as anywhere in the place; on the secret's corner, the secret.
        S.mode = {kind: 'secret'};
        S.onTouchAt = function(x, y) {
          if (found || Math.hypot(x - z[0], y - z[1]) > z[2]) {
            S.walkTo(P.onGround(place, x, y), null);
            return;
          }
          found = true;
          if (S.pet) {
            T.cast.act(S.pet, 'sniff');
          }
          sound('sniff', 'chime');
          S.time.delayedCall(moment.still ? 0 : 1200, function() {
            if (S.pet) {
              T.cast.act(S.pet, 'lupa');
            }
            sound('look', 'chime');
            // The lens: what the creature sees, in a round glass with its brass rim, over the thing.
            var r = 74;
            var cy = z[1] - z[2] - r;
            var bits = [];
            if (S.textures.exists(sec.art)) {
              // Drawn in a round canvas of its own (as the lens of the sage): the glass is dark, the drawing fills it.
              var name = 'lens.secret.' + sec.art;
              if (!S.textures.exists(name)) {
                var source = S.textures.get(sec.art).getSourceImage();
                var canvas = S.textures.createCanvas(name, r * 2, r * 2);
                var ctx = canvas.getContext();
                ctx.fillStyle = '#34506a';
                ctx.beginPath();
                ctx.arc(r, r, r, 0, Math.PI * 2);
                ctx.fill();
                ctx.save();
                ctx.clip();
                ctx.drawImage(source, -r * 0.1, -r * 0.1, r * 2.2, r * 2.2);
                ctx.restore();
                canvas.refresh();
              }
              bits.push(S.add.image(z[0], cy, name).setDepth(4600));
            }
            bits.push(S.add.circle(z[0], cy, r).setStrokeStyle(8, 0xc9a24a, 1).setDepth(4601));
            bits.forEach(function(b) {
              b.setAlpha(0);
            });
            S.tweens.add({targets: bits, alpha: 1, duration: 260});
            if (sec.mark && T.cfg && T.cfg.courseid) {
              T.api('climb_act', {courseid: T.cfg.courseid, action: 'mark', mark: sec.mark, value: 'yes'}).catch(function() {
                return null;
              });
            }
            say(sec.say[0], sec.say[1], function() {
              // The scene may have closed while it was said.
              if (!moment) {
                return;
              }
              S.time.delayedCall(moment.still ? 0 : 1800, function() {
                S.tweens.add({targets: bits, alpha: 0, duration: 260, onComplete: function() {
                  bits.forEach(function(b) {
                    b.destroy();
                  });
                }});
              });
            });
          });
        };
        stay.querySelector('button').onclick = function() {
          S.onTouchAt = null;
          S.mode = null;
          S.camFocus = null;
          stay.remove();
          done();
        };
      };

      var freeing = function(id, n, how, run, go) {
        var lines = n.say || {};
        var prefix = (n.flag || 'rescued') + '.';
        var still = moment.still;
        // With no time, or with no movement, what moves does not leave.
        var slow = still || !!(T.adapted && T.adapted.notime);
        var speed = (W + 260) / (n.cross || 10);
        var smellFor = (n.smell || 3) * 1000;
        var rounds = n.rounds || [];
        var win = n.win || Math.floor(rounds.length / 2) + 1;
        var aliveOf = function(r) {
          return (r.things || []).filter(function(th) {
            return th.alive;
          })[0] || {};
        };
        // Each round: set free (now or before), hidden, or still to be played.
        var done = rounds.map(function(r) {
          return (run.flags || []).indexOf(prefix + aliveOf(r).id) >= 0 ? true : null;
        });
        var now = null;
        var picked = null;
        var dragging = false;
        var sniffing = false;
        var bar = null;
        var nudges = [];
        var said = {};
        var g = function(th) {
          return th && th.gender === 'm' ? 'm' : 'f';
        };
        var pair = function(byGender, th) {
          return byGender && !Array.isArray(byGender) ? byGender[g(th)] || byGender.f : byGender;
        };
        var speak = function(p, end) {
          if (p && Array.isArray(p[0])) {
            // Several lines, one after another.
            var rest = p.slice(1);
            speak(p[0], function() {
              speak(rest.length ? rest : null, end);
            });
            return;
          }
          if (!p || !p[1]) {
            if (end) {
              end();
            }
            return;
          }
          say(p[0] === 'heroe' ? 'hero' : p[0], p[1], end);
        };
        var hush = function() {
          nudges.forEach(clearTimeout);
          nudges = [];
        };
        var ribbon = function() {
          goal(how.goal, done.map(function(d) {
            return d === true;
          }));
        };

        /** What the game draws where there is no drawing: a thread of the Embrollo, a stick, an empty snail shell. */
        var drawn = function(th) {
          var key = 'being.' + th.id;
          if (S.textures.exists(key) || !th.draw) {
            return;
          }
          var gr = S.add.graphics();
          var w = 220;
          var h = 90;
          var i;
          if (th.draw === 'thread') {
            gr.lineStyle(9, 0x5b3fb8, 1);
            gr.beginPath();
            for (i = 0; i <= 40; i++) {
              var x = 12 + i * 5;
              var y = 45 + Math.sin(i / 3.2) * 22;
              if (i) {
                gr.lineTo(x, y);
              } else {
                gr.moveTo(x, y);
              }
            }
            gr.strokePath();
            gr.lineStyle(3, 0xb9a6ff, 1);
            gr.strokePath();
          } else if (th.draw === 'stick') {
            w = 200;
            h = 70;
            gr.lineStyle(14, 0x6b4426, 1).lineBetween(12, 50, 188, 28);
            gr.lineStyle(7, 0x6b4426, 1).lineBetween(120, 36, 150, 10);
            gr.lineStyle(3, 0xa47a4f, 1).lineBetween(20, 46, 180, 26);
            gr.fillStyle(0x4a2e18, 1).fillCircle(70, 42, 5).fillCircle(150, 32, 4);
          } else {
            w = 150;
            h = 140;
            gr.fillStyle(0xd9b98c, 1).fillCircle(74, 72, 62);
            gr.lineStyle(7, 0x8a5a30, 1);
            gr.beginPath();
            for (i = 0; i <= 60; i++) {
              var a = i / 60 * Math.PI * 4.2;
              var r = 4 + i * 0.95;
              var px = 74 + Math.cos(a) * r;
              var py = 72 + Math.sin(a) * r;
              if (i) {
                gr.lineTo(px, py);
              } else {
                gr.moveTo(px, py);
              }
            }
            gr.strokePath();
            gr.fillStyle(0x3b2616, 1).fillEllipse(118, 112, 40, 26);
          }
          gr.generateTexture(key, w, h);
          gr.destroy();
        };

        /** A thing of a round, in the place: still where it is, or ready to cross from its side. */
        var make = function(th) {
          drawn(th);
          var at = th.at || [th.from === 'right' ? W + 90 : -90, th.lane || 640];
          var wait = {};
          var tall = {};
          wait[th.id] = at;
          tall[th.id] = th.alive ? 112 : th.draw === 'thread' ? 70 : 84;
          var b = S.addBeing({id: th.id, label: th.label, art: th.art}, {wait: wait, tall: tall});
          // Nothing of it moves by itself: the living one keeps still, quiet with fear.
          if (b.breath) {
            b.breath.stop();
            b.breath = null;
          }
          S.size(b, b.y);
          b.thing = th;
          b.dir = th.from === 'right' ? -1 : 1;
          b.lane = at[1];
          b.phase = Math.random() * 6;
          b.state = 'wait';
          b.sprite.setAlpha(1).setVisible(true).setAngle(0);
          if (th.web) {
            // Its web, behind it.
            var web = S.add.graphics().setDepth(b.y - 2);
            var cx = b.x;
            var cy = b.y - b.sprite.displayHeight * 0.5;
            web.lineStyle(1.5, 0xf4f1e8, 0.55);
            for (var k = 0; k < 8; k++) {
              var ang = k / 8 * Math.PI * 2;
              web.lineBetween(cx, cy, cx + Math.cos(ang) * 92, cy + Math.sin(ang) * 92);
            }
            [30, 52, 74, 92].forEach(function(rad) {
              web.strokeCircle(cx, cy, rad);
            });
            b.web = web;
          }
          return b;
        };

        /** The creature goes where it is taken, and keeps at the side of the thing it was brought to. */
        var chase = function(dt) {
          var b = picked;
          if (!b || dragging) {
            return;
          }
          var side = S.pet.x < b.x ? -1 : 1;
          var gx = b.x + side * (b.sprite.displayWidth * 0.5 + 46);
          var gy = b.y + 10;
          var gap = Math.hypot(gx - S.pet.x, gy - S.pet.y);
          if (gap > 14 && !still) {
            var d = Math.min(gap, 430 * dt);
            S.pet.x += (gx - S.pet.x) / gap * d;
            S.pet.y += (gy - S.pet.y) / gap * d;
            S.pet.facing = Math.sign(gx - S.pet.x) || S.pet.facing;
            S.pet.moving = true;
            return;
          }
          S.pet.x = still ? gx : S.pet.x;
          S.pet.y = still ? gy : S.pet.y;
          S.pet.moving = false;
          S.pet.facing = Math.sign(b.x - S.pet.x) || S.pet.facing;
          if (!b.met) {
            arrive(b);
          }
        };

        /** Each frame: what moves crosses the place, and the creature follows the thing it was brought to. */
        var tick = function(time, dt) {
          if (!now) {
            return;
          }
          now.movers.forEach(function(b) {
            if (b.state !== 'wait') {
              return;
            }
            var th = b.thing;
            if (still && !now.hurry && now.moving) {
              // With no movement: a step now and then, never sliding.
              b.clock = (b.clock || 0) + dt;
              if (b.clock > 1.2) {
                b.clock = 0;
                b.x += b.dir * 70;
              }
            } else if (now.moving) {
              b.x += b.dir * speed * dt * (now.hurry ? 3 : 1);
            }
            if (slow && !now.hurry && ((b.x > W - 90 && b.dir > 0) || (b.x < 90 && b.dir < 0))) {
              b.dir = -b.dir;
            }
            b.phase += dt;
            var y = b.lane;
            var angle = 0;
            if (th.moves === 'roll') {
              angle = still ? 0 : (b.x * 1.4) % 360;
            } else if (th.moves === 'slide') {
              y += still ? 0 : Math.sin(b.phase * 3) * 6;
            } else if (th.moves === 'wiggle') {
              y += still ? 0 : Math.sin(b.phase * 4) * 14;
              angle = still ? 0 : Math.sin(b.phase * 5) * 12;
            }
            b.y = y;
            S.size(b, b.lane);
            b.sprite.setPosition(b.x, b.y + (b.lift || 0)).setAngle(angle).setDepth(b.y);
            if (b.x < -150 || b.x > W + 150) {
              b.state = 'out';
              b.sprite.setVisible(false);
              if (picked === b) {
                picked = null;
                hideBar();
              }
            }
          });
          chase(dt);
          // A still one chosen in time keeps the round open: the creature gets there and the child decides.
          var chosen = picked && picked.state === 'wait' && now.movers.indexOf(picked) < 0;
          if (!now.over && now.moving && !chosen && now.movers.every(function(b) {
            return b.state === 'out';
          })) {
            wentBy();
          }
        };

        /** The creature is next to a thing: the living one notices it and flinches; a thing is only pushed. */
        var arrive = function(b) {
          b.met = true;
          if (b.thing.alive) {
            var sx = b.sprite.scaleX;
            var sy = b.sprite.scaleY;
            S.tweens.add({targets: b.sprite, scaleX: sx * 1.08, scaleY: sy * 0.86, duration: still ? 1 : 110, yoyo: true,
              repeat: 1, onComplete: function() {
                b.sprite.setScale(sx, sy);
              }});
            sound('shiver', 'tap');
          } else {
            S.tweens.add({targets: b, lift: -18, duration: still ? 1 : 140, yoyo: true, ease: 'Sine.easeOut'});
            if (!still) {
              b.x += b.dir * 16;
            }
            sound('tap');
          }
          showBar(b);
          if (!said.time) {
            said.time = true;
            speak(lines.time);
          }
        };

        /** The two buttons, always in the same place: sniffing, or saying it is the living one. */
        var showBar = function(b) {
          hideBar();
          var daring = pair((n.buttons || {}).dare, b.thing) || '';
          bar = document.createElement('div');
          bar.className = 'adventure-choices adventure-rescate';
          bar.setAttribute('role', 'group');
          bar.setAttribute('aria-label', b.name);
          bar.innerHTML = '<button type="button" class="btn btn-main" data-act="smell">' + NOSE + '<span>' +
            esc(tx((n.buttons || {}).smell || '')) + '</span></button><button type="button" class="btn btn-main" ' +
            'data-act="dare">' + esc(tx(daring)) + '</button>';
          moment.layer.querySelector('.stage-ui').appendChild(bar);
          bar.querySelector('[data-act="smell"]').onclick = function() {
            smell(b);
          };
          bar.querySelector('[data-act="dare"]').onclick = function() {
            dare(b);
          };
          bar.querySelectorAll('button').forEach(function(btn) {
            btn.disabled = sniffing;
          });
        };
        var hideBar = function() {
          if (bar) {
            bar.remove();
            bar = null;
          }
        };

        /** The creature sniffs: it takes a while, and the rest goes on moving; then it says what it smelt. */
        var smell = function(b) {
          if (sniffing || !now || now.over || picked !== b) {
            return;
          }
          sniffing = true;
          hush();
          run.events.push({n: id, smell: b.id});
          (bar ? bar.querySelectorAll('button') : []).forEach(function(btn) {
            btn.disabled = true;
          });
          if (!T.cast.act(S.pet, 'smell')) {
            S.pet.pose = 'smell';
          }
          sound('rustle', 'tap');
          S.time.delayedCall(still ? 400 : smellFor, function() {
            sniffing = false;
            S.pet.pose = null;
            if (!now || now.over || picked !== b || b.state !== 'wait') {
              return;
            }
            var smelt = lines.smelt || {};
            if (b.thing.alive) {
              T.cast.act(S.pet, 'happy');
              S.fxPlay('criatura.estela', S.pet.x, S.pet.y - 50, 170, {depth: S.pet.y + 5});
              b.sprite.setTint(0xffe7a3);
              sound('joy', 'heart');
              speak(pair(smelt.alive, b.thing));
            } else {
              if (T.cast.act(S.pet, 'sneeze')) {
                sound('sneeze', '');
              }
              S.fxPlay('criatura.estornudo', S.pet.x + 40, S.pet.y - 40, 160, {depth: S.pet.y + 5});
              b.sprite.setTint(0xc4e2ff);
              speak(pair(smelt.not, b.thing));
            }
            if (bar) {
              bar.querySelectorAll('button').forEach(function(btn) {
                btn.disabled = false;
              });
            }
          });
        };

        /** «It is alive!»: set free, or the thing shows what it is and the being hides. */
        var dare = function(b) {
          if (!now || now.over || picked !== b || b.state !== 'wait') {
            return;
          }
          now.over = true;
          now.hurry = true;
          hush();
          hideBar();
          run.events.push({n: id, dare: b.id});
          var th = b.thing;
          picked = null;
          // What it says waits for what was being said (what was smelt, a moment ago) to end.
          if (th.alive) {
            setFree(b, function() {
              T.fx.whenQuiet(function() {
                speak(th.say, function() {
                  closeRound(true);
                });
              });
            });
            return;
          }
          show(b);
          if (T.cast.act(S.pet, 'sneeze')) {
            sound('sneeze', '');
          }
          T.fx.whenQuiet(function() {
            speak(th.say, function() {
              hide(now.alive, function() {
                closeRound(false);
              });
            });
          });
        };

        /** The living being set free: it does what it does, and goes to its corner, where it stays. */
        var setFree = function(b, then) {
          var th = b.thing;
          b.state = 'free';
          b.sprite.clearTint();
          S.cheer(true);
          var toCorner = function() {
            var c = th.corner || [b.x, b.y];
            if (b.web) {
              S.tweens.add({targets: b.web, alpha: 0, duration: still ? 1 : 600});
            }
            S.jump(b, c[0], c[1], null, function() {
              b.state = 'home';
              b.home = {x: c[0], y: c[1]};
            });
            then();
          };
          if (still) {
            toCorner();
            return;
          }
          var sx = b.sprite.scaleX;
          var sy = b.sprite.scaleY;
          if (th.free === 'unroll') {
            // It unrolls: low, then up and out.
            b.sprite.setScale(sx * 1.05, sy * 0.6);
            S.tweens.add({targets: b.sprite, scaleX: sx, scaleY: sy * 1.2, duration: 650, ease: 'Back.easeOut',
              yoyo: false, onComplete: function() {
                S.tweens.add({targets: b.sprite, scaleY: sy, duration: 260, onComplete: toCorner});
              }});
            S.sparks.explode(8, b.x, b.y - b.sprite.displayHeight * 0.6);
          } else if (th.free === 'open') {
            S.tweens.add({targets: b.sprite, scaleX: sx * 1.25, scaleY: sy * 1.25, duration: 380, yoyo: true,
              ease: 'Sine.easeOut', onComplete: toCorner});
            S.hearts.explode(6, b.x, b.y - b.sprite.displayHeight * 0.7);
          } else {
            // It walks away: little steps.
            S.tweens.add({targets: b, lift: -10, duration: 120, yoyo: true, repeat: 3, onComplete: toCorner});
          }
        };

        /** A thing dared on shows what it is: it crumbles, falls, stops, comes loose or is seen empty. */
        var show = function(b) {
          var th = b.thing;
          b.state = 'shown';
          var fade = function(delay) {
            S.tweens.add({targets: b.sprite, alpha: 0, delay: still ? 0 : delay, duration: still ? 1 : 500,
              onComplete: function() {
                b.sprite.setVisible(false);
              }});
          };
          if (th.shows === 'crumble') {
            S.dust.setDepth(b.y + 2);
            S.dust.emitParticleAt(b.x, b.y - 20, still ? 3 : 14);
            S.tweens.add({targets: b.sprite, scaleX: b.sprite.scaleX * 0.4, scaleY: b.sprite.scaleY * 0.2,
              duration: still ? 1 : 600});
            fade(300);
          } else if (th.shows === 'fall') {
            S.tweens.add({targets: b.sprite, y: b.sprite.y + 70, duration: still ? 1 : 500, ease: 'Quad.easeIn',
              onComplete: function() {
                S.splash.explode(still ? 3 : 12, b.sprite.x, b.sprite.y);
              }});
            fade(500);
          } else if (th.shows === 'loose') {
            S.tweens.add({targets: b.sprite, angle: 90, y: b.sprite.y + 24, duration: still ? 1 : 500});
            fade(900);
          } else {
            // It stops, and lies there: it is only a thing.
            b.sprite.setAngle(0);
            fade(2200);
          }
        };

        /** The being of the round hides: it shrinks into the grass. */
        var hide = function(b, then) {
          b.state = 'hid';
          S.emote(b, '…');
          S.tweens.add({targets: b.sprite, alpha: 0, scaleY: b.sprite.scaleY * 0.5, delay: still ? 0 : 500,
            duration: still ? 1 : 700, onComplete: function() {
              b.sprite.setVisible(false);
              if (b.web) {
                b.web.setVisible(false);
              }
            }});
          speak(lines.hid, then);
        };

        /** The things left the place: the round goes by, and its being hides. */
        var wentBy = function() {
          now.over = true;
          hush();
          hideBar();
          picked = null;
          run.events.push({n: id, gone: now.round.id});
          hide(now.alive, function() {
            closeRound(false);
          });
        };

        /** A round over: the next one, or the end. */
        var closeRound = function(free) {
          done[now.index] = free;
          ribbon();
          var old = now;
          setTimeout(function() {
            old.movers.concat([old.alive]).forEach(function(b) {
              if (b.state !== 'home' && b.state !== 'free') {
                b.sprite.setVisible(false);
                b.state = 'out';
                if (b.web) {
                  b.web.setVisible(false);
                }
              }
            });
          }, still ? 0 : 1200);
          var next = done.indexOf(null);
          if (next < 0) {
            setTimeout(finish, still ? 0 : 900);
            return;
          }
          setTimeout(function() {
            if (ended || gone || !moment) {
              return;
            }
            speak(lines.round, function() {
              start(next, true);
            });
          }, still ? 0 : 1300);
        };

        /** A round: its things come, and the living one keeps still among them. */
        var start = function(i, moving) {
          var r = rounds[i];
          var things = (r.things || []).map(make);
          now = {index: i, round: r, things: things, over: false, hurry: false, moving: !!moving,
            alive: things.filter(function(b) {
              return b.thing.alive;
            })[0], movers: things.filter(function(b) {
              return !b.thing.alive;
            })};
          picked = null;
          S.touchable = ['wait'];
          state.phase = 'explore';
          S.last = S.time.now;
          S.pet.mode = 'still';
          if (moving) {
            guideRound();
          }
        };

        /** The guide, in three steps: a hand on the creature (it can be dragged), the order in other words, the hand again. */
        var guideRound = function() {
          hush();
          nudges.push(setTimeout(function() {
            if (now && !now.over && !picked && S.handAt) {
              S.handAt(S.pet.x, S.pet.y - 60, 4500);
            }
          }, 8000));
          nudges.push(setTimeout(function() {
            if (now && !now.over && !picked) {
              speak((lines.play || [])[1]);
            }
          }, 16000));
          nudges.push(setTimeout(function() {
            if (now && !now.over && !picked && S.handAt) {
              S.handAt(S.pet.x, S.pet.y - 60, 6000);
            }
          }, 24000));
        };

        /** The end: those set free in their corners, what it counts, and on when the child says so. */
        var finish = function() {
          now = null;
          hush();
          S.onTick = null;
          S.onPress = null;
          S.onDrag = null;
          S.onRelease = null;
          S.mode = null;
          state.phase = 'busy';
          var free = done.filter(function(d) {
            return d === true;
          }).length;
          var won = free >= win;
          S.pet.mode = 'follow';
          rounds.forEach(function(r, i) {
            var b = S.beings[aliveOf(r).id];
            if (done[i] === true && b) {
              S.time.delayedCall(still ? 0 : i * 260, function() {
                S.hop(b);
                S.sparks.explode(still ? 2 : 6, b.x, b.y - 40);
              });
            }
          });
          if (won) {
            S.cheer(true);
          }
          S.tally = {text: t('app_adventure_tally_rescue', {saved: free, of: rounds.length}), dots: free, knot: false};
          speak(won ? lines.won : lines.short, function() {
            var stay = document.createElement('div');
            stay.className = 'adventure-choices adventure-seguir';
            stay.innerHTML = '<button type="button" class="btn btn-main">' + esc(t('app_adventure_go_on')) + '</button>';
            moment.layer.querySelector('.stage-ui').appendChild(stay);
            var btn = stay.querySelector('button');
            btn.focus();
            btn.onclick = function() {
              stay.remove();
              go(won ? n.won : n.short || n.won);
            };
          });
        };

        // Those set free before are in their corners already.
        rounds.forEach(function(r, i) {
          if (done[i] === true) {
            var b = make(aliveOf(r));
            var c = aliveOf(r).corner || [b.x, b.y];
            b.x = c[0];
            b.y = c[1];
            b.home = {x: c[0], y: c[1]};
            S.size(b, b.y);
            b.sprite.setPosition(b.x, b.y).setDepth(b.y);
            b.state = 'home';
            if (b.web) {
              b.web.setVisible(false);
            }
          }
        });
        S.spots = {};
        S.touchable = ['wait'];
        S.mode = {kind: 'freeing'};
        S.onTick = tick;
        // Touching a thing takes the creature there; the creature itself can be dragged to one.
        S.onPress = function(x, y, b) {
          if (!now || now.over) {
            return;
          }
          if (b && now.things.indexOf(b) >= 0) {
            if (b !== picked) {
              hush();
              picked = b;
              b.met = false;
              hideBar();
            }
            return;
          }
          if (Math.hypot(x - S.pet.x, y - (S.pet.y - 40)) < 80) {
            dragging = true;
            picked = null;
            hideBar();
            hush();
          }
        };
        S.onDrag = function(x, y) {
          if (!dragging) {
            return;
          }
          S.pet.x = x;
          S.pet.y = y + 30;
          S.pet.moving = true;
        };
        S.onRelease = function(x, y) {
          if (!dragging) {
            return;
          }
          dragging = false;
          S.pet.moving = false;
          var b = S.beingAt(x, y) || S.beingAt(S.pet.x, S.pet.y - 40);
          if (b && now && !now.over && now.things.indexOf(b) >= 0) {
            picked = b;
            b.met = false;
          }
        };
        ribbon();
        verbButton(false);
        var first = done.indexOf(null);
        if (first < 0) {
          // Every being lives in the clearing already.
          finish();
          return;
        }
        state.phase = 'busy';
        start(first, false);
        state.phase = 'busy';
        speak(lines.start, function() {
          speak(lines.sense, function() {
            speak((lines.play || [])[0], function() {
              now.moving = true;
              state.phase = 'explore';
              S.last = S.time.now;
              guideRound();
            });
          });
        });
      };

      /** @var {string} The nose of the creature, on its button. */
      var NOSE = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" ' +
        'stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c-1 4-4 8-4 12a4 4 0 0 0 8 0c0-4-3-8-4-12z"/>' +
        '<path d="M10 16.5h.01M14 16.5h.01"/></svg>';

      /* ---------- Someone hiding: trails, a bet and a name ---------- */

      /**
       * Someone hides in a bush of the place (the climb). Before anything, the bet is said: the fewer trails, the more the
       * find shines. Its trails are on the ground in front of the bush, in a row: touching the next one, the hero goes
       * there and the one hiding tells a clue from the bush (the first, the way of the role). Then a name is said when
       * the student dares: a wrong one is crossed out and the being runs to the other bush, with the trails left; the
       * right one brings it out, and how much the find shines is said. Nobody loses it.
       *
       * @param {string} id
       * @param {Object} n
       * @param {Object} how
       * @param {Object} run
       * @param {Function} go
       */
      var hunt = function(id, n, how, run, go) {
        var lines = n.say || {};
        var clues = (n.clues || []).filter(function(cl) {
          return o.has(cl.requires);
        });
        var bushes = how.bushes || {};
        var at = how.first || Object.keys(bushes)[0];
        var opened = 0;
        var crossed = [];
        var marks = [];
        var shown = [];
        var names = null;
        var trailTall = how.trailTall || 72;
        // Who hides has no name until found: the voice from the bush is «Who can it be?», not «The snail» (the name under
        // its words told the answer).
        var speakers = data.speakers || {};
        data.hiddenNames = data.hiddenNames || {};
        if (speakers[n.answer] && !data.hiddenNames[n.answer]) {
          data.hiddenNames[n.answer] = speakers[n.answer];
        }
        if (data.hiddenNames[n.answer]) {
          speakers[n.answer] = t('app_adventure_hidden');
        }
        var closedKey = how.closed && S.textures.exists(how.closed) ? how.closed : null;
        // Each bush of the painting in its own layer, over it, to shake it on its foot; who hides goes behind it.
        var layers = {};
        Object.keys(bushes).forEach(function(k) {
          var ly = bushes[k].layer;
          if (ly && S.textures.exists(ly.key)) {
            var img = S.add.image(ly.pivot[0], ly.pivot[1], ly.key);
            img.setOrigin((ly.pivot[0] - ly.at[0]) / img.width, (ly.pivot[1] - ly.at[1]) / img.height);
            layers[k] = img.setDepth(ly.pivot[1]);
          }
        });
        var shake = function(k) {
          var img = layers[k];
          if (!img || moment.still) {
            return false;
          }
          var t = {v: 0};
          S.tweens.add({targets: t, v: 1, duration: 650, ease: 'Linear', onUpdate: function() {
            img.setAngle(7 * Math.sin(t.v * Math.PI * 6) * (1 - t.v));
          }, onComplete: function() {
            img.setAngle(0);
          }});
          return true;
        };
        var speak = function(pair, end) {
          if (!pair || !pair[1]) {
            if (end) {
              end();
            }
            return;
          }
          say(pair[0] === 'heroe' ? 'hero' : pair[0], pair[1], end);
        };
        var shine = function() {
          var left = crossed.length ? 0 : Math.max(0, clues.length - Math.max(opened, 1) + 1);
          var dots = [];
          for (var i = 0; i < clues.length; i++) {
            dots.push(i < left);
          }
          goal(how.goal || n.goal, dots, ribbonMarks('hunt', {shine: left, of: clues.length, out: crossed.length > 0}));
        };
        // The trails still closed, on the ground in front of the bush where it hides now.
        var lay = function() {
          marks.forEach(function(m) {
            S.tweens.killTweensOf(m);
            m.destroy();
          });
          marks = [];
          var spots = (bushes[at] || {}).trails || [];
          for (var i = opened; i < clues.length; i++) {
            var pt = spots[i % spots.length];
            if (closedKey) {
              // A little heap of leaves over each; the next one to open, clearer.
              var heap = S.add.image(pt[0], pt[1], closedKey).setOrigin(0.5, 1).setDepth(pt[1]);
              heap.setScale(trailTall / heap.height).setAlpha(i === opened ? 1 : 0.8);
              heap.at = pt;
              marks.push(heap);
              continue;
            }
            var g = S.add.graphics().setDepth(pt[1]);
            g.fillStyle(0xfff1bd, i === opened ? 0.95 : 0.45);
            g.fillEllipse(pt[0], pt[1], 46, 20);
            g.lineStyle(3, 0x8a6d3b, 0.9);
            g.strokeEllipse(pt[0], pt[1], 46, 20);
            g.at = pt;
            marks.push(g);
          }
          // The next one to open breathes: it can be touched from the first second.
          if (marks[0] && !moment.still) {
            var k = marks[0].scaleX;
            S.tweens.add({targets: marks[0], scaleX: k * 1.12, scaleY: k * 1.12, duration: 700, yoyo: true, repeat: -1,
              ease: 'Sine.easeInOut'});
          }
          // For the tests of the browser: where the trails still closed are.
          S.trailsNow = marks.map(function(m) {
            return m.at;
          });
        };
        var rustle = function(k) {
          var b = bushes[k || at];
          if (b && !moment.still) {
            if (!shake(k || at)) {
              S.cameras.main.shake(120, 0.002);
            }
            S.dust.explode(10, b.at[0], b.at[1] + 20);
          }
          sound('rustle', 'tap');
        };
        var said = {};
        var free = function() {
          state.phase = 'explore';
          S.last = S.time.now;
          shine();
          // The second form of the guide, once: if nothing is played for a while.
          clearTimeout(said.timer);
          if (lines.again && !said.again) {
            said.timer = setTimeout(function() {
              if (S && state.phase === 'explore' && S.time.now - S.last >= 15000 && !said.again) {
                said.again = true;
                speak(lines.again);
              }
            }, 16000);
          }
        };
        var namesBox = function() {
          if (names) {
            names.remove();
          }
          names = document.createElement('div');
          names.className = 'adventure-choices';
          names.setAttribute('role', 'group');
          names.innerHTML = (n.names || []).map(function(nm) {
            var off = !opened || crossed.indexOf(nm.id) >= 0;
            return '<button type="button" class="btn btn-main' + (crossed.indexOf(nm.id) >= 0 ? ' crossed' : '') +
              '" data-name="' + esc(nm.id) + '"' + (off ? ' disabled' : '') + '>' + esc(tx(nm.label)) + '</button>';
          }).join('');
          moment.layer.querySelector('.stage-ui').appendChild(names);
          names.querySelectorAll('[data-name]').forEach(function(btn) {
            btn.onclick = function() {
              if (state.phase === 'explore' && !btn.disabled) {
                guess(btn.dataset.name);
              }
            };
          });
        };
        var open = function() {
          var cl = clues[opened];
          var mark = marks[0];
          if (!cl || !mark) {
            return;
          }
          state.phase = 'busy';
          run.events.push({n: id, clue: cl.id});
          opened++;
          S.walkTo(P.onGround(place, mark.at[0] - 50, mark.at[1] + 10), function() {
            S.hero.facing = Math.sign(mark.at[0] - S.hero.x) || 1;
            T.cast.act(S.hero, 'point');
            marks.shift();
            S.tweens.killTweensOf(mark);
            if (mark.setTexture && cl.art && S.textures.exists(cl.art)) {
              // The leaves fly off and what was under them stays on the ground.
              S.dust.explode(8, mark.at[0], mark.at[1] - 10);
              mark.setTexture(cl.art).setAlpha(1);
              mark.setScale(trailTall / mark.height);
              shown.push(mark);
            } else {
              mark.destroy();
            }
            rustle();
            speak(cl.text, function() {
              lay();
              namesBox();
              free();
            });
          });
        };
        var guess = function(name) {
          state.phase = 'busy';
          run.events.push({n: id, guess: name});
          var nm = (n.names || []).filter(function(x) {
            return x.id === name;
          })[0] || {};
          speak(nm.ask, function() {
            if (name === n.answer) {
              found();
              return;
            }
            crossed.push(name);
            rustle();
            speak(nm.reply, function() {
              // It runs to the other bush, with the trails left.
              var others = Object.keys(bushes).filter(function(k) {
                return k !== at;
              });
              if (others.length) {
                at = others[0];
              }
              setTimeout(function() {
                rustle();
              }, moment.still ? 0 : 450);
              lay();
              namesBox();
              var after = function() {
                free();
              };
              if (crossed.length === 1) {
                speak(lines.first_miss, after);
              } else {
                after();
              }
            });
          });
        };
        var found = function() {
          if (data.hiddenNames[n.answer]) {
            speakers[n.answer] = data.hiddenNames[n.answer];
          }
          if (names) {
            names.remove();
            names = null;
          }
          marks.forEach(function(m) {
            S.tweens.killTweensOf(m);
            m.destroy();
          });
          marks = [];
          S.mode = null;
          S.onTouchAt = null;
          // The creature goes back to the hero's side, and leaves the one found in sight.
          S.pet.mode = 'follow';
          var b = bushes[at];
          var it = {id: n.answer, label: n.answer, art: n.art};
          var tall = {};
          tall[n.answer] = how.answerTall || 110;
          var snail = S.addBeing(it, {wait: {}, tall: tall});
          // Out from behind its bush, toward the middle of the clearing, in front of it; the hero steps back to see it.
          var ly = b.layer;
          var toward = b.at[0] < W / 2 ? 1 : -1;
          var out = {x: b.at[0] + toward * 130, y: (ly ? ly.pivot[1] : b.at[1]) + 40};
          S.walkTo(P.onGround(place, b.at[0] + toward * 330, out.y + 20), function() {
            S.hero.facing = -toward;
          });
          snail.x = layers[at] ? b.at[0] : out.x;
          snail.y = layers[at] ? b.at[1] : out.y;
          snail.sprite.setPosition(snail.x, snail.y).setDepth(snail.y);
          S.size(snail, snail.y);
          shake(at);
          if (layers[at] && !moment.still) {
            S.tweens.add({targets: snail, x: out.x, y: out.y, duration: 900, ease: 'Sine.easeOut', onUpdate: function() {
              snail.sprite.setPosition(snail.x, snail.y).setDepth(snail.y);
              S.size(snail, snail.y);
            }, onComplete: function() {
              snail.home = {x: snail.x, y: snail.y};
              S.hop(snail);
            }});
          } else {
            snail.x = out.x;
            snail.y = out.y;
            snail.sprite.setPosition(snail.x, snail.y).setDepth(snail.y);
            S.size(snail, snail.y);
            S.hop(snail);
          }
          snail.home = {x: out.x, y: out.y};
          var kind = crossed.length ? 'none' : opened <= 1 ? 'golden' : 'clear';
          if (kind !== 'none') {
            S.sparks.explode(kind === 'golden' ? 26 : 12, snail.x, snail.y - 30);
            // The shine of the find, behind it, as long as it is there.
            S.time.delayedCall(moment.still ? 0 : 900, function() {
              S.fxPlay(kind === 'golden' ? 'hallazgo.dorado' : 'hallazgo.claro', snail.x, snail.y,
                snail.sprite.displayWidth * 1.5, {loop: true, depth: snail.sprite.depth - 1});
            });
          }
          var said = (n.found || []).slice();
          var next = function() {
            var l = said.shift();
            if (l) {
              speak(l, function() {
                setTimeout(next, 250);
              });
              return;
            }
            // What the end counts, in the ribbon: the trails it took.
            S.tally = {text: t('app_adventure_tally_hunt', t(opened === 1 ? 'app_adventure_tally_trail' :
              'app_adventure_tally_trails', opened)), dots: 0};
            speak((n.shine || {})[kind], function() {
              go(n.next);
            });
          };
          next();
        };
        S.onTouchAt = function(x, y) {
          if (state.phase !== 'explore') {
            return;
          }
          S.last = S.time.now;
          // Any closed trail touched opens the next one (the hero goes to it): a heap that did nothing until the bush
          // was reached kept a child walking for a minute with no answer. The finger of a child is wide.
          var hit = marks.filter(function(m) {
            return Math.hypot(x - m.at[0], y - m.at[1]) < 80;
          })[0];
          if (hit) {
            if (hit !== marks[0] && lines.first && !said.first) {
              said.first = true;
              speak(lines.first);
            }
            open();
            return;
          }
          S.walkTo(P.onGround(place, x, y), null);
        };
        // The creature, born a moment ago, looks at the bush that moves: it cannot smell yet.
        var b0 = bushes[at];
        if (b0) {
          S.pet.mode = 'lead';
          S.pet.goal = {x: b0.at[0] - 120, y: Math.max(b0.at[1] + 80, 600)};
        }
        S.mode = {kind: 'hunt'};
        verbButton(false);
        lay();
        namesBox();
        state.phase = 'busy';
        shine();
        rustle();
        speak(lines.start, function() {
          speak(lines.bet, function() {
            free();
          });
        });
      };

      /* ---------- The duel: the lies of the Embrollo ---------- */

      /**
       * The duel (the climb): the Embrollo comes down the path to the lantern with the notebook of the druid, where it
       * changed a few words, and reads its lines one by one; each stays on the page and is touched to say it is a lie.
       * A lie caught: what was changed is crossed out, the druid reads the good line and the Embrollo loses a thread.
       * A true line touched: a knot in the lantern (with the aids, the first one only a warning); with as many knots as
       * the duel allows, it is lost and the lantern lights all the same. The rematch keeps the page, reads what is left
       * and cannot be lost: the creature smells who each line names, and a true line touched only makes it laugh.
       *
       * @param {string} id
       * @param {Object} n
       * @param {Object} how
       * @param {Object} run
       * @param {Function} go
       */
      /**
       * The duel of proofs (a duel with `proof`, on the other bank of the stream): the Embrollo sits on the post of the
       * lantern, wrapped in three of its threads, and says a lie; one thread crawls to the glass of the lantern in six
       * seconds, by five pulls, like a caterpillar. The student touches the proof of the place that gives it the lie (the
       * moss on the bare rock, the pot under its wool, the stake on the other bank): the thread goes back like a whip and
       * hits it, and one of the three comes off the lantern. The proof of another lie only trembles; the sack, or the
       * thread that gets there, ties a knot (a layer of wool on the lantern). Every lie given the lie wins; as many knots
       * as `lose` loses, and the lantern lights all the same. Each try goes as {n, claim, touch}, the thread that gets
       * there as {n, claim, late}; the server plays it again. With less movement the thread waits half way. With the aids,
       * the first knot is only a warning.
       *
       * In the intruder mode (El impostor, `intruder`), each lie is a showcase of three beings with one that is not of the
       * group: its showcase comes to the front (app/intruder.js), the intruder is touched first ({n, claim, pick}: one of
       * the family only trembles) and then one of its two lenses ({n, claim, touch}): its trait whips the thread back, how
       * it moves (the Embrollo's lie) ties a knot. In the rematch the intruder and its trait shine.
       *
       * @param {string} id
       * @param {Object} n
       * @param {Object} how
       * @param {Object} run
       * @param {Function} go
       */
      var proof = function(id, n, how, run, go) {
        var rematch = !!n.of;
        var base = rematch ? sc.nodes[n.of] : n;
        var lines = n.say || {};
        var claims = base.claims || [];
        var decoy = base.decoy || '';
        var page = S.proofPage || (S.proofPage = {cut: {}, knots: 0, order: null});
        var lose = rematch ? Infinity : base.lose || 2;
        var tied = 0;
        var warned = false;
        var intruder = !!base.intruder;
        // The place's own lines of the Embrollo (the blind player of the third whole path heard the same two in all six
        // duels), from the code of the scene: L1, B1, F1, G1, P1, T1.
        var placeCode = String(sc.code || '').split('-')[0].toLowerCase();
        var own = function(kind, pair) {
          var text = placeCode ? t('app_adventure_duel_' + kind + '_' + placeCode) : '';
          return text && text.charAt(0) !== '[' ? ['embrollo', text] : pair;
        };
        // «Sin prisa» in the duels too: the thread stops half way and waits, as with less movement.
        var calm = function() {
          return !!(T.calm && T.calm());
        };
        // What the Embrollo claims stays written up there while the child looks for the proof (it went by with his
        // voice, and the first try was nearly always lost); the line being said covers it.
        var lieCard = null;
        var lieOf = function(c) {
          var said = c && c.say;
          if (said && Array.isArray(said[0])) {
            said = said.filter(function(x) {
              return x[0] === 'embrollo';
            })[0] || said[0];
          }
          return said && said[1] ? tx(said[1]) : '';
        };
        var showLie = function(c) {
          var text = lieOf(c);
          var ui = moment.layer.querySelector('.stage-ui');
          if (!ui) {
            return;
          }
          if (!lieCard) {
            lieCard = document.createElement('div');
            lieCard.className = 'stage-mentira';
            lieCard.setAttribute('role', 'note');
            ui.appendChild(lieCard);
          }
          lieCard.innerHTML = '<span class="stage-who">' + esc((data.speakers || {}).embrollo || t('app_adventure_lie_who')) +
            '</span><span class="stage-mentira-texto">' + esc(text) + '</span><span class="stage-mentira-pide">' +
            esc(t(intruder ? 'app_adventure_lie_ask_intruder' : 'app_adventure_lie_ask')) + '</span>';
          lieCard.hidden = !text;
          aside(c);
        };
        // The lie (and what is said up there) goes to one side when it would cover the being it is about: the blind
        // player of the fourth whole path did not see the heron of the first lie of the Torre, under it.
        var aside = function(c) {
          moment.layer.classList.remove('mentira-izq', 'mentira-der');
          var sp = c && typeof beingOf === 'function' ? beingOf(c) : null;
          if (!lieCard || lieCard.hidden || !sp || !sp.getBounds || !S.game || !S.game.canvas || !S.cameras ||
              !S.cameras.main || !S.cameras.main.worldView) {
            return;
          }
          var cam = S.cameras.main;
          var r = S.game.canvas.getBoundingClientRect();
          var kk = r.width / S.game.canvas.width;
          var b = sp.getBounds();
          var left = r.left + (b.x - cam.worldView.x) * cam.zoom * kk;
          var top = r.top + (b.y - cam.worldView.y) * cam.zoom * kk;
          var right = left + b.width * cam.zoom * kk;
          var bottom = top + b.height * cam.zoom * kk;
          var q = lieCard.getBoundingClientRect();
          if (right > q.left && left < q.right && bottom > q.top && top < q.bottom) {
            moment.layer.classList.add((left + right) / 2 > r.left + r.width / 2 ? 'mentira-izq' : 'mentira-der');
          }
        };
        var hideLie = function() {
          if (lieCard) {
            lieCard.hidden = true;
          }
        };
        // Each touch answers (the blind player touched things that said nothing): a proof of another lie says which one.
        // A touch on nothing of the duel, or on something that proves no lie, answers too: a ring where it was touched
        // and, once a lie, why (the blind player of the fourth whole path touched the wood and the jetty in the duels of
        // the Bosque and the Lago, and nothing answered).
        var emptySaid = {};
        var whyNothing = function(x, y) {
          rings(x, y, 1, 0xfff2a8);
          sound('tap', 'tap');
          if (!claim || emptySaid[claim.id]) {
            return;
          }
          emptySaid[claim.id] = true;
          var none = t('app_adventure_duel_nothing');
          if (none.charAt(0) !== '[') {
            say('druida-mayor', none);
          }
        };
        var whyNot = function(k, x, y) {
          var other = claims.filter(function(c) {
            return c.proof === k;
          })[0];
          if (!other) {
            whyNothing(x, y);
            return;
          }
          var text = page.cut[other.id] ? t('app_adventure_duel_done') : t('app_adventure_duel_other', lieOf(other));
          if (text.charAt(0) !== '[') {
            say('druida-mayor', text);
          }
        };
        var cases = how.cases || {};
        var lay = how.layers || {};
        var route = (how.thread || {}).route || [];
        var hit = point((how.thread || {}).hit || [1176, 186]);
        var arc = (how.thread || {}).arc || [1095, 150];
        var crawlMs = (how.thread || {}).ms || 6000;
        var timers = [];
        var later = function(fn, ms) {
          timers.push(setTimeout(fn, moment.still ? 0 : ms));
        };
        var speak = function(pair, end) {
          if (pair && Array.isArray(pair[0])) {
            var rest = pair.slice(1);
            speak(pair[0], function() {
              speak(rest.length ? rest : null, end);
            });
            return;
          }
          if (!pair || !pair[1]) {
            if (end) {
              end();
            }
            return;
          }
          say(pair[0] === 'heroe' ? 'hero' : pair[0], pair[1], end);
        };
        // The layers of the bank, whole over the painting at (0, 0): the threads, the cover of the pot, the knots.
        var layer = function(key, depth) {
          if (!key || !S.textures.exists(key)) {
            return null;
          }
          var im = S.add.image(0, 0, key).setOrigin(0, 0).setDepth(depth);
          im.setDisplaySize(W, H);
          return im;
        };
        S.proofLayers = S.proofLayers || {};
        var L = S.proofLayers;
        if (!L.threads) {
          L.lamp = layer(lay.lantern, 5.5);
          L.threads = (lay.threads || []).map(function(key, i) {
            return layer(key, 6 + (lay.firstOnTop ? ((lay.threads || []).length - i) / 100 : 0));
          });
          L.cover = layer(lay.cover, 7);
          L.moss = layer(lay.moss, 5);
          if (L.moss) {
            L.moss.setAlpha(0.001);
          }
          L.knots = [];
          // The showcases of the intruders, small in the gallery: each with its plates and its glass, and the railing
          // in front of them.
          L.cases = [];
          Object.keys(cases).forEach(function(k) {
            var sc2 = cases[k].showcase;
            if (!sc2 || !S.textures.exists(sc2.key)) {
              return;
            }
            var k2 = sc2.scale || 0.17;
            var x0 = sc2.feet[0] - sc2.size[0] * k2 / 2;
            var y0 = sc2.feet[1] - sc2.size[1] * k2;
            L.cases.push(S.add.image(x0, y0, sc2.key).setOrigin(0, 0).setScale(k2).setDepth(2));
            (cases[k].plates || []).forEach(function(pl) {
              var key = 'thing.lamina.' + pl.being;
              if (S.textures.exists(key)) {
                L.cases.push(S.add.image(x0 + pl.box[0] * k2, y0 + pl.box[1] * k2, key).setOrigin(0, 0)
                  .setDisplaySize(pl.box[2] * k2, pl.box[3] * k2).setDepth(2.1));
              }
            });
            var gl = sc2.glass || {};
            if (gl.key && S.textures.exists(gl.key)) {
              L.cases.push(S.add.image(x0 + gl.at[0] * k2, y0 + gl.at[1] * k2, gl.key).setOrigin(0, 0).setScale(k2)
                .setDepth(2.2));
            }
          });
          if (L.cases.length) {
            L.railing = layer(lay.railing, 2.3);
          }
        }
        // The beings of the place that answer (the duel of the Bosque): pieces of the packs where they stand, and
        // sheets of frames that play their clips (anim.<key>: frame, clips with frames, fps, loop and anchor, and the
        // scale of the drawing).
        var P = how.props || {};
        var sheetOf = function(key) {
          var m = S.cache.json.get('anim.' + key);
          return m && S.textures.exists(key) ? m : null;
        };
        var clipOf = function(sp, key, name) {
          var m = sheetOf(key);
          var c = m && (m.clips || {})[name];
          if (!sp || !c) {
            return;
          }
          var a = c.ancla || m.ancla || [m.frame[0] / 2, m.frame[1]];
          sp.setOrigin(a[0] / m.frame[0], a[1] / m.frame[1]);
          var k = key + '.' + name;
          if (!S.anims.exists(k)) {
            S.anims.create({key: k, frames: (c.frames || [0]).map(function(f) {
              return {key: key, frame: f};
            }), frameRate: c.fps || 8, repeat: c.loop ? -1 : 0});
          }
          sp.play(k);
        };
        var being = function(spec, at, name, depth) {
          var m = spec && sheetOf(spec.sheet);
          if (!m) {
            return null;
          }
          var p0 = point(at);
          var sp = S.add.sprite(p0.x, p0.y, spec.sheet, 0).setScale((m.escala || 0.5) * (W / 1440)).setDepth(depth);
          clipOf(sp, spec.sheet, name);
          return sp;
        };
        var piece = function(spec, depth) {
          if (!spec || !S.textures.exists(spec.key)) {
            return null;
          }
          var p0 = point(spec.at);
          var im = S.add.image(p0.x, p0.y, spec.key).setDepth(depth);
          var a = spec.anchor || [spec.size[0] / 2, spec.size[1] / 2];
          im.setOrigin(a[0] / spec.size[0], a[1] / spec.size[1]).setScale((spec.scale || 0.5) * (W / 1440));
          return im;
        };
        if (Object.keys(P).length && !S.proofProps) {
          var R = S.proofProps = {};
          R.twig = piece(P.twig, (P.twig || {at: [0, 0]}).at[1]);
          R.beetle = P.beetle ? being(P.beetle, P.beetle.under, 'anda', P.beetle.under[1] - 2) : null;
          if (R.beetle) {
            R.beetle.setVisible(false);
          }
          R.leaf = piece(P.leaf, (P.leaf || {at: [0, 0]}).at[1] + 1);
          R.moult = piece(P.moult, 4);
          R.cicada = P.cicada ? being(P.cicada, P.cicada.at, 'canta', 4) : null;
          R.woolmoth = P.woolmoth ? being(P.woolmoth, P.woolmoth.at, 'aletea', 4) : null;
          R.bat = P.bat ? being(P.bat, P.bat.at, 'colgado', 4) : null;
          if (R.woolmoth && !moment.still) {
            S.tweens.add({targets: R.woolmoth, angle: {from: -4, to: 4}, duration: 900, yoyo: true, repeat: -1,
              ease: 'Sine.easeInOut'});
          }
          // The greenhouse of the Jardín: the flower of the apple tree in its five states (one over the other, the
          // open one shown), the bee on the glass, the frog's eggs at the edge of the basin, tadpoles with legs at the
          // bottom, the dragonfly's larva under the water of the tub and its empty skin up the reed.
          if (P.flower) {
            R.flowers = (P.flower.keys || []).map(function(key, i) {
              var im = piece({key: key, at: P.flower.at, size: P.flower.size, anchor: P.flower.anchor,
                scale: P.flower.scale}, 4);
              if (im) {
                im.setAlpha(i ? 0 : 1);
              }
              return im;
            });
          }
          R.bee = P.bee ? being(P.bee, P.bee.at, 'posada', 5) : null;
          R.eggs = piece(P.eggs, 4);
          R.larva = piece(P.larva, 4);
          R.exuvia = piece(P.exuvia, 4);
          if (R.exuvia) {
            R.exuvia.setAlpha(0);
          }
          R.swimmers = [];
          if (P.tadpoles) {
            var zt = P.tadpoles.zone;
            [0.2, 0.55, 0.85].forEach(function(u, i) {
              var sp = being(P.tadpoles, [zt[0] + (zt[2] - zt[0]) * u, zt[1] + (zt[3] - zt[1]) * (i % 2 ? 0.7 : 0.35)],
                'nada', 4);
              if (sp) {
                sp.setFlipX(i % 2 === 1);
                R.swimmers.push(sp);
                if (!moment.still) {
                  S.tweens.add({targets: sp, x: sp.x + (i % 2 ? -30 : 30) * (W / 1440), duration: 1800 + i * 400,
                    yoyo: true, repeat: -1, ease: 'Sine.easeInOut', onYoyo: function() {
                      sp.setFlipX(!sp.flipX);
                    }, onRepeat: function() {
                      sp.setFlipX(!sp.flipX);
                    }});
                }
              }
            });
          }
          // The end of the jetty of the Lago: the mat of algae in the water by the planks (its lit layer, hidden until
          // the creature's light reaches it), the green pool on the shore (its clear layer, hidden until the fleas jump
          // in), and the lens on a plank. Without the art of the place, a green over the pool and the medallion of the
          // algae of «Eslabón».
          if (P.algae) {
            R.algaeLit = P.algae.layer ? layer(P.algae.layer, 4) : null;
            if (R.algaeLit) {
              R.algaeLit.setAlpha(0);
            } else if (S.textures.exists(P.algae.picture || '')) {
              var ap = point(P.algae.at);
              R.algae = S.add.image(ap.x, ap.y, P.algae.picture).setDisplaySize(110 * (W / 1440), 110 * (W / 1440))
                .setDepth(4).setTint(0x7c8a72);
            }
          }
          if (P.pool) {
            R.poolClear = P.pool.layer ? layer(P.pool.layer, 4) : null;
            if (R.poolClear) {
              R.poolClear.setAlpha(0);
            } else {
              var pp = point(P.pool.at);
              var pr = (P.pool.size || [220, 90]).map(function(v) {
                return v * (W / 1440);
              });
              R.green = S.add.ellipse(pp.x, pp.y, pr[0], pr[1], 0x4f8a2a, 0.55).setDepth(4);
            }
          }
          R.lens = piece(P.lens, 5);
          // The clockwork beetle walks straight to and fro in front of the twig, stiff as a toy.
          if (P.toy) {
            R.toy = being(P.toy, P.toy.from, 'anda', P.toy.from[1]);
            var a0 = point(P.toy.from);
            var b0 = point([P.toy.hit[0] - 40, P.toy.hit[1]]);
            if (R.toy && !moment.still) {
              R.toyWalk = S.tweens.add({targets: R.toy, x: b0.x, duration: 2600, yoyo: true, repeat: -1, ease: 'Linear',
                onYoyo: function() {
                  R.toy.setFlipX(true);
                }, onRepeat: function() {
                  R.toy.setFlipX(false);
                }});
            } else if (R.toy) {
              R.toy.setPosition(a0.x, a0.y);
            }
          }
          // The roof of the Tower (the final duel): the beings out of their place (a sheet of frames, or a piece of the
          // packs standing on its feet), the arches of the roof that light when their being goes back through them, and
          // the stones of the creature's verbs in front of it (the stone of the packs, or a round stone drawn, with the
          // sign of the verb and its name under it).
          // Whole layers of the painting that stay on during the duel (the knot on top of the Tower, the box of the
          // bean open and its front), each at its depth.
          R.layers = {};
          (P.layers || []).forEach(function(ly) {
            R.layers[ly.key] = layer(ly.key, ly.depth || 4);
          });
          if (P.beings) {
            R.beings = {};
            Object.keys(P.beings).forEach(function(k) {
              var bs = P.beings[k];
              var sp = bs.sheet ? being(bs, bs.at, bs.idle || 'posada', bs.depth || 5) : null;
              if (!sp && bs.key && S.textures.exists(bs.key)) {
                var bp = point(bs.at);
                sp = S.add.image(bp.x, bp.y, bs.key).setOrigin(0.5, 1).setDepth(5);
                sp.setScale((bs.size || 120) * (W / 1440) / Math.max(sp.width, sp.height));
              }
              if (sp) {
                sp.setFlipX(!!bs.flip);
                R.beings[k] = sp;
              }
            });
          }
          if (P.arches) {
            R.arches = {};
            Object.keys(P.arches).forEach(function(k) {
              var ar = P.arches[k];
              var lit = ar.layer ? layer(ar.layer, 3) : null;
              if (!lit) {
                var cp = point(ar.at);
                lit = S.add.circle(cp.x, cp.y, 52 * (W / 1440), 0xffd36b, 0.16).setDepth(3)
                  .setStrokeStyle(4 * (W / 1440), 0xffe08a, 0.9);
              }
              lit.setAlpha(0);
              R.arches[k] = lit;
            });
          }
          // Where the notebook's stones of the verbs are on the page (app/claro/verbos.js), they are buttons over the
          // canvas, placed in the proof; these drawn ones are what stands in for them.
          if (P.stones && !(window.CL && window.CL.verbos)) {
            R.stones = {};
            Object.keys(P.stones).forEach(function(k) {
              var st = P.stones[k];
              var sp3 = point(st.at);
              var r = (st.r || 46) * (W / 1440);
              var g = S.add.container(sp3.x, sp3.y).setDepth(6);
              if (st.key && S.textures.exists(st.key)) {
                g.add(S.add.image(0, 0, st.key).setDisplaySize(2.2 * r, 2.2 * r));
              } else {
                g.add(S.add.circle(0, 0, r, 0x7d746a).setStrokeStyle(3 * (W / 1440), 0xf2e3b3));
              }
              if (st.sign && S.textures.exists(st.sign)) {
                g.add(S.add.image(0, 0, st.sign).setDisplaySize(1.15 * r, 1.15 * r));
              }
              if (st.name) {
                g.add(S.add.text(0, r + 4 * (W / 1440), st.name, {fontFamily: 'Lexend, sans-serif',
                  fontSize: Math.round(17 * (W / 1440)) + 'px', fontStyle: 'bold', color: '#fff4d8', stroke: '#2a1d10',
                  strokeThickness: Math.max(2, Math.round(4 * (W / 1440)))}).setOrigin(0.5, 0));
              }
              R.stones[k] = g;
            });
          }
        }
        var R2 = S.proofProps || {};
        var cutCount = function() {
          return Object.keys(page.cut).length;
        };
        // What counts, in sight: the threads of the Embrollo still on the lantern, and the knots this try can bear (the
        // dots alone looked like lights that went on and off).
        var proofGoal = function() {
          goal(how.goal, null, ribbonMarks('duel', {threads: claims.length, left: claims.length - cutCount(),
            knots: rematch ? 0 : tied, of: rematch ? 0 : lose}));
        };
        // The threads still on the lantern: they go in the order 1, 2, 3, whatever the proof.
        var showThreads = function() {
          L.threads.forEach(function(im, i) {
            if (im) {
              im.setVisible(i >= cutCount());
            }
          });
        };
        showThreads();
        var knotOn = function() {
          var key = (lay.knots || [])[page.knots - 1];
          var im = layer(key, 8);
          if (im) {
            im.setAlpha(0);
            S.tweens.add({targets: im, alpha: 1, duration: moment.still ? 0 : 300});
            L.knots.push(im);
          }
          sound('knot', 'wrong');
        };
        // The Embrollo, sat on the post of the lantern.
        var emb = S.figures && S.figures.embrollo;
        var at = point(how.embrollo || [1212, 260]);
        // Its feet stand on the ground at the foot of the post and it is lifted to the top: up the screen the place makes
        // everything smaller (farther), and on the post it would be a speck.
        var foot = point(how.embrolloFoot || [at.x, 600]);
        if (!emb && S.embrolloRig) {
          var puppet = T.puppet.make(S, 'puppet.embrollo', moment.still);
          if (puppet) {
            emb = {x: at.x, y: foot.y, sprite: puppet.container, puppet: puppet, shadow: S.add.ellipse(0, 0, 10, 10, 0x0b1a10,
              0), base: (how.embrolloTall || 150) / (puppet.container.height || 896), walk: 0, moving: false, facing: -1,
              lift: at.y - foot.y, tilt: 0, pose: null};
            S.figures = S.figures || {};
            S.figures.embrollo = emb;
            // A model is as tall as it is given (its own metres would make a ball of wool a speck).
            if (T.model && T.model.is(puppet)) {
              puppet.tall = how.embrolloTall || 150;
              emb.base = 1;
            }
            puppet.play('idle', true);
          }
        }
        if (!emb && S.textures.exists('figure.embrollo')) {
          var sprite = S.add.image(at.x, at.y, 'figure.embrollo').setOrigin(0.5, 0.92).setDepth(at.y + 20);
          sprite.setScale((how.embrolloTall || 150) / (sprite.height || 150));
          emb = {x: at.x, y: at.y, sprite: sprite, base: sprite.scale};
          S.figures = S.figures || {};
          S.figures.embrollo = emb;
        }
        var gesture = function(name, loop) {
          return !!(emb && emb.puppet && emb.puppet.play && emb.puppet.play(name, loop));
        };
        // The thread that crawls: a rope with the wool of the bank, from under the Embrollo to the glass.
        var lengths = [0];
        for (var i = 1; i < route.length; i++) {
          lengths.push(lengths[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]));
        }
        var total = lengths[lengths.length - 1] || 1;
        var along = function(s) {
          var pts = [{x: route[0][0], y: route[0][1]}];
          for (var j = 1; j < route.length; j++) {
            if (lengths[j] <= s) {
              pts.push({x: route[j][0], y: route[j][1]});
            } else {
              var k = (s - lengths[j - 1]) / ((lengths[j] - lengths[j - 1]) || 1);
              pts.push({x: route[j - 1][0] + (route[j][0] - route[j - 1][0]) * k,
                y: route[j - 1][1] + (route[j][1] - route[j - 1][1]) * k});
              break;
            }
          }
          return pts;
        };
        var thick = 28 / 64;
        var rope = null;
        var draw = function(pts) {
          if (!S.add.rope || !S.textures.exists('tex.hilo.lana') || pts.length < 2) {
            return;
          }
          var local = pts.map(function(p) {
            return {x: p.x / thick, y: p.y / thick};
          });
          if (!rope) {
            rope = S.add.rope(0, 0, 'tex.hilo.lana', null, local, true).setScale(thick).setDepth(at.y - 5);
          } else {
            rope.setPoints(local);
          }
        };
        var drop = function() {
          if (rope) {
            rope.destroy();
            rope = null;
          }
        };
        var claim = null;
        var crawl = null;
        var head = 0;
        var crawlFrom = function() {
          // One thread at a time: a crawl begun again stops the one before.
          if (crawl) {
            crawl.stop();
            crawl = null;
          }
          head = 0;
          var prog = {x: 0};
          var slow = calm();
          // Five pulls in six seconds; with less movement or «Sin prisa», it stops half way and waits. In the first try it
          // starts a moment later and goes slower (the blind player of the third whole path lost nearly every first try
          // before he had understood the lie).
          crawl = S.tweens.add({targets: prog, x: moment.still || slow ? 0.6 : 1,
            duration: moment.still ? 1 : crawlMs * (slow ? 0.6 : rematch ? 1 : 1.6),
            delay: moment.still || rematch ? 0 : 1500, ease: 'Linear', onUpdate: function() {
              var x = prog.x;
              head = total * Math.min(1, x + 0.7 * Math.sin(10 * Math.PI * x) / (10 * Math.PI));
              draw(along(head));
            }, onComplete: function() {
              crawl = null;
              if (!moment.still && !slow && claim && state.phase === 'explore') {
                late();
              }
            }});
        };
        var stopCrawl = function() {
          if (crawl) {
            crawl.stop();
            crawl = null;
          }
        };
        // Right: the thread goes back like a whip, up in an arc to its face; sparks, and a band of it comes off.
        var whip = function(then) {
          stopCrawl();
          var from = along(head);
          var tip = from[from.length - 1];
          var ctl = point(arc);
          var prog = {k: 0};
          S.tweens.add({targets: prog, k: 1, duration: moment.still ? 1 : 360, ease: 'Linear', onUpdate: function() {
            var k = Math.pow(prog.k, 1.7);
            var pts = from.slice(0, Math.max(2, from.length - 1));
            for (var q2 = 1; q2 <= 6; q2++) {
              var u = k * q2 / 6;
              pts.push({x: (1 - u) * (1 - u) * tip.x + 2 * (1 - u) * u * ctl.x + u * u * hit.x,
                y: (1 - u) * (1 - u) * tip.y + 2 * (1 - u) * u * ctl.y + u * u * hit.y});
            }
            if (rope && prog.k > 0.5) {
              rope.setDepth(foot.y + 40);
            }
            draw(pts);
          }, onComplete: function() {
            S.sparks.explode(moment.still ? 4 : 16, hit.x, hit.y);
            sound('whip', 'tap');
            gesture('lose.' + Math.min(5, 2 * cutCount() - 1));
            later(function() {
              drop();
              then();
            }, 140);
          }});
        };
        var zones = how.zones || {};
        var zoneAt = function(x, y) {
          var best = null;
          var bd = Infinity;
          Object.keys(zones).forEach(function(k) {
            var z = zones[k];
            var d = Math.hypot(x - z[0], y - z[1]);
            if (d < Math.max(60, z[2] || 70) && d < bd) {
              bd = d;
              best = k;
            }
          });
          return best;
        };
        // What the world shows of each proof, the first time it is the right one.
        // The final duel of the Tower: the creature does the verb of a stone (its gesture, if its body has it), and a
        // being goes home through its arch, which lights.
        var VERB_CLIPS = {sniff: ['sniff', 'smell'], look: ['lupa', 'look'], track: ['rastrea', 'sniff'],
          light: ['alumbra', 'happy'], call: ['llama', 'happy']};
        var doVerb = function(v) {
          if (S.pet && T.cast && T.cast.act) {
            (VERB_CLIPS[v] || [v]).some(function(clip) {
              return T.cast.act(S.pet, clip);
            });
          }
        };
        var beingOf = function(c) {
          return c && R2.beings ? R2.beings[c.being || c.id] || null : null;
        };
        // A clip of the being's own sheet, where its sheet has it (the beings of the roof): true if it played.
        var beingClip = function(c, name) {
          var spec = (P.beings || {})[c.being || c.id] || {};
          var sp = beingOf(c);
          var m = spec.sheet ? sheetOf(spec.sheet) : null;
          if (!sp || !m || !(m.clips || {})[name]) {
            return false;
          }
          clipOf(sp, spec.sheet, name);
          return true;
        };
        // A sheet of frames of the packs played once where it is said (the echo of the bat, the petals of the meadow),
        // then gone.
        var fxOnce = function(key, clip, at, flip, depth) {
          var m = sheetOf(key);
          if (!m) {
            return null;
          }
          var p0 = point(at);
          var sp = S.add.sprite(p0.x, p0.y, key, 0).setScale((m.escala || 0.5) * (W / 1440)).setDepth(depth || 7)
            .setFlipX(!!flip);
          clipOf(sp, key, clip);
          sp.on('animationcomplete', function() {
            sp.destroy();
          });
          return sp;
        };
        var goHome = function(c) {
          var sp = beingOf(c);
          var to = ((P.arches || {})[c.home] || {}).at;
          var lit = (R2.arches || {})[c.home];
          later(function() {
            if (lit) {
              S.tweens.add({targets: lit, alpha: 1, duration: moment.still ? 0 : 600});
            }
            sound('torre.arco', 'chime');
            if (sp && to) {
              var tp = point(to);
              S.tweens.add({targets: sp, x: tp.x, y: tp.y, scale: sp.scale * 0.45, alpha: 0,
                duration: moment.still ? 0 : 1400, ease: 'Sine.easeInOut'});
            }
          }, 1300);
        };
        var rings = function(x, y, n, color) {
          for (var q = 0; q < n; q++) {
            (function(q2) {
              later(function() {
                var ring = S.add.circle(x, y, 14 * (W / 1440)).setStrokeStyle(3 * (W / 1440), color || 0xffffff, 0.9)
                  .setDepth(7);
                S.tweens.add({targets: ring, scale: 4, alpha: 0, duration: moment.still ? 0 : 900, onComplete: function() {
                  ring.destroy();
                }});
              }, q2 * 260);
            })(q);
          }
        };
        var shows = {
          // The frog's skin: wet and thin, it breathes through it; in the sun it dries (drops shine on it).
          skin: function(c) {
            doVerb('look');
            var sp = beingOf(c);
            var sk = (P.beings || {})[c.being || c.id] || {};
            if (sk.close && S.textures.exists(sk.close[0])) {
              // Close, with the lens: the skin shining wet, which dries in the sun; the webbed foot.
              var cp = point(sk.closeAt || [720, 300]);
              var wet = S.add.image(cp.x, cp.y, sk.close[0]).setDepth(8).setScale(0.5 * (W / 1440)).setAlpha(0);
              var dry = S.textures.exists(sk.close[1]) ? S.add.image(cp.x, cp.y, sk.close[1]).setDepth(8.1)
                .setScale(0.5 * (W / 1440)).setAlpha(0) : null;
              S.tweens.add({targets: wet, alpha: 1, duration: moment.still ? 0 : 300});
              if (dry) {
                S.tweens.add({targets: dry, alpha: 1, delay: moment.still ? 0 : 900, duration: moment.still ? 0 : 900});
              }
              later(function() {
                S.tweens.add({targets: [wet, dry].filter(Boolean), alpha: 0, duration: moment.still ? 0 : 300,
                  onComplete: function() {
                    wet.destroy();
                    if (dry) {
                      dry.destroy();
                    }
                  }});
              }, 2400);
            }
            if (sp && !beingClip(c, 'salta')) {
              S.sparks.explode(moment.still ? 3 : 10, sp.x, sp.y - sp.displayHeight * 0.5);
              S.tweens.add({targets: sp, scaleY: sp.scaleY * 0.92, duration: 220, yoyo: true, repeat: 1});
            }
            sound('torre.rana', 'chime');
            goHome(c);
          },
          // The bat's ears: rings of its calls, and their echo; by day it has nothing to hunt.
          ears: function(c) {
            doVerb('track');
            var sp = beingOf(c);
            var bs2 = (P.beings || {})[c.being || c.id] || {};
            if (sp && beingClip(c, 'orejas') && bs2.echo && fxOnce(bs2.echo.key, 'eco', bs2.echo.at, true)) {
              sp.setAlpha(1);
            } else if (sp) {
              rings(sp.x, sp.y - sp.displayHeight * 0.6, 3, 0xbfe4ff);
            }
            sound('torre.eco', 'chime');
            goHome(c);
          },
          // The bean bends to the light of the creature: pale in the box, it grows looking for light.
          bend: function(c) {
            doVerb('light');
            var sp = beingOf(c);
            if (sp && beingClip(c, 'se_tuerce')) {
              sp = null;
            }
            if (sp) {
              var glow = S.add.circle(sp.x - 60 * (W / 1440), sp.y - sp.displayHeight * 0.6, 40 * (W / 1440), 0xfff1a8, 0.5)
                .setDepth(4.9);
              S.tweens.add({targets: glow, alpha: 0, scale: 2, duration: moment.still ? 0 : 1400, onComplete: function() {
                glow.destroy();
              }});
              S.tweens.add({targets: sp, angle: -16, duration: moment.still ? 0 : 900, ease: 'Sine.easeOut'});
            }
            sound('torre.caja', 'chime');
            goHome(c);
          },
          // The heron's long legs and beak: it wades; on a battlement there is no water and no fish.
          wade: function(c) {
            doVerb('call');
            var sp = beingOf(c);
            if (sp && beingClip(c, 'estira')) {
              later(function() {
                beingClip(c, 'arpon');
              }, 600);
            } else if (sp) {
              rings(sp.x, sp.y, 2, 0x9fd3ff);
              S.tweens.add({targets: sp, y: sp.y - 10 * (W / 1440), duration: 260, yoyo: true, repeat: 2});
            }
            sound('torre.garza', 'chime');
            goHome(c);
          },
          // The bee's nose: the scent of the flowers of the meadow reaches it, and it follows it.
          scent: function(c) {
            doVerb('sniff');
            var sp = beingOf(c);
            var to = ((P.arches || {})[c.home] || {}).at;
            var bs3 = (P.beings || {})[c.being || c.id] || {};
            if (sp && bs3.petals && sheetOf(bs3.petals)) {
              // Petals of the meadow come through its arch to the bee; it puts out its tongue and smells.
              var fp = point(to || [1053, 430]);
              for (var q3 = 0; q3 < 8; q3++) {
                (function(q4) {
                  later(function() {
                    var pt = S.add.sprite(fp.x, fp.y, bs3.petals, q4 % 8).setDepth(7)
                      .setScale(0.5 * (W / 1440));
                    S.tweens.add({targets: pt, x: sp.x + (q4 % 3 - 1) * 12, y: sp.y - 20, angle: 160, alpha: 0.2,
                      duration: moment.still ? 0 : 1100, ease: 'Sine.easeIn', onComplete: function() {
                        pt.destroy();
                      }});
                  }, q4 * 110);
                })(q3);
              }
              later(function() {
                beingClip(c, 'lengua');
              }, 700);
              later(function() {
                beingClip(c, 'huele');
              }, 1200);
              to = null;
            }
            if (sp && to) {
              var tp = point(to);
              for (var q = 1; q <= 6; q++) {
                (function(q2) {
                  later(function() {
                    var u = q2 / 7;
                    var dot = S.add.circle(sp.x + (tp.x - sp.x) * u, sp.y - 30 + (tp.y - sp.y) * u, 6 * (W / 1440),
                      0xd9b3ff, 0.9).setDepth(7);
                    S.tweens.add({targets: dot, alpha: 0, duration: moment.still ? 0 : 1500, onComplete: function() {
                      dot.destroy();
                    }});
                  }, q2 * 120);
                })(q);
              }
            }
            sound('torre.abeja', 'chime');
            goHome(c);
          },
          moss: function() {
            if (L.moss) {
              S.tweens.add({targets: L.moss, alpha: 1, duration: moment.still ? 0 : 400, yoyo: true, hold: 1200});
            }
            (how.puffs || []).forEach(function(p) {
              S.sparks.explode(6, p[0], p[1]);
            });
          },
          cover: function() {
            if (L.cover) {
              S.tweens.add({targets: L.cover, y: -140, alpha: 0, duration: moment.still ? 0 : 700, ease: 'Back.easeIn'});
            }
          },
          // The clockwork beetle walks into the twig and falls on its side, its key turning; a real one comes out from
          // under its leaf, touches the twig with its antennae and goes round it.
          beetle: function() {
            var toy = R2.toy;
            var hitAt = point((P.toy || {}).hit || [618, 700]);
            if (toy) {
              if (R2.toyWalk) {
                R2.toyWalk.stop();
              }
              toy.setFlipX(false);
              S.tweens.add({targets: toy, x: hitAt.x, duration: moment.still ? 0 : 500, onComplete: function() {
                clipOf(toy, P.toy.sheet, 'tumbado');
                S.tweens.add({targets: toy, y: toy.y - 6, duration: 150, yoyo: true});
                sound('knock', 'tap');
              }});
            }
            var b = R2.beetle;
            if (!b || !P.beetle) {
              return;
            }
            later(function() {
              b.setVisible(true);
              clipOf(b, P.beetle.sheet, 'anda');
              var to = point(P.beetle.touch);
              S.tweens.add({targets: b, x: to.x, y: to.y, duration: moment.still ? 0 : 700, onComplete: function() {
                clipOf(b, P.beetle.sheet, 'toca');
                later(function() {
                  clipOf(b, P.beetle.sheet, 'mira');
                  later(function() {
                    clipOf(b, P.beetle.sheet, 'anda');
                    var pts = (P.beetle.round || []).map(point);
                    var walk = function(i) {
                      if (i >= pts.length) {
                        b.setVisible(false);
                        return;
                      }
                      S.tweens.add({targets: b, x: pts[i].x, y: pts[i].y, duration: moment.still ? 0 : 450,
                        onComplete: function() {
                          walk(i + 1);
                        }});
                    };
                    walk(0);
                  }, 500);
                }, 600);
              }});
            }, 900);
          },
          // The cicada up the pine goes quiet, and the camera comes down to the Embrollo's: it is empty, split down the
          // back. A moult: the hard skin the one above left when it grew.
          moult: function() {
            if (R2.cicada) {
              clipOf(R2.cicada, P.cicada.sheet, 'calla');
            }
            var spec = P.closeup;
            if (!spec) {
              return;
            }
            var z = point(spec.at);
            var cam = S.cameras.main;
            // From and back to the zoom of the place, not the one of now: a proof shown while the camera was still close
            // on the one before left it close for good, with a proof out of sight (a duel of the Jardín at 1024 × 768,
            // on a busy processor).
            var was = S.zoom || cam.zoom;
            // Each zoom is forced: one asked while another runs was dropped, and a zoom back lost that way left the
            // camera close with a proof out of sight (the duels of the Bosque and the Jardín, on a busy processor).
            if (!moment.still) {
              S.camFocus = {x: z.x, y: z.y};
              cam.zoomTo(was * 1.8, 700, 'Sine.easeInOut', true);
            }
            if (S.textures.exists(spec.key)) {
              var big = S.add.image(z.x + 90, z.y - 40, spec.key).setDepth(950).setAlpha(0);
              big.setDisplaySize(spec.size * (W / 1440) / 1.8, spec.size * (W / 1440) / 1.8);
              S.tweens.add({targets: big, alpha: 1, duration: moment.still ? 0 : 400, delay: moment.still ? 0 : 500,
                hold: 2000, yoyo: true, onComplete: function() {
                  big.destroy();
                }});
            }
            later(function() {
              S.camFocus = frame();
              cam.zoomTo(was, 700, 'Sine.easeInOut', true);
            }, 3000);
          },
          // The bat shouts: the rings of «A oscuras» go out of it. A real moth that was passing drops; the Embrollo's
          // goes on fluttering on its thread of wool, and the echo does not see it.
          echo: function() {
            var b = R2.bat;
            var from = point(((P.bat || {}).at) || [560, 229]);
            from = {x: from.x, y: from.y + 50 * (W / 1440)};
            sound('shout', 'tap');
            [0, 350, 700].forEach(function(d) {
              later(function() {
                var ring = S.add.circle(from.x, from.y, 10).setStrokeStyle(3, 0xcfe8ff, 0.9).setDepth(960);
                S.tweens.add({targets: ring, radius: 360 * (W / 1440), alpha: 0, duration: moment.still ? 0 : 1400,
                  onUpdate: function() {
                    ring.setStrokeStyle(3, 0xcfe8ff, ring.alpha * 0.9);
                  }, onComplete: function() {
                    ring.destroy();
                  }});
              }, d);
            });
            if (b) {
              S.tweens.add({targets: b, angle: {from: -6, to: 6}, duration: 120, yoyo: true, repeat: 2});
            }
            var M = P.moth;
            var m = M ? being(M, M.from, 'vuela', 960) : null;
            if (!m) {
              return;
            }
            var to = point(M.to);
            S.tweens.add({targets: m, x: to.x, y: to.y, duration: moment.still ? 0 : 500, onComplete: function() {
              clipOf(m, M.sheet, 'cae');
              S.tweens.add({targets: m, y: point([0, 790]).y, angle: 160, duration: moment.still ? 0 : 900,
                ease: 'Quad.easeIn', onComplete: function() {
                  S.tweens.add({targets: m, alpha: 0, duration: 400, delay: 600, onComplete: function() {
                    m.destroy();
                  }});
                }});
            }});
          },
          // The bee leaves the glass, goes into a flower of the apple tree, comes out with its legs full of pollen and
          // carries it to the other flower: that one closes, loses its petals and swells into a little green apple.
          pollen: function() {
            var b = R2.bee;
            var fl = (P.bee || {}).flowers || [];
            if (b && fl.length > 1) {
              sound('jardin.abeja', 'tap');
              clipOf(b, P.bee.sheet, 'vuela');
              var f0 = point(fl[0]);
              var f1 = point(fl[1]);
              b.setFlipX(f0.x < b.x);
              S.tweens.add({targets: b, x: f0.x, y: f0.y, duration: moment.still ? 0 : 900, ease: 'Sine.easeInOut',
                onComplete: function() {
                  later(function() {
                    clipOf(b, P.bee.sheet, 'vuela_con_polen');
                    b.setFlipX(f1.x < b.x);
                    S.tweens.add({targets: b, x: f1.x, y: f1.y, duration: moment.still ? 0 : 900, ease: 'Sine.easeInOut',
                      onComplete: function() {
                        later(function() {
                          S.tweens.add({targets: b, x: b.x + 200 * (W / 1440), y: b.y - 160 * (W / 1440), alpha: 0,
                            duration: moment.still ? 0 : 900});
                        }, 500);
                      }});
                  }, 500);
                }});
            }
            var states = R2.flowers || [];
            states.forEach(function(im, i) {
              if (!im || !i) {
                return;
              }
              later(function() {
                S.tweens.add({targets: im, alpha: 1, duration: moment.still ? 0 : 500});
                if (states[i - 1]) {
                  S.tweens.add({targets: states[i - 1], alpha: 0, duration: moment.still ? 0 : 500});
                }
              }, 2600 + i * 700);
            });
          },
          // One of the eggs at the edge of the basin opens: a tadpole with a tail and no legs comes out and swims to the
          // others, which already have back legs. Not a little frog: a tadpole, which changes little by little.
          tadpole: function() {
            var E = P.eggs || {};
            if (R2.eggs && E.hatch && S.textures.exists(E.hatch)) {
              R2.eggs.setTexture(E.hatch);
            }
            sound('jardin.pila', 'tap');
            var T0 = P.tadpole;
            var tp = T0 ? being(T0, T0.from, 'nada', 5) : null;
            if (!tp) {
              return;
            }
            var zt = T0.zone;
            var to = point([(zt[0] + zt[2]) / 2, (zt[1] + zt[3]) / 2]);
            tp.setAlpha(0);
            S.tweens.add({targets: tp, alpha: 1, duration: moment.still ? 0 : 400});
            S.tweens.add({targets: tp, x: to.x, y: to.y, duration: moment.still ? 0 : 2200, delay: moment.still ? 0 : 500,
              ease: 'Sine.easeInOut'});
          },
          // The camera goes up the reed: the empty skin, split down the back, and above it the dragonfly that came out,
          // its wings still milky, then open in the sun. No chrysalis: it climbed out of the water and its skin opened.
          exuvia: function() {
            var spec = P.exuvia;
            if (!spec) {
              return;
            }
            if (R2.exuvia) {
              S.tweens.add({targets: R2.exuvia, alpha: 1, duration: moment.still ? 0 : 400});
            }
            var z = point(spec.at);
            var cam = S.cameras.main;
            var was = S.zoom || cam.zoom;
            if (!moment.still) {
              S.camFocus = {x: z.x, y: z.y - 30};
              cam.zoomTo(was * 1.8, 700, 'Sine.easeInOut', true);
            }
            var D = P.dragonfly;
            var d = D ? being(D, D.at, 'recien_salida', 6) : null;
            if (d) {
              d.setAlpha(0);
              S.tweens.add({targets: d, alpha: 1, duration: moment.still ? 0 : 500, delay: moment.still ? 0 : 600});
              later(function() {
                clipOf(d, D.sheet, 'seca_las_alas');
                sound('flutter', 'tap');
              }, 1800);
            }
            later(function() {
              S.camFocus = frame();
              cam.zoomTo(was, 700, 'Sine.easeInOut', true);
            }, 3400);
          },
          // The creature's light reaches the mat of algae: with the light, they turn a brighter green and give off
          // little bubbles that rise and burst at the surface; away from the light, the bubbles stop. They make their
          // food with light.
          bubbles: function() {
            var A = P.algae || {};
            var from = point(A.light || A.at || [500, 530]);
            sound('lago.burbujas', 'chime');
            var glow = S.add.circle(from.x, from.y, 110 * (W / 1440), 0xffe2a0, 0).setDepth(3.9);
            S.tweens.add({targets: glow, fillAlpha: 0.4, duration: moment.still ? 0 : 600, yoyo: true,
              hold: moment.still ? 0 : 3400, onComplete: function() {
                glow.destroy();
              }});
            if (R2.algaeLit) {
              S.tweens.add({targets: R2.algaeLit, alpha: 1, duration: moment.still ? 0 : 600, yoyo: true,
                hold: moment.still ? 0 : 3400});
            } else if (R2.algae) {
              later(function() {
                R2.algae.clearTint();
              }, 500);
            }
            var Bb = A.bubbles || {};
            var bx = Bb.box || [380, 462, 540, 498];
            var top = Bb.top || 452;
            var n = moment.still ? 3 : 12;
            for (var b = 0; b < n; b++) {
              (function(b) {
                later(function() {
                  var at = [bx[0] + ((b * 53) % (bx[2] - bx[0])), bx[1] + ((b * 17) % (bx[3] - bx[1]))];
                  var bub = Bb.sheet ? being({sheet: Bb.sheet}, at, 'sube', 5) : null;
                  if (bub) {
                    bub.setScale(bub.scale * (0.6 + (b % 3) * 0.3) / 0.5 * 0.5);
                  } else {
                    var p0 = point(at);
                    bub = S.add.circle(p0.x, p0.y, (3 + b % 3) * (W / 1440), 0xeaffff, 0.85).setDepth(5);
                  }
                  S.tweens.add({targets: bub, y: point([0, top]).y, duration: moment.still ? 0 : 900 + (b % 3) * 200,
                    ease: 'Sine.easeOut', onComplete: function() {
                      if (Bb.sheet && bub.anims) {
                        clipOf(bub, Bb.sheet, 'revienta');
                      }
                      later(function() {
                        bub.destroy();
                      }, 250);
                    }});
                }, 300 + b * 300);
              })(b);
            }
          },
          // The camera goes down to the green pool: not one flea there. A water flea of the lake jumps in, then many;
          // the green clears little by little and the bottom plants see the light again.
          greenwater: function() {
            var Q = P.pool || {};
            var at = point(Q.cam || Q.at || [650, 740]);
            var cam = S.cameras.main;
            var was = S.zoom || cam.zoom;
            if (!moment.still) {
              S.camFocus = {x: at.x, y: at.y};
              cam.zoomTo(was * 1.6, 700, 'Sine.easeInOut', true);
            }
            var froms = Q.from && Array.isArray(Q.from[0]) ? Q.from : [Q.from || [880, 690]];
            var into = point(Q.at || [650, 760]);
            for (var f = 0; f < (moment.still ? 2 : 9); f++) {
              (function(f) {
                later(function() {
                  var src = froms[f % froms.length];
                  var flea = Q.flea && sheetOf(Q.flea) ? being({sheet: Q.flea}, src, 'salta', 6) : null;
                  var p0 = point(src);
                  if (flea) {
                    flea.setScale(flea.scale * 0.5);
                  } else if (S.textures.exists(Q.flea || '')) {
                    var sz = 26 * (W / 1440);
                    flea = S.add.image(p0.x, p0.y, Q.flea).setDisplaySize(sz, sz).setDepth(6);
                  }
                  if (!flea) {
                    return;
                  }
                  var to = {x: into.x + ((f * 29) % 140 - 70) * (W / 1440), y: into.y + ((f * 13) % 30 - 15) * (W / 1440)};
                  var mid = {x: (p0.x + to.x) / 2, y: Math.min(p0.y, to.y) - 60 * (W / 1440)};
                  var prog = {k: 0};
                  S.tweens.add({targets: prog, k: 1, duration: moment.still ? 0 : 600, ease: 'Linear', onUpdate: function() {
                    var k = prog.k;
                    flea.setPosition((1 - k) * (1 - k) * p0.x + 2 * (1 - k) * k * mid.x + k * k * to.x,
                      (1 - k) * (1 - k) * p0.y + 2 * (1 - k) * k * mid.y + k * k * to.y);
                  }, onComplete: function() {
                    sound('lago.salto', 'tap');
                    if (flea.anims && Q.flea) {
                      clipOf(flea, Q.flea, 'quieta');
                    }
                  }});
                }, 500 + f * (f ? 300 : 900));
              })(f);
            }
            if (R2.poolClear) {
              S.tweens.add({targets: R2.poolClear, alpha: 1, duration: moment.still ? 0 : 5000, delay: moment.still ? 0 : 1500});
            }
            if (R2.green) {
              S.tweens.add({targets: R2.green, fillAlpha: 0.04, duration: moment.still ? 0 : 2600, delay: moment.still ? 0 : 2200});
            }
            later(function() {
              S.camFocus = frame();
              cam.zoomTo(was, 700, 'Sine.easeInOut', true);
            }, 6800);
          },
          // The lens leaves the plank for the clear water and counts it by floors: algae in heaps, water fleas in
          // hundreds, three little fish and, on top, one heron that looks down. In each step most of the energy is lost.
          pyramid: function() {
            var Lp = P.lens || {};
            var u = W / 1440;
            var made = [];
            sound('look', 'chime');
            if (R2.lens && Lp.to) {
              var to = point(Lp.to);
              S.tweens.add({targets: R2.lens, x: to.x, y: to.y, duration: moment.still ? 0 : 700, ease: 'Sine.easeInOut'});
            }
            var Py = Lp.pyramid || {};
            var c = point(Py.at || [1000, 400]);
            var keys = (Py.keys || []).filter(function(k) {
              return S.textures.exists(k);
            });
            if (keys.length) {
              keys.forEach(function(key, i) {
                later(function() {
                  var im = S.add.image(c.x, c.y, key).setDepth(8).setAlpha(0);
                  im.setDisplaySize((Py.size || [918, 856])[0] * 0.5 * u, (Py.size || [918, 856])[1] * 0.5 * u);
                  S.tweens.add({targets: im, alpha: 1, duration: moment.still ? 0 : 350});
                  made.push(im);
                  sound('tap');
                }, 700 + i * 700);
              });
            } else {
              var floors = [['being.eslabon.algas', 7], ['being.eslabon.pulga', 5], ['being.eslabon.alevin', 3],
                ['being.eslabon.garza', 1]];
              floors.forEach(function(fl, i) {
                later(function() {
                  var size = (54 - i * 4) * u;
                  var y = c.y + (150 - i * 84) * u;
                  for (var c2 = 0; c2 < fl[1]; c2++) {
                    if (!S.textures.exists(fl[0])) {
                      break;
                    }
                    var im = S.add.image(c.x + (c2 - (fl[1] - 1) / 2) * (size + 8 * u), y, fl[0]).setDisplaySize(size, size)
                      .setDepth(8).setAlpha(0);
                    S.tweens.add({targets: im, alpha: 1, duration: moment.still ? 0 : 250});
                    made.push(im);
                  }
                  sound('tap');
                }, 700 + i * 700);
              });
            }
            later(function() {
              made.forEach(function(im) {
                S.tweens.add({targets: im, alpha: 0, duration: moment.still ? 0 : 400, onComplete: function() {
                  im.destroy();
                }});
              });
              if (R2.lens) {
                var home = point(Lp.at);
                S.tweens.add({targets: R2.lens, x: home.x, y: home.y, duration: moment.still ? 0 : 600});
              }
            }, 6200);
          },
          stake: function() {
            var z = zones[how.stake || 'estaca'];
            var cam = S.cameras.main;
            if (!z || moment.still) {
              return;
            }
            var was = S.zoom || cam.zoom;
            S.camFocus = {x: z[0], y: z[1] - 40};
            cam.zoomTo(was * 1.8, 700, 'Sine.easeInOut', true);
            later(function() {
              S.camFocus = frame();
              cam.zoomTo(was, 700, 'Sine.easeInOut', true);
            }, 2200);
          }
        };
        // Where the camera looks during the duel: the middle, or as far left as a narrow screen needs to show the proofs.
        var frame = function() {
          var view = S.cameras.main.worldView.width || W;
          var left = Math.min.apply(null, Object.keys(zones).map(function(k) {
            return zones[k][0] - (zones[k][2] || 70) - 70;
          }));
          return {x: view < W - 2 ? Math.min(W / 2, Math.max(view / 2, left + view / 2)) : W / 2, y: H / 2};
        };
        var trembled = function(k) {
          var z = zones[k];
          if (z) {
            S.sparks.explode(4, z[0], z[1]);
          }
          sound('wrong', 'tap');
          // On the roof of the Tower the creature does the verb all the same, and the being shakes its head.
          if ((P.stones || {})[k] && claim) {
            doVerb(k);
            var sp = beingOf(claim);
            if (sp) {
              S.tweens.add({targets: sp, angle: {from: -9, to: 9}, duration: 140, yoyo: true, repeat: 2,
                onComplete: function() {
                  sp.setAngle(0);
                }});
            }
          }
        };
        // The creature sniffs what can be touched here: a ring of light on each thing of the place that answers (the
        // proofs and the Embrollo's own), one after another, without telling which one (the blind player of the second
        // whole path did not know what could be touched). Not on the roof of the Torre: its stones are buttons.
        var sniffed = false;
        var sniffAll = function() {
          if (intruder || P.stones || !S || !S.add) {
            return;
          }
          if (S.pet && T.cast && T.cast.act) {
            T.cast.act(S.pet, 'sniff');
          }
          // Only the proofs still to show: never the Embrollo's own thing, nor what was already shown.
          var open = claims.filter(function(c) {
            return !page.cut[c.id];
          }).map(function(c) {
            return c.proof;
          });
          Object.keys(zones).filter(function(k) {
            return k !== decoy && open.indexOf(k) >= 0;
          }).forEach(function(k, i) {
            var z = zones[k];
            later(function() {
              // The place may have gone meanwhile (to the list, or left): then nothing is drawn.
              if (gone || !S || !S.add || !S.sys || !S.sys.displayList) {
                return;
              }
              var ring = S.add.circle(z[0], z[1], z[2] || 60).setStrokeStyle(5, 0xffe27a, 0.95)
                .setFillStyle(0xffe27a, 0.1).setDepth(2000);
              S.sparks.explode(moment.still ? 2 : 6, z[0], z[1]);
              S.tweens.add({targets: ring, alpha: 0, scale: moment.still ? 1 : 1.25, delay: moment.still ? 1200 : 1400,
                duration: moment.still ? 1 : 900, onComplete: function() {
                  ring.destroy();
                }});
            }, moment.still ? 0 : i * 260);
          });
          sound('sniff', 'tap');
        };
        var nextClaim = function() {
          if (cutCount() >= claims.length) {
            finish(true);
            return;
          }
          if (!page.order) {
            page.order = claims.map(function(c) {
              return c.id;
            });
            for (var a = page.order.length - 1; a > 0; a--) {
              var b = Math.floor(Math.random() * (a + 1));
              var tmp = page.order[a];
              page.order[a] = page.order[b];
              page.order[b] = tmp;
            }
          }
          // «Ver como lista» asks for the same lie next (it went in the order of the mission: the blind player of the
          // fourth whole path was asked for the larva here and for the flowers there).
          run.duelOrder = run.duelOrder || {};
          run.duelOrder[id] = page.order.slice();
          var cid = page.order.filter(function(c) {
            return !page.cut[c];
          })[0];
          claim = claims.filter(function(c) {
            return c.id === cid;
          })[0];
          state.phase = 'busy';
          gesture('laugh');
          helped = false;
          showLie(claim);
          if (intruder) {
            showcase(claim);
            return;
          }
          // The proofs answer from the moment the lie is said; its thread crawls when it has been said.
          state.phase = 'explore';
          speak(claim.say, function() {
            if (state.phase !== 'explore' || !claim) {
              return;
            }
            crawlFrom();
            // The creature sniffs the proofs still to show: the first time, and in the rematch for each lie (it used to
            // go to the right one with a hand: the rematch gave the answer away).
            if (!sniffed || rematch) {
              sniffed = true;
              sniffAll();
            }
          });
        };
        // In the rematch, after a wrong touch: then the right proof is shown (a help after trying, not before).
        var helped = false;
        var helpAfterMiss = function() {
          if (!rematch || helped || !claim) {
            return;
          }
          helped = true;
          if (intruder) {
            if (look) {
              look.shine(claim.opened ? claim.proof : undefined);
            }
            return;
          }
          var z = zones[claim.proof];
          if (z && S.handAt) {
            S.handAt(z[0], z[1], 3000);
          }
        };
        var late = function() {
          if (!claim) {
            return;
          }
          run.events.push({n: id, claim: claim.id, touch: '', late: 1});
          tie('late');
        };
        var tie = function(cause) {
          stopCrawl();
          drop();
          state.phase = 'busy';
          var again = function() {
            if (look) {
              look.again();
              look.hold(false);
            }
            state.phase = 'explore';
            crawlFrom();
          };
          if (rematch) {
            // In the rematch it only laughs, and crawls again; then the right one is shown.
            gesture('laugh');
            helpAfterMiss();
            later(again, 900);
            return;
          }
          if (!warned) {
            // The first one is a warning, for everyone, and it says why (the blind player of the second whole path got
            // a knot for a thing he did not know was the Embrollo's); then the creature sniffs what can be touched.
            warned = true;
            gesture('laugh');
            var why = t('app_adventure_duel_why_' + (cause || 'decoy'));
            say('druida-mayor', why.charAt(0) === '[' ? '' : why, function() {
              sniffAll();
              later(again, 300);
            });
            return;
          }
          tied++;
          page.knots++;
          knotOn();
          proofGoal();
          speak(own('knot', lines.knot), function() {
            if (tied >= lose) {
              finish(false);
            } else {
              again();
            }
          });
        };
        // El impostor: the showcase of the claim at the front, its intruder and its two lenses.
        var look = null;
        var nudging = 0;
        var nudge = function() {
          clearTimeout(nudging);
          if (!moment.still || !look) {
            return;
          }
          // The thread waits with less movement: if nothing is touched, the druid says it again in other words.
          nudging = setTimeout(function() {
            if (state.phase === 'explore' && look) {
              speak(claim.opened ? lines.trait : lines.again);
            }
          }, 16000);
        };
        var showcase = function(c) {
          var it = cases[c.id] || {};
          var picked = {};
          c.opened = false;
          var lenses = [{key: c.lie, drawing: (it.lie || {}).drawing, word: (it.lie || {}).word, text: (it.lie || {}).text},
            {key: c.proof, drawing: (it.proof || {}).drawing, word: (it.proof || {}).word, text: (it.proof || {}).text}];
          if (Math.random() < 0.5) {
            // The trait is not always on the same side.
            lenses.reverse();
          }
          look = T.intruder.open({host: moment.layer.querySelector('.stage-ui'), canvas: S.game.canvas,
            camera: S.cameras.main, still: moment.still, label: c.say ? c.say[1] : '', showcase: it.showcase || {},
            plates: it.plates || [], intruder: c.intruder, lifted: it.lifted, answer: it.answer, lenses: lenses,
            onpick: function(being) {
              if (state.phase !== 'explore' || c.opened) {
                return;
              }
              S.last = S.time.now;
              if (being !== c.intruder) {
                // One of the family: it trembles, and nothing more (said to the server once).
                if (!picked[being]) {
                  picked[being] = true;
                  run.events.push({n: id, claim: c.id, pick: being});
                }
                look.tremble(being);
                sound('wrong', 'tap');
                var plate = (it.plates || []).filter(function(pl) {
                  return pl.being === being;
                })[0] || {};
                var fam = t('app_adventure_duel_family', plate.name || being);
                if (fam.charAt(0) !== '[') {
                  say('druida-mayor', fam);
                }
                helpAfterMiss();
                nudge();
                return;
              }
              run.events.push({n: id, claim: c.id, pick: being});
              c.opened = true;
              sound('look', 'chime');
              look.lift();
              // In the rematch the right lens shines only after a miss (helpAfterMiss).
              helped = false;
              nudge();
            },
            ontouch: function(key) {
              if (state.phase !== 'explore' || !c.opened) {
                return;
              }
              S.last = S.time.now;
              clearTimeout(nudging);
              run.events.push({n: id, claim: c.id, touch: key});
              look.choose(key);
              look.hold(true);
              if (key !== c.proof) {
                // How it moves: the Embrollo's own lie ties a knot.
                tie('lie');
                return;
              }
              state.phase = 'busy';
              hideLie();
              page.cut[c.id] = true;
              var first = cutCount() === 1;
              var shown = look.answer();
              whip(function() {
                showThreads();
                proofGoal();
                S.cheer(false);
                speak(first ? own('hit', lines.hit) : own('hitagain', lines.hit_again), function() {
                  shown.then(function() {
                    return look ? look.close() : null;
                  }).then(function() {
                    look = null;
                    later(nextClaim, 400);
                  });
                });
              });
            }});
          if (rematch) {
            // The creature looks closer; the intruder shines only after a miss (the rematch gave it away).
            if (S.pet && T.cast && T.cast.act) {
              T.cast.act(S.pet, 'lupa');
            }
          }
          // The plates can be touched from the moment the showcase is in front, while the Embrollo still talks; its
          // thread starts to crawl when it has said its lie.
          state.phase = 'explore';
          later(function() {
            speak(c.say, function() {
              if (look && !page.cut[c.id]) {
                crawlFrom();
                nudge();
              }
            });
          }, 500);
        };
        S.onTouchAt = intruder ? null : function(x, y) {
          if (state.phase !== 'explore' || !claim) {
            return;
          }
          var k = zoneAt(x, y);
          if (!k) {
            whyNothing(x, y);
            return;
          }
          S.last = S.time.now;
          if (k === claim.proof) {
            state.phase = 'busy';
            hideLie();
            run.events.push({n: id, claim: claim.id, touch: k});
            page.cut[claim.id] = true;
            var first = cutCount() === 1;
            var what = (claims.filter(function(c) {
              return c.id === claim.id;
            })[0] || {}).shows;
            whip(function() {
              showThreads();
              proofGoal();
              if (shows[what]) {
                shows[what](claim);
              }
              S.cheer(false);
              speak(first ? own('hit', lines.hit) : own('hitagain', lines.hit_again), function() {
                later(nextClaim, 600);
              });
            });
            return;
          }
          if (k === decoy) {
            run.events.push({n: id, claim: claim.id, touch: k});
            tie('decoy');
            return;
          }
          run.events.push({n: id, claim: claim.id, touch: k});
          trembled(k);
          whyNot(k, x, y);
          helpAfterMiss();
        };
        // The stones of the verbs as buttons of the page (CL.verbos), over their places on the roof wherever the camera
        // is: a touch is the touch of its zone; the right one glows, another trembles; quiet while the Embrollo speaks;
        // in the rematch the right one shines.
        var verbs = null;
        var verbTick = 0;
        if (P.stones && window.CL && window.CL.verbos && !intruder) {
          var list = Object.keys(P.stones).map(function(k) {
            var st = P.stones[k];
            return {id: k, signo: String(st.sign || '').replace(/^ui\.verbo\./, ''), nombre: st.name || k, at: st.at};
          });
          verbs = window.CL.verbos(moment.layer, {piedras: list, titulo: how.goal || '', dibujo: function(k) {
            return (P.stones[k] || {}).key ? T.artUrl([P.stones[k].key]) || '' : '';
          }, alTocar: function(k) {
            var z = zones[k];
            if (!z || !S.onTouchAt) {
              return;
            }
            var before = cutCount();
            S.onTouchAt(z[0], z[1]);
            if (verbs) {
              verbs.marca(k, cutCount() > before ? 'bien' : 'mal');
            }
          }});
          var placeVerbs = function() {
            // The place may be gone a moment before this tick (the blind player saw the error sixteen times).
            if (!verbs || !S.game || !S.game.canvas || !S.cameras || !S.cameras.main || !S.cameras.main.worldView) {
              return;
            }
            var cam = S.cameras.main;
            var r = S.game.canvas.getBoundingClientRect();
            var lr = moment.layer.getBoundingClientRect();
            var kk = r.width / S.game.canvas.width;
            verbs.coloca(function(x, y) {
              return [r.left - lr.left + (x - cam.worldView.x) * cam.zoom * kk,
                r.top - lr.top + (y - cam.worldView.y) * cam.zoom * kk, cam.zoom * kk];
            });
            verbs.activa(state.phase === 'explore');
            if (rematch && claim && helped) {
              verbs.brilla(claim.proof);
            }
          };
          placeVerbs();
          verbTick = setInterval(placeVerbs, 400);
        }
        var finish = function(won) {
          stopCrawl();
          clearInterval(verbTick);
          if (lieCard) {
            lieCard.remove();
            lieCard = null;
          }
          if (verbs) {
            verbs.quita();
            verbs = null;
          }
          drop();
          clearTimeout(nudging);
          if (look) {
            look.close();
            look = null;
          }
          state.phase = 'busy';
          S.onTouchAt = null;
          S.mode = null;
          S.camFocus = null;
          timers.forEach(clearTimeout);
          var done = function(next) {
            moment.layer.classList.remove('decir-arriba');
            go(next);
          };
          if (S.pet) {
            S.pet.mode = 'follow';
          }
          var knots = won && rematch ? 0 : page.knots;
          S.tally = {text: t('app_adventure_tally_proof', {lies: cutCount(), knots: knots ? t(knots === 1 ?
            'app_adventure_tally_knot' : 'app_adventure_tally_knots', knots) : t('app_adventure_tally_noknots')}),
          dots: cutCount(), knot: knots > 0};
          if (won) {
            if (T.fx && T.fx.confetti) {
              T.fx.confetti();
            }
            if (won && rematch) {
              L.knots.forEach(function(im) {
                S.tweens.add({targets: im, alpha: 0, duration: 500});
              });
            }
            if (emb) {
              gesture('flee', true);
              S.tweens.add({targets: emb, x: -200, y: emb.y + 80, duration: moment.still ? 1 : 1800, ease: 'Cubic.easeIn'});
            }
            S.cheer(true);
            speak(lines.won, function() {
              done(n.won || n.next);
            });
          } else {
            gesture('laugh');
            speak(lines.lost, function() {
              done(n.lost || n.next);
            });
          }
        };
        S.mode = {kind: 'proof'};
        // The bank in sight, not the hero, and on a narrow screen its left part: the three proofs (the moss on its rock,
        // the pot, the stake on the other bank) and the lantern are all there; what is said goes up.
        S.camFocus = frame();
        moment.layer.classList.add('decir-arriba');
        state.phase = 'busy';
        proofGoal();
        var begin = function() {
          speak(lines.start, function() {
            speak(!rematch && lines.clue ? lines.clue[role] : null, function() {
              later(nextClaim, 300);
            });
          });
        };
        if (intruder && T.intruder) {
          T.intruder.load().then(begin);
        } else {
          begin();
        }
      };

      var duel = function(id, n, how, run, go) {
        var rematch = !!n.of;
        var base = rematch ? sc.nodes[n.of] : n;
        if (base.proof) {
          proof(id, n, how, run, go);
          return;
        }
        var lines = n.say || {};
        var all = (base.lines || []).slice();
        var lies = all.filter(function(l) {
          return l.lie;
        }).length;
        var lose = rematch ? Infinity : base.lose || 2;
        // What the first duel left: in the rematch, the page keeps it.
        var page = S.duelPage || (S.duelPage = {touched: {}, threads: 0, knots: 0, order: null});
        var tied = 0;
        var warned = false;
        var speak = function(pair, end) {
          if (!pair || !pair[1]) {
            if (end) {
              end();
            }
            return;
          }
          say(pair[0] === 'heroe' ? 'hero' : pair[0], pair[1], end);
        };
        var chain = function(list, end) {
          list = (list || []).slice();
          var next = function() {
            var l = list.shift();
            if (!l) {
              if (end) {
                end();
              }
              return;
            }
            speak(l, function() {
              setTimeout(next, 200);
            });
          };
          next();
        };
        // The Embrollo, at the foot of the lantern.
        var lamp = (how.lantern || {}).farol || [W - 270, 430];
        var foot = (how.lantern || {}).pie_del_poste || [lamp[0] + 60, lamp[1] + 120];
        var emb = S.figures && S.figures.embrollo;
        var puppet = !emb && S.embrolloRig ? T.puppet.make(S, 'puppet.embrollo', moment.still) : null;
        if (puppet) {
          // In live 3D (or its sheets): it rolls down the path to the foot of the lantern.
          var start = how.path || [lamp[0] - 110, lamp[1]];
          emb = {x: start[0], y: start[1], sprite: puppet.container, puppet: puppet, shadow: S.add.ellipse(0, 0, 10, 10,
            0x0b1a10, 0.32), base: 170 / (puppet.container.height || 896), walk: 0, moving: false, facing: -1, lift: 0,
            tilt: 0, pose: null};
          S.figures = S.figures || {};
          S.figures.embrollo = emb;
          puppet.play('roll', true);
          S.tweens.add({targets: emb, x: foot[0] - 150, y: foot[1] + 30, duration: moment.still ? 1 : 1600,
            ease: 'Cubic.easeOut', onComplete: function() {
              // It brings out the druid's notebook and reads it, where its model holds one.
              if (puppet.show && puppet.play('lee', true)) {
                puppet.show('cuaderno');
                emb.pose = 'lee';
              } else {
                puppet.play('idle', true);
              }
            }});
        }
        if (!emb && S.textures.exists('figure.embrollo')) {
          var from = how.path || [lamp[0] - 110, lamp[1]];
          var sprite = S.add.image(from[0], from[1], 'figure.embrollo').setOrigin(0.5, 0.92).setDepth(foot[1]);
          sprite.setScale(150 / (sprite.height || 150));
          emb = {x: from[0], y: from[1], sprite: sprite, base: sprite.scale};
          S.figures = S.figures || {};
          S.figures.embrollo = emb;
          S.tweens.add({targets: sprite, x: foot[0] - 150, y: foot[1] + 30, angle: 360, duration: moment.still ? 1 : 1600,
            ease: 'Cubic.easeOut', onComplete: function() {
              sprite.setAngle(0);
            }});
        }
        var gesture = function(name, loop) {
          return !!(emb && emb.puppet && emb.puppet.play && emb.puppet.play(name, loop));
        };
        // A band torn off with each lie caught; then it is half undone, then frayed.
        var torn = function() {
          if (!emb || !emb.puppet) {
            return false;
          }
          gesture('lose.' + (2 * page.threads - 1));
          setTimeout(function() {
            if (emb.puppet.state) {
              emb.puppet.state(page.threads >= 2 ? 'deshilachado' : 'a-medias');
            }
            gesture(emb.pose || 'idle', true);
          }, moment.still ? 0 : 1700);
          return true;
        };
        var shrink = function() {
          if (torn()) {
            return;
          }
          if (emb && !moment.still) {
            emb.base *= 0.86;
            S.tweens.add({targets: emb.sprite, scale: emb.base, duration: 400, ease: 'Back.easeIn'});
            S.dust.explode(8, emb.sprite.x, emb.sprite.y - 40);
          }
        };
        var knotLamp = function() {
          // The knot of wool over the lantern, each one a little lower; where the pack has none, a ring.
          var w = 70 + 8 * page.knots;
          var at = [lamp[0], lamp[1] + 40 + 10 * page.knots];
          var tied = S.fxPlay('nudo', at[0], at[1], w, {part: 'aparece', keep: true, depth: 4300});
          if (tied) {
            tied.once('animationcomplete', function() {
              if (tied.active) {
                S.fxPlay('nudo', at[0], at[1], w, {part: 'queda', loop: true, sprite: tied});
              }
            });
            (S.lampKnots = S.lampKnots || []).push(tied);
            return;
          }
          var g = S.add.graphics().setDepth(4300);
          g.lineStyle(5, 0xa98bff, 1);
          g.strokeCircle(lamp[0], lamp[1] + 6 * page.knots, 26 + 4 * page.knots);
          (S.lampKnots = S.lampKnots || []).push(g);
        };
        // The page of the notebook, over the place.
        var box = moment.layer.querySelector('.duel-page');
        if (!box) {
          box = document.createElement('div');
          box.className = 'duel-page';
          box.innerHTML = '<p class="duel-title">' + esc(t('app_adventure_duel_page')) + '</p><div class="duel-lines"></div>';
          moment.layer.querySelector('.stage-ui').appendChild(box);
        }
        var list = box.querySelector('.duel-lines');
        if (!page.order) {
          page.order = all.slice();
          if (base.shuffle) {
            for (var i = page.order.length - 1; i > 0; i--) {
              var j = Math.floor(Math.random() * (i + 1));
              var tmp = page.order[i];
              page.order[i] = page.order[j];
              page.order[j] = tmp;
            }
          }
        }
        var mark = function(l, el) {
          var said = tx(l.text[1]);
          if (page.touched[l.id] === 'lie') {
            var crossed = esc(said);
            (l.changed || []).forEach(function(c) {
              crossed = crossed.split(esc(c)).join('<s>' + esc(c) + '</s>');
            });
            el.innerHTML = '<span class="duel-said">' + crossed + '</span><span class="duel-good">' +
              esc(tx((l.truth || [])[1] || '')) + '</span>';
            el.disabled = true;
            el.className = 'duel-line lie';
          } else if (page.touched[l.id] === 'truth') {
            el.textContent = said;
            el.disabled = true;
            el.className = 'duel-line firm';
          }
        };
        var lineEl = function(l) {
          var el = list.querySelector('[data-line="' + l.id + '"]');
          if (!el) {
            el = document.createElement('button');
            el.type = 'button';
            el.className = 'duel-line';
            el.dataset.line = l.id;
            el.textContent = tx(l.text[1]);
            list.appendChild(el);
          }
          // Each line answers the duel played now: in the rematch, the same page goes on with its own node.
          el.onclick = function() {
            if (state.phase === 'explore' && !page.touched[l.id]) {
              touch(l, el);
            }
          };
          mark(l, el);
          return el;
        };
        var ribbon = function() {
          var dots = [];
          for (var k = 0; k < lies; k++) {
            dots.push(k >= page.threads);
          }
          goal(how.goal || n.goal, dots, ribbonMarks('duel', {threads: lies, left: lies - page.threads, knots: Math.min(page.knots,
            lose === Infinity ? page.knots : lose), of: lose === Infinity ? base.lose || 2 : lose}));
        };
        var finish = function(won) {
          state.phase = 'busy';
          S.mode = null;
          // What the end counts, in the ribbon: the lies caught and the knots it cost (a rematch won takes them away).
          var tied = won && rematch ? 0 : page.knots;
          S.tally = {text: t('app_adventure_tally_duel', {lies: page.threads, knots: tied ? t(tied === 1 ?
            'app_adventure_tally_knot' : 'app_adventure_tally_knots', tied) : t('app_adventure_tally_noknots')}),
          dots: page.threads};
          if (won) {
            box.remove();
            // The Embrollo is beaten: a party, a short one.
            if (T.fx && T.fx.confetti) {
              T.fx.confetti();
            }
            if (emb) {
              // Off up the path, frayed, dropping its gems.
              S.sparks.explode(moment.still ? 4 : 20, emb.sprite.x, emb.sprite.y - 30);
              if (emb.puppet) {
                // It lets go of the notebook as it runs.
                emb.pose = null;
                if (emb.puppet.hide) {
                  emb.puppet.hide('cuaderno');
                }
                gesture('flee', true);
                S.tweens.add({targets: emb, x: (how.path || [lamp[0] - 110])[0], y: (how.path || [0, 432])[1] - 40,
                  duration: moment.still ? 1 : 1800, ease: 'Cubic.easeIn', onComplete: function() {
                    emb.sprite.setVisible(false);
                    emb.shadow.setVisible(false);
                  }});
              } else {
                S.tweens.add({targets: emb.sprite, x: (how.path || [lamp[0] - 110])[0], y: -120, alpha: 0.2,
                  duration: moment.still ? 1 : 1800, ease: 'Cubic.easeIn'});
              }
            }
            // The knots of the lantern come loose.
            (S.lampKnots || []).forEach(function(g) {
              if (g.anims && g.active) {
                S.fxPlay('nudo', g.x, g.y, g.displayWidth, {part: 'deshace', sprite: g});
              } else {
                g.destroy();
              }
            });
            S.lampKnots = [];
            S.cheer(true);
            chain(lines.won, function() {
              go(n.won || n.next);
            });
          } else {
            gesture('laugh');
            chain(lines.lost, function() {
              // The lantern lights all the same, with its knots.
              S.sparks.explode(moment.still ? 4 : 16, lamp[0], lamp[1]);
              go(n.lost || n.next);
            });
          }
        };
        var touch = function(l, el) {
          state.phase = 'busy';
          S.last = S.time.now;
          run.events.push({n: id, touch: l.id});
          if (l.lie) {
            page.touched[l.id] = 'lie';
            page.threads++;
            mark(l, el);
            shrink();
            ribbon();
            // The first lies caught have each their line; the last one goes straight to its flight (say.won), with
            // no line of its own repeated.
            var said = lines.lie || [];
            speak(page.threads >= lies ? null : said[Math.min(page.threads, said.length) - 1], function() {
              speak(l.truth, function() {
                if (page.threads >= lies) {
                  finish(true);
                } else {
                  state.phase = 'explore';
                }
              });
            });
            return;
          }
          page.touched[l.id] = 'truth';
          mark(l, el);
          if (rematch || (data.aided && !warned)) {
            // In the rematch it only laughs; with the aids, the first true line touched is a warning.
            warned = true;
            if (!gesture('laugh') && emb) {
              S.hop(emb);
            }
            speak(rematch ? null : lines.aided || (lines.truth || [])[1], function() {
              state.phase = 'explore';
            });
            return;
          }
          tied++;
          page.knots++;
          ribbon();
          // It throws a thread to the lantern, and there is the knot.
          gesture('throw');
          knotLamp();
          chain(lines.truth, function() {
            if (tied >= lose) {
              finish(false);
            } else {
              state.phase = 'explore';
            }
          });
        };
        // The Embrollo reads what is left of the page, line by line; in the rematch, the creature smells who it names.
        var read = function(end) {
          var pending = page.order.filter(function(l) {
            return !page.touched[l.id];
          });
          page.order.forEach(function(l) {
            if (page.touched[l.id]) {
              lineEl(l);
            }
          });
          var next = function() {
            var l = pending.shift();
            if (!l) {
              end();
              return;
            }
            lineEl(l);
            speak(l.text, function() {
              var sniff = rematch && l.rematch && l.rematch.sniff;
              if (sniff && S.beings[sniff]) {
                S.pet.mode = 'lead';
                S.pet.goal = {x: S.beings[sniff].x - 50, y: S.beings[sniff].y + 10};
                S.hop(S.pet);
              }
              setTimeout(next, 250);
            });
          };
          next();
        };
        S.mode = {kind: 'duel'};
        verbButton(false);
        state.phase = 'busy';
        ribbon();
        chain(lines.start, function() {
          read(function() {
            speak(rematch ? null : lines.waiting, function() {
              state.phase = 'explore';
              S.last = S.time.now;
            });
          });
        });
      };

      /* ---------- Which way ---------- */

      /**
       * A choice played as a way to take: each option, a light on the water where it goes; the hero points one.
       *
       * @param {string} id
       * @param {Object} n
       * @param {Object} how
       * @param {Object} run
       * @param {Function} go
       */
      var route = function(id, n, how, run, go) {
        var ways = n.options.filter(function(op) {
          return how.ways && how.ways[op.id] && o.has(op.requires);
        });
        state.phase = 'busy';
        goal(how.goal || n.prompt);
        say(q.speaker.who, how.say || n.prompt, function() {
          S.showWays(ways.map(function(op) {
            return {id: op.id, at: how.ways[op.id].at, label: tx(how.ways[op.id].label || op.label)};
          }), function(way) {
            var op = ways.filter(function(x) {
              return x.id === way;
            })[0];
            run.events.push({n: id, pick: [way]});
            (op.effects || []).forEach(function(e) {
              if (e.flag && run.flags.indexOf(e.flag) < 0) {
                run.flags.push(e.flag);
              }
            });
            S.way = how.ways[way];
            S.wayLine = (how.lines || {})[way] || '';
            go(op.next || n.next);
          });
        });
      };

      /* ---------- The end ---------- */

      /**
       * The end in a place without a boat: who speaks says how it went, there, and the place goes.
       *
       * @param {string} id
       * @param {Object} n The ending.
       */
      var land = function(id, n) {
        if (!pending) {
          return;
        }
        state.phase = 'busy';
        verbButton(false);
        var list = moment && moment.layer.querySelector('[data-stage-list]');
        if (list) {
          list.hidden = true;
        }
        var line = (q.nodes[id] || {}).say;
        S.cheer(n.outcome === 'success');
        // A tally stays in sight its moment, and a little more, before the place goes.
        var shownAt = Date.now();
        var hold = S.tally && !moment.still ? 4200 : 0;
        if (S.tally) {
          // The end told in the place itself: the ribbon grows a moment with what was done, then stays.
          var dots = '';
          for (var i = 0; i < (S.tally.dots || 0); i++) {
            dots += '<i class="on"></i>';
          }
          moment.hud('<span class="adventure-goal adventure-tally"><span class="stage-prints">' + dots + '</span><b>' +
            esc(S.tally.text) + '</b></span>');
          var grown = moment.layer.querySelector('.adventure-tally');
          setTimeout(function() {
            if (grown) {
              grown.classList.add('settled');
            }
          }, moment.still ? 0 : 2600);
        }
        say(q.speaker.who, line || '', function() {
          setTimeout(function() {
            if (!moment) {
              return;
            }
            S.cameras.main.fadeOut(moment.still ? 1 : 700, 15, 33, 49);
            setTimeout(function() {
              var done = pending;
              pending = null;
              player.close();
              if (done) {
                // Told here: by a line of who lives here, by the tally of the ribbon (the climb), or by a game played
                // over the place that told it already (`told`: «Hoja a hoja»).
                done(!!line || !!S.tally || !!(q.nodes[id] || {}).told, q.arrive || '');
              }
            }, moment.still ? 10 : 750);
          }, Math.max(0, hold - (Date.now() - shownAt)));
        });
      };

      var sail = function(id, n) {
        if (!pending) {
          // Closed before it could sail: the ending was already kept.
          return;
        }
        state.phase = 'busy';
        verbButton(false);
        goal('');
        // On the way, the list would start the scene again: only the ✕, which goes straight to the ending.
        var list = moment && moment.layer.querySelector('[data-stage-list]');
        if (list) {
          list.hidden = true;
        }
        var line = (q.nodes[id] || {}).say;
        S.embark(function() {
          if (S.wayLine) {
            say(q.speaker.who, S.wayLine);
          }
          // Who went first where they did not belong complains all the way (the ending says how it went).
          S.grumble(n.outcome !== 'success');
          S.depart(function() {
            say(q.speaker.who, line || '', function() {
              S.cameras.main.fadeOut(moment.still ? 1 : 700, 15, 33, 49);
              setTimeout(function() {
                var done = pending;
                pending = null;
                player.close();
                // Where it ended up: the painting the ending is told in.
                if (done) {
                  done(!!line, q.arrive || '');
                }
              }, moment.still ? 10 : 750);
            });
          });
        });
      };

      ready = new Promise(function(resolve, reject) {
        T.stage.open({
          title: tx(q.title || sc.title),
          onlist: function() {
            ended = true;
            gone = true;
            if (T.fx) {
              T.fx.hush();
            }
            if (pending) {
              // On the way the list is not offered; if it came anyway, the ending is kept, as with the ✕.
              var done = pending;
              pending = null;
              done(false, q.arrive || '');
              return;
            }
            if (o.onlist) {
              o.onlist();
            }
          },
          // The ✕ or Escape: while the boat sails, straight to the ending; before the end, the scene asks first.
          onleave: function(close) {
            if (ended || !o.onleave) {
              close();
              return;
            }
            o.onleave(close);
          },
          onclose: function() {
            gone = true;
            if (T.fx) {
              T.fx.hush();
              T.fx.moment('');
              T.fx.figureSays = null;
            }
            if (pending) {
              // Closed on the way: the ending is kept now, without the crossing (and told in the page).
              var done = pending;
              pending = null;
              done(false, q.arrive || '');
              return;
            }
            if (!ended && o.onclose) {
              ended = true;
              o.onclose();
            }
          },
          scene: {
            preload: function() {
              var L = this;
              var key = 'scene.' + q.place;
              L.load.image('bg', T.artUrl([key + '.empty', key]));
              // The layers of the painting shown now, and those a game of this scene may show when it is won.
              layersFor(data.flags || []).concat(layersFor((data.flags || []).concat(wonFlags()))).forEach(function(k) {
                if (T.artUrl([k]) && !L.textures.exists('layer:' + k)) {
                  L.load.image('layer:' + k, T.artUrl([k]));
                }
              });
              L.loose = !!(T.artUrl([key + '.empty']) && T.artUrl([key + '.barge']) && T.artUrl([key + '.barge.front']));
              if (L.loose) {
                L.load.image('barge', T.artUrl([key + '.barge']));
                L.load.image('barge.front', T.artUrl([key + '.barge.front']));
                if (T.artUrl([key + '.dock'])) {
                  L.load.image('dock', T.artUrl([key + '.dock']));
                }
              }
              // The model the place gives to the hero of each role and figure (the climb), where there is one.
              var given = ((q.heroModels || {})[c.role] || '').replace('{form}', c.nameform === 'f' ? 'f' : 'm');
              L.cast = T.cast.load(L, c, undefined, given || undefined);
              // Who lives here: their puppet or model, if the pack brings it; else their figure.
              var rig = T.puppet ? T.puppet.find('figure.' + q.speaker.who, 'speaker') : null;
              L.speakerRig = rig;
              if (rig) {
                T.puppet.load(L, 'puppet.speaker', rig);
              } else if (T.artUrl(['figure.' + q.speaker.who])) {
                L.load.image('speaker', T.artUrl(['figure.' + q.speaker.who]));
              }
              // The things of the scene that are looked at, carried and placed.
              Object.keys(q.nodes).forEach(function(nid) {
                var how = q.nodes[nid];
                var node = sc.nodes[nid] || {};
                (node.items || []).forEach(function(it) {
                  var url = T.artUrl([].concat((how.pictures || {})[it.id] || [], it.art || [], data.pictures[it.id] || [],
                    'being.' + it.id, 'thing.' + it.id));
                  if (url && !L.textures.exists('being.' + it.id)) {
                    L.load.image('being.' + it.id, url);
                  }
                  // The drawings of its trick (the Nest with destinations).
                  [(it.trick || {}).art, (it.trick || {}).before].forEach(function(key) {
                    if (key && T.artUrl([key]) && !L.textures.exists(key)) {
                      L.load.image(key, T.artUrl([key]));
                    }
                  });
                });
                // The things of each round of a rescue.
                (node.rounds || []).forEach(function(r) {
                  (r.things || []).forEach(function(th) {
                    var pic = th.art ? T.artUrl([th.art]) : '';
                    if (pic && !L.textures.exists('being.' + th.id)) {
                      L.load.image('being.' + th.id, pic);
                    }
                  });
                });
                // The trails of a search, closed and opened, and the bushes it hides in, each in its layer.
                if (node.type === 'hunt') {
                  var keys = [how.closed].concat((node.clues || []).map(function(cl) {
                    return cl.art;
                  }), Object.keys(how.bushes || {}).map(function(k) {
                    return (how.bushes[k].layer || {}).key;
                  }));
                  keys.forEach(function(key) {
                    if (key && T.artUrl([key]) && !L.textures.exists(key)) {
                      L.load.image(key, T.artUrl([key]));
                    }
                  });
                }
                // Other pictures a play asks for by key (the nest of the energy: its layers, the leaf that pours, the
                // blanket of leaves; the bank of the duel of proofs: its threads, knots and the pot): texture => art key.
                Object.keys(how.load || {}).forEach(function(key) {
                  var pic = T.artUrl([].concat(how.load[key]));
                  if (pic && !L.textures.exists(key)) {
                    L.load.image(key, pic);
                  }
                });
                // The sheets of frames of the beings of a play (the duel of the Bosque: its beetles, cicadas, moths and
                // the bat): first what each says of itself (anim.<key>: the size of its frame), then its picture.
                (how.sheets || []).forEach(function(key) {
                  var meta = T.artUrl(['anim.' + key]);
                  var pic = T.artUrl([key]);
                  if (!meta || !pic || L.cache.json.exists('anim.' + key)) {
                    return;
                  }
                  L.load.once('filecomplete-json-anim.' + key, function(k, type, data) {
                    if (data && data.frame) {
                      L.load.spritesheet(key, pic, {frameWidth: data.frame[0], frameHeight: data.frame[1]});
                    }
                  });
                  L.load.json('anim.' + key, meta);
                });
                // The hummingbird of «Sin parar», coming back to the post before its game: its sheet and its clips.
                if (q.nodes[nid] && q.nodes[nid].play === 'hummingbird' && T.artUrl(['spr.colibri']) &&
                    T.artUrl(['anim.spr.colibri']) && !L.textures.exists('spr.colibri')) {
                  L.load.spritesheet('spr.colibri', T.artUrl(['spr.colibri']), {frameWidth: 320, frameHeight: 224});
                  L.load.json('anim.spr.colibri', T.artUrl(['anim.spr.colibri']));
                }
                // Who hides in a search comes out at the end.
                if (node.type === 'hunt' && node.answer) {
                  var found = T.artUrl([].concat(node.art || [], 'being.' + node.answer));
                  if (found && !L.textures.exists('being.' + node.answer)) {
                    L.load.image('being.' + node.answer, found);
                  }
                }
              });
              // The seed of the student, where a nest wakes it.
              var nests = Object.keys(q.nodes).some(function(nid) {
                return q.nodes[nid].play === 'nest';
              });
              // Which seed: the one of the sample, or another the nest names (the acorn of the Claro).
              var seedId = 'creature.seed';
              Object.keys(q.nodes).forEach(function(nid) {
                if (q.nodes[nid].play === 'nest' && q.nodes[nid].seedModel) {
                  seedId = q.nodes[nid].seedModel;
                }
              });
              var seedPic = T.artUrl([seedId, 'creature.seed']);
              if (nests && seedPic) {
                L.load.image('seed', seedPic);
              }
              // The seed in live 3D, where the packs bring it: it beats, shivers, leans and opens.
              var seedRig = nests && T.puppet ? T.puppet.find(seedId, 'creature') : null;
              L.seedRig = seedRig;
              if (seedRig) {
                T.puppet.load(L, 'puppet.seed', seedRig);
              }
              // The sheets of frames of the plays of the place (anim.fx.<name> and its picture fx.<name>): first what
              // each says of itself, then its picture cut in frames of that size.
              var fxs = [];
              Object.keys(q.nodes).forEach(function(nid) {
                fxs = fxs.concat(FX[q.nodes[nid].play] || []);
              });
              fxs.forEach(function(name) {
                var meta = T.artUrl(['anim.fx.' + name]);
                var pic = T.artUrl(['fx.' + name]);
                if (!meta || !pic || L.cache.json.exists('anim.fx.' + name)) {
                  return;
                }
                L.load.once('filecomplete-json-anim.fx.' + name, function(key, type, data) {
                  if (data && data.frame) {
                    L.load.spritesheet('fx.' + name, pic, {frameWidth: data.frame[0], frameHeight: data.frame[1]});
                  }
                });
                L.load.json('anim.fx.' + name, meta);
              });
              // The Embrollo, where it comes to duel.
              var duels = Object.keys(q.nodes).some(function(nid) {
                return q.nodes[nid].play === 'duel';
              });
              // Its model in live 3D or its sheets, where the packs bring them; else its drawing.
              var embRig = duels && T.puppet ? T.puppet.find('figure.embrollo', 'speaker') : null;
              L.embrolloRig = embRig;
              if (embRig) {
                T.puppet.load(L, 'puppet.embrollo', embRig);
              }
              if (duels && T.artUrl(['figure.embrollo'])) {
                L.load.image('figure.embrollo', T.artUrl(['figure.embrollo']));
              }
              if (T.artUrl(['critter.firefly'])) {
                L.load.image('firefly', T.artUrl(['critter.firefly']));
              }
              if (T.fx) {
                // What will be said here, ahead.
                T.fx.ambient(T.fx.place(q.ambient || q.place), q.ambient || q.place);
              }
            },
            create: function() {
              S = this;
              moment = S.stage;
              try {
                build(S, resolve);
              } catch (e) {
                reject(e);
              }
            },
            update: function(time, delta) {
              if (S && S.upCheck) {
                S.upCheck(time);
              }
              if (S && S.tick) {
                S.tick(time, delta);
              }
            }
          }
        }).catch(reject);
      });

      /**
       * The place, once loaded: the painting, the boat, who lives there, the hero, the creature and the beings.
       *
       * @param {Object} S The scene of the engine.
       * @param {Function} resolve
       */
      var build = function(S, resolve) {
        var still = moment.still;
        T.cast.textures(S);
        S.beings = {};
        S.last = 0;
        // The painting fills the place (1440 × 810) whatever size its pack keeps it at (the cellar's is 1376 × 768: it left a
        // dark band on the right); its layers, the same.
        S.add.image(0, 0, 'bg').setOrigin(0).setDepth(0).setDisplaySize(W, H);
        // The layers of the painting that the mission changes (the bridge of the stream, broken or the oak's branch).
        S.layers = {};
        S.placeLayers = function(flags) {
          layersFor(flags).forEach(function(key) {
            if (!S.layers[key] && S.textures.exists('layer:' + key)) {
              S.layers[key] = S.add.image(0, 0, 'layer:' + key).setOrigin(0).setDepth(1).setDisplaySize(W, H);
            }
          });
          Object.keys(S.layers).forEach(function(key) {
            S.layers[key].setVisible(layersFor(flags).indexOf(key) >= 0);
          });
        };
        S.placeLayers(data.flags || []);
        // The boat, loose from the painting, where the place has one: it rocks, takes the passengers inside and sails.
        var boat = q.boat || {};
        var bc = point(boat.center || [W / 2, H / 2]);
        S.boat = q.boat ? S.add.container(bc.x, bc.y).setDepth(boat.depth || 400) : null;
        if (S.loose && S.boat) {
          S.boatBack = S.add.image(-bc.x, -bc.y, 'barge').setOrigin(0);
          S.boatFront = S.add.image(-bc.x, -bc.y, 'barge.front').setOrigin(0);
          // Its shadow on the water, under the hull: it sits on the lake, docked or sailing.
          var sh = boat.shadow || [0, 108, 900, 40];
          var shadow = S.add.ellipse(sh[0], sh[1], sh[2], sh[3], 0x0b1a2a, 0.32);
          S.boat.add([shadow, S.boatBack, S.boatFront]);
          if (S.textures.exists('dock')) {
            S.add.image(0, 0, 'dock').setOrigin(0).setDepth((boat.depth || 400) + 50);
          }
          if (!still) {
            S.rock = S.tweens.add({targets: S.boat, y: bc.y + 2.5, angle: 0.35, duration: 1900, yoyo: true, repeat: -1,
              ease: 'Sine.easeInOut'});
          }
        }
        // The seed, in the nest of the place, where a nest wakes it.
        var nestAt = null;
        var seedTall = 64;
        Object.keys(q.nodes).forEach(function(nid) {
          if (q.nodes[nid].play === 'nest') {
            nestAt = q.nodes[nid].spots.seed;
            seedTall = q.nodes[nid].seedTall || seedTall;
          }
        });
        if (nestAt && S.textures.exists('seed')) {
          S.seed = S.add.image(nestAt[0], nestAt[1] - 8, 'seed').setOrigin(0.5, 0.85).setDepth(nestAt[1] + 5);
          S.seed.setScale(seedTall / (S.seed.height || 64));
          S.seed.base = S.seed.scale;
          var seedPuppet = S.seedRig ? T.puppet.make(S, 'puppet.seed', still) : null;
          if (seedPuppet) {
            // Its model stands where its drawing was (the drawing stays, hidden, for where the effects go).
            S.seed.setVisible(false);
            S.figures = S.figures || {};
            // As tall as its drawing: the model, by the height it is given; its sheets, by their canvas.
            var model3d = T.model && T.model.is(seedPuppet);
            if (model3d) {
              seedPuppet.tall = seedTall;
            }
            S.figures.seed = {x: nestAt[0], y: nestAt[1] - 8, sprite: seedPuppet.container, puppet: seedPuppet,
              shadow: S.add.ellipse(0, 0, 10, 10, 0x0b1a10, 0), base: model3d ? 1 : seedTall /
              (seedPuppet.container.height || 512), walk: 0, moving: false, facing: 1, lift: 0, tilt: 0, pose: null};
            seedPuppet.play('idle', true);
          }
        }
        // The hero and the creature.
        var start = point(q.start);
        if (T.fx) {
          T.fx.figureSays = function(which, ms) {
            T.cast.says(which === 'hero' ? S.hero : S.pet, ms);
          };
        }
        var pet = T.cast.creature(c);
        S.hero = T.cast.actor(S, 'hero', start.x, start.y, q.hero || 250, still);
        T.cast.aura(S, S.hero, c.aura, still);
        S.pet = T.cast.actor(S, 'pet', start.x - 80, start.y + 12, q.pet || 124, still, pet.hue, pet.paint);
        S.pet.mode = 'follow';
        // Who lives here, where they stand.
        var sp = q.speaker;
        var puppet = S.speakerRig ? T.puppet.make(S, 'puppet.speaker', still) : null;
        var sprite = puppet ? puppet.container : S.textures.exists('speaker') ? S.add.image(0, 0, 'speaker')
          .setOrigin(0.5, 860 / 896) : null;
        if (sprite) {
          S.speaker = {x: sp.at[0], y: sp.at[1], sprite: sprite, puppet: puppet, shadow: S.add.ellipse(0, 0, 10, 10,
            0x0b1a10, 0.32), base: (sp.tall || 170) / (sprite.height || 896), walk: 0, moving: false, facing: sp.face || 1,
            lift: 0, tilt: 0, pose: null};
          if (puppet) {
            puppet.play('greet', true);
          }
        }
        // Effects.
        S.dust = S.add.particles(0, 0, 'dot', {lifespan: 520, speed: {min: 8, max: 36}, angle: {min: 200, max: 340},
          scale: {start: 0.45, end: 1.3}, alpha: {start: 0.3, end: 0}, tint: 0xd8c79f, emitting: false});
        S.sparks = S.add.particles(0, 0, 'spark', {lifespan: 800, speed: {min: 60, max: 200}, scale: {start: 0.8, end: 0},
          alpha: {start: 1, end: 0}, tint: [0xfff1bd, 0xffc857, 0x9fe3ff], gravityY: 180, emitting: false}).setDepth(4500);
        S.splash = S.add.particles(0, 0, 'dot', {lifespan: 700, speed: {min: 70, max: 190}, angle: {min: 220, max: 320},
          scale: {start: 0.7, end: 0.1}, alpha: {start: 0.9, end: 0}, tint: [0x9fe3ff, 0xd8f4ff, 0x5fb6e6], gravityY: 420,
          emitting: false}).setDepth(4500);
        S.hearts = S.add.particles(0, 0, 'heart', {lifespan: 1300, speed: {min: 30, max: 90}, angle: {min: 240, max: 300},
          scale: {start: 0.9, end: 0.3}, alpha: {start: 1, end: 0}, tint: [0xe8508f, 0xff8fbf], gravityY: -40,
          emitting: false}).setDepth(4700);
        S.emotes = [];
        /**
         * A sheet of frames played over the place: at a point (its anchor), as wide as asked, once or in a loop, all of
         * it or one of its parts. Without movement, its still frame. It goes when it ends, unless it is kept.
         *
         * @param {string} name
         * @param {number} x
         * @param {number} y
         * @param {number} width
         * @param {Object} [opts] part, loop, keep, depth, sprite (one to play on, instead of a new one).
         * @return {Object|null} The sprite.
         */
        S.fxPlay = function(name, x, y, width, opts) {
          var meta = S.cache.json.get('anim.fx.' + name);
          if (!meta || !S.textures.exists('fx.' + name)) {
            return null;
          }
          opts = opts || {};
          var part = opts.part ? (meta.partes || {})[opts.part] : null;
          var from = part ? part[0] : 0;
          var to = part ? part[1] : (meta.frames || 1) - 1;
          var key = 'fxa.' + name + '.' + (opts.part || 'all') + (opts.loop ? '.loop' : '');
          if (!S.anims.exists(key)) {
            S.anims.create({key: key, frames: S.anims.generateFrameNumbers('fx.' + name, {start: from, end: to}),
              frameRate: meta.fps || 20, repeat: opts.loop ? -1 : 0});
          }
          var sp = opts.sprite || S.add.sprite(x, y, 'fx.' + name, from);
          var anchor = meta.anchor || [0.5, 0.5];
          sp.setOrigin(anchor[0], anchor[1]).setDepth(opts.depth || 4400);
          if (width) {
            sp.setScale(width / meta.frame[0]);
          }
          if (still) {
            sp.setFrame(part ? to : meta.still || 0);
            if (!opts.loop && !opts.keep) {
              S.time.delayedCall(500, function() {
                sp.destroy();
              });
            }
            return sp;
          }
          if (opts.loop && meta.loop_from && !part) {
            // It lights up once, then goes on in a loop from its own frame.
            var rest = 'fxa.' + name + '.from';
            if (!S.anims.exists(rest)) {
              S.anims.create({key: rest, frames: S.anims.generateFrameNumbers('fx.' + name, {start: meta.loop_from,
                end: to}), frameRate: meta.fps || 20, repeat: -1});
            }
            sp.play({key: key, repeat: 0});
            sp.once('animationcomplete', function() {
              sp.play(rest);
            });
            return sp;
          }
          sp.play(key);
          if (!opts.loop && !opts.keep) {
            sp.once('animationcomplete', function() {
              sp.destroy();
            });
          }
          return sp;
        };
        S.keys = S.input.keyboard.createCursorKeys();
        // The camera: the whole place if it fits; if not, it follows what happens, softly.
        S.camAt = {x: W / 2, y: H / 2};
        S.fit = function() {
          var cam = S.cameras.main;
          var w = S.scale.width;
          var h = S.scale.height;
          // Lying, the place fills the screen; standing (a phone), more of it is seen, between what is up and what is
          // said, and the rest of the screen is the colour of the night.
          S.zoom = h > w ? Math.max(w / W * 1.7, h / H * 0.62) : Math.max(w / W, h / H);
          cam.setZoom(S.zoom);
          var tall = h / S.zoom;
          if (tall <= H) {
            cam.setBounds(0, 0, W, H);
            return;
          }
          // Taller than the place: it stands in the middle of what is free, under what is up there (the way out, the
          // list and what is wanted) and over what is said at the bottom, with the night above and below.
          var up = S.upBottom() + 8;
          var said = 100;
          var high = H * S.zoom;
          var at = Math.max(0, Math.min(h - high, up + (h - up - said - high) / 2));
          cam.setBounds(0, -at / S.zoom, W, tall);
        };
        /** Where what is up there ends, in pixels of the layer (its box, not its shape at a given moment). */
        S.upBottom = function() {
          var top = moment && moment.layer.querySelector('.stage-top');
          return top ? top.offsetTop + top.offsetHeight : 0;
        };
        // What is up there changes size (what is wanted comes, takes one row or two, goes): looked at a few times a second,
        // and the place, again in the middle of what is free.
        S.upWas = S.upBottom();
        S.upCheck = function(time) {
          if (time - (S.upAt || 0) < 250) {
            return;
          }
          S.upAt = time;
          var now = S.upBottom();
          if (now !== S.upWas) {
            S.upWas = now;
            S.fit();
          }
        };
        S.cameras.main.setBackgroundColor('#0f2131');
        S.fit();
        S.scale.on('resize', S.fit);
        S.cameras.main.centerOn(W / 2, H / 2);

        /** A round bubble over a head: «!», «?», a heart. */
        S.emote = function(who, symbol) {
          var text = S.add.text(0, 0, symbol, {fontFamily: 'Lexend, sans-serif', fontSize: '26px', fontStyle: 'bold',
            color: '#fff1bd'}).setOrigin(0.5);
          var w = Math.max(46, text.width + 28);
          var frame = S.add.graphics();
          frame.fillStyle(0x0f2131, 0.92).fillRoundedRect(-w / 2, -22, w, 44, 22);
          frame.lineStyle(2.5, 0xffc857, 1).strokeRoundedRect(-w / 2, -22, w, 44, 22);
          frame.fillStyle(0x0f2131, 0.92).fillTriangle(-7, 20, 7, 20, 0, 31);
          var bubble = S.add.container(0, 0, [frame, text]).setDepth(4800).setScale(still ? 1 : 0);
          var em = {bubble: bubble, who: who, rise: 0};
          S.emotes.push(em);
          if (!still) {
            S.tweens.add({targets: bubble, scale: 1, duration: 220, ease: 'Back.easeOut'});
          }
          S.tweens.add({targets: em, rise: 16, delay: 1100, duration: 400});
          S.tweens.add({targets: bubble, alpha: 0, delay: 1100, duration: 400, onComplete: function() {
            bubble.destroy();
            S.emotes = S.emotes.filter(function(x) {
              return x !== em;
            });
          }});
        };
        S.hop = function(who) {
          if (!who || T.cast.act(who, who === S.pet ? 'hop' : 'surprise') || still) {
            return;
          }
          S.tweens.add({targets: who, lift: -22, duration: 160, yoyo: true, ease: 'Sine.easeOut'});
        };
        S.cheer = function(big) {
          T.cast.act(S.hero, 'celebrate');
          S.hop(S.pet);
          S.pet.pose = 'happy';
          S.time.delayedCall(1600, function() {
            S.pet.pose = null;
          });
          if (big) {
            S.hearts.explode(still ? 2 : 8, S.pet.x, S.pet.y - 80);
            sound('joy', 'heart');
          }
        };

        /* The beings: they wait on the shore (or in the water), go with the hero and jump into the boat. */

        /**
         * How tall a being stands where it is: further back, smaller.
         *
         * @param {Object} b
         * @param {number} y
         * @return {number}
         */
        var tallAt = function(b, y) {
          return b.tall * P.depthOf(place, Math.max(y, place.walk.reduce(function(m, p) {
            return Math.min(m, p[1]);
          }, H)));
        };
        S.addBeing = function(it, how) {
          if (S.beings[it.id]) {
            return S.beings[it.id];
          }
          var wait = (how.wait || {})[it.id] || [W / 2, 640];
          var key = S.textures.exists('being.' + it.id) ? 'being.' + it.id : null;
          if (!key) {
            T.cast.figure(S, 'being.' + it.id, 0x2b2418);
            key = 'being.' + it.id;
          }
          var sprite = S.add.image(wait[0], wait[1], key).setOrigin(0.5, 1);
          var b = {id: it.id, item: it, name: tx(it.label).replace(/^(un|una|el|la) /, ''), sprite: sprite,
            home: {x: wait[0], y: wait[1]}, water: wait[2] === 'water', tall: ((how.tall || {})[it.id] || 80),
            x: wait[0], y: wait[1], state: 'wait', ripple: null};
          b.name = b.name.charAt(0).toUpperCase() + b.name.slice(1);
          S.size(b, b.y);
          sprite.setDepth(b.y);
          if (b.water) {
            b.ripple = S.add.ellipse(b.x, b.y - 6, b.sprite.displayWidth * 0.9, 16).setStrokeStyle(2, 0xd8f4ff, 0.7)
              .setDepth(b.y - 1);
          }
          // Each one breathes in its own time.
          if (!still) {
            b.breath = S.tweens.add({targets: sprite, scaleY: sprite.scaleY * 1.035, duration: 900 + Math.random() * 500,
              yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: Math.random() * 600});
          }
          S.beings[it.id] = b;
          return b;
        };
        S.size = function(b, y, k) {
          var h = (k || 1) * tallAt(b, y);
          var s = h / b.sprite.height;
          b.sprite.setScale(s);
          return s;
        };
        /**
         * The being under a point of the place, of those that wait (and the one in trouble).
         *
         * @param {number} x
         * @param {number} y
         * @return {Object|null}
         */
        S.beingAt = function(x, y) {
          var found = null;
          var best = Infinity;
          Object.keys(S.beings).forEach(function(k) {
            var b = S.beings[k];
            if ((S.touchable || ['wait', 'trouble']).indexOf(b.state) < 0) {
              return;
            }
            var bounds = b.sprite.getBounds();
            var pad = 24;
            if (x > bounds.x - pad && x < bounds.right + pad && y > bounds.y - pad && y < bounds.bottom + pad) {
              var d = Math.hypot(x - bounds.centerX, y - bounds.centerY);
              if (d < best) {
                best = d;
                found = b;
              }
            }
          });
          return found;
        };
        /**
         * The place of the boat (or of the scene) under a point: within a box around each one.
         *
         * @param {number} x
         * @param {number} y
         * @return {string|null}
         */
        S.spotAt = function(x, y) {
          var found = null;
          var best = Infinity;
          Object.keys(S.spots || {}).forEach(function(k) {
            var s = S.spots[k];
            var dx = Math.abs(x - s[0]);
            var dy = y - s[1];
            if (dx < 68 && dy > -80 && dy < 70) {
              var d = dx + Math.abs(dy);
              if (d < best) {
                best = d;
                found = k;
              }
            }
          });
          return found;
        };

        /** Where the hero stands to hand something to a place: on the shore, the nearest to it. */
        var shoreFor = function(x, y) {
          return P.onGround(place, x, Math.max(y + 300, 600));
        };
        S.walkTo = function(p, arrive) {
          S.hero.target = p;
          S.hero.arrive = arrive;
          if (Math.abs(p.x - S.hero.x) > 4) {
            S.hero.facing = Math.sign(p.x - S.hero.x);
          }
          var ripple = S.add.ellipse(p.x, p.y, 34, 13).setStrokeStyle(2, 0xfff1bd, 0.9).setDepth(3);
          S.tweens.add({targets: ripple, scale: 2.6, alpha: 0, duration: still ? 1 : 520, onComplete: function() {
            ripple.destroy();
          }});
        };
        S.walkNear = function(b, arrive) {
          var p = P.onGround(place, b.x - 70 * (b.x > S.hero.x ? 1 : -1), b.y + 20);
          if (distance(S.hero, p) < 40) {
            arrive();
            return;
          }
          S.walkTo(p, arrive);
        };

        /** The hero takes a being: it goes with them, at their side (in the water, along the shore). */
        S.take = function(b) {
          if (S.carried && S.carried !== b) {
            S.putBack(S.carried);
          }
          S.carried = b;
          b.state = 'carried';
          S.pet.mode = 'follow';
          sound('pick', 'tap');
          S.hop(S.pet);
          if (!still) {
            // A little jump of joy: up and squashed back.
            b.sprite.setScale(b.sprite.scaleX * 1.25, b.sprite.scaleY * 0.8);
            S.tweens.add({targets: b, lift: -26, duration: 160, yoyo: true, ease: 'Quad.easeOut'});
          }
          S.glowSpots(true);
          // The hero names what they took.
          say('hero', b.item.label);
        };
        S.putBack = function(b) {
          b.state = 'jump';
          S.jump(b, b.home.x, b.home.y, null, function() {
            b.state = 'wait';
          });
          if (S.carried === b) {
            S.carried = null;
            S.glowSpots(false);
          }
        };

        /**
         * A being jumps in an arc to a point of the place, or into the boat.
         *
         * @param {Object} b
         * @param {number} x
         * @param {number} y
         * @param {number|null} inBoat How much smaller it is inside the boat (null: on the shore).
         * @param {Function} done
         */
        S.jump = function(b, x, y, inBoat, done) {
          var from = {x: b.x, y: b.y + (b.lift || 0)};
          b.lift = 0;
          if (b.sprite.parentContainer) {
            // Out of the boat, where it was: the container gives it back to the place.
            var wx0 = S.boat.x + b.sprite.x * S.boat.scaleX;
            var wy0 = S.boat.y + b.sprite.y * S.boat.scaleY;
            S.boat.remove(b.sprite);
            b.sprite.setPosition(wx0, wy0);
            from = {x: wx0, y: wy0};
          }
          var s0 = b.sprite.scaleX;
          var s1 = inBoat ? (b.tall * inBoat) / b.sprite.height : tallAt(b, y) / b.sprite.height;
          var arc = Math.max(90, Math.abs(from.y - y) * 0.6);
          var k = {v: 0};
          if (b.ripple) {
            b.ripple.setVisible(false);
          }
          b.sprite.setDepth(4400);
          sound('hop', 'tap');
          S.tweens.add({targets: k, v: 1, duration: still ? 1 : 560, ease: 'Sine.easeInOut', onUpdate: function() {
            var v = k.v;
            b.x = from.x + (x - from.x) * v;
            b.y = from.y + (y - from.y) * v;
            b.sprite.setPosition(b.x, b.y - Math.sin(v * Math.PI) * arc);
            b.sprite.setScale(s0 + (s1 - s0) * v);
          }, onComplete: function() {
            b.sprite.setPosition(x, y);
            b.sprite.setDepth(y);
            if (b.ripple && !inBoat) {
              b.ripple.setPosition(x, y - 6).setVisible(b.water && Math.abs(x - b.home.x) < 2);
            }
            if (!still) {
              // It lands: squashed, and back.
              var sx = b.sprite.scaleX;
              var sy = b.sprite.scaleY;
              b.sprite.setScale(sx * 1.3, sy * 0.7);
              S.tweens.add({targets: b.sprite, scaleX: sx, scaleY: sy, duration: 180, ease: 'Back.easeOut'});
            }
            if (done) {
              done();
            }
          }});
        };

        /**
         * Into the boat: the being goes in, and sits behind the side of its place.
         *
         * @param {Object} b
         * @param {string} bin
         * @param {Function} landed
         */
        S.toBoat = function(b, bin, landed) {
          var spot = S.spots[bin];
          // Two in the same place sit side by side.
          var mates = Object.keys(S.beings).filter(function(k) {
            return S.beings[k].bin === bin && S.beings[k] !== b && S.beings[k].state === 'aboard';
          }).length;
          var x = spot[0] + (mates % 2 ? 26 : -12) * (mates ? 1 : 0);
          var inBoat = 0.5;
          var sit = b.tall * inBoat * 0.42;
          S.jump(b, x, spot[1] + sit, inBoat, function() {
            // Inside the boat: it rocks with it, between its back and its side.
            S.boat.addAt(b.sprite, S.boatFront ? S.boat.getIndex(S.boatFront) : S.boat.length);
            b.sprite.setPosition(x - S.boat.x, spot[1] + sit - S.boat.y);
            b.x = x;
            b.y = spot[1] + sit;
            landed();
          });
        };

        /** Its place: it stays inside, the boat answers with a light, and the hero and the creature are glad. */
        S.settle = function(b, bin) {
          if (S.carried === b) {
            S.carried = null;
          }
          S.glowSpots(!!S.carried);
          b.state = 'aboard';
          b.bin = bin;
          S.toBoat(b, bin, function() {
            var spot = S.spots[bin];
            S.sparks.explode(still ? 4 : 12, spot[0], spot[1] - 10);
            S.light(spot);
            sound('settle', 'chime');
            S.cheer(false);
          });
        };

        /**
         * Not its place: it jumps in, and out again at once, complaining, and back to where it waited.
         *
         * @param {Object} b
         * @param {string} bin
         * @param {Function} complain
         */
        S.refuse = function(b, bin, complain) {
          if (S.carried === b) {
            S.carried = null;
          }
          S.glowSpots(!!S.carried);
          b.state = 'jump';
          S.toBoat(b, bin, function() {
            sound('nope', 'wrong');
            S.emote(b, '!');
            complain();
            S.time.delayedCall(still ? 0 : 700, function() {
              // Out of the boat, a shake, and home.
              var wx = S.boat.x + b.sprite.x;
              var wy = S.boat.y + b.sprite.y;
              S.boat.remove(b.sprite);
              b.sprite.setPosition(wx, wy);
              b.x = wx;
              b.y = wy;
              if (!still) {
                S.tweens.add({targets: b.sprite, angle: {from: -8, to: 8}, duration: 70, yoyo: true, repeat: 3,
                  onComplete: function() {
                    b.sprite.setAngle(0);
                  }});
              }
              S.time.delayedCall(still ? 0 : 320, function() {
                S.jump(b, b.home.x, b.home.y, null, function() {
                  b.state = 'wait';
                  b.bin = null;
                });
              });
            });
          });
        };

        /** A warm light on a place of the boat, that comes and goes. */
        S.light = function(spot) {
          var glow = S.add.image(spot[0], spot[1] - 18, 'soft').setTint(0xffd27a).setBlendMode('ADD').setScale(2.6, 1.4)
            .setAlpha(0).setDepth(4300);
          S.tweens.add({targets: glow, alpha: 0.9, duration: 160, yoyo: true, hold: 260, onComplete: function() {
            glow.destroy();
          }});
        };

        /** The places of the boat, lit softly while a being goes with the hero. */
        S.rings = [];
        S.glowSpots = function(on) {
          S.rings.forEach(function(r) {
            r.destroy();
          });
          S.rings = [];
          if (!on) {
            return;
          }
          Object.keys(S.spots || {}).forEach(function(k) {
            var s = S.spots[k];
            var ring = S.add.ellipse(s[0], s[1] - 14, 96, 34).setStrokeStyle(3, 0xfff1bd, 0.85).setDepth(4300);
            S.rings.push(ring);
            if (!still) {
              S.tweens.add({targets: ring, alpha: {from: 0.95, to: 0.35}, duration: 700, yoyo: true, repeat: -1});
            }
          });
        };

        /**
         * What the lens shows of a being: the middle of its picture, twice as big, in a circle (a texture of its own:
         * the engine has no masks that every device draws).
         *
         * @param {Object} b
         * @param {number} r The radius, in the units of the place.
         * @return {string} The texture.
         */
        var lensOf = function(b, r) {
          var name = 'lens.' + b.id + '.' + Math.round(r);
          if (S.textures.exists(name)) {
            return name;
          }
          var source = S.textures.get(b.sprite.texture.key).getSourceImage();
          var canvas = S.textures.createCanvas(name, Math.round(r * 2), Math.round(r * 2));
          var ctx = canvas.getContext();
          ctx.fillStyle = '#f4ead2';
          ctx.beginPath();
          ctx.arc(r, r, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.save();
          ctx.clip();
          // Twice as big as it stands now, its middle in the middle.
          var scale = b.sprite.scaleY * 2.3;
          var w = source.width * scale;
          var h = source.height * scale;
          ctx.drawImage(source, r - w / 2, r - h * 0.55, w, h);
          ctx.restore();
          canvas.refresh();
          return name;
        };

        /**
         * The way of looking of the role, on a being: what it shows, over it.
         *
         * @param {Object} b
         * @param {string} how sage, healer, scout or protector.
         * @param {Function} done
         */
        /**
         * A drawn hand points for a while at a point of the place (where to touch): over the page, at the screen
         * position of that point, moving gently. With no movement, still.
         *
         * @param {number} x
         * @param {number} y
         * @param {number} [ms] How long (default 3.5 s).
         */
        S.handAt = function(x, y, ms) {
          var ui = moment.layer && moment.layer.querySelector('.stage-ui');
          if (!ui || !S.game || !S.game.canvas) {
            return;
          }
          var cam = S.cameras.main;
          var r = S.game.canvas.getBoundingClientRect();
          var k = r.width / S.game.canvas.width;
          var hand = document.createElement('span');
          hand.className = 'adventure-mano';
          hand.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M20 44c-6-3-11-10-12-16-1-3 2-5 4-3l4 4V9a3 ' +
            '3 0 0 1 6 0v12V6a3 3 0 0 1 6 0v15V8a3 3 0 0 1 6 0v14-9a3 3 0 0 1 6 0v17c0 8-5 14-12 15z"/></svg>';
          hand.style.left = (r.left + (x - cam.worldView.x) * cam.zoom * k) + 'px';
          hand.style.top = (r.top + (y - cam.worldView.y) * cam.zoom * k) + 'px';
          ui.appendChild(hand);
          setTimeout(function() {
            hand.remove();
          }, ms || 3500);
        };
        S.look = function(b, how, done) {
          var at = b.sprite.getBounds();
          var cx = at.centerX;
          var cy = at.centerY;
          S.walkNear(b, function() {
            S.hero.facing = Math.sign(b.x - S.hero.x) || 1;
            // The look of the role, where the model brings it (the lens, the ear, the trail, the firm hand); else, a point.
            if (!T.cast.act(S.hero, 'look.' + (how === 'scout' ? 'explorer' : how))) {
              T.cast.act(S.hero, 'point');
            }
            sound('look', 'chime');
            if (how === 'sage') {
              // The lens: the being, bigger, in a circle over it.
              var r = Math.max(70, Math.min(110, at.height * 0.9));
              var big = S.add.image(cx, cy - r * 0.4, lensOf(b, r)).setDepth(4600);
              var rim = S.add.circle(cx, cy - r * 0.4, r).setStrokeStyle(6, 0xc9a24a, 1).setDepth(4601);
              var bits = [big, rim];
              bits.forEach(function(x) {
                x.setAlpha(0);
              });
              S.tweens.add({targets: bits, alpha: 1, duration: 220});
              S.time.delayedCall(still ? 2600 : 3200, function() {
                S.tweens.add({targets: bits, alpha: 0, duration: 260, onComplete: function() {
                  bits.forEach(function(x) {
                    x.destroy();
                  });
                }});
              });
            } else if (how === 'healer') {
              // The ear: rings of sound from the being to the hero.
              for (var i = 0; i < 3; i++) {
                (function(k) {
                  var ring = S.add.ellipse(cx, cy, 30, 30).setStrokeStyle(3, 0x9be3c0, 0.9).setDepth(4600);
                  S.tweens.add({targets: ring, scale: 3.2, alpha: 0, delay: k * 260, duration: 900, onComplete: function() {
                    ring.destroy();
                  }});
                })(i);
              }
              S.hearts.explode(still ? 1 : 3, cx, cy - 20);
            } else if (how === 'scout') {
              // The trail: prints that light up from the being outwards.
              for (var j = 0; j < 6; j++) {
                (function(k) {
                  var print = S.add.ellipse(cx - 30 - k * 34, b.y + 6 + (k % 2) * 10, 18, 9, 0xffd27a, 0).setDepth(5);
                  S.tweens.add({targets: print, fillAlpha: 0.85, delay: k * 140, duration: 200, yoyo: true, hold: 1600,
                    onComplete: function() {
                      print.destroy();
                    }});
                })(j);
              }
            } else {
              // The firm hand: the hero holds it, and a light of trust goes round it.
              var shield = S.add.circle(cx, cy, Math.max(50, at.height * 0.6)).setStrokeStyle(5, 0x9fc6ff, 0.9)
                .setDepth(4600).setScale(0.6).setAlpha(0);
              S.tweens.add({targets: shield, scale: 1, alpha: 1, duration: 260, yoyo: true, hold: 1600, onComplete: function() {
                shield.destroy();
              }});
            }
            S.sparks.explode(still ? 2 : 6, cx, cy);
            if (done) {
              done();
            }
          });
        };

        /* Someone in trouble. */

        /**
         * A being of the boat comes out in trouble to a place of the shore: it dries, still, losing its colour.
         *
         * @param {Object} b
         * @param {number[]} at
         * @param {Function} done
         */
        S.trouble = function(b, at, done) {
          b.state = 'jump';
          S.jump(b, at[0], at[1], null, function() {
            b.state = 'trouble';
            b.home = {x: at[0], y: at[1]};
            S.emote(b, '…');
            if (!still) {
              S.tweens.addCounter({from: 0, to: 1, duration: 2600, onUpdate: function(tw) {
                var v = tw.getValue();
                var g = Math.round(255 - 70 * v);
                b.tint = rgb(Math.round(255 - 40 * v), g, Math.round(g * 0.9));
                b.sprite.setTint(b.tint);
              }});
            } else {
              b.tint = 0xd7c3a8;
              b.sprite.setTint(b.tint);
            }
            b.dry = true;
            done();
          });
        };
        S.showSpots = function(spots) {
          S.hideSpots();
          S.marks = Object.keys(spots || {}).map(function(k) {
            var s = spots[k];
            var tint = s.look === 'sun' ? 0xffc857 : 0x9fe3ff;
            var glow = S.add.image(s.at[0], s.at[1] - 10, 'soft').setTint(tint).setBlendMode('ADD').setScale(3.4, 1.3)
              .setAlpha(0.7).setDepth(4);
            if (!still) {
              S.tweens.add({targets: glow, alpha: {from: 0.45, to: 0.9}, duration: 1000, yoyo: true, repeat: -1});
            }
            return glow;
          });
        };
        S.hideSpots = function() {
          (S.marks || []).forEach(function(m) {
            m.destroy();
          });
          S.marks = [];
        };
        /**
         * What the place does to the being taken there: water, or the sun.
         *
         * @param {Object} b
         * @param {string} spot
         * @param {boolean} good
         * @param {Function} done
         */
        S.react = function(b, spot, good, done) {
          if (good) {
            S.splash.explode(still ? 4 : 16, b.x, b.y - 10);
            sound('splash', 'chime');
            done();
            return;
          }
          // The sun: it goes still and pale, and who lives here wets it in time.
          sound('nope', 'wrong');
          S.emote(b, '!');
          b.tint = 0xc9a27a;
          b.sprite.setTint(b.tint);
          if (!still) {
            S.tweens.add({targets: b.sprite, scaleY: b.sprite.scaleY * 0.85, duration: 500, yoyo: true});
          }
          S.time.delayedCall(still ? 0 : 900, function() {
            S.splash.explode(still ? 4 : 16, b.x, b.y - 10);
            sound('splash', 'chime');
            done();
          });
        };
        /** It gets its colour back, jumps for joy and goes back to its place in the boat. */
        S.recover = function(b, done) {
          b.dry = false;
          b.state = 'jump';
          if (still) {
            b.sprite.clearTint();
          } else {
            var from = b.tint || 0xffffff;
            var r0 = from >> 16 & 255;
            var g0 = from >> 8 & 255;
            var b0 = from & 255;
            S.tweens.addCounter({from: 0, to: 1, duration: 700, onUpdate: function(tw) {
              var v = tw.getValue();
              b.sprite.setTint(rgb(Math.round(r0 + (255 - r0) * v), Math.round(g0 + (255 - g0) * v),
                Math.round(b0 + (255 - b0) * v)));
            }, onComplete: function() {
              b.sprite.clearTint();
            }});
          }
          S.hearts.explode(still ? 2 : 6, b.x, b.y - 40);
          S.cheer(false);
          S.time.delayedCall(still ? 0 : 800, function() {
            S.spots = q.nodes[Object.keys(q.nodes).filter(function(k) {
              return q.nodes[k].play === 'board';
            })[0]].spots;
            S.toBoat(b, b.bin, function() {
              b.state = 'aboard';
              done();
            });
          });
        };

        /* Which way: lights on the water. */

        S.showWays = function(ways, chosen) {
          var bits = [];
          var pick = function(id) {
            bits.forEach(function(x) {
              x.destroy();
            });
            S.input.off('pointerdown', onWay);
            S.wayKeys = null;
            sound('choose', 'chime');
            chosen(id);
          };
          var onWay = function(pointer) {
            ways.some(function(w) {
              if (Math.hypot(pointer.worldX - w.at[0], pointer.worldY - w.at[1]) < 110) {
                pick(w.id);
                return true;
              }
              return false;
            });
          };
          ways.forEach(function(w) {
            var glow = S.add.image(w.at[0], w.at[1], 'soft').setTint(0xfff1bd).setBlendMode('ADD').setScale(4, 2)
              .setDepth(4200);
            var label = S.add.text(w.at[0], w.at[1] + 46, w.label, {fontFamily: 'Lexend, sans-serif', fontSize: '24px',
              fontStyle: 'bold', color: '#fff1bd', backgroundColor: 'rgba(15,33,49,0.85)', padding: {x: 14, y: 8}})
              .setOrigin(0.5).setDepth(4201);
            bits.push(glow, label);
            if (!still) {
              S.tweens.add({targets: glow, alpha: {from: 0.5, to: 1}, scale: {from: 3.4, to: 4.4}, duration: 900, yoyo: true,
                repeat: -1});
            }
          });
          S.input.on('pointerdown', onWay);
          // For the keyboard and the tests: the first way with Enter.
          S.wayKeys = function(i) {
            if (ways[i]) {
              pick(ways[i].id);
            }
          };
        };

        /* The crossing. */

        /** Everybody on board: the hero, the creature and who lives here jump into the boat. */
        S.embark = function(done) {
          var deck = q.boat && q.boat.deck || {};
          var riders = [['hero', S.hero, deck.hero], ['pet', S.pet, deck.pet], ['speaker', S.speaker, deck.speaker]];
          S.riders = [];
          var left = riders.length;
          var landed = function() {
            if (--left === 0) {
              done();
            }
          };
          S.walkTo(P.onGround(place, deck.from ? deck.from[0] : 330, deck.from ? deck.from[1] : 600), function() {
            riders.forEach(function(r, i) {
              var f = r[1];
              var to = r[2];
              if (!f || !to) {
                landed();
                return;
              }
              S.time.delayedCall(still ? 0 : i * 260, function() {
                var from = {x: f.x, y: f.y};
                var k = {v: 0};
                var b0 = f.base;
                var b1 = f.base * (to[2] || 0.42);
                f.target = null;
                f.mode = 'still';
                S.hop(f);
                S.tweens.add({targets: k, v: 1, duration: still ? 1 : 620, ease: 'Sine.easeInOut', onUpdate: function() {
                  f.x = from.x + (to[0] - from.x) * k.v;
                  f.y = from.y + (to[1] - from.y) * k.v;
                  f.lift = -Math.sin(k.v * Math.PI) * 120;
                  f.base = b0 + (b1 - b0) * k.v;
                  f.fixed = 1;
                }, onComplete: function() {
                  f.lift = 0;
                  S.riders.push({f: f, dx: to[0] - S.boat.x, dy: to[1] - S.boat.y, base: b1});
                  landed();
                }});
              });
            });
          });
        };
        /** Who went in the wrong place first complains all the way. */
        S.grumble = function(on) {
          if (!on || still) {
            return;
          }
          var grumpy = Object.keys(S.beings).map(function(k) {
            return S.beings[k];
          }).filter(function(b) {
            return b.state === 'aboard' && !b.first;
          })[0];
          if (grumpy) {
            S.time.addEvent({delay: 1300, repeat: 3, callback: function() {
              S.emote({sprite: {x: S.boat.x + grumpy.sprite.x * S.boat.scaleX, y: S.boat.y + grumpy.sprite.y * S.boat.scaleY,
                displayHeight: grumpy.sprite.displayHeight}}, '!');
            }});
          }
        };
        /** Off it goes: a little back, then away towards where it was pointed, smaller and smaller. */
        S.depart = function(done) {
          if (S.rock) {
            S.rock.stop();
          }
          var way = S.way && S.way.at ? S.way.at : [W * 0.7, H * 0.2];
          sound('boat', 'path');
          if (still || !S.loose) {
            S.time.delayedCall(400, done);
            return;
          }
          S.tweens.add({targets: S.boat, angle: -1.2, y: S.boat.y + 6, duration: 380, ease: 'Cubic.easeIn', onComplete: function() {
            S.tweens.add({targets: S.boat, x: way[0], y: way[1] + 60, scale: 0.42, angle: 0, duration: 5200,
              ease: 'Sine.easeInOut'});
            S.wake = S.time.addEvent({delay: 120, loop: true, callback: function() {
              S.splash.setDepth(S.boat.depth - 1);
              S.splash.emitParticleAt(S.boat.x - 260 * S.boat.scaleX, S.boat.y + 90 * S.boat.scaleY, 1);
            }});
            S.time.delayedCall(2600, done);
          }});
        };

        /* What the student does. */

        S.press = null;
        S.input.on('pointerdown', function(pointer) {
          // The nest waiting for the seed the hero holds, or the creature just born waiting to be touched: only it.
          if ((S.waitNest || S.waitPet) && S.onTouchAt) {
            S.onTouchAt(pointer.worldX, pointer.worldY);
            return;
          }
          if (state.phase !== 'explore' || !S.mode) {
            // A thing touched while something is said or done, in a game of the place, is kept a moment and taken when
            // the place is free: a child taps the next thing while the druid is still speaking, and nothing happened.
            if (S.mode && ['freeing', 'nest', 'hunt', 'proof'].indexOf(S.mode.kind) >= 0) {
              S.pendingTouch = {x: pointer.worldX, y: pointer.worldY, at: Date.now()};
            }
            return;
          }
          S.pendingTouch = null;
          S.last = S.time.now;
          var x = pointer.worldX;
          var y = pointer.worldY;
          var b = S.beingAt(x, y);
          // The rescue: a thing touched takes the creature there; the creature itself can be dragged.
          if (S.onPress && S.mode.kind === 'freeing') {
            S.onPress(x, y, b);
            return;
          }
          // Where the place itself is touched (the trails of someone hiding), the play says what was touched.
          if (S.onTouchAt && ['hunt', 'proof', 'secret'].indexOf(S.mode.kind) >= 0) {
            S.onTouchAt(x, y);
            return;
          }
          // Where a touch opens what can be done with a thing (the nest), it is not taken nor dragged.
          if (S.onTouch && S.mode.kind === 'nest') {
            if (b) {
              S.onTouch(b);
            } else if (!(S.onNestPlace && S.onNestPlace(x, y))) {
              S.walkTo(P.onGround(place, x, y), null);
            }
            return;
          }
          if (b && (S.mode.kind === 'board' || b === S.mode.being)) {
            if (S.armed && S.onVerb) {
              S.onVerb(b);
              return;
            }
            S.press = {b: b, x: x, y: y, drag: false};
            return;
          }
          var spot = S.carried ? S.spotAt(x, y) : null;
          if (spot) {
            S.give(S.carried, spot, false);
            return;
          }
          S.walkTo(P.onGround(place, x, y), null);
        });
        // The touch kept while the place was busy, done as soon as it is free (within three seconds).
        S.events.on('update', function() {
          var pt = S.pendingTouch;
          if (!pt || state.phase !== 'explore' || !S.mode) {
            return;
          }
          S.pendingTouch = null;
          if (Date.now() - pt.at > 3000) {
            return;
          }
          S.last = S.time.now;
          var hit = S.beingAt(pt.x, pt.y);
          if (S.onPress && S.mode.kind === 'freeing' && hit) {
            S.onPress(pt.x, pt.y, hit);
          } else if (S.onTouchAt && ['hunt', 'proof', 'secret'].indexOf(S.mode.kind) >= 0) {
            S.onTouchAt(pt.x, pt.y);
          } else if (S.onTouch && S.mode.kind === 'nest' && hit) {
            S.onTouch(hit);
          }
        });
        S.input.on('pointermove', function(pointer) {
          if (S.onDrag && pointer.isDown) {
            S.onDrag(pointer.worldX, pointer.worldY);
          }
          var p = S.press;
          if (!p || !pointer.isDown) {
            return;
          }
          var x = pointer.worldX;
          var y = pointer.worldY;
          if (!p.drag && Math.hypot(x - p.x, y - p.y) > 14) {
            p.drag = true;
            S.hero.arrive = null;
            if (S.carried && S.carried !== p.b) {
              S.putBack(S.carried);
            }
            p.b.state = 'drag';
            S.glowSpots(true);
            sound('pick', 'tap');
            p.b.sprite.setDepth(4400);
            if (p.b.ripple) {
              p.b.ripple.setVisible(false);
            }
          }
          if (p.drag) {
            p.b.x = x;
            p.b.y = y + p.b.sprite.displayHeight * 0.4;
            p.b.sprite.setPosition(p.b.x, p.b.y);
            // The hero goes after it, along the shore.
            if (!S.hero.target || Math.abs(S.hero.target.x - x) > 60) {
              S.hero.target = P.onGround(place, x, Math.max(y + 200, 610));
              S.hero.facing = Math.sign(x - S.hero.x) || S.hero.facing;
            }
          }
        });
        var release = function(pointer) {
          if (S.onRelease) {
            S.onRelease(pointer.worldX, pointer.worldY);
          }
          var p = S.press;
          S.press = null;
          if (!p) {
            return;
          }
          if (!p.drag) {
            // A touch: the hero goes to take it.
            S.walkNear(p.b, function() {
              if (p.b.state === 'wait' || p.b.state === 'trouble') {
                S.take(p.b);
              }
            });
            return;
          }
          var spot = S.spotAt(pointer.worldX, pointer.worldY);
          if (spot) {
            S.give(p.b, spot, true);
          } else {
            S.glowSpots(false);
            S.putBack(p.b);
          }
        };
        S.input.on('pointerup', release);
        S.input.on('pointerupoutside', release);
        /**
         * A being given to a place: the hero goes to the shore in front of it first, if they carry it.
         *
         * @param {Object} b
         * @param {string} spot
         * @param {boolean} dragged
         */
        S.give = function(b, spot, dragged) {
          if (S.mode && S.mode.kind === 'rescue') {
            // On the shore: it goes there, and the place does what it does.
            var at = S.spots[spot];
            var put = function() {
              S.carried = null;
              S.glowSpots(false);
              b.state = 'jump';
              S.jump(b, at[0], at[1], null, function() {
                b.home = {x: at[0], y: at[1]};
                b.state = 'trouble';
                if (S.onPlace) {
                  S.onPlace(b, spot);
                }
              });
            };
            if (dragged) {
              put();
            } else {
              // The hero takes it there; nothing else is touched meanwhile (the button of the role neither).
              state.phase = 'busy';
              S.walkTo(P.onGround(place, at[0] - 80, at[1] + 30), put);
            }
            return;
          }
          var go = function() {
            state.phase = S.mode ? 'explore' : state.phase;
            if (S.onPlace) {
              S.onPlace(b, spot);
            }
          };
          if (dragged) {
            go();
          } else {
            // It goes on with the hero to the shore in front of its place; nothing else is touched meanwhile.
            state.phase = 'busy';
            S.walkTo(shoreFor(S.spots[spot][0], S.spots[spot][1]), go);
          }
        };
        S.input.keyboard.on('keydown-ENTER', function() {
          if (S.wayKeys) {
            S.wayKeys(0);
          }
        });

        /* Every frame. */

        S.tick = function(time, delta) {
          var dt = Math.min(delta, 50) / 1000;
          P.moveHero(S, place, state, dt);
          if (S.pet.mode !== 'still') {
            P.movePet(S, dt, place);
          }
          // Who rides the boat moves with it.
          (S.riders || []).forEach(function(r) {
            r.f.x = S.boat.x + r.dx * S.boat.scaleX;
            r.f.y = S.boat.y + r.dy * S.boat.scaleY;
            r.f.base = r.base * S.boat.scaleX;
          });
          var depth = function(f) {
            return f.fixed ? 1 : P.depthOf(place, f.y);
          };
          T.cast.move(S, S.hero, depth(S.hero), time, dt, 7, still, function() {
            sound('step.grass', '');
          });
          T.cast.move(S, S.pet, depth(S.pet), time, dt, 12, still);
          if (S.speaker) {
            T.cast.move(S, S.speaker, 1, time, dt, 7, still);
            S.speaker.sprite.setDepth(900);
            S.speaker.shadow.setDepth(899);
          }
          // Others who are in the place as figures of the engine (the Embrollo in the duel): where they are, at their size.
          Object.keys(S.figures || {}).forEach(function(k) {
            var f = S.figures[k];
            if (f.puppet) {
              T.cast.move(S, f, depth(f), time, dt, 7, still);
            }
          });
          (S.riders || []).forEach(function(r) {
            r.f.sprite.setDepth(S.boat.depth + 20);
            r.f.shadow.setVisible(false);
          });
          // What goes with the hero: at their side, a little ahead; in the water, along the shore.
          var b = S.carried;
          if (b && b.state === 'carried') {
            var gx = S.hero.x + S.hero.facing * 74;
            var gy = b.water ? Math.min(b.home.y, S.hero.y - 40) : S.hero.y + 8;
            b.x += (gx - b.x) * Math.min(1, dt * 7);
            b.y += (gy - b.y) * Math.min(1, dt * 7);
            S.size(b, b.y);
            b.sprite.setPosition(b.x, b.y + (b.lift || 0) - (still ? 0 : Math.abs(Math.sin(time / 140)) * 6 * (S.hero.moving ?
              1 : 0))).setDepth(b.y + 1).setFlipX(S.hero.facing < 0);
            if (b.ripple) {
              b.ripple.setPosition(b.x, b.y - 6).setVisible(b.water);
            }
          }
          S.emotes.forEach(function(em) {
            em.bubble.setPosition(em.who.sprite.x, em.who.sprite.y - em.who.sprite.displayHeight - 30 - em.rise);
          });
          // What a play moves by itself each frame (what is in the hands, what crosses the place).
          if (S.onTick) {
            S.onTick(time, dt);
          }
          // The camera: if the place is wider than the screen, it follows what happens, softly.
          var cam = S.cameras.main;
          var view = cam.worldView;
          if (view.width < W - 2 || view.height < H - 2 || view.height > H + 2) {
            var focus = S.press && S.press.drag ? S.press.b : S.carried || S.hero;
            var fx = S.riders && S.riders.length ? S.boat.x : focus.x;
            var fy = S.riders && S.riders.length ? S.boat.y : focus.y - 120;
            // A play that needs the whole place in sight (the duel of proofs) says where to look.
            if (S.camFocus) {
              fx = S.camFocus.x;
              fy = S.camFocus.y;
            }
            var k = 1 - Math.exp(-4 * dt);
            S.camAt.x += (fx - S.camAt.x) * k;
            S.camAt.y += (fy - S.camAt.y) * k;
            cam.centerOn(S.camAt.x, S.camAt.y);
          }
        };

        // For the tests of the browser: where things are, and what the student can do.
        moment.debug = {
          state: function() {
            return {phase: state.phase, mode: S.mode ? S.mode.kind : '', carried: S.carried ? S.carried.id : '',
              hero: {x: Math.round(S.hero.x), y: Math.round(S.hero.y)}, loose: !!S.loose, ways: !!S.wayKeys,
              models: {hero: !!(T.model && T.model.is(S.hero.puppet)), speaker: !!(S.speaker && T.model &&
                T.model.is(S.speaker.puppet))},
              nest: S.waitNest ? {x: Math.round(S.waitNest.x), y: Math.round(S.waitNest.y)} : null,
              beings: Object.keys(S.beings).map(function(k) {
                var b = S.beings[k];
                return {id: k, state: b.state, bin: b.bin || '', x: Math.round(b.x), y: Math.round(b.y)};
              }), spots: S.spots || {},
              // Where the painting is on the screen, in pixels of the page.
              painting: {top: Math.round(-S.cameras.main.worldView.y * S.zoom),
                bottom: Math.round((H - S.cameras.main.worldView.y) * S.zoom), up: S.upBottom()}};
          },
          give: function(id, spot) {
            var b = S.beings[id];
            if (b && state.phase === 'explore') {
              S.give(b, spot, true);
            }
          },
          take: function(id) {
            var b = S.beings[id];
            if (b && state.phase === 'explore') {
              S.walkNear(b, function() {
                S.take(b);
              });
            }
          },
          verb: function() {
            if (S.onVerb) {
              S.onVerb(S.carried || null);
            }
          },
          way: function(i) {
            if (S.wayKeys) {
              S.wayKeys(i || 0);
            }
          }
        };
        // The place is ready.
        S.pet.mode = 'follow';
        resolve(player);
      };
      return ready;
    }
  };
})();
