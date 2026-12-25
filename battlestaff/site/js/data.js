// Loads the study content once and builds lookups.
export const DB = {};
const FILES = ['lessons', 'questions', 'cards', 'written', 'drills', 'units', 'overlays', 'library'];
const by = (a, k = 'id') => Object.fromEntries(a.map(x => [x[k], x]));
// Safari can fail every request for a moment after a fast reload, so ask three times before giving up.
async function get(f) {
  for (let turn = 1; ; turn++) try {
    const r = await fetch(`data/${f}.json`, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`${f} ${r.status}`);
    return await r.json();
  } catch (e) { if (turn === 3) throw e; await new Promise(go => setTimeout(go, 300 * turn)); }
}
export async function loadData(onStep) {
  let n = 0;
  await Promise.all(FILES.map(async f => { DB[f] = await get(f); onStep?.(++n, FILES.length); }));
  DB.L = by(DB.lessons); DB.Q = by(DB.questions); DB.C = by(DB.cards); DB.W = by(DB.written); DB.G = DB.G || {}; DB.M = DB.M || {}; DB.U = by(DB.units); DB.equip = DB.units.filter(u => u.g); DB.units = DB.units.filter(u => !u.g); DB.O = by(DB.overlays);
  DB.gName = Object.fromEntries(DB.drills.graphics.map(g => [g[0], g[1]])); DB.gClue = Object.fromEntries(DB.drills.graphics.map(g => [g[0], g[2]])); DB.gMean = Object.fromEntries(DB.drills.graphics.map(g => [g[0], g[3]]));
  DB.sort = Object.fromEntries(DB.drills.sorter.map(s => [s[0], s])); DB.seq = Object.fromEntries(DB.drills.sequences.map(s => [s[0], s])); DB.annex = Object.fromEntries(DB.drills.annexes.map(a => [a[0], a])); DB.build = Object.fromEntries(DB.drills.builds.map(b => [b[0], b])); DB.prod = Object.fromEntries(DB.drills.mdmp.map(m => [m[0], m]));
  for (const l of DB.lessons) { l.qs = DB.questions.filter(q => q.l === l.id).map(q => q.id); l.cs = DB.cards.filter(c => c.l === l.id).map(c => c.id); l.ws = DB.written.filter(w => w.l === l.id).map(w => w.id); }
  return DB;
}
// Pictures are a third of the content and no first screen needs them, so they load after it.
let pics = null;
export function loadPictures() { return pics || (pics = Promise.all([get('graphics'), get('models')]).then(([g, m]) => { DB.G = by(g); DB.M = m; return true; }, e => { pics = null; throw e; })); }
// Short forms used in a text, from the glossary. right and opts: the answer and choices of a question, so the list never gives it away.
const rx = {}, has = (g, t) => (rx[g[0]] = rx[g[0]] || new RegExp('(^|[^A-Za-z0-9])' + g[0].replace(/[^\w ]/g, '\\$&') + 's?([^A-Za-z0-9]|$)', /[a-z]{2}/.test(g[0]) ? 'i' : '')).test(t);
const big = t => new Set(t.toLowerCase().match(/[a-z]{4,}/g) || []);
export function termsIn(text, right = '', opts = '') {
  const all = DB.library.glossary; if (!right) { const a = all.filter(g => has(g, text)); return all.filter(g => a.includes(g) || a.some(x => has(g, x[2]))); }   // and the short forms those meanings use
  const want = big(right), low = right.toLowerCase(), gives = g => { const m = (g[1] + ' ' + g[2]).toLowerCase(), w = big(m); return low.includes(g[1].toLowerCase()) || m.includes(low) || (want.size > 0 && [...want].filter(x => w.has(x)).length / want.size > .34); };
  const a = all.filter(g => has(g, text) && !gives(g)), b = all.filter(g => has(g, opts) && !has(g, text));
  return [...a, ...(b.some(g => has(g, right) || gives(g)) ? [] : b)];
}
export const EVENTS = {
  sar: { n: 'Short answer response', s: 'SAR', d: 'A few sentences per question. Define the term, explain it, give an example.' },
  sae: { n: 'Short answer essay', s: 'SAE', d: 'A longer argument with a thesis, doctrine and a tactical example.' },
  go: { n: 'Graphics and overlays', s: 'G&O', d: 'Draw and label an operations overlay by hand from an order.' },
  coa: { n: 'COA sketch', s: 'COA', d: 'Draw a course of action and write the statement that goes with it.' },
  poa: { n: 'Plans, orders and attachments', s: 'PO&A', d: 'Write parts of an order and its annexes in the right format.' },
};
// Risk matrix, severity by probability.
export const RISK = { sev: ['Catastrophic', 'Critical', 'Moderate', 'Negligible'], prob: ['Frequent', 'Likely', 'Occasional', 'Seldom', 'Unlikely'], m: [['EH', 'EH', 'H', 'H', 'M'], ['EH', 'H', 'H', 'M', 'L'], ['H', 'M', 'M', 'L', 'L'], ['M', 'L', 'L', 'L', 'L']], n: { EH: 'Extremely high', H: 'High', M: 'Medium', L: 'Low' } };
