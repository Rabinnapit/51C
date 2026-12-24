// Builds a day-by-day plan from today to the class start date.
import { DB } from './data.js';
import { S, deckSize } from './state.js';
import { addDays, daysBetween } from './ui.js';

export const LOE = { know: 'Learn and recall', write: 'Write', draw: 'Draw', order: 'Orders', mock: 'Mock exams' };
// What is graded first comes first: operations, tactics and C2 (short answers), then symbols and the COA sketch, then orders and MDMP.
const ORDER = ['grd', 'sym', 'ops', 'tac', 'mcc', 'stb', 'coa', 'pln', 'man', 'oen', 'ipe', 'ord', 'wgm', 'stf', 'prc', 'adm', 'bct', 'rsk', 'spc', 'joi', 'jpp', 'car', 'exe', 'utm', 'sof', 'brf', 'tmd', 'sus'];
const DRILL = {
  'S:gfx': ['Name the tactical graphics', 10, 'draw', '#start-gfx'], 'S:unit': ['Name the unit symbols', 8, 'draw', '#start-unit'], 'S:build': ['Build unit symbols', 12, 'draw', '#builder'], 'S:eq': ['Name equipment and places', 8, 'draw', '#start-eq'], 'S:mdmp': ['Match MDMP products to steps', 10, 'know', '#start-mdmp'],
  'S:sort': ['Sort lines into OPORD paragraphs', 10, 'order', '#start-sort'], 'S:annex': ['Match the annexes', 8, 'order', '#start-annex'], 'S:seq': ['Put the processes in order', 10, 'know', '#start-seq'],
  'Q:weak': ['Questions from your weak areas', 12, 'know', '#start-weak'], 'X': ['Recall exam, 50 questions', 45, 'mock', '#start-exam'], 'K': ['Pack and check paperwork', 20, 'know', '#plan-kit'], 'C': ['Flashcards due', 10, 'know', '#cards'],
};
const AFTER = {
  sym: ['S:gfx', 'S:unit'], pln: ['S:seq'], man: ['S:mdmp'], bct: ['S:eq'], ops: ['S:gfx', 'O:offense'], tac: ['S:gfx', 'S:build'], coa: ['O:coa', 'W:c_state'], wgm: ['S:mdmp', 'X'], ord: ['S:sort', 'S:annex', 'O:defense'], mcc: ['S:gfx'], stf: ['S:sort'], prc: ['W:e_integ'], rsk: ['W:e_mc'], spc: ['O:coa'], exe: ['W:e_nco'], car: ['S:gfx', 'S:annex'], brf: ['O:offense'], sus: ['X'],
};
const SECOND = ['O:offense', 'Q:weak', 'O:coa', 'O:defense', 'S:gfx', 'W:e_ocs', 'X', 'O:offense', 'S:sort', 'Q:weak', 'O:defense', 'S:unit', 'O:coa', 'S:seq', 'X', 'Q:weak'];
// When time is short, graded writing and drawing outlast the background lessons. A plus sign means the second time.
const set = s => new Set(s.split(' ')), lessons = s => s.split(' ').map(x => `L:${x} Q:${x}`).join(' ');
const ALWAYS = set(lessons('grd sym ops tac mcc coa pln man ipe ord') + ' S:gfx S:unit S:mdmp S:sort S:annex O:offense O:coa O:defense W:e_integ W:e_mc W:o_mission W:o_warno W:w_mdo W:w_intent W:w_tasks');
const MOSTLY = set(lessons('wgm car prc stf rsk oen stb') + ' S:seq O:offense+ X W:c_state W:o_intent W:o_tasks W:o_frago W:o_taskorg W:w_xwalk W:w_ipoe W:w_wg W:w_c2');
const tier = k => ALWAYS.has(k) ? 1 : MOSTLY.has(k) ? 2 : /^[LQ]:/.test(k) ? 3 : 4;

