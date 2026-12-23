// A class file holds one class's schedule, due dates and paperwork. It is never part of the public site: the reader adds it
// in Setup and it stays in this browser. A private copy of the page can carry one with <meta name="class-file" content="data/class.json">.
import { DB } from './data.js';
import { S } from './state.js';
import { $, esc, bar, table, toDate, dayStr, niceDay } from './ui.js';

const KEY = 'bsprep.class', text = x => typeof x === 'string', list = x => x === undefined || (Array.isArray(x) && x.every(text));
export function good(x) {
  return !!x && x.kind === 'bsprep-class' && text(x.label) && Array.isArray(x.days) && x.days.length > 0 && x.days.length < 200
    && x.days.every((d, i) => d.n === i + 1 && text(d.title) && Array.isArray(d.blocks) && d.blocks.every(b => Array.isArray(b) && text(b[0])) && list(d.open) && list(d.due) && list(d.test) && list(d.prep))
    && (x.ready === undefined || (Array.isArray(x.ready) && x.ready.every(r => Array.isArray(r) && r.length === 3 && r.every(text) && /^[\w-]+$/.test(r[0]))));
}
const mine = { get() { try { const x = JSON.parse(localStorage.getItem(KEY)); return good(x) ? x : null; } catch { return null; } } };
export const saveClass = x => { try { if (x) localStorage.setItem(KEY, JSON.stringify(x)); else localStorage.removeItem(KEY); return true; } catch { return false; } };
export async function loadClass() {
  DB.klass = mine.get(); DB.klassMine = !!DB.klass; const at = document.querySelector('meta[name="class-file"]')?.content;
  if (!DB.klass && at) try { const r = await fetch(at, { cache: 'no-cache' }), x = r.ok ? await r.json() : null; if (good(x)) DB.klass = x; } catch { /* the page works without it */ }
}
// Class days are weekdays counted from the start date. A holiday moves them, so the page says "about".
export function dayDate(n) { const d = toDate(S.cfg.start), off = () => d.getDay() % 6 === 0; while (off()) d.setDate(d.getDate() + 1); for (let k = 1; k < n;) { d.setDate(d.getDate() + 1); if (!off()) k++; } return dayStr(d); }
export const classToday = () => S.cfg.set && DB.klass ? DB.klass.days.find(d => dayDate(d.n) === dayStr()) || null : null;
const hrs = h => h >= 1 ? `${h} h` : `${Math.round(h * 60)} min`;
const tags = d => `${(d.test || []).length ? '<span class="tag no">Graded</span>' : ''}${(d.due || []).length ? '<span class="tag no">Due</span>' : ''}${(d.open || []).length ? '<span class="tag">Opens</span>' : ''}`;
const alerts = d => [...(d.test || []), ...(d.due || [])].map(x => `<p class="warn">${esc(x)}</p>`).join('') + (d.open || []).map(x => `<p>${esc(x)}</p>`).join('');
export const todayCard = d => `<section class="note"><strong>Day ${d.n}: ${esc(d.title)}</strong>${alerts(d)}<p><a href="#course-${d.n}">Open today's plan</a></p></section>`;
export const howItRan = e => DB.klass?.events?.[e] ? `<section class="note"><strong>How it ran in ${esc(DB.klass.label)}</strong><p>${esc(DB.klass.events[e])}</p></section>` : '';

export function courseView(root, open) {
  const k = DB.klass;
  if (!k) { root.innerHTML = '<h1 tabindex="-1">Course days</h1><p class="lead">Add a class file in Setup to see each class day, what is due, and what to read the night before.</p><a class="btn" href="#setup">Go to Setup</a>'; return; }
  const now = classToday()?.n, cur = open || now || 0, when = d => S.cfg.set ? `<span class="mute small">about ${niceDay(dayDate(d.n), { weekday: 'short', day: 'numeric', month: 'short' })}</span>` : '', graded = k.days.flatMap(d => [...(d.test || []), ...(d.due || []), ...(d.open || [])].map(x => [`Day ${d.n}`, x])), top = Math.max(1, ...(k.hours || []).map(h => +h[1] || 0));
  root.innerHTML = `<h1 tabindex="-1">Course days</h1><p class="lead">${esc(k.label)}${k.when ? ', ' + esc(k.when) : ''}. ${k.days.length} class days.</p>${k.status ? `<section class="note"><strong>From an earlier class</strong><p>${esc(k.status)}</p></section>` : ''}
    <h2>What is graded, and when</h2>${table(['Day', 'What'], graded, 'dt')}
    ${k.hours ? `<h2>Where the hours go</h2><ul class="list hours">${k.hours.map(h => `<li class="line"><span class="grow"><strong>${esc(h[0])}</strong></span>${bar(h[1] / top)}<span class="num">${esc(h[1])} h</span></li>`).join('')}</ul>` : ''}
    <h2>Day by day</h2>${k.days.map(d => `<details class="cday ${d.n === now ? 'today' : ''}" id="day-${d.n}" ${d.n === cur ? 'open' : ''}><summary><b>Day ${d.n}</b><span class="grow">${esc(d.title)}</span>${tags(d)}</summary><div>${when(d)}
      ${alerts(d)}
      <ul class="blocks">${d.blocks.map(b => `<li><span class="grow">${DB.L[b[2]] ? `<a href="#learn-${b[2]}">${esc(b[0])}</a>` : esc(b[0])}</span>${b[1] ? `<span class="num mute">${hrs(+b[1])}</span>` : ''}</li>`).join('')}</ul>
      ${d.brief ? `<p><b>Student brief that morning:</b> ${esc(d.brief)}</p>` : ''}${(d.prep || []).length ? `<p><b>The night before</b></p><ul class="traps ok">${d.prep.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div></details>`).join('')}
    ${(k.notes || []).length ? `<h2>Good to know</h2><dl class="points">${k.notes.map(n => `<div><dt>${esc(n[0])}</dt><dd>${esc(n[1])}</dd></div>`).join('')}</dl>` : ''}`;
  if (cur) requestAnimationFrame(() => $('#day-' + cur, root)?.scrollIntoView({ block: 'start' }));
}
