// A class file holds one class's schedule, due dates and paperwork. It is never part of the public site: the reader adds it
// in Setup and it stays in this browser. A private copy of the page can carry one with <meta name="class-file" content="data/class.json">.
import { DB } from './data.js';
import { S } from './state.js';
import { $, esc, bar, table, toDate, dayStr, niceDay, plural } from './ui.js';

const KEY = 'bsprep.class', text = x => typeof x === 'string', list = x => x === undefined || (Array.isArray(x) && x.every(text));
const rows = (a, n) => a === undefined || (Array.isArray(a) && a.every(r => Array.isArray(r) && r.length === n && r.every(text)));
const sheet = x => !!x && text(x.c) && text(x.t) && text(x.goal) && Array.isArray(x.l) && x.l.every(text) && Array.isArray(x.read) && rows(x.read, 2);
export function good(x) {
  return !!x && x.kind === 'bsprep-class' && text(x.label) && Array.isArray(x.days) && x.days.length > 0 && x.days.length < 200
    && x.days.every((d, i) => d.n === i + 1 && text(d.title) && Array.isArray(d.blocks) && d.blocks.every(b => Array.isArray(b) && text(b[0])) && list(d.open) && list(d.due) && list(d.test) && list(d.prep))
    && (x.sheets === undefined || (Array.isArray(x.sheets) && x.sheets.every(sheet))) && rows(x.editions, 3)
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
// A block names one lesson, or a list of them when the class covered several at once.
const topic = b => { const a = [].concat(b[2] || []).filter(id => DB.L[id]), link = (id, t) => `<a href="#learn-${id}">${esc(t)}</a>`; return a.length > 1 ? `${esc(b[0])}: ${a.map(id => link(id, DB.L[id].short)).join(', ')}` : a.length ? link(a[0], b[0]) : esc(b[0]); };
const alerts = d => [...(d.test || []), ...(d.due || [])].map(x => `<p class="warn">${esc(x)}</p>`).join('') + (d.open || []).map(x => `<p>${esc(x)}</p>`).join('');
export const todayCard = d => `<section class="note"><strong>Day ${d.n}: ${esc(d.title)}</strong>${alerts(d)}<p><a href="#course-${d.n}">Open today's plan</a></p></section>`;
// One course lesson: what it asks for and what to read. Shown on the matching lesson page and on Course days.
const whole = t => esc(t).replace(/\b(?:\d{1,2}|[A-E])-\d{1,3}\b/g, '<span class="nb">$&</span>');   // keeps 5-18 on one line
const sheetRow = (x, links) => `<details class="cday"><summary><b>${esc(x.c)}</b><span class="grow">${esc(x.t)}</span>${+x.h ? `<span class="num mute">${hrs(+x.h)}</span>` : ''}</summary><div><p>${esc(x.goal)}</p>${x.read.length ? `<p><b>Read before class</b>${+x.p ? ` (${plural(+x.p, 'page')}${+x.m ? `, about ${+x.m} min` : ''})` : ''}</p><ul class="reads">${x.read.map(r => `<li><b>${esc(r[0])}:</b> ${whole(r[1])}</li>`).join('')}</ul>` : ''}${x.hand ? `<p><b>Handouts:</b> ${esc(x.hand)}</p>` : ''}${x.note ? `<p class="tip">${esc(x.note)}</p>` : ''}${links ? `<p>${x.l.filter(id => DB.L[id]).map(id => `<a href="#learn-${id}">${esc(DB.L[id].title)}</a>`).join('<br>')}</p>` : ''}</div></details>`;
export const inCourse = id => { const a = (DB.klass?.sheets || []).filter(x => x.l.includes(id)); return a.length ? `<h2>In your course</h2>${a.map(x => sheetRow(x)).join('')}` : ''; };
export const howItRan = e => DB.klass?.events?.[e] ? `<section class="note"><strong>How it ran in ${esc(DB.klass.label)}</strong><p>${esc(DB.klass.events[e])}</p></section>` : '';

export function courseView(root, open) {
  const k = DB.klass;
  if (!k) { root.innerHTML = '<h1 tabindex="-1">Course days</h1><p class="lead">Add a class file in Setup to see each class day, what is due, and what to read the night before.</p><a class="btn" href="#setup">Go to Setup</a>'; return; }
  const sum = f => (k.sheets || []).reduce((s, x) => s + (+x[f] || 0), 0), now = classToday()?.n, cur = open || now || 0, when = d => S.cfg.set ? `<span class="mute small">about ${niceDay(dayDate(d.n), { weekday: 'short', day: 'numeric', month: 'short' })}</span>` : '', graded = k.days.flatMap(d => [...(d.test || []), ...(d.due || []), ...(d.open || [])].map(x => [`Day ${d.n}`, x])), top = Math.max(1, ...(k.hours || []).map(h => +h[1] || 0));
  root.innerHTML = `<h1 tabindex="-1">Course days</h1><p class="lead">${esc(k.label)}${k.when ? ', ' + esc(k.when) : ''}. ${k.days.length} class days.</p>${k.status ? `<section class="note"><strong>From an earlier class</strong><p>${esc(k.status)}</p></section>` : ''}
    <h2>What is graded, and when</h2>${table(['Day', 'What'], graded, 'dt')}
    ${k.hours ? `<h2>Where the hours go</h2><ul class="list hours">${k.hours.map(h => `<li class="line"><span class="grow"><strong>${esc(h[0])}</strong></span>${bar(h[1] / top)}<span class="num">${esc(h[1])} h</span></li>`).join('')}</ul>` : ''}
    ${(k.sheets || []).length ? `<h2>Lessons and reading</h2><p>${plural(k.sheets.length, 'lesson')}, about ${Math.round(sum('p'))} pages and ${Math.max(1, Math.round(sum('m') / 60))} ${Math.round(sum('m') / 60) > 1 ? 'hours' : 'hour'} of reading by the school's own estimate.</p>${k.sheetsFrom ? `<p class="mute small">${esc(k.sheetsFrom)}</p>` : ''}${k.sheets.map(x => sheetRow(x, 1)).join('')}` : ''}
    ${(k.editions || []).length ? `<h2>Editions: cited and current</h2>${table(['Publication', 'The sheets cite', 'Current'], k.editions)}` : ''}
    <h2>Day by day</h2>${k.days.map(d => `<details class="cday ${d.n === now ? 'today' : ''}" id="day-${d.n}" ${d.n === cur ? 'open' : ''}><summary><b>Day ${d.n}</b><span class="grow">${esc(d.title)}</span>${tags(d)}</summary><div>${when(d)}
      ${alerts(d)}
      <ul class="blocks">${d.blocks.map(b => `<li><span class="grow">${topic(b)}</span>${b[1] ? `<span class="num mute">${hrs(+b[1])}</span>` : ''}</li>`).join('')}</ul>
      ${d.brief ? `<p><b>Student brief that morning:</b> ${esc(d.brief)}</p>` : ''}${(d.prep || []).length ? `<p><b>The night before</b></p><ul class="traps ok">${d.prep.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div></details>`).join('')}
    ${(k.notes || []).length ? `<h2>Good to know</h2><dl class="points">${k.notes.map(n => `<div><dt>${esc(n[0])}</dt><dd>${esc(n[1])}</dd></div>`).join('')}</dl>` : ''}`;
  if (cur) requestAnimationFrame(() => $('#day-' + cur, root)?.scrollIntoView({ block: 'start' }));
}