export function describe(key) {
  const [a, b] = key.split(':');
  if (a === 'L') { const l = DB.L[b]; return { t: l.title, sub: 'Lesson', m: l.mins, loe: 'know', h: '#learn-' + b }; }
  if (a === 'Q' && b !== 'weak') { const l = DB.L[b]; return { t: l.short + ': check your recall', sub: 'Questions', m: 8, loe: 'know', h: '#start-q-' + b }; }
  if (a === 'W') { const w = DB.W[b]; return { t: w.t, sub: { sar: 'Short answer', sae: 'Essay', poa: 'Orders writing', coa: 'COA statement' }[w.ev], m: w.mins, loe: w.ev === 'poa' ? 'order' : w.ev === 'coa' ? 'draw' : 'write', h: '#write-' + b.replace('_', '-') }; }
  if (a === 'O') { const o = DB.O[b]; return { t: o.t, sub: 'Draw on paper', m: o.mins, loe: 'draw', h: '#overlay-' + b }; }
  const d = DRILL[key]; return { t: d[0], sub: 'Drill', m: key === 'C' ? Math.round(deckSize() / 3) : d[1], loe: d[2], h: d[3] };
}
let cache = { k: '' };
export function plan() {
  const { start, created, mins } = S.cfg, skip = S.cfg.skip.filter(x => DB.L[x]), k = [start, created, mins, skip].join('|');
  if (cache.k === k) return cache.v;
  // Done under an earlier plan, including earlier today, so a new plan leaves it out.
  const before = key => Object.entries(S.tasks).some(([id, ts]) => id.startsWith(key + '#') && ts > 0 && id.split('@')[1] < created);
  const n = Math.max(1, daysBetween(created, start)), light = n >= 8 ? 2 : n >= 4 ? 1 : 0, days = Array.from({ length: n }, (_, i) => ({ d: addDays(created, i), tasks: [], light: i >= n - light }));
  let list = [];
  for (const l of ORDER) {
    if (!skip.includes(l)) list.push('L:' + l); list.push('Q:' + l);
    for (const w of DB.written) if (w.l === l && (w.ev === 'sar' || w.ev === 'poa')) list.push('W:' + w.id);
    list.push(...(AFTER[l] || []));
  }
  list = list.filter(x => !before(x) || /^S:|^X$/.test(x));
  const room = Math.max(10, mins - describe('C').m), cap = (n - light) * room, sum = a => a.reduce((s, x) => s + describe(x).m, 0);
  let total = sum(list); const nth = {}, rank = list.map(x => { nth[x] = (nth[x] || 0) + 1; return tier(nth[x] > 1 ? x + '+' : x); });
  for (const p of [4, 3, 2]) for (let i = list.length - 1; i >= 0 && total > cap * 1.05; i--) if (rank[i] === p) { rank.splice(i, 1); total -= describe(list.splice(i, 1)[0]).m; }
  const out = ORDER.filter(l => !list.includes('L:' + l) && !before('L:' + l) && !S.read[l] && !skip.includes(l));
  for (let j = 0; total < cap * .93; j++) { const k = SECOND[j % SECOND.length]; list.push(k); total += describe(k).m; }
  const need = Math.max(room, Math.ceil(total / Math.max(1, n - light)));
  // Fill each day in order, aiming for an even load. A long task may stand alone on its day.
  let i = 0, left = total; const work = days.filter(d => !d.light);
  work.forEach((d, x) => {
    let used = 0; const target = left / (work.length - x), after = work.length - x - 1;
    while (i < list.length) { const m = describe(list[i]).m; if (used && (used + m - target > Math.min(x < 2 ? 10 : 16, target - used) || list.length - i <= after)) break; d.tasks.push(list[i++]); used += m; left -= m; }
  });
  const lastDay = work[work.length - 1]; while (i < list.length && lastDay) lastDay.tasks.push(list[i++]);
  // Long tasks can pile up at the end. Hand the first task of a heavy day back to the day before while that evens the two out.
  const load = d => sum(d.tasks); for (let turn = 0; turn < 3; turn++) for (let x = work.length - 1; x > 0; x--) { const a = work[x - 1], b = work[x]; while (b.tasks.length > 1 && load(a) + describe(b.tasks[0]).m < load(b)) a.tasks.push(b.tasks.shift()); }
  days.filter(d => d.light).forEach((d, x) => d.tasks.push(x === 0 ? 'K' : 'Q:weak', ...(x === 0 ? ['Q:weak'] : ['S:gfx'])));
  const seen = {};
  for (const d of days) { d.tasks = ['C', ...d.tasks].map(key => { seen[key] = (seen[key] || 0) + 1; return { id: `${key}#${seen[key]}@${created}`, key, day: d.d, ...describe(key) }; }); d.m = d.tasks.reduce((s, t) => s + t.m, 0); }
  const weeks = []; days.forEach((d, x) => { const w = Math.floor(x / 7); (weeks[w] = weeks[w] || { i: w, days: [] }).days.push(d); });
  const all = days.flatMap(d => d.tasks); cache = { k, v: { days, weeks, all, n, out, skip, pace: Math.round(all.reduce((s, t) => s + t.m, 0) / n), tight: need > room * 1.25 } };
  return cache.v;
}
export const hookPlan = () => { DB.planTasks = () => plan().all; };
