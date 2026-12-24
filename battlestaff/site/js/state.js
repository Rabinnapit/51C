// Study record: kept in the artifact's private per-person store, mirrored in this browser.
import { DB, RISK } from './data.js';
import { dayStr, addDays, clamp } from './ui.js';
const KEY = 'bsprep.v1';
// Until the reader sets a class date the plan covers the next six weeks. A copy of the page can carry its own: <meta name="class-start" content="YYYY-MM-DD">.
const guess = () => (typeof document !== 'undefined' && document.querySelector('meta[name="class-start"]')?.content) || addDays(dayStr(), 42);
const blank = () => ({ v: 1, epoch: 0, cfg: { start: guess(), mins: 45, created: dayStr(), set: false, skip: [], t: 0 }, items: {}, cards: {}, wr: {}, ov: {}, read: {}, tasks: {}, pack: {}, exams: {}, log: {}, dr: {} });
export let S = blank();
export const sync = { mode: 'starting', note: '' };
const subs = new Set(); export const onChange = f => subs.add(f);
const tell = why => subs.forEach(f => f(why));

export function sane(x) { const b = blank(); if (!x || typeof x !== 'object' || x.v !== 1) return b; for (const k in b) if (typeof b[k] === 'object') { b[k] = { ...b[k], ...(x[k] && typeof x[k] === 'object' && !Array.isArray(x[k]) ? x[k] : {}) }; } else if (typeof x[k] === typeof b[k]) b[k] = x[k];
  if (!/^\d{4}-\d\d-\d\d$/.test(b.cfg.start)) b.cfg.start = guess(); if (!/^\d{4}-\d\d-\d\d$/.test(b.cfg.created)) b.cfg.created = dayStr(); b.cfg.mins = clamp(+b.cfg.mins || 45, 15, 240); b.cfg.skip = Array.isArray(b.cfg.skip) ? b.cfg.skip.filter(x => typeof x === 'string').slice(0, 40) : []; return b; }

// Merge two records from two devices: the newest entry wins, item by item; daily counts keep the larger.
export function merge(a, b) {
  if ((a.epoch || 0) !== (b.epoch || 0)) return structuredClone((a.epoch || 0) > (b.epoch || 0) ? a : b);
  const o = structuredClone(a), tm = x => Math.abs(typeof x === 'number' ? x : x?.t || 0);
  // Ties are broken the same way on every device, so two open copies cannot keep overwriting each other.
  const newer = (x, y) => tm(x) !== tm(y) ? tm(x) > tm(y) : JSON.stringify(x) > JSON.stringify(y);
  if (tm(a.cfg) !== tm(b.cfg) ? tm(b.cfg) > tm(a.cfg) : a.cfg.created !== b.cfg.created ? b.cfg.created < a.cfg.created : newer(b.cfg, a.cfg)) o.cfg = structuredClone(b.cfg);
  for (const k of ['items', 'cards', 'wr', 'ov', 'read', 'tasks', 'pack', 'exams', 'dr']) for (const id in b[k]) if (!(id in o[k]) || newer(b[k][id], o[k][id])) o[k][id] = structuredClone(b[k][id]);
  for (const k of ['wr', 'ov']) for (const id in o[k]) if (a[k][id] && b[k][id]) { o[k][id].s = Math.max(a[k][id].s || 0, b[k][id].s || 0); o[k][id].n = Math.max(a[k][id].n || 0, b[k][id].n || 0); }
  trimExams(o);
  for (const d in b.log) { o.log[d] = o.log[d] || {}; for (const f in b.log[d]) o.log[d][f] = Math.max(o.log[d][f] || 0, b.log[d][f] || 0); }
  return o;
}
// The saved record is capped at 256 KiB, so the session history keeps its newest 60 entries.
export function trimExams(s) { const k = Object.keys(s.exams).sort((x, y) => x - y); while (k.length > 60) delete s.exams[k.shift()]; }
export const hasWork = s => s.cfg.set || s.epoch > 0 || ['items', 'cards', 'wr', 'ov', 'read', 'tasks', 'pack', 'exams', 'log', 'dr'].some(k => Object.keys(s[k]).length > 0);
export function same(a, b) { if (a === b) return true; if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false; const x = Object.keys(a), y = Object.keys(b); return x.length === y.length && x.every(k => same(a[k], b[k])); }

const local = { get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, set() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } } };
export function loadLocal() { const x = local.get(); S = sane(x); }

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
export function resetAll() { const c = { ...S.cfg, created: dayStr(), skip: [], t: Date.now() }; S = blank(); S.cfg = c; S.epoch = Date.now(); save(); }

