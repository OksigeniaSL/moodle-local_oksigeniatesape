/**
 * Tesapé: the board of a case, projected for the whole class. It follows the phase the teacher moves: the letter of who
 * asked for help (with the sound of the place before and now), the teams, the jars, the question of the closing, the
 * day of investigation and, at its end, the suspicions with what each team has found.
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
  var L = null;
  var shown = '';
  var audio = null;
  var ROLE_COLOUR = {water: '#3d6f8e', chain: '#7a5a9a', talk: '#b0602f', map: '#4f7f4f', voice: '#8a7a3a'};
  var ROLE_LETTER = {water: 'A', chain: 'C', talk: 'E', map: 'M', voice: 'P'};

  function refresh() {
    return T.api('case_teach', {courseid: cfg.courseid, action: 'live', data: '{}'}).then(function(d) {
      L = JSON.parse(d.data);
      var key = JSON.stringify([L.class.session, L.class.phase, phase().board === 'letter' ? '' : L.teams]);
      if (key !== shown) {
        shown = key;
        render();
      }
    });
  }

  setInterval(function() {
    if (!document.hidden) {
      refresh().catch(function() {
        // The next look will tell.
      });
    }
  }, 4000);

  function phase() {
    var found = {};
    L.sessions.forEach(function(s) {
      if (s.n === L.class.session) {
        s.phases.forEach(function(p) {
          if (p.id === L.class.phase) {
            found = p;
            found.session = s;
          }
        });
      }
    });
    return found;
  }

  function art(keys) {
    return T.artUrl(keys);
  }

  function render() {
    var p = phase();
    var what = p.board || 'question';
    var out = '';
    if (what === 'letter') {
      var lines = L.letter || [];
      var paper = art(['ui.estanque.letter']);
      out = '<div class="cb-letter"><article class="cb-paper' + (paper ? ' drawn' : '') + '"' + (paper ?
        ' style="background-image:url(\'' + encodeURI(paper) + '\')"' : '') + '>' + lines.map(function(line, i) {
        return '<p class="' + (i === 0 ? 'hello' : i === lines.length - 1 ? 'sign' : '') + '">' + esc(line) + '</p>';
      }).join('') + (letterVoice() ? '<button class="btn btn-main cb-read" data-sound="' + letterVoice() + '">▶ ' +
        esc(t('case_cb_read')) + '</button>' : '') + '</article><div class="cb-sounds">' +
        sound('before', ['scene.estanque.before'], 'sound.pond.frogs', t('case_cb_before')) +
        sound('now', ['scene.estanque.now'], 'sound.pond.silent', t('case_cb_now')) + '</div></div>';
    } else if (what === 'teams') {
      out = '<h1 class="cb-title">' + esc(t('case_cb_teams')) + '</h1><div class="cb-teams">' + L.teams.map(function(team) {
        return '<section><h2>' + esc(team.name) + '</h2><ul>' + team.members.map(function(m) {
          return '<li>' + m.roles.map(function(r) {
            return '<span class="case-dot small" style="background:' + ROLE_COLOUR[r] + '">' + ROLE_LETTER[r] + '</span>';
          }).join('') + ' ' + esc(m.name.split(' ')[0]) + '</li>';
        }).join('') + '</ul></section>';
      }).join('') + '</div>';
    } else if (what === 'jars') {
      out = '<h1 class="cb-title">' + esc(p.name) + '</h1><ol class="cb-steps">' + (p.tips || []).map(function(tip) {
        return '<li>' + esc(tip) + '</li>';
      }).join('') + '</ol>';
    } else if (what === 'today') {
      out = '<h1 class="cb-title">' + esc(p.session.name) + '</h1>' + (p.say ? '<p class="cb-say">' + esc(p.say) + '</p>' : '');
    } else if (what === 'valley') {
      var url = art(['scene.estanque.valley']);
      out = '<div class="cb-valley">' + (url ? '<img src="' + esc(url) + '" alt="">' : '') + '<div class="cb-teamsbar">' +
        L.teams.map(function(team) {
          var dots = '';
          for (var k = 0; k < L.outings; k++) {
            dots += '<i class="' + (k < team.used ? 'on' : '') + '"></i>';
          }
          return '<span><b>' + esc(team.name) + '</b><span class="case-outings">' + dots + '</span></span>';
        }).join('') + '</div></div>';
    } else if (what === 'suspicions') {
      out = '<h1 class="cb-title">' + esc(p.question || '') + '</h1><div class="cb-susp">' + Object.keys(L.suspicions).map(function(s) {
        return '<section><h2>' + esc(L.suspicions[s]) + '</h2>' + L.teams.map(function(team) {
          var b = team.by[s] || {for: 0, against: 0};
          return '<div class="cb-row"><span>' + esc(team.name) + '</span><span class="cb-for">' + marks(b.for) +
            '</span><span class="cb-against">' + marks(b.against) + '</span></div>';
        }).join('') + '<div class="cb-key"><span class="cb-for">' + esc(t('case_for')) + '</span><span class="cb-against">' +
          esc(t('case_against')) + '</span></div></section>';
      }).join('') + '</div>';
    } else {
      out = '<div class="cb-question">' + esc(p.question || p.name || '') + '</div>';
    }
    app.innerHTML = '<div class="case-app cb">' + out + '</div>';
    app.querySelectorAll('[data-sound]').forEach(function(b) {
      b.addEventListener('click', function() {
        var url = art([b.getAttribute('data-sound')]);
        if (audio) {
          audio.pause();
        }
        if (url) {
          audio = new Audio(url);
          audio.play().catch(function() {
            // The board may not let sound start without a touch.
          });
        }
      });
    });
  }

  /**
   * The letter read by who wrote it, if the art pack has it: all its lines but the signature, as one recording
   * (voice.say.<who>.<key of the text>).
   *
   * @return {string|null}
   */
  function letterVoice() {
    var lines = L.letter || [];
    if (!L.letterby || lines.length < 2 || !T.lineKey) {
      return null;
    }
    var key = T.lineKey(lines.slice(0, -1).join(' ')).replace(/^voice\.line\./, 'voice.say.' + L.letterby + '.');
    return art([key]) ? key : null;
  }

  function marks(n) {
    var out = '';
    for (var i = 0; i < n; i++) {
      out += '<i></i>';
    }
    return out || '<em>—</em>';
  }

  function sound(key, pictures, sound, label) {
    var url = art(pictures);
    return '<figure class="cb-sound ' + key + '">' + (url ? '<img src="' + esc(url) + '" alt="">' : '<div class="cb-pond ' + key +
      '"></div>') + '<button class="btn btn-main" data-sound="' + sound + '">▶ ' + esc(label) + '</button></figure>';
  }

  app.innerHTML = '<div class="case-app"><main class="case-main"><p class="case-empty">' + esc(t('case_loading')) + '</p></main></div>';
  refresh().catch(function(e) {
    app.innerHTML = '<div class="case-app"><main class="case-main"><p class="case-empty">' + esc(e.message) + '</p></main></div>';
  });
})();
