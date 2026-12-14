(() => {
  // Sections in the order the computer ASVAB gives them, with its scored-question counts and time limits.
  const SECTIONS = {
    GS: { name: 'General Science', n: 15, min: 12 },
    AR: { name: 'Arithmetic Reasoning', n: 15, min: 55, pass: true },
    WK: { name: 'Word Knowledge', n: 15, min: 9, pass: true },
    PC: { name: 'Paragraph Comprehension', n: 10, min: 27, pass: true },
    MK: { name: 'Mathematics Knowledge', n: 15, min: 31, pass: true },
    EI: { name: 'Electronics Information', n: 15, min: 10 },
    AI: { name: 'Auto Information', n: 10, min: 7 },
    SI: { name: 'Shop Information', n: 10, min: 6 },
    MC: { name: 'Mechanical Comprehension', n: 15, min: 22 },
  };
  const FULL = Object.keys(SECTIONS);
  const PASS = ['AR', 'WK', 'PC', 'MK'];
  const STUDY_ORDER = ['MK', 'WK', 'PC', 'AR', 'GS', 'EI', 'AI', 'SI', 'MC'];
  const BANK = window.BANK;
  const KEY = 'asvab-prep-v1';
  const app = document.getElementById('app');

  let store = { stats: {}, history: [], run: null };
  try { Object.assign(store, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };

  let tick = null;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const get = id => { const [code, i] = id.split(':'); const [text, ...rest] = BANK[code][+i]; const parts = text.split('||');
    return { code, passage: parts.length > 1 ? parts[0] : '', q: parts[parts.length - 1], answer: rest[0], options: rest.slice(0, 4), why: rest[4] }; };
  const ids = code => BANK[code].map((_, i) => `${code}:${i}`);
  const letters = 'ABCD';

  // Missed questions first (study only), then the ones seen least.
  function pick(code, n, missedFirst) {
    const rank = id => { const s = store.stats[id]; if (!s) return 1; if (missedFirst && s.miss) return 0; return 1 + s.seen; };
    return shuffle(shuffle(ids(code)).sort((a, b) => rank(a) - rank(b)).slice(0, n));
  }
  const item = id => ({ id, order: shuffle([0, 1, 2, 3]), a: null });

  function start(mode, code, n) {
    if (store.run && !confirm('You have a test in progress. Throw it away and start a new one?')) return;
    let parts;
    if (mode === 'full' || mode === 'pass') parts = (mode === 'full' ? FULL : PASS).map(c => ({ code: c, items: pick(c, SECTIONS[c].n).map(item), deadline: null }));
    else if (mode === 'study') parts = [{ code, items: pick(code, n, true).map(item) }];
    else parts = [{ code: null, items: shuffle(Object.keys(store.stats).filter(id => store.stats[id].miss && safe(id))).slice(0, 20).map(item) }];
    store.run = { mode, parts, p: 0, i: 0 };
    save(); render('run');
  }
  const safe = id => { const [c, i] = id.split(':'); return BANK[c] && BANK[c][+i]; };
  const timed = run => run.mode === 'full' || run.mode === 'pass';

  function record(it) {
    const q = get(it.id), s = store.stats[it.id] || { seen: 0, got: false, miss: false };
    const ok = it.a !== null && q.options[it.a] === q.answer;
    s.seen++; s.miss = !ok; s.got = s.got || ok; store.stats[it.id] = s;
  }

  function render(view) {
    clearInterval(tick);
    window.scrollTo(0, 0);
    if (view === 'cheat') { app.innerHTML = ''; app.append(document.getElementById('cheat').content.cloneNode(true)); return; }
    if (view === 'run' && store.run) return renderRun();
    if (view === 'results') return renderResults(store.history[0]);
    renderHome();
  }

  function renderHome() {
    const got = c => ids(c).filter(id => store.stats[id] && store.stats[id].got).length;
    const total = FULL.reduce((n, c) => n + BANK[c].length, 0);
    const done = FULL.reduce((n, c) => n + got(c), 0);
    const misses = Object.keys(store.stats).filter(id => store.stats[id].miss && safe(id)).length;
    app.innerHTML = `
      <h1>Pass the ASVAB. Join the Air Guard.</h1>
      <div class="card"><b>Minimum AFQT: 31</b> with a high school diploma. <b>Aim for 50+.</b>
        <div class="muted">Only Arithmetic, Math Knowledge, Words and Paragraphs decide passing.</div>
        <div class="bar"><i style="width:${done / total * 100}%"></i></div>
        <div class="muted">${done} of ${total} questions answered correctly at least once</div></div>
      ${store.run ? '<button class="btn gold" id="resume">Resume your test</button>' : ''}
      <button class="btn ${store.run ? '' : 'gold'}" id="pass">Passing Test<small>55 questions · the 4 sections that decide your AFQT · timed</small></button>
      <button class="btn" id="full">Full Practice ASVAB<small>120 questions · 9 sections in real test order · timed</small></button>
      <button class="btn" id="miss" ${misses ? '' : 'disabled'}>Fix My Misses<small>${misses ? misses + ' waiting · 20 at a time' : 'Nothing missed yet'}</small></button>
      <h2>Study by section</h2>
      <p class="muted">Shows the answer and why after each question. Start at the top.</p>
      ${STUDY_ORDER.map(c => `<button class="btn" data-study="${c}">
        <span class="row"><span><b>${c}</b> · ${SECTIONS[c].name}</span>${SECTIONS[c].pass ? '<span class="tag">passing</span>' : '<span class="muted">job score</span>'}</span>
        <small>${got(c)} / ${BANK[c].length} learned</small><span class="bar" style="display:block"><i style="width:${got(c) / BANK[c].length * 100}%"></i></span></button>`).join('')}
      ${store.history.length ? '<h2>Past tests</h2>' + store.history.slice(0, 6).map(h => `<div class="card row"><span>${h.mode === 'full' ? 'Full practice' : 'Passing test'}<div class="muted">${new Date(h.at).toLocaleDateString()}</div></span><b>${h.ready}%</b></div>`).join('') : ''}
      <p class="muted">The real test also has Assembling Objects. It counts toward neither passing nor Air Force job scores, so it is not included.</p>`;
    const on = (id, f) => { const el = document.getElementById(id); if (el) el.onclick = f; };
    on('resume', () => render('run'));
    on('pass', () => start('pass'));
    on('full', () => start('full'));
    on('miss', () => start('miss'));
    app.querySelectorAll('[data-study]').forEach(b => b.onclick = () => chooseStudy(b.dataset.study));
  }

  function chooseStudy(code) {
    const len = BANK[code].length;
    const sizes = [...new Set([Math.min(10, len), Math.min(20, len), len])];
    app.innerHTML = `<h1>${SECTIONS[code].name}</h1><p class="muted">How many questions?</p>` +
      sizes.map(n => `<button class="btn" data-n="${n}">${n === len ? 'All ' + n : n} questions</button>`).join('');
    app.querySelectorAll('[data-n]').forEach(b => b.onclick = () => start('study', code, +b.dataset.n));
    window.scrollTo(0, 0);
  }

  function renderRun() {
    const run = store.run, part = run.parts[run.p], exam = timed(run);
    if (exam && !part.deadline) {
      const s = SECTIONS[part.code];
      app.innerHTML = `<div class="center"><p class="muted">Section ${run.p + 1} of ${run.parts.length}</p><h1>${s.name}</h1>
        <p><b>${part.items.length} questions · ${s.min} minutes</b></p>
        <p class="muted">No calculator. Have scratch paper. You cannot go back to a question, just like the computer test.</p></div>
        <button class="btn gold center" id="go">Start section</button><button class="btn center" id="quit">Throw away this test</button>`;
      document.getElementById('go').onclick = () => { part.deadline = Date.now() + s.min * 60000; save(); render('run'); };
      document.getElementById('quit').onclick = () => { if (confirm('Throw away this test?')) { store.run = null; save(); render('home'); } };
      return;
    }
    if (exam && Date.now() >= part.deadline) return endSection(true);

    const it = part.items[run.i], q = get(it.id), answered = !exam && it.a !== null;
    app.innerHTML = `
      <div class="row"><span class="muted"><b>${q.code}</b> · Question ${run.i + 1} of ${part.items.length}</span>${exam ? '<span class="timer" id="timer"></span>' : ''}</div>
      <div class="bar"><i style="width:${run.i / part.items.length * 100}%"></i></div>
      ${q.passage ? `<div class="passage">${esc(q.passage)}</div>` : ''}
      <div class="q">${esc(q.q)}</div>
      <div id="choices">${it.order.map((o, k) => {
        let cls = '';
        if (answered) { if (q.options[o] === q.answer) cls = 'right'; else if (it.a === o) cls = 'wrong'; }
        return `<button class="choice ${cls}" data-o="${o}" ${answered ? 'disabled' : ''}><b>${letters[k]}</b><span>${esc(q.options[o])}</span></button>`;
      }).join('')}</div>
      ${answered ? `<div class="why"><b class="${q.options[it.a] === q.answer ? 'good' : 'bad'}">${q.options[it.a] === q.answer ? 'Correct.' : 'Not quite.'}</b> ${esc(q.why)}</div>` : ''}
      <button class="btn gold center" id="next" ${it.a === null ? 'disabled' : ''}>${exam ? 'Confirm answer' : 'Next'}</button>
      <button class="btn center" id="exit">${exam ? 'Leave (the clock keeps running)' : 'Stop for now'}</button>`;

    const next = document.getElementById('next');
    app.querySelectorAll('.choice').forEach(b => b.onclick = () => {
      it.a = +b.dataset.o;
      if (exam) { app.querySelectorAll('.choice').forEach(x => x.classList.toggle('sel', x === b)); next.disabled = false; save(); }
      else { record(it); save(); const y = window.scrollY; renderRun(); window.scrollTo(0, y); }
    });
    next.onclick = () => {
      if (run.i + 1 < part.items.length) { run.i++; save(); render('run'); }
      else if (exam) endSection(false);
      else finish();
    };
    document.getElementById('exit').onclick = () => render('home');

    if (exam) {
      const show = () => {
        const left = Math.max(0, Math.ceil((part.deadline - Date.now()) / 1000)), el = document.getElementById('timer');
        if (!el) return;
        el.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
        el.classList.toggle('low', left < 60);
        if (!left) endSection(true);
      };
      show(); clearInterval(tick); tick = setInterval(show, 500);
    }
  }

  function endSection(timeUp) {
    clearInterval(tick);
    const run = store.run;
    if (timeUp) alert('Time is up for this section.');
    if (run.p + 1 < run.parts.length) { run.p++; run.i = 0; save(); render('run'); }
    else finish();
  }

  function finish() {
    const run = store.run, exam = timed(run);
    const items = run.parts.flatMap(p => p.items);
    if (exam) items.forEach(record);
    const by = {};
    items.forEach(it => { const q = get(it.id), r = by[q.code] || (by[q.code] = { right: 0, n: 0 }); r.n++; if (it.a !== null && q.options[it.a] === q.answer) r.right++; });
    const result = { at: Date.now(), mode: run.mode, by, items: items.map(it => ({ id: it.id, a: it.a })) };
    if (exam) {
      const pct = (...c) => c.reduce((s, x) => s + by[x].right, 0) / c.reduce((s, x) => s + by[x].n, 0);
      // Same weighting as the AFQT (verbal counts twice), applied to percent correct.
      result.ready = Math.round((pct('AR') + pct('MK') + 2 * pct('WK', 'PC')) / 4 * 100);
      store.history.unshift(result); store.history = store.history.slice(0, 10);
    }
    store.run = null; save();
    renderResults(result);
  }

  function renderResults(res) {
    clearInterval(tick); window.scrollTo(0, 0);
    if (!res) return renderHome();
    const p = c => res.by[c].right / res.by[c].n;
    const exam = res.mode === 'full' || res.mode === 'pass';
    const right = Object.values(res.by).reduce((s, r) => s + r.right, 0), n = res.items.length;
    let head = `<h1>Done</h1><div class="center"><div class="big">${right}/${n}</div></div>`;
    if (exam) {
      const msg = res.ready >= 70 ? 'On track. Do one more on a different day to be sure.' : res.ready >= 55 ? 'Getting close. Work the sections below 70%.' : 'Keep studying before you book the retest. That is normal at the start.';
      head = `<h1>Your readiness</h1><div class="card center"><div class="big">${res.ready}%</div><b>${msg}</b>
        <p class="muted">Weighted percent correct on the 4 passing sections. This is <b>not</b> an AFQT score: the real one is a percentile from an adaptive test. Study target: 70% or higher.</p></div>`;
    }
    let jobs = '';
    if (res.mode === 'full') {
      const ve = (res.by.WK.right + res.by.PC.right) / (res.by.WK.n + res.by.PC.n);
      const as = (res.by.AI.right + res.by.SI.right) / (res.by.AI.n + res.by.SI.n);
      const avg = (...v) => Math.round(v.reduce((a, b) => a + b, 0) / v.length * 100);
      jobs = '<h2>Job areas (practice strength)</h2><div class="card">' + [['Mechanical', avg(p('AR'), as, p('MC'), ve)], ['Administrative', avg(p('MK'), ve)], ['General', avg(p('AR'), ve)], ['Electronics', avg(p('AR'), p('EI'), p('GS'), p('MK'))]]
        .map(([k, v]) => `<div class="row"><span>${k}</span><b>${v}%</b></div>`).join('') + '</div>';
    }
    const missed = res.items.map(x => ({ ...x, q: get(x.id) })).filter(x => x.a === null || x.q.options[x.a] !== x.q.answer);
    app.innerHTML = head +
      '<h2>By section</h2>' + Object.keys(res.by).map(c => `<div class="card"><div class="row"><span><b>${c}</b> · ${SECTIONS[c].name}</span><b class="${p(c) >= .7 ? 'good' : 'bad'}">${res.by[c].right}/${res.by[c].n}</b></div><div class="bar"><i style="width:${p(c) * 100}%"></i></div></div>`).join('') +
      jobs +
      (missed.length ? '<h2>Review what you missed</h2>' + missed.map(x => `<div class="card"><div class="muted">${x.q.code}${x.q.passage ? ' · ' + esc(x.q.passage) : ''}</div><p><b>${esc(x.q.q)}</b></p>
        <div class="bad">You: ${x.a === null ? 'no answer' : esc(x.q.options[x.a])}</div><div class="good">Answer: ${esc(x.q.answer)}</div><div class="muted">${esc(x.q.why)}</div></div>`).join('') : '<p class="good">Nothing missed.</p>') +
      '<button class="btn gold center" data-go="home">Back home</button>';
  }

  document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) render(b.dataset.go); });
  render(location.hash === '#cheat' ? 'cheat' : 'home');
})();
