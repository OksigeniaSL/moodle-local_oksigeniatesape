/**
 * Tesapé: the copilot of a case, on the device of the teacher. The session phase by phase with its time and what to do
 * and say now; the teams, made from the list of the class and changed by moving names; and each team live: its outings,
 * its proofs, who has been still a while and the ideas that show in its notebook, with a question to ask, never the
 * answer. It suggests and does not oblige.
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function() {
  'use strict';

  var T = window.Tesape;
  var cfg = T.cfg;
  var app = document.getElementById('app');
  var esc = T.esc;
  var t = T.t;

  /**
   * A text with a number in it, in the singular when it is one (its key ending in 1).
   *
   * @param {string} key
   * @param {number} n
   * @return {string}
   */
  function tn(key, n) {
    return t(n === 1 ? key + '1' : key, n);
  }
  var L = null;
  var editing = null;
  var picked = null;
  var busy = false;
  var ROLE_COLOUR = {water: '#3d6f8e', chain: '#7a5a9a', talk: '#b0602f', map: '#4f7f4f', voice: '#8a7a3a'};
  var ROLE_LETTER = {water: 'A', chain: 'C', talk: 'E', map: 'M', voice: 'P'};

  function call(action, data) {
    busy = true;
    return T.api('case_teach', {courseid: cfg.courseid, action: action, data: JSON.stringify(data || {})}).then(function(d) {
      busy = false;
      return JSON.parse(d.data);
    }, function(e) {
      busy = false;
      T.toast(esc(e.message), true);
      throw e;
    });
  }

  function refresh() {
    return call('live').then(function(live) {
      L = live;
      if (!editing) {
        render();
      }
    });
  }

  setInterval(function() {
    if (!document.hidden && !busy && !editing) {
      refresh().catch(function() {
        // The next look will tell.
      });
    }
  }, 5000);

  function session(n) {
    var found = null;
    L.sessions.forEach(function(s) {
      if (s.n === n) {
        found = s;
      }
    });
    return found || {n: n, name: '', phases: []};
  }

  function phaseIndex() {
    var phases = session(L.class.session).phases;
    for (var i = 0; i < phases.length; i++) {
      if (phases[i].id === L.class.phase) {
        return i;
      }
    }
    return 0;
  }

  function dot(r) {
    return '<span class="case-dot small" style="background:' + ROLE_COLOUR[r] + '">' + ROLE_LETTER[r] + '</span>';
  }

  function render() {
    if (!L) {
      return;
    }
    var s = session(L.class.session);
    var i = phaseIndex();
    var phase = s.phases[i] || {};
    var total = s.phases.reduce(function(a, p) {
      return a + (p.minutes || 0);
    }, 0) || 1;
    var minute = Math.floor(L.class.since / 60);
    var before = s.phases.slice(0, i).reduce(function(a, p) {
      return a + (p.minutes || 0);
    }, 0);
    var timeline = '<div class="cp-time">' + s.phases.map(function(p, k) {
      return '<button class="cp-seg' + (k === i ? ' on' : '') + (k < i ? ' past' : '') + '" data-phase="' + esc(p.id) +
        '" style="flex:' + (p.minutes || 1) + '">' + esc(p.name) + ' · ' + (p.minutes || 0) + '\'</button>';
    }).join('') + '<i class="cp-needle" style="left:' + Math.min(100, 100 * (before + Math.min(minute, phase.minutes || 0)) / total) +
      '%"></i></div>';
    var sessions = L.sessions.map(function(x) {
      return '<button class="btn ' + (x.n === L.class.session ? 'btn-main' : 'btn-soft') + '" data-session="' + x.n + '">' +
        esc(t('case_cp_session', {n: x.n, name: x.name})) + '</button>';
    }).join('');
    var head = '<header class="case-top cp-top"><div class="case-say">' + esc(t('case_cp_now', {session: s.name,
      phase: phase.name || '', minute: minute, minutes: phase.minutes || 0})) + '</div><div class="case-team">' +
      '<a class="btn btn-soft" href="' + esc(cfg.board) + '" target="_blank" rel="noopener">' + esc(t('case_cp_board')) + '</a>' +
      '<a class="btn btn-soft" href="' + esc(cfg.classic) + '">' + esc(t('case_cp_classic')) + '</a></div></header>';
    var now = '<section class="cp-now"><h3>' + esc(t('case_cp_ahora')) + '</h3>' +
      (phase.say ? '<p class="case-says">' + esc(phase.say) + '</p>' : '') +
      (phase.question ? '<p><b>' + esc(t('case_cp_question')) + '</b> ' + esc(phase.question) + '</p>' : '') +
      '<ul>' + (phase.tips || []).map(function(tip) {
        return '<li>' + esc(tip) + '</li>';
      }).join('') + '</ul>' +
      (phase.id === 'jars' ? '<button class="btn ' + (L.class.jarsat ? 'btn-soft' : 'btn-main') + '" data-jars>' +
        esc(L.class.jarsat ? t('case_cp_jars_done', T.date(L.class.jarsat * 1000)) : t('case_cp_jars')) + '</button>' : '') +
      '<div class="cp-move">' + (i > 0 ? '<button class="btn btn-soft" data-step="-1">' + esc(t('case_cp_prev')) + '</button>' : '') +
      (i < s.phases.length - 1 ? '<button class="btn btn-main" data-step="1">' + esc(t('case_cp_next', s.phases[i + 1].name)) +
        '</button>' : '') + '</div></section>';
    var next = '<section class="cp-next"><h3>' + esc(t('case_cp_nexttime')) + '</h3>' + (s.next ? '<p>' + esc(s.next) + '</p>' : '') +
      (s.homework ? '<p>' + esc(s.homework) + '</p>' : '') + '<div class="cp-sessions">' + sessions + '</div></section>';
    var teams = L.teams.length ? teamCards(phase) : '<section class="cp-noteams"><p>' + esc(tn('case_cp_noteams', L.loose.length)) +
      '</p><button class="btn btn-main" data-propose>' + esc(t('case_cp_make')) + '</button></section>';
    app.innerHTML = '<div class="case-app">' + head + '<main class="case-main cp">' + timeline +
      '<div class="cp-grid"><div class="cp-side">' + now + next + '</div><div class="cp-teams">' + teams + '</div></div></main></div>';
    bind();
  }

  function teamCards(phase) {
    var out = '<div class="cp-teamhead"><h3>' + esc(tn('case_cp_teams', L.teams.length)) + '</h3><button class="btn btn-soft" data-edit>' +
      esc(t('case_cp_edit')) + '</button></div>';
    if (L.loose.length) {
      out += '<p class="case-warn">' + esc(t('case_cp_loose', L.loose.map(function(u) {
        return u.name;
      }).join(', '))) + '</p>';
    }
    out += '<div class="cp-cards">';
    L.teams.forEach(function(team) {
      var still = L.outings && team.still !== null && team.still > 480;
      var flag = team.ideas.length || still;
      out += '<article class="cp-card' + (flag ? ' flag' : '') + '"><h4>' + esc(team.name) + '</h4><ul class="cp-members">' +
        team.members.map(function(m) {
          return '<li>' + m.roles.map(dot).join('') + ' ' + esc(m.name) + '</li>';
        }).join('') + '</ul>';
      if (L.outings) {
        out += '<div class="case-outings">';
        for (var k = 0; k < L.outings; k++) {
          out += '<i class="' + (k < team.used ? 'on' : '') + '"></i>';
        }
        out += '</div>';
      }
      out += '<p>' + esc(tn('case_cp_cards', team.cards)) + '</p><div class="cp-susp">' + Object.keys(L.suspicions).map(function(sk) {
        var b = team.by[sk] || {found: 0};
        return '<span class="' + (b.found ? '' : 'none') + '">' + esc(L.suspicions[sk]) + ' <b>' + b.found + '</b></span>';
      }).join('') + '</div>';
      if (still) {
        out += '<p class="cp-flag">' + esc(t('case_cp_still', Math.floor(team.still / 60))) + '</p>';
      }
      team.ideas.forEach(function(idea) {
        out += '<p class="cp-idea"><b>' + esc(t('case_cp_idea')) + '</b> ' + esc(idea.say) + '</p>';
      });
      if (phase.outings && L.class.since > 1200) {
        Object.keys(L.suspicions).forEach(function(sk) {
          if (!(team.by[sk] || {}).found) {
            out += '<p class="cp-idea">' + esc(t('case_cp_nobody', L.suspicions[sk])) + '</p>';
          }
        });
      }
      if (team.note) {
        out += '<p class="cp-note">' + esc(t('case_cp_missing')) + ' ' + esc(team.note) + '</p>';
      }
      out += '</article>';
    });
    return out + '</div>';
  }

  // ---------- making the teams: move a name by touching it and then its new team ----------

  function editor() {
    var out = '<div class="case-app"><header class="case-top"><div class="case-say">' + esc(t('case_cp_editsay')) + '</div>' +
      '<div class="case-team"><button class="btn btn-soft" data-cancel>' + esc(t('case_cp_cancel')) + '</button>' +
      '<button class="btn btn-main" data-save>' + esc(t('case_cp_save')) + '</button></div></header><main class="case-main">' +
      '<div class="cp-edit">';
    editing.teams.forEach(function(team, i) {
      out += '<section class="cp-eteam" data-team="' + i + '"><input type="text" maxlength="40" value="' + esc(team.name) +
        '" data-tname="' + i + '"><div class="cp-chips">' + team.members.map(function(m) {
          return '<button class="cp-chip' + (picked === m.userid ? ' on' : '') + '" data-user="' + m.userid + '">' + esc(m.name) +
            '</button>';
        }).join('') + '</div><small>' + esc(t('case_cp_size', team.members.length)) + '</small></section>';
    });
    out += '<section class="cp-eteam loose" data-team="-1"><h4>' + esc(t('case_cp_loosehead')) + '</h4><div class="cp-chips">' +
      editing.loose.map(function(m) {
        return '<button class="cp-chip' + (picked === m.userid ? ' on' : '') + '" data-user="' + m.userid + '">' + esc(m.name) +
          '</button>';
      }).join('') + '</div></section><button class="btn btn-soft" data-addteam>' + esc(t('case_cp_addteam')) + '</button>' +
      '</div><p class="case-hint">' + esc(t('case_cp_edithelp')) + '</p></main></div>';
    app.innerHTML = out;
    app.querySelectorAll('[data-user]').forEach(function(b) {
      b.addEventListener('click', function(e) {
        e.stopPropagation();
        var id = +b.getAttribute('data-user');
        picked = picked === id ? null : id;
        editor();
      });
    });
    app.querySelectorAll('[data-team]').forEach(function(sec) {
      sec.addEventListener('click', function() {
        if (picked === null) {
          return;
        }
        var who = null;
        editing.teams.concat([{members: editing.loose}]).forEach(function(team) {
          team.members = team.members.filter(function(m) {
            if (m.userid === picked) {
              who = m;
              return false;
            }
            return true;
          });
        });
        var i = +sec.getAttribute('data-team');
        (i < 0 ? editing.loose : editing.teams[i].members).push(who);
        picked = null;
        editor();
      });
    });
    app.querySelectorAll('[data-tname]').forEach(function(inp) {
      inp.addEventListener('click', function(e) {
        e.stopPropagation();
      });
      inp.addEventListener('change', function() {
        editing.teams[+inp.getAttribute('data-tname')].name = inp.value;
      });
    });
    app.querySelector('[data-addteam]').addEventListener('click', function() {
      editing.teams.push({id: 0, name: t('case_cp_newteam', editing.teams.length + 1), members: []});
      editor();
    });
    app.querySelector('[data-cancel]').addEventListener('click', function() {
      editing = null;
      picked = null;
      render();
    });
    app.querySelector('[data-save]').addEventListener('click', function() {
      var teams = editing.teams.filter(function(team) {
        return team.members.length;
      }).map(function(team) {
        return {id: team.id || 0, name: team.name, members: team.members.map(function(m) {
          return m.userid;
        })};
      });
      call('teams', {teams: teams}).then(function(live) {
        editing = null;
        picked = null;
        L = live;
        render();
        T.toast(esc(t('case_saved')));
      });
    });
  }

  function bind() {
    app.querySelectorAll('[data-phase]').forEach(function(b) {
      b.addEventListener('click', function() {
        call('move', {session: L.class.session, phase: b.getAttribute('data-phase')}).then(function(live) {
          L = live;
          render();
        });
      });
    });
    app.querySelectorAll('[data-step]').forEach(function(b) {
      b.addEventListener('click', function() {
        var phases = session(L.class.session).phases;
        var target = phases[phaseIndex() + (+b.getAttribute('data-step'))];
        call('move', {session: L.class.session, phase: target.id}).then(function(live) {
          L = live;
          render();
        });
      });
    });
    app.querySelectorAll('[data-session]').forEach(function(b) {
      b.addEventListener('click', function() {
        var s = session(+b.getAttribute('data-session'));
        call('move', {session: s.n, phase: s.phases[0].id}).then(function(live) {
          L = live;
          render();
        });
      });
    });
    var jars = app.querySelector('[data-jars]');
    if (jars) {
      jars.addEventListener('click', function() {
        call('jars').then(function(live) {
          L = live;
          render();
        });
      });
    }
    var propose = app.querySelector('[data-propose]');
    if (propose) {
      propose.addEventListener('click', function() {
        call('propose').then(function(p) {
          editing = {teams: p.teams.map(function(team) {
            return {id: 0, name: team.name, members: team.members};
          }), loose: []};
          editor();
        });
      });
    }
    var edit = app.querySelector('[data-edit]');
    if (edit) {
      edit.addEventListener('click', function() {
        editing = {teams: L.teams.map(function(team) {
          return {id: team.id, name: team.name, members: team.members.map(function(m) {
            return {userid: m.userid, name: m.name};
          })};
        }), loose: L.loose.slice()};
        editor();
      });
    }
  }

  app.innerHTML = '<div class="case-app"><main class="case-main"><p class="case-empty">' + esc(t('case_loading')) + '</p></main></div>';
  refresh().catch(function(e) {
    app.innerHTML = '<div class="case-app"><main class="case-main"><p class="case-empty">' + esc(e.message) + '</p></main></div>';
  });
})();
