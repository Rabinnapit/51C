// Builds a day-by-day plan from today to the class start date. No day is planned for more minutes than the reader chose.
import { DB } from './data.js';
import { S, deckSize, isDone } from './state.js';
import { addDays, daysBetween, dayStr, toDate } from './ui.js';

export const LOE = { know: 'Learn and recall', write: 'Write', draw: 'Draw', order: 'Orders', mock: 'Mock exams' };
export const PACE = [20, 30, 45, 60, 90, 120];
// What is graded first comes first: operations, tactics and C2 (short answers), then symbols and the COA sketch, then orders and MDMP.
const ORDER = ['grd', 'sym', 'ops', 'tac', 'mcc', 'stb', 'coa', 'pln', 'man', 'oen', 'ipe', 'ord', 'wgm', 'stf', 'prc', 'adm', 'bct', 'rsk', 'spc', 'joi', 'jpp', 'car', 'exe', 'utm', 'sof', 'brf', 'tmd', 'sus'];
const DRILL = {
  'S:gfx': ['Name the tactical graphics', 10, 'draw', '#start-gfx'], 'S:unit': ['Name the unit symbols', 8, 'draw', '#start-unit'], 'S:build': ['Build unit symbols', 12, 'draw', '#builder'], 'S:eq': ['Name equipment and places', 8, 'draw', '#start-eq'], 'S:mdmp': ['Match MDMP products to steps', 10, 'know', '#start-mdmp'],
  'S:sort': ['Sort lines into OPORD paragraphs', 10, 'order', '#start-sort'], 'S:annex': ['Match the annexes', 8, 'order', '#start-annex'], 'S:seq': ['Put the processes in order', 10, 'know', '#start-seq'],
  'Q:weak': ['Questions from your weak areas', 12, 'know', '#start-weak'], 'X': ['Recall exam, 50 questions', 45, 'mock', '#start-exam'], 'K': ['Pack and check paperwork', 12, 'know', '#plan-kit'], 'C': ['Flashcards due', 10, 'know', '#cards'],
};
const AFTER = {
  sym: ['S:gfx', 'S:unit'], pln: ['S:seq'], man: ['S:mdmp'], bct: ['S:eq'], ops: ['S:gfx'], tac: ['O:offense', 'S:gfx', 'S:build'], coa: ['O:coa', 'W:c_state'], wgm: ['S:mdmp', 'X'], ord: ['S:sort', 'S:annex', 'O:defense'], mcc: ['S:gfx'], stf: ['S:sort'], prc: ['W:e_integ'], rsk: ['W:e_mc'], spc: ['O:coadef', 'W:c_state2'], exe: ['W:e_nco'], car: ['S:gfx', 'S:annex'], brf: ['O:offense'], sus: ['X'],
};
// Someone who proved most lessons already gets writing and drawing in the spare time, not more basics.
const PRO = ['O:offense', 'W:o_warno', 'X', 'O:coa', 'W:e_integ', 'Q:weak', 'O:defense', 'W:o_frago', 'W:c_state', 'O:coadef', 'W:o_tasks', 'W:e_nco', 'X', 'W:o_concept', 'Q:weak', 'W:c_state2'];
const SECOND = ['O:offense', 'Q:weak', 'O:coa', 'O:defense', 'S:gfx', 'W:e_ocs', 'X', 'O:offense', 'S:sort', 'Q:weak', 'O:defense', 'S:unit', 'O:coadef', 'S:seq', 'X', 'Q:weak'];
// Lessons a drill or drawing builds on. It never comes before them.
const NEEDS = { 'O:offense': ['sym', 'tac'], 'O:defense': ['sym', 'tac'], 'O:coa': ['sym', 'coa'], 'O:coadef': ['sym', 'tac', 'coa'], 'S:gfx': ['sym'], 'S:unit': ['sym'], 'S:build': ['sym'], 'S:eq': ['sym'], 'S:mdmp': ['pln'], 'S:seq': ['pln'], 'S:sort': ['ord'], 'S:annex': ['ord'], X: ['man', 'ord'] };
const needs = k => NEEDS[k] || (/^Q:/.test(k) && k !== 'Q:weak' ? [k.slice(2)] : /^W:/.test(k) ? [DB.W[k.slice(2)].l] : []);
// When time is short the first group outlasts the rest. Every graded event keeps a lesson and a drill. A plus sign means the second time.
// Within a group the order counts too: what stands first is dropped last.
const lessons = s => s.split(' ').map(x => `L:${x} Q:${x}`).join(' ');
const RANKS = [
  `${lessons('grd sym tac')} S:gfx O:offense ${lessons('pln man ord')} W:o_mission S:sort ${lessons('coa')} O:coa W:w_tasks ${lessons('mcc')} W:e_mc S:unit ${lessons('ops')}`,
  `${lessons('ipe wgm')} O:defense W:o_warno S:mdmp S:annex W:w_intent W:w_mdo`,
  `${lessons('car prc stf rsk')} X W:c_state W:e_integ O:coadef W:o_concept S:seq W:o_intent W:w_xwalk`,
  `${lessons('oen stb exe')} O:offense+ W:o_tasks W:o_frago W:c_state2 W:o_para45 W:o_taskorg W:w_ipoe W:w_wg W:w_c2`,
].map(s => s.split(' '));
const rank = (k, keep) => { const l = /^[LQ]:/.test(k) && k !== 'Q:weak' && k.slice(2).replace('+', ''); if (l && keep.includes(l)) return 0; const i = RANKS.findIndex(r => r.includes(k)); return i >= 0 ? i + 1 + RANKS[i].indexOf(k) / 100 : l ? 5 : 6; };

