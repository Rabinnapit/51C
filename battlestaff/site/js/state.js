// Study record: kept in the artifact's private per-person store, mirrored in this browser.
import { DB, RISK } from './data.js';
import { dayStr, addDays, clamp } from './ui.js';
const KEY = 'bsprep.v1';
// Until the reader sets a class date the plan covers the next six weeks. A copy of the page can carry its own: <meta name="class-start" content="YYYY-MM-DD">.
const guess = () => (typeof document !== 'undefined' && document.querySelector('meta[name="class-start"]')?.content) || addDays(dayStr(), 42);
const blank = () => ({ v: 1, epoch: 0, cfg: { start: guess(), mins: 45, created: dayStr(), set: false, skip: [], keep: [], days: [0, 1, 2, 3, 4, 5, 6], t: 0 }, items: {}, cards: {}, wr: {}, ov: {}, read: {}, tasks: {}, pack: {}, exams: {}, log: {}, dr: {} });
export let S = blank();
export const sync = { mode: 'starting', note: '' };
const subs = new Set(); export const onChange = f => subs.add(f);
const tell = why => subs.forEach(f => f(why));

export function sane(x) { const b = blank(); if (!x || typeof x !== 'object' || x.v !== 1) return b; for (const k in b) if (typeof b[k] === 'object') { b[k] = { ...b[k], ...(x[k] && typeof x[k] === 'object' && !Array.isArray(x[k]) ? x[k] : {}) }; } else if (typeof x[k] === typeof b[k]) b[k] = x[k];
  if (!/^\d{4}-\d\d-\d\d$/.test(b.cfg.start)) b.cfg.start = guess(); if (!/^\d{4}-\d\d-\d\d$/.test(b.cfg.created)) b.cfg.created = dayStr(); b.cfg.mins = clamp(+b.cfg.mins || 45, 15, 240); for (const k of ['skip', 'keep']) b.cfg[k] = Array.isArray(b.cfg[k]) ? b.cfg[k].filter(x => typeof x === 'string').slice(0, 40) : []; b.cfg.days = Array.isArray(b.cfg.days) ? [...new Set(b.cfg.days.filter(x => Number.isInteger(x) && x >= 0 && x < 7))].sort() : []; if (!b.cfg.days.length) b.cfg.days = [0, 1, 2, 3, 4, 5, 6]; return b; }

// Merge two records from two devices: the newest entry wins, item by item; daily counts keep the larger.
export function merge(a, b) {
  if ((a.epoch || 0) !== (b.epoch || 0)) return structuredClone((a.epoch || 0) > (b.epoch || 0) ? a : b);
  const o = structuredClone(a), tm = x => Math.abs(typeof x === 'number' ? x : x?.t || 0);
  // Ties are broken the same way on every device, so two open copies cannot keep overwriting each other.
  const newer = (x, y) => tm(x) !== tm(y) ? tm(x) > tm(y) : JSON.stringify(x) > JSON.stringify(y);
  if (tm(a.cfg) !== tm(b.cfg) ? tm(b.cfg) > tm(a.cfg) : a.cfg.created !== b.cfg.created ? b.cfg.created < a.cfg.created : newer(b.cfg, a.cfg)) o.cfg = structuredClone(b.cfg);
  for (const k of ['items', 'cards', 'wr', 'ov', 'read', 'tasks', 'pack', 'exams', 'dr']) for (const id in b[k]) if (!(id in o[k]) || newer(b[k][id], o[k][id])) o[k][id] = structuredClone(b[k][id]);
  for (const k of ['wr', 'ov']) for (const id in o[k]) if (a[k][id] && b[k][id]) for (const f of ['s', 'n', 'hi']) if (a[k][id][f] || b[k][id][f]) o[k][id][f] = Math.max(a[k][id][f] || 0, b[k][id][f] || 0);
  trimExams(o);
  for (const d in b.log) { o.log[d] = o.log[d] || {}; for (const f in b.log[d]) o.log[d][f] = Math.max(o.log[d][f] || 0, b.log[d][f] || 0); }
  return o;
}
// The saved record is capped at 256 KiB, so the session history keeps its newest 60 entries.
export function trimExams(s) { const k = Object.keys(s.exams).sort((x, y) => x - y); while (k.length > 60) delete s.exams[k.shift()]; }
export const hasWork = s => s.cfg.set || s.epoch > 0 || ['items', 'cards', 'wr', 'ov', 'read', 'tasks', 'pack', 'exams', 'log', 'dr'].some(k => Object.keys(s[k]).length > 0);
export function same(a, b) { if (a === b) return true; if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false; const x = Object.keys(a), y = Object.keys(b); return x.length === y.length && x.every(k => same(a[k], b[k])); }

