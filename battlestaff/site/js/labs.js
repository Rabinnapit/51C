// Drills and planning tools.
import { DB, RISK } from './data.js';
import { S, save, note, drillScore, finishTask, count } from './state.js';
import { $, $$, esc, icon, pc, bar, drawing, table, dtg, toast, shuffle, plural } from './ui.js';
import { startQuiz, pick, kindOf } from './practice.js';

const card = (h, t, d, score, btn) => `<li class="tile"><div class="grow"><h2>${esc(t)}</h2><p class="mute">${esc(d)}</p></div>${score === null ? '' : `<div class="meter">${bar(score)}<span class="num">${pc(score)}%</span></div>`}${btn || `<a class="btn ghost" href="${h}">Open</a>`}</li>`;
export function labsView(root) {
  root.innerHTML = `<h1 tabindex="-1">Labs</h1><p class="lead">Short drills for skills you use with your hands, plus tools you can use in class.</p><h2 class="sub">Drills</h2><ul class="tiles">
    ${card('#symbols', 'Graphics and symbols', `Name ${DB.drills.graphics.length} graphics, ${DB.units.length} unit symbols and ${DB.equip.length} equipment, installation and activity symbols.`, drillScore('gfx') * .65 + drillScore('unit') * .35)}
    ${card('#builder', 'Symbol builder', 'Read a description, then build the unit symbol.', drillScore('build'))}
    ${card('#orders', 'Orders lab', 'Sort lines into the five paragraphs and match annexes.', drillScore('sort') * .6 + drillScore('annex') * .4)}
    ${card('#sequences', 'Process lab', 'Know what goes into and out of each MDMP step, and put steps in order.', drillScore('mdmp') * .6 + drillScore('seq') * .4)}
    ${card('#risk', 'Risk matrix', 'Know all 20 cells without looking.', drillScore('risk'))}</ul>
    <h2 class="sub">Tools</h2><ul class="tiles">${card('#clock', 'Planning timeline', 'Turn two date-time groups into a one-third, two-thirds timeline.', null)}${card('#matrix', 'Decision matrix', 'Weight criteria, score COAs, and see if the answer is stable.', null)}</ul>`;
}
export function symbolsView(root) {
  const g = DB.drills.graphics, seen = k => S.items[k]; const cell = (id, n, clue, d, cls, k) => `<li class="${seen(k) ? (S.items[k].l ? 'ok' : 'no') : ''}"><div class="art sm">${drawing(d, cls)}</div><strong>${esc(n)}</strong><span class="mute small">${esc(clue)}</span></li>`;
  root.innerHTML = `<p class="crumb"><a href="#labs">Labs</a></p><h1 tabindex="-1">Graphics and symbols</h1><p class="lead">Drill first, then study what you missed. Missed and new items come up first.</p>
    <div class="row"><button class="btn" id="d-gfx">Drill graphics</button><button class="btn ghost" id="d-unit">Drill unit symbols</button><button class="btn ghost" id="d-eq">Drill equipment and places</button><a class="btn ghost" href="#builder">Build symbols</a></div>
    <div class="row between tools"><label class="search">${icon('search')}<input type="search" id="g-find" placeholder="Filter by name, such as fix or axis"></label></div>
    ${[['Tactical graphics', x => !['obst', 'post'].includes(kindOf(x[0]))], ['Obstacles and outposts', x => ['obst', 'post'].includes(kindOf(x[0]))]].map(([t, f], i) => `<h2>${t}</h2><ul class="gallery" id="gal${i || ''}">${g.filter(f).map(x => cell(x[0], x[1], x[2], DB.G[x[0]], '', 'g_' + x[0])).join('')}</ul>`).join('')}
    ${[['Unit symbols', DB.units], ['Equipment', DB.equip.filter(u => u.g === 'eq')], ['Installations', DB.equip.filter(u => u.g === 'in')], ['Activities', DB.equip.filter(u => u.g === 'ac')]].map(([t, a], i) => `<h2>${t}</h2><ul class="gallery" id="gal${i + 2}">${a.map(u => cell(u.id, u.n, u.c, u, 'unit', 'u_' + u.id)).join('')}</ul>`).join('')}`;
  $('#d-gfx', root).onclick = () => startQuiz('Tactical graphics', pick.gfx(12), { task: 'S:gfx', back: '#symbols' }); $('#d-unit', root).onclick = () => startQuiz('Unit symbols', pick.unit(12), { task: 'S:unit', back: '#symbols' }); $('#d-eq', root).onclick = () => startQuiz('Equipment and places', pick.eq(12), { task: 'S:eq', back: '#symbols' });
  $('#g-find', root).oninput = e => { const q = e.target.value.trim().toLowerCase(); $$('.gallery li', root).forEach(l => l.hidden = q && !l.textContent.toLowerCase().includes(q)); };
}
export function ordersView(root) {
  root.innerHTML = `<p class="crumb"><a href="#labs">Labs</a></p><h1 tabindex="-1">Orders lab</h1><p class="lead">PO&amp;A rewards information in the right place. Drill until it is automatic.</p>
    <ul class="tiles">${card('', 'Paragraph sorter', '12 lines from an order. Pick the paragraph.', drillScore('sort'), '<button class="btn" id="d-sort">Start</button>')}${card('', 'Annex match', '12 annexes, letter to title and back.', drillScore('annex'), '<button class="btn" id="d-annex">Start</button>')}</ul>
    <h2>Annex table</h2><p class="mute">Leads shown are the usual battalion and brigade owners.</p>${table(['Annex', 'Title', 'Lead', 'What goes in it'], DB.drills.annexes)}`;
  $('#d-sort', root).onclick = () => startQuiz('Paragraph sorter', pick.sort(12), { task: 'S:sort', back: '#orders' }); $('#d-annex', root).onclick = () => startQuiz('Annex match', pick.annex(12), { task: 'S:annex', back: '#orders' });
}
export function sequencesView(root) {
  root.innerHTML = `<p class="crumb"><a href="#labs">Labs</a></p><h1 tabindex="-1">Process lab</h1><p class="lead">Know what each step takes in, what it hands on, and what comes next.</p>
    <ul class="tiles">${card('', 'MDMP products', '12 products. Pick the step that makes or needs each one.', drillScore('mdmp'), '<button class="btn" id="d-mdmp">Start</button>')}${card('', 'Steps in order', 'A mixed set of 6. Tap the steps into place.', drillScore('seq'), '<button class="btn" id="mix">Start</button>')}</ul><p><a href="#learn-pln">See both MDMP tables</a></p><h2>One process at a time</h2>
    <ul class="list">${DB.drills.sequences.map(s => `<li><button class="line" data-s="${s[0]}" id="${s[0]}"><span class="grow"><strong>${esc(s[2])}</strong><span class="mute small">${plural(s[3].length, 'step')}</span></span><span class="tag ${S.items[s[0]] ? (S.items[s[0]].l ? 'ok' : 'no') : ''}">${S.items[s[0]] ? (S.items[s[0]].l ? 'Correct last time' : 'Missed last time') : 'Not tried'}</span></button></li>`).join('')}</ul>`;
  $('#d-mdmp', root).onclick = () => startQuiz('MDMP products', pick.mdmp(12), { task: 'S:mdmp', back: '#sequences' }); $('#mix', root).onclick = () => startQuiz('Process order', pick.seq(), { task: 'S:seq', back: '#sequences' }); $$('[data-s]', root).forEach(b => b.onclick = () => startQuiz(DB.seq[b.dataset.s][2], [{ t: 'seq', id: b.dataset.s }], { back: '#sequences' }));
}
export function riskView(root) {
  root.innerHTML = `<p class="crumb"><a href="#labs">Labs</a></p><h1 tabindex="-1">Risk matrix</h1><p class="lead">Tap a cell to check yourself, or run the drill.</p><div class="row"><button class="btn" id="d-risk">Start 10-cell drill</button><button class="btn ghost" id="hide">Show all</button></div>
    <div class="scroll"><table class="rm"><thead><tr><th scope="col">Severity</th>${RISK.prob.map(p => `<th scope="col">${p}</th>`).join('')}</tr></thead><tbody>${RISK.sev.map((s, i) => `<tr><th scope="row">${s}</th>${RISK.m[i].map((v, j) => `<td><button class="cell" data-v="${v}" id="rm-${i}${j}" aria-label="${s}, ${RISK.prob[j]}: tap to reveal">?</button></td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="mute">EH extremely high, H high, M medium, L low.</p>`;
  const show = (b, on) => { b.textContent = on ? b.dataset.v : '?'; b.className = 'cell' + (on ? ' ' + b.dataset.v.toLowerCase() : ''); }; let all = false;
  $$('.cell', root).forEach(b => b.onclick = () => show(b, b.textContent === '?')); $('#hide', root).onclick = e => { all = !all; $$('.cell', root).forEach(b => show(b, all)); e.target.textContent = all ? 'Hide all' : 'Show all'; };
  $('#d-risk', root).onclick = () => startQuiz('Risk matrix', pick.risk(10), { back: '#risk' });
}

// ---- symbol builder
let lib = null;
const loadLib = () => lib || (lib = new Promise((ok, bad) => { if (window.ms) return ok(window.ms); const s = document.createElement('script'); s.src = 'vendor/milsymbol.js'; s.onload = () => window.ms ? ok(window.ms) : bad(new Error('ms')); s.onerror = () => { lib = null; bad(new Error('load')); }; document.head.append(s); }));
const IDENT = [[3, 'Friendly'], [6, 'Hostile'], [4, 'Neutral'], [1, 'Unknown']];
const ECH = [['00', 'None'], ['12', 'Squad'], ['13', 'Section'], ['14', 'Platoon'], ['15', 'Company'], ['16', 'Battalion'], ['17', 'Regiment or group'], ['18', 'Brigade'], ['21', 'Division'], ['22', 'Corps']];
const code = b => `130${b.a}10${b.pl ? 1 : 0}${b.hq ? (b.tf ? 6 : 2) : b.tf ? 4 : 0}${b.s || '00'}${DB.U[b.e].e}${DB.U[b.e].m || '0000'}`;
const draw = (ms, b, size = 74) => new ms.Symbol(code(b), { size, infoColor: 'currentColor', outlineWidth: 0, uniqueDesignation: b.t || '', higherFormation: b.m || '', reinforcedReduced: b.rr || '' }).asSVG();
export const bstate = { a: 3, e: 'inf', s: '16', hq: 0, tf: 0, pl: 0, rr: '', t: '', m: '', task: null, shown: false };
export function builderView(root) {
  const b = bstate, sel = (id, l, opts, v) => `<label class="field" for="${id}">${l}<select id="${id}">${opts.map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`, chk = (id, l, v) => `<label class="tick" for="${id}"><input type="checkbox" id="${id}" ${v ? 'checked' : ''}>${l}</label>`;
  const task = b.task ? DB.build[b.task] : null;
  root.innerHTML = `<p class="crumb"><a href="#labs">Labs</a></p><h1 tabindex="-1">Symbol builder</h1>
    <section class="hero-card build-task">${task ? `<div class="grow"><span class="mute small">Build this</span><p class="ask">${esc(task[1])}</p></div><button class="btn" id="b-check">Check</button><button class="btn ghost" id="b-next">Skip</button>` : `<div class="grow"><p class="ask">Try a challenge: read the description, set the controls, then check.</p></div><button class="btn" id="b-next">Give me one</button>`}</section><div id="b-fb" aria-live="polite"></div>
    <div class="two"><div class="stage" id="stage"><p class="mute">Loading the symbol library</p></div><form class="form" id="bf" onsubmit="return false">${sel('b-a', 'Identity (frame)', IDENT, b.a)}${sel('b-e', 'Unit type (icon)', DB.units.map(u => [u.id, u.n]), b.e)}${sel('b-s', 'Echelon (mark on top)', ECH, b.s)}
      <div class="row">${chk('b-hq', 'Headquarters', b.hq)}${chk('b-tf', 'Task force', b.tf)}${chk('b-pl', 'Planned or suspected', b.pl)}</div>${sel('b-rr', 'Strength', [['', 'As organized'], ['+', 'Reinforced (+)'], ['-', 'Reduced (-)'], ['±', 'Reinforced and reduced (±)']], b.rr)}
      <div class="pair"><label class="field" for="b-t">Unit (lower left)<input id="b-t" maxlength="8" value="${esc(b.t)}" autocomplete="off"></label><label class="field" for="b-m">Higher (lower right)<input id="b-m" maxlength="8" value="${esc(b.m)}" autocomplete="off"></label></div></form></div>`;
  const paint = () => loadLib().then(ms => { const st = $('#stage', root); if (st?.isConnected) st.innerHTML = draw(ms, b); }).catch(() => { const st = $('#stage', root); if (st) st.innerHTML = '<p class="warn">The symbol library did not load. Check your connection and open this page again.</p>'; });
  $('#bf', root).oninput = () => { b.a = +$('#b-a', root).value; b.e = $('#b-e', root).value; b.s = $('#b-s', root).value; b.hq = $('#b-hq', root).checked ? 1 : 0; b.tf = $('#b-tf', root).checked ? 1 : 0; b.pl = $('#b-pl', root).checked ? 1 : 0; b.rr = $('#b-rr', root).value; b.t = $('#b-t', root).value; b.m = $('#b-m', root).value; paint(); }; paint();
  $('#b-next', root).onclick = () => { const pool = DB.drills.builds.map(x => x[0]).filter(x => x !== b.task), fresh = pool.filter(x => !S.items['b_' + x]?.l); b.task = shuffle(fresh.length ? fresh : pool)[0]; Object.assign(b, { a: 3, e: 'inf', s: '00', hq: 0, tf: 0, pl: 0, rr: '', t: '', m: '' }); builderView(root); };
  if ($('#b-check', root)) $('#b-check', root).onclick = async () => {
    const w = task[2], norm = x => String(x || '').trim().toLowerCase().replace(/\s+/g, ' '), miss = [];
    if (b.a !== w.a) miss.push('identity'); if (b.e !== w.e) miss.push('unit type'); if (b.s !== w.s) miss.push('echelon'); if (!!b.hq !== !!w.hq) miss.push('headquarters staff'); if (!!b.tf !== !!w.tf) miss.push('task force bracket'); if (!!b.pl !== !!w.pl) miss.push('dashed frame'); if ((b.rr || '') !== (w.rr || '')) miss.push('strength mark'); if (norm(b.t) !== norm(w.t)) miss.push('unit designation'); if (norm(b.m) !== norm(w.m)) miss.push('higher headquarters');
    note('b_' + task[0], !miss.length); if (!miss.length) { b.wins = (b.wins || 0) + 1; if (b.wins % 5 === 0) finishTask('S:build'); } save(); const fb = $('#b-fb', root);
    if (!miss.length) { fb.innerHTML = '<div class="fb good"><strong>Correct</strong><p>Now draw it once by hand.</p></div>'; $('#b-next', root).textContent = 'Next'; return; }
    const ms = await loadLib().catch(() => null); fb.innerHTML = `<div class="fb bad"><strong>Check: ${esc(miss.join(', '))}</strong>${ms ? `<div class="stage sm">${draw(ms, w, 46)}</div><p class="mute small">This is the target symbol.</p>` : ''}</div>`;
  };
}

// ---- planning timeline
export const plan0 = { a: '2027-02-10T17:00', b: '2027-02-12T05:00', f: '33' };
export function timeline(a, b, share) {
  const t0 = new Date(a), t1 = new Date(b), H = (t1 - t0) / 36e5; if (!(H > 0)) return null;
  const hq = H * share, at = h => new Date(t0.getTime() + h * 36e5), round = d => { const m = 15 * 6e4; return new Date(Math.round(d / m) * m); };
  const rest = H - hq, r = (h, what, who) => ({ d: round(at(h)), what, who });
  return { H, hq, rest, rows: [r(0, 'Order received. Alert the staff', 'XO'), r(Math.min(1, hq * .1), 'WARNORD 1 out', 'S-3'), r(hq * .3, 'Mission analysis brief, then WARNORD 2', 'Staff'), r(hq * .5, 'COA brief', 'S-3'), r(hq * .8, 'War game, comparison and decision done. WARNORD 3', 'XO'), r(hq, 'OPORD issued, confirmation briefs', 'Commander'), r(hq + rest * .3, 'Backbriefs', 'Companies'), r(hq + rest * .5, 'Combined arms rehearsal', 'All'), r(H, 'Execute', 'All')] };
}
export function clockView(root) {
  root.innerHTML = `<p class="crumb"><a href="#labs">Labs</a></p><h1 tabindex="-1">Planning timeline</h1><p class="lead">Enter when you got the order and when you execute. The split inside headquarters time follows the example table in FM 5-0 (2022), so adjust it for your unit.</p>
    <form class="form wide dt" id="cf" onsubmit="return false"><label class="field" for="c-a">Order received<input type="datetime-local" id="c-a" value="${plan0.a}"></label><label class="field" for="c-b">Execution (LD or H-hour)<input type="datetime-local" id="c-b" value="${plan0.b}"></label><label class="field" for="c-f">Headquarters share<select id="c-f"><option value="33">One third</option><option value="25">One quarter</option><option value="20">One fifth</option></select></label></form><div id="c-out" aria-live="polite"></div>`;
  $('#c-f', root).value = plan0.f;
  const paint = () => { plan0.a = $('#c-a', root).value; plan0.b = $('#c-b', root).value; plan0.f = $('#c-f', root).value; const t = plan0.a && plan0.b ? timeline(plan0.a, plan0.b, plan0.f === '33' ? 1 / 3 : +plan0.f / 100) : null; const hrs = h => `${Math.round(h * 10) / 10} h`;
    $('#c-out', root).innerHTML = !t ? '<p class="warn">Execution must be later than the time the order was received.</p>' : `<div class="split" role="img" aria-label="Headquarters ${hrs(t.hq)}, subordinates ${hrs(t.rest)}"><i style="flex:${t.hq}">HQ ${hrs(t.hq)}</i><i style="flex:${t.rest}">Subordinates ${hrs(t.rest)}</i></div><ol class="tl">${t.rows.map(r => `<li><b class="num">${dtg(r.d)}</b><span>${esc(r.what)}</span><span class="mute">${esc(r.who)}</span></li>`).join('')}</ol><button class="btn ghost" id="c-copy">Copy timeline</button>`;
    if (t) $('#c-copy', root).onclick = () => copy(t.rows.map(r => `${dtg(r.d)}  ${r.what} (${r.who})`).join('\n')); };
  $('#cf', root).oninput = paint; paint();
}
export async function copy(text) { try { await navigator.clipboard.writeText(text); toast('Copied'); } catch { toast('Copy was blocked by the browser.'); } }

// ---- decision matrix
export const mx = { low: true, coas: ['COA 1', 'COA 2', 'COA 3'], rows: [['Speed to OBJ', 3, 1, 2, 3], ['Risk to force', 2, 2, 1, 3], ['Simplicity', 1, 1, 3, 2], ['Fires support', 2, 3, 1, 2]] };
export function matrixResult(m, w = true) { const t = m.coas.map((_, i) => m.rows.reduce((s, r) => s + (w ? +r[1] || 0 : 1) * (+r[i + 2] || 0), 0)), b = m.low ? Math.min(...t) : Math.max(...t); return { t, win: t.map((x, i) => x === b ? i : -1).filter(i => i >= 0) }; }
export function matrixView(root) {
  const n = (v, id, max, l) => `<input type="number" inputmode="numeric" min="1" max="${max}" value="${v}" id="${id}" aria-label="${esc(l)}">`;
  root.innerHTML = `<p class="crumb"><a href="#labs">Labs</a></p><h1 tabindex="-1">Decision matrix</h1><p class="lead">Set criteria and weights before the war game. Score each COA after it.</p>
    <div class="seg" role="group" aria-label="Scoring direction"><button id="m-low" aria-pressed="${mx.low}">1 is best, lowest total wins</button><button id="m-high" aria-pressed="${!mx.low}">Highest total wins</button></div>
    <div class="scroll"><table class="mx"><thead><tr><th scope="col">Criterion</th><th scope="col">Weight</th>${mx.coas.map(c => `<th scope="col">${esc(c)}</th>`).join('')}<th><span class="vh">Remove</span></th></tr></thead><tbody>${mx.rows.map((r, i) => `<tr><td><input id="mr-${i}" value="${esc(r[0])}" maxlength="30" aria-label="Criterion ${i + 1}"></td><td>${n(r[1], `mw-${i}`, 9, r[0] + ' weight')}</td>${mx.coas.map((c, j) => `<td>${n(r[j + 2], `ms-${i}-${j}`, 9, `${r[0]}, ${c}`)}</td>`).join('')}<td><button class="btn ghost sm" data-del="${i}" id="md-${i}" aria-label="Remove ${esc(r[0])}">${icon('x')}</button></td></tr>`).join('')}</tbody><tfoot><tr><th scope="row">Weighted total</th><td></td>${mx.coas.map((_, j) => `<td class="num" id="mt-${j}"></td>`).join('')}<td></td></tr></tfoot></table></div>
    <div class="row"><button class="btn ghost" id="m-add" ${mx.rows.length > 7 ? 'disabled' : ''}>Add criterion</button></div><div id="m-out" class="fb" aria-live="polite"></div>`;
  const paint = () => { const r = matrixResult(mx), e = matrixResult(mx, false); r.t.forEach((x, j) => { const c = $(`#mt-${j}`, root); c.textContent = x; c.classList.toggle('win', r.win.includes(j)); }); const nm = a => a.map(i => mx.coas[i]).join(' and ');
    const flips = mx.rows.filter((_, i) => [-1, 1].some(d => { const m = structuredClone(mx); m.rows[i][1] = Math.max(1, (+m.rows[i][1] || 1) + d); return matrixResult(m).win.join() !== r.win.join(); })).map(x => x[0]);
    $('#m-out', root).innerHTML = `<strong>${r.win.length > 1 ? `Tie: ${esc(nm(r.win))}` : `${esc(nm(r.win))} leads`}</strong><p>${e.win.join() === r.win.join() ? 'It also leads with equal weights.' : `With equal weights, ${esc(nm(e.win))} would lead, so the weights are deciding this.`} ${flips.length ? `Changing one weight by 1 flips the result: ${esc(flips.join(', '))}. Tell the commander.` : 'No single one-point weight change flips the result.'}</p>`; };
  $('table', root).oninput = e => { const [k, i, j] = e.target.id.split('-'); if (k === 'mr') mx.rows[i][0] = e.target.value; if (k === 'mw') mx.rows[i][1] = +e.target.value; if (k === 'ms') mx.rows[i][+j + 2] = +e.target.value; paint(); };
  $$('[data-del]', root).forEach(b => b.onclick = () => { if (mx.rows.length < 2) return toast('Keep at least one criterion.'); mx.rows.splice(+b.dataset.del, 1); matrixView(root); }); $('#m-add', root).onclick = () => { mx.rows.push(['New criterion', 1, 1, 1, 1]); matrixView(root); $(`#mr-${mx.rows.length - 1}`, root).select(); };
  $('#m-low', root).onclick = () => { mx.low = true; matrixView(root); }; $('#m-high', root).onclick = () => { mx.low = false; matrixView(root); }; paint();
}
