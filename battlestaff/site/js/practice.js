// Quiz and flashcard sessions.
import { DB, RISK, termsIn } from './data.js';
import { S, save, note, count, spend, finishTask, rate, GAP, status, trimExams, deck, deckSize, missed } from './state.js';
import { $, $$, esc, icon, pc, clock, rng, shuffle, drawing, bar, issue, toast, ask, choose, plural, dayStr } from './ui.js';

export const run = { quiz: null, parked: [], cards: null, timers: {} };   // plain data, so an app update can restore it
// Open work is also kept in this browser. Phones close web pages without asking. Clocks stop while the app is closed.
const KEEP = 'bsprep.run', begun = z => !!z && !z.done && (Object.keys(z.ans).length > 0 || !!z.part);
export const spent = z => z.acc + (z.on ? (Date.now() - z.on) / 1000 : 0);
const still = z => ({ ...z, acc: spent(z), on: 0 });
export function pauseQuiz() { const z = run.quiz; if (z?.on) { z.acc = spent(z); z.on = 0; } }
export function keepRun() {
  try {
    const quiz = run.quiz && !run.quiz.done ? still(run.quiz) : null, cards = run.cards?.q.length ? run.cards : null, timers = Object.fromEntries(Object.entries(run.timers).filter(([, t]) => t.on || t.acc || t.gap));
    if (quiz || run.parked.length || cards || Object.keys(timers).length) localStorage.setItem(KEEP, JSON.stringify({ v: 2, t: Date.now(), quiz, parked: run.parked, cards, timers })); else localStorage.removeItem(KEEP);
  } catch { /* storage is blocked */ }
}
export function restoreRun() {
  try {
    const x = JSON.parse(localStorage.getItem(KEEP)); if (!x || x.v > 2) return; const away = Math.max(0, Date.now() - x.t); if (away > 14 * 864e5) return;
    const good = z => z?.items?.length && z.i < z.items.length && z.items.every(it => resolve(it, 1)), fix = z => ({ key: z.task || z.title, part: null, ...z, acc: z.acc ?? Math.max(0, (x.t - (z.t0 || x.t)) / 1000), on: 0 });
    if (good(x.quiz)) run.quiz = fix(x.quiz); run.parked = (x.parked || []).filter(good).map(fix);
    if (x.cards?.q?.length && x.cards.q.every(id => DB.C[id])) run.cards = { ...x.cards, t0: x.cards.t0 + away };
    // Every clock stopped when the page closed. A drawing is done on paper, so its page offers to count the time the app was away.
    for (const [k, t] of Object.entries(x.timers || {})) run.timers[k] = { acc: (+t.acc || 0) + (t.on ? Math.max(0, x.t - t.on) / 1000 : 0), on: 0, ...(t.on && /^ov/.test(k) && away > 12e4 && away < 54e5 ? { gap: Math.round(away / 1000) } : t.gap ? { gap: t.gap } : {}) };
  } catch { /* the content changed or the record is damaged: start clean */ }
}
// What was open on another device comes along with its record. It never pushes out what is open here.
export const openRun = () => { try { return JSON.parse(localStorage.getItem(KEEP)) || undefined; } catch { return undefined; } };
export function adoptRun(x) {
  if (!x || typeof x !== 'object') return; const mine = { quiz: run.quiz, parked: run.parked, cards: run.cards, timers: { ...run.timers } }; run.quiz = null; run.parked = []; run.cards = null;
  try { localStorage.setItem(KEEP, JSON.stringify(x)); } catch { /* storage is blocked */ } restoreRun(); const theirs = [run.quiz, ...run.parked].filter(z => z && begun(z)), here = [mine.quiz, ...mine.parked].filter(z => z && begun(z)), cards = mine.cards?.q.length ? mine.cards : run.cards;
  // The same session on both sides: the one that got further. Two different ones: both.
  const same = (h, z) => h.key === z.key && h.seed === z.seed, n = z => Object.keys(z.ans).length, all = [...here.map(h => theirs.find(z => same(h, z) && n(z) > n(h)) || h), ...theirs.filter(z => !here.some(h => same(h, z)))]; run.quiz = all[0] || null; run.parked = all.slice(1, 7); run.cards = cards || null;
  for (const [k, t] of Object.entries(mine.timers)) if (t.on || t.acc >= (run.timers[k]?.acc || 0)) run.timers[k] = t; keepRun();
}
export function dropRun() { run.quiz = null; run.parked = []; run.cards = null; run.timers = {}; keepRun(); }