const local = { get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, set() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } } };
// The answer being typed is also kept by itself on every key press, so closing the app at once loses nothing.
const TYPING = 'bsprep.typing';
export function typing(id, x) { try { localStorage.setItem(TYPING, JSON.stringify([id, x, Date.now()])); } catch { /* storage is blocked */ } }
export function loadLocal() {
  const x = local.get(); S = sane(x);
  try { const d = JSON.parse(localStorage.getItem(TYPING)); if (d && d[2] > Math.max(S.epoch || 0, S.dr[d[0]]?.t || 0, S.wr[d[0]]?.t || 0)) S.dr[d[0]] = { x: String(d[1]), t: d[2] }; } catch { /* damaged or blocked */ }
}


let ref = null, ready = false, busy = false, again = false, timer = 0, last = null, retried = false, subs2 = 0;
export function save(quiet) { local.set(); if (!quiet) tell('save'); if (ref && ready) { clearTimeout(timer); timer = setTimeout(push, 1500); } }
export async function push() {
  if (!ref || !ready) return; if (busy) { again = true; return; } if (last && same(last, S)) return;
  busy = true; const body = structuredClone(S);
  try { await ref.set(body); last = body; retried = false; sync.mode = 'synced'; }
  catch (e) {
    sync.note = e?.code || '';
    if (['revoked', 'not_granted', 'invalid_argument', 'capability_disabled', 'capability_removed'].includes(e?.code)) { sync.mode = 'local'; ref = null; }   // this viewer cannot save here, so stay on the device
    else if (e?.code === 'unavailable' && !retried) { retried = true; clearTimeout(timer); timer = setTimeout(push, 2000 + Math.random() * 1500); }
    else { sync.mode = 'error'; retried = false; }
  }
  busy = false; tell('sync'); if (again) { again = false; push(); }
}
export async function connect() {
  const c = window.claude; if (!c?.use) { sync.mode = 'local'; tell('sync'); return; }
  const [db, user] = await Promise.all([c.use('db').catch(() => null), c.use('user').catch(() => null)]);
  const id = await user?.id?.().catch(() => null);
  if (!db || !id) { sync.mode = 'local'; tell('sync'); return; }
  ref = db.doc(`data/users/${id}/state`); sync.mode = 'waiting'; tell('sync');
  listen();
}
function listen() {
  const slow = setTimeout(() => { sync.mode = 'slow'; tell('sync'); }, 10000);
  ref.onSnapshot(snap => {
    if (!ref || snap.metadata?.fromCache) return; clearTimeout(slow);
    const theirs = snap.exists ? sane(snap.data()) : null, first = !ready; ready = true; sync.mode = 'synced';
    if (theirs) { last = snap.data(); const m = merge(S, theirs); if (!same(m, S)) { S = m; local.set(); tell('remote'); } }
    if (theirs ? !same(S, theirs) : hasWork(S)) { clearTimeout(timer); timer = setTimeout(push, first ? 200 : 1500); }
    tell('sync');
  }, e => {
    clearTimeout(slow); sync.note = e?.code || '';
    if (e?.code === 'unavailable' && subs2++ < 3) { sync.mode = 'slow'; setTimeout(() => { if (ref) listen(); }, 5000); } else { sync.mode = 'local'; ref = null; }
    tell('sync');
  });
}
export function replaceState(x) { S = sane(x); trimExams(S); S.epoch = Date.now(); S.cfg.t = Date.now(); save(); }
// Put a backup and this device together: the newest answer to each item wins, and nothing is lost on either side.
export function combineState(x) { const t = textsOf(x), b = sane(x); b.epoch = S.epoch; S = merge(S, b); for (const k in t) S.dr[k] = { x: t[k].x, t: Date.now() }; save(); }
// Where "the newest wins" would lose writing: the text to keep for each task. An earlier version of the other text is dropped. Two different texts are kept, the newer one first.
const live = (s, k) => !!s.dr[k]?.x?.trim() && s.dr[k].t > (s.wr[k]?.t || 0);
const runs = t => { const w = t.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []; return w.length < 5 ? [w.join(' ')] : w.slice(4).map((_, i) => w.slice(i, i + 5).join(' ')); };
const within = (a, b) => { const B = new Set(runs(b)), A = runs(a); return b.includes(a.trim()) || A.filter(x => B.has(x)).length >= A.length * .8; };
export function textsOf(x) {
  const b = sane(x), out = {};
  for (const k of new Set([...Object.keys(S.dr), ...Object.keys(b.dr)])) {
    const p = live(S, k), q = live(b, k), m = S.dr[k]?.x || '', n = b.dr[k]?.x || ''; if (!m.trim() || !n.trim() || m.trim() === n.trim()) continue;
    if (p && q) { const [old, cur] = S.dr[k].t < b.dr[k].t ? [m, n] : [n, m]; out[k] = within(old, cur) ? { x: cur } : within(cur, old) ? { x: old } : { x: `${cur.trim()}\n\n[From the other device]\n${old.trim()}`, two: 1 }; }
    else if (p || q) { const d = p ? m : n; if (!within(d, p ? n : m)) out[k] = { x: d }; }   // a draft outlives an answer that was scored elsewhere
  }
  return out;
}
// What a record holds, to compare a backup with this device before one replaces the other.
export function sumUp(s) {
  const t = k => Object.values(s[k] || {}).map(x => Math.abs(typeof x === 'number' ? x : x?.t || 0)), last = Math.max(0, ...['items', 'cards', 'wr', 'ov', 'read', 'tasks', 'dr', 'exams'].flatMap(t)), n = k => Object.keys(s[k] || {}).length;
  return { last, drafts: Object.entries(s.dr || {}).filter(([k, d]) => d?.x?.trim() && d.t > (s.wr?.[k]?.t || 0)).length, items: n('items'), cards: n('cards'), read: n('read'), wrote: n('wr') + n('ov'), work: n('items') + n('cards') + n('read') + n('wr') + n('ov') };
}
export function resetAll() { const c = { ...S.cfg, created: dayStr(), skip: [], keep: [], t: Date.now() }; S = blank(); S.cfg = c; S.epoch = Date.now(); save(); }

