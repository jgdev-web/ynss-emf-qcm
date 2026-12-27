(function () {
  'use strict';
  const KEY = 'ynss-emf-qcm-v1';
  const LET = 'ABCDE';
  const EXAM_LINE = 0.4; // 6 / 15
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const app = $('#app');

  const byId = {};
  QUESTIONS.forEach(q => { byId[q.id] = q; });
  const topicLabel = {};
  TOPICS.forEach(t => { topicLabel[t.id] = t.label; });

  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const fmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

  /* ---------- storage (per-viewer convenience only) ---------- */
  let memFallback = null;
  function loadStore() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && typeof d === 'object' && d.q && Array.isArray(d.tests)) return d;
      }
    } catch (e) { /* storage unavailable */ }
    return memFallback || { tests: [], q: {} };
  }
  let store = loadStore();
  function saveStore() {
    memFallback = store;
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* ignore */ }
  }

  /* ---------- helpers ---------- */
  function shuffle(a) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  const seenOf = id => (store.q[id] && store.q[id].seen) || 0;
  function weakIds() {
    return QUESTIONS.filter(q => {
      const r = store.q[q.id];
      return r && (r.last === 'w' || r.last === 's');
    }).map(q => q.id);
  }
  function pick(n, pool) {
    let ids = pool === 'weak' ? weakIds() : (pool === 'poeq' ? QUESTIONS.filter(q => q.p).map(q => q.id) : []);
    if (!ids.length) ids = QUESTIONS.map(q => q.id);
    if (n >= ids.length) return shuffle(ids);
    // weighted draw without replacement: weight = importance / (1 + times seen)
    const keyed = ids.map(id => {
      const w = (byId[id].i || 2) / (1 + seenOf(id));
      return { id: id, key: Math.pow(Math.random(), 1 / w) };
    });
    keyed.sort((a, b) => b.key - a.key);
    return shuffle(keyed.slice(0, n).map(x => x.id));
  }
  function grade(it) {
    if (!it.sel.length) return 's';
    const a = it.q.a.slice().sort((x, y) => x - y).join(',');
    const b = it.sel.slice().sort((x, y) => x - y).join(',');
    return a === b ? 'c' : 'w';
  }
  function show(html, focusSel) {
    app.innerHTML = html;
    window.scrollTo(0, 0);
    if (focusSel) {
      const el = $(focusSel);
      if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
    }
  }

  /* ---------- state ---------- */
  const settings = { n: 15, mode: 'exam', pool: 'all' };
  let T = null;
  let view = 'home';

  /* ---------- HOME ---------- */
  function pickHTML(name, val, on, title, sub, disabled) {
    return '<label class="pick' + (on ? ' on' : '') + (disabled ? ' off' : '') + '">' +
      '<input type="radio" name="' + name + '" value="' + val + '"' + (on ? ' checked' : '') + (disabled ? ' disabled' : '') + '>' +
      '<b>' + title + '</b><small>' + sub + '</small></label>';
  }

  function home() {
    view = 'home';
    T = null;
    const weak = weakIds().length;
    if (settings.pool === 'weak' && !weak) settings.pool = 'all';
    const tests = store.tests;
    const best = tests.length ? Math.max.apply(null, tests.map(t => t.c / t.n)) : null;
    const right = QUESTIONS.filter(q => store.q[q.id] && store.q[q.id].last === 'c').length;
    const counts = {};
    QUESTIONS.forEach(q => { counts[q.t] = (counts[q.t] || 0) + 1; });
    const multi = QUESTIONS.filter(q => q.k === 'm').length;
    const poeqN = QUESTIONS.filter(q => q.p).length;

    const recent = tests.slice(-5).reverse().map(t => {
      const d = new Date(t.t);
      const when = isNaN(d) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
      return '<li><span>' + when + ' · ' + (t.mode === 'learn' ? 'learn' : 'exam') + '</span><span class="mono">' + t.c + '/' + t.n + '</span></li>';
    }).join('');

    show(
      '<header class="mast"><div class="mast-text">' +
        '<p class="eyebrow">YNSS · 66396 · EMF part</p>' +
        '<h1 data-focus tabindex="-1">EMF <span>QCM</span> trainer</h1>' +
        '<p class="lede">' + QUESTIONS.length + ' questions from the POEQ, the slides and the class notes. <span class="pstar" aria-hidden="true">★</span> marks the ' + poeqN + ' questions linked to a POEQ. Every test draws a fresh random set, with shuffled options. The real exam: 15 questions, at least 6 correct.</p>' +
      '</div><div class="ppi" aria-hidden="true"><div class="sweep"></div><i></i><i></i><i></i><i></i></div></header>' +

      '<section class="card"><h2>New test</h2><p class="sub">Pick a length and a mode, then go.</p>' +
        '<fieldset><legend>Questions</legend><div class="seg" data-group="n">' +
          pickHTML('n', 15, settings.n === 15, '15', 'Like the exam') +
          pickHTML('n', 30, settings.n === 30, '30', 'Longer drill') +
          pickHTML('n', 60, settings.n === 60, '60', 'Marathon') +
          pickHTML('n', QUESTIONS.length, settings.n === QUESTIONS.length, String(QUESTIONS.length), 'Whole bank') +
        '</div></fieldset>' +
        '<fieldset><legend>Mode</legend><div class="seg" data-group="mode">' +
          pickHTML('mode', 'exam', settings.mode === 'exam', 'Exam', 'Corrections at the end') +
          pickHTML('mode', 'learn', settings.mode === 'learn', 'Learn', 'Correction after each question') +
        '</div></fieldset>' +
        '<fieldset><legend>Questions drawn from</legend><div class="seg" data-group="pool">' +
          pickHTML('pool', 'all', settings.pool === 'all', 'Everything', 'POEQ ★ topics weigh more, least-seen first') +
          pickHTML('pool', 'poeq', settings.pool === 'poeq', '★ POEQ only', poeqN + ' POEQ-linked questions') +
          pickHTML('pool', 'weak', settings.pool === 'weak', 'My weak spots', weak ? weak + ' question' + (weak > 1 ? 's' : '') + ' missed or skipped last time' : 'Unlocks after your first test', !weak) +
        '</div></fieldset>' +
        '<div class="row"><button class="btn" id="start">Start the test</button></div>' +
      '</section>' +

      '<section class="card"><h2>Your progress</h2><p class="sub">Saved in this browser only.</p>' +
        '<div class="stats">' +
          '<div class="stat"><span class="n">' + tests.length + '</span><span class="l">tests taken</span></div>' +
          '<div class="stat"><span class="n">' + (best === null ? '–' : Math.round(best * 100) + '%') + '</span><span class="l">best score</span></div>' +
          '<div class="stat"><span class="n">' + right + '/' + QUESTIONS.length + '</span><span class="l">right last time</span></div>' +
        '</div>' +
        (recent ? '<details class="topics" style="margin-top:14px"><summary>Recent tests</summary><ul class="tl">' + recent + '</ul></details>' : '') +
        '<details class="topics" style="margin-top:10px"><summary>What is in the bank</summary><ul class="tl">' +
          TOPICS.map(t => '<li><span>' + (/^P/.test(t.id) ? '<span class="pstar" aria-hidden="true">★</span>' : '') + esc(t.label) + '</span><span class="mono">' + (counts[t.id] || 0) + '</span></li>').join('') +
        '</ul><p class="note">Exam format: every question has 3 options and exactly one correct answer.' + (multi ? ' (' + multi + ' questions allow several answers.)' : '') + '</p></details>' +
        (store.tests.length ? '<p class="note"><button class="btn link" id="reset">Reset my history</button></p>' : '') +
      '</section>' +
      '<p class="note">Unofficial practice material, written from the course slides and class notes. Answers may contain mistakes: when in doubt, trust the slides.</p>',
      '[data-focus]'
    );

    $$('input[type=radio]').forEach(inp => inp.addEventListener('change', () => {
      const g = inp.name;
      settings[g] = g === 'n' ? +inp.value : inp.value;
      $$('input[name=' + g + ']').forEach(x => x.closest('.pick').classList.toggle('on', x.checked));
    }));
    $('#start').addEventListener('click', () => startTest(pick(settings.n, settings.pool), settings.mode));
    const rs = $('#reset');
    if (rs) {
      let armed = false, timer = null;
      rs.addEventListener('click', () => {
        if (!armed) {
          armed = true;
          rs.textContent = 'Click again to erase your history';
          timer = setTimeout(() => { armed = false; rs.textContent = 'Reset my history'; }, 4000);
        } else {
          clearTimeout(timer);
          store = { tests: [], q: {} };
          saveStore();
          home();
        }
      });
    }
  }

  /* ---------- TEST ---------- */
  function startTest(ids, mode) {
    const qs = ids.map(id => {
      const q = byId[id];
      return { q: q, perm: shuffle(q.o.map((_, i) => i)), sel: [], checked: false, res: null };
    });
    T = { qs: qs, i: 0, mode: mode, n: qs.length };
    renderQuiz('.qtext');
  }

  function optsHTML(it, revealed, name) {
    const q = it.q, multi = q.k === 'm';
    return '<ul class="opts" role="group" aria-labelledby="qt-' + name + '">' + it.perm.map((oi, pos) => {
      const sel = it.sel.indexOf(oi) >= 0;
      const corr = q.a.indexOf(oi) >= 0;
      let cls = 'opt' + (multi ? ' k-m' : ''), key = LET[pos], tag = '';
      if (revealed) {
        if (corr && sel) { cls += ' ok'; key = '✓'; tag = 'Your answer ✓'; }
        else if (corr) { cls += ' miss'; key = '✓'; tag = 'Missed'; }
        else if (sel) { cls += ' no'; key = '✗'; tag = 'Your answer ✗'; }
        else { cls += ' neutral'; }
      } else if (sel) { cls += ' sel'; }
      return '<li><label class="' + cls + '">' +
        '<input type="' + (multi ? 'checkbox' : 'radio') + '" name="' + name + '" value="' + oi + '"' + (sel ? ' checked' : '') + (revealed ? ' disabled' : '') + '>' +
        '<span class="key" aria-hidden="true">' + key + '</span>' +
        '<span class="otxt">' + fmt(q.o[oi]) +
        (revealed ? '<span class="why">' + (tag ? '<span class="tag">' + tag + ' · </span>' : '') + fmt(q.e[oi]) + '</span>' : '') +
        '</span></label></li>';
    }).join('') + '</ul>';
  }

  function starChip(q) {
    return q.p ? '<span class="chip star" title="Linked to a POEQ (Potential Oral Exam Question)"><span aria-hidden="true">★</span> POEQ</span>' : '';
  }

  function typeChip(q) {
    return q.k === 'm'
      ? '<span class="chip type multi">Select ALL that apply</span>'
      : '<span class="chip type">3 options · 1 correct</span>';
  }

  function renderQuiz(focusSel) {
    view = 'quiz';
    const it = T.qs[T.i], q = it.q, multi = q.k === 'm';
    const learn = T.mode === 'learn';
    const revealed = learn && it.checked;
    const last = T.i === T.n - 1;
    const pct = Math.round((T.i / T.n) * 100);

    let primary;
    if (learn && !it.checked) primary = 'Check answer';
    else primary = last ? 'See results' : 'Next';
    if (!learn) primary = last ? 'Finish' : 'Next';
    const skipLabel = learn ? 'I don’t know' : 'Skip';

    show(
      '<div class="qbar"><span class="pos">Question ' + (T.i + 1) + ' / ' + T.n + '</span>' +
        '<button class="btn link" id="quit">Quit test</button></div>' +
      '<div class="prog" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="' + T.n + '" aria-valuenow="' + T.i + '"><span style="width:' + pct + '%"></span></div>' +
      '<section class="card">' +
        '<div class="tags">' + typeChip(q) + starChip(q) + '<span class="chip">' + esc(topicLabel[q.t]) + '</span></div>' +
        '<h2 class="qtext" id="qt-q" tabindex="-1">' + fmt(q.q) + '</h2>' +
        optsHTML(it, revealed, 'q') +
        (revealed ? '<p class="src">Source: ' + esc(q.s) + '</p>' : '') +
        '<div class="actions"><div>' + (revealed ? '' : '<button class="btn ghost" id="skip">' + skipLabel + '</button>') + '</div>' +
        '<button class="btn" id="go"' + (revealed || it.sel.length ? '' : ' disabled') + '>' + primary + '</button></div>' +
      '</section>',
      focusSel
    );

    const inputs = $$('.opts input');
    const go = $('#go');
    inputs.forEach(inp => inp.addEventListener('change', () => {
      it.sel = inputs.filter(x => x.checked).map(x => +x.value);
      inputs.forEach(x => x.closest('.opt').classList.toggle('sel', x.checked));
      go.disabled = !it.sel.length;
    }));

    go.addEventListener('click', () => {
      if (learn && !it.checked) {
        it.checked = true;
        it.res = grade(it);
        renderQuiz('#go');
        return;
      }
      if (!it.res) it.res = grade(it);
      advance();
    });
    const skip = $('#skip');
    if (skip) skip.addEventListener('click', () => {
      it.sel = [];
      it.res = 's';
      if (learn) { it.checked = true; renderQuiz('#go'); }
      else advance();
    });

    const quit = $('#quit');
    let armed = false, timer = null;
    quit.addEventListener('click', () => {
      if (!armed) {
        armed = true;
        quit.textContent = 'Click again to quit (progress is lost)';
        timer = setTimeout(() => { armed = false; quit.textContent = 'Quit test'; }, 4000);
      } else { clearTimeout(timer); home(); }
    });
  }

  function advance() {
    if (T.i < T.n - 1) { T.i++; renderQuiz('.qtext'); }
    else finish();
  }

  document.addEventListener('keydown', e => {
    if (view !== 'quiz' || !T || e.ctrlKey || e.metaKey || e.altKey) return;
    const it = T.qs[T.i];
    const revealed = T.mode === 'learn' && it.checked;
    const k = e.key.toLowerCase();
    if (k === 'enter') {
      if (e.target && e.target.tagName === 'BUTTON') return; // native click
      const go = $('#go');
      if (go && !go.disabled) { e.preventDefault(); go.click(); }
      return;
    }
    if (revealed) return;
    let pos = -1;
    if (/^[1-5]$/.test(k)) pos = +k - 1;
    else if (/^[a-e]$/.test(k)) pos = k.charCodeAt(0) - 97;
    if (pos < 0) return;
    const inputs = $$('.opts input');
    const inp = inputs[pos];
    if (!inp) return;
    e.preventDefault();
    if (it.q.k === 'm') inp.checked = !inp.checked; else inp.checked = true;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  });

  /* ---------- FINISH & RESULTS ---------- */
  function finish() {
    T.qs.forEach(it => { if (!it.res) it.res = grade(it); });
    const c = T.qs.filter(x => x.res === 'c').length;
    const w = T.qs.filter(x => x.res === 'w').length;
    const s = T.qs.filter(x => x.res === 's').length;
    T.qs.forEach(it => {
      const r = store.q[it.q.id] || { seen: 0, ok: 0, last: null };
      r.seen++;
      if (it.res === 'c') r.ok++;
      r.last = it.res;
      store.q[it.q.id] = r;
    });
    store.tests.push({ t: Date.now(), n: T.n, c: c, w: w, s: s, mode: T.mode });
    if (store.tests.length > 30) store.tests = store.tests.slice(-30);
    saveStore();
    result();
  }

  function result() {
    view = 'result';
    const n = T.n;
    const c = T.qs.filter(x => x.res === 'c').length;
    const w = T.qs.filter(x => x.res === 'w').length;
    const s = T.qs.filter(x => x.res === 's').length;
    const pct = c / n;
    const above = pct >= EXAM_LINE;
    const R = 60, C = 2 * Math.PI * R;
    const ang = EXAM_LINE * 2 * Math.PI;
    const tx1 = 75 + (R - 11) * Math.cos(ang), ty1 = 75 + (R - 11) * Math.sin(ang);
    const tx2 = 75 + (R + 11) * Math.cos(ang), ty2 = 75 + (R + 11) * Math.sin(ang);

    const topics = {};
    T.qs.forEach(it => {
      const t = topics[it.q.t] || (topics[it.q.t] = { n: 0, c: 0 });
      t.n++; if (it.res === 'c') t.c++;
    });
    const bars = TOPICS.filter(t => topics[t.id]).map(t => {
      const x = topics[t.id], p = x.c / x.n;
      const cls = p < 0.5 ? 'weak' : p < 0.75 ? 'mid' : '';
      return '<div class="bar ' + cls + '"><div class="top"><span>' + esc(t.label) + '</span><span class="mono">' + x.c + '/' + x.n + '</span></div>' +
        '<div class="track"><span class="fill" style="width:' + Math.round(p * 100) + '%"></span></div></div>';
    }).join('');

    const order = { w: 0, s: 1, c: 2 };
    const sorted = T.qs.map((it, idx) => ({ it: it, idx: idx })).sort((a, b) => order[a.it.res] - order[b.it.res] || a.idx - b.idx);
    const review = sorted.map(o => {
      const it = o.it, sym = it.res === 'c' ? '✓' : it.res === 'w' ? '✗' : '–';
      return '<details class="rev"' + (it.res !== 'c' ? ' open' : '') + '><summary><span class="st ' + it.res + '" aria-label="' +
        (it.res === 'c' ? 'Correct' : it.res === 'w' ? 'Wrong' : 'Skipped') + '">' + sym + '</span>' +
        (it.q.p ? '<span class="pstar" role="img" aria-label="POEQ question">★</span>' : '') + '<span>' + fmt(it.q.q) + '</span></summary>' +
        '<div class="body"><div class="tags">' + typeChip(it.q) + starChip(it.q) + '<span class="chip">' + esc(topicLabel[it.q.t]) + '</span></div>' +
        optsHTML(it, true, 'r' + o.idx) + '<p class="src">Source: ' + esc(it.q.s) + '</p></div></details>';
    }).join('');

    const redo = T.qs.filter(x => x.res !== 'c').map(x => x.q.id);

    show(
      '<section class="card"><div class="score">' +
        '<div class="ring" role="img" aria-label="Score ' + c + ' out of ' + n + '"><svg viewBox="0 0 150 150" aria-hidden="true">' +
          '<circle cx="75" cy="75" r="' + R + '" fill="none" stroke="var(--line)" stroke-width="12"/>' +
          '<circle cx="75" cy="75" r="' + R + '" fill="none" stroke="' + (above ? 'var(--good)' : 'var(--bad)') + '" stroke-width="12" stroke-linecap="butt" stroke-dasharray="' + (pct * C).toFixed(1) + ' ' + C.toFixed(1) + '"/>' +
          '<line x1="' + tx1.toFixed(1) + '" y1="' + ty1.toFixed(1) + '" x2="' + tx2.toFixed(1) + '" y2="' + ty2.toFixed(1) + '" stroke="var(--ink)" stroke-width="3"/>' +
        '</svg><div class="big">' + c + '/' + n + '<small>' + Math.round(pct * 100) + '%</small></div></div>' +
        '<div style="flex:1 1 220px;min-width:0"><p class="verdict ' + (above ? 'up' : 'down') + '" data-focus tabindex="-1">' + (above ? '▲ Above the exam line' : '▼ Below the exam line') + '</p>' +
        '<p class="sub" style="margin:0">The tick on the ring marks 40%, i.e. 6 correct out of 15. Format unknown: assume wrong answers may be penalised.</p></div>' +
      '</div>' +
      '<div class="stats" style="margin-top:18px">' +
        '<div class="stat"><span class="n">' + c + '</span><span class="l">✓ correct</span></div>' +
        '<div class="stat"><span class="n">' + w + '</span><span class="l">✗ wrong</span></div>' +
        '<div class="stat"><span class="n">' + s + '</span><span class="l">– skipped</span></div>' +
      '</div></section>' +

      '<section class="card"><h2>By topic</h2><p class="sub">Red = under 50%. Orange = under 75%.</p><div class="bars">' + bars + '</div></section>' +

      '<section class="card"><div class="row">' +
        (redo.length ? '<button class="btn" id="retry">Retry my mistakes (' + redo.length + ')</button>' : '') +
        '<button class="btn' + (redo.length ? ' ghost' : '') + '" id="again">New test</button>' +
        '<button class="btn ghost" id="home">Home</button>' +
      '</div></section>' +

      '<h2 style="margin:24px 0 10px;font-size:26px">Review</h2>' + review,
      '[data-focus]'
    );

    const mode = T.mode;
    const rt = $('#retry');
    if (rt) rt.addEventListener('click', () => startTest(shuffle(redo), mode));
    $('#again').addEventListener('click', () => startTest(pick(settings.n, settings.pool), settings.mode));
    $('#home').addEventListener('click', home);
  }

  home();
})();
