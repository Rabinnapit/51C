// Quiz, flashcard, written and overlay sessions.
import { DB, EVENTS, RISK } from './data.js';
import { S, save, note, count, finishTask, rate, GAP, status, trimExams, deck } from './state.js';
import { $, $$, esc, icon, pc, clock, rng, shuffle, drawing, bar, issue, table, toast, ask, plural, niceDay, dayStr, addDays } from './ui.js';
import { ai, grade, gradeText, aiError, hideAI } from './ai.js';

export const run = { quiz: null, cards: null, timers: {} };   // plain data, so an app update can restore it
// An open quiz, exam or deck is also kept in this browser. Phones close web pages without asking. Clocks stop while the app is closed.
const KEEP = 'bsprep.run';
export function keepRun() {
  try {
    const quiz = run.quiz && !run.quiz.done ? run.quiz : null, cards = run.cards?.q.length ? run.cards : null, timers = Object.fromEntries(Object.entries(run.timers).filter(([, t]) => t.on || t.acc));
    if (quiz || cards || Object.keys(timers).length) localStorage.setItem(KEEP, JSON.stringify({ v: 1, t: Date.now(), quiz, cards, timers })); else localStorage.removeItem(KEEP);
  } catch { /* storage is blocked */ }
}
export function restoreRun() {
  try {
    const x = JSON.parse(localStorage.getItem(KEEP)); if (x?.v !== 1) return; const away = Math.max(0, Date.now() - x.t); if (away > 14 * 864e5) return;
    if (x.quiz?.items?.length && x.quiz.i < x.quiz.items.length && x.quiz.items.every(it => resolve(it, 1))) run.quiz = { ...x.quiz, t0: x.quiz.t0 + away };
    if (x.cards?.q?.length && x.cards.q.every(id => DB.C[id])) run.cards = { ...x.cards, t0: x.cards.t0 + away };
    for (const [k, t] of Object.entries(x.timers || {})) run.timers[k] = { acc: (+t.acc || 0) + (t.on ? Math.max(0, x.t - t.on) / 1000 : 0), on: 0 };
  } catch { /* the content changed or the record is damaged: start clean */ }
}
export function dropRun() { run.quiz = null; run.cards = null; run.timers = {}; keepRun(); }