// ---- recording
export function count(f, n = 1) { const d = dayStr(); S.log[d] = S.log[d] || {}; S.log[d][f] = Math.round(((S.log[d][f] || 0) + n) * 100) / 100; }
// Study time is what the clock measured, in minutes.
export const spend = sec => { if (sec >= 3) count('m', Math.min(180, sec / 60)); };
export function note(id, ok) { const x = S.items[id] || { n: 0, c: 0 }; S.items[id] = { n: x.n + 1, c: x.c + (ok ? 1 : 0), l: ok ? 1 : 0, t: Date.now() }; count('q'); }
// A positive time stamp means done, a negative one means unticked at that time.
// Reading a lesson does every part of it, in this plan and the next.
export const isDone = id => S.tasks[id] > 0 || (!(S.tasks[id] < 0) && /^L:/.test(id) && S.read[id.slice(2).split('#')[0]] > 0);
export const setTask = (id, on) => { S.tasks[id] = on ? Date.now() : -Date.now(); };
// A long task can sit on several days in parts. Finishing it ticks every part.
export function finishTask(key) { const list = DB.planTasks?.() || []; const t = list.find(x => x.key === key && !x.more && !isDone(x.id) && (key !== 'C' || x.day === dayStr())); if (t) for (const x of list) if (x.g === t.g && !isDone(x.id)) setTask(x.id, true); }
// Part of the way through: tick the parts that much work covers.
export function reachTask(key, part) { const list = DB.planTasks?.() || [], t = list.find(x => x.key === key && !x.more && !isDone(x.id)); let hit = false; if (t) for (const x of list) if (x.g === t.g && x.more && x.upto <= part + .1 && !isDone(x.id)) { setTask(x.id, true); hit = true; } return hit; }