export function describe(key) {
  const [a, b] = key.split(':');
  if (a === 'L') { const l = DB.L[b]; return { t: l.title, sub: 'Lesson', m: l.mins, loe: 'know', h: '#learn-' + b }; }
  if (a === 'Q' && b !== 'weak') { const l = DB.L[b]; return { t: l.short + ': check your recall', sub: 'Questions', m: 8, loe: 'know', h: '#start-q-' + b }; }
  if (a === 'W') { const w = DB.W[b]; return { t: w.t, sub: { sar: 'Short answer', sae: 'Essay', poa: 'Orders writing', coa: 'COA statement' }[w.ev], m: w.mins, loe: w.ev === 'poa' ? 'order' : w.ev === 'coa' ? 'draw' : 'write', h: '#write-' + b.replace('_', '-') }; }
  if (a === 'O') { const o = DB.O[b]; return { t: o.t, sub: 'Draw on paper', m: o.mins, loe: 'draw', h: '#overlay-' + b }; }
  const d = DRILL[key]; return { t: d[0], sub: 'Drill', m: d[1], loe: d[2], h: d[3] };
}
const M = k => describe(k).m;
// A long lesson, drawing, exam or paper can be spread over several days. A quiz or drill cannot.
const canSplit = k => /^[LOX]/.test(k) || (/^W:/.test(k) && M(k) >= 15), PART = 8;