// ---- questions of every type resolve to one shape
const KIND = { line: ['boundary', 'pl', 'feba', 'flot', 'loc', 'ld', 'loa', 'fcl', 'pld', 'fscl', 'cfl', 'rfl', 'msr', 'bhl', 'infil'], area: ['aa', 'obj', 'bp', 'sp', 'ea', 'nai', 'tai', 'atkpos', 'obelt', 'nfa', 'rfa', 'ffa'], arrow: ['axm', 'axs', 'axa', 'doam', 'doas', 'ctratk'], point: ['ckpt', 'contact', 'coord', 'dp', 'pp', 'trp'], post: ['op', 'recop', 'foop', 'cbrnop', 'cop'], obst: ['oblock', 'odisrupt', 'ofix', 'oturn', 'minefld', 'apmine', 'atmine', 'unmine', 'abatis', 'rblock', 'atdu', 'atdc', 'atdm', 'wuns', 'wsf', 'wdf', 'wsc', 'wdc', 'wtc'] };
export const kindOf = k => Object.keys(KIND).find(x => KIND[x].includes(k)) || 'task';
const peers = k => DB.drills.graphics.map(g => g[0]).filter(x => x !== k && kindOf(x) === kindOf(k) && DB.gName[x] !== DB.gName[k]);
// Longest draft, in characters. The saved record holds every draft at once and must stay under 256 KiB.
export const ROOM = { sar: 3000, coa: 4500, poa: 4500, sae: 7000 };
export function resolve(it, seed) {
  const r = rng(seed);
  const pack = (right, wrong, f) => { const o = shuffle([{ v: right, ok: 1 }, ...shuffle(wrong, r).slice(0, 3).map(v => ({ v }))], r); return { opts: o.map(x => f(x.v)), a: o.findIndex(x => x.ok) }; };
  if (it.t === 'q') { const q = DB.Q[it.id], o = shuffle(q.o.map((x, i) => ({ x, ok: i === 0 })), r); return { rec: q.id, l: q.l, stem: q.q, opts: o.map(z => esc(z.x)), a: o.findIndex(z => z.ok), why: q.w, ref: q.r }; }
  if (it.t === 'gfx') return { rec: 'g_' + it.id, l: 'sym', stem: 'What is this graphic?', art: drawing(DB.G[it.id]), ...pack(it.id, peers(it.id), k => esc(DB.gName[k])), why: DB.gClue[it.id] + '.', ref: 'FM 1-02.2' };
  if (it.t === 'gfr') return { rec: 'g_' + it.id, l: 'sym', stem: `Which graphic means "${DB.gName[it.id]}"?`, pics: 1, ...pack(it.id, peers(it.id), k => drawing(DB.G[k])), why: DB.gClue[it.id] + '.', ref: 'FM 1-02.2' };
  if (it.t === 'unit') { const u = DB.U[it.id]; return { rec: 'u_' + it.id, l: 'sym', stem: { eq: 'What equipment is this?', in: 'What installation is this?', ac: 'What activity is this?' }[u.g] || 'What kind of unit is this?', art: drawing(u, 'unit'), ...pack(it.id, (u.g ? DB.equip.filter(x => x.g === u.g) : DB.units).map(x => x.id).filter(x => x !== it.id), k => esc(DB.U[k].n)), why: `${u.n}: ${u.c}.`, ref: 'FM 1-02.2' }; }
  if (it.t === 'annex') { const a = DB.annex[it.id], all = DB.drills.annexQuiz.filter(x => x !== it.id), flip = r() < .5; return { rec: 'a_' + it.id, l: 'ord', stem: flip ? `Which annex is ${a[1]}?` : `What is Annex ${a[0]}?`, ...pack(it.id, all, k => flip ? 'Annex ' + k : esc(DB.annex[k][1])), why: `Annex ${a[0]} is ${a[1]}. Lead: ${a[2]}. ${a[3]}.`, ref: 'FM 5-0' }; }
  if (it.t === 'sort') { const s = DB.sort[it.id]; return { rec: 'p_' + it.id, l: 'ord', stem: 'Which paragraph does this line belong in?', quote: s[1], opts: DB.drills.paras.map(esc), a: s[2], why: s[3] + '.', ref: 'FM 5-0', fixed: 1 }; }
  if (it.t === 'mdmp') { const m = DB.prod[it.id]; return { rec: 'm_' + it.id, l: 'pln', stem: m[3] === 'i' ? 'Which MDMP step needs this before it can start?' : 'Which MDMP step produces this?', quote: m[1], opts: DB.drills.steps7.map(s => esc(s.slice(2))), a: m[2], why: m[4] + '.', ref: 'FM 5-0, chapter 5', fixed: 1 }; }
  if (it.t === 'risk') { const [i, j] = it.id.split('').map(Number), k = RISK.m[i][j], keys = ['EH', 'H', 'M', 'L']; return { rec: 'r_' + it.id, l: 'rsk', stem: `${RISK.sev[i]} severity, ${RISK.prob[j].toLowerCase()} probability. What is the risk level?`, opts: keys.map(x => `${RISK.n[x]} (${x})`), a: keys.indexOf(k), why: `${RISK.sev[i]} and ${RISK.prob[j].toLowerCase()} is ${RISK.n[k].toLowerCase()}.`, ref: 'ATP 5-19', fixed: 1 }; }
  if (it.t === 'seq') { const s = DB.seq[it.id]; let o = shuffle(s[3].map((x, i) => i), r); if (o.every((x, i) => x === i)) o = o.reverse(); return { rec: it.id, l: s[1], stem: s[2], seq: s[3], show: o, why: s[3].map((x, i) => `${i + 1}. ${x}`).join('  '), ref: DB.L[s[1]].refs[0] }; }
}
export const pick = {
  lesson: id => [...shuffle(DB.L[id].qs.map(q => ({ t: 'q', id: q }))), ...DB.drills.sequences.filter(s => s[1] === id).map(s => ({ t: 'seq', id: s[0] }))],
  gfx: (n = 12) => weighted(DB.drills.graphics.map(g => g[0]), 'g_', n).map((id, i) => ({ t: i % 3 === 2 ? 'gfr' : 'gfx', id })),
  unit: (n = 12) => weighted(DB.units.map(u => u.id), 'u_', n).map(id => ({ t: 'unit', id })),
  eq: (n = 12) => weighted(DB.equip.map(u => u.id), 'u_', n).map(id => ({ t: 'unit', id })),
  mdmp: (n = 12) => weighted(DB.drills.mdmp.map(m => m[0]), 'm_', n).map(id => ({ t: 'mdmp', id })),
  sort: (n = 12) => weighted(DB.drills.sorter.map(s => s[0]), 'p_', n).map(id => ({ t: 'sort', id })),
  annex: (n = 12) => weighted(DB.drills.annexQuiz, 'a_', n).map(id => ({ t: 'annex', id })),
  risk: (n = 10) => weighted(RISK.sev.flatMap((_, i) => RISK.prob.map((_, j) => `${i}${j}`)), 'r_', n).map(id => ({ t: 'risk', id })),
  seq: () => shuffle(DB.drills.sequences.map(s => ({ t: 'seq', id: s[0] }))).slice(0, 6),
  quick: (n = 10) => weighted(DB.questions.map(q => q.id), '', n).map(id => ({ t: 'q', id })),
  // Two from every lesson. Getting both right by guessing is about a 1 in 16 chance.
  place: () => DB.lessons.flatMap(l => shuffle(l.qs).slice(0, 2)).map(id => ({ t: 'q', id })),
  missed: (n = 15) => shuffle(DB.questions.filter(q => S.items[q.id] && !S.items[q.id].l)).slice(0, n).map(q => ({ t: 'q', id: q.id })),
  weak: (n = 15) => { const bad = DB.lessons.filter(l => status(l.id) === 'hostile').map(l => l.id), pool = DB.questions.filter(q => (S.items[q.id] && !S.items[q.id].l) || bad.includes(q.l)); const a = shuffle(pool).slice(0, n); if (a.length < n) for (const x of weighted(DB.questions.map(q => q.id), '', n * 2)) { if (a.length >= n) break; if (!a.some(q => q.id === x)) a.push(DB.Q[x]); } return a.map(q => ({ t: 'q', id: q.id })); },
  exam: (n = 50) => { const mdmp = DB.questions.filter(q => ['pln', 'ipe', 'man', 'coa', 'wgm', 'ord'].includes(q.l)), rest = DB.questions.filter(q => !mdmp.includes(q)), k = Math.round(n * .6); return shuffle([...shuffle(mdmp).slice(0, k), ...shuffle(rest).slice(0, n - k)]).map(q => ({ t: 'q', id: q.id })); },
};
// Missed items come up first, then new ones. New questions from lessons already read come before the rest.
const met = id => { const l = DB.Q[id]?.l; return !l || S.read[l] || S.cfg.skip.includes(l); };
function weighted(ids, pre, n) { return shuffle(ids).map(id => { const x = S.items[pre + id]; return { id, w: !x ? met(id) ? 1 : 2 : x.l ? 3 + x.n * .1 : 0 }; }).sort((a, b) => a.w - b.w).slice(0, n).map(x => x.id).sort(() => Math.random() - .5); }