// ---- questions of every type resolve to one shape
const KIND = { line: ['boundary', 'pl', 'feba', 'flot', 'loc', 'ld', 'loa', 'fcl', 'pld', 'fscl', 'cfl', 'rfl', 'msr', 'bhl', 'infil'], area: ['aa', 'obj', 'bp', 'sp', 'ea', 'nai', 'tai', 'atkpos', 'obelt', 'nfa', 'rfa', 'ffa'], arrow: ['axm', 'axs', 'axa', 'doam', 'doas', 'ctratk'], point: ['ckpt', 'contact', 'coord', 'dp', 'pp', 'trp'], post: ['op', 'recop', 'foop', 'cbrnop', 'cop'], obst: ['oblock', 'odisrupt', 'ofix', 'oturn', 'minefld', 'apmine', 'atmine', 'unmine', 'abatis', 'rblock', 'atdu', 'atdc', 'atdm', 'wuns', 'wsf', 'wdf', 'wsc', 'wdc', 'wtc'] };
export const kindOf = k => Object.keys(KIND).find(x => KIND[x].includes(k)) || 'task';
// These pictures print their own name, such as LOA or RIP, so the drill asks what they mean.
const TELLS = 'pl feba flot loc ld loa fcl pld aa obj ea nai tai atkpos fscl cfl rfl nfa rfa ffa msr rip bhl ctratk ckpt pp diseng areadef mobdef exfil demo wdp polf polr cordon withdraw fix occupy turn guard neutralize'.split(' ');
// Tasks that carry the same single letter. Side by side they make you look at the shape, not only the letter.
const LETTER = ['block breach bypass', 'canalize clear contain cover control', 'delay disrupt destroy', 'isolate interdict', 'penetrate pursuit', 'retain retire', 'secure seize screen suppress'].map(t => t.split(' '));
const twins = k => (LETTER.find(a => a.includes(k)) || []).filter(x => x !== k);
export const tells = k => TELLS.includes(k);
// Meanings too close to put side by side as wrong answers.
const NEAR = [['withdraw', 'diseng', 'wdp', 'retire', 'polr', 'delay'], ['fix', 'contain', 'isolate', 'block'], ['guard', 'cover'], ['retain', 'secure', 'control', 'areadef'], ['exploit', 'pursuit'], ['seize', 'occupy', 'clear'], ['suppress', 'neutralize', 'interdict'], ['breach', 'penetrate'], ['demo', 'feint'], ['mtc', 'exploit'], ['obj', 'ea'], ['axm', 'doam'], ['axs', 'doas'], ['bhl', 'polf', 'polr'], ['contact', 'coord'], ['ld', 'pld', 'atkpos']];
const peers = (k, far) => DB.drills.graphics.map(g => g[0]).filter(x => x !== k && kindOf(x) === kindOf(k) && DB.gName[x] !== DB.gName[k] && !(far && NEAR.some(n => n.includes(x) && n.includes(k))));
// Longest draft, in characters. The saved record holds every draft at once and must stay under 256 KiB.
export const ROOM = { sar: 3000, coa: 4500, poa: 4500, sae: 7000 };
export function resolve(it, seed) {
  const r = rng(seed);
  const pack = (right, wrong, f, say, first = []) => { const o = shuffle([{ v: right, ok: 1 }, ...[...shuffle(first, r).slice(0, 2), ...shuffle(wrong.filter(x => !first.includes(x)), r)].slice(0, 3).map(v => ({ v }))], r); return { opts: o.map(x => f(x.v)), say: o.map(x => (say || f)(x.v)), a: o.findIndex(x => x.ok) }; };
  const pic = k => drawing(DB.G[k], '', 'Picture: ' + DB.gClue[k]), low = t => t[0].toLowerCase() + t.slice(1), G = /^gf/.test(it.t), look = G && `Look for: ${low(DB.gClue[it.id])}.`, g = G && { rec: 'g_' + it.id, l: 'sym', why: { gfx: `${DB.gMean[it.id]}. ${look}`, gfr: `${DB.gMean[it.id]}.`, gfm: `This is "${DB.gName[it.id]}". ${look}`, gfp: `This is "${DB.gName[it.id]}".` }[it.t], ref: 'FM 1-02.2' };
  if (it.t === 'q') { const q = DB.Q[it.id], o = shuffle(q.o.map((x, i) => ({ x, ok: i === 0 })), r); return { rec: q.id, l: q.l, stem: q.q, opts: o.map(z => esc(z.x)), say: o.map(z => z.x), a: o.findIndex(z => z.ok), why: q.w, ref: q.r }; }
  if (it.t === 'gfx') return { ...g, stem: 'What is this graphic?', art: pic(it.id), ...pack(it.id, peers(it.id), k => esc(DB.gName[k]), k => DB.gName[k], twins(it.id)) };
  if (it.t === 'gfr') return { ...g, stem: `Which graphic means "${DB.gName[it.id]}"?`, pics: 1, ...pack(it.id, peers(it.id), pic, k => `${DB.gName[k]} (${low(DB.gClue[k])})`, twins(it.id)) };
  if (it.t === 'gfm') return { ...g, stem: 'What does this graphic tell you?', art: pic(it.id), ...pack(it.id, peers(it.id, 1), k => esc(DB.gMean[k]), k => DB.gMean[k]) };
  if (it.t === 'gfp') return { ...g, stem: `Which graphic would you draw? ${DB.gMean[it.id]}.`, pics: 1, ...pack(it.id, peers(it.id, 1), pic, k => `${DB.gName[k]} (${low(DB.gClue[k])})`) };
  if (it.t === 'unit') { const u = DB.U[it.id]; return { rec: 'u_' + it.id, l: 'sym', stem: { eq: 'What equipment is this?', in: 'What installation is this?', ac: 'What activity is this?' }[u.g] || 'What kind of unit is this?', art: drawing(u, 'unit', 'Picture: ' + u.c), ...pack(it.id, (u.g ? DB.equip.filter(x => x.g === u.g) : DB.units).map(x => x.id).filter(x => x !== it.id), k => esc(DB.U[k].n), k => DB.U[k].n), why: `Look for: ${low(u.c)}.`, ref: 'FM 1-02.2' }; }
  if (it.t === 'annex') { const a = DB.annex[it.id], all = DB.drills.annexQuiz.filter(x => x !== it.id), flip = r() < .5, f = k => flip ? 'Annex ' + k : DB.annex[k][1]; return { rec: 'a_' + it.id, l: 'ord', stem: flip ? `Which annex is ${a[1]}?` : `What is Annex ${a[0]}?`, ...pack(it.id, all, k => esc(f(k)), f), why: `Annex ${a[0]} is ${a[1]}. Lead: ${a[2]}. ${a[3]}.`, ref: 'FM 5-0' }; }
  if (it.t === 'sort') { const s = DB.sort[it.id]; return { rec: 'p_' + it.id, l: 'ord', stem: 'Which paragraph does this line belong in?', quote: s[1], opts: DB.drills.paras.map(esc), say: DB.drills.paras, a: s[2], why: s[3] + '.', ref: 'FM 5-0', fixed: 1 }; }
  if (it.t === 'mdmp') { const m = DB.prod[it.id], o = DB.drills.steps7.map(s => s.slice(2)); return { rec: 'm_' + it.id, l: 'pln', stem: m[3] === 'i' ? 'Which MDMP step needs this before it can start?' : 'Which MDMP step produces this?', quote: m[1], opts: o.map(esc), say: o, a: m[2], why: m[4] + '.', ref: 'FM 5-0, chapter 5', fixed: 1 }; }
  if (it.t === 'risk') { const [i, j] = it.id.split('').map(Number), k = RISK.m[i][j], keys = ['EH', 'H', 'M', 'L'], o = keys.map(x => `${RISK.n[x]} (${x})`); return { rec: 'r_' + it.id, l: 'rsk', stem: `${RISK.sev[i]} severity, ${RISK.prob[j].toLowerCase()} probability. What is the risk level?`, opts: o, say: o, a: keys.indexOf(k), why: `${RISK.sev[i]} and ${RISK.prob[j].toLowerCase()} is ${RISK.n[k].toLowerCase()}.`, ref: 'ATP 5-19', fixed: 1 }; }
  if (it.t === 'seq') { const s = DB.seq[it.id]; let o = shuffle(s[3].map((x, i) => i), r); if (o.every((x, i) => x === i)) o = o.reverse(); return { rec: it.id, l: s[1], stem: s[2], seq: s[3], show: o, why: '', ref: s[4] }; }
}
// Graphics alternate between naming the picture, choosing it, and saying what it is for.
const gq = (id, i) => ({ t: tells(id) ? ['gfm', 'gfp'][i % 2] : ['gfx', 'gfr', 'gfm', 'gfp'][i % 4], id });
// The exam takes questions you have not tried before it repeats any.
const freshFirst = (list, n) => { const a = shuffle(list); return [...a.filter(q => !S.items[q.id]), ...a.filter(q => S.items[q.id])].slice(0, n); };
const asItem = id => ({ t: DB.Q[id] ? 'q' : 'seq', id });
export const pick = {
  lesson: id => [...shuffle(DB.L[id].qs.map(q => ({ t: 'q', id: q }))), ...DB.drills.sequences.filter(s => s[1] === id).map(s => ({ t: 'seq', id: s[0] }))],
  gfx: (n = 12) => weighted(DB.drills.graphics.map(g => g[0]), 'g_', n).map(gq),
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
  missed: (n = 15) => shuffle(missed()).slice(0, n).map(asItem),
  weak: (n = 15) => { const bad = DB.lessons.filter(l => status(l.id) === 'hostile').map(l => l.id), pool = [...new Set([...missed(), ...DB.questions.filter(q => bad.includes(q.l)).map(q => q.id)])], a = shuffle(pool).slice(0, n); for (const x of weighted(DB.questions.map(q => q.id), '', n * 2)) { if (a.length >= n) break; if (!a.includes(x)) a.push(x); } return a.map(asItem); },
  exam: (n = 50) => { const mdmp = DB.questions.filter(q => ['pln', 'ipe', 'man', 'coa', 'wgm', 'ord'].includes(q.l)), rest = DB.questions.filter(q => !mdmp.includes(q)), k = Math.round(n * .6); return shuffle([...freshFirst(mdmp, k), ...freshFirst(rest, n - k)]).map(q => ({ t: 'q', id: q.id })); },
};
// Every question and order drill that belongs to one lesson. The same number shows wherever the lesson quiz can start.
export const sizeOf = id => DB.L[id].qs.length + DB.drills.sequences.filter(s => s[1] === id).length;
// Missed items come up first, then new ones. New questions from lessons already read come before the rest.
const met = id => { const l = DB.Q[id]?.l; return !l || S.read[l] || S.cfg.skip.includes(l); };
function weighted(ids, pre, n) { return shuffle(ids).map(id => { const x = S.items[pre + id]; return { id, w: !x ? met(id) ? 1 : 2 : x.l ? 3 + x.n * .1 : 0 }; }).sort((a, b) => a.w - b.w).slice(0, n).map(x => x.id).sort(() => Math.random() - .5); }

