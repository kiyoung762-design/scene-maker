/* 씬메이커 (SCENE MAKER) — 120분 장편 시나리오 스튜디오 메인 앱 */
(function () {
  'use strict';

  var D = window.SM_DATA, F = window.SM_FACTORY, I = window.SM_I18N, AG = window.SM_AUTOGEN, MS = window.SM_MANUSCRIPT;
  var t = I.t;
  var BEATS = D.BEATS;
  var GENRE_ORDER = D.GENRE_ORDER;
  var ROLES = ['protagonist', 'antagonist', 'ally', 'support'];
  var TAGS = ['plant', 'payoff', 'twist'];
  var TAG_KEYS = { plant: 'tagPlant', payoff: 'tagPayoff', twist: 'tagTwist' };
  var LS_KEY = 'scenemaker.v1';
  var CHARS_PER_PAGE = 420;     // 한국 영화 대본 1쪽 ≈ 420자 ≈ 1분
  var SPEECH_CHARS_PER_MIN = 320; // 말하는 속도 기준 대사 분량 추정
  var DMS = { 1: 'protagonist', 2: 'antagonist', 3: 'ally' };

  var S = null;          // 앱 상태
  var lastBlockIdx = -1; // 대본 편집기 마지막 포커스 블록
  var saveTimer = null;

  // ---------- 유틸 ----------
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function uid(p) { return p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3); }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function num(n) { return Number(n || 0).toLocaleString('en-US'); }
  function pad6(n) { return String(((Number(n) % 1000000) + 1000000) % 1000000).padStart(6, '0'); }
  function dateShort(iso) {
    try { var d = new Date(iso); return (d.getMonth() + 1) + '.' + d.getDate(); } catch (e) { return ''; }
  }
  function dateLong() {
    try {
      var d = new Date();
      return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
    } catch (e) { return ''; }
  }
  function toast(msg) {
    var el = $('#toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }
  function srcText(v) { return v == null ? '' : String(v); }

  // ---------- 상태 / 저장 ----------
  function defaultState() {
    var sample = clone(D.SAMPLE);
    return {
      projects: [sample], activeId: sample.id, view: 'board',
      theme: 'dark', lang: 'ko', factorySeed: 4821,
      printOpts: { cover: true, synopsis: true, chars: true, scenes: true, body: true },
      ttsScope: 'scene', ttsRate: 1.0,
      msOpts: { scope: 'all', paper: 'classic', size: 200 },
      activeCharId: null, activeSceneId: null
    };
  }

  function normalizeProject(p) {
    if (!p || typeof p !== 'object') return p;
    p.foreshadows = Array.isArray(p.foreshadows) ? p.foreshadows : [];
    p.chars = Array.isArray(p.chars) ? p.chars : [];
    p.scenes = Array.isArray(p.scenes) ? p.scenes : [];
    if (!p.targetMin) p.targetMin = 120;
    p.chars.forEach(function (c) { if (!c.id) c.id = uid('c'); c.role = c.role || 'support'; if (!c.color) c.color = '#8b8fa8'; });
    p.scenes.forEach(function (sc) {
      if (!sc.id) sc.id = uid('sc');
      if (!Array.isArray(sc.lines)) sc.lines = [];
      if (!Array.isArray(sc.chars)) sc.chars = [];
      if (!Array.isArray(sc.tags)) sc.tags = [];
      sc.beat = +sc.beat || 1; sc.min = +sc.min || 1; sc.tension = +sc.tension || 5; sc.ie = sc.ie || 'INT'; sc.dn = sc.dn || 'DAY';
      normalizeSpeakers(sc);
    });
    return p;
  }

  function normalizeSpeakers(sc) {
    var cur = null;
    sc.lines.forEach(function (b) {
      if (b.t === 'character') {
        if (b.c) cur = b.c;
        else {
          var m = null; // 이름으로 재매칭은 프로젝트 단위라 여기서는 생략
          cur = b.c || cur;
        }
      } else if (b.t === 'dialogue' || b.t === 'paren') {
        if (!b.c) b.c = cur;
      }
    });
  }

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(LS_KEY); } catch (e) {}
    if (raw) {
      try {
        var o = JSON.parse(raw);
        if (o && Array.isArray(o.projects) && o.projects.length) {
          o.projects.forEach(normalizeProject);
          S = Object.assign(defaultState(), {
            projects: o.projects, activeId: o.activeId, view: o.view || 'board',
            theme: o.theme || 'dark', lang: o.lang || 'ko',
            factorySeed: (o.factorySeed != null ? +o.factorySeed : 4821),
            printOpts: Object.assign({ cover: true, synopsis: true, chars: true, scenes: true, body: true }, o.printOpts || {}),
            ttsScope: o.ttsScope === 'all' ? 'all' : 'scene',
            ttsRate: +o.ttsRate || 1.0,
            msOpts: Object.assign({ scope: 'all', paper: 'classic', size: 200 }, o.msOpts || {})
          });
          if (!S.projects.some(function (p) { return p.id === S.activeId; })) S.activeId = S.projects[0].id;
        }
      } catch (e) {}
    }
    if (!S) S = defaultState();
    S.activeCharId = null; S.activeSceneId = null;
  }

  function persist() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({
        projects: S.projects, activeId: S.activeId, view: S.view, theme: S.theme, lang: S.lang,
        factorySeed: S.factorySeed, printOpts: S.printOpts, ttsScope: S.ttsScope, ttsRate: S.ttsRate, msOpts: S.msOpts
      }));
      flashSaved();
    } catch (e) {}
  }
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { persist(); }, 250);
  }
  function flashSaved() {
    var el = $('#saveState'); if (!el) return;
    el.classList.add('on');
    clearTimeout(flashSaved._t);
    flashSaved._t = setTimeout(function () { el.classList.remove('on'); }, 1200);
  }

  function cur() {
    for (var i = 0; i < S.projects.length; i++) if (S.projects[i].id === S.activeId) return S.projects[i];
    S.activeId = S.projects[0].id; return S.projects[0];
  }
  function sceneById(p, id) { for (var i = 0; i < p.scenes.length; i++) if (p.scenes[i].id === id) return p.scenes[i]; return null; }
  function sceneIndex(p, id) { for (var i = 0; i < p.scenes.length; i++) if (p.scenes[i].id === id) return i; return -1; }
  function charById(p, id) { for (var i = 0; i < p.chars.length; i++) if (p.chars[i].id === id) return p.chars[i]; return null; }
  function charByName(p, name) {
    name = String(name || '').trim();
    for (var i = 0; i < p.chars.length; i++) if (p.chars[i].name === name) return p.chars[i];
    return null;
  }
  function touch(p) { p.updatedAt = new Date().toISOString(); }

  // ---------- 계산 ----------
  function totalMin(p) { return p.scenes.reduce(function (a, s) { return a + (+s.min || 0); }, 0); }
  function actOfBeat(k) { return k <= 6 ? 'a1' : k <= 9 ? 'a2a' : k <= 12 ? 'a2b' : 'a3'; }
  function actKey(a) { return a === 'a1' ? 'act1' : a === 'a2a' ? 'act2a' : a === 'a2b' ? 'act2b' : 'act3'; }
  var ACT_META = (function () {
    function bt(a, b) { return BEATS.filter(function (x) { return x.k >= a && x.k <= b; }).reduce(function (s, x) { return s + (x.e - x.s); }, 0); }
    return [
      { id: 'a1', key: 'act1', from: 0, to: 30, beats: '1–6', target: bt(1, 6) },
      { id: 'a2a', key: 'act2a', from: 30, to: 60, beats: '7–9', target: bt(7, 9) },
      { id: 'a2b', key: 'act2b', from: 60, to: 90, beats: '10–12', target: bt(10, 12) },
      { id: 'a3', key: 'act3', from: 90, to: 120, beats: '13–15', target: bt(13, 15) }
    ];
  })();
  function actMinutes(p) {
    var m = { a1: 0, a2a: 0, a2b: 0, a3: 0 };
    p.scenes.forEach(function (s) { m[actOfBeat(+s.beat || 1)] += (+s.min || 0); });
    return m;
  }
  function totalChars(p) {
    var n = 0;
    p.scenes.forEach(function (sc) { (sc.lines || []).forEach(function (b) { if (b.t !== 'character') n += srcText(b.x).length; }); });
    return n;
  }
  function estPages(p) { return Math.max(1, Math.ceil(totalChars(p) / CHARS_PER_PAGE)); }
  function countDialogues(p) {
    var n = 0; p.scenes.forEach(function (sc) { (sc.lines || []).forEach(function (b) { if (b.t === 'dialogue') n++; }); }); return n;
  }
  function foreshadowState(p) {
    var list = p.foreshadows.map(function (f) {
      var hasPlant = !!f.plant && !!sceneById(p, f.plant);
      var hasPay = !!f.payoff && !!sceneById(p, f.payoff);
      return { f: f, hasPlant: hasPlant, hasPay: hasPay, ok: hasPlant && hasPay, warn: hasPlant && !hasPay };
    });
    return { list: list, unpaid: list.filter(function (x) { return x.warn; }), paid: list.filter(function (x) { return x.ok; }).length };
  }
  function beatMinutes(p, k) {
    return p.scenes.filter(function (s) { return (+s.beat || 1) === k; }).reduce(function (a, s) { return a + (+s.min || 0); }, 0);
  }

  // 씬의 화자 순회: 대사/괄호 블록의 화자를 확정
  function eachLine(sc, fn) {
    var curSpeaker = null;
    sc.lines.forEach(function (b, i) {
      if (b.t === 'character') { curSpeaker = b.c || null; fn(b, i, curSpeaker); return; }
      fn(b, i, b.c || curSpeaker);
    });
  }

  function actorStats(p, charId) {
    var dialogues = 0, chars = 0, scenes = 0;
    p.scenes.forEach(function (sc) {
      var mine = false;
      eachLine(sc, function (b, i, who) {
        if (b.t === 'dialogue' && who === charId) { dialogues++; chars += srcText(b.x).length; mine = true; }
      });
      if (mine || (sc.chars || []).indexOf(charId) >= 0) scenes++;
    });
    return { dialogues: dialogues, chars: chars, scenes: scenes, estMin: (chars / SPEECH_CHARS_PER_MIN).toFixed(1) };
  }

  // 배우별 대본(SIDES) 추출 — 씬 헤딩 + 지문 + 큐(직전 상대 대사 1줄) + 내 대사/괄호
  function actorSides(p, charId) {
    var me = charById(p, charId);
    var out = { char: me, scenes: [], stats: actorStats(p, charId) };
    if (!me) return out;
    p.scenes.forEach(function (sc, idx) {
      var items = [];
      var curSpeaker = null, lastOther = null, hasMine = false, lastKind = '';
      sc.lines.forEach(function (b) {
        if (b.t === 'character') { curSpeaker = b.c || null; return; }
        if (b.t === 'transition') return;
        var who = b.t === 'action' ? null : (b.c || curSpeaker);
        if (b.t === 'action') { items.push({ kind: 'action', text: srcText(b.x) }); lastKind = 'action'; return; }
        if (b.t === 'paren') {
          if (who === charId) { items.push({ kind: 'paren', text: srcText(b.x) }); lastKind = 'paren'; hasMine = true; }
          return;
        }
        if (b.t === 'dialogue') {
          if (who === charId) {
            if (lastKind !== 'dialogue' && lastKind !== 'paren' && lastOther) {
              items.push({ kind: 'cue', speaker: lastOther.speaker, text: lastOther.text });
            }
            items.push({ kind: 'dialogue', text: srcText(b.x) });
            lastKind = 'dialogue'; hasMine = true;
          } else {
            var other = charById(p, who);
            lastOther = { speaker: other ? other.name : (curSpeaker ? ((charById(p, curSpeaker) || {}).name || '?') : (t('sidesCue'))), text: srcText(b.x) };
            lastKind = 'other';
          }
        }
      });
      var inCast = (sc.chars || []).indexOf(charId) >= 0;
      if (hasMine || inCast) {
        out.scenes.push({ scene: sc, idx: idx, items: items, hasMine: hasMine });
      }
    });
    return out;
  }

  // ---------- 테마 / 언어 ----------
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', S.theme === 'light' ? 'light' : 'dark');
    var b = $('#btnTheme'); if (b) b.textContent = S.theme === 'light' ? '☀' : '☾';
  }
  function applyLangStatic() {
    I.setLang(S.lang);
    document.documentElement.lang = S.lang;
    $$('[data-i18n]').forEach(function (el) { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-ph]').forEach(function (el) { el.setAttribute('placeholder', t(el.dataset.i18nPh)); });
    $$('.lang-btn').forEach(function (b) { b.classList.toggle('on', b.dataset.lang === S.lang); });
    var sp = $('#splashStart'); if (sp) sp.textContent = t('splashStart');
  }

  // ---------- 공통 조각 ----------
  function autosize(el) {
    if (!el || el.tagName !== 'TEXTAREA') return;
    el.style.height = 'auto';
    var h = Math.max(36, el.scrollHeight + 2);
    el.style.height = h + 'px';
  }
  function autosizeAll() { $$('textarea.autosize', $('#view')).forEach(autosize); }

  function ieLabel(sc) { return sc.ie === 'EXT' ? t('ieEXT') : t('ieINT'); }
  function dnLabel(sc) { return t('dn' + (sc.dn || 'DAY')); }
  function headingText(sc) { return ieLabel(sc) + ' · ' + (sc.location || '—') + ' · ' + dnLabel(sc); }

  function sceneOptions(p, selectedId) {
    var h = '<option value="">' + esc(t('fsPick')) + '</option>';
    p.scenes.forEach(function (s, i) {
      h += '<option value="' + s.id + '"' + (s.id === selectedId ? ' selected' : '') + '>S#' + (i + 1) + ' · ' + esc(s.title || '') + '</option>';
    });
    return h;
  }

  // 감정선 SVG
  function tensionSVG(p) {
    var W = 720, H = 180, padL = 26, padR = 12, padT = 12, padB = 26;
    var iw = W - padL - padR, ih = H - padT - padB;
    var cum = 0, pts = [];
    p.scenes.forEach(function (sc) {
      cum += (+sc.min || 0);
      var x = padL + Math.min(1, cum / 120) * iw;
      var ten = Math.max(1, Math.min(10, +sc.tension || 5));
      var y = padT + (1 - (ten - 1) / 9) * ih;
      pts.push([x, y, ten, cum]);
    });
    var line = pts.map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' ');
    var area = pts.length ? (padL + ',' + (padT + ih) + ' ' + line + ' ' + pts[pts.length - 1][0].toFixed(1) + ',' + (padT + ih)) : '';
    var g = '<svg class="tension-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="tension">';
    g += '<defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".38"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>';
    [30, 60, 90].forEach(function (m) {
      var x = padL + (m / 120) * iw;
      g += '<line x1="' + x + '" y1="' + padT + '" x2="' + x + '" y2="' + (padT + ih) + '" class="tg-act"/>';
    });
    [1, 5, 10].forEach(function (v) {
      var y = padT + (1 - (v - 1) / 9) * ih;
      g += '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" class="tg-grid"/>';
      g += '<text x="' + (padL - 6) + '" y="' + (y + 3) + '" class="tg-txt" text-anchor="end">' + v + '</text>';
    });
    [0, 30, 60, 90, 120].forEach(function (m) {
      var x = padL + (m / 120) * iw;
      g += '<text x="' + x + '" y="' + (H - 8) + '" class="tg-txt" text-anchor="middle">' + m + '</text>';
    });
    if (pts.length) {
      g += '<polygon points="' + area + '" fill="url(#tg)"/>';
      g += '<polyline points="' + line + '" class="tg-line"/>';
      pts.forEach(function (q, i) { g += '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="3.2" class="tg-dot"><title>S#' + (i + 1) + ' · ' + q[2] + '</title></circle>'; });
    }
    g += '</svg>';
    return g;
  }

  // ---------- 뷰: 보드 ----------
  function viewBoard() {
    var p = cur();
    var total = totalMin(p), chars = totalChars(p), pages = estPages(p);
    var fst = foreshadowState(p);
    var am = actMinutes(p);
    var maxAct = Math.max(30, am.a1, am.a2a, am.a2b, am.a3, 1);

    var h = '';

    // 프로젝트 정보
    h += '<section class="panel hero">';
    h += '<div class="hero-top"><span class="eyebrow">✍️ ' + esc(t('brandSub')) + ' · ' + esc(t('boardTitle')) + '</span></div>';
    if (p.autoGen) {
      var ag = p.autoGen;
      h += '<div class="autogen-strip">';
      h += '<span class="ag-badge">' + esc(ag.emoji || '✨') + ' ' + esc(t('autoGenBadge')) + '</span>';
      h += '<span class="ag-chip">' + esc(t('autoGenTheme')) + ' · ' + esc(ag.themeName || '') + '</span>';
      if (ag.hits && ag.hits.length) h += '<span class="ag-chip">' + esc(t('autoGenKeywords')) + ' · ' + esc(ag.hits.join(', ')) + '</span>';
      h += '<span class="ag-chip mono">' + esc(ag.version || '') + '</span>';
      h += '<button class="btn small gold" data-act="reroll" type="button">' + esc(t('reroll')) + '</button>';
      h += '</div>';
    }
    h += '<label class="k">' + esc(t('titleLabel')) + '</label>';
    h += '<input class="inp title-inp" data-p="title" value="' + esc(p.title) + '" placeholder="' + esc(t('titleLabel')) + '">';
    h += '<div class="hero-row"><div class="hero-col"><label class="k">' + esc(t('genreLabel')) + '</label><select class="inp" data-p="genre">';
    GENRE_ORDER.forEach(function (g) { h += '<option value="' + g + '"' + (p.genre === g ? ' selected' : '') + '>' + esc(t('genre_' + g)) + '</option>'; });
    h += '</select></div><div class="hero-col"><label class="k">' + esc(t('runtime')) + '</label><div class="hero-rt"><b>' + esc(t('minOf120', { n: total })) + '</b><span class="muted">' + esc(t('estFromChars', { m: Math.round(pages), p: pages })) + '</span></div></div></div>';
    h += '<label class="k">' + esc(t('loglineLabel')) + '</label>';
    h += '<textarea class="inp autosize" data-p="logline" rows="2" placeholder="' + esc(t('loglineLabel')) + '">' + esc(p.logline) + '</textarea>';
    h += '<label class="k">' + esc(t('synopsisLabel')) + '</label>';
    h += '<textarea class="inp autosize" data-p="synopsis" rows="4" placeholder="' + esc(t('synopsisLabel')) + '">' + esc(p.synopsis) + '</textarea>';
    h += '</section>';

    // 런타임 막대 + 통계
    h += '<section class="panel runtime-panel">';
    h += '<div class="rt-head"><div><div class="k">' + esc(t('runtime')) + '</div><div class="rt-big">' + esc(t('minOf120', { n: total })) + '</div></div>';
    h += '<div class="rt-chips"><span class="stat"><i>' + esc(t('statScenes')) + '</i><b>' + p.scenes.length + '</b></span><span class="stat"><i>' + esc(t('statChars')) + '</i><b>' + p.chars.length + '</b></span><span class="stat"><i>' + esc(t('statDialogues')) + '</i><b>' + num(countDialogues(p)) + '</b></span><span class="stat"><i>' + esc(t('statForeshadows')) + '</i><b>' + p.foreshadows.length + '</b></span>' + (fst.unpaid.length ? '<span class="stat warn"><i>⚠ ' + esc(t('statUnpaid')) + '</i><b>' + fst.unpaid.length + '</b></span>' : '') + '</div></div>';
    h += '<div class="rt-bar" role="img" aria-label="runtime bar">';
    ACT_META.forEach(function (a) {
      var w = total > 0 ? (am[a.id] / Math.max(total, 120)) * 100 : 0;
      h += '<div class="rt-seg seg-' + a.id + '" style="width:' + w.toFixed(2) + '%"><span>' + esc(t(a.key)) + ' ' + am[a.id] + '</span></div>';
    });
    if (total < 120) h += '<div class="rt-rest" style="width:' + ((120 - total) / 120 * 100).toFixed(2) + '%"></div>';
    h += '</div>';
    h += '<div class="rt-acts">';
    ACT_META.forEach(function (a) {
      var target = a.target, ok = am[a.id] === target;
      var pct = Math.min(100, Math.round(am[a.id] / target * 100));
      h += '<div class="rt-act ' + (ok ? 'ok' : '') + '"><div class="ra-top"><b>' + esc(t(a.key)) + '</b><span class="muted">' + esc(t('actRange', { a: a.from, b: a.to })) + '</span></div><div class="ra-mid">' + esc(t('actOf', { n: am[a.id], t: target })) + '</div><div class="ra-bar"><i style="width:' + pct + '%"></i></div></div>';
    });
    h += '</div></section>';

    // 15비트 보드
    h += '<section class="panel"><div class="sec-title"><h2>🎬 ' + esc(t('beatBoard')) + '</h2></div><div class="beat-grid">';
    BEATS.forEach(function (b) {
      var bs = p.scenes.filter(function (s) { return (+s.beat || 1) === b.k; });
      var bm = bs.reduce(function (a, s) { return a + (+s.min || 0); }, 0);
      var target = b.e - b.s, diff = bm - target;
      var st = diff === 0 ? 'ok' : (diff > 0 ? 'over' : 'under');
      var stTxt = diff === 0 ? t('beatExact') : (diff > 0 ? t('beatOver', { n: diff }) : t('beatUnder', { n: -diff }));
      h += '<div class="beat-card ' + st + ' act-' + actOfBeat(b.k) + '">';
      h += '<div class="beat-top"><span class="beat-no">' + b.k + '</span><span class="beat-range">' + b.s + '–' + b.e + '분</span></div>';
      h += '<div class="beat-name">' + esc(t('b' + b.k + 'n')) + '</div>';
      h += '<div class="beat-desc">' + esc(t('b' + b.k + 'd')) + '</div>';
      h += '<div class="beat-foot"><span>' + esc(t('beatMeta', { s: b.s, e: b.e, n: bs.length, m: bm })) + '</span><b class="beat-st ' + st + '">' + esc(stTxt) + '</b></div>';
      h += '</div>';
    });
    h += '</div></section>';

    // 감정선
    h += '<section class="panel"><div class="sec-title"><h2>📈 ' + esc(t('tensionChart')) + '</h2></div>' + tensionSVG(p) + '</section>';

    // 복선 체크리스트
    h += '<section class="panel"><div class="sec-title"><h2>🧵 ' + esc(t('foreshadowCheck')) + '</h2>';
    h += '<span class="muted">' + esc(t('fsStats', { a: p.foreshadows.length, b: fst.paid })) + '</span>';
    if (fst.unpaid.length) h += '<span class="badge warn">⚠ ' + esc(t('unlinkedWarning', { n: fst.unpaid.length })) + '</span>';
    h += '</div><div class="fs-list">';
    fst.list.forEach(function (x) {
      var f = x.f;
      h += '<div class="fs-item ' + (x.ok ? 'ok' : 'warn') + '">';
      h += '<div class="fs-line1"><span class="fs-dot"></span><input class="inp fs-label" data-fs="' + f.id + '" data-f="label" value="' + esc(f.label || '') + '" placeholder="' + esc(t('fsLabel')) + '"><span class="badge ' + (x.ok ? 'ok' : 'warn') + '">' + (x.ok ? '✓ ' + esc(t('paid')) : '⚠ ' + esc(t('noPayoff'))) + '</span><button class="mini danger" data-act="del-fs" data-id="' + f.id + '" title="' + esc(t('delete')) + '">✕</button></div>';
      h += '<div class="fs-line2"><label class="fs-sel"><span class="k">' + esc(t('plant')) + '</span><select data-fs="' + f.id + '" data-f="plant">' + sceneOptions(p, f.plant) + '</select></label>';
      h += '<label class="fs-sel"><span class="k">' + esc(t('payoff')) + '</span><select data-fs="' + f.id + '" data-f="payoff">' + sceneOptions(p, f.payoff) + '</select></label></div>';
      h += '<input class="inp fs-note" data-fs="' + f.id + '" data-f="note" value="' + esc(f.note || '') + '" placeholder="' + esc(t('fsNote')) + '">';
      h += '</div>';
    });
    h += '</div><button class="btn" data-act="add-fs">' + esc(t('addForeshadow')) + '</button></section>';

    return h;
  }

  // ---------- 뷰: 타임라인 ----------
  function viewTimeline() {
    var p = cur();
    var total = totalMin(p);
    var am = actMinutes(p);

    var h = '<section class="panel"><div class="sec-title"><h2>🕒 ' + esc(t('tlTitle')) + '</h2><span class="rt-pill">' + esc(t('minOf120', { n: total })) + '</span></div>';
    h += '<p class="muted small">' + esc(t('tlHint')) + ' · ' + esc(t('tlLegend')) + '</p>';
    h += '<div class="tl-scroll"><div class="tl-inner">';
    // 눈금
    h += '<div class="tl-ticks">';
    for (var m = 0; m <= 120; m += 15) { h += '<span style="left:' + (m / 120 * 100) + '%">' + m + '</span>'; }
    h += '</div>';
    // 트랙
    h += '<div class="tl-track">';
    ACT_META.forEach(function (a) {
      var left = a.from / 120 * 100, w = (a.to - a.from) / 120 * 100;
      h += '<div class="tl-band band-' + a.id + '" style="left:' + left + '%;width:' + w + '%"><span>' + esc(t(a.key)) + ' ' + am[a.id] + '분</span></div>';
    });
    var cum = 0;
    p.scenes.forEach(function (sc, i) {
      var min = +sc.min || 0, left = cum / 120 * 100, w = min / 120 * 100;
      cum += min;
      var act = actOfBeat(+sc.beat || 1);
      h += '<div class="tl-blk act-' + act + '" style="left:' + left.toFixed(3) + '%;width:' + Math.max(w, 0.6).toFixed(3) + '%" title="S#' + (i + 1) + ' ' + esc(sc.title || '') + ' · ' + min + '분 · ' + esc(headingText(sc)) + '">';
      h += '<b>S#' + (i + 1) + '</b>' + (min >= 4 ? '<span>' + esc(sc.title || '') + '</span>' : '');
      h += '</div>';
    });
    h += '</div>';
    h += '<div class="tl-curve">' + tensionSVG(p) + '</div>';
    h += '</div></div></section>';

    // 구간별 리스트
    h += '<section class="panel"><div class="sec-title"><h2>📋 ' + esc(t('tlList')) + '</h2></div>';
    ACT_META.forEach(function (a) {
      var rows = [];
      var cum2 = 0;
      p.scenes.forEach(function (sc, i) {
        var st = cum2; cum2 += (+sc.min || 0);
        if (actOfBeat(+sc.beat || 1) === a.id) rows.push({ sc: sc, i: i, st: st, en: cum2 });
      });
      if (!rows.length) return;
      h += '<div class="tll-act"><div class="tll-head"><b>' + esc(t(a.key)) + '</b><span class="muted">' + a.from + '–' + a.to + '분 · ' + esc(t('actOf', { n: am[a.id], t: a.target })) + '</span></div>';
      h += '<div class="tll-rows">';
      rows.forEach(function (r) {
        h += '<div class="tll-row"><span class="tll-sno">S#' + (r.i + 1) + '</span><span class="tll-time">' + r.st + '–' + r.en + '분</span><span class="tll-title">' + esc(r.sc.title || '') + '<i>' + esc(headingText(r.sc)) + '</i></span><span class="tll-beat">' + esc(t('b' + (+r.sc.beat || 1) + 'n')) + '</span><span class="tll-min">' + r.sc.min + '분</span><span class="tll-ten">긴장 ' + (r.sc.tension || 5) + '</span></div>';
      });
      h += '</div></div>';
    });
    h += '</section>';
    return h;
  }

  // ---------- 뷰: 씬 카드 ----------
  function sceneCard(p, sc, i) {
    var act = actOfBeat(+sc.beat || 1);
    var fst = foreshadowState(p);
    var fsLines = [];
    fst.list.forEach(function (x) {
      if (x.f.plant === sc.id && x.hasPay) { var pi = sceneIndex(p, x.f.payoff); fsLines.push('<span class="fs-tag plant">' + esc(t('fsBadgePlant', { s: 'S#' + (pi + 1) })) + ' · ' + esc(x.f.label) + '</span>'); }
      if (x.f.payoff === sc.id && x.hasPlant) { var pli = sceneIndex(p, x.f.plant); fsLines.push('<span class="fs-tag payoff">' + esc(t('fsBadgePayoff', { s: 'S#' + (pli + 1) })) + ' · ' + esc(x.f.label) + '</span>'); }
    });

    var h = '<article class="scard act-' + act + '" data-sid="' + sc.id + '" draggable="false">';
    h += '<div class="scard-top"><span class="drag-handle" title="drag">⋮⋮</span><span class="sno">S#' + (i + 1) + '</span>';
    h += '<input class="scard-title" data-sc="' + sc.id + '" data-f="title" value="' + esc(sc.title || '') + '" placeholder="' + esc(t('sceneTitlePh')) + '">';
    h += '<div class="scard-btns"><button class="mini" data-act="move-up" data-id="' + sc.id + '" title="' + esc(t('moveUp')) + '">↑</button><button class="mini" data-act="move-down" data-id="' + sc.id + '" title="' + esc(t('moveDown')) + '">↓</button><button class="mini danger" data-act="del-scene" data-id="' + sc.id + '" title="' + esc(t('deleteScene')) + '">✕</button></div></div>';

    h += '<div class="scard-meta">';
    h += '<select class="chip-sel" data-sc="' + sc.id + '" data-f="ie"><option value="INT"' + (sc.ie !== 'EXT' ? ' selected' : '') + '>' + esc(t('ieINT')) + '</option><option value="EXT"' + (sc.ie === 'EXT' ? ' selected' : '') + '>' + esc(t('ieEXT')) + '</option></select>';
    h += '<select class="chip-sel" data-sc="' + sc.id + '" data-f="dn">' + ['DAY', 'NIGHT', 'DAWN', 'DUSK'].map(function (d) { return '<option value="' + d + '"' + (sc.dn === d ? ' selected' : '') + '>' + esc(t('dn' + d)) + '</option>'; }).join('') + '</select>';
    h += '<label class="chip-sel">' + esc(t('minLabel')) + ' <select data-sc="' + sc.id + '" data-f="min">' + Array.from({ length: 15 }, function (_, k) { return k + 1; }).map(function (n) { return '<option value="' + n + '"' + (+sc.min === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>';
    h += '<label class="chip-sel">' + esc(t('beatLabel')) + ' <select data-sc="' + sc.id + '" data-f="beat">' + BEATS.map(function (b) { return '<option value="' + b.k + '"' + (+sc.beat === b.k ? ' selected' : '') + '>' + b.k + '</option>'; }).join('') + '</select></label>';
    h += '<span class="chip-act act-' + act + '">' + esc(t(actKey(act))) + '</span>';
    h += '</div>';

    h += '<input class="inp scard-loc" data-sc="' + sc.id + '" data-f="location" value="' + esc(sc.location || '') + '" placeholder="' + esc(t('locationPh')) + '">';
    h += '<textarea class="inp autosize" data-sc="' + sc.id + '" data-f="summary" rows="2" placeholder="' + esc(t('summaryPh')) + '">' + esc(sc.summary || '') + '</textarea>';
    h += '<input class="inp" data-sc="' + sc.id + '" data-f="conflict" value="' + esc(sc.conflict || '') + '" placeholder="' + esc(t('conflictPh')) + '">';

    h += '<div class="chips-row"><span class="k">' + esc(t('castLabel')) + '</span>';
    p.chars.forEach(function (c) {
      var on = (sc.chars || []).indexOf(c.id) >= 0;
      h += '<button class="pill cast ' + (on ? 'on' : '') + '" style="--c:' + (c.color || '#888') + '" data-act="toggle-char" data-id="' + sc.id + '" data-cid="' + c.id + '">' + esc(c.name) + '</button>';
    });
    h += '</div>';

    h += '<div class="chips-row tension-row"><label class="k" for="ten-' + sc.id + '">' + esc(t('tensionLabel')) + '</label><input id="ten-' + sc.id + '" type="range" min="1" max="10" step="1" value="' + (sc.tension || 5) + '" data-sc="' + sc.id + '" data-f="tension" class="rng"><b class="tval">' + (sc.tension || 5) + '</b>';
    TAGS.forEach(function (tg) {
      var on = (sc.tags || []).indexOf(tg) >= 0;
      h += '<button class="pill tag tag-' + tg + ' ' + (on ? 'on' : '') + '" data-act="toggle-tag" data-id="' + sc.id + '" data-tag="' + tg + '">' + esc(t(TAG_KEYS[tg])) + '</button>';
    });
    h += '</div>';
    if (fsLines.length) h += '<div class="fs-tags">' + fsLines.join('') + '</div>';
    h += '</article>';
    return h;
  }

  function viewCards() {
    var p = cur();
    var total = totalMin(p);
    var h = '<div class="cards-head"><div><h2>🗂️ ' + esc(t('cardsTitle')) + '</h2><p class="muted small">' + esc(t('cardDragHint')) + '</p></div>';
    h += '<div class="cards-actions"><span class="rt-pill">' + esc(t('minOf120', { n: total })) + '</span><button class="btn gold" data-act="add-scene">' + esc(t('addScene')) + '</button></div></div>';
    h += '<div class="cards-grid" id="cardsGrid">';
    p.scenes.forEach(function (sc, i) { h += sceneCard(p, sc, i); });
    h += '</div>';
    return h;
  }

  // ---------- 뷰: 대본 ----------
  function speakerBadge(p, b) {
    if (!b.c) return '';
    var c = charById(p, b.c); if (!c) return '';
    return '<span class="who" style="--c:' + (c.color || '#888') + '">' + esc(c.name) + '</span>';
  }

  function blockHTML(p, sc, b, bi) {
    var bt = t('block' + cap(b.t));
    var h = '<div class="blk b-' + b.t + '" data-bi="' + bi + '">';
    h += '<button class="btype" data-act="cycle-type" data-bi="' + bi + '" title="' + esc(t('keyHint')) + '">' + esc(bt) + '</button>';
    h += '<textarea class="blk-ta autosize" data-bi="' + bi + '" rows="1" placeholder="' + esc(t('ph_' + b.t)) + '">' + esc(b.x || '') + '</textarea>';
    if (b.t === 'dialogue' || b.t === 'paren') h += speakerBadge(p, b);
    h += '</div>';
    return h;
  }

  function viewScript() {
    var p = cur();
    if (!p.scenes.length) {
      return '<section class="panel empty-panel"><p>' + esc(t('emptyScene')) + '</p><button class="btn gold" data-act="add-scene">' + esc(t('addScene')) + '</button></section>';
    }
    var si = sceneIndex(p, S.activeSceneId);
    if (si < 0) { si = 0; S.activeSceneId = p.scenes[0].id; }
    var sc = p.scenes[si];
    var total = totalMin(p), pages = estPages(p);

    var h = '';
    // 대본 듣기 바 (TTS)
    h += ttsBarHTML('script');
    // 씬 칩 스트립
    h += '<div class="scene-strip" aria-label="scenes">';
    p.scenes.forEach(function (s, i) {
      h += '<button class="scene-chip ' + (s.id === sc.id ? 'on' : '') + '" data-act="pick-scene" data-id="' + s.id + '"><b>S#' + (i + 1) + '</b><span>' + esc(s.title || '') + '</span></button>';
    });
    h += '<button class="scene-chip add" data-act="add-scene-here">' + esc(t('addSceneShort')) + '</button></div>';

    // 게이지
    h += '<div class="gauge"><div class="gauge-top"><span class="k">' + esc(t('gaugeTotal')) + '</span><b id="gaugeText">' + esc(t('minOf120', { n: total })) + '</b><span class="muted" id="gaugeEst">' + esc(t('estFromChars', { m: Math.round(pages), p: pages })) + '</span></div><div class="gauge-bar"><i id="gaugeFill" style="width:' + Math.min(100, total / 120 * 100).toFixed(1) + '%"></i></div></div>';

    // 씬 메타
    h += '<section class="panel script-panel">';
    h += '<div class="sc-meta">';
    h += '<input class="inp sc-title-inp" data-sc="' + sc.id + '" data-f="title" value="' + esc(sc.title || '') + '" placeholder="' + esc(t('sceneTitlePh')) + '">';
    h += '<select class="chip-sel" data-sc="' + sc.id + '" data-f="ie"><option value="INT"' + (sc.ie !== 'EXT' ? ' selected' : '') + '>' + esc(t('ieINT')) + '</option><option value="EXT"' + (sc.ie === 'EXT' ? ' selected' : '') + '>' + esc(t('ieEXT')) + '</option></select>';
    h += '<select class="chip-sel" data-sc="' + sc.id + '" data-f="dn">' + ['DAY', 'NIGHT', 'DAWN', 'DUSK'].map(function (d) { return '<option value="' + d + '"' + (sc.dn === d ? ' selected' : '') + '>' + esc(t('dn' + d)) + '</option>'; }).join('') + '</select>';
    h += '<label class="chip-sel">' + esc(t('minLabel')) + ' <select data-sc="' + sc.id + '" data-f="min">' + Array.from({ length: 15 }, function (_, k) { return k + 1; }).map(function (n) { return '<option value="' + n + '"' + (+sc.min === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>';
    h += '<label class="chip-sel">' + esc(t('beatLabel')) + ' <select data-sc="' + sc.id + '" data-f="beat">' + BEATS.map(function (b) { return '<option value="' + b.k + '"' + (+sc.beat === b.k ? ' selected' : '') + '>' + b.k + ' ' + esc(t('b' + b.k + 'n')) + '</option>'; }).join('') + '</select></label>';
    h += '<span class="chip-act act-' + actOfBeat(+sc.beat || 1) + '">' + esc(t(actKey(actOfBeat(+sc.beat || 1)))) + '</span>';
    h += '</div>';

    // 서식 바
    h += '<div class="fmt-bar">';
    h += '<button class="fmt-btn fh" data-fmt="heading" title="Ctrl/⌘+1"># ' + esc(t('fmtHeading')) + '</button>';
    h += '<button class="fmt-btn fa" data-fmt="action" title="Ctrl/⌘+2">' + esc(t('fmtAction')) + '</button>';
    h += '<button class="fmt-btn fc" data-fmt="character" title="Ctrl/⌘+3">' + esc(t('fmtCharacter')) + '</button>';
    h += '<button class="fmt-btn fd" data-fmt="dialogue" title="Ctrl/⌘+4">' + esc(t('fmtDialogue')) + '</button>';
    h += '<button class="fmt-btn fp" data-fmt="paren" title="Ctrl/⌘+5">' + esc(t('fmtParen')) + '</button>';
    h += '<button class="fmt-btn ft" data-fmt="transition">' + esc(t('fmtTransition')) + '</button>';
    h += '</div>';
    h += '<p class="muted small key-hint">' + esc(t('keyHint')) + '</p>';

    // 블록
    h += '<div class="blocks" id="blocks" data-sc="' + sc.id + '">';
    h += '<div class="blk heading"><span class="btype">H</span><div class="heading-line"><b>S#' + (si + 1) + '.</b> <span class="hl-ie">' + esc(ieLabel(sc)) + '</span> · <input id="headingLoc" class="h-loc" data-sc="' + sc.id + '" data-f="location" value="' + esc(sc.location || '') + '" placeholder="' + esc(t('locationPh')) + '"> · <span class="hl-dn">' + esc(dnLabel(sc)) + '</span></div></div>';
    if (!sc.lines.length) {
      h += '<div class="blocks-empty"><p class="muted">' + esc(t('emptyScene')) + '</p><button class="btn gold" data-act="first-block">' + esc(t('startWriting')) + '</button></div>';
    } else {
      sc.lines.forEach(function (b, bi) { h += blockHTML(p, sc, b, bi); });
    }
    h += '</div>';
    h += '<div class="script-foot"><button class="btn" data-act="add-block">' + esc(t('addBlock')) + '</button><div class="nav-btns"><button class="btn" data-act="prev-scene"' + (si <= 0 ? ' disabled' : '') + '>' + esc(t('prevScene')) + '</button><button class="btn" data-act="next-scene"' + (si >= p.scenes.length - 1 ? ' disabled' : '') + '>' + esc(t('nextScene')) + '</button></div></div>';
    h += '</section>';
    return h;
  }

  // ---------- 뷰: 인물 ----------
  function viewChars() {
    var p = cur();
    var h = '<div class="cards-head"><div><h2>👥 ' + esc(t('charsTitle')) + '</h2></div><div class="cards-actions"><button class="btn gold" data-act="add-char">' + esc(t('addChar')) + '</button></div></div>';
    h += '<div class="char-grid">';
    p.chars.forEach(function (c) {
      var st = actorStats(p, c.id);
      var roleKey = 'role' + cap(c.role || 'support');
      h += '<article class="ccard" style="--c:' + (c.color || '#888') + '" data-cid="' + c.id + '">';
      h += '<div class="ccard-top"><span class="cdot"></span><input class="inp cname" data-ch="' + c.id + '" data-f="name" value="' + esc(c.name || '') + '" placeholder="' + esc(t('charName')) + '">';
      h += '<select class="chip-sel" data-ch="' + c.id + '" data-f="role">' + ROLES.map(function (r) { return '<option value="' + r + '"' + (c.role === r ? ' selected' : '') + '>' + esc(t('role' + cap(r))) + '</option>'; }).join('') + '</select>';
      h += '<button class="mini danger" data-act="del-char" data-id="' + c.id + '" title="' + esc(t('delete')) + '">✕</button></div>';
      h += '<div class="cstats">' + esc(t('charStats', { d: st.dialogues, s: st.scenes, c: num(st.chars) })) + '</div>';
      h += '<label class="k">' + esc(t('charDesire')) + '</label><textarea class="inp autosize" data-ch="' + c.id + '" data-f="desire" rows="2">' + esc(c.desire || '') + '</textarea>';
      h += '<label class="k">' + esc(t('charFlaw')) + '</label><textarea class="inp autosize" data-ch="' + c.id + '" data-f="flaw" rows="2">' + esc(c.flaw || '') + '</textarea>';
      h += '<label class="k">' + esc(t('charVoice')) + '</label><textarea class="inp autosize" data-ch="' + c.id + '" data-f="voice" rows="2">' + esc(c.voice || '') + '</textarea>';
      h += '<label class="k">' + esc(t('charArc')) + '</label><textarea class="inp autosize" data-ch="' + c.id + '" data-f="arc" rows="2">' + esc(c.arc || '') + '</textarea>';
      h += '</article>';
    });
    h += '</div>';
    return h;
  }

  // ---------- 배우별 대본(SIDES) HTML ----------
  function sidesDocHTML(p, charId) {
    var sd = actorSides(p, charId);
    if (!sd.char) return '';
    var me = sd.char, st = sd.stats;
    var h = '<div class="side-head"><div class="side-kicker">' + esc(t('docSidesHead')) + ' · SIDES</div><h1 class="side-title">' + esc(t('sidesSheetTitle', { name: me.name })) + '</h1>';
    h += '<div class="side-meta">' + esc(p.title) + ' · ' + esc(t('sidesStatLine', { d: st.dialogues, s: st.scenes, c: num(st.chars), m: st.estMin })) + '</div></div>';
    sd.scenes.forEach(function (row) {
      var sc = row.scene;
      h += '<section class="side-scene ' + (row.hasMine ? '' : 'nodlg') + '" data-ri="' + row.idx + '">';
      h += '<div class="sc-head">S#' + (row.idx + 1) + '. ' + esc(headingText(sc)) + '</div>';
      row.items.forEach(function (it, ii) {
        var si = ' data-si="' + row.idx + '-' + ii + '"';
        if (it.kind === 'action') h += '<p class="side-action side-item"' + si + '>' + esc(it.text) + '</p>';
        else if (it.kind === 'cue') h += '<p class="side-cue side-item"' + si + '><span class="cue-tag">' + esc(t('sidesCue')) + '</span><b>' + esc(it.speaker) + '</b> — ' + esc(truncate(it.text, 140)) + '</p>';
        else if (it.kind === 'paren') h += '<p class="side-paren side-item"' + si + '>(' + esc(it.text) + ')</p>';
        else if (it.kind === 'dialogue') h += '<p class="side-line side-item"' + si + '><b class="side-who">' + esc(me.name) + '</b><span>' + esc(it.text) + '</span></p>';
      });
      if (!row.hasMine) h += '<p class="side-none">' + esc(t('sidesNoDialogue')) + '</p>';
      h += '</section>';
    });
    return h;
  }
  function truncate(s, n) { s = srcText(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  function allSidesDocHTML(p) {
    var chars = p.chars.filter(function (c) { return actorStats(p, c.id).dialogues > 0; });
    if (!chars.length) chars = p.chars.slice();
    var h = '<div class="side-head"><div class="side-kicker">' + esc(t('docSidesHead')) + ' · ALL SIDES</div><h1 class="side-title">' + esc(t('docSidesAll')) + '</h1><div class="side-meta">' + esc(p.title) + '</div></div>';
    chars.forEach(function (c, i) {
      h += '<div class="side-page-break"></div>' + sidesDocHTML(p, c.id);
    });
    return h;
  }

  function viewSides() {
    var p = cur();
    if (!p.chars.length) return '<section class="panel"><p class="muted">' + esc(t('sidesLow')) + '</p></section>';
    var stats = p.chars.map(function (c) { return { c: c, st: actorStats(p, c.id) }; });
    var sel = S.activeCharId;
    if (!sel || !charById(p, sel)) {
      var best = stats.slice().sort(function (a, b) { return b.st.dialogues - a.st.dialogues; })[0];
      sel = best.c.id; S.activeCharId = sel;
    }
    var h = '<section class="panel sides-top"><div class="sec-title"><h2>🎭 ' + esc(t('sidesTitle')) + '</h2></div><p class="muted small">' + esc(t('sidesIntro')) + '</p>';
    h += '<div class="actor-row">';
    stats.forEach(function (x) {
      var c = x.c, st = x.st;
      h += '<button class="actor ' + (c.id === sel ? 'on' : '') + '" style="--c:' + (c.color || '#888') + '" data-act="pick-actor" data-id="' + c.id + '">';
      h += '<span class="actor-top"><b class="actor-name">' + esc(c.name) + '</b><i class="actor-role">' + esc(t('role' + cap(c.role || 'support'))) + '</i></span>';
      h += '<span class="actor-stats"><i><b>' + st.dialogues + '</b>' + esc(t('sidesDlg')) + '</i><i><b>' + st.scenes + '</b>' + esc(t('sidesScenes')) + '</i><i><b>' + num(st.chars) + '</b>' + esc(t('sidesChars')) + '</i><i><b>' + esc(t('sidesEst', { m: st.estMin })) + '</b></i></span>';
      h += '</button>';
    });
    h += '</div>';
    h += '<div class="sides-bar"><button class="btn gold" data-act="sides-print">' + esc(t('sidesPrint')) + '</button><button class="btn" data-act="sides-txt">' + esc(t('sidesTxt')) + '</button><button class="btn" data-act="sides-print-all">' + esc(t('sidesPrintAll')) + '</button><button class="btn" data-act="sides-txt-all">' + esc(t('sidesTxtAll')) + '</button></div>';
    h += '</section>';
    h += ttsBarHTML('sides');
    h += '<div class="paper sides-paper"><div class="doc sides-doc" id="sidesDoc">' + sidesDocHTML(p, sel) + '</div></div>';
    return h;
  }

  // ---------- 뷰: 원고지 (200자 원고지 자동 조판) ----------
  function msItems(p) {
    var items = [];
    var all = (S.msOpts.scope || 'all') === 'all';
    items.push({ kind: 'title', text: p.title || '무제', indent: 6 });
    if (!p.scenes.length) return items;
    if (p.logline && all) items.push({ kind: 'action', text: p.logline, indent: 1 });
    var scenes = all ? p.scenes : [sceneById(p, S.activeSceneId) || p.scenes[0]].filter(Boolean);
    scenes.forEach(function (sc) {
      var si = sceneIndex(p, sc.id);
      items.push({ kind: 'heading', text: 'S#' + (si + 1) + '. ' + headingText(sc) + (sc.title ? ' — ' + sc.title : ''), indent: 0 });
      var any = false;
      (sc.lines || []).forEach(function (b) {
        var x = srcText(b.x).trim(); if (!x) return;
        any = true;
        if (b.t === 'action') items.push({ kind: 'action', text: x, indent: 1 });
        else if (b.t === 'character') items.push({ kind: 'character', text: x, indent: 6 });
        else if (b.t === 'dialogue') items.push({ kind: 'dialogue', text: x, indent: 1 });
        else if (b.t === 'paren') items.push({ kind: 'paren', text: '(' + x + ')', indent: 4 });
        else if (b.t === 'transition') items.push({ kind: 'transition', text: x, indent: 10 });
        else if (b.t === 'heading') items.push({ kind: 'heading', text: x, indent: 0 });
      });
      if (!any && sc.summary) items.push({ kind: 'action', text: sc.summary, indent: 1 });
    });
    return items;
  }

  function msMeta(p, size) {
    return {
      paper: S.msOpts.paper === 'gray' ? 'gray' : 'classic', size: size,
      title: p.title || '', sizeLabel: size + t('msSizeUnit'), ofLabel: t('msOf')
    };
  }

  function viewMs() {
    var p = cur();
    var o = S.msOpts || {};
    var size = +o.size === 400 ? 400 : 200;
    var rows = size === 400 ? 20 : 10;
    var hasScene = p.scenes.length > 0;
    var res = MS.layout(msItems(p), 20, rows);
    var sheets = hasScene ? res.sheets.length : 0;
    var h = '<section class="panel ms-head-panel">';
    h += '<div class="sec-title"><h2>📜 ' + esc(t('msTitle')) + '</h2><span class="rt-pill">' + esc(t('msSheets', { n: sheets })) + '</span></div>';
    h += '<p class="muted small">' + esc(t('msLead')) + '</p>';
    h += '<div class="ms-stats">';
    h += '<div class="ms-stat"><i>' + esc(t('msChars')) + '</i><b>' + num(res.chars) + '<small>' + esc(t('msCharUnit')) + '</small></b></div>';
    h += '<div class="ms-stat"><i>' + esc(t('msCharsNoSpace')) + '</i><b>' + num(res.charsNoSpace) + '<small>' + esc(t('msCharUnit')) + '</small></b></div>';
    h += '<div class="ms-stat gold"><i>' + esc(t('msSheetsLabel', { n: size })) + '</i><b>' + sheets + '<small>' + esc(t('msSheetUnit')) + '</small></b></div>';
    h += '</div>';
    h += '<div class="ms-opts">';
    h += '<div class="ms-seg" role="group"><button type="button" class="' + (o.scope === 'all' ? 'on' : '') + '" data-act="ms-scope" data-scope="all">' + esc(t('msAll')) + '</button><button type="button" class="' + (o.scope !== 'all' ? 'on' : '') + '" data-act="ms-scope" data-scope="scene">' + esc(t('msScene')) + '</button></div>';
    h += '<div class="ms-seg" role="group"><button type="button" class="' + (o.paper !== 'gray' ? 'on' : '') + '" data-act="ms-paper" data-paper="classic">' + esc(t('msClassic')) + '</button><button type="button" class="' + (o.paper === 'gray' ? 'on' : '') + '" data-act="ms-paper" data-paper="gray">' + esc(t('msGray')) + '</button></div>';
    h += '<div class="ms-seg" role="group"><button type="button" class="' + (size === 200 ? 'on' : '') + '" data-act="ms-size" data-size="200">200' + esc(t('msSizeUnit')) + '</button><button type="button" class="' + (size === 400 ? 'on' : '') + '" data-act="ms-size" data-size="400">400' + esc(t('msSizeUnit')) + '</button></div>';
    h += '<button class="btn gold ms-print-btn" data-act="ms-print" type="button">' + esc(t('msPrint')) + '</button>';
    h += '</div></section>';
    if (!hasScene) {
      return h + '<section class="panel empty-panel"><p>' + esc(t('msEmpty')) + '</p><button class="btn gold" data-act="add-scene">' + esc(t('addScene')) + '</button></section>';
    }
    h += MS.docHTML(res, msMeta(p, size));
    return h;
  }

  // ---------- 대본 듣기 (TTS · window.speechSynthesis) ----------
  var TTS = {
    supported: (typeof window !== 'undefined') && !!(window.speechSynthesis && window.SpeechSynthesisUtterance),
    playing: false, paused: false, mode: 'script',
    queue: [], idx: -1, token: 0, timer: null, voices: [], remain: 0
  };
  var TTS_PITCH = [0.92, 0.62, 1.14, 1.24, 1.06];
  var TTS_RATE = [1.0, 0.9, 1.06, 0.94, 1.02];
  var TTS_NAMES = ['p', 'x', 'c', 's', 'm'];

  function ttsVoices() {
    try { TTS.voices = window.speechSynthesis.getVoices() || []; } catch (e) { TTS.voices = []; }
    return TTS.voices;
  }
  function ttsLangCode() { return S && S.lang === 'en' ? 'en-US' : S && S.lang === 'ja' ? 'ja-JP' : 'ko-KR'; }
  function ttsPickVoice(slot) {
    var vs = ttsVoices() || [];
    var pre = ttsLangCode().slice(0, 2);
    var local = vs.filter(function (v) { return String(v.lang || '').toLowerCase().indexOf(pre) === 0; });
    if (!local.length) local = vs;
    if (!local.length) return null;
    return local[slot % local.length];
  }
  function ttsProfile(p, charId) {
    if (!charId) return { pitch: 0.82, rateMul: 0.97, slot: 0 };
    var i = -1; (p.chars || []).forEach(function (c, k) { if (c.id === charId) i = k; });
    if (i < 0) i = 0;
    return { pitch: TTS_PITCH[i % TTS_PITCH.length], rateMul: TTS_RATE[i % TTS_RATE.length], slot: i };
  }
  function ttsScope() { return S.ttsScope === 'all' ? 'all' : 'scene'; }
  function ttsRateVal() { var r = +S.ttsRate; return (r >= 0.5 && r <= 2) ? r : 1.0; }

  function ttsBuildQueue() {
    var p = cur(); var q = [];
    if (TTS.mode === 'sides') {
      var sd = actorSides(p, S.activeCharId);
      if (!sd.char) return q;
      sd.scenes.forEach(function (row) {
        var sc = row.scene, head = 'S#' + (row.idx + 1) + '. ' + headingText(sc);
        q.push({ kind: 'heading', text: head, sceneId: sc.id, sceneIdx: row.idx, sceneTitle: sc.title || '', sceneHead: head, sidesRow: row.idx, sidesKey: '' });
        row.items.forEach(function (it, ii) {
          var key = row.idx + '-' + ii;
          var base = { sceneId: sc.id, sceneIdx: row.idx, sceneTitle: sc.title || '', sceneHead: head, sidesRow: row.idx, sidesKey: key };
          if (it.kind === 'action') q.push(Object.assign({ kind: 'action', text: it.text }, base));
          else if (it.kind === 'cue') {
            var cid = charByName(p, it.speaker);
            q.push(Object.assign({ kind: 'cue', text: t('sidesCue') + '. ' + it.speaker + '. ' + it.text, speakerId: cid ? cid.id : null }, base));
          }
          else if (it.kind === 'paren') q.push(Object.assign({ kind: 'paren', text: '(' + it.text + ')', speakerId: sd.char.id }, base));
          else if (it.kind === 'dialogue') q.push(Object.assign({ kind: 'dialogue', text: it.text, speakerId: sd.char.id }, base));
        });
      });
      return q.filter(function (x) { return String(x.text || '').trim(); });
    }
    var scenes = [];
    if (ttsScope() === 'all') scenes = p.scenes.slice();
    else { var sc0 = sceneById(p, S.activeSceneId) || p.scenes[0]; if (sc0) scenes = [sc0]; }
    scenes.forEach(function (sc) {
      var si2 = sceneIndex(p, sc.id), head = 'S#' + (si2 + 1) + '. ' + headingText(sc);
      var base = { sceneId: sc.id, sceneIdx: si2, sceneTitle: sc.title || '', sceneHead: head };
      q.push(Object.assign({ kind: 'heading', bi: 'heading', text: head }, base));
      var curSp = null;
      (sc.lines || []).forEach(function (b, bi) {
        if (b.t === 'character' && b.c) curSp = b.c;
        var txt = srcText(b.x).trim(); if (!txt) return;
        var sid = b.c || curSp;
        var it = Object.assign({ sceneId: sc.id, sceneIdx: si2, sceneTitle: sc.title || '', sceneHead: head, bi: bi }, {});
        if (b.t === 'action') q.push(Object.assign(it, { kind: 'action', text: txt }));
        else if (b.t === 'dialogue') q.push(Object.assign(it, { kind: 'dialogue', text: txt, speakerId: sid }));
        else if (b.t === 'paren') q.push(Object.assign(it, { kind: 'paren', text: '(' + txt + ')', speakerId: sid }));
        else if (b.t === 'transition') q.push(Object.assign(it, { kind: 'transition', text: txt }));
      });
    });
    return q.filter(function (x) { return String(x.text || '').trim(); });
  }

  function ttsClearHighlight() { $$('.tts-now').forEach(function (el) { el.classList.remove('tts-now'); }); }
  function ttsSetFocus(on) {
    var b = $('#blocks'); if (b) b.classList.toggle('tts-focus', !!on);
    var d = $('#sidesDoc'); if (d) d.classList.toggle('tts-focus', !!on);
  }
  function ttsHighlight(it) {
    ttsClearHighlight();
    var el = null;
    if (TTS.mode === 'sides') {
      if (it.kind === 'heading') el = document.querySelector('#sidesDoc .side-scene[data-ri="' + it.sidesRow + '"] .sc-head');
      else el = document.querySelector('#sidesDoc [data-si="' + it.sidesKey + '"]');
    } else {
      if (it.bi === 'heading') el = document.querySelector('#blocks .blk.heading');
      else el = document.querySelector('#blocks .blk[data-bi="' + it.bi + '"]');
    }
    if (el) {
      el.classList.add('tts-now');
      try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { try { el.scrollIntoView(); } catch (e2) {} }
    }
  }
  function ttsShowSceneTag(it) {
    var tag = $('#ttsSceneTag'); if (!tag || it.sceneIdx == null) return;
    tag.innerHTML = '<b>S#' + (it.sceneIdx + 1) + '</b><span>' + esc(it.sceneTitle || it.sceneHead || '') + '</span>';
    tag.classList.add('show');
    clearTimeout(ttsShowSceneTag._t);
    ttsShowSceneTag._t = setTimeout(function () { tag.classList.remove('show'); }, 2600);
  }

  function ttsBarHTML(kind) {
    var playing = TTS.playing, paused = TTS.paused;
    var h = '<div class="tts-bar' + (playing ? ' on' : '') + '" id="ttsBar" data-tts="' + kind + '">';
    h += '<div class="tts-main">';
    h += '<span class="tts-ico" aria-hidden="true">🎧</span>';
    var playLabel = !playing ? t('ttsPlay') : (paused ? t('ttsResume') : t('ttsPause'));
    h += '<button class="btn gold tts-btn" data-act="tts-play" type="button">' + esc(playLabel) + '</button>';
    h += '<button class="btn tts-btn" data-act="tts-stop" type="button"' + (playing ? '' : ' disabled') + '>' + esc(t('ttsStop')) + '</button>';
    h += '<label class="tts-rate"><span>' + esc(t('ttsRate')) + '</span><select id="ttsRate" aria-label="' + esc(t('ttsRate')) + '">';
    [0.8, 1.0, 1.2, 1.5].forEach(function (r) { h += '<option value="' + r.toFixed(1) + '"' + (Math.abs(r - ttsRateVal()) < 0.001 ? ' selected' : '') + '>' + r.toFixed(1) + '×</option>'; });
    h += '</select></label>';
    if (kind === 'script') {
      h += '<div class="tts-seg" role="group">';
      h += '<button type="button" class="' + (ttsScope() !== 'all' ? 'on' : '') + '" data-act="tts-scope" data-scope="scene">' + esc(t('ttsScopeScene')) + '</button>';
      h += '<button type="button" class="' + (ttsScope() === 'all' ? 'on' : '') + '" data-act="tts-scope" data-scope="all">' + esc(t('ttsScopeAll')) + '</button>';
      h += '</div>';
    }
    if (playing) h += '<span class="tts-stat"><i></i>' + esc(paused ? t('ttsPaused') : t('ttsNow')) + ' <b>' + (TTS.idx + 1) + ' / ' + TTS.queue.length + '</b></span>';
    h += '</div>';
    if (!TTS.supported) h += '<div class="tts-warn">⚠ ' + esc(t('ttsUnsupported')) + '</div>';
    else h += '<div class="tts-hint">' + esc(t('ttsHint')) + '</div>';
    h += '</div>';
    return h;
  }
  function ttsUpdateBar() {
    var bar = $('#ttsBar'); if (!bar) return;
    bar.outerHTML = ttsBarHTML(bar.getAttribute('data-tts') || 'script');
  }

  function ttsSpeak(it, done) {
    var finished = false;
    function fin() { if (finished) return; finished = true; clearTimeout(TTS.timer); done(); }
    var p = cur();
    var prof = ttsProfile(p, it.speakerId);
    var est = Math.max(1400, Math.round(it.text.length * 150 / Math.max(0.5, ttsRateVal() * prof.rateMul)) + 1600);
    TTS.remain = est;
    TTS.timer = setTimeout(fin, est);
    if (!TTS.supported) return;
    try {
      var u = new window.SpeechSynthesisUtterance(it.text);
      u.lang = ttsLangCode();
      u.rate = Math.max(0.5, Math.min(2, ttsRateVal() * prof.rateMul));
      u.pitch = prof.pitch;
      var v = ttsPickVoice(prof.slot);
      if (v) { try { u.voice = v; } catch (e) {} }
      u.onend = fin;
      u.onerror = function (ev) {
        var err = ev && ev.error;
        if (err === 'interrupted' || err === 'canceled') return;
        /* 음성 엔진이 없거나 실패하면 오류로 바로 넘기지 않고, 글자 수 기반 타이머로 페이스를 잡아 다음 줄로 넘긴다 */
      };
      window.speechSynthesis.speak(u);
    } catch (e) { /* 타이머가 다음 줄로 넘긴다 */ }
  }

  function ttsGo(i) {
    if (!TTS.playing || TTS.paused) return;
    if (i >= TTS.queue.length) { ttsFinished(); return; }
    TTS.idx = i;
    var it = TTS.queue[i];
    var changed = i > 0 && TTS.queue[i - 1] && TTS.queue[i - 1].sceneId !== it.sceneId;
    if (TTS.mode === 'script' && S.view === 'script' && it.sceneId && it.sceneId !== S.activeSceneId) {
      S.activeSceneId = it.sceneId; lastBlockIdx = -1; render();
      changed = true;
    }
    if (i === 0 || changed) ttsShowSceneTag(it);
    ttsHighlight(it);
    ttsUpdateBar();
    var token = ++TTS.token;
    ttsSpeak(it, function () {
      if (token !== TTS.token || !TTS.playing || TTS.paused) return;
      ttsGo(i + 1);
    });
  }

  function ttsCancel() {
    TTS.token++;
    clearTimeout(TTS.timer);
    try { if (TTS.supported) window.speechSynthesis.cancel(); } catch (e) {}
    TTS.playing = false; TTS.paused = false; TTS.queue = []; TTS.idx = -1;
  }
  function ttsStart(mode) {
    if (!TTS.supported) { toast(t('ttsUnsupported')); return; }
    ttsCancel();
    TTS.mode = mode || 'script';
    TTS.queue = ttsBuildQueue();
    if (!TTS.queue.length) { toast(t('ttsNoText')); return; }
    TTS.playing = true; TTS.paused = false; TTS.idx = 0;
    ttsSetFocus(true);
    ttsGo(0);
  }
  function ttsToggle() {
    if (!TTS.supported) { toast(t('ttsUnsupported')); return; }
    if (!TTS.playing) { ttsStart(S.view === 'sides' ? 'sides' : 'script'); return; }
    if (!TTS.paused) {
      TTS.paused = true;
      try { window.speechSynthesis.pause(); } catch (e) {}
      clearTimeout(TTS.timer);
      ttsUpdateBar();
    } else {
      TTS.paused = false;
      try { window.speechSynthesis.resume(); } catch (e) {}
      var token = TTS.token;
      clearTimeout(TTS.timer);
      TTS.timer = setTimeout(function () { if (token === TTS.token && TTS.playing && !TTS.paused) ttsGo(TTS.idx + 1); }, Math.max(1200, TTS.remain || 2500));
      ttsUpdateBar();
    }
  }
  function ttsStop() {
    ttsCancel();
    ttsClearHighlight(); ttsSetFocus(false);
    var tag = $('#ttsSceneTag'); if (tag) tag.classList.remove('show');
    ttsUpdateBar();
  }
  function ttsFinished() {
    ttsCancel();
    ttsClearHighlight(); ttsSetFocus(false);
    var tag = $('#ttsSceneTag'); if (tag) tag.classList.remove('show');
    ttsUpdateBar();
    toast(t('ttsDone'));
  }
  function ttsState() {
    var bar = $('#ttsBar'); var pb = bar && bar.querySelector('[data-act="tts-play"]');
    return {
      supported: TTS.supported, playing: TTS.playing, paused: TTS.paused, mode: TTS.mode, idx: TTS.idx,
      len: TTS.queue.length, rate: ttsRateVal(), scope: ttsScope(),
      label: pb ? pb.textContent : '', highlight: !!document.querySelector('.tts-now')
    };
  }

  // ---------- 뷰: 시나리오 팩토리 ----------
  function viewFactory() {
    var seed = S.factorySeed;
    var pj = F.build(seed);
    var d = F.decode(seed);
    var cidx = ['gi', 'si', 'pi', 'ci', 'ti'];
    var total = F.TOTAL;

    var h = '<section class="panel factory-hero">';
    h += '<div class="sec-title"><h2>🏭 ' + esc(t('factoryTitle')) + '</h2></div>';
    h += '<p class="muted">' + esc(t('factoryIntro')) + '</p>';
    h += '<div class="factory-total"><b>' + esc(t('factoryTotal', { n: num(total) })) + '</b><span class="muted">' + esc(t('factoryFormula', { g: F.GENRES.length, s: F.SETTINGS.length, p: F.PROTS.length, c: F.CONFLICTS.length, tw: F.TWISTS.length, t: F.TWISTS.length })) + '</span></div>';
    h += '<div class="factory-ctrl"><label class="seed-box"><span class="hash">#</span><input id="seedInput" inputmode="numeric" maxlength="6" value="' + pad6(seed) + '" aria-label="' + esc(t('factorySeed')) + '"></label>';
    h += '<button class="btn gold" data-act="factory-draw">' + esc(t('factoryDraw')) + '</button>';
    h += '<button class="btn" data-act="factory-load">' + esc(t('factoryLoad')) + '</button>';
    h += '<button class="btn" data-act="factory-copy-seed">' + esc(t('factoryCopySeed')) + '</button>';
    h += '<button class="btn" data-act="factory-copy-link">' + esc(t('factoryCopyLink')) + '</button></div>';
    h += '<p class="muted small">' + esc(t('factoryNoDup', { n: num(total) })) + '</p></section>';

    h += '<section class="panel factory-card">';
    h += '<div class="fc-top"><span class="seed-badge">#' + d.key + '</span><span class="muted small">' + esc(t('factoryRecipe')) + '</span></div>';
    h += '<h2 class="fc-title">' + esc(pj.title) + '</h2>';
    h += '<div class="fc-chips"><span class="fc-chip">' + esc(t('chipGenre')) + ' · ' + esc(F.GENRES[d.gi].emoji + ' ' + F.GENRES[d.gi].name) + '</span><span class="fc-chip">' + esc(t('chipSetting')) + ' · ' + esc(F.SETTINGS[d.si].name) + '</span><span class="fc-chip">' + esc(t('chipProt')) + ' · ' + esc(F.PROTS[d.pi].name + ' (' + F.PROTS[d.pi].role + ')') + '</span><span class="fc-chip">' + esc(t('chipConflict')) + ' · ' + esc(F.CONFLICTS[d.ci].name + ' (' + F.CONFLICTS[d.ci].role + ')') + '</span><span class="fc-chip">' + esc(t('chipTwist')) + ' · ' + esc(F.TWISTS[d.ti].name) + '</span></div>';
    h += '<blockquote class="fc-logline">' + esc(pj.logline) + '</blockquote>';
    h += '<div class="fc-stats"><span class="rt-pill">' + esc(t('minOf120', { n: totalMin(pj) })) + '</span><span class="rt-pill">' + esc(t('factoryScenes', { n: pj.scenes.length, m: totalMin(pj) })) + '</span><span class="rt-pill">' + esc(t('factoryChars')) + '</span><span class="rt-pill">🧵 ' + pj.foreshadows.length + '</span></div>';

    h += '<div class="fc-sec"><div class="k">' + esc(t('factoryChars')) + '</div><div class="fc-char-grid">';
    pj.chars.forEach(function (c) {
      h += '<div class="fc-char" style="--c:' + c.color + '"><b>' + esc(c.name) + '</b><i>' + esc(c.role === 'protagonist' ? t('roleProtagonist') : c.role === 'antagonist' ? t('roleAntagonist') : c.role === 'ally' ? t('roleAlly') : t('roleSupport')) + ' · ' + esc(c.role) + '</i><p><b>' + esc(t('charDesire')) + '</b> ' + esc(c.desire) + '</p><p><b>' + esc(t('charVoice')) + '</b> ' + esc(c.voice) + '</p></div>';
    });
    h += '</div></div>';

    h += '<div class="fc-sec"><div class="k">🧵 ' + esc(t('foreshadowCheck')) + '</div><div class="fc-fs">';
    pj.foreshadows.forEach(function (f) {
      var pi = sceneIndex(pj, f.plant) + 1, po = sceneIndex(pj, f.payoff) + 1;
      h += '<span class="fs-tag plant">' + esc(f.label) + ' · S#' + pi + ' → S#' + po + '</span>';
    });
    h += '</div></div>';

    h += '<div class="fc-sec"><div class="k">' + esc(t('factoryBeatStrip')) + '</div><div class="fc-beats">';
    BEATS.forEach(function (b) {
      h += '<div class="fc-beat"><span class="beat-no">' + b.k + '</span><span class="fc-beat-name">' + esc(t('b' + b.k + 'n')) + '</span><span class="muted">' + b.s + '–' + b.e + '</span></div>';
    });
    h += '</div></div>';

    h += '<div class="fc-sec"><div class="k">' + esc(t('docScenes')) + '</div><div class="fc-scene-list">';
    pj.scenes.slice(0, 8).forEach(function (sc, i) {
      h += '<div class="fc-scene"><span class="tll-sno">S#' + (i + 1) + '</span><b>' + esc(sc.title) + '</b><span class="muted">' + esc(headingText(sc)) + ' · ' + sc.min + '분</span><p>' + esc(sc.summary) + '</p></div>';
    });
    h += '<div class="muted small">… +' + Math.max(0, pj.scenes.length - 8) + ' / ' + pj.scenes.length + '</div></div></div>';

    h += '<div class="fc-actions"><button class="btn gold big" data-act="factory-import">' + esc(t('factoryImport')) + '</button></div>';
    h += '</section>';
    return h;
  }

  // ---------- 인쇄 문서 빌더 ----------
  function docCover(p) {
    var total = totalMin(p);
    var h = '<section class="pt-cover">';
    h += '<div class="pt-cover-top">' + esc(t('docBy')) + '</div>';
    h += '<div class="pt-cover-mid"><div class="pt-cover-sub">' + esc(t('docCoverSub')) + '</div><h1 class="pt-cover-title">' + esc(p.title || '') + '</h1>' + (p.logline ? '<p class="pt-cover-log">' + esc(p.logline) + '</p>' : '') + '<div class="pt-cover-meta">' + esc(t('genre_' + (p.genre || 'thriller'))) + ' · ' + esc(t('docTotal', { n: total, s: p.scenes.length, c: p.chars.length })) + '</div></div>';
    h += '<div class="pt-cover-foot">' + esc(t('docDate')) + ' ' + esc(dateLong()) + ' · © DAONSOFT</div>';
    h += '</section>';
    return h;
  }
  function docSynopsis(p) {
    if (!p.synopsis) return '';
    var ps = String(p.synopsis).split(/\n+/).filter(Boolean).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('');
    return '<section class="pg"><h2 class="doc-h2">' + esc(t('docSynopsis')) + '</h2>' + ps + '</section>';
  }
  function docChars(p) {
    var h = '<section class="pg"><h2 class="doc-h2">' + esc(t('docChars')) + '</h2>';
    p.chars.forEach(function (c) {
      h += '<div class="pt-char"><div class="pt-char-name">' + esc(c.name) + ' <span class="pt-char-role">' + esc(t('role' + cap(c.role || 'support'))) + '</span></div>';
      h += '<table class="pt-ctable"><tbody>';
      [[t('docDesire'), c.desire], [t('docFlaw'), c.flaw], [t('docVoice'), c.voice], [t('docArc'), c.arc]].forEach(function (row) {
        if (row[1]) h += '<tr><th>' + esc(row[0]) + '</th><td>' + esc(row[1]) + '</td></tr>';
      });
      h += '</tbody></table></div>';
    });
    h += '</section>';
    return h;
  }
  function docSceneList(p) {
    var h = '<section class="pg"><h2 class="doc-h2">' + esc(t('docScenes')) + '</h2><table class="pt-table"><thead><tr><th>' + esc(t('docColScene')) + '</th><th>' + esc(t('docColTime')) + '</th><th>' + esc(t('docColPlace')) + '</th><th>' + esc(t('docColMin')) + '</th><th>' + esc(t('docColBeat')) + '</th><th>' + esc(t('docColSummary')) + '</th></tr></thead><tbody>';
    p.scenes.forEach(function (sc, i) {
      h += '<tr><td class="c">S#' + (i + 1) + '</td><td>' + esc(ieLabel(sc) + ' · ' + dnLabel(sc)) + '</td><td>' + esc(sc.location || '') + '</td><td class="c">' + (+sc.min || 0) + '</td><td class="c">' + (+sc.beat || 1) + '</td><td>' + esc(sc.summary || '') + '</td></tr>';
    });
    h += '</tbody></table></section>';
    return h;
  }
  function docBody(p) {
    var h = '<section class="pg"><h2 class="doc-h2">' + esc(t('docBody')) + '</h2>';
    p.scenes.forEach(function (sc, i) {
      h += '<section class="sc-block"><div class="sc-head">S#' + (i + 1) + '. ' + esc(headingText(sc)) + '</div>';
      if (!sc.lines.length) h += '<p class="blk-action muted">' + esc(sc.summary || '') + '</p>';
      sc.lines.forEach(function (b) {
        if (b.t === 'action') h += '<p class="blk-action">' + esc(b.x || '') + '</p>';
        else if (b.t === 'character') h += '<p class="blk-character">' + esc(b.x || '') + '</p>';
        else if (b.t === 'dialogue') h += '<p class="blk-dialogue">' + esc(b.x || '') + '</p>';
        else if (b.t === 'paren') h += '<p class="blk-paren">(' + esc(b.x || '') + ')</p>';
        else if (b.t === 'transition') h += '<p class="blk-transition">' + esc(b.x || '') + '</p>';
        else if (b.t === 'heading') { /* 씬 헤딩은 메타로 출력 */ }
      });
      h += '</section>';
    });
    h += '</section>';
    return h;
  }
  function buildPrintDoc(p, opts) {
    opts = opts || {};
    var h = '';
    if (opts.cover) h += docCover(p);
    if (opts.synopsis) h += docSynopsis(p);
    if (opts.chars) h += docChars(p);
    if (opts.scenes) h += docSceneList(p);
    if (opts.body) h += docBody(p);
    return h;
  }

  function viewPrint() {
    var p = cur();
    var o = S.printOpts;
    var h = '<section class="panel"><div class="sec-title"><h2>🖨 ' + esc(t('printTitle')) + '</h2></div>';
    h += '<div class="k">' + esc(t('printOpts')) + '</div><div class="opt-row">';
    ['cover', 'synopsis', 'chars', 'scenes', 'body'].forEach(function (k) {
      h += '<label class="opt"><input type="checkbox" data-opt="' + k + '"' + (o[k] ? ' checked' : '') + '> ' + esc(t('opt' + cap(k))) + '</label>';
    });
    h += '</div>';
    h += '<div class="exp-row"><button class="btn gold" data-act="print-pdf">' + esc(t('printPdf')) + '</button><button class="btn" data-act="exp-txt">' + esc(t('expTxt')) + '</button><button class="btn" data-act="exp-fountain">' + esc(t('expFountain')) + '</button><button class="btn" data-act="exp-json">' + esc(t('expJson')) + '</button><button class="btn" data-act="imp-json">' + esc(t('impJson')) + '</button><input type="file" id="importFile" accept=".json,application/json" hidden></div>';
    h += '</section>';
    h += '<div class="preview-head"><span class="k">' + esc(t('printPreview')) + '</span><span class="muted small">A4 · ' + esc(t('minOf120', { n: totalMin(p) })) + ' · ' + esc(t('docTotal', { n: totalMin(p), s: p.scenes.length, c: p.chars.length })) + '</span></div>';
    h += '<div class="paper print-paper"><div class="doc" id="printPreview">' + buildPrintDoc(p, o) + '</div></div>';
    return h;
  }

  // ---------- 내보내기 ----------
  function safeName(s) { return String(s || 'scenario').replace(/[\\/:*?"<>|\n\r]+/g, ' ').trim().slice(0, 60) || 'scenario'; }

  function toTxt(p) {
    var out = [];
    out.push(p.title || '');
    if (p.logline) out.push(p.logline);
    out.push(t('genre_' + (p.genre || 'thriller')) + ' · ' + totalMin(p) + '분 · ' + p.scenes.length + '씬 · ' + p.chars.length + '인물');
    out.push('');
    if (p.synopsis) { out.push('[' + t('docSynopsis') + ']'); out.push(p.synopsis); out.push(''); }
    out.push('[' + t('docChars') + ']');
    p.chars.forEach(function (c) {
      out.push('- ' + c.name + ' (' + t('role' + cap(c.role || 'support')) + ')');
      if (c.desire) out.push('  · ' + t('docDesire') + ': ' + c.desire);
      if (c.flaw) out.push('  · ' + t('docFlaw') + ': ' + c.flaw);
      if (c.voice) out.push('  · ' + t('docVoice') + ': ' + c.voice);
      if (c.arc) out.push('  · ' + t('docArc') + ': ' + c.arc);
    });
    out.push('');
    out.push('[' + t('docScenes') + ']');
    p.scenes.forEach(function (sc, i) {
      out.push('S#' + (i + 1) + ' | ' + headingText(sc) + ' | ' + (+sc.min || 0) + '분 | ' + t('b' + (+sc.beat || 1) + 'n') + ' | ' + (sc.summary || ''));
    });
    out.push('');
    out.push('[' + t('docBody') + ']');
    p.scenes.forEach(function (sc, i) {
      out.push('');
      out.push('S#' + (i + 1) + '. ' + headingText(sc));
      out.push('');
      sc.lines.forEach(function (b) {
        if (b.t === 'action') out.push(b.x || '');
        else if (b.t === 'character') { out.push(''); out.push('        ' + (b.x || '')); }
        else if (b.t === 'dialogue') out.push('            ' + (b.x || ''));
        else if (b.t === 'paren') out.push('          (' + (b.x || '') + ')');
        else if (b.t === 'transition') out.push('                                                  ' + (b.x || ''));
      });
    });
    return out.join('\n');
  }

  function toFountain(p) {
    var out = [];
    out.push('Title: ' + (p.title || ''));
    out.push('Credit: SCENE MAKER · DAONSOFT');
    out.push('Draft date: ' + dateLong());
    if (p.logline) out.push('Notes: ' + p.logline.replace(/\n/g, ' '));
    out.push('');
    out.push('====');
    out.push('');
    if (p.synopsis) { out.push('.' + t('docSynopsis')); out.push(p.synopsis); out.push(''); }
    p.scenes.forEach(function (sc, i) {
      out.push('');
      out.push((sc.ie === 'EXT' ? 'EXT. ' : 'INT. ') + (sc.location || 'LOCATION') + ' - ' + (sc.dn || 'DAY'));
      out.push('');
      sc.lines.forEach(function (b) {
        if (b.t === 'action') { out.push(b.x || ''); out.push(''); }
        else if (b.t === 'character') { out.push((b.x || '').toUpperCase()); }
        else if (b.t === 'dialogue') { out.push(b.x || ''); out.push(''); }
        else if (b.t === 'paren') out.push('(' + (b.x || '') + ')');
        else if (b.t === 'transition') { out.push('> ' + (b.x || '').toUpperCase()); out.push(''); }
      });
    });
    return out.join('\n');
  }

  function actorTxt(p, charId) {
    var sd = actorSides(p, charId);
    if (!sd.char) return '';
    var me = sd.char, st = sd.stats;
    var out = [];
    out.push(t('sidesTxtHead', { name: me.name, title: p.title || '' }));
    out.push(t('sidesStatLine', { d: st.dialogues, s: st.scenes, c: num(st.chars), m: st.estMin }));
    out.push('');
    sd.scenes.forEach(function (row) {
      out.push('S#' + (row.idx + 1) + '. ' + headingText(row.scene));
      row.items.forEach(function (it) {
        if (it.kind === 'action') out.push('  [지문] ' + it.text);
        else if (it.kind === 'cue') out.push('  [' + t('sidesCue') + '] ' + it.speaker + ': ' + truncate(it.text, 140));
        else if (it.kind === 'paren') out.push('    (' + it.text + ')');
        else if (it.kind === 'dialogue') out.push('  ▶ ' + me.name + ': ' + it.text);
      });
      if (!row.hasMine) out.push('  (' + t('sidesNoDialogue') + ')');
      out.push('');
    });
    return out.join('\n');
  }

  function download(name, text, mime) {
    try {
      var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(function () { try { URL.revokeObjectURL(url); a.remove(); } catch (e) {} }, 1200);
      toast(t('expDone'));
    } catch (e) { toast(t('impFail')); }
  }

  function copyText(txt) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { toast(t('factoryCopied')); }, function () { fallbackCopy(txt); });
    } else fallbackCopy(txt);
  }
  function fallbackCopy(txt) {
    try {
      var ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy'); ta.remove();
      toast(ok ? t('factoryCopied') : t('factoryCopyFail'));
    } catch (e) { toast(t('factoryCopyFail')); }
  }

  // ---------- 인쇄 ----------
  function doPrint(kind) {
    var p = cur();
    var root = $('#printRoot');
    if (kind === 'sides') {
      if (!S.activeCharId) { var bs = p.chars.slice().sort(function (a, b) { return actorStats(p, b.id).dialogues - actorStats(p, a.id).dialogues; })[0]; if (bs) S.activeCharId = bs.id; }
      root.innerHTML = '<div class="doc sides-doc">' + sidesDocHTML(p, S.activeCharId) + '</div>';
    } else if (kind === 'sides-all') {
      root.innerHTML = '<div class="doc sides-doc">' + allSidesDocHTML(p) + '</div>';
    } else if (kind === 'manuscript') {
      var msize = +((S.msOpts && S.msOpts.size) === 400) ? 400 : 200;
      var mres = MS.layout(msItems(p), 20, msize === 400 ? 20 : 10);
      root.innerHTML = MS.docHTML(mres, msMeta(p, msize));
    } else {
      root.innerHTML = '<div class="doc">' + buildPrintDoc(p, S.printOpts) + '</div>';
    }
    try { window.print(); } catch (e) {}
  }

  // ---------- 프로젝트 조작 ----------
  function pickColor(i) { var cols = ['#e8b04b', '#d9534f', '#4c8dff', '#a78bfa', '#34d399', '#f472b6', '#38bdf8', '#facc15']; return cols[i % cols.length]; }

  function newScene(p, beat) {
    var tm = totalMin(p);
    var b = BEATS.find(function (x) { return tm >= x.s && tm < x.e; }) || BEATS[BEATS.length - 1];
    return { id: uid('sc'), beat: beat || b.k, title: '', location: '', ie: 'INT', dn: 'DAY', min: 2, tension: 5, chars: [], tags: [], summary: '', conflict: '', lines: [] };
  }

  function createFromTemplate(genreKey) {
    var G = D.GENRES[genreKey];
    var chars = G.chars.map(function (c, i) { return { id: 'c' + (i + 1), name: c.name, role: c.role, color: c.color || pickColor(i), desire: c.desire, flaw: c.flaw, voice: c.voice, arc: c.arc }; });
    var scenes = G.scenes.map(function (s, i) {
      return {
        id: uid('sc'), beat: s.beat, title: s.title, location: s.location, ie: s.ie, dn: s.dn, min: s.min, tension: s.tension || 5,
        chars: ['c1', 'c2', 'c3'], tags: (s.beat === 4 || s.beat === 9 || s.beat === 13) ? ['twist'] : [],
        summary: s.summary, conflict: s.conflict,
        lines: [{ t: 'action', x: s.summary + (s.conflict ? ' ' + s.conflict : '') }]
      };
    });
    var foreshadows = (G.foreshadows || []).map(function (f, i) {
      return { id: 'f' + (i + 1), label: f.label, plant: scenes[f.plant] ? scenes[f.plant].id : '', payoff: scenes[f.payoff] ? scenes[f.payoff].id : '', note: f.note || '' };
    });
    var p = {
      id: uid('p-'), title: G.title, genre: genreKey, logline: G.logline, synopsis: G.synopsis, targetMin: 120,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      chars: chars, scenes: scenes, foreshadows: foreshadows
    };
    S.projects.unshift(p);
    S.activeId = p.id; S.activeSceneId = scenes[0].id; S.activeCharId = 'c1'; S.view = 'board';
    persist(); render(); toast(t('projCreated'));
  }

  // ---------- 모달 ----------
  function openModal(html) {
    var root = $('#modalRoot');
    root.innerHTML = '<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true">' + html + '</div></div>';
    document.body.classList.add('modal-open');
  }
  function closeModal() {
    $('#modalRoot').innerHTML = '';
    document.body.classList.remove('modal-open');
  }
  function modalProjects() {
    var h = '<div class="modal-head"><h2>' + esc(t('modalProjects')) + '</h2><button class="mini" data-act="close-modal">✕</button></div>';
    h += '<div class="proj-list">';
    if (!S.projects.length) h += '<p class="muted">' + esc(t('projEmpty')) + '</p>';
    S.projects.forEach(function (p) {
      h += '<div class="proj-item ' + (p.id === S.activeId ? 'on' : '') + '"><div class="proj-info"><b>' + esc(p.title || '—') + '</b><span class="muted">' + esc(t('genre_' + (p.genre || 'thriller'))) + ' · ' + esc(t('projScenes', { n: p.scenes.length, m: totalMin(p) })) + ' · ' + esc(t('projUpdated', { d: dateShort(p.updatedAt) })) + (p.factorySeed ? ' · #' + esc(p.factorySeed) : '') + '</span></div>';
      h += '<div class="proj-acts"><button class="btn small" data-act="open-project" data-id="' + p.id + '">' + esc(t('open')) + '</button><button class="btn small" data-act="dup-project" data-id="' + p.id + '">' + esc(t('duplicate')) + '</button><button class="btn small danger" data-act="del-project" data-id="' + p.id + '">' + esc(t('delete')) + '</button></div></div>';
    });
    h += '</div><div class="modal-foot"><button class="btn gold" data-act="modal-new">＋ ' + esc(t('newProject')) + '</button><button class="btn" data-act="add-sample">' + esc(t('addSample')) + '</button></div>';
    openModal(h);
  }
  function modalNewProject() {
    var ex = (AG && AG.EXAMPLES) || [];
    var h = '<div class="modal-head"><h2>✨ ' + esc(t('modalNew')) + '</h2><button class="mini" data-act="close-modal" type="button">✕</button></div>';
    h += '<p class="muted small np-lead">' + esc(t('npLead')) + '</p>';
    h += '<div class="np-form">';
    h += '<label class="k" for="npTitle">' + esc(t('npFieldTitle')) + '</label>';
    h += '<input id="npTitle" class="inp np-title-inp" placeholder="' + esc(t('npTitlePh')) + '" maxlength="40" autocomplete="off">';
    h += '<label class="k" for="npIdea">' + esc(t('npFieldIdea')) + '</label>';
    h += '<input id="npIdea" class="inp" placeholder="' + esc(t('npIdeaPh')) + '" maxlength="120" autocomplete="off">';
    h += '<div class="np-actions"><button class="btn gold big" data-act="np-generate" type="button">' + esc(t('npGenerate')) + '</button><button class="btn" data-act="np-blank" type="button">' + esc(t('npBlank')) + '</button></div>';
    h += '<div class="np-ex-label k">' + esc(t('npExamples')) + '</div><div class="np-ex">';
    ex.forEach(function (e) {
      h += '<button type="button" class="np-chip" data-act="np-example" data-t="' + esc(e.title) + '" data-i="' + esc(e.idea) + '">' + esc(e.title) + '</button>';
    });
    h += '</div></div>';
    h += '<div class="np-genre-label k">' + esc(t('npGenreTpl')) + '</div><div class="genre-grid">';
    GENRE_ORDER.forEach(function (g) {
      var G = D.GENRES[g];
      h += '<button class="genre-card" data-act="new-genre" data-genre="' + g + '" style="--c:' + G.color + '"><span class="g-emoji">' + G.emoji + '</span><span class="g-name">' + esc(t('genre_' + g)) + '</span><span class="g-desc">' + esc(t('genreDesc_' + g)) + '</span><span class="g-meta">25씬 · 120분 · 15비트</span></button>';
    });
    h += '</div>';
    h += '<p class="muted small np-genre-intro">' + esc(t('newProjectIntro')) + '</p>';
    openModal(h);
    setTimeout(function () { var ti = $('#npTitle'); if (ti) { try { ti.focus({ preventScroll: true }); } catch (e) {} } }, 40);
  }

  function createAutoProject(title, idea) {
    title = String(title || '').trim(); idea = String(idea || '').trim();
    if (!title && !idea) { toast(t('npNeedTitle')); return; }
    var seed = Math.floor(Math.random() * 8999) + 1;
    var p = AG.build({ title: title, idea: idea, seed: seed });
    S.projects.unshift(p);
    S.activeId = p.id; S.activeSceneId = p.scenes[0] ? p.scenes[0].id : null; S.activeCharId = 'c1'; S.view = 'board';
    closeModal(); persist(); render(); window.scrollTo(0, 0);
    toast(t('npCreated', { t: p.title, n: p.scenes.length, c: p.chars.length }));
  }

  function createBlankProject(title) {
    title = String(title || '').trim() || t('untitled');
    var p = {
      id: uid('p-'), title: title, genre: 'thriller', logline: '', synopsis: '', targetMin: 120,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), chars: [], scenes: [], foreshadows: []
    };
    S.projects.unshift(p);
    S.activeId = p.id; S.activeSceneId = null; S.activeCharId = null; S.view = 'board';
    closeModal(); persist(); render(); window.scrollTo(0, 0); toast(t('projCreated'));
  }

  function rerollProject(p) {
    if (!p || !p.autoGen || !AG) return;
    var np = AG.reroll(p);
    if (!np) return;
    S.projects.unshift(np);
    S.activeId = np.id; S.activeSceneId = np.scenes[0] ? np.scenes[0].id : null; S.activeCharId = 'c1'; S.view = 'board';
    persist(); render(); window.scrollTo(0, 0);
    toast(t('rerollDone', { v: np.autoGen.version }));
  }

  // ---------- 렌더 ----------
  function render() {
    var y = window.scrollY;
    applyTheme();
    applyLangStatic();
    var p = cur();
    $$('#tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.view === S.view); b.setAttribute('aria-selected', b.dataset.view === S.view ? 'true' : 'false'); });
    var sel = $('#projectSelect');
    sel.innerHTML = S.projects.map(function (pr) { return '<option value="' + pr.id + '"' + (pr.id === p.id ? ' selected' : '') + '>' + esc(pr.title || '무제') + '</option>'; }).join('');
    var v = $('#view');
    var html = '';
    switch (S.view) {
      case 'timeline': html = viewTimeline(); break;
      case 'cards': html = viewCards(); break;
      case 'script': html = viewScript(); break;
      case 'chars': html = viewChars(); break;
      case 'sides': html = viewSides(); break;
      case 'ms': html = viewMs(); break;
      case 'factory': html = viewFactory(); break;
      case 'print': html = viewPrint(); break;
      default: html = viewBoard();
    }
    v.innerHTML = html;
    v.dataset.view = S.view;
    autosizeAll();
    window.scrollTo(0, y);
  }

  // ---------- 구조 변경 도우미 ----------
  function armConfirm(btn) {
    if (btn.dataset.armed === '1') { btn.dataset.armed = ''; btn.classList.remove('armed'); return true; }
    btn.dataset.armed = '1'; btn.classList.add('armed');
    toast(t('confirmHint'));
    setTimeout(function () { if (btn.isConnected) { btn.dataset.armed = ''; btn.classList.remove('armed'); } }, 3000);
    return false;
  }

  function addSceneAction(goScript) {
    var p = cur();
    var sc = newScene(p);
    p.scenes.push(sc);
    touch(p);
    if (goScript) { S.activeSceneId = sc.id; S.view = 'script'; lastBlockIdx = -1; }
    persist(); render();
    if (!goScript) {
      var el = document.querySelector('.scard[data-sid="' + sc.id + '"]');
      if (el) { el.classList.add('flash'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    }
  }

  function moveScene(p, id, dir) {
    var i = sceneIndex(p, id); var j = i + dir;
    if (i < 0 || j < 0 || j >= p.scenes.length) return;
    var tmp = p.scenes[i]; p.scenes[i] = p.scenes[j]; p.scenes[j] = tmp;
    touch(p); persist(); render();
    var el = document.querySelector('.scard[data-sid="' + id + '"]');
    if (el) el.scrollIntoView({ block: 'nearest' });
  }

  function deleteScene(p, id) {
    var i = sceneIndex(p, id); if (i < 0) return;
    p.scenes.splice(i, 1);
    p.foreshadows.forEach(function (f) { if (f.plant === id) f.plant = ''; if (f.payoff === id) f.payoff = ''; });
    if (S.activeSceneId === id) S.activeSceneId = p.scenes[Math.min(i, p.scenes.length - 1)] ? p.scenes[Math.min(i, p.scenes.length - 1)].id : null;
    touch(p); persist(); render(); toast(t('sceneDeleted'));
  }

  // ---------- 대본 편집기 동작 ----------
  function curScene() { var p = cur(); var sc = sceneById(p, S.activeSceneId); return sc; }
  function resolveSpeakerFromContext(sc, bi) {
    for (var i = bi; i >= 0; i--) {
      if (sc.lines[i] && sc.lines[i].t === 'character') return sc.lines[i].c || null;
    }
    return null;
  }
  function focusBlock(bi, atEnd) {
    var ta = document.querySelector('.blk-ta[data-bi="' + bi + '"]');
    if (ta) {
      ta.focus();
      var v = ta.value.length;
      try { ta.setSelectionRange(atEnd === false ? 0 : v, atEnd === false ? 0 : v); } catch (e) {}
      ta.scrollIntoView({ block: 'nearest' });
      lastBlockIdx = bi;
    }
  }
  function insertBlockAfter(bi) {
    var sc = curScene(); if (!sc) return;
    var curB = sc.lines[bi];
    var nt = 'action', nc = null;
    if (curB.t === 'character') { nt = 'dialogue'; nc = curB.c || null; }
    else if (curB.t === 'dialogue') { nt = 'character'; }
    else if (curB.t === 'paren') { nt = 'dialogue'; nc = curB.c || resolveSpeakerFromContext(sc, bi); }
    var nb = { t: nt, x: '' }; if (nc) nb.c = nc;
    sc.lines.splice(bi + 1, 0, nb);
    touch(cur()); scheduleSave(); render(); focusBlock(bi + 1, true);
  }
  function removeBlockAt(bi) {
    var sc = curScene(); if (!sc || bi < 0 || bi >= sc.lines.length) return;
    sc.lines.splice(bi, 1);
    touch(cur()); scheduleSave(); render();
    if (sc.lines.length) focusBlock(Math.min(bi - 1, sc.lines.length - 1), true);
  }
  function cycleBlockType(bi, shift) {
    var sc = curScene(); var b = sc.lines[bi]; if (!b) return;
    var order = ['action', 'character', 'dialogue', 'paren', 'transition'];
    var i = order.indexOf(b.t); if (i < 0) i = 0;
    var ni = (i + (shift ? -1 : 1) + order.length) % order.length;
    setBlockType(bi, order[ni]);
  }
  function setBlockType(bi, type) {
    var sc = curScene(); var b = sc.lines[bi]; if (!b) return;
    var p = cur();
    if (type === 'character') { b.c = charByName(p, b.x) ? charByName(p, b.x).id : null; }
    else if (type === 'dialogue' || type === 'paren') { if (!b.c) b.c = resolveSpeakerFromContext(sc, bi); }
    else { delete b.c; }
    b.t = type;
    touch(p); scheduleSave();
    var y = window.scrollY;
    render();
    window.scrollTo(0, y);
    focusBlock(bi, true);
  }
  function updateGauge() {
    var p = cur(); var total = totalMin(p); var pages = estPages(p);
    var gt = $('#gaugeText'), ge = $('#gaugeEst'), gf = $('#gaugeFill');
    if (gt) gt.textContent = t('minOf120', { n: total });
    if (ge) ge.textContent = t('estFromChars', { m: Math.round(pages), p: pages });
    if (gf) gf.style.width = Math.min(100, total / 120 * 100).toFixed(1) + '%';
  }

  // ---------- 이벤트: #view ----------
  function onViewClick(e) {
    var el = e.target.closest('[data-act],[data-fmt]');
    if (!el) return;
    var act = el.dataset.act;

    if (el.dataset.fmt) { // 서식 버튼
      e.preventDefault();
      applyFormat(el.dataset.fmt);
      return;
    }
    if (!act) return;

    var p = cur();
    switch (act) {
      case 'add-scene': addSceneAction(false); break;
      case 'add-scene-here': addSceneAction(true); break;
      case 'move-up': moveScene(p, el.dataset.id, -1); break;
      case 'move-down': moveScene(p, el.dataset.id, 1); break;
      case 'del-scene': if (armConfirm(el)) deleteScene(p, el.dataset.id); break;
      case 'toggle-char': {
        var sc = sceneById(p, el.dataset.id); if (!sc) break;
        var ci = sc.chars.indexOf(el.dataset.cid);
        if (ci >= 0) sc.chars.splice(ci, 1); else sc.chars.push(el.dataset.cid);
        touch(p); persist(); render(); break;
      }
      case 'toggle-tag': {
        var sc2 = sceneById(p, el.dataset.id); if (!sc2) break;
        var ti = sc2.tags.indexOf(el.dataset.tag);
        if (ti >= 0) sc2.tags.splice(ti, 1); else sc2.tags.push(el.dataset.tag);
        touch(p); persist(); render(); break;
      }
      case 'add-fs': {
        p.foreshadows.push({ id: uid('f'), label: '', plant: '', payoff: '', note: '' });
        touch(p); persist(); render(); break;
      }
      case 'del-fs': {
        p.foreshadows = p.foreshadows.filter(function (f) { return f.id !== el.dataset.id; });
        touch(p); persist(); render(); break;
      }
      case 'pick-scene': ttsStop(); S.activeSceneId = el.dataset.id; lastBlockIdx = -1; render(); break;
      case 'prev-scene': case 'next-scene': {
        ttsStop();
        var i = sceneIndex(p, S.activeSceneId); var j = i + (act === 'next-scene' ? 1 : -1);
        if (p.scenes[j]) { S.activeSceneId = p.scenes[j].id; lastBlockIdx = -1; render(); }
        break;
      }
      case 'add-block': {
        var s3 = curScene(); if (!s3) break;
        s3.lines.push({ t: 'action', x: '' });
        touch(p); scheduleSave(); render();
        focusBlock(s3.lines.length - 1, true); break;
      }
      case 'first-block': {
        var s4 = curScene(); if (!s4) break;
        s4.lines.push({ t: 'action', x: '' });
        touch(p); scheduleSave(); render(); focusBlock(0, true); break;
      }
      case 'cycle-type': cycleBlockType(+el.dataset.bi, false); break;
      case 'add-char': {
        p.chars.push({ id: uid('c'), name: '', role: 'support', color: pickColor(p.chars.length), desire: '', flaw: '', voice: '', arc: '' });
        touch(p); persist(); render(); break;
      }
      case 'del-char': {
        if (!armConfirm(el)) break;
        p.chars = p.chars.filter(function (c) { return c.id !== el.dataset.id; });
        p.scenes.forEach(function (s) { s.chars = (s.chars || []).filter(function (c) { return c !== el.dataset.id; }); });
        if (S.activeCharId === el.dataset.id) S.activeCharId = null;
        touch(p); persist(); render(); toast(t('charDeleted')); break;
      }
      case 'pick-actor': ttsStop(); S.activeCharId = el.dataset.id; render(); break;
      case 'sides-print': doPrint('sides'); break;
      case 'sides-print-all': doPrint('sides-all'); break;
      case 'sides-txt': {
        var ch = charById(p, S.activeCharId); if (ch) download(safeName(p.title) + ' - ' + safeName(ch.name) + ' SIDES.txt', actorTxt(p, ch.id)); break;
      }
      case 'sides-txt-all': {
        var all = p.chars.map(function (c) { return actorTxt(p, c.id); }).join('\n\n' + '='.repeat(48) + '\n\n');
        download(safeName(p.title) + ' - ALL SIDES.txt', all); break;
      }
      case 'factory-draw': {
        var rnd = Math.floor(Math.random() * F.TOTAL);
        try { var arr = new Uint32Array(1); window.crypto.getRandomValues(arr); rnd = arr[0] % F.TOTAL; } catch (er) {}
        S.factorySeed = rnd; persist(); render(); window.scrollTo(0, 0); break;
      }
      case 'factory-load': {
        var inp = $('#seedInput');
        var val = parseInt(String(inp.value || '').replace(/[^0-9]/g, ''), 10);
        if (isNaN(val) || val < 0 || val >= F.TOTAL) { toast(t('factoryInvalidSeed', { n: num(F.TOTAL - 1) })); break; }
        S.factorySeed = val; persist(); render(); window.scrollTo(0, 0); break;
      }
      case 'factory-copy-seed': copyText('#' + pad6(S.factorySeed)); break;
      case 'factory-copy-link': copyText(location.origin + location.pathname + '?seed=' + pad6(S.factorySeed)); break;
      case 'factory-import': {
        var pj = F.build(S.factorySeed);
        S.projects.unshift(pj);
        S.activeId = pj.id; S.activeSceneId = pj.scenes[0] ? pj.scenes[0].id : null; S.activeCharId = 'c1'; S.view = 'board';
        persist(); render(); window.scrollTo(0, 0); toast(t('factoryImported')); break;
      }
      case 'print-pdf': doPrint('script'); break;
      case 'exp-txt': download(safeName(p.title) + '.txt', toTxt(p)); break;
      case 'exp-fountain': download(safeName(p.title) + '.fountain', toFountain(p)); break;
      case 'exp-json': download(safeName(p.title) + ' - scenemaker-backup.json', JSON.stringify({ app: 'scene-maker', version: 1, exportedAt: new Date().toISOString(), projects: S.projects }, null, 2), 'application/json'); break;
      case 'imp-json': { var fi = $('#importFile'); if (fi) fi.click(); break; }
      case 'reroll': rerollProject(p); break;
      case 'tts-play': ttsToggle(); break;
      case 'tts-stop': ttsStop(); break;
      case 'tts-scope': ttsStop(); S.ttsScope = el.dataset.scope === 'all' ? 'all' : 'scene'; persist(); render(); break;
      case 'ms-scope': S.msOpts.scope = el.dataset.scope === 'scene' ? 'scene' : 'all'; persist(); render(); break;
      case 'ms-paper': S.msOpts.paper = el.dataset.paper === 'gray' ? 'gray' : 'classic'; persist(); render(); break;
      case 'ms-size': S.msOpts.size = +el.dataset.size === 400 ? 400 : 200; persist(); render(); break;
      case 'ms-print': doPrint('manuscript'); break;
    }
  }

  function applyFormat(fmt) {
    var sc = curScene(); if (!sc) return;
    if (fmt === 'heading') { var hl = $('#headingLoc'); if (hl) { hl.focus(); hl.scrollIntoView({ block: 'center' }); } return; }
    if (lastBlockIdx < 0 || lastBlockIdx >= sc.lines.length) {
      // 활성 블록이 없으면 새 블록을 추가해 서식 적용
      var nb = { t: fmt, x: '' };
      if (fmt === 'dialogue' || fmt === 'paren') nb.c = null;
      sc.lines.push(nb);
      touch(cur()); scheduleSave(); render();
      focusBlock(sc.lines.length - 1, true);
      return;
    }
    setBlockType(lastBlockIdx, fmt);
  }

  function onViewInput(e) {
    var el = e.target, p = cur();
    if (el.dataset.p) { // 프로젝트 필드
      p[el.dataset.p] = el.value; touch(p); scheduleSave();
      if (el.tagName === 'TEXTAREA') autosize(el);
      return;
    }
    if (el.dataset.fs) {
      var f = p.foreshadows.find(function (x) { return x.id === el.dataset.fs; });
      if (f) { f[el.dataset.f] = el.value; touch(p); scheduleSave(); }
      return;
    }
    if (el.dataset.sc) {
      var sc = sceneById(p, el.dataset.sc); if (!sc) return;
      var fld = el.dataset.f, val = el.value;
      if (fld === 'min' || fld === 'beat' || fld === 'tension') val = +val;
      sc[fld] = val; touch(p); scheduleSave();
      if (el.tagName === 'TEXTAREA') autosize(el);
      if (fld === 'tension') { var tv = el.parentElement && el.parentElement.querySelector('.tval'); if (tv) tv.textContent = val; }
      if (fld === 'location' && el.id === 'headingLoc') { /* 헤딩만 갱신 */ }
      return;
    }
    if (el.dataset.ch) {
      var c = charById(p, el.dataset.ch); if (!c) return;
      c[el.dataset.f] = el.value; touch(p); scheduleSave();
      if (el.tagName === 'TEXTAREA') autosize(el);
      if (el.dataset.f === 'name') {
        // 인물명이 바뀌면 그 이름으로 쓰인 인물명 블록의 c 연결도 갱신
        p.scenes.forEach(function (s) { s.lines.forEach(function (b) { if (b.t === 'character' && b.c === c.id) b.x = el.value; }); });
      }
      return;
    }
    if (el.classList && el.classList.contains('blk-ta')) {
      var sc3 = curScene(); if (!sc3) return;
      var bi = +el.dataset.bi; var b = sc3.lines[bi]; if (!b) return;
      b.x = el.value; touch(p); scheduleSave(); autosize(el);
      if (b.t === 'character') {
        var m = charByName(p, b.x);
        b.c = m ? m.id : null;
      }
      updateGauge();
    }
  }

  function onViewChange(e) {
    var el = e.target, p = cur();
    if (el.id === 'ttsRate') { S.ttsRate = parseFloat(el.value) || 1.0; persist(); return; }
    if (el.dataset.opt) { S.printOpts[el.dataset.opt] = el.checked; persist(); render(); return; }
    if (el.id === 'importFile') { handleImportFile(el.files && el.files[0]); return; }
    if (el.dataset.p === 'genre') { touch(p); persist(); render(); return; }
    if (el.dataset.fs) { touch(p); persist(); render(); return; }
    if (el.dataset.sc) {
      var fld = el.dataset.f;
      if (fld === 'min' || fld === 'beat' || fld === 'tension') { touch(p); persist(); render(); }
      return;
    }
    if (el.dataset.ch) { if (el.dataset.f === 'role') { touch(p); persist(); render(); } return; }
  }

  function onViewFocusIn(e) {
    var ta = e.target.closest('.blk-ta');
    if (ta) lastBlockIdx = +ta.dataset.bi;
  }

  function onViewKeydown(e) {
    var ta = e.target.closest('.blk-ta');
    if (!ta) return;
    var sc = curScene(); if (!sc) return;
    var bi = +ta.dataset.bi;
    if ((e.ctrlKey || e.metaKey) && /^[1-5]$/.test(e.key)) {
      e.preventDefault();
      var map = { '1': 'heading', '2': 'action', '3': 'character', '4': 'dialogue', '5': 'paren' };
      applyFormat(map[e.key]);
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      if (e.isComposing) return;
      e.preventDefault();
      insertBlockAfter(bi);
      return;
    }
    if (e.key === 'Backspace' && ta.value === '') {
      e.preventDefault();
      removeBlockAt(bi);
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      cycleBlockType(bi, e.shiftKey);
      return;
    }
  }

  // ---------- JSON 가져오기 ----------
  function handleImportFile(file) {
    if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var o = JSON.parse(fr.result);
        var arr = Array.isArray(o) ? o : (Array.isArray(o.projects) ? o.projects : (o && o.scenes ? [o] : null));
        if (!arr || !arr.length) { toast(t('impFail')); return; }
        var added = 0, lastId = null;
        arr.forEach(function (pr) {
          normalizeProject(pr);
          if (!pr.id) pr.id = uid('p-');
          var ex = S.projects.findIndex(function (x) { return x.id === pr.id; });
          if (ex >= 0) S.projects[ex] = pr; else S.projects.unshift(pr);
          lastId = pr.id; added++;
        });
        if (lastId) { S.activeId = lastId; S.activeSceneId = null; S.activeCharId = null; }
        persist(); render(); toast(t('impDone'));
      } catch (err) { toast(t('impFail')); }
    };
    fr.readAsText(file);
  }

  // ---------- 모달 클릭 ----------
  function onModalClick(e) {
    if (e.target.classList && e.target.classList.contains('modal-backdrop')) { closeModal(); return; }
    var el = e.target.closest('[data-act]'); if (!el) return;
    var act = el.dataset.act;
    switch (act) {
      case 'close-modal': closeModal(); break;
      case 'modal-new': modalNewProject(); break;
      case 'np-generate': createAutoProject(($('#npTitle') || {}).value, ($('#npIdea') || {}).value); break;
      case 'np-blank': createBlankProject(($('#npTitle') || {}).value); break;
      case 'np-example': {
        var nt = $('#npTitle'), ni = $('#npIdea');
        if (nt) nt.value = el.dataset.t || '';
        if (ni) ni.value = el.dataset.i || '';
        createAutoProject(el.dataset.t, el.dataset.i);
        break;
      }
      case 'new-genre': closeModal(); createFromTemplate(el.dataset.genre); break;
      case 'open-project':
        S.activeId = el.dataset.id; S.activeSceneId = null; S.activeCharId = null; closeModal(); persist(); render(); break;
      case 'dup-project': {
        var p = S.projects.find(function (x) { return x.id === el.dataset.id; }); if (!p) break;
        var c = clone(p); c.id = uid('p-'); c.title = (p.title || '무제') + ' (사본)'; c.createdAt = c.updatedAt = new Date().toISOString();
        // 씬/인물 id는 유지해도 프로젝트 안에서만 쓰이므로 충돌 없음
        S.projects.unshift(c); persist(); modalProjects(); toast(t('projDuplicated')); break;
      }
      case 'del-project': {
        if (!armConfirm(el)) break;
        var id = el.dataset.id;
        S.projects = S.projects.filter(function (x) { return x.id !== id; });
        if (S.activeId === id) { S.activeId = S.projects[0] ? S.projects[0].id : null; S.activeSceneId = null; S.activeCharId = null; }
        if (!S.projects.length) { var d = defaultState(); S.projects = d.projects; S.activeId = d.activeId; }
        persist(); modalProjects(); render(); toast(t('projDeleted')); break;
      }
      case 'add-sample': {
        if (S.projects.some(function (x) { return x.id === D.SAMPLE.id; })) { toast(t('sampleExists')); break; }
        var s = clone(D.SAMPLE); s.createdAt = s.updatedAt = new Date().toISOString();
        S.projects.unshift(s); S.activeId = s.id; S.activeSceneId = null; S.activeCharId = null;
        closeModal(); persist(); render(); toast(t('sampleAdded')); break;
      }
    }
  }

  // ---------- 전역 이벤트 ----------
  function bind() {
    var view = $('#view');
    view.addEventListener('click', onViewClick);
    view.addEventListener('input', onViewInput);
    view.addEventListener('change', onViewChange);
    view.addEventListener('focusin', onViewFocusIn);
    view.addEventListener('keydown', onViewKeydown);

    $('#tabs').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-view]'); if (!b) return;
      ttsStop();
      S.view = b.dataset.view; persist(); render(); window.scrollTo(0, 0);
    });
    $('#projectSelect').addEventListener('change', function (e) {
      ttsStop();
      S.activeId = e.target.value; S.activeSceneId = null; S.activeCharId = null; persist(); render(); window.scrollTo(0, 0);
    });
    $('#btnNew').addEventListener('click', modalNewProject);
    $('#btnProjects').addEventListener('click', modalProjects);
    $('#btnTheme').addEventListener('click', function () {
      S.theme = S.theme === 'light' ? 'dark' : 'light'; persist(); render();
    });
    $$('.lang-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        S.lang = b.dataset.lang; I.setLang(S.lang); persist(); render();
      });
    });
    $('#modalRoot').addEventListener('click', onModalClick);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && $('#modalRoot').innerHTML) closeModal();
    });
    var sp = $('#splash');
    var spBtn = $('#splashStart');
    function hideSplash() {
      if (!sp || sp.classList.contains('hide')) return;
      sp.classList.add('hide');
      try { sessionStorage.setItem('sm.splash', '1'); } catch (e) {}
      setTimeout(function () { sp.style.display = 'none'; }, 520);
    }
    if (spBtn) spBtn.addEventListener('click', hideSplash);
    if (sp) sp.addEventListener('click', function (e) { if (e.target === sp) hideSplash(); });
    try { if (sessionStorage.getItem('sm.splash') === '1') { sp.style.display = 'none'; } } catch (e) {}

    // 씬 카드 드래그 정렬 (데스크톱) — ⋮⋮ 손잡이를 누를 때만 draggable 켜짐
    var dragId = null;
    view.addEventListener('mousedown', function (e) {
      var h = e.target.closest('.drag-handle');
      if (h) { var card = h.closest('.scard'); if (card) card.setAttribute('draggable', 'true'); }
    });
    view.addEventListener('dragstart', function (e) {
      var card = e.target.closest && e.target.closest('.scard'); if (!card) return;
      dragId = card.dataset.sid;
      try { e.dataTransfer.setData('text/plain', dragId); e.dataTransfer.effectAllowed = 'move'; } catch (er) {}
      card.classList.add('dragging');
    });
    view.addEventListener('dragover', function (e) {
      var card = e.target.closest && e.target.closest('.scard'); if (!card || !dragId) return;
      e.preventDefault();
      var rect = card.getBoundingClientRect();
      var after = e.clientY > rect.top + rect.height / 2;
      $$('.scard.drop-before,.scard.drop-after', view).forEach(function (c) { c.classList.remove('drop-before', 'drop-after'); });
      card.classList.add(after ? 'drop-after' : 'drop-before');
    });
    view.addEventListener('drop', function (e) {
      var card = e.target.closest && e.target.closest('.scard'); if (!card || !dragId) return;
      e.preventDefault();
      var targetId = card.dataset.sid;
      if (targetId !== dragId) {
        var p = cur();
        var from = sceneIndex(p, dragId), to = sceneIndex(p, targetId);
        var rect = card.getBoundingClientRect(); var after = e.clientY > rect.top + rect.height / 2;
        var item = p.scenes.splice(from, 1)[0];
        var ni = sceneIndex(p, targetId) + (after ? 1 : 0);
        p.scenes.splice(ni, 0, item);
        touch(p); persist(); render();
      }
      dragId = null;
    });
    view.addEventListener('dragend', function (e) {
      dragId = null;
      $$('.scard', view).forEach(function (c) { c.classList.remove('dragging', 'drop-before', 'drop-after'); c.setAttribute('draggable', 'false'); });
    });
  }

  // ---------- 시작 ----------
  function init() {
    load();
    // ?seed=004821 공유 링크
    try {
      var m = /[?&]seed=(\d{1,6})/.exec(location.search);
      if (m) { S.factorySeed = +m[1]; S.view = 'factory'; try { sessionStorage.setItem('sm.splash', '1'); } catch (e) {} }
    } catch (e) {}
    bind();
    render();
    try { if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) navigator.serviceWorker.register('./sw.js').catch(function () {}); } catch (e) {}
    window.SM_APP = {
      getState: function () { return S; },
      render: render,
      buildPrintDoc: buildPrintDoc,
      sidesDocHTML: sidesDocHTML,
      allSidesDocHTML: allSidesDocHTML,
      actorSides: actorSides,
      doPrint: doPrint,
      ttsState: ttsState,
      ttsStop: ttsStop,
      autogen: window.SM_AUTOGEN,
      manuscript: window.SM_MANUSCRIPT,
      printRoot: function () { return $('#printRoot'); }
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