// Plan tasks open the exact drill they name. Back goes to the page that drill lives on.
const START = {
  gfx: () => ['Tactical graphics', pick.gfx(12), 'S:gfx', '#symbols'], unit: () => ['Unit symbols', pick.unit(12), 'S:unit', '#symbols'], eq: () => ['Equipment and places', pick.eq(12), 'S:eq', '#symbols'],
  mdmp: () => ['MDMP products', pick.mdmp(12), 'S:mdmp', '#sequences'], seq: () => ['Process order', pick.seq(), 'S:seq', '#sequences'], sort: () => ['Paragraph sorter', pick.sort(12), 'S:sort', '#orders'], annex: () => ['Annex match', pick.annex(12), 'S:annex', '#orders'],
  weak: () => ['Weak areas', pick.weak(15), 'Q:weak', '#practice'], exam: () => ['Recall exam', pick.exam(50), 'X', '#practice', { mode: 'exam', limit: 3600 }],
};
export const homeOf = id => id.startsWith('q-') ? DB.L[id.slice(2)] && '#learn-' + id.slice(2) : START[id]?.()[3];
export async function startTask(id) {
  if (id === 'exam' && !await ask('Start the recall exam?', '50 questions in 60 minutes, with no feedback until the end.', 'Start', 'Not now')) return;
  const l = id.startsWith('q-') && id.slice(2), [t, items, task, back, o] = l ? [DB.L[l].short, pick.lesson(l), 'Q:' + l, '#home'] : START[id](); startQuiz(t, items, { task, back, ...o });
}
export async function startQuiz(title, items, o = {}) {
  const open = run.quiz; if (open && !open.done && open.mode === 'exam' && Object.keys(open.ans).length > 4 && !await ask(`Leave your open ${open.place ? 'placement check' : 'exam'}?`, `You are on question ${open.i + 1} of ${open.items.length}. Starting something else drops it.`, 'Leave it', 'Keep it')) { location.hash = '#session'; return; }
  if (!items.length) { toast('Nothing to review there yet.'); return; }
  run.quiz = { title, items, i: 0, ans: {}, seed: Math.floor(Math.random() * 1e9), mode: o.mode || 'learn', limit: o.limit || 0, t0: Date.now(), task: o.task || '', place: o.place ? 1 : 0, back: o.back || location.hash || '#practice', done: false };
  if (location.hash === '#session') dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#session';
}
let tick = 0;
export function sessionView(root) {
  clearInterval(tick); const z = run.quiz;
  if (!z) { root.innerHTML = `<div class="empty"><h1 tabindex="-1">No session open</h1><p>Pick a quiz or drill to start.</p><a class="btn" href="#practice">Go to practice</a></div>`; return; }
  if (z.done) return results(root, z); keepRun();
  const it = z.items[z.i], v = resolve(it, z.seed + z.i * 7919), a = z.ans[z.i], exam = z.mode === 'exam', shown = a && !exam;
  const optBtn = (h, i) => { const st = !a ? '' : exam ? (a.p === i ? 'sel' : '') : i === v.a ? 'ok' : a.p === i ? 'no' : 'dim'; return `<button class="opt ${st} ${v.pics ? 'pic' : ''}" data-i="${i}" id="opt-${i}" ${shown ? 'disabled' : ''}><b>${'ABCDEFGH'[i]}</b><span>${h}</span>${shown && i === v.a ? icon('check') : shown && a.p === i ? icon('x') : ''}</button>`; };
  root.innerHTML = `<div class="sess">
    <div class="sess-top"><button class="btn ghost sm" id="quit">${icon('close')}End</button><span class="mute">${esc(z.title)}</span><span class="num" id="left"></span></div>
    <span class="bar"><i style="width:${(z.i + (a ? 1 : 0)) / z.items.length * 100}%"></i></span>
    <p class="mute small">Question ${z.i + 1} of ${z.items.length}</p>
    <h1 tabindex="-1" class="stem">${esc(v.stem)}</h1>
    ${v.quote ? `<blockquote>${esc(v.quote)}</blockquote>` : ''}${v.art ? `<div class="art">${v.art}</div>` : ''}
    ${v.seq ? seqHtml(v, a) : `<div class="opts ${v.pics ? 'pics' : ''}">${v.opts.map(optBtn).join('')}</div>`}
    <div id="fb" aria-live="polite">${shown ? feedback(v, a) : ''}</div>
    <div class="row between sess-nav">${exam ? `<button class="btn ghost" id="prev" ${z.i ? '' : 'disabled'}>Back</button><button class="btn" id="next">${z.i === z.items.length - 1 ? 'Finish exam' : a ? 'Next' : 'Skip'}</button>` : `<span></span><button class="btn" id="next" aria-describedby="fb" ${a ? '' : 'hidden'}>${z.i === z.items.length - 1 ? 'See results' : 'Next'}</button>`}</div></div>`;
  const step = async d => {
    if (d > 0 && z.i === z.items.length - 1) { if (exam) { const miss = z.items.length - Object.keys(z.ans).length; if (miss && !await ask('Finish the exam?', `${plural(miss, 'question')} left blank. Blanks count as wrong.`, 'Finish', 'Keep working')) return; } return finish(root, z); }
    z.i += d; sessionView(root); $('.stem', root)?.focus({ preventScroll: true }); scrollTo(0, 0);
  };
  $$('.opt', root).forEach(b => b.onclick = () => { const p = +b.dataset.i; z.ans[z.i] = { p, ok: p === v.a }; if (!exam) { note(v.rec, p === v.a); save(true); } sessionView(root); $('#next', root)?.focus({ preventScroll: true }); if (!exam) $('#fb', root).scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
  if (v.seq && !a) seqBind(root, v, (order, ok) => { z.ans[z.i] = { order, ok }; note(v.rec, ok); save(true); sessionView(root); $('#next', root)?.focus({ preventScroll: true }); });
  $('#next', root).onclick = () => step(1); if ($('#prev', root)) $('#prev', root).onclick = () => step(-1);
  $('#quit', root).onclick = async () => { const n = Object.keys(z.ans).length; if (exam && n && !await ask(z.place ? 'End the placement check?' : 'End this exam?', z.place ? 'You keep the lessons you proved so far.' : 'Your answers so far will be scored. Blanks count as wrong.', 'End and score')) return; if (!n) { run.quiz = null; keepRun(); location.hash = z.back; return; } finish(root, z); };
  if (z.limit) { const f = () => { const l = z.limit - (Date.now() - z.t0) / 1000; const e = $('#left', root); if (!e || run.quiz !== z || z.done) return clearInterval(tick); e.textContent = clock(l); e.classList.toggle('late', l < 300); if (l <= 0) { clearInterval(tick); toast('Time is up.'); finish(root, z); } }; f(); tick = setInterval(f, 1000); }
}
const feedback = (v, a) => `<div class="fb ${a.ok ? 'good' : 'bad'}"><strong>${a.ok ? 'Correct' : 'Not quite'}</strong><p>${esc(v.why)}</p><p class="mute small">${esc(v.ref)} <a class="rep" href="${issue(v.rec, v.stem)}" target="_blank" rel="noopener">Report this question</a></p></div>`;
const seqHtml = (v, a) => a ? `<ol class="seq done">${v.seq.map((s, i) => `<li class="${a.order[i] === i ? 'ok' : 'no'}"><b>${i + 1}</b>${esc(s)}</li>`).join('')}</ol>`
  : `<p class="mute">Tap the steps in order. Tap a numbered step to take it back.</p><div class="seq">${v.show.map(i => `<button class="opt" data-s="${i}" id="seq-${i}"><b></b><span>${esc(v.seq[i])}</span></button>`).join('')}</div>`;
function seqBind(root, v, done) {
  const order = []; const paint = () => $$('[data-s]', root).forEach(b => { const n = order.indexOf(+b.dataset.s); $('b', b).textContent = n < 0 ? '' : n + 1; b.classList.toggle('sel', n >= 0); b.setAttribute('aria-pressed', n >= 0); });
  $$('[data-s]', root).forEach(b => b.onclick = () => { const s = +b.dataset.s, n = order.indexOf(s); if (n >= 0) order.splice(n); else order.push(s); paint(); if (order.length === v.seq.length) done(order.slice(), order.every((x, i) => x === i)); });
}
function finish(root, z) {
  clearInterval(tick); z.done = true; keepRun(); z.secs = Math.round((Date.now() - z.t0) / 1000); const exam = z.mode === 'exam';
  if (exam) z.items.forEach((it, i) => { if (z.ans[i]) note(resolve(it, z.seed + i * 7919).rec, z.ans[i].ok); });
  z.total = exam ? z.items.length : Object.keys(z.ans).length; z.right = Object.values(z.ans).filter(a => a.ok).length; const answered = Object.keys(z.ans).length;
  if (answered >= 5) { const t = Date.now(); S.exams[t] = { k: z.title, s: z.right / z.total, n: z.total, m: z.secs, x: exam ? 1 : 0, t }; trimExams(S); }
  count('m', Math.min(90, Math.max(1, Math.round(z.secs / 60)))); if (z.task && answered >= (exam ? z.items.length / 2 : Math.min(5, z.items.length))) finishTask(z.task); save(); sessionView(root); scrollTo(0, 0);
}
function results(root, z) {
  const miss = z.items.map((it, i) => ({ it, i, a: z.ans[i], v: resolve(it, z.seed + i * 7919) })).filter(x => (z.mode === 'exam' || x.a) && !x.a?.ok), p = z.total ? z.right / z.total : 0;
  root.innerHTML = `<div class="sess"><h1 tabindex="-1">${pc(p)}% correct</h1>${z.place ? placeHtml(z) : ''}<p>${z.right} of ${z.total} in ${clock(z.secs)}. ${z.place ? 'A low score is normal before you study.' : p >= .9 ? 'Strong recall. Now prove it in writing.' : p >= .7 ? 'Good base. Clean up the misses below.' : 'Reread the lesson, then try the missed ones again.'}</p>
    <div class="row">${miss.length ? `<button class="btn" id="redo">Retry the ${plural(miss.length, 'miss', 'misses')}</button>` : ''}<a class="btn ${miss.length ? 'ghost' : ''}" href="${esc(z.back)}" id="res-done">Done</a></div>
    ${miss.length ? `<h2>Review</h2><ul class="review">${miss.map(x => `<li><p><strong>${esc(x.v.stem)}</strong>${x.v.quote ? ' ' + esc(x.v.quote) : ''}</p>${x.v.art ? `<div class="art sm">${x.v.art}</div>` : ''}${x.v.seq ? `<ol>${x.v.seq.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : `<p class="right">${icon('check')}${x.v.pics ? `<span class="art sm">${x.v.opts[x.v.a]}</span>` : `<span>${x.v.opts[x.v.a]}</span>`}</p><p class="mute">${esc(x.v.why)}</p>`}<p class="small"><a href="#learn-${x.v.l}">${esc(DB.L[x.v.l].title)}</a></p></li>`).join('')}</ul>` : '<p>No misses.</p>'}</div>`;
  if ($('#skip', root)) $('#skip', root).onclick = () => { S.cfg.skip = [...new Set([...S.cfg.skip, ...proved(z)])]; S.cfg.t = Date.now(); save(); toast('Plan updated'); location.hash = '#plan'; };
  if ($('#redo', root)) $('#redo', root).onclick = () => startQuiz('Retry: ' + z.title.replace(/^Retry: /, ''), miss.map(x => x.it), { back: z.back });
}
const proved = z => DB.lessons.map(l => l.id).filter(id => { const a = z.items.map((it, i) => [it, z.ans[i]]).filter(([it]) => DB.Q[it.id].l === id); return a.length === 2 && a.every(([, x]) => x?.ok); });
function placeHtml(z) {
  const p = proved(z), fresh = p.filter(l => !S.cfg.skip.includes(l) && !S.read[l]), names = a => a.map(l => esc(DB.L[l].short)).join(', ');
  return `<section class="note"><strong>${p.length ? `You know ${plural(p.length, 'lesson')}: ${names(p)}` : 'Start from the first lesson'}</strong><p>${p.length ? 'You got both questions right in each. Skip those lessons and the plan gives the time to the rest. A short recall check stays in the plan.' : 'No lesson had both questions right yet. The plan already covers them all in order.'}</p>${fresh.length ? `<button class="btn" id="skip">Skip ${plural(fresh.length, 'lesson')} in my plan</button>` : ''}</section>`;
}
export function quizKeys(e) {
  if (location.hash !== '#session' || !run.quiz || run.quiz.done || e.target.matches('input,textarea,select')) return;
  const n = '1234567'.indexOf(e.key), l = 'abcdefg'.indexOf(e.key.toLowerCase()), k = n >= 0 ? n : l; if (k >= 0) { const b = $(`.opt[data-i="${k}"]:not([disabled])`); if (b) { b.click(); e.preventDefault(); } }
}

// ---- flashcards
export function cardsView(root) {
  const s = run.cards; if (s) return cardSession(root, s); keepRun();
  const { size, due: owed, old, fresh, later } = deck(), all = DB.cards.length, known = Object.values(S.cards).filter(c => c.b >= 4).length;
  root.innerHTML = `<h1 tabindex="-1">Flashcards</h1><p class="lead">Say the answer out loud before you flip. Cards you miss come back sooner.</p>
    <section class="hero-card"><div><b class="big">${owed}</b><span>due today</span></div><div><b class="big">${fresh.length}</b><span>new ones ready</span></div><div><b class="big">${known}<small> of ${all}</small></b><span>known well</span></div><button class="btn" id="go" ${old.length + fresh.length ? '' : 'disabled'}>Start ${old.length + fresh.length} cards</button></section>${later ? `<p class="mute">Today's deck stops at ${size}, about ${size / 3 | 0} minutes. ${plural(later, 'more card')} can wait, or start again when you finish.</p>` : ''}
    <h2>Study one topic</h2><ul class="list">${DB.lessons.map(l => { const n = l.cs.filter(c => S.cards[c]).length, m = l.cs.reduce((t, c) => t + Math.min(S.cards[c]?.b || 0, 4) / 4, 0) / l.cs.length; return `<li><button class="line" data-l="${l.id}" id="deck-${l.id}"><span class="grow"><strong>${esc(l.title)}</strong><span class="mute small">${plural(l.cs.length, 'card')}, ${n} seen</span></span>${bar(m)}<span class="num">${pc(m)}%</span></button></li>`; }).join('')}</ul>`;
  const go = (ids, t, task) => { run.cards = { q: ids, n: ids.length, done: 0, flip: false, t, task, t0: Date.now(), again: {}, good: 0 }; cardsView(root); scrollTo(0, 0); };
  $('#go', root).onclick = () => go([...old, ...fresh], 'Due today', 'C'); $$('[data-l]', root).forEach(b => b.onclick = () => go(shuffle(DB.L[b.dataset.l].cs), DB.L[b.dataset.l].title, 'C'));
}
function cardSession(root, s) {
  keepRun();
  if (!s.q.length) { const m = Math.max(1, Math.round((Date.now() - s.t0) / 6e4)); if (!s.saved) { s.saved = 1; count('m', Math.min(60, m)); finishTask('C'); save(); } root.innerHTML = `<div class="sess"><h1 tabindex="-1">Deck done</h1><p>${plural(s.done, 'card')} in about ${plural(m, 'minute')}. ${s.good} right the first time.</p><div class="row"><button class="btn" id="fin">Back to flashcards</button><a class="btn ghost" href="#home">Home</a></div></div>`; $('#fin', root).onclick = () => { run.cards = null; cardsView(root); }; return; }
  const c = DB.C[s.q[0]], b = S.cards[c.id]?.b || 0, next = g => g === 0 ? 'again soon' : g === 1 ? '1 day' : plural(GAP[Math.min(5, b + (g === 2 ? 1 : 2))], 'day');
  root.innerHTML = `<div class="sess"><h1 tabindex="-1" class="vh">Flashcards: ${esc(s.t)}</h1><div class="sess-top"><button class="btn ghost sm" id="quit">${icon('close')}End</button><span class="mute">${esc(s.t)}</span><span class="num">${s.done} done, ${s.q.length} left</span></div>
    <span class="bar"><i style="width:${s.done / (s.done + s.q.length) * 100}%"></i></span>
    <button class="flash ${s.flip ? 'on' : ''}" id="flash"><span class="mute small">${esc(DB.L[c.l].title)}</span><span class="face">${esc(c.f)}</span>${s.flip ? `<span class="ans" id="ans-t">${esc(c.b)}</span>` : '<span class="mute small tapme">Tap to flip</span>'}</button>
    ${s.flip ? `<div class="rate">${['Again', 'Hard', 'Good', 'Easy'].map((t, g) => `<button class="btn ${g === 2 ? '' : 'ghost'}" data-g="${g}" id="rate-${g}" aria-describedby="ans-t">${t}<small>${next(g)}</small></button>`).join('')}</div>` : ''}</div>`;
  $('#flash', root).onclick = () => { if (!s.flip) { s.flip = true; cardSession(root, s); $('#rate-2', root).focus({ preventScroll: true }); } };
  $$('[data-g]', root).forEach(x => x.onclick = () => { const g = +x.dataset.g; rate(c.id, g); s.q.shift(); s.flip = false; if (g === 0 && (s.again[c.id] = (s.again[c.id] || 0) + 1) < 3) s.q.splice(Math.min(4, s.q.length), 0, c.id); else { s.done++; if (!s.again[c.id]) s.good++; } save(true); cardSession(root, s); $('#flash', root)?.focus({ preventScroll: true }); });
  $('#quit', root).onclick = () => { if (s.done) { s.q = []; cardSession(root, s); } else { run.cards = null; cardsView(root); } };
}
export function cardKeys(e) { if (location.hash !== '#cards' || !run.cards?.q.length || e.target.matches('input,textarea,select')) return; if (e.key === ' ' && !run.cards.flip && !e.target.closest('button')) { $('#flash')?.click(); e.preventDefault(); } const g = '1234'.indexOf(e.key); if (g >= 0 && run.cards.flip) $(`#rate-${g}`)?.click(); }

// ---- timer shared by written and overlay work
export function timer(id, mins) {
  const t = run.timers[id] = run.timers[id] || { acc: 0, on: 0 }; const spent = () => t.acc + (t.on ? (Date.now() - t.on) / 1000 : 0); let h = 0;
  return { html: `<div class="timer"><span class="num" id="t-out">0:00</span><span class="mute small">of ${mins} min</span><button class="btn ghost sm" id="t-go">Start timer</button></div>`, spent, stop() { t.acc = spent(); t.on = 0; clearInterval(h); },
    bind(root) { const p = () => { const o = $('#t-out', root); if (!o || !o.isConnected) return clearInterval(h); o.textContent = clock(spent()); o.classList.toggle('late', spent() > mins * 60); $('#t-go', root).textContent = t.on ? 'Pause' : t.acc ? 'Resume' : 'Start timer'; }; p(); h = setInterval(p, 1000); $('#t-go', root).onclick = () => { if (t.on) { t.acc = spent(); t.on = 0; } else t.on = Date.now(); p(); keepRun(); }; } };
}
const rubric = (items, name, had = {}) => `<ul class="checks" id="${name}">${items.map((r, i) => `<li><label><input type="checkbox" id="${name}-${i}" ${had[i] ? 'checked' : ''}><span>${esc(r)}</span></label></li>`).join('')}</ul>`;
const tally = (root, name) => { const c = $$(`#${name} input`, root); return c.length ? c.filter(x => x.checked).length / c.length : 0; };

export function writeView(root, id) {
  const w = DB.W[id]; if (!w) return false; const past = S.wr[id], tm = timer(id, w.mins), draft = S.dr[id]?.x || '';
  root.innerHTML = `<p class="crumb"><a href="#event-${w.ev}">${EVENTS[w.ev].n}</a></p><h1 tabindex="-1">${esc(w.t)}</h1>
    <div class="row between"><p class="mute">${w.words ? `Aim for about ${w.words} words. ` : ''}${past ? `Best score ${pc(past.s)}%, ${plural(past.n, 'try', 'tries')}.` : 'Not tried yet.'}</p>${tm.html}</div>
    <p class="lead ask">${esc(w.p)}</p>${w.sc || w.ev === 'poa' ? `<details class="scn" ${w.sc ? 'open' : ''}><summary>Practice scenario</summary><p>${esc(DB.drills.scenario)}</p></details>` : ''}${w.ev === 'coa' ? '<p><a href="#overlay-coa">Open the brigade COA sketch drill</a></p>' : ''}
    <label for="ans" class="lab">Your answer</label><textarea id="ans" rows="${w.ev === 'sae' ? 16 : 9}" placeholder="Write it as you would hand it in." maxlength="${ROOM[w.ev]}">${esc(draft)}</textarea>
    <div class="row between"><span class="mute small" id="wc"></span><span class="mute small" id="saved">${draft ? 'Draft restored' : ''}</span></div>
    <div class="row"><button class="btn" id="check">Check my answer</button><button class="btn ghost ai-only" id="ask-ai">Get feedback from Claude</button><button class="btn ghost not-ai" id="cp-ai">Copy for your own AI</button></div>
    <div id="ai-out" aria-live="polite"></div>
    <section id="score" hidden><h2>Score yourself</h2><p>Tick a line only if your answer clearly has it.</p><p class="warn" id="thin" hidden></p>${rubric(w.r, 'rub')}<div class="row"><button class="btn" id="keep">Save score</button><strong class="num" id="sc-now">0%</strong></div>
      <details><summary>${w.x ? 'Show a model outline' : 'Show a model answer'}</summary><div class="model">${esc(w.m).replace(/\n/g, '<br>')}</div></details>${w.x ? `<details id="full"><summary>Read a full example essay</summary><div class="model">${w.x.split('\n\n').map(t => `<p>${esc(t)}</p>`).join('')}</div></details>` : ''}<p class="mute small">Reference: ${esc(DB.L[w.l].refs.join('; '))}</p></section>`;
  const ta = $('#ans', root), wc = () => { const n = (ta.value.trim().match(/\S+/g) || []).length; $('#wc', root).textContent = plural(n, 'word'); return n; }; wc(); tm.bind(root); let h = 0;
  const keepDraft = () => { S.dr[id] = { x: ta.value, t: Date.now() }; save(true); const e = $('#saved', root); if (e) e.textContent = 'Draft saved'; };
  ta.oninput = () => { wc(); clearTimeout(h); h = setTimeout(keepDraft, 700); }; ta.onblur = () => { if ((S.dr[id]?.x || '') !== ta.value) keepDraft(); };
  const want = w.words || w.m.split(/\s+/).length, show = () => { $('#score', root).hidden = false; const n = wc(), e = $('#thin', root); e.hidden = n >= want * .4; e.textContent = `Your answer is ${plural(n, 'word')}. A full one runs about ${Math.round(want / 10) * 10}. Score only what is on the page.`; now(); }, now = () => $('#sc-now', root).textContent = pc(tally(root, 'rub')) + '%';
  $('#check', root).onclick = () => { if (wc() < 5) { toast('Write your answer first.'); ta.focus(); return; } show(); $('#score', root).scrollIntoView({ behavior: 'smooth' }); }; $('#rub', root).onchange = now;
  $('#keep', root).onclick = () => { tm.stop(); const s = tally(root, 'rub'), p = S.wr[id]; S.wr[id] = { s: Math.max(p?.s || 0, s), last: s, n: (p?.n || 0) + 1, t: Date.now() }; count('w'); count('m', Math.min(90, Math.max(1, Math.round(tm.spent() / 60)))); run.timers[id] = { acc: 0, on: 0 }; keepRun(); finishTask('W:' + id); save(); toast(`Saved: ${pc(s)}%`); location.hash = '#event-' + w.ev; };
  $('#cp-ai', root).onclick = async () => {
    if (wc() < 5) { toast('Write your answer first.'); ta.focus(); return; }
    try { await navigator.clipboard.writeText(gradeText(w, DB.drills.scenario, ta.value)); $('#ai-out', root).innerHTML = '<div class="fb"><strong>Copied, with the task and the scoring lines</strong><p>Paste it into the AI you use, such as Claude or ChatGPT. Leave out real unit plans and anything marked CUI. AI can be wrong, so check doctrine points against the reference.</p></div>'; } catch { toast('Copy was blocked by the browser.'); }
  };
  let ctl = null;
  $('#ask-ai', root).onclick = async () => {
    const b = $('#ask-ai', root), out = $('#ai-out', root); if (ctl) { ctl.abort(); return; } if (wc() < 5) { toast('Write your answer first.'); ta.focus(); return; }
    ctl = new AbortController(); b.textContent = 'Stop'; out.innerHTML = '<p class="mute">Reading your answer. This can take up to a minute.</p>';
    try {
      const j = await grade(w, DB.drills.scenario, ta.value, ctl.signal), met = w.r.map((_, i) => j?.met?.[i] === true); met.forEach((m, i) => { $(`#rub-${i}`, root).checked = m; }); show();
      const fix = Array.isArray(j?.fix) ? j.fix.slice(0, 3) : [];
      out.innerHTML = `<div class="fb"><strong>Claude scored this ${met.filter(Boolean).length} of ${met.length}</strong><p>${esc(j?.good)}</p>${fix.length ? `<ul>${fix.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}${j?.better ? `<p><b>Stronger version:</b> ${esc(j.better)}</p>` : ''}<p class="mute small">Claude can be wrong. Check doctrine points against the reference. Adjust the ticks below, then save.</p></div>`;
    } catch (e) { hideAI(e); out.innerHTML = e?.code === 'cancelled' ? '' : `<p class="warn">${esc(aiError(e))}</p>`; }
    ctl = null; b.textContent = 'Get feedback from Claude';
  };
  return true;
}

export function overlayView(root, id) {
  const o = DB.O[id]; if (!o) return false; const past = S.ov[id], tm = timer('ov' + id, o.mins);
  root.innerHTML = `<p class="crumb"><a href="#event-${o.ev}">${EVENTS[o.ev].n}</a></p><h1 tabindex="-1">${esc(o.t)}</h1>
    <div class="row between"><p class="mute">${esc(o.unit)}. ${o.items.length} scored items. ${past ? `Best score ${pc(past.s)}%.` : 'Not tried yet.'}</p>${tm.html}</div>
    <p class="lead">${esc(o.intro)}</p><section class="order"><h2>From the order</h2><ol>${o.order.map(x => `<li>${esc(x)}</li>`).join('')}</ol></section>
    <button class="btn" id="reveal">I am done drawing. Show the model</button>
    <section id="model" hidden><h2>Model overlay</h2><div class="row"><button class="btn ghost sm" id="zoom" aria-pressed="false">Enlarge</button><span class="mute small">Scroll sideways to see it all.</span></div><div class="sheet" id="sheet" tabindex="0" role="region" aria-label="Model overlay, scrollable"><svg viewBox="0 -54 936 684" role="img" aria-label="Model overlay for ${esc(o.t)}">${o.svg}</svg></div>
      <h2>Score your drawing</h2><p>Tick an item only if it is drawn and labeled correctly.</p>${rubric(o.items, 'ovr')}<div class="row"><button class="btn" id="keep">Save score</button><strong class="num" id="sc-now">0%</strong></div><p class="mute small">Graphics are drawn by the Army's open-source MIL-STD-2525 renderer. Positions are approximate. Check details in FM 1-02.2.</p></section>`;
  tm.bind(root); const now = () => $('#sc-now', root).textContent = pc(tally(root, 'ovr')) + '%'; $('#ovr', root).onchange = now;
  $('#reveal', root).onclick = () => { tm.stop(); $('#model', root).hidden = false; $('#reveal', root).hidden = true; $('#model', root).scrollIntoView({ behavior: 'smooth' }); };
  $('#zoom', root).onclick = e => { const on = $('#sheet', root).classList.toggle('big'); e.target.textContent = on ? 'Shrink' : 'Enlarge'; e.target.setAttribute('aria-pressed', on); };
  $('#keep', root).onclick = () => { const s = tally(root, 'ovr'), p = S.ov[id]; S.ov[id] = { s: Math.max(p?.s || 0, s), last: s, n: (p?.n || 0) + 1, m: Math.round(tm.spent()), t: Date.now() }; count('w'); count('m', Math.min(120, Math.max(1, Math.round(tm.spent() / 60)))); run.timers['ov' + id] = { acc: 0, on: 0 }; keepRun(); finishTask('O:' + id); save(); toast(`Saved: ${pc(s)}%`); location.hash = '#event-' + o.ev; };
  return true;
}