// ---- scoring
const got = ids => ids.length ? ids.filter(i => S.items[i]?.l).length / ids.length : 0;
export const drillIds = {
  gfx: () => DB.drills.graphics.map(g => 'g_' + g[0]), unit: () => DB.units.map(u => 'u_' + u.id), eq: () => DB.equip.map(u => 'u_' + u.id), mdmp: () => DB.drills.mdmp.map(m => 'm_' + m[0]), sort: () => DB.drills.sorter.map(s => 'p_' + s[0]), annex: () => DB.drills.annexQuiz.map(a => 'a_' + a),
  risk: () => RISK.sev.flatMap((_, i) => RISK.prob.map((_, j) => `r_${i}${j}`)), seq: l => DB.drills.sequences.filter(s => !l || s[1] === l).map(s => s[0]), build: () => DB.drills.builds.map(b => 'b_' + b[0]),
};
// Questions and order drills that were wrong the last time they came up.
export const missed = () => [...DB.questions.map(q => q.id), ...drillIds.seq()].filter(id => S.items[id] && !S.items[id].l);
export const drillScore = k => got(drillIds[k]());
export function mastery(id) {
  const l = DB.L[id], mc = got(l.qs), sq = drillIds.seq(id);
  let recall = sq.length ? .85 * mc + .15 * got(sq) : mc;
  if (id === 'sym') recall = .4 * mc + .4 * drillScore('gfx') + .2 * drillScore('unit');
  if (id === 'ord') recall = .5 * mc + .3 * drillScore('sort') + .2 * drillScore('annex');
  const cards = l.cs.length ? l.cs.reduce((s, c) => s + Math.min(S.cards[c]?.b || 0, 4) / 4, 0) / l.cs.length : recall;
  return { m: .1 * (S.read[id] ? 1 : 0) + .55 * recall + .35 * cards, recall, cards, read: !!S.read[id] };
}
export function status(id) {
  const l = DB.L[id], tried = l.qs.filter(q => S.items[q]), ok = tried.filter(q => S.items[q].l).length;
  if (!S.read[id] && !tried.length && !l.cs.some(c => S.cards[c])) return 'unknown';
  if (tried.length >= 4 && ok / tried.length < .6) return 'hostile';
  return mastery(id).m >= .75 ? 'friend' : 'neutral';
}
const best = (ids, map, n) => { const v = ids.map(i => map[i]?.s || 0).sort((a, b) => b - a).slice(0, n); return v.reduce((s, x) => s + x, 0) / n; };
export function readiness() {
  const know = e => { const a = DB.lessons.filter(l => l.ev.includes(e)); return a.reduce((s, l) => s + mastery(l.id).m, 0) / a.length; };
  const w = e => DB.written.filter(x => x.ev === e).map(x => x.id);
  const ev = {
    sar: .5 * know('sar') + .5 * best(w('sar'), S.wr, 6),
    sae: .4 * know('sae') + .6 * best(w('sae'), S.wr, 2),
    go: .25 * mastery('sym').m + .35 * (drillScore('gfx') * .65 + drillScore('unit') * .35) + .4 * best(['offense', 'defense'], S.ov, 2),
    coa: .4 * mastery('coa').m + .4 * best(['coa', 'coadef'], S.ov, 2) + .2 * best(w('coa'), S.wr, 2),
    poa: .4 * mastery('ord').m + .6 * best(w('poa'), S.wr, 4),
  };
  return { ev, all: .25 * ev.sar + .15 * ev.sae + .2 * ev.go + .2 * ev.coa + .2 * ev.poa };
}
// Written and drawn work is ready after two tries at 80 percent or better.
export const READY = .8, isReady = x => (x?.hi || 0) >= 2;
// Recall on what was tried, apart from readiness, which also needs coverage and scored writing and drawing.
// Order drills count as questions, because every lesson quiz includes them.
export function recallNow(ids = [...DB.questions.map(q => q.id), ...drillIds.seq()]) { const a = ids.filter(i => S.items[i]), ok = a.filter(i => S.items[i].l).length; return { n: a.length, of: ids.length, ok, p: a.length ? ok / a.length : 0 }; }
// The scored tasks that would raise readiness most if done next at 80 percent.
export function moves(limit = 3) {
  const sets = [['sar', .125, 6, 'wr'], ['sae', .09, 2, 'wr'], ['poa', .12, 4, 'wr'], ['coa', .04, 2, 'wr'], ['go', .08, 2, 'ov'], ['coa', .08, 2, 'ov']], out = [];
  for (const [ev, w, n, map] of sets) {
    const list = map === 'wr' ? DB.written.filter(x => x.ev === ev) : DB.overlays.filter(o => o.ev === ev), top = list.map(x => S[map][x.id]?.s || 0).sort((a, b) => b - a).slice(0, n), low = top.length < n ? 0 : top[n - 1], next = list.slice().sort((a, b) => (S[map][a.id]?.s || 0) - (S[map][b.id]?.s || 0))[0];
    if (next && low < READY) out.push({ gain: w / n * (READY - low), t: next.t, mins: next.mins, ev, h: map === 'wr' ? '#write-' + next.id.replace('_', '-') : '#overlay-' + next.id });
  }
  return out.sort((a, b) => b.gain - a.gain).slice(0, limit);
}
// Scoring lines missed on the last try of each written or drawn task, newest first.
export function missedLines() {
  const a = []; for (const w of DB.written) { const x = S.wr[w.id]; if (x?.miss?.length) a.push({ t: w.t, h: '#write-' + w.id.replace('_', '-'), at: x.t, lines: x.miss.map(i => w.r[i]).filter(Boolean) }); }
  for (const o of DB.overlays) { const x = S.ov[o.id]; if (x?.miss?.length) a.push({ t: o.t, h: '#overlay-' + o.id, at: x.t, lines: x.miss.map(i => o.items[i]).filter(Boolean) }); }
  return a.filter(x => x.lines.length).sort((p, q) => q.at - p.at);
}
// What still stands between a lesson and Secured.
export function toSecure(id) {
  const l = DB.L[id], m = mastery(id), miss = l.qs.filter(q => !S.items[q]?.l).length, weak = l.cs.filter(c => (S.cards[c]?.b || 0) < 4).length; if (m.m >= .75) return '';
  const a = [[.55 * (1 - m.recall), miss ? `answer ${miss === 1 ? 'the last open question' : miss + ' more questions'} right` : id === 'sym' ? 'name more graphics and unit symbols right' : 'finish its drills'], [.35 * (1 - m.cards), `keep rating its ${weak} ${weak === 1 ? 'flashcard' : 'flashcards'} Good on later days`], [m.read ? 0 : .1, 'mark it as read']].filter(x => x[0] > .02).sort((x, y) => y[0] - x[0]).slice(0, 2).map(x => x[1]);
  return `${Math.round(m.m * 100)}% now. It counts as secured at 75%. Next: ${a.join(', then ')}.`;
}
// ---- flashcard spacing: boxes 0 to 5
export const GAP = [0, 1, 3, 7, 14, 28];
export function rate(id, g) {
  const c = S.cards[id] || { b: 0, n: 0 }, b = g === 0 ? 0 : g === 1 ? Math.max(1, c.b) : g === 2 ? Math.min(5, c.b + 1) : Math.min(5, c.b + 2);
  const d = new Date(); d.setDate(d.getDate() + (g === 0 ? 0 : g === 1 ? 1 : GAP[b])); S.cards[id] = { b, n: (c.n || 0) + 1, d: dayStr(d), t: Date.now() }; count('c');
}
// A day's deck stays near ten minutes. Without a limit, someone who misses a lot of cards ends up owing over a hundred a day.
export const deckSize = (mins = S.cfg.mins) => mins < 30 ? 20 : mins < 60 ? 30 : 45;
// Reviews first, but a fifth of the deck is always kept for new cards, so reviews never crowd out new material.
export function deck() { const size = deckSize(), d = due(12, '', true), old = d.old.slice(0, size - Math.min(d.fresh.length, size / 5)), fresh = d.fresh.slice(0, size - old.length); return { size, due: d.old.length, old, fresh, later: d.old.length - old.length }; }
// met: new cards only from lessons already read or tried, so a card never asks for something nobody taught yet.
export const isMet = l => !!S.read[l] || S.cfg.skip.includes(l) || DB.L[l].qs.filter(q => S.items[q]).length > 3 || DB.L[l].cs.some(c => S.cards[c]);
export function due(limitNew = 12, lesson, met) {
  const today = dayStr(), pool = DB.cards.filter(c => !lesson || c.l === lesson), old = pool.filter(c => S.cards[c.id] && S.cards[c.id].d <= today).sort((a, b) => (S.cards[a.id].b - S.cards[b.id].b) || (S.cards[a.id].d < S.cards[b.id].d ? -1 : 1));
  const seen = l => S.read[l] || DB.L[l].cs.some(c => S.cards[c]); const fresh = pool.filter(c => !S.cards[c.id] && (!met || isMet(c.l))); fresh.sort((a, b) => (seen(b.l) ? 1 : 0) - (seen(a.l) ? 1 : 0));
  return { old: old.map(c => c.id), fresh: fresh.slice(0, limitNew).map(c => c.id) };
}
export function streak() { let n = 0; const d = new Date(); const has = x => { const l = S.log[dayStr(x)]; return l && ((l.q || 0) + (l.c || 0) + (l.w || 0) + (l.r || 0)) > 0; }; if (!has(d)) d.setDate(d.getDate() - 1); while (has(d)) { n++; d.setDate(d.getDate() - 1); } return n; }