// Plan tasks open the exact drill they name. Back goes to the page that drill lives on.
const START = {
  gfx: () => ['Tactical graphics', pick.gfx(12), 'S:gfx', '#symbols'], unit: () => ['Unit symbols', pick.unit(12), 'S:unit', '#symbols'], eq: () => ['Equipment and places', pick.eq(12), 'S:eq', '#symbols'],
  mdmp: () => ['MDMP products', pick.mdmp(12), 'S:mdmp', '#sequences'], seq: () => ['Process order', pick.seq(), 'S:seq', '#sequences'], sort: () => ['Paragraph sorter', pick.sort(12), 'S:sort', '#orders'], annex: () => ['Annex match', pick.annex(12), 'S:annex', '#orders'],
  missed: () => ['Missed questions', pick.missed(15), 'Q:missed', '#practice'], weak: () => ['Weak areas', pick.weak(15), 'Q:weak', '#practice'], exam: () => ['Recall exam', pick.exam(50), 'X', '#practice', { mode: 'exam', limit: 3600 }],
};
export const homeOf = id => id.startsWith('q-') ? DB.L[id.slice(2)] && '#learn-' + id.slice(2) : START[id]?.()[3];
export async function startTask(id, back) {
  const l = id.startsWith('q-') && id.slice(2), [t, items, task, home, o] = l ? [DB.L[l].short, pick.lesson(l), 'Q:' + l, '#home'] : START[id](); if (find(task)) return startQuiz(t, items, { task });
  if (id === 'exam' && !await ask('Start the recall exam?', '50 questions in 60 minutes, with no feedback until the end. The clock stops if you close the app or leave the page.', 'Start', 'Not now')) return;
  startQuiz(t, items, { task, back: back || home, ...o });
}
const find = key => [run.quiz, ...run.parked].find(z => begun(z) && z.key === key);
const go = () => { if (location.hash === '#session') dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#session'; };
// Starting something else sets open work aside. It waits on Home with its clock stopped.
function park() { const z = run.quiz; pauseQuiz(); if (begun(z)) run.parked = [z, ...run.parked].slice(0, 6); run.quiz = null; }
export function resumeQuiz(z) { if (z !== run.quiz) { run.parked = run.parked.filter(x => x !== z); park(); run.quiz = z; } keepRun(); go(); }
// o.fresh starts again even if the same set is open.
export function startQuiz(title, items, o = {}) {
  const key = o.key || o.task || title, open = !o.fresh && find(key); if (open) { resumeQuiz(open); toast('Picking up where you stopped.'); return; }
  if (!items.length) { toast('Nothing to review there yet.'); return; }
  run.parked = run.parked.filter(z => z.key !== key); if (run.quiz?.key === key) run.quiz = null; park();
  const isNew = items.filter(it => /^(gf|unit)/.test(it.t) && !S.items[(it.t === 'unit' ? 'u_' : 'g_') + it.id]);
  run.quiz = { key, title, items, i: 0, ans: {}, part: null, seed: Math.floor(Math.random() * 1e9), mode: o.mode || 'learn', limit: o.limit || 0, acc: 0, on: 0, task: o.task || '', after: o.after || '', place: o.place ? 1 : 0, back: o.back || location.hash || '#practice', done: false, sheet: isNew.length > 3 && !o.fresh ? 1 : 0 };
  go();
}
let tick = 0;
const fine = () => typeof matchMedia === 'function' && matchMedia('(hover:hover) and (pointer:fine)').matches;
const box = t => t.length ? `<details class="scn terms"><summary>${plural(t.length, 'short form')} here</summary><dl class="glo one">${t.map(g => `<div><dt>${esc(g[0])}</dt><dd><b>${esc(g[1])}</b>${esc(g[2] || '')}</dd></div>`).join('')}</dl></details>` : '';
const words = (text, right, opts) => box(termsIn(text, right, opts));
export const termsBox = (text, skip) => box(termsIn(text).filter(g => !skip?.has(g[0])));
export function sessionView(root) {
  clearInterval(tick); const z = run.quiz;
  if (!z) { root.innerHTML = `<div class="empty"><h1 tabindex="-1">No session open</h1><p>Pick a quiz or drill to start.</p><a class="btn" href="#practice">Go to practice</a></div>`; return; }
  if (z.done) return results(root, z); if (!z.on) z.on = Date.now(); keepRun(); if (z.sheet) return sheetView(root, z);
  const it = z.items[z.i], v = resolve(it, z.seed + z.i * 7919), a = z.ans[z.i], exam = z.mode === 'exam', shown = a && !exam, last = z.i === z.items.length - 1, plain = v.seq ? v.seq.join('. ') : v.pics ? '' : v.say.join('. ');
  const optBtn = (h, i) => { const st = !a ? '' : exam ? (a.p === i ? 'sel' : '') : i === v.a ? 'ok' : a.p === i ? 'no' : 'dim'; return `<button class="opt ${st} ${v.pics ? 'pic' : ''}" data-i="${i}" id="opt-${i}" ${shown ? 'disabled' : ''} ${exam ? `aria-pressed="${a?.p === i}"` : ''}><b>${'ABCDEFGH'[i]}</b><span>${h}</span>${shown && i === v.a ? icon('check') + '<span class="vh">Right answer</span>' : shown && a.p === i ? icon('x') + '<span class="vh">Your answer</span>' : ''}</button>`; };
  root.innerHTML = `<div class="sess live">
    <div class="sess-top"><button class="btn ghost sm" id="quit">${icon('close')}Stop</button><span class="mute">${esc(z.title)}</span><span class="num" id="left"></span></div>
    <span class="bar"><i style="width:${(z.i + (a ? 1 : 0)) / z.items.length * 100}%"></i></span>
    <p class="mute small">Question ${z.i + 1} of ${z.items.length}</p>
    <h1 tabindex="-1" class="stem">${esc(v.stem)}</h1>
    ${v.quote ? `<blockquote>${esc(v.quote)}</blockquote>` : ''}${v.art ? `<div class="art">${v.art}</div>` : ''}
    ${v.seq ? seqHtml(v, a) : `<div class="opts ${v.pics ? 'pics' : ''}">${v.opts.map(optBtn).join('')}</div>`}
    <div id="fb" aria-live="polite">${shown ? feedback(v, a) : ''}</div>
    ${exam ? '' : v.seq || a ? words([v.stem, v.quote || '', plain, a ? v.why : ''].join('. ')) : words(v.stem + '. ' + (v.quote || ''), v.say[v.a], plain)}
    ${fine() && !v.seq ? `<p class="mute small keys">Keys: ${'ABCDEFGH'[0]} to ${'ABCDEFGH'[v.opts.length - 1]} to answer, Enter for the next one.</p>` : ''}
    <div class="row between sess-nav">${exam ? `<button class="btn ghost" id="prev" ${z.i ? '' : 'disabled'}>Back</button><button class="btn" id="next">${last ? 'Finish exam' : a ? 'Next' : 'Skip'}</button>` : `<span></span><button class="btn" id="next" aria-describedby="fb" ${a ? '' : 'hidden'}>${last ? 'See results' : 'Next'}</button>`}</div></div>`;
  const step = async d => {
    if (d > 0 && last) { if (exam) { const miss = z.items.length - Object.keys(z.ans).length; if (miss && !await ask('Finish the exam?', `${plural(miss, 'question')} left blank. Blanks count as wrong.`, 'Finish', 'Keep working')) return; } return finish(root, z); }
    z.i += d; z.part = null; sessionView(root); $('.stem', root)?.focus({ preventScroll: true }); scrollTo(0, 0);
  };
  const settle = () => { sessionView(root); $('#next', root)?.focus({ preventScroll: true }); };
  $$('.opt[data-i]', root).forEach(b => b.onclick = () => { const p = +b.dataset.i; z.ans[z.i] = { p, ok: p === v.a }; if (!exam) { note(v.rec, p === v.a); save(true); } settle(); if (!exam) $('#fb', root).scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
  if (v.seq && !a) seqBind(root, v, z, (order, ok) => { z.part = null; z.ans[z.i] = { order, ok }; note(v.rec, ok); save(true); settle(); });
  $('#next', root).onclick = () => step(1); if ($('#prev', root)) $('#prev', root).onclick = () => step(-1);
  $('#quit', root).onclick = async () => {
    const n = Object.keys(z.ans).length; if (!begun(z)) { run.quiz = null; keepRun(); location.hash = z.back; return; }
    const w = await choose('Stop here?', `<p>${n} of ${z.items.length} answered.${exam ? z.place ? ' If you end now, you keep the lessons you proved so far.' : ' If you end now, blanks count as wrong.' : ''}</p>`, [['later', 'Save for later'], ['end', exam ? 'End and score' : 'End and see results', 'ghost'], ['stay', 'Keep going', 'ghost']]);
    if (w === 'later') { park(); keepRun(); toast('Saved. It waits on Home.'); location.hash = '#home'; } else if (w === 'end') { if (n) finish(root, z); else { run.quiz = null; keepRun(); location.hash = z.back; } }
  };
  if (z.limit) { const f = () => { const l = z.limit - spent(z), e = $('#left', root); if (!e || run.quiz !== z || z.done) return clearInterval(tick); if (!z.on) return; e.textContent = clock(l); e.classList.toggle('late', l < 300); if (l <= 0) { clearInterval(tick); toast('Time is up.'); finish(root, z); } }; f(); tick = setInterval(f, 1000); }
}
// Symbols nobody has shown you yet: look first, then drill.
function sheetView(root, z) {
  const list = z.items.filter(it => !S.items[(it.t === 'unit' ? 'u_' : 'g_') + it.id]);
  root.innerHTML = `<div class="sess live"><div class="sess-top"><button class="btn ghost sm" id="quit">${icon('close')}Stop</button><span class="mute">${esc(z.title)}</span><span></span></div><h1 tabindex="-1">${list.length} new ones to look at first</h1><p>Study the shape and what it is for. The drill then asks about ${list.length === z.items.length ? 'them' : `these and ${plural(z.items.length - list.length, 'other')}`}.</p>
    <ul class="gallery">${list.map(it => { const u = it.t === 'unit' && DB.U[it.id]; return `<li><div class="art sm">${u ? drawing(u, 'unit', 'Picture: ' + u.c) : drawing(DB.G[it.id], '', 'Picture: ' + DB.gClue[it.id])}</div><strong>${esc(u ? u.n : DB.gName[it.id])}</strong><span class="small">${esc(u ? u.c : DB.gMean[it.id])}</span></li>`; }).join('')}</ul>
    <div class="row between sess-nav"><span></span><button class="btn" id="next">Start the drill</button></div></div>`;
  $('#next', root).onclick = () => { z.sheet = 0; sessionView(root); $('.stem', root)?.focus({ preventScroll: true }); scrollTo(0, 0); }; $('#quit', root).onclick = () => { run.quiz = null; keepRun(); location.hash = z.back; };
}
const feedback = (v, a) => `<div class="fb ${a.ok ? 'good' : 'bad'}"><strong>${a.ok ? 'Correct' : 'Not quite'}</strong>${v.seq ? a.ok ? '' : `<p>${plural(a.order.filter((x, i) => x !== i).length, 'step')} out of place. The right order:</p><ol class="nums">${v.seq.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : a.ok ? '' : `<p><b>You chose:</b> ${esc(v.say[a.p])}</p><p><b>Answer:</b> ${esc(v.say[v.a])}</p>`}${v.why ? `<p>${esc(v.why)}</p>` : ''}<p class="mute small">${esc(v.ref)} <a class="rep" href="${issue(v.rec, v.stem)}" target="_blank" rel="noopener">Report this question</a></p></div>`;
const nth = n => n + (['th', 'st', 'nd', 'rd'][n % 10 > 3 || (n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || 'th');
// After an answer the list keeps your order, and each step out of place says where it goes.
const seqHtml = (v, a) => a ? `<p class="mute">Your order</p><ol class="seq done">${a.order.map((s, i) => `<li class="${s === i ? 'ok' : 'no'}"><b>${i + 1}</b><span class="grow">${esc(v.seq[s])}</span>${s === i ? icon('check') : `<span class="tag no">Goes ${nth(s + 1)}</span>`}</li>`).join('')}</ol>`
  : `<p class="mute">Tap the steps in order. Tap a numbered step to take it back.</p><div class="seq">${v.show.map(i => `<button class="opt" data-s="${i}" id="seq-${i}"><b></b><span>${esc(v.seq[i])}</span></button>`).join('')}</div>`;
function seqBind(root, v, z, done) {
  const order = z.part?.i === z.i ? z.part.order.slice() : [], paint = () => $$('[data-s]', root).forEach(b => { const n = order.indexOf(+b.dataset.s); $('b', b).textContent = n < 0 ? '' : n + 1; b.classList.toggle('sel', n >= 0); b.setAttribute('aria-pressed', n >= 0); });
  $$('[data-s]', root).forEach(b => b.onclick = () => { const s = +b.dataset.s, n = order.indexOf(s); if (n >= 0) order.splice(n); else order.push(s); z.part = order.length ? { i: z.i, order: order.slice() } : null; keepRun(); paint(); if (order.length === v.seq.length) done(order.slice(), order.every((x, i) => x === i)); }); paint();
}
function finish(root, z) {
  clearInterval(tick); pauseQuiz(); z.done = true; z.secs = Math.round(z.acc); const exam = z.mode === 'exam', answered = Object.keys(z.ans).length, whole = answered === z.items.length;
  if (exam) z.items.forEach((it, i) => { if (z.ans[i]) note(resolve(it, z.seed + i * 7919).rec, z.ans[i].ok); });
  z.total = exam ? z.items.length : answered; z.right = Object.values(z.ans).filter(a => a.ok).length; z.early = !exam && !whole ? z.items.length - answered : 0;
  if (answered >= 5) { const t = Date.now(); S.exams[t] = { k: z.title, s: z.right / z.total, n: z.total, m: z.secs, x: exam ? 1 : 0, t }; trimExams(S); }
  spend(z.secs); const l = /^Q:/.test(z.task) && !/^Q:(weak|missed)$/.test(z.task) && z.task.slice(2);
  // A recall check under 60% is not done. It stays in the plan until a second look, or a retry of the misses, goes better.
  const good = z.total && z.right / z.total >= .6; z.low = l && whole && !good ? 1 : 0;
  if (z.task && (exam ? answered >= z.items.length * .8 : whole && (!l || good))) finishTask(z.task); if (z.after && whole && good) finishTask(z.after);
  if (l && whole) {
    if (z.back === '#learn-' + l && !S.read[l]) { finishTask('L:' + l); S.read[l] = Date.now(); }
    // A lesson skipped as known comes back when its recall check says otherwise.
    if (S.cfg.skip.includes(l) && !S.read[l] && z.right / z.total < .7) { S.cfg.skip = S.cfg.skip.filter(x => x !== l); S.cfg.t = Date.now(); z.again = DB.L[l].title; }
  }
  save(); keepRun(); sessionView(root); scrollTo(0, 0); $('h1', root)?.focus({ preventScroll: true });
}
function results(root, z) {
  const miss = z.items.map((it, i) => ({ it, i, a: z.ans[i], v: resolve(it, z.seed + i * 7919) })).filter(x => (z.mode === 'exam' || x.a) && !x.a?.ok), p = z.total ? z.right / z.total : 0;
  const say = z.early ? `${plural(z.early, 'question')} not answered, so the plan does not count this one as done.` : z.place ? p < .5 ? 'A low score is normal before you study.' : '' : p >= .9 && z.total >= 8 ? 'Strong recall. Now show it in writing.' : !miss.length ? 'All correct.' : p >= .7 ? 'Good base. Go over the misses below.' : `Read the lesson again, then retry the ones you missed.${z.low ? ' This check stays in your plan until you reach 60%.' : ''}`;
  root.innerHTML = `<div class="sess"><h1 tabindex="-1">${z.early ? `Stopped after ${z.total} of ${z.items.length}` : `${pc(p)}% correct`}</h1>${z.place ? placeHtml(z) : ''}<p>${z.right} of ${z.total} right in ${clock(z.secs)}. ${say}</p>${z.again ? `<p class="note"><strong>Back in your plan</strong>You skipped "${esc(z.again)}", but this score says it needs a look.</p>` : ''}
    <div class="row">${miss.length ? `<button class="btn" id="redo">Retry the ${plural(miss.length, 'miss', 'misses')}</button>` : ''}<a class="btn ${miss.length ? 'ghost' : ''}" href="${esc(z.back)}" id="res-done">Done</a>${z.back === '#home' ? '' : '<a class="btn ghost" href="#home">Home</a>'}</div>
    ${miss.length ? `<h2>Review</h2><ul class="review">${miss.map(x => `<li><p><strong>${esc(x.v.stem)}</strong>${x.v.quote ? ' ' + esc(x.v.quote) : ''}</p>${x.v.art ? `<div class="art sm">${x.v.art}</div>` : ''}${x.v.seq ? `<p class="mute small">The right order</p><ol class="nums">${x.v.seq.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : `${x.a ? `<p class="mute">You chose: ${esc(x.v.say[x.a.p])}</p>` : '<p class="mute">Left blank</p>'}<p class="right">${icon('check')}<span><b>Answer:</b> ${esc(x.v.say[x.v.a])}</span></p>${x.v.pics ? `<div class="art sm">${x.v.opts[x.v.a]}</div>` : ''}<p class="mute">${esc(x.v.why)}</p>`}<p class="small"><a href="#learn-${x.v.l}">${esc(DB.L[x.v.l].title)}</a></p></li>`).join('')}</ul>` : z.total ? '<p>No misses.</p>' : ''}</div>`;
  if ($('#skip', root)) $('#skip', root).onclick = () => { const on = $$('[data-skip]', root).filter(c => c.checked).map(c => c.dataset.skip); if (!on.length) { toast('Tick at least one lesson first.'); return; } S.cfg.skip = [...new Set([...S.cfg.skip, ...on])]; S.cfg.t = Date.now(); save(); toast('Plan updated'); location.hash = '#plan'; };
  if ($('#redo', root)) $('#redo', root).onclick = () => startQuiz('Retry: ' + z.title.replace(/^Retry: /, ''), miss.map(x => x.it), { back: z.back, fresh: 1, after: z.low ? z.task : z.after });
}
const proved = z => DB.lessons.map(l => l.id).filter(id => { const a = z.items.map((it, i) => [it, z.ans[i]]).filter(([it]) => DB.Q[it.id].l === id); return a.length === 2 && a.every(([, x]) => x?.ok); });
function placeHtml(z) {
  const p = proved(z), fresh = p.filter(l => !S.cfg.skip.includes(l) && !S.read[l]);
  return `<section class="note"><strong>${p.length ? `You probably know ${plural(p.length, 'lesson')}` : 'Start from the first lesson'}</strong><p>${p.length ? 'You got both questions right in each. Two questions are a small sample, so untick any lesson you still want to read. Each skipped lesson keeps a short recall check in the plan, and it comes back if you miss too many.' : 'No lesson had both questions right yet. The plan already covers them all in order.'}</p>${fresh.length ? `<ul class="checks two-up">${fresh.map(l => `<li><label><input type="checkbox" data-skip="${l}" id="skip-${l}" checked><span>${esc(DB.L[l].title)}</span></label></li>`).join('')}</ul><button class="btn" id="skip">Skip the ticked lessons</button>` : ''}</section>`;
}
export function quizKeys(e) {
  if (location.hash !== '#session' || !run.quiz || run.quiz.done || e.target.matches('input,textarea,select') || e.ctrlKey || e.metaKey || e.altKey) return;
  const n = '1234567'.indexOf(e.key), l = 'abcdefg'.indexOf(e.key.toLowerCase()), k = n >= 0 ? n : l; if (k >= 0) { const b = $(`.opt[data-i="${k}"]:not([disabled])`); if (b) { b.click(); e.preventDefault(); } }
  if (e.key === 'Enter' && run.quiz.ans[run.quiz.i] && !e.target.closest('button,a,summary')) { const b = $('#next'); if (b && !b.hidden) { b.click(); e.preventDefault(); } }
}

// ---- flashcards
export function cardsView(root) {
  const s = run.cards; if (s) return cardSession(root, s); keepRun();
  const { size, due: owed, old, fresh, later } = deck(), all = DB.cards.length, known = Object.values(S.cards).filter(c => c.b >= 4).length, n = old.length + fresh.length;
  root.innerHTML = `<h1 tabindex="-1">Flashcards</h1><p class="lead">Say the answer out loud before you flip. Cards you miss come back sooner.</p>
    <section class="hero-card"><div><b class="big">${owed}</b><span>due today</span></div><div><b class="big">${fresh.length}</b><span>new ones ready</span></div><div><b class="big">${known}<small> of ${all}</small></b><span>known well</span></div><button class="btn" id="go" ${n ? '' : 'disabled'}>${n ? `Start ${plural(n, 'card')}` : 'Nothing due'}</button></section>${n ? '' : `<p class="note">${Object.keys(S.cards).length ? 'You are up to date.' : 'New cards come from the lessons you have read.'} <a href="#learn">Read a lesson</a>, or study one topic below.</p>`}${later ? `<p class="mute">Today's deck stops at ${size}, about ${size / 3 | 0} minutes. ${plural(later, 'more card')} can wait, or start again when you finish.</p>` : ''}
    <h2>Study one topic</h2><ul class="list">${DB.lessons.map(l => { const n = l.cs.filter(c => S.cards[c]).length, m = l.cs.reduce((t, c) => t + Math.min(S.cards[c]?.b || 0, 4) / 4, 0) / l.cs.length; return `<li><button class="line" data-l="${l.id}" id="deck-${l.id}"><span class="grow"><strong>${esc(l.title)}</strong><span class="mute small">${plural(l.cs.length, 'card')}, ${n} seen</span></span>${bar(m)}<span class="num">${pc(m)}%</span></button></li>`; }).join('')}</ul>`;
  const go = (ids, t, task, due) => { run.cards = { q: ids, n: ids.length, done: 0, flip: false, t, task, due: due ? 1 : 0, t0: Date.now(), again: {}, good: 0 }; cardsView(root); scrollTo(0, 0); $('#flash', root)?.focus({ preventScroll: true }); };
  $('#go', root).onclick = () => go([...old, ...fresh], 'Due today', 'C', 1); $$('[data-l]', root).forEach(b => b.onclick = () => go(shuffle(DB.L[b.dataset.l].cs), DB.L[b.dataset.l].title, 'C'));
}
function cardSession(root, s) {
  keepRun(); root.classList.toggle('in', s.q.length > 0);
  if (!s.q.length) { const m = Math.max(1, Math.round((Date.now() - s.t0) / 6e4)); if (!s.saved) { s.saved = 1; count('m', Math.min(60, m)); if ((s.due && !s.left) || (S.log[dayStr()]?.c || 0) >= Math.min(10, deckSize() / 2)) finishTask('C'); save(); } root.innerHTML = `<div class="sess"><h1 tabindex="-1">${s.left ? `Stopped after ${s.done} of ${s.done + s.left}` : 'Deck done'}</h1><p>${plural(s.done, 'card')} in about ${plural(m, 'minute')}. ${s.good} right the first time.${s.left ? ` The other ${s.left} will come up again.` : ''}</p><div class="row"><button class="btn" id="fin">Back to flashcards</button><a class="btn ghost" href="#home">Home</a></div></div>`; $('#fin', root).onclick = () => { run.cards = null; cardsView(root); $('h1', root)?.focus({ preventScroll: true }); }; $('h1', root).focus({ preventScroll: true }); return; }
  const c = DB.C[s.q[0]], b = S.cards[c.id]?.b || 0, next = g => g === 0 ? 'again soon' : g === 1 ? '1 day' : plural(GAP[Math.min(5, b + (g === 2 ? 1 : 2))], 'day');
  root.innerHTML = `<div class="sess live"><h1 tabindex="-1" class="vh">Flashcards: ${esc(s.t)}</h1><div class="sess-top"><button class="btn ghost sm" id="quit">${icon('close')}Stop</button><span class="mute">${esc(s.t)}</span><span class="num">${s.done} done, ${s.q.length} left</span></div>
    <span class="bar"><i style="width:${s.done / (s.done + s.q.length) * 100}%"></i></span>
    <button class="flash ${s.flip ? 'on' : ''}" id="flash"><span class="mute small">${esc(DB.L[c.l].title)}</span><span class="face">${esc(c.f)}</span>${s.flip ? `<span class="ans" id="ans-t">${esc(c.b)}</span>` : `<span class="mute small tapme">${fine() ? 'Press Space or click to flip' : 'Tap to flip'}</span>`}</button>
    ${s.flip ? `<div class="rate sess-nav" role="group" aria-label="How well did you know it?">${['Again', 'Hard', 'Good', 'Easy'].map((t, g) => `<button class="btn ${g === 2 ? '' : 'ghost'}" data-g="${g}" id="rate-${g}" aria-describedby="ans-t rate-h${g}">${t}<small>${next(g)}</small></button>`).join('')}</div>` : ''}
    <p class="mute small"><span id="rate-h0">Again: you missed it.</span> <span id="rate-h1">Hard: you got it slowly.</span> <span id="rate-h2">Good: you knew it.</span> <span id="rate-h3">Easy: it was no effort.</span></p>${fine() ? '<p class="mute small keys">Keys: Space to flip, 1 to 4 to rate.</p>' : ''}</div>`;
  $('#flash', root).onclick = () => { if (!s.flip) { s.flip = true; cardSession(root, s); $('#rate-2', root).focus({ preventScroll: true }); $('.rate', root).scrollIntoView({ block: 'nearest' }); } };
  $$('[data-g]', root).forEach(x => x.onclick = () => { const g = +x.dataset.g; rate(c.id, g); s.q.shift(); s.flip = false; if (g === 0 && (s.again[c.id] = (s.again[c.id] || 0) + 1) < 3) s.q.splice(Math.min(4, s.q.length), 0, c.id); else { s.done++; if (!s.again[c.id]) s.good++; } save(true); cardSession(root, s); scrollTo(0, 0); $('#flash', root)?.focus({ preventScroll: true }); });
  $('#quit', root).onclick = () => { if (s.done) { s.left = s.q.length; s.q = []; cardSession(root, s); } else { run.cards = null; root.classList.remove('in'); cardsView(root); $('h1', root)?.focus({ preventScroll: true }); } };
}
export function cardKeys(e) { if (location.hash !== '#cards' || !run.cards?.q.length || e.target.matches('input,textarea,select')) return; if (e.key === ' ' && !run.cards.flip && !e.target.closest('button')) { $('#flash')?.click(); e.preventDefault(); } const g = '1234'.indexOf(e.key); if (g >= 0 && run.cards.flip) $(`#rate-${g}`)?.click(); }
