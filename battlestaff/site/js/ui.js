// Small helpers shared by every view.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// A new report on the public GitHub page, with the question named so it can be found.
export const issue = (id, stem = '') => 'https://github.com/Rabinnapit/51C/issues/new?title=' + encodeURIComponent('Battle Staff Prep: ' + (id ? 'question ' + id : 'problem')) + '&body=' + encodeURIComponent((id ? `Question ${id}: ${stem}\n\n` : '') + 'What is wrong:\n\n\nWhat it should say, and the source (FM, paragraph):\n\n\nPlease leave out names, unit plans, CUI and real test questions.');
export const pc = x => Math.round((x || 0) * 100);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const plural = (n, w, p) => `${n} ${n === 1 ? w : p || w + 's'}`;

// Dates are local calendar days written as YYYY-MM-DD.
export const dayStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return dayStr(d); };
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
export const niceDay = (s, o = { day: 'numeric', month: 'short' }) => toDate(s).toLocaleDateString('en-US', o);
export const clock = sec => { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const dtg = d => String(d.getDate()).padStart(2, '0') + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0') + MON[d.getMonth()] + String(d.getFullYear()).slice(2);

// Seeded shuffle, so a question keeps its option order while a session is open.
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function shuffle(list, r = Math.random) { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// Status uses the four standard identities, so the app drills the frames every time it is opened.
export const STATUS = { unknown: 'Not started', hostile: 'Weak', neutral: 'In progress', friend: 'Secured' };
const SHAPE = {
  friend: '<rect x="4" y="9" width="64" height="38"/>',
  hostile: '<path d="M36 0L71 28L36 56L1 28Z"/>',
  neutral: '<rect x="13" y="5" width="46" height="46"/>',
  unknown: '<path d="M22 14C22-5 50-5 50 14C70 14 70 42 50 42C50 61 22 61 22 42C2 42 2 14 22 14Z"/>',
};
export const frame = (status, text = '', cls = '') => `<svg class="fr fr-${status} ${cls}" viewBox="0 -1 72 58" aria-hidden="true">${SHAPE[status]}${text ? `<text x="36" y="33.5" text-anchor="middle">${esc(text)}</text>` : ''}</svg>`;

const P = {
  home: 'M5 21V4M5 5h12l-3 4 3 4H5', plan: 'M4 5h16v15H4zM4 10h16M9 10v10M14.5 10v10M8 3v4M16 3v4', course: 'M4 5h16v15H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4', learn: 'M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14',
  cards: 'M4 8h12v12H4zM8 8V4h12v12h-4', practice: 'M4 6l2 2 3-4M4 13l2 2 3-4M4 20l2 2 3-4M12 6h8M12 13h8M12 20h8', events: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4', labs: 'M3 7h18v10H3zM3 7l18 10M21 7L3 17M9 3v3M12 3v3M15 3v3',
  progress: 'M4 20V10M10 20V4M16 20v-7M22 20H2', library: 'M4 4h4v16H4zM10 4h4v16h-4zM16.5 4.6l3.8-1 3.9 15.4-3.9 1z', setup: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', more: 'M5 12h.01M12 12h.01M19 12h.01',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L21 21', close: 'M5 5l14 14M19 5L5 19', check: 'M4 12.5l5 5L20 6', x: 'M6 6l12 12M18 6L6 18', next: 'M9 5l7 7-7 7', back: 'M15 5l-7 7 7 7', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2',
};
export const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;

export function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 3200);
}
export const bar = (v, cls = '') => `<span class="bar ${cls}"><i style="width:${pc(clamp(v, 0, 1))}%"></i></span>`;
export const table = (head, rows, cls = 'stack') => `<div class="scroll"><table class="${cls}"><thead><tr>${head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td data-l="${esc(head[i])}">${c && c.html !== undefined ? c.html : esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
// A table that scrolls sideways must be reachable by keyboard. One that fits should not add a tab stop.
export function fitScroll() { $$('#view .scroll').forEach(e => { const on = e.scrollWidth > e.clientWidth + 1; if (on) { e.tabIndex = 0; e.setAttribute('role', 'region'); e.setAttribute('aria-label', 'Table, scrolls sideways'); } else { e.removeAttribute('tabindex'); e.removeAttribute('role'); e.removeAttribute('aria-label'); } }); }
export const drawing = (g, cls = '') => `<svg class="gfx ${cls}" viewBox="${g.b}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Tactical graphic">${g.s}</svg>`;

// In-page confirm, because the viewer blocks the browser's own dialogs.
export function ask(title, body, yes = 'Yes', no = 'Cancel') {
  return new Promise(res => {
    const d = $('#dialog');
    d.innerHTML = `<h2 id="dlg-t">${esc(title)}</h2><p>${esc(body)}</p><div class="row end"><button class="btn ghost" value="n" id="dlg-no">${esc(no)}</button><button class="btn" value="y" id="dlg-yes">${esc(yes)}</button></div>`;
    const done = v => { d.close(); res(v); };
    $('#dlg-no').onclick = () => done(false); $('#dlg-yes').onclick = () => done(true);
    d.oncancel = e => { e.preventDefault(); done(false); };
    d.showModal(); $('#dlg-yes').focus();
  });
}
