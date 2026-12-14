/**
 * Tesapé: a case, on the tablet of a student. The class investigates in teams what somebody of the world asked them;
 * the teacher moves the sessions and their phases, and the tablet shows what each phase asks: the board, the teams and
 * their instruments, a try of each one, the valley with the outings of the day, or the notebook of the team.
 *
 * Every look, question or test asks the server, which answers from the tables of the mission: what is shown here is
 * what was found. The team stays up to date asking every few seconds while the page is in sight.
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function() {
  'use strict';

  var T = window.Tesape;
  var cfg = T.cfg;
  var Lab = window.TesapeLab;
  var app = document.getElementById('app');
  var esc = T.esc;
  var t = T.t;

  var S = null;
  var last = '';
  var view = {name: 'home'};
  var busy = false;
  var shownKey = '';
  var SUSP = ['heron', 'cold', 'fish', 'fertilizer'];
  var CORE = ['water', 'chain', 'talk', 'map'];
  var ROLE_COLOUR = {water: '#3d6f8e', chain: '#7a5a9a', talk: '#b0602f', map: '#4f7f4f', voice: '#8a7a3a'};
  /** @var {Object} The thing each instrument is drawn with (item.estanque.<name> in the art pack). */
  var ROLE_ITEM = {water: 'bottle', chain: 'foodweb', talk: 'notebook', map: 'map'};

  // ---------- talking to the server ----------

  function load() {
    return T.api('case_get', {courseid: cfg.courseid}).then(function(data) {
      apply(JSON.parse(data.data));
    });
  }

  function act(kind, ref, data) {
    busy = true;
    return T.api('case_act', {courseid: cfg.courseid, kind: kind, ref: ref || '', data: JSON.stringify(data || {})})
      .then(function(out) {
        busy = false;
        var r = JSON.parse(out.data);
        S = r.state;
        last = JSON.stringify(S);
        top();
        return r.result;
      }, function(e) {
        busy = false;
        T.toast(esc(e.message), true);
        throw e;
      });
  }

  function apply(state) {
    var json = JSON.stringify(state);
    if (json === last) {
      return;
    }
    last = json;
    S = state;
    var key = screenKey();
    var typing = view.holding || document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
    if (key !== shownKey || (view.name === 'home' || view.name === 'notebook') && !typing) {
      render();
    } else {
      top();
    }
  }

  setInterval(function() {
    if (!document.hidden && !busy && S) {
      load().catch(function() {
        // Without network a moment: the next look will tell.
      });
    }
  }, 4000);

  // ---------- small helpers ----------

  function mode() {
    if (!S.team) {
      return 'noteam';
    }
    return S.class.students;
  }

  function screenKey() {
    return mode() + ':' + S.class.session + ':' + S.class.phase + ':' + (view.name || '');
  }

  function roles() {
    return (S.me.roles || []).concat(S.me.covers || []);
  }

  function has(role) {
    return roles().indexOf(role) >= 0;
  }

  function C() {
    return S.case;
  }

  function role(r) {
    return C().roles[r] || {name: r, short: r};
  }

  function dot(r, small) {
    return '<span class="case-dot' + (small ? ' small' : '') + '" style="background:' + ROLE_COLOUR[r] + '">' +
      esc((role(r).short || r).charAt(0)) + '</span>';
  }

  function cardOf(key) {
    var found = null;
    (S.team ? S.team.cards : []).forEach(function(c) {
      if (c.card === key) {
        found = c;
      }
    });
    return found;
  }

  function cardHtml(c, extra) {
    return '<div class="case-card' + (extra || '') + '" data-card="' + esc(c.card) + '">' + dot(c.role, true) +
      '<span class="case-card-text">' + esc(c.text) + '</span><span class="case-tag">' + esc(C().kinds[c.kind] || c.kind) +
      '</span></div>';
  }

  function found(result) {
    if (result && result.card && result.card.new) {
      var c = cardOf(result.card.card);
      if (c) {
        T.toast('<b>' + esc(t('case_newproof')) + '</b> ' + esc(c.text));
      }
    } else if (result && result.card && !result.card.new) {
      T.toast(esc(t('case_hadproof')));
    }
  }

  function why(result) {
    var key = {outings: 'case_why_outings', again: 'case_why_again', role: 'case_why_role', phase: 'case_why_phase',
      nodrop: 'case_why_nodrop', visited: 'case_why_visited', novisit: 'case_why_novisit', asked: 'case_why_asked',
      noasks: 'case_why_noasks', fewsamples: 'case_why_fewsamples', power: 'case_why_power'}[result && result.why];
    T.toast(esc(t(key || 'case_why_other')), true);
  }

  function art(keys) {
    return T.artUrl(keys);
  }

  /**
   * A text with a number in it, in the singular when it is one (its key ending in 1).
   *
   * @param {string} key
   * @param {number} n
   * @param {*} [a] What the text takes, if not the number itself.
   * @return {string}
   */
  function tn(key, n, a) {
    return t(n === 1 ? key + '1' : key, a === undefined ? n : a);
  }

  // ---------- voices: the people of the valley, and the student in the voice they chose ----------

  var voiceNow = null;
  var voiceQueue = [];

  /**
   * The recorded voice of a line, if the art pack has it: voice.say.<who>.<key of the text> for the people of the
   * valley, and voice.hero.<f2|m2>.<key of the text> for the student, in the voice they chose.
   *
   * @param {string} who A speaker of the case, or 'me'.
   * @param {string} text
   * @param {string} [form] For 'me', the voice to use instead of the one chosen.
   * @return {string|null}
   */
  function sayKey(who, text, form) {
    if (!text) {
      return null;
    }
    var h = T.lineKey(String(text).trim()).replace(/^voice\.line\./, '');
    var key = 'voice.say.' + who + '.' + h;
    if (who === 'me') {
      form = form || (S && S.me.form);
      if (form !== 'f' && form !== 'm') {
        return null;
      }
      key = 'voice.hero.' + form + '2.' + h;
    }
    return art([key]) ? key : null;
  }

  /**
   * Says some lines one after the other; whatever was sounding stops.
   *
   * @param {Array} lines Pairs [who, text], as sayKey takes them (and a third item, the form, for 'me').
   */
  function speak(lines) {
    if (voiceNow) {
      voiceNow.pause();
      voiceNow = null;
    }
    voiceQueue = lines.map(function(l) {
      return sayKey(l[0], l[1], l[2]);
    }).filter(Boolean);
    nextVoice();
  }

  function nextVoice() {
    var key = voiceQueue.shift();
    if (!key) {
      voiceNow = null;
      return;
    }
    var a = new Audio(art([key]));
    voiceNow = a;
    a.onended = function() {
      if (voiceNow === a) {
        setTimeout(nextVoice, 250);
      }
    };
    a.play().catch(function() {
      // The tablet may not let sound start yet: the text is on the screen.
    });
  }

  /**
   * The drawing of a thing of the case, if the art pack has it.
   *
   * @param {string} name bottle, foodweb, notebook, map, lens, secchi, thermometer or strip.
   * @param {string} [cls]
   * @return {string} An image, or nothing.
   */
  function item(name, cls) {
    var url = name && art(['item.estanque.' + name]);
    return url ? '<img class="case-ico ' + (cls || '') + '" src="' + esc(url) + '" alt="">' : '';
  }

  function valleyUrl() {
    return art(['scene.estanque.valley']);
  }

  function outingDots() {
    if (!S.team || !S.class.outings) {
      return '';
    }
    var out = '<span class="case-outings" title="' + esc(tn('case_outings_left', S.team.left)) + '">';
    for (var i = 0; i < S.class.outings; i++) {
      out += '<i class="' + (i < S.team.left ? 'on' : '') + '"></i>';
    }
    return out + '</span>';
  }

  // ---------- the frame: the sentence of the moment, always in sight, and the team ----------

  function sentence() {
    var m = mode();
    if (m === 'noteam') {
      return t('case_say_noteam');
    }
    if (view.name === 'water') {
      return t('case_say_water');
    }
    if (view.name === 'lab') {
      return view.tab === 'challenge' ? (C().lab.challenges.night || {}).name : t('case_say_lab');
    }
    if (view.name === 'chain') {
      return t('case_say_chain');
    }
    if (view.name === 'talk') {
      var w = C().speakers[view.who] || {};
      var done = S.team.done.talk[view.who];
      return done && done.left > 0 ? tn('case_say_ask', done.left, {name: w.name, n: done.left}) : t('case_say_visit', w.name);
    }
    if (view.name === 'map') {
      return t('case_say_map_' + view.task);
    }
    if (view.name === 'notebook' || m === 'notebook') {
      return t('case_say_notebook');
    }
    if (m === 'teams') {
      return t('case_say_teams');
    }
    if (m === 'try') {
      return t('case_say_try');
    }
    if (m === 'investigate') {
      return S.team.left > 0 ? tn('case_say_investigate', S.team.left) : t('case_say_nooutings');
    }
    return t('case_say_board');
  }

  function top() {
    var bar = app.querySelector('.case-top');
    if (!bar || !S) {
      return;
    }
    var team = S.team;
    bar.innerHTML = '<div class="case-say">' + esc(sentence()) + '</div>' +
      (team ? '<div class="case-team">' + '<span class="case-teamname">' + esc(team.name) + '</span>' + outingDots() +
        '<button class="btn btn-soft case-nb" data-go="notebook">' + esc(t('case_notebook')) + ' <b>' + team.cards.length +
        '</b></button></div>' : '');
    var nb = bar.querySelector('[data-go]');
    if (nb) {
      nb.addEventListener('click', function() {
        go('notebook');
      });
    }
  }

  function render() {
    if (!S) {
      return;
    }
    shownKey = screenKey();
    var m = mode();
    // A phase without the valley brings the student back from an instrument.
    if (m !== 'investigate' && ['water', 'lab', 'chain', 'talk', 'map'].indexOf(view.name) >= 0) {
      view = {name: 'home'};
      shownKey = screenKey();
    }
    var main = '';
    if (m === 'noteam') {
      main = boardScreen(t('case_noteam'));
    } else if (view.name === 'notebook' || m === 'notebook') {
      main = notebookScreen();
    } else if (m === 'teams') {
      main = teamsScreen();
    } else if (m === 'try') {
      main = view.name === 'try' ? tryScreen() : homeScreen(true);
    } else if (m === 'investigate') {
      main = {water: waterScreen, lab: labScreen, chain: chainScreen, talk: talkScreen, map: mapScreen}[view.name] ?
        {water: waterScreen, lab: labScreen, chain: chainScreen, talk: talkScreen, map: mapScreen}[view.name]() : homeScreen(false);
    } else {
      main = boardScreen(phaseName());
    }
    app.innerHTML = '<div class="case-app"><header class="case-top"></header><main class="case-main">' + main + '</main></div>';
    top();
    bind();
    if (view.after) {
      var after = view.after;
      view.after = null;
      after();
    }
  }

  function phaseName() {
    var name = '';
    (C().sessions || []).forEach(function(s) {
      if (s.n === S.class.session) {
        s.phases.forEach(function(p) {
          if (p.id === S.class.phase) {
            name = p.name;
          }
        });
      }
    });
    return name;
  }

  function go(name, extra) {
    view = Object.assign({name: name}, extra || {});
    render();
  }

  // ---------- the board: what the class looks at together ----------

  function boardScreen(what) {
    var url = valleyUrl();
    return '<div class="case-board">' + (url ? '<img class="case-board-art" src="' + esc(url) + '" alt="">' : '') +
      '<div class="case-board-box"><div class="case-board-big">' + esc(t('case_lookboard')) + '</div>' +
      (what ? '<div class="case-board-what">' + esc(what) + '</div>' : '') +
      (S.team ? '<div class="case-board-team">' + esc(t('case_yourteam', S.team.name)) + '</div>' : '') + '</div></div>';
  }

  // ---------- the teams: the name of the team and who carries which instrument ----------

  function teamsScreen() {
    var team = S.team;
    var out = '<div class="case-teams"><label class="case-name"><span>' + esc(t('case_teamname_label')) + '</span>' +
      '<input type="text" maxlength="40" value="' + esc(team.name) + '" data-teamname></label><div class="case-roles">';
    CORE.concat(team.members.length > 4 ? ['voice'] : []).forEach(function(r) {
      var holder = null;
      team.members.forEach(function(m) {
        if (m.roles.indexOf(r) >= 0) {
          holder = m;
        }
      });
      var mine = S.me.roles.indexOf(r) >= 0;
      out += '<button class="case-role' + (mine ? ' mine' : '') + '" data-role="' + r + '"' + (mine || r === 'voice' ? ' disabled' : '') +
        '>' + (item(ROLE_ITEM[r], 'big') || dot(r)) + '<b>' + esc(role(r).name) + '</b><span>' + esc(role(r).tool || '') + '</span><em>' +
        esc(holder ? (holder.userid === S.me.userid ? t('case_you') : holder.name) : t('case_nobody')) + '</em>' +
        (!mine && r !== 'voice' ? '<i>' + esc(t('case_takeit')) + '</i>' : '') + '</button>';
    });
    out += '</div>';
    var power = S.me.roles.filter(function(r) {
      return role(r).power;
    }).map(function(r) {
      return '<li>' + dot(r, true) + '<b>' + esc(role(r).power.name) + ':</b> ' + esc(role(r).power.what) + '</li>';
    }).join('');
    if (power) {
      out += '<div class="case-powers"><h3>' + esc(t('case_yourpower')) + '</h3><ul>' + power + '</ul></div>';
    }
    out += voicePicker();
    return out + '</div>';
  }

  /**
   * The two voices a student can choose for what they say, each heard with a line of their own.
   *
   * @param {boolean} [inline] In one line, beside the help of the valley.
   * @return {string}
   */
  function voicePicker(inline) {
    var sample = C().try.talk.q;
    if (!sayKey('me', sample, 'f') || !sayKey('me', sample, 'm')) {
      return '';
    }
    var buttons = [['f', 'case_voice_a'], ['m', 'case_voice_b']].map(function(v) {
      return '<button class="btn ' + (S.me.form === v[0] ? 'btn-main' : 'btn-soft') + '" data-form="' + v[0] + '">▶ ' +
        esc(t(v[1])) + '</button>';
    }).join('');
    if (inline) {
      return '<span class="case-voices inline"><b>' + esc(t('case_voice_title')) + ':</b>' + buttons + '</span>';
    }
    return '<div class="case-voices"><h3>' + esc(t('case_voice_title')) + '</h3><p>' + esc(t('case_voice_help')) + '</p>' +
      buttons + '</div>';
  }

  // ---------- the valley: where the team goes with its outings ----------

  function actionsAt(place) {
    var list = [];
    var p = C().places[place];
    var mine = roles();
    (p.roles || []).forEach(function(r) {
      if (mine.indexOf(r) < 0) {
        return;
      }
      if (r === 'water') {
        if (place === 'pond' || place === 'pool') {
          list.push({role: r, go: 'water', place: place, label: t(place === 'pool' ? 'case_do_pool' : 'case_do_water'), cost: 1});
        } else if (place === 'hut') {
          list.push({role: r, go: 'lab', label: t('case_do_lab'), cost: 0});
        }
      } else if (r === 'chain') {
        list.push({role: r, go: 'chain', label: t(place === 'hut' ? 'case_do_cards' : 'case_do_chain'), cost: 0});
      } else if (r === 'talk') {
        var who = whoAt(place);
        if (who) {
          list.push({role: r, go: 'talk', who: who, label: t('case_do_talk', C().speakers[who].name), cost: 1});
        }
      } else if (r === 'map') {
        if (place === 'stream' || place === 'garden') {
          list.push({role: r, go: 'map', task: 'stream', label: t('case_do_stream'), cost: 1});
        } else if (place === 'hut') {
          list.push({role: r, go: 'map', task: 'notebook', label: t('case_do_notebook'), cost: 1});
        } else if (place === 'pond') {
          list.push({role: r, go: 'map', task: 'samples', label: t('case_do_samples'), cost: 0});
        } else if (place === 'cliff') {
          list.push({role: r, go: 'map', task: 'cliff', label: t('case_do_cliff'), cost: 0});
        }
      }
    });
    return list;
  }

  function whoAt(place) {
    var found = '';
    Object.keys(C().talk).forEach(function(who) {
      if (C().talk[who].place === place) {
        found = who;
      }
    });
    return found;
  }

  function homeScreen(trying) {
    var c = C();
    var w = c.canvas[0];
    var h = c.canvas[1];
    var url = valleyUrl();
    var out = '<div class="case-valley-wrap"><div class="case-valley" style="aspect-ratio:' + w + '/' + h + '">' +
      (url ? '<img src="' + esc(url) + '" alt="' + esc(t('case_valley_alt')) + '">' : '<div class="case-noart"></div>');
    Object.keys(c.places).forEach(function(key) {
      var p = c.places[key];
      var mine = !trying && actionsAt(key).length > 0;
      out += '<button class="case-pin' + (mine ? ' mine' : '') + '" data-place="' + key + '" style="left:' +
        (100 * p.x / w) + '%;top:' + (100 * p.y / h) + '%"><span class="case-pin-dots">' +
        p.roles.map(function(r) {
          return dot(r, true);
        }).join('') + '</span><span class="case-pin-name">' + esc(p.name) + '</span></button>';
    });
    out += '</div></div>';
    if (trying) {
      out += '<div class="case-trybar">' + S.me.roles.filter(function(r) {
        return CORE.indexOf(r) >= 0;
      }).map(function(r) {
        var tried = S.team.done.tries.indexOf(S.me.userid + ':' + r) >= 0;
        return '<button class="btn ' + (tried ? 'btn-soft' : 'btn-main') + '" data-try="' + r + '">' + dot(r, true) +
          esc(t(tried ? 'case_tryagain' : 'case_try', role(r).short)) + '</button>';
      }).join('') + '</div>';
    } else {
      // Who did not choose their voice in the first session chooses it here (and can hear both before leaving).
      out += '<div class="case-help">' + esc(t('case_help_valley')) + ' <button class="case-link" data-cover>' +
        esc(t('case_cover')) + '</button>' + (!S.me.form || view.picking ? voicePicker(true) : '') + '</div>';
    }
    return out;
  }

  function placeSheet(place) {
    var p = C().places[place];
    var list = actionsAt(place);
    var html = '<div class="case-sheet-in"><h3>' + esc(p.name) + '</h3>';
    if (!list.length) {
      html += '<p>' + esc(t('case_place_others', p.roles.map(function(r) {
        return role(r).short;
      }).join(', '))) + '</p>';
    }
    list.forEach(function(a, i) {
      html += '<button class="btn btn-main case-sheet-act" data-act="' + i + '">' + dot(a.role, true) + esc(a.label) +
        '<small>' + esc(a.cost ? t('case_costs_outing') : t('case_free')) + '</small></button>';
    });
    html += '<button class="btn btn-soft" data-close>' + esc(t('case_close')) + '</button></div>';
    sheet(html, function(box) {
      box.querySelectorAll('[data-act]').forEach(function(b) {
        b.addEventListener('click', function() {
          var a = list[+b.getAttribute('data-act')];
          closeSheet();
          go(a.go, {place: a.place, who: a.who, task: a.task});
        });
      });
    });
  }

  function sheet(html, bindIt) {
    closeSheet();
    var box = document.createElement('div');
    box.className = 'case-sheet';
    box.innerHTML = html;
    document.body.appendChild(box);
    box.addEventListener('click', function(e) {
      if (e.target === box || e.target.hasAttribute('data-close')) {
        closeSheet();
      }
    });
    if (bindIt) {
      bindIt(box);
    }
  }

  function closeSheet() {
    var old = document.querySelector('.case-sheet');
    if (old) {
      old.remove();
    }
  }

  function coverSheet() {
    var others = CORE.filter(function(r) {
      return roles().indexOf(r) < 0;
    });
    var html = '<div class="case-sheet-in"><h3>' + esc(t('case_cover')) + '</h3><p>' + esc(t('case_cover_help')) + '</p>' +
      others.map(function(r) {
        return '<button class="btn btn-soft" data-cover-role="' + r + '">' + dot(r, true) + esc(role(r).name) + '</button>';
      }).join('') + '<button class="btn btn-soft" data-close>' + esc(t('case_close')) + '</button></div>';
    sheet(html, function(box) {
      box.querySelectorAll('[data-cover-role]').forEach(function(b) {
        b.addEventListener('click', function() {
          act('cover', b.getAttribute('data-cover-role')).then(function(r) {
            closeSheet();
            if (r.ok) {
              render();
            } else {
              why(r);
            }
          });
        });
      });
    });
  }

  // ---------- the analyst: a sample of the water, and the magnifier ----------

  function waterScreen() {
    var pts = C().water.points;
    var here = Object.keys(pts).filter(function(k) {
      return pts[k].place === view.place;
    });
    view.point = view.point && here.indexOf(view.point) >= 0 ? view.point : (here.length === 1 ? here[0] : '');
    var c = C();
    var shore = view.place === 'pond' && art(['scene.estanque.shore']);
    if (shore) {
      // The pond from close, with its three places to take a sample.
      var o = '<div class="case-split"><div class="case-close" style="aspect-ratio:' + c.canvas[0] + '/' + c.canvas[1] + '">' +
        '<img src="' + esc(shore) + '" alt="" style="width:100%;left:0;top:0">';
      here.forEach(function(k) {
        o += '<button class="case-site' + (view.point === k ? ' on' : '') + '" data-point="' + k + '" style="left:' +
          (100 * pts[k].sx / c.canvas[0]) + '%;top:' + (100 * pts[k].sy / c.canvas[1]) + '%"><span>' + esc(pts[k].name) +
          '</span></button>';
      });
      return o + '</div>' + waterPanel(c) + '</div>';
    }
    var url = valleyUrl();
    // The pond close: the part of the valley around the points.
    var xs = here.map(function(k) {
      return pts[k].x;
    });
    var ys = here.map(function(k) {
      return pts[k].y;
    });
    var cx = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2;
    var cy = (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2;
    var zw = 640;
    var zh = 360;
    var x0 = Math.max(0, Math.min(c.canvas[0] - zw, cx - zw / 2));
    var y0 = Math.max(0, Math.min(c.canvas[1] - zh, cy - zh / 2));
    var out = '<div class="case-split"><div class="case-close" style="aspect-ratio:16/9">' + (url ?
      '<img src="' + esc(url) + '" alt="" style="width:' + (100 * c.canvas[0] / zw) + '%;left:' + (-100 * x0 / zw) +
      '%;top:' + (-100 * y0 / zh) + '%">' : '');
    here.forEach(function(k) {
      out += '<button class="case-site' + (view.point === k ? ' on' : '') + '" data-point="' + k + '" style="left:' +
        (100 * (pts[k].x - x0) / zw) + '%;top:' + (100 * (pts[k].y - y0) / zh) + '%"><span>' + esc(pts[k].name) +
        '</span></button>';
    });
    return out + '</div>' + waterPanel(c) + '</div>';
  }

  function waterPanel(c) {
    var out = '<div class="case-panel"><h3>' + esc(t('case_hour')) + '</h3><div class="case-choices">';
    Object.keys(c.water.hours).forEach(function(h) {
      out += '<button class="btn ' + (view.hour === h ? 'btn-main' : 'btn-soft') + '" data-hour="' + h + '">' +
        esc(c.water.hours[h]) + '</button>';
    });
    out += '</div>';
    var ref = view.point && view.hour ? view.point + '.' + view.hour : '';
    var taken = ref && S.team.done.water[ref];
    if (taken) {
      out += sampleHtml(taken, view.says || '') + '<button class="btn btn-soft" data-lupa>' + item('lens') + esc(t('case_lupa')) + '</button>';
    } else {
      out += '<button class="btn btn-main case-wide" data-sample' + (ref ? '' : ' disabled') + '>' +
        esc(t('case_take_sample')) + '</button>';
      if (S.me.roles.indexOf('water') >= 0 && S.team.done.powers.indexOf('sample') < 0) {
        out += '<button class="btn btn-soft case-wide" data-sample-power' + (ref ? '' : ' disabled') + '>' +
          esc(t('case_power_sample')) + '</button>';
      }
    }
    return out + backButton() + '</div>';
  }

  function sampleHtml(v, says) {
    var shades = ['#e9efe1', '#b8cc8e', '#7f9f52', '#4f6f2e'];
    return '<div class="case-sample">' +
      '<div><span>' + item('secchi') + esc(t('case_secchi')) + '</span><b>' + esc(t('case_secchi_cm', v.secchi)) + '</b></div>' +
      '<div><span>' + item('thermometer') + esc(t('case_temp')) + '</span><b>' + esc(v.temp) + ' °C</b></div>' +
      '<div><span>' + esc(t('case_oxygen')) + '</span><b class="case-bar"><i style="width:' + (10 * v.oxygen) + '%"></i></b><em>' +
      esc(t(v.oxygen <= 2 ? 'case_oxygen_low' : v.oxygen <= 5 ? 'case_oxygen_some' : 'case_oxygen_much')) + '</em></div>' +
      '<div><span>' + item('strip') + esc(t('case_fert')) + '</span><b class="case-strip" style="background:' + shades[v.fertilizer] + '"></b><em>' +
      esc(t(['case_fert_0', 'case_fert_1', 'case_fert_2', 'case_fert_3'][v.fertilizer])) + '</em></div>' +
      (says ? '<p class="case-says">' + esc(says) + '</p>' : '') + '</div>';
  }

  function backButton() {
    return '<button class="btn btn-soft case-back" data-home>' + esc(t('case_back')) + '</button>';
  }

  // ---------- the drop: the living things of a drop of water, drawn moving ----------

  function dropCanvas(cls) {
    return '<canvas class="case-drop ' + (cls || '') + '" width="420" height="420"></canvas>';
  }

  /** @var {Object} The pictures of the drop, loaded once: each key with its image, or null while it loads or if missing. */
  var sprites = {};

  /**
   * The picture of a key, loading it the first time.
   *
   * @param {string} key
   * @return {HTMLImageElement|null}
   */
  function sprite(key) {
    if (sprites[key] === undefined) {
      var url = art([key]);
      sprites[key] = null;
      if (url) {
        var img = new Image();
        img.onload = function() {
          sprites[key] = img;
        };
        img.src = url;
      }
    }
    return sprites[key];
  }

  /** @var {Object} How big each being is drawn on a drop of 420 px, and how fast it moves (not to scale: all can be seen). */
  var BEING = {algae: [22, 0.6], dead: [20, 0.2], bacteria: [16, 0.3], daphnia: [52, 1.6], cyclops: [52, 1.2],
    rotifer: [44, 0.5], spirogyra: [46, 0.15], vorticella: [44, 0.1], paramecium: [34, 0.9], diatom: [22, 0.25]};

  /**
   * Draws a drop from a state of the lab (algae, fleas, dead, oxygen, night, and the place it comes from), moving until
   * the canvas goes. A being touched says its name and one true thing about it.
   *
   * @param {HTMLCanvasElement} canvas
   * @param {Function} state Gives the state to draw now.
   */
  function animateDrop(canvas, state) {
    var g = canvas.getContext('2d');
    var album = C().lab.album || {};
    sprite('ui.estanque.drop');
    Object.keys(BEING).concat(['bubble']).forEach(function(b) {
      sprite('drop.estanque.' + b);
    });
    var seeds = [];
    for (var i = 0; i < 160; i++) {
      seeds.push({x: Math.random(), y: Math.random(), a: Math.random() * 6.28, v: 0.2 + Math.random()});
    }
    var hits = [];
    canvas.addEventListener('click', function(e) {
      var box = canvas.getBoundingClientRect();
      var x = (e.clientX - box.left) * canvas.width / box.width;
      var y = (e.clientY - box.top) * canvas.height / box.height;
      var best = null;
      hits.forEach(function(h) {
        var d = Math.hypot(h[0] - x, h[1] - y);
        if (d <= h[2] + 6 && (!best || d < best.d)) {
          best = {d: d, being: h[3]};
        }
      });
      var a = best && album[best.being];
      if (a && a.name) {
        T.toast('<b>' + esc(a.name) + '.</b> ' + esc(a.about || ''));
      }
    });
    var t0 = performance.now();
    var frame = function(now) {
      if (!canvas.isConnected) {
        return;
      }
      var s = state();
      var k = (now - t0) / 1000;
      var R = canvas.width / 2;
      hits = [];
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.save();
      g.beginPath();
      g.arc(R, R, R - 4, 0, 6.283);
      g.clip();
      g.fillStyle = '#e6f1df';
      g.fillRect(0, 0, canvas.width, canvas.height);
      var field = sprites['ui.estanque.drop'];
      if (field) {
        g.drawImage(field, 0, 0, canvas.width, canvas.height);
      }
      var at = function(p, speed) {
        return [R + (p.x - 0.5) * 1.6 * R + Math.cos(p.a + k * speed * p.v) * 8,
          R + (p.y - 0.5) * 1.6 * R + Math.sin(p.a + k * speed * p.v) * 8];
      };
      // One being, its picture if the art pack has it, turned a little as it drifts.
      var draw = function(being, p, fallback) {
        var size = BEING[being][0];
        var q = at(p, BEING[being][1]);
        var img = sprites['drop.estanque.' + being];
        if (img) {
          g.save();
          g.translate(q[0], q[1]);
          g.rotate(Math.sin(p.a + k * 0.3 * p.v) * 0.35);
          g.drawImage(img, -size / 2, -size / 2, size, size);
          g.restore();
        } else if (fallback && !art(['drop.estanque.' + being])) {
          // Drawn by hand only without the art pack: with it, the picture comes in a moment.
          fallback(q);
        }
        hits.push([q[0], q[1], size / 2, being]);
        return q;
      };
      var n = 0;
      var many = function(being, count, fallback) {
        for (var j = 0; j < count; j++, n++) {
          draw(being, seeds[n % seeds.length], fallback);
        }
      };
      var dead = Math.min(30, Math.round(s.dead / 10));
      for (i = 0; i < dead; i++, n++) {
        var q = draw('dead', seeds[n], function(q) {
          g.fillStyle = '#9a9468';
          g.beginPath();
          g.ellipse(q[0], q[1], 6, 3, 0, 0, 6.283);
          g.fill();
        });
        // The bacteria that undo it: where something rots, oxygen goes.
        if (i % 2 === 0 && sprites['drop.estanque.bacteria']) {
          g.drawImage(sprites['drop.estanque.bacteria'], q[0] + 2, q[1] - 12, 16, 16);
          hits.push([q[0] + 10, q[1] - 4, 8, 'bacteria']);
        }
      }
      var residents = (C().lab.residents || {})[s.place || 'pond'] || {};
      Object.keys(residents).forEach(function(b) {
        if (BEING[b]) {
          many(b, residents[b]);
        }
      });
      many('algae', Math.min(60, Math.round(s.algae / 12)), function(q) {
        g.fillStyle = '#6f9a4a';
        g.beginPath();
        g.ellipse(q[0], q[1], 7, 4, 0, 0, 6.283);
        g.fill();
      });
      many('daphnia', Math.min(10, Math.round(s.fleas / 3)), function(q) {
        g.fillStyle = '#e9d9a8';
        g.strokeStyle = '#2d2a24';
        g.beginPath();
        g.ellipse(q[0], q[1], 9, 6, 0, 0, 6.283);
        g.fill();
        g.stroke();
      });
      // Oxygen rises in bubbles while there is light.
      var bubbles = s.night ? 0 : Math.min(18, Math.round(s.oxygen / 6));
      var bubble = sprites['drop.estanque.bubble'];
      for (i = 0; i < bubbles; i++) {
        var b = seeds[i * 7 % seeds.length];
        var y = (b.y * 2 * R - k * 30 * b.v) % (2 * R);
        y = y < 0 ? y + 2 * R : y;
        var r = 4 + (i % 4) * 2;
        if (bubble) {
          g.drawImage(bubble, b.x * 2 * R - r, y - r, 2 * r, 2 * r);
        } else if (!art(['drop.estanque.bubble'])) {
          g.strokeStyle = '#3d6f8e';
          g.beginPath();
          g.arc(b.x * 2 * R, y, r, 0, 6.283);
          g.stroke();
        }
        hits.push([b.x * 2 * R, y, r, 'bubble']);
      }
      if (s.night) {
        g.fillStyle = 'rgba(40, 60, 110, .18)';
        g.fillRect(0, 0, canvas.width, canvas.height);
      }
      g.restore();
      g.strokeStyle = '#555';
      g.lineWidth = 6;
      g.beginPath();
      g.arc(R, R, R - 4, 0, 6.283);
      g.stroke();
      g.lineWidth = 1;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  function lupaSheet() {
    var sample = C().water.points[view.point];
    var drop = C().lab.drops[sample.place === 'pool' ? 'pool' : 'pond'];
    var trace = Lab.run(drop, 0, 0, false, 24);
    var hour = {dawn: 23, noon: 6, evening: 12}[view.hour] || 6;
    var s = trace[hour];
    sheet('<div class="case-sheet-in case-lupa"><h3>' + esc(t('case_lupa_title')) + '</h3>' + dropCanvas() + '<p>' +
      esc(t(view.hour === 'dawn' ? 'case_lupa_dawn' : 'case_lupa_day')) + '</p><button class="btn btn-soft" data-close>' +
      esc(t('case_close')) + '</button></div>', function(box) {
      animateDrop(box.querySelector('canvas'), function() {
        // In the pond itself the fish eat the water fleas: they stay as the drop came, not as they grow in a jar.
        return {algae: s[0], fleas: drop.daphnia, dead: s[2], oxygen: s[4], night: view.hour === 'dawn',
          place: sample.place === 'pool' ? 'pool' : 'pond'};
      });
    });
  }

  // ---------- the lab: the drop under the microscope, and its challenge ----------

  function labScreen() {
    var c = C();
    var drops = S.team.done.drops;
    view.tab = view.tab || 'drop';
    view.drop = view.drop && drops.indexOf(view.drop) >= 0 ? view.drop : (drops[0] || '');
    var lab = art(['scene.estanque.lab']);
    var out = '<div class="case-split case-lab"' + (lab ? ' style="--lab:url(\'' + encodeURI(lab) + '\')"' : '') +
      '><div class="case-scope">' + dropCanvas('big') + '</div><div class="case-panel">' +
      '<div class="case-tabs"><button class="' + (view.tab === 'drop' ? 'on' : '') + '" data-tab="drop">' +
      esc(t('case_lab_tab_drop')) + '</button><button class="' + (view.tab === 'challenge' ? 'on' : '') +
      '" data-tab="challenge">' + esc(t('case_lab_tab_challenge')) + '</button></div>';
    if (view.tab === 'challenge') {
      var ch = c.lab.challenges.night;
      view.ch = view.ch || {pinches: 0, fleas: 0, filter: false};
      out += '<p>' + esc(ch.say) + '</p>' +
        stepper('pinches', t('case_lab_pinches'), view.ch.pinches) + stepper('fleas', t('case_lab_fleas'), view.ch.fleas) +
        '<button class="btn ' + (view.ch.filter ? 'btn-main' : 'btn-soft') + ' case-wide" data-filter>' +
        esc(t(view.ch.filter ? 'case_lab_filtered' : 'case_lab_filter')) + '</button>' +
        '<button class="btn btn-main case-wide" data-challenge>' + esc(t('case_lab_tryit')) + '</button>' +
        '<div class="case-graph-box"></div>';
    } else if (!view.drop) {
      out += '<p class="case-empty">' + esc(t('case_lab_nodrop')) + '</p>';
    } else {
      out += '<div class="case-choices">' + drops.map(function(d) {
        return '<button class="btn ' + (view.drop === d ? 'btn-main' : 'btn-soft') + '" data-drop="' + d + '">' +
          esc(c.lab.drops[d].name) + '</button>';
      }).join('') + '</div>';
      view.add = view.add || {};
      out += '<div class="case-choices">' +
        '<button class="btn ' + (view.add.nutrient ? 'btn-main' : 'btn-soft') + '" data-add="nutrient">' +
        esc(t('case_lab_add_nutrient')) + '</button>' +
        '<button class="btn ' + (view.add.daphnia ? 'btn-main' : 'btn-soft') + '" data-add="daphnia">' +
        esc(t('case_lab_add_daphnia')) + '</button></div>';
      var two = view.add.nutrient && view.add.daphnia;
      out += (two ? '<p class="case-warn">' + esc(t('case_lab_two')) + '</p>' : '') +
        '<button class="btn btn-main case-wide" data-day' + (two ? ' disabled' : '') + '>' + esc(t('case_lab_day')) +
        '</button><div class="case-graph-box"></div>';
      if (drops.length > 1) {
        out += '<button class="btn btn-soft case-wide" data-compare>' + esc(t('case_lab_compare')) + '</button>';
      }
    }
    out += backButton() + '</div></div>';
    return out;
  }

  function stepper(key, label, value) {
    return '<div class="case-stepper"><span>' + esc(label) + '</span><button class="btn btn-soft" data-step="' + key +
      ':-1">−</button><b>' + value + '</b><button class="btn btn-soft" data-step="' + key + ':1">+</button></div>';
  }

  function labDrop() {
    var c = C();
    if (view.tab === 'challenge') {
      return c.lab.drops[c.lab.challenges.night.drop];
    }
    return view.drop ? c.lab.drops[view.drop] : null;
  }

  /**
   * Draws the oxygen of a run hour by hour, with day and night, and the line tadpoles need.
   *
   * @param {Element} box
   * @param {number[][]} trace
   * @param {number[][]|null} base The same drop without the change, to compare the algae.
   */
  function graph(box, trace, base, upto) {
    var w = 360;
    var h = 150;
    var x = function(i) {
      return 10 + i * (w - 20) / (trace.length - 1);
    };
    var cut = function(tr) {
      return tr ? tr.slice(0, Math.max(2, (upto === undefined ? tr.length : upto + 1))) : tr;
    };
    var y = function(v) {
      return h - 20 - v * (h - 40) / 100;
    };
    var line = function(tr, k, max, colour, dash) {
      return '<polyline fill="none" stroke="' + colour + '" stroke-width="3"' + (dash ? ' stroke-dasharray="5 5"' : '') +
        ' points="' + cut(tr).map(function(s, i) {
          return x(i) + ',' + y(Math.min(100, 100 * s[k] / max));
        }).join(' ') + '"/>';
    };
    var night = x(Lab.LIGHT);
    var svg = '<svg viewBox="0 0 ' + w + ' ' + h + '" class="case-graph"><rect x="' + night + '" y="0" width="' + (w - night) +
      '" height="' + h + '" fill="rgba(60,80,120,.18)"/><text x="14" y="14">' + esc(t('case_day')) + '</text><text x="' +
      (night + 6) + '" y="14">' + esc(t('case_night')) + '</text>' +
      '<line x1="10" x2="' + (w - 10) + '" y1="' + y(Lab.NEED) + '" y2="' + y(Lab.NEED) + '" stroke="#c0532f" stroke-dasharray="4 4"/>' +
      line(trace, 4, 100, '#3d6f8e') + (base ? line(base, 0, 1200, '#9aa58a', true) + line(trace, 0, 1200, '#6f9a4a') : '') +
      '</svg><div class="case-legend"><span class="o">' + esc(t('case_legend_oxygen')) + '</span>' +
      (base ? '<span class="a">' + esc(t('case_legend_algae')) + '</span><span class="b">' + esc(t('case_legend_before')) + '</span>' : '') +
      '<span class="n">' + esc(t('case_legend_need')) + '</span></div>';
    box.innerHTML = svg;
  }

  // ---------- the chain: who eats whom, the cards of the guard, and what happens if ----------

  var NODES = {algae: [12, 84], insects: [42, 84], tadpole: [12, 52], frog: [42, 40], daphnia: [72, 70], fish: [72, 40],
    heron: [42, 10]};
  var EATS = [['algae', 'tadpole'], ['algae', 'daphnia'], ['insects', 'frog'], ['tadpole', 'frog'], ['frog', 'heron'],
    ['fish', 'heron'], ['tadpole', 'fish'], ['daphnia', 'fish']];

  function chainScreen() {
    var c = C();
    view.heron = view.heron === undefined ? 1 : view.heron;
    view.fish = view.fish === undefined ? 0 : view.fish;
    var svg = '<svg viewBox="0 0 100 100" class="case-net"><defs><marker id="case-ar" viewBox="0 0 10 10" refX="9" refY="5" ' +
      'markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>';
    EATS.forEach(function(e) {
      var a = NODES[e[0]];
      var b = NODES[e[1]];
      var dx = b[0] - a[0];
      var dy = b[1] - a[1];
      var len = Math.sqrt(dx * dx + dy * dy);
      var out = c.chain.beings[e[1]] && c.chain.beings[e[1]].outsider || c.chain.beings[e[0]] && c.chain.beings[e[0]].outsider;
      svg += '<line x1="' + (a[0] + dx * 6 / len) + '" y1="' + (a[1] + dy * 6 / len) + '" x2="' + (b[0] - dx * 7 / len) +
        '" y2="' + (b[1] - dy * 7 / len) + '" class="' + (out ? 'out' : '') + '" marker-end="url(#case-ar)"/>';
    });
    svg += '</svg>';
    var nodes = Object.keys(NODES).map(function(k) {
      var b = c.chain.beings[k];
      return '<button class="case-node' + (b.outsider ? ' out' : '') + '" data-being="' + k + '" style="left:' + NODES[k][0] +
        '%;top:' + NODES[k][1] + '%">' + esc(b.name) + '</button>';
    }).join('');
    var ref = 'heron' + view.heron + '.fish' + view.fish;
    var done = S.team.done.chain.indexOf(ref) >= 0;
    var out = '<div class="case-split"><div class="case-chain">' + svg + nodes + '<p class="case-hint">' +
      esc(t('case_chain_arrows')) + '</p></div><div class="case-panel"><h3>' + esc(t('case_chain_test')) + '</h3>' +
      yesNo('heron', c.chain.beings.heron.name, view.heron) + yesNo('fish', c.chain.beings.fish.name, view.fish) +
      '<button class="btn btn-main case-wide" data-year>' + esc(t(done ? 'case_chain_again' : 'case_chain_year')) + '</button>' +
      '<div class="case-graph-box"></div>' + backButton() + '</div></div>';
    return out;
  }

  function yesNo(key, label, value) {
    return '<div class="case-yesno"><span>' + esc(label) + '</span><button class="btn ' + (value ? 'btn-main' : 'btn-soft') +
      '" data-yn="' + key + ':1">' + esc(t('case_yes')) + '</button><button class="btn ' + (value ? 'btn-soft' : 'btn-main') +
      '" data-yn="' + key + ':0">' + esc(t('case_no')) + '</button></div>';
  }

  function seriesGraph(box, series) {
    var w = 360;
    var h = 150;
    var colours = {frog: '#4f8f3a', tadpole: '#6b5a2e', fish: '#e8893a'};
    var x = function(i) {
      return 20 + i * (w - 40) / 3;
    };
    var y = function(v) {
      return h - 22 - v * (h - 44) / 10;
    };
    var svg = '<svg viewBox="0 0 ' + w + ' ' + h + '" class="case-graph">';
    ['case_season_1', 'case_season_2', 'case_season_3', 'case_season_4'].forEach(function(k, i) {
      svg += '<text x="' + x(i) + '" y="' + (h - 4) + '" text-anchor="middle">' + esc(t(k)) + '</text>';
    });
    Object.keys(series).forEach(function(k) {
      svg += '<polyline fill="none" stroke="' + colours[k] + '" stroke-width="3" points="' + series[k].map(function(v, i) {
        return x(i) + ',' + y(v);
      }).join(' ') + '"/>';
    });
    svg += '</svg><div class="case-legend">' + Object.keys(series).map(function(k) {
      return '<span style="--c:' + colours[k] + '">' + esc(C().chain.beings[k].name) + '</span>';
    }).join('') + '</div>';
    box.innerHTML = svg;
  }

  function beingSheet(key) {
    var b = C().chain.beings[key];
    act('being', key).then(function(r) {
      found(r);
    }).catch(function() {
      // The card is read anyway.
    });
    sheet('<div class="case-sheet-in case-ficha"><h3>' + esc(t('case_ficha', b.name)) + '</h3><dl><dt>' + esc(t('case_eats')) +
      '</dt><dd>' + esc(b.eats) + '</dd><dt>' + esc(t('case_eatenby')) + '</dt><dd>' + esc(b.eatenby) + '</dd></dl><p>' +
      esc(b.about) + '</p><button class="btn btn-soft" data-close>' + esc(t('case_close')) + '</button></div>');
  }

  // ---------- the witnesses: a visit, and three questions ----------

  function talkScreen() {
    var c = C();
    var who = view.who;
    var w = c.speakers[who];
    var done = S.team.done.talk[who] || {visits: [], asked: {}, left: 0};
    var today = done.visits.indexOf(S.class.session) >= 0;
    var portrait = art(['character.estanque.' + who]);
    var out = '<div class="case-split"><div class="case-witness">' + (portrait ? '<img src="' + esc(portrait) + '" alt="">' :
      '<div class="case-face">' + esc(w.name.charAt(0)) + '</div>') + '<h3>' + esc(w.name) + '</h3><p>' + esc(w.what) + '</p>' +
      (view.answer ? '<button class="case-bubble" data-replay title="' + esc(t('case_listen')) + '">' + esc(view.answer) +
      '</button>' : '') + '</div><div class="case-panel">';
    if (!today) {
      out += '<button class="btn btn-main case-wide" data-visit>' + esc(t('case_visit', w.name)) + '</button>';
    } else if (done.left <= 0 && S.team.done.powers.indexOf('visit') < 0 && S.me.roles.indexOf('talk') >= 0) {
      out += '<p>' + esc(t('case_noasks')) + '</p><button class="btn btn-soft case-wide" data-visit-power>' +
        esc(t('case_power_visit')) + '</button>';
    } else if (done.left <= 0) {
      out += '<p>' + esc(t('case_noasks')) + '</p>';
    }
    c.talk[who].asks.forEach(function(a, i) {
      var answer = done.asked[i];
      out += '<button class="case-q' + (answer !== undefined ? ' asked' : '') + '" data-ask="' + i + '"' +
        (answer !== undefined || !today || done.left <= 0 ? ' disabled' : '') + '><b>' + esc(a.q) + '</b>' +
        (answer !== undefined ? '<span>' + esc(answer) + '</span>' : '') + '</button>';
    });
    out += backButton() + '</div></div>';
    return out;
  }

  // ---------- the map: the stream with a finger, the notebook of the guard, the samples, the cliff ----------

  function mapScreen() {
    var c = C();
    var task = view.task;
    var url = valleyUrl();
    var out = '<div class="case-split">';
    if (task === 'stream') {
      var zw = 480;
      var zh = 270;
      var x0 = 300;
      var y0 = 230;
      view.zoom = {x0: x0, y0: y0, w: zw, h: zh};
      out += '<div class="case-close case-trace" style="aspect-ratio:16/9">' + (url ? '<img src="' + esc(url) +
        '" alt="" style="width:' + (100 * c.canvas[0] / zw) + '%;left:' + (-100 * x0 / zw) + '%;top:' + (-100 * y0 / zh) + '%">' : '') +
        '<canvas width="960" height="540"></canvas></div><div class="case-panel"><p>' + esc(t('case_map_stream_help')) + '</p>' +
        '<button class="btn btn-main case-wide" data-send-trace disabled>' + esc(t('case_map_send')) + '</button>' +
        '<button class="btn btn-soft case-wide" data-clear-trace>' + esc(t('case_map_clear')) + '</button>';
    } else if (task === 'notebook') {
      out += '<div class="case-guardbook"><h3>' + esc(t('case_guardbook')) + '</h3>' + (view.read ? '<table>' +
        [['case_dec', 4], ['case_jan', 2], ['case_feb', 3]].map(function(r) {
          return '<tr><td>' + esc(t(r[0])) + '</td><td>' + esc(t('case_min', r[1])) + '</td></tr>';
        }).join('') + '</table><p>' + esc(t('case_guardbook_note')) + '</p>' : '<p>' + esc(t('case_guardbook_closed')) + '</p>') +
        '</div><div class="case-panel">' + (view.read ? '' : '<button class="btn btn-main case-wide" data-read>' +
        esc(t('case_map_read')) + '</button>');
    } else {
      out += '<div class="case-valley-wrap"><div class="case-valley" style="aspect-ratio:' + c.canvas[0] + '/' + c.canvas[1] + '">' +
        (url ? '<img src="' + esc(url) + '" alt="">' : '');
      if (task === 'samples') {
        var shades = ['#e9efe1', '#b8cc8e', '#7f9f52', '#4f6f2e'];
        Object.keys(S.team.done.water).forEach(function(ref) {
          var p = c.water.points[ref.split('.')[0]];
          var v = S.team.done.water[ref];
          out += '<span class="case-mark" style="left:' + (100 * p.x / c.canvas[0]) + '%;top:' + (100 * p.y / c.canvas[1]) +
            '%;background:' + shades[v.fertilizer] + '"></span>';
        });
      }
      out += '</div></div><div class="case-panel"><p>' + esc(t('case_map_' + task + '_help')) + '</p>' +
        '<button class="btn btn-main case-wide" data-map="' + task + '">' + esc(t('case_map_' + task + '_do')) + '</button>';
    }
    out += backButton() + '</div></div>';
    return out;
  }

  function bindTrace() {
    var box = app.querySelector('.case-trace');
    if (!box) {
      return;
    }
    var canvas = box.querySelector('canvas');
    var g = canvas.getContext('2d');
    var points = [];
    var down = false;
    var send = app.querySelector('[data-send-trace]');
    var pos = function(e) {
      var r = canvas.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    };
    var draw = function() {
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.strokeStyle = '#c0532f';
      g.lineWidth = 8;
      g.lineCap = 'round';
      g.setLineDash([16, 12]);
      g.beginPath();
      points.forEach(function(p, i) {
        g[i ? 'lineTo' : 'moveTo'](p[0] * canvas.width, p[1] * canvas.height);
      });
      g.stroke();
    };
    canvas.addEventListener('pointerdown', function(e) {
      down = true;
      points = [pos(e)];
      canvas.setPointerCapture(e.pointerId);
      draw();
    });
    canvas.addEventListener('pointermove', function(e) {
      if (down) {
        points.push(pos(e));
        draw();
      }
    });
    canvas.addEventListener('pointerup', function() {
      down = false;
      send.disabled = points.length < 4;
    });
    app.querySelector('[data-clear-trace]').addEventListener('click', function() {
      points = [];
      draw();
      send.disabled = true;
    });
    send.addEventListener('click', function() {
      var z = view.zoom;
      var trace = points.filter(function(p, i) {
        return i % 2 === 0 || i === points.length - 1;
      }).map(function(p) {
        return [Math.round(z.x0 + p[0] * z.w), Math.round(z.y0 + p[1] * z.h)];
      });
      send.disabled = true;
      act('map', 'stream', {trace: trace}).then(function(r) {
        if (!r.ok) {
          why(r);
          return;
        }
        if (r.followed) {
          found(r);
        } else {
          T.toast(esc(t('case_map_notfollowed')), true);
        }
        render();
      });
    });
  }

  // ---------- the notebook: the proofs of the team under each suspicion, for or against ----------

  function notebookScreen() {
    var c = C();
    var cards = S.team.cards;
    var out = '<div class="case-notebook"><div class="case-cols">';
    SUSP.forEach(function(s) {
      out += '<section><h3>' + esc(c.suspicions[s]) + '</h3>';
      ['for', 'against'].forEach(function(side) {
        out += '<div class="case-zone" data-zone="' + s + ':' + side + '"><small>' + esc(t('case_' + side)) + '</small>' +
          cards.filter(function(cd) {
            return cd.places.indexOf(s + ':' + side) >= 0;
          }).map(function(cd) {
            return cardHtml(cd, view.picked === cd.card ? ' picked' : '');
          }).join('') + '</div>';
      });
      out += '</section>';
    });
    out += '</div><div class="case-tray"><h3>' + esc(t('case_unplaced')) + '</h3>';
    var loose = cards.filter(function(cd) {
      return !cd.places.length;
    });
    out += loose.length ? loose.map(function(cd) {
      return cardHtml(cd, view.picked === cd.card ? ' picked' : '');
    }).join('') : '<p class="case-empty">' + esc(t(cards.length ? 'case_allplaced' : 'case_nocards')) + '</p>';
    out += '</div><label class="case-missing"><span>' + esc(t('case_missing')) + '</span><textarea maxlength="400" data-missing>' +
      esc(S.team.note) + '</textarea></label><p class="case-hint">' + esc(t(view.picked ? 'case_nb_picked' : 'case_nb_help')) +
      '</p>' + (mode() === 'investigate' ? backButton() : '') + '</div>';
    return out;
  }

  // ---------- the try of each instrument, in the first session ----------

  function tryScreen() {
    var r = view.role;
    var data = view.data || {};
    var out = '<div class="case-split"><div class="case-panel case-tryit"><h3>' + dot(r) + esc(role(r).name) + '</h3>';
    if (r === 'water') {
      out += '<p>' + esc(data.name) + '</p>' + sampleHtml(data, data.says);
    } else if (r === 'talk') {
      out += '<p><b>' + esc(data.q) + '</b></p><div class="case-bubble">' + esc(data.a) + '</div>';
    } else if (r === 'chain') {
      var b = C().chain.beings[data.being];
      out += '<h4>' + esc(t('case_ficha', b.name)) + '</h4><p>' + esc(b.about) + '</p>';
    } else {
      out += '<p>' + esc(data.says) + '</p>';
    }
    out += '<p class="case-hint">' + esc(t('case_try_note')) + '</p>' + backButton() + '</div></div>';
    return out;
  }

  // ---------- what each screen does on a touch ----------

  function bind() {
    app.querySelectorAll('.case-main [data-go]').forEach(function(b) {
      b.addEventListener('click', function() {
        go(b.getAttribute('data-go'));
      });
    });
    app.querySelectorAll('[data-home]').forEach(function(b) {
      b.addEventListener('click', function() {
        go('home');
      });
    });
    app.querySelectorAll('[data-place]').forEach(function(b) {
      b.addEventListener('click', function() {
        if (mode() === 'investigate') {
          placeSheet(b.getAttribute('data-place'));
        } else {
          T.toast(esc(C().places[b.getAttribute('data-place')].name));
        }
      });
    });
    var cover = app.querySelector('[data-cover]');
    if (cover) {
      cover.addEventListener('click', coverSheet);
    }
    app.querySelectorAll('[data-try]').forEach(function(b) {
      b.addEventListener('click', function() {
        var r = b.getAttribute('data-try');
        act('try', r).then(function(res) {
          if (res.ok) {
            go('try', {role: r, data: res.try});
            var d = res.try || {};
            speak(r === 'talk' ? [['me', d.q], [d.who || C().try.talk.who, d.a]] : [['me', d.says]]);
          } else {
            why(res);
          }
        });
      });
    });
    bindTeams();
    bindWater();
    bindLab();
    bindChain();
    bindTalk();
    bindMap();
    bindNotebook();
  }

  function bindTeams() {
    var name = app.querySelector('[data-teamname]');
    if (name) {
      name.addEventListener('change', function() {
        act('name', '', {name: name.value}).then(function(r) {
          if (r.ok) {
            T.toast(esc(t('case_saved')));
          }
        });
      });
    }
    app.querySelectorAll('.case-role[data-role]:not([disabled])').forEach(function(b) {
      b.addEventListener('click', function() {
        act('role', b.getAttribute('data-role')).then(function(r) {
          if (r.ok) {
            render();
          } else {
            why(r);
          }
        });
      });
    });
    app.querySelectorAll('[data-form]').forEach(function(b) {
      b.addEventListener('click', function() {
        var form = b.getAttribute('data-form');
        view.picking = view.name === 'home';
        speak([['me', C().try.talk.q, form]]);
        if (S.me.form !== form) {
          act('form', form).then(function(r) {
            if (r.ok) {
              render();
            }
          });
        }
      });
    });
  }

  function bindWater() {
    if (view.name !== 'water') {
      return;
    }
    app.querySelectorAll('[data-point]').forEach(function(b) {
      b.addEventListener('click', function() {
        view.point = b.getAttribute('data-point');
        view.says = '';
        render();
      });
    });
    app.querySelectorAll('[data-hour]').forEach(function(b) {
      b.addEventListener('click', function() {
        view.hour = b.getAttribute('data-hour');
        view.says = '';
        render();
      });
    });
    var sample = function(power) {
      act('water', view.point + '.' + view.hour, {power: power ? 1 : 0}).then(function(r) {
        if (!r.ok) {
          why(r);
          return;
        }
        view.says = r.says;
        found(r);
        render();
        speak([['me', r.says]]);
      });
    };
    var b = app.querySelector('[data-sample]');
    if (b) {
      b.addEventListener('click', function() {
        sample(false);
      });
    }
    b = app.querySelector('[data-sample-power]');
    if (b) {
      b.addEventListener('click', function() {
        sample(true);
      });
    }
    b = app.querySelector('[data-lupa]');
    if (b) {
      b.addEventListener('click', lupaSheet);
    }
  }

  function bindLab() {
    if (view.name !== 'lab') {
      return;
    }
    var canvas = app.querySelector('.case-scope canvas');
    var drop = labDrop();
    var now = drop ? [drop.algae, drop.daphnia, drop.dead, drop.nutrient, drop.oxygen] : [0, 0, 0, 0, 60];
    view.shown = view.shown || null;
    if (canvas) {
      animateDrop(canvas, function() {
        var s = view.shown || now;
        return {algae: s[0], fleas: s[1], dead: s[2], oxygen: s[4], night: view.night,
          place: view.tab === 'challenge' ? 'pond' : view.drop};
      });
    }
    app.querySelectorAll('[data-tab]').forEach(function(b) {
      b.addEventListener('click', function() {
        view.tab = b.getAttribute('data-tab');
        view.shown = null;
        render();
        if (view.tab === 'challenge') {
          speak([['andres', C().lab.challenges.night.say]]);
        }
      });
    });
    app.querySelectorAll('[data-drop]').forEach(function(b) {
      b.addEventListener('click', function() {
        view.drop = b.getAttribute('data-drop');
        view.shown = null;
        render();
      });
    });
    app.querySelectorAll('[data-add]').forEach(function(b) {
      b.addEventListener('click', function() {
        var k = b.getAttribute('data-add');
        view.add[k] = !view.add[k];
        render();
      });
    });
    app.querySelectorAll('[data-step]').forEach(function(b) {
      b.addEventListener('click', function() {
        var p = b.getAttribute('data-step').split(':');
        view.ch[p[0]] = Math.max(0, Math.min(3, view.ch[p[0]] + (+p[1])));
        render();
      });
    });
    var f = app.querySelector('[data-filter]');
    if (f) {
      f.addEventListener('click', function() {
        view.ch.filter = !view.ch.filter;
        render();
      });
    }
    var play = function(trace, base, done) {
      var box = app.querySelector('.case-graph-box');
      var i = 0;
      var tick = function() {
        if (!box.isConnected) {
          return;
        }
        view.shown = trace[i];
        view.night = i % 24 >= Lab.LIGHT;
        graph(box, trace, base, i);
        i++;
        if (i < trace.length) {
          setTimeout(tick, 180);
        } else if (done) {
          done();
        }
      };
      tick();
    };
    var day = app.querySelector('[data-day]');
    if (day) {
      day.addEventListener('click', function() {
        var change = view.add.nutrient ? 'nutrient' : view.add.daphnia ? 'daphnia' : 'night';
        var trace = Lab.run(drop, change === 'nutrient' ? 1 : 0, change === 'daphnia' ? 1 : 0, false, 24);
        var base = change === 'night' ? null : Lab.run(drop, 0, 0, false, 24);
        day.disabled = true;
        play(trace, base, function() {
          var ref = view.drop + '.' + change;
          var keep = document.createElement('button');
          keep.className = 'btn btn-main case-wide';
          var had = S.team.done.lab.indexOf(ref) >= 0;
          keep.textContent = t(had ? 'case_lab_had' : 'case_lab_keep');
          keep.disabled = had;
          app.querySelector('.case-graph-box').appendChild(keep);
          keep.addEventListener('click', function() {
            keep.disabled = true;
            act('lab', ref).then(function(r) {
              if (r.ok) {
                found(r);
              } else {
                why(r);
              }
            });
          });
          day.disabled = false;
        });
      });
    }
    var cmp = app.querySelector('[data-compare]');
    if (cmp) {
      cmp.addEventListener('click', function() {
        var d = C().lab.drops;
        sheet('<div class="case-sheet-in case-two"><h3>' + esc(t('case_lab_compare')) + '</h3><div>' +
          '<figure>' + dropCanvas() + '<figcaption>' + esc(d.pond.name) + '</figcaption></figure>' +
          '<figure>' + dropCanvas() + '<figcaption>' + esc(d.pool.name) + '</figcaption></figure></div><p>' +
          esc(t('case_lab_compare_help')) + '</p><button class="btn btn-main" data-keep-compare>' + esc(t('case_lab_keep')) +
          '</button><button class="btn btn-soft" data-close>' + esc(t('case_close')) + '</button></div>', function(box) {
          var cs = box.querySelectorAll('canvas');
          animateDrop(cs[0], function() {
            return {algae: d.pond.algae, fleas: d.pond.daphnia, dead: d.pond.dead, oxygen: d.pond.oxygen, place: 'pond'};
          });
          animateDrop(cs[1], function() {
            return {algae: d.pool.algae, fleas: d.pool.daphnia, dead: d.pool.dead, oxygen: d.pool.oxygen, place: 'pool'};
          });
          box.querySelector('[data-keep-compare]').addEventListener('click', function(e) {
            e.target.disabled = true;
            act('lab', 'both.compare').then(function(r) {
              if (r.ok) {
                found(r);
              } else {
                why(r);
              }
            });
          });
        });
      });
    }
    var ch = app.querySelector('[data-challenge]');
    if (ch) {
      ch.addEventListener('click', function() {
        var trace = Lab.run(drop, view.ch.pinches, view.ch.fleas, view.ch.filter, 24);
        ch.disabled = true;
        play(trace, null, function() {
          act('challenge', 'night', view.ch).then(function(r) {
            ch.disabled = false;
            var box = app.querySelector('.case-graph-box');
            if (box) {
              box.insertAdjacentHTML('beforeend', '<p class="' + (r.won ? 'case-won' : 'case-warn') + '">' +
                esc(t(r.won ? 'case_lab_won' : 'case_lab_lost')) + '</p>');
            }
          });
        });
      });
    }
  }

  function bindChain() {
    if (view.name !== 'chain') {
      return;
    }
    app.querySelectorAll('[data-being]').forEach(function(b) {
      b.addEventListener('click', function() {
        beingSheet(b.getAttribute('data-being'));
      });
    });
    app.querySelectorAll('[data-yn]').forEach(function(b) {
      b.addEventListener('click', function() {
        var p = b.getAttribute('data-yn').split(':');
        view[p[0]] = +p[1];
        render();
      });
    });
    var year = app.querySelector('[data-year]');
    if (year) {
      year.addEventListener('click', function() {
        year.disabled = true;
        act('chain', 'heron' + view.heron + '.fish' + view.fish).then(function(r) {
          year.disabled = false;
          if (!r.ok) {
            why(r);
            return;
          }
          found(r);
          seriesGraph(app.querySelector('.case-graph-box'), r.series);
        });
      });
    }
  }

  function bindTalk() {
    if (view.name !== 'talk') {
      return;
    }
    var visit = function(power) {
      act('visit', view.who, {power: power ? 1 : 0}).then(function(r) {
        if (r.ok) {
          view.answer = '';
          render();
        } else {
          why(r);
        }
      });
    };
    var b = app.querySelector('[data-visit]');
    if (b) {
      b.addEventListener('click', function() {
        visit(false);
      });
    }
    b = app.querySelector('[data-visit-power]');
    if (b) {
      b.addEventListener('click', function() {
        visit(true);
      });
    }
    b = app.querySelector('[data-replay]');
    if (b) {
      b.addEventListener('click', function() {
        speak([[view.who, view.answer]]);
      });
    }
    app.querySelectorAll('[data-ask]:not([disabled])').forEach(function(q) {
      q.addEventListener('click', function() {
        act('ask', view.who + '.' + q.getAttribute('data-ask')).then(function(r) {
          if (!r.ok) {
            why(r);
            return;
          }
          view.answer = r.answer;
          found(r);
          render();
          speak([['me', C().talk[view.who].asks[+q.getAttribute('data-ask')].q], [view.who, r.answer]]);
        });
      });
    });
  }

  function bindMap() {
    if (view.name !== 'map') {
      return;
    }
    bindTrace();
    var b = app.querySelector('[data-read]');
    if (b) {
      b.addEventListener('click', function() {
        act('map', 'notebook').then(function(r) {
          if (!r.ok) {
            why(r);
            return;
          }
          view.read = true;
          found(r);
          render();
        });
      });
    }
    b = app.querySelector('[data-map]');
    if (b) {
      b.addEventListener('click', function() {
        act('map', view.task).then(function(r) {
          if (!r.ok) {
            why(r);
            return;
          }
          found(r);
          render();
        });
      });
    }
  }

  function bindNotebook() {
    var missing = app.querySelector('[data-missing]');
    if (missing) {
      missing.addEventListener('focus', function() {
        view.holding = true;
      });
      missing.addEventListener('blur', function() {
        view.holding = false;
        act('notetext', '', {text: missing.value}).catch(function() {
          // Kept on the next try.
        });
      });
    }
    app.querySelectorAll('.case-notebook [data-card]').forEach(function(el) {
      el.addEventListener('click', function(e) {
        e.stopPropagation();
        var key = el.getAttribute('data-card');
        view.picked = view.picked === key ? null : key;
        view.holding = !!view.picked;
        render();
      });
    });
    app.querySelectorAll('[data-zone]').forEach(function(z) {
      z.addEventListener('click', function() {
        if (!view.picked) {
          return;
        }
        var c = cardOf(view.picked);
        var place = z.getAttribute('data-zone');
        var susp = place.split(':')[0];
        // One side for each suspicion: the touch puts it there, or takes it out if it was there.
        var places = c.places.filter(function(p) {
          return p.split(':')[0] !== susp;
        });
        if (c.places.indexOf(place) < 0) {
          places.push(place);
        }
        c.places = places;
        view.picked = null;
        view.holding = false;
        render();
        act('note', c.card, {places: places}).catch(function() {
          load();
        });
      });
    });
    var tray = app.querySelector('.case-tray');
    if (tray) {
      tray.addEventListener('click', function(e) {
        if (view.picked && !e.target.closest('[data-card]')) {
          var c = cardOf(view.picked);
          c.places = [];
          act('note', c.card, {places: []});
          view.picked = null;
          view.holding = false;
          render();
        }
      });
    }
  }

  // ---------- start ----------

  app.innerHTML = '<div class="case-app"><main class="case-main"><p class="case-empty">' + esc(t('case_loading')) + '</p></main></div>';
  load().catch(function(e) {
    app.innerHTML = '<div class="case-app"><main class="case-main"><p class="case-empty">' + esc(e.message) + '</p></main></div>';
  });
})();