export function build(cfg) {
  const { start, created, mins } = cfg, skip = cfg.skip.filter(x => DB.L[x]), keep = cfg.keep.filter(x => DB.L[x] && !skip.includes(x)), deck = Math.round(deckSize(mins) / 3);
  // Done under another plan, including one from earlier today, so this plan leaves it out.
  const earlier = Object.entries(S.tasks).filter(([id, ts]) => ts > 0 && /#\d+@/.test(id) && !id.endsWith('@' + created)).map(([id]) => id.split('#')[0]), before = new Set([...earlier.filter(k => !/^(S:|X$|C$|K$|Q:weak$)/.test(k)), ...Object.keys(S.read).filter(l => S.read[l] > 0 && dayStr(new Date(S.read[l])) < created).map(l => 'L:' + l)]);
  const n = Math.max(1, daysBetween(created, start)), days = Array.from({ length: n }, (_, i) => ({ d: addDays(created, i), tasks: [], left: Math.max(0, mins - deck) }));
  const on = days.filter(d => cfg.days.includes(toDate(d.d).getDay())), study = on.length ? on : days; for (const d of days) if (!study.includes(d)) d.off = true;
  const light = study.length >= 8 ? 2 : study.length >= 4 ? 1 : 0, work = study.slice(0, study.length - light); study.slice(study.length - light).forEach(d => { d.light = true; });
  const put = (d, key, m, part) => { d.tasks.push({ key, m, part }); d.left -= m; };
  // Packing always has a place on the last evenings.
  put(study[study.length - Math.max(1, light)], 'K', Math.min(M('K'), Math.max(5, mins - deck)));
  // Lessons you still have to read come before the checks on lessons you skipped.
  let list = []; const pro = skip.length >= 10, first = skip.length ? [...ORDER.filter(l => !skip.includes(l)), ...ORDER.filter(l => skip.includes(l))] : ORDER, extras = pro ? PRO : SECOND;
  for (const l of first) {
    if (!skip.includes(l)) list.push('L:' + l); list.push('Q:' + l);
    for (const w of DB.written) if (w.l === l && (w.ev === 'sar' || w.ev === 'poa')) list.push('W:' + w.id);
    list.push(...(AFTER[l] || []));
  }
  if (skip.includes('sym')) list = list.filter((k, i) => !/^S:(gfx|unit|eq|build)$/.test(k) || list.indexOf(k) === i);
  const nth = {}; list = list.filter(k => !before.has(k)).map((k, i) => { nth[k] = (nth[k] || 0) + 1; return { k, i, m: M(k), r: rank(nth[k] > 1 ? k + '+' : k, keep) }; });
  const all = list.slice(), room = work.reduce((s, d) => s + d.left, 0);
  const lay = cap => {
    // Cut the least important items from the end until the rest fits, then put back any that still have room.
    let keepers = all.slice().sort((a, b) => a.r - b.r || a.i - b.i), used = 0; const lost = new Set();
    // A lesson that does not fit still leaves its questions, because their explanations teach the main points.
    keepers = keepers.filter(x => { const l = needs(x.k).some(z => lost.has(z)) && !(x.k.startsWith('Q:') && x.r < 5); if (l || used + x.m > cap) { if (x.k.startsWith('L:')) lost.add(x.k.slice(2)); return false; } used += x.m; return true; }).sort((a, b) => a.i - b.i);
    const q = keepers.map(x => x.k), box = work.map(d => ({ left: d.left, tasks: [] })); let cur = null, extra = 0;
    for (const d of box) {
      const add = (key, m, part) => { d.tasks.push({ key, m, part }); d.left -= m; };
      if (cur) { let m = Math.min(cur.rest, d.left); if (cur.rest > m && cur.rest - m < 5) m = cur.rest - 5; if (m > 0) { cur.rest -= m; add(cur.key, m, cur.id); } if (cur.rest > 0) continue; cur = null; }
      while (d.left > 0) {
        if (!q.length) { let k = null; for (let t = 0; t < extras.length && !k; t++) { const c = extras[extra++ % extras.length]; if (M(c) <= d.left) k = c; } if (!k) break; add(k, M(k)); continue; }
        const k = q[0], m = M(k); if (m <= d.left) { add(q.shift(), m); continue; }
        // Work longer than a whole evening is started now and split. Waiting for a day it fits would push it back for ever.
        const j = m > mins - deck && canSplit(k) && d.left >= Math.min(15, mins - deck) ? -1 : q.findIndex((x, i) => i > 0 && i < 10 && !x.startsWith('L:') && M(x) <= d.left && !needs(x).some(z => q.slice(0, i).includes('L:' + z)));
        if (j > 0) { add(q[j], M(q[j])); q.splice(j, 1); continue; }
        const piece = Math.min(d.left, m - 5); if (canSplit(k) && piece >= PART) { cur = { key: k, rest: m - piece, id: Math.random() }; add(q.shift(), piece, cur.id); }
        break;
      }
    }
    return { box, over: q.length || cur ? q.reduce((s, k) => s + M(k), 0) + (cur?.rest || 0) : 0, q: cur ? [cur.key, ...q] : q };
  };
  let cap = room, got = lay(cap); for (let t = 0; t < 12 && got.over; t++) { cap = Math.max(0, cap - Math.max(4, got.over)); got = lay(cap); }
  work.forEach((d, i) => got.box[i].tasks.forEach(t => put(d, t.key, t.m, t.part)));
  for (const d of study.filter(d => d.light)) for (const k of ['Q:weak', 'S:gfx']) if (d.left >= M(k) && d.left > (mins - deck) * .4) put(d, k, M(k));
  if (got.q.length) for (const d of days) d.tasks = d.tasks.filter(t => !got.q.includes(t.key) || !t.part);   // a piece whose rest found no day
  // Name every task. The last piece of a split task carries the id that marks the whole as done.
  const seen = {}, groups = {}; for (const d of study) { d.tasks.sort((a, b) => (a.key === 'K' ? 1 : 0) - (b.key === 'K' ? 1 : 0)); if (mins > deck) d.tasks.splice(d === study[0] && d.tasks.length ? 1 : 0, 0, { key: 'C', m: deck }); }   // on the first day a lesson comes before its cards
  for (const d of study) for (const t of d.tasks) { if (t.part) { (groups[t.part] = groups[t.part] || []).push(t); if (groups[t.part].length > 1) continue; } seen[t.key] = (seen[t.key] || 0) + 1; t.n = seen[t.key]; }
  for (const a of Object.values(groups)) { const tot = a.reduce((s, t) => s + t.m, 0); let run = 0; a.forEach((t, i) => { run += t.m; Object.assign(t, { n: a[0].n, i: i + 1, of: a.length, upto: run / tot, more: i < a.length - 1 }); }); }
  for (const d of days) { d.tasks = d.tasks.map(t => { const x = describe(t.key), g = `${t.key}#${t.n}`; return { ...x, id: g + (t.more ? `.${t.i}of${t.of}` : '') + '@' + created, g, key: t.key, day: d.d, m: t.m, ...(t.of > 1 ? { i: t.i, of: t.of, upto: t.upto, more: t.more, sub: `${x.sub}, part ${t.i} of ${t.of}` } : {}) }; }); d.m = d.tasks.reduce((s, t) => s + t.m, 0); delete d.left; }
  const weeks = []; days.forEach((d, x) => { const w = Math.floor(x / 7); (weeks[w] = weeks[w] || { i: w, days: [] }).days.push(d); });
  const tasks = days.flatMap(d => d.tasks), has = new Set(tasks.map(t => t.key)), out = ORDER.filter(l => !has.has('L:' + l) && !before.has('L:' + l) && !S.read[l] && !skip.includes(l)).sort((a, b) => rank('L:' + a, []) - rank('L:' + b, []));
  // A lesson that did not fit still leaves its questions. Say so, or they look like a test on something never taught.
  for (const t of tasks) if (t.key.startsWith('Q:') && out.includes(t.key.slice(2))) { t.t = DB.L[t.key.slice(2)].short + ': questions only'; t.sub = 'The answers teach the main points'; }
  // The shortest day length that would leave nothing out, found by trying it. 0 when even the longest would not do.
  const fits = out.length && !cfg.trial ? PACE.find(m => m > mins && !build({ ...cfg, mins: m, trial: 1 }).out.length) || 0 : 0;
  return { days, weeks, all: tasks, n, out, skip, keep, prior: earlier.filter(k => k !== 'C').length, pace: Math.round(study.reduce((s, d) => s + d.m, 0) / study.length), study: study.length, every: study.length === days.length, fits };
}
let cache = { k: '' };
export function plan() {
  const c = S.cfg, k = JSON.stringify([c.start, c.created, c.mins, c.skip, c.keep, c.days, Object.keys(S.tasks).filter(id => S.tasks[id] > 0 && !id.endsWith('@' + c.created)).length]);
  if (cache.k !== k) cache = { k, v: build(c) }; return cache.v;
}
// Where the reader stands today: what is overdue and what is done ahead of time.
export function standing() {
  const p = plan(), today = dayStr(), late = p.all.filter(t => t.day < today && t.key !== 'C' && !isDone(t.id)), ahead = p.all.filter(t => t.day > today && t.key !== 'C' && !t.more && isDone(t.id)).length;
  return { late, ahead, mins: late.reduce((s, t) => s + t.m, 0) };
}
export const hookPlan = () => { DB.planTasks = () => plan().all; };