// ---- recording
export function count(f, n = 1) { const d = dayStr(); S.log[d] = S.log[d] || {}; S.log[d][f] = (S.log[d][f] || 0) + n; }
export function note(id, ok) { const x = S.items[id] || { n: 0, c: 0 }; S.items[id] = { n: x.n + 1, c: x.c + (ok ? 1 : 0), l: ok ? 1 : 0, t: Date.now() }; count('q'); }
// A positive time stamp means done, a negative one means unticked at that time.
export const isDone = id => S.tasks[id] > 0;
export const setTask = (id, on) => { S.tasks[id] = on ? Date.now() : -Date.now(); };
export function finishTask(key) { const list = DB.planTasks?.() || []; const t = list.find(x => x.key === key && !isDone(x.id) && (key !== 'C' || x.day === dayStr())); if (t) setTask(t.id, true); }

// ---- scoring
const got = ids => ids.length ? ids.filter(i => S.items[i]?.l).length / ids.length : 0;
export const drillIds = {
  gfx: () => DB.drills.graphics.map(g => 'g_' + g[0]), unit: () => DB.units.map(u => 'u_' + u.id), eq: () => DB.equip.map(u => 'u_' + u.id), mdmp: () => DB.drills.mdmp.map(m => 'm_' + m[0]), sort: () => DB.drills.sorter.map(s => 'p_' + s[0]), annex: () => DB.drills.annexQuiz.map(a => 'a_' + a),
  risk: () => RISK.sev.flatMap((_, i) => RISK.prob.map((_, j) => `r_${i}${j}`)), seq: l => DB.drills.sequences.filter(s => !l || s[1] === l).map(s => s[0]), build: () => DB.drills.builds.map(b => 'b_' + b[0]),
};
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
    coa: .4 * mastery('coa').m + .4 * best(['coa'], S.ov, 1) + .2 * best(w('coa'), S.wr, 1),
    poa: .4 * mastery('ord').m + .6 * best(w('poa'), S.wr, 4),
  };
  return { ev, all: .25 * ev.sar + .15 * ev.sae + .2 * ev.go + .2 * ev.coa + .2 * ev.poa };
}
// ---- flashcard spacing: boxes 0 to 5
export const GAP = [0, 1, 3, 7, 14, 28];
export function rate(id, g) {
  const c = S.cards[id] || { b: 0, n: 0 }, b = g === 0 ? 0 : g === 1 ? Math.max(1, c.b) : g === 2 ? Math.min(5, c.b + 1) : Math.min(5, c.b + 2);
  const d = new Date(); d.setDate(d.getDate() + (g === 0 ? 0 : g === 1 ? 1 : GAP[b])); S.cards[id] = { b, n: (c.n || 0) + 1, d: dayStr(d), t: Date.now() }; count('c');
}
// A day's deck stays near ten minutes. Without a limit, someone who misses a lot of cards ends up owing over a hundred a day.
export const deckSize = () => S.cfg.mins < 30 ? 20 : S.cfg.mins < 60 ? 30 : 45;
// Reviews first, but a fifth of the deck is always kept for new cards, so reviews never crowd out new material.
export function deck() { const size = deckSize(), d = due(12), old = d.old.slice(0, size - Math.min(d.fresh.length, size / 5)), fresh = d.fresh.slice(0, size - old.length); return { size, due: d.old.length, old, fresh, later: d.old.length - old.length }; }
export function due(limitNew = 12, lesson) {
  const today = dayStr(), pool = DB.cards.filter(c => !lesson || c.l === lesson), old = pool.filter(c => S.cards[c.id] && S.cards[c.id].d <= today).sort((a, b) => (S.cards[a.id].b - S.cards[b.id].b) || (S.cards[a.id].d < S.cards[b.id].d ? -1 : 1));
  const seen = l => S.read[l] || DB.L[l].cs.some(c => S.cards[c]); const fresh = pool.filter(c => !S.cards[c.id]); fresh.sort((a, b) => (seen(b.l) ? 1 : 0) - (seen(a.l) ? 1 : 0));
  return { old: old.map(c => c.id), fresh: fresh.slice(0, limitNew).map(c => c.id) };
}
export function streak() { let n = 0; const d = new Date(); const has = x => { const l = S.log[dayStr(x)]; return l && ((l.q || 0) + (l.c || 0) + (l.w || 0) + (l.r || 0)) > 0; }; if (!has(d)) d.setDate(d.getDate() - 1); while (has(d)) { n++; d.setDate(d.getDate() - 1); } return n; }
