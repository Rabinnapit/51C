// Pages: home, plan, learn, practice, graded events, progress, library, setup, search.
import { DB, EVENTS, RISK } from './data.js';
import { S, sync, save, isDone, setTask, status, mastery, readiness, streak, finishTask, replaceState, resetAll, count, drillScore } from './state.js';
import { $, $$, esc, icon, pc, bar, table, frame, STATUS, drawing, plural, dayStr, daysBetween, niceDay, toDate, toast, ask } from './ui.js';
import { plan, LOE } from './plan.js';
import { startQuiz, pick, run } from './practice.js';
import { ai, askLesson, aiError, hideAI } from './ai.js';
import { copy } from './labs.js';

const evTag = e => `<a class="tag" href="#event-${e}">${EVENTS[e].s}</a>`;
const taskRow = t => { const done = isDone(t.id); return `<li class="task ${done ? 'done' : ''}"><input type="checkbox" id="tk-${esc(t.id).replace(/[^\w-]/g, '-')}" data-task="${esc(t.id)}" ${done ? 'checked' : ''} aria-label="Mark done: ${esc(t.t)}"><a href="${t.h}" class="grow"><strong>${esc(t.t)}</strong><span class="mute small">${esc(t.sub)}</span></a><span class="num mute">${t.m} min</span></li>`; };
const bindTasks = (root, again) => $$('[data-task]', root).forEach(c => c.onchange = () => { setTask(c.dataset.task, c.checked); save(true); again(); });

// ---- home: a common operational picture of the study effort
function copHtml() {
  return `<section class="cop" id="cop" aria-label="Your progress by lesson"><svg id="cop-bg" aria-hidden="true"></svg><div class="cop-cols">${DB.drills.blocks.map(b => `<div class="cop-col b${b.id}"><h2>${esc(b.name)}</h2><ul>${DB.lessons.filter(l => l.block === b.id).map(l => { const s = status(l.id); return `<li><a href="#learn-${l.id}" aria-label="${esc(l.title)}: ${STATUS[s]}">${frame(s, l.code)}<span>${esc(l.short)}</span></a></li>`; }).join('')}</ul></div>`).join('')}</div></section>
    <ul class="key" aria-label="Key">${['unknown', 'hostile', 'neutral', 'friend'].map(s => `<li>${frame(s)}<span>${STATUS[s]}</span></li>`).join('')}</ul>`;
}
function drawCop(root, r) {
  const box = $('#cop', root), svg = $('#cop-bg', root); if (!box || !svg) return;
  const go = () => {
    const w = box.clientWidth, h = box.clientHeight; if (!w) return; svg.setAttribute('viewBox', `0 0 ${w} ${h}`); let s = ''; const cell = w > 700 ? 74 : 54;
    for (let x = cell; x < w; x += cell) s += `<path class="gr" d="M${x} 0V${h}"/>`; for (let y = cell; y < h; y += cell) s += `<path class="gr" d="M0 ${y}H${w}"/>`;
    [[.16, .62, .2], [.52, .3, .17], [.86, .72, .2]].forEach(([cx, cy, k], q) => { for (let i = 1; i <= 4; i++) { const p = []; for (let a = 0; a < 14; a++) { const t = a / 14 * Math.PI * 2, d = Math.max(w * .55, h) * k * i / 3.6 * (1 + .15 * Math.sin(a * 2.3 + q * 2) + .1 * Math.cos(a * 1.7 + q)); p.push([cx * w + Math.cos(t) * d, cy * h + Math.sin(t) * d * .8]); } const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], f = n => n.toFixed(1); let d = 'M' + mid(p[13], p[0]).map(f).join(' '); p.forEach((c, j) => d += `Q${c.map(f).join(' ')} ${mid(c, p[(j + 1) % 14]).map(f).join(' ')}`); s += `<path class="ct" d="${d}"/>`; } });
    const tall = w <= 700, L = tall ? h : w, at = Math.max(8, r * (L - 16) + 8); let d = '', n = Math.floor((tall ? w : h) / 14);
    if (tall) { d = `M0 ${at}`; for (let i = 0; i <= n; i++) d += 'a7 7 0 0 0 14 0'; } else { d = `M${at} 0`; for (let i = 0; i <= n; i++) d += 'a7 7 0 0 1 0 14'; }
    s += `<path class="fl" d="${d}"/>`; svg.innerHTML = s;
  };
  drawCop.ro?.disconnect(); const ro = drawCop.ro = new ResizeObserver(go); ro.observe(box); go();
}
export function homeView(root) {
  const today = dayStr(), p = plan(), r = readiness(), left = daysBetween(today, S.cfg.start), now = p.days.find(d => d.d === today), late = p.days.filter(d => d.d < today).flatMap(d => d.tasks).filter(t => t.key !== 'C' && !isDone(t.id));
  const head = left > 1 ? `${left} days to class start` : left === 1 ? 'Class starts tomorrow' : left === 0 ? 'Class starts today' : 'Class is under way', open = now ? now.tasks.filter(t => !isDone(t.id)) : [], mins = open.reduce((a, t) => a + t.m, 0), first = open.find(t => t.key !== 'C') || open[0];
  const wk = Object.entries(S.log).filter(([d]) => daysBetween(d, today) < 7).reduce((a, [, x]) => ({ q: a.q + (x.q || 0), c: a.c + (x.c || 0), m: a.m + (x.m || 0), w: a.w + (x.w || 0) }), { q: 0, c: 0, m: 0, w: 0 });
  root.innerHTML = `<header class="home-top"><div><h1 tabindex="-1">${head}</h1><p class="mute">${S.cfg.set ? `Class starts ${niceDay(S.cfg.start, { weekday: 'long', day: 'numeric', month: 'long' })}.` : `Planning for ${niceDay(S.cfg.start, { day: 'numeric', month: 'long' })} until you confirm. <a href="#setup">Set your class date</a>`}</p></div><div class="ready"><b class="big">${pc(r.all)}%</b><span>ready</span></div></header>
    ${first ? `<a class="btn wide next-up" id="next-up" href="${first.h}">Start: ${esc(first.t)}</a>` : ''}${copHtml()}
    <div class="cols"><section><div class="row between"><h2>Today</h2><span class="mute">${open.length ? `${mins} min left` : now ? 'All done' : ''}</span></div>
      ${now ? `<ul class="tasks">${now.tasks.map(t => taskRow(t)).join('')}</ul>${first ? `<a class="btn wide" id="start-day" href="${first.h}">Start: ${esc(first.t)}</a>` : '<p class="note">Today is finished. Rest, or get ahead with a short drill.</p>'}` : `<p class="note">${left < 0 ? 'Use the labs and the library in class.' : 'No tasks are planned for today.'} <a href="#plan">Open the plan</a></p>`}
      ${late.length ? `<h3>Catch up</h3><ul class="tasks">${late.slice(0, 3).map(t => taskRow(t)).join('')}</ul><p class="mute small">${late.length > 3 ? `${late.length - 3} more in the plan. ` : ''}<a href="#plan">Re-plan from today</a> to spread these out.</p>` : ''}</section>
    <section><div class="row between"><h2>Graded events</h2><a href="#events">All events</a></div><ul class="list">${Object.entries(EVENTS).map(([k, e]) => `<li><a class="line" href="#event-${k}"><span class="grow"><strong>${e.n}</strong></span>${bar(r.ev[k])}<span class="num">${pc(r.ev[k])}%</span></a></li>`).join('')}</ul>
      <h2>Last 7 days</h2><dl class="facts"><div><dt>Day streak</dt><dd>${streak()}</dd></div><div><dt>Questions</dt><dd>${wk.q}</dd></div><div><dt>Cards</dt><dd>${wk.c}</dd></div><div><dt>Written or drawn</dt><dd>${wk.w}</dd></div></dl><p class="mute small">Readiness is an estimate from your own scores. Your ISAP sets the real standard.</p></section></div>`;
  drawCop(root, r.all); bindTasks(root, () => homeView(root));
}

// ---- plan: a synchronization matrix by week
let weekOpen = null;
export function planView(root) {
  const p = plan(), today = dayStr(), cur = Math.min(p.weeks.length - 1, Math.max(0, p.weeks.findIndex(w => w.days.some(d => d.d === today)))), w = p.weeks[weekOpen ?? cur] || p.weeks[0], done = p.all.filter(t => isDone(t.id)).length, shown = weekOpen ?? cur;
  const rows = Object.entries(LOE).map(([k, n]) => [k, n, p.weeks.map(x => x.days.flatMap(d => d.tasks).filter(t => t.loe === k && t.key !== 'C'))]);
  root.innerHTML = `<h1 tabindex="-1">Study plan</h1><p class="lead">${done} of ${p.all.length} tasks done. About ${p.pace} minutes a day until ${niceDay(S.cfg.start, { day: 'numeric', month: 'long' })}. The last days stay light.</p>${p.tight ? '<p class="warn">This is a tight schedule. Raise your minutes per day, or focus on MDMP, symbols and orders first.</p>' : ''}
    <form class="form wide" onsubmit="return false"><label class="field" for="pl-date">Class start date<input type="date" id="pl-date" value="${S.cfg.start}"></label><label class="field" for="pl-min">Minutes per day<select id="pl-min">${[20, 30, 45, 60, 90, 120].map(m => `<option ${m === S.cfg.mins ? 'selected' : ''}>${m}</option>`).join('')}</select></label><button class="btn ghost" id="pl-re" type="button">Re-plan from today</button></form>
    <h2>Synchronization matrix</h2><div class="scroll"><table class="sync"><thead><tr><th scope="col">Line of effort</th>${p.weeks.map((x, i) => `<th scope="col"><button data-w="${i}" id="wk-${i}" class="${i === shown ? 'on' : ''}" aria-pressed="${i === shown}">Week ${i + 1}<small>${niceDay(x.days[0].d)}</small></button></th>`).join('')}</tr></thead><tbody>${rows.map(([k, n, c]) => `<tr><th scope="row">${n}</th>${c.map((a, i) => `<td class="${i === cur ? 'now' : ''}"><span class="dots" role="img" aria-label="${n}, week ${i + 1}: ${a.filter(t => isDone(t.id)).length} of ${a.length} done">${a.map(t => `<i class="${isDone(t.id) ? 'd' : t.day < today ? 'l' : ''}"></i>`).join('')}</span></td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="mute small">Solid is done, red is overdue, outlined is ahead. Tap a week to see its days.</p>
    <h2>Week ${shown + 1}</h2><div class="days">${w.days.map(d => `<section class="dayc ${d.d === today ? 'today' : ''}"><div class="row between"><h3>${niceDay(d.d, { weekday: 'short', day: 'numeric', month: 'short' })}${d.d === today ? ' (today)' : ''}</h3><span class="num mute">${d.m} min</span></div><ul class="tasks">${d.tasks.map(t => taskRow(t)).join('')}</ul></section>`).join('')}</div>
    <h2>Get-ready checklist</h2><p class="mute">Drawn from other course sites. Your own welcome letter wins if they differ.</p><ul class="checks">${DB.library.packing.map(x => `<li><label><input type="checkbox" id="${x[0]}" data-pack="${x[0]}" ${S.pack[x[0]]?.v ? 'checked' : ''}><span>${esc(x[1])}<small class="mute">${esc(x[2])}</small></span></label></li>`).join('')}</ul>`;
  $$('[data-w]', root).forEach(b => b.onclick = () => { weekOpen = +b.dataset.w; planView(root); $(`#wk-${weekOpen}`, root)?.focus({ preventScroll: true }); }); bindTasks(root, () => planView(root));
  $$('[data-pack]', root).forEach(c => c.onchange = () => { S.pack[c.dataset.pack] = { v: c.checked ? 1 : 0, t: Date.now() }; save(true); });
  $('#pl-date', root).onchange = e => setDate(e.target.value) && (weekOpen = null, planView(root)); $('#pl-min', root).onchange = e => { S.cfg.mins = +e.target.value; S.cfg.t = Date.now(); weekOpen = null; save(true); planView(root); };
  $('#pl-re', root).onclick = async () => { if (!await ask('Re-plan from today?', 'Unfinished tasks spread across the days you have left. Finished lessons, answers and scores stay.', 'Re-plan')) return; S.cfg.created = today; S.cfg.t = Date.now(); weekOpen = null; save(true); planView(root); toast('Plan updated'); };
}
export function setDate(v) {
  if (!/^\d{4}-\d\d-\d\d$/.test(v)) { toast('Enter a full date.'); return false; } if (daysBetween(dayStr(), v) > 370) { toast('That date is more than a year away.'); return false; }
  S.cfg.start = v; S.cfg.set = true; if (S.cfg.created >= v) S.cfg.created = dayStr(); S.cfg.t = Date.now(); save(true); toast(`Class starts ${niceDay(v, { day: 'numeric', month: 'long', year: 'numeric' })}`); return true;
}

// ---- learn
export function learnView(root) {
  const secured = DB.lessons.filter(l => status(l.id) === 'friend').length;
  root.innerHTML = `<h1 tabindex="-1">Learn</h1><p class="lead">18 lessons that follow the four course modules. ${secured} secured so far.</p>${DB.drills.blocks.map(b => `<h2>${esc(b.name)}</h2><ul class="list">${DB.lessons.filter(l => l.block === b.id).map(l => { const s = status(l.id), m = mastery(l.id); return `<li><a class="line" href="#learn-${l.id}">${frame(s, l.code, 'sm')}<span class="grow"><strong>${esc(l.title)}</strong><span class="mute small">${l.mins} min, ${l.ev.map(e => EVENTS[e].s).join(', ')}. ${STATUS[s]}</span></span><span class="num">${pc(m.m)}%</span></a></li>`; }).join('')}</ul>`).join('')}`;
}
export function lessonView(root, id) {
  const l = DB.L[id]; if (!l) return false; const i = DB.lessons.indexOf(l), nx = DB.lessons[i + 1], pv = DB.lessons[i - 1], s = status(id), m = mastery(id), seqs = DB.drills.sequences.filter(x => x[1] === id);
  root.innerHTML = `<p class="crumb"><a href="#learn">Learn</a> / ${esc(DB.drills.blocks[l.block - 1].name)}</p><div class="lesson-top">${frame(s, l.code)}<div><h1 tabindex="-1">${esc(l.title)}</h1><p class="mute">${l.mins} min. ${STATUS[s]}. Graded in ${l.ev.map(evTag).join(' ')}</p></div></div><p class="lead">${esc(l.why)}</p>
    ${l.figs ? `<div class="strip" tabindex="0" role="region" aria-label="Key graphics, scrollable">${l.figs.map(f => `<figure><div class="art sm">${drawing(DB.G[f])}</div><figcaption>${esc(DB.gName[f] || f)}</figcaption></figure>`).join('')}</div>` : ''}
    <h2>What to know</h2><dl class="points">${l.points.map(p => `<div><dt>${esc(p[0])}</dt><dd>${esc(p[1])}</dd></div>`).join('')}</dl>
    ${l.steps ? `<h2>${esc(l.steps.cap)}</h2><ol class="steps">${l.steps.items.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
    ${l.table ? `<h2>${esc(l.table.cap)}</h2>${table(l.table.head, l.table.rows, l.table.head.length > 4 ? 'grid' : l.table.head.length === 2 && l.table.rows.every(r => r[1].length < 48) ? '' : 'stack')}` : ''}
    <h2>Common mistakes</h2><ul class="traps">${l.traps.map(t => `<li>${esc(t)}</li>`).join('')}</ul><section class="note"><strong>Where it is graded</strong><p>${esc(l.graded)}</p></section>
    <h2>Now test it</h2><div class="row"><button class="btn" id="ls-quiz">Answer ${plural(l.qs.length + seqs.length, 'question')}</button><button class="btn ghost" id="ls-cards">Study ${plural(l.cs.length, 'card')}</button><button class="btn ghost" id="ls-read" aria-pressed="${m.read}">${m.read ? 'Marked as read' : 'Mark as read'}</button></div>
    ${l.ws.length ? `<ul class="list">${l.ws.map(w => { const x = DB.W[w]; return `<li><a class="line" href="#write-${w.replace('_', '-')}"><span class="grow"><strong>${/^(Write|Build|Outline)/.test(x.t) ? '' : 'Write: '}${esc(x.t)}</strong><span class="mute small">${EVENTS[x.ev].s}, ${x.mins} min</span></span><span class="num">${S.wr[w] ? pc(S.wr[w].s) + '%' : ''}</span></a></li>`; }).join('')}</ul>` : ''}
    <section class="ai-only coach"><h2>Ask about this lesson</h2><label for="cq" class="lab">Your question</label><div class="row"><input id="cq" maxlength="600" placeholder="How do I tell fix from block?" class="grow"><button class="btn" id="cgo">Ask Claude</button></div><div id="cout" aria-live="polite"></div></section>
    <p class="mute small">References: ${esc(l.refs.join('; '))}</p><nav class="row between pager" aria-label="Lessons">${pv ? `<a class="btn ghost" href="#learn-${pv.id}">${icon('back')}${esc(pv.short)}</a>` : '<span></span>'}${nx ? `<a class="btn ghost" href="#learn-${nx.id}">${esc(nx.short)}${icon('next')}</a>` : ''}</nav>`;
  const read = () => { if (!S.read[id]) { S.read[id] = Date.now(); count('r'); count('m', Math.round(l.mins / 2)); finishTask('L:' + id); save(true); } };
  $('#ls-read', root).onclick = () => { if (S.read[id]) { toast('Already marked as read.'); return; } read(); lessonView(root, id); toast('Marked as read'); };
  $('#ls-quiz', root).onclick = () => { read(); startQuiz(l.short, pick.lesson(id), { task: 'Q:' + id, back: '#learn-' + id }); };
  $('#ls-cards', root).onclick = () => { read(); run.cards = { q: l.cs.slice(), n: l.cs.length, done: 0, flip: false, t: l.title, t0: Date.now(), again: {}, good: 0 }; location.hash = '#cards'; };
  let ctl = null; const ask1 = async () => { if (ctl) { ctl.abort(); return; } const q = $('#cq', root).value.trim(), o = $('#cout', root); if (q.length < 4) { toast('Type a question first.'); return; } ctl = new AbortController(); $('#cgo', root).textContent = 'Stop'; o.innerHTML = '<div class="fb"><p id="cans">Thinking</p></div>'; try { await askLesson(l, q, ({ text }) => { const e = $('#cans', root); if (e) e.textContent = text; }, ctl.signal); o.firstChild?.insertAdjacentHTML('beforeend', '<p class="mute small">Claude can be wrong. Check it against the reference.</p>'); } catch (e) { hideAI(e); const m2 = aiError(e); if (m2) o.innerHTML = `<p class="warn">${esc(m2)}</p>`; } ctl = null; const b = $('#cgo', root); if (b) b.textContent = 'Ask Claude'; };
  $('#cgo', root).onclick = ask1; $('#cq', root).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ask1(); } };
  return true;
}

// ---- practice
export function practiceView(root) {
  const missed = DB.questions.filter(q => S.items[q.id] && !S.items[q.id].l).length, tried = DB.questions.filter(q => S.items[q.id]).length, ex = Object.values(S.exams).sort((a, b) => b.t - a.t).slice(0, 8);
  root.innerHTML = `<h1 tabindex="-1">Practice</h1><p class="lead">The course tests in writing, so treat these as recall reps. Written and drawn work is under <a href="#events">Graded events</a>.</p>
    <ul class="tiles"><li class="tile"><div class="grow"><h2>Quick 10</h2><p class="mute">New and missed questions first. About 6 minutes.</p></div><button class="btn" id="p-quick">Start</button></li><li class="tile"><div class="grow"><h2>Weak areas</h2><p class="mute">${missed ? `${plural(missed, 'question')} missed last time.` : 'Nothing missed yet. This pulls new questions.'}</p></div><button class="btn ghost" id="p-weak">Start 15</button></li><li class="tile"><div class="grow"><h2>Recall exam</h2><p class="mute">50 questions, 60 minutes, no feedback until the end. 60% MDMP and orders.</p></div><button class="btn ghost" id="p-exam">Start</button></li></ul>
    <h2>By lesson</h2><p class="mute">${tried} of ${DB.questions.length} questions tried.</p><ul class="list">${DB.lessons.map(l => { const n = l.qs.filter(q => S.items[q]).length, ok = l.qs.filter(q => S.items[q]?.l).length; return `<li><button class="line" data-l="${l.id}" id="pl-${l.id}"><span class="grow"><strong>${esc(l.title)}</strong><span class="mute small">${n ? `${ok} of ${l.qs.length} right last time` : `${l.qs.length} questions`}</span></span>${bar(ok / l.qs.length)}<span class="num">${pc(ok / l.qs.length)}%</span></button></li>`; }).join('')}</ul>
    ${ex.length ? `<h2>Recent sessions</h2>${table(['Session', 'Score', 'Questions', 'Date'], ex.map(e => [e.k, pc(e.s) + '%', e.n, niceDay(dayStr(new Date(e.t)))]), '')}` : ''}`;
  $('#p-quick', root).onclick = () => startQuiz('Quick 10', pick.quick(10), { back: '#practice' }); $('#p-weak', root).onclick = () => startQuiz('Weak areas', pick.weak(15), { task: 'Q:weak', back: '#practice' }); $('#p-exam', root).onclick = () => startQuiz('Recall exam', pick.exam(50), { mode: 'exam', limit: 3600, task: 'X', back: '#practice' });
  $$('[data-l]', root).forEach(b => b.onclick = () => startQuiz(DB.L[b.dataset.l].short, pick.lesson(b.dataset.l), { task: 'Q:' + b.dataset.l, back: '#practice' }));
}

// ---- graded events
export function eventsView(root) {
  const r = readiness();
  root.innerHTML = `<h1 tabindex="-1">Graded events</h1><p class="lead">These are the five assessments on the course pamphlet. Do the work here the way you will in class: written, drawn and timed.</p><ul class="tiles five">${Object.entries(EVENTS).map(([k, e]) => `<li class="tile"><div class="grow"><h2>${e.n}</h2><p class="mute">${e.d}</p></div><div class="meter">${bar(r.ev[k])}<span class="num">${pc(r.ev[k])}%</span></div><a class="btn ghost" href="#event-${k}">Practice ${e.s}</a></li>`).join('')}</ul><p class="mute small">Scores mix what you know with your best practice results. The course sets the real weights.</p>`;
}
const HOW = {
  sar: ['Answer the question asked in the first sentence.', 'Use the doctrinal term, then define it in plain words.', 'Give one battalion or brigade example.', 'Stop when you have answered. Four to seven sentences is enough.'],
  sae: ['Thesis in the first paragraph.', 'One idea per paragraph: claim, doctrine, example, so what.', 'Answer the obvious objection.', 'Leave five minutes to proofread.'],
  go: ['Set up: blank paper or acetate, fine-tip markers in four colors, a ruler.', 'Draw in the order listed in the symbols lesson.', 'Label as you go, not at the end.', 'Tick every line of the order before you stop.'],
  coa: ['Sketch first, statement second. They must match.', 'Mark the main effort so nobody can miss it.', 'Every unit on the sketch gets a task and purpose in the statement.', 'Screen it with FASDC before you turn it in.'],
  poa: ['Put each fact in one place only.', 'Task and purpose for every unit.', 'Use "Omitted" and "No change" correctly.', 'Reconcile times and grids between the base order and annexes.'],
};
export function eventView(root, k) {
  const e = EVENTS[k]; if (!e) return false; const r = readiness(), ws = DB.written.filter(w => w.ev === k), ov = DB.overlays.filter(o => o.ev === k), row = (h, t, d, x) => `<li><a class="line" href="${h}"><span class="grow"><strong>${esc(t)}</strong><span class="mute small">${esc(d)}</span></span>${x ? `${bar(x.s)}<span class="num">${pc(x.s)}%</span>` : '<span class="tag">Not tried</span>'}</a></li>`;
  const labs = { go: ['#symbols', 'Drill graphics and symbols', '#builder', 'Build unit symbols'], poa: ['#orders', 'Open the orders lab', '#clock', 'Planning timeline'], coa: ['#learn-coa', 'Review COA development', '#matrix', 'Decision matrix'], sar: ['#cards', 'Flashcards', '#sequences', 'Process order'], sae: ['#learn-mcc', 'Review mission command', '#library', 'What changed in doctrine'] }[k];
  root.innerHTML = `<p class="crumb"><a href="#events">Graded events</a></p><h1 tabindex="-1">${e.n}</h1><p class="lead">${e.d} You are at ${pc(r.ev[k])}%.</p><h2>How to score well</h2><ul class="traps ok">${HOW[k].map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <h2>Practice</h2><ul class="list">${ov.map(o => row('#overlay-' + o.id, o.t, `Draw on paper, ${o.mins} min, ${o.items.length} scored items`, S.ov[o.id])).join('')}${ws.map(w => row('#write-' + w.id.replace('_', '-'), w.t, `${w.mins} min, ${w.r.length} scored lines`, S.wr[w.id])).join('')}</ul><div class="row"><a class="btn ghost" href="${labs[0]}">${labs[1]}</a><a class="btn ghost" href="${labs[2]}">${labs[3]}</a></div>`;
  return true;
}

// ---- progress
export function progressView(root) {
  const r = readiness(), today = dayStr(), days = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); const k = dayStr(d); return { k, m: S.log[k]?.m || 0, q: S.log[k]?.q || 0 }; }), top = Math.max(30, ...days.map(d => d.m)), miss = DB.questions.map(q => ({ q, x: S.items[q.id] })).filter(z => z.x && z.x.n - z.x.c > 0).sort((a, b) => (b.x.n - b.x.c) - (a.x.n - a.x.c)).slice(0, 8), tot = days.reduce((a, d) => a + d.m, 0);
  root.innerHTML = `<h1 tabindex="-1">Progress</h1><section class="hero-card"><div><b class="big">${pc(r.all)}%</b><span>ready</span></div><div><b class="big">${DB.lessons.filter(l => status(l.id) === 'friend').length}<small> of 18</small></b><span>lessons secured</span></div><div><b class="big">${streak()}</b><span>day streak</span></div><div><b class="big">${tot}</b><span>minutes in 14 days</span></div></section>
    <h2>Minutes per day</h2><div class="chart" role="img" aria-label="Study minutes for the last 14 days: ${days.map(d => d.m).join(', ')}">${days.map(d => `<div title="${niceDay(d.k)}: ${d.m} min, ${plural(d.q, 'question')}"><i style="height:${d.m / top * 100}%"></i><span>${toDate(d.k).getDate()}</span></div>`).join('')}</div>${tot ? '' : '<p class="mute">Your first session will show up here.</p>'}
    <h2>By lesson</h2><ul class="list">${DB.lessons.map(l => ({ l, m: mastery(l.id), s: status(l.id) })).sort((a, b) => a.m.m - b.m.m).map(z => `<li><a class="line" href="#learn-${z.l.id}">${frame(z.s, z.l.code, 'sm')}<span class="grow"><strong>${esc(z.l.title)}</strong><span class="mute small">Recall ${pc(z.m.recall)}%, cards ${pc(z.m.cards)}%</span></span>${bar(z.m.m)}<span class="num">${pc(z.m.m)}%</span></a></li>`).join('')}</ul>
    ${miss.length ? `<h2>Missed most</h2><ul class="list">${miss.map(z => `<li><a class="line" href="#learn-${z.q.l}"><span class="grow"><strong>${esc(z.q.q)}</strong><span class="mute small">Answer: ${esc(z.q.o[0])}</span></span><span class="num">${plural(z.x.n - z.x.c, 'miss', 'misses')}</span></a></li>`).join('')}</ul><button class="btn" id="pg-m">Retry missed questions</button>` : ''}`;
  if ($('#pg-m', root)) $('#pg-m', root).onclick = () => startQuiz('Missed questions', pick.missed(15), { back: '#progress' });
}

// ---- library
export function cheatRows() {
  const L = DB.L, t = (id) => L[id].table; return [
    ['Seven steps of MDMP', t('pln').rows.map(r => `${r[0]}: ${r[1]}`)], ['Mission analysis', L.man.steps.items], ['COA screening (FASDC)', L.coa.points.slice(1, 6).map(p => p[0] + ': ' + p[1])], ['On every COA sketch', t('coa').rows.map(r => r[0] + ': ' + r[1])], ['War game', L.wgm.points.slice(0, 6).map(p => p[0] + ': ' + p[1])],
    ['OPORD paragraphs', t('ord').rows.map(r => r[0] + ': ' + r[1])], ['Annexes', DB.drills.annexes.map(a => `${a[0]} ${a[1]} (${a[2]})`)], ['IPOE', t('ipe').rows.map(r => r[0] + ': ' + r[1])], ['RDSP', L.exe.steps.items], ['Risk matrix (frequent, likely, occasional, seldom, unlikely)', RISK.sev.map((s, i) => `${s}: ${RISK.m[i].join(', ')}`)],
    ['Tactical tasks', t('tac').rows.map(r => `${r[0]}: ${r[1]}`)], ['Echelon marks', t('sym').rows.map(r => `${r[0]}: ${r[1]}`)], ['Mission command', [L.mcc.points[2][1], L.mcc.points[3][1], L.mcc.points[7][1]]], ['Tenets and combat power', [L.ops.points[3][1], L.ops.points[4][1], L.ops.points[5][1]]], ['CAR: brief your unit', L.car.steps.items], ['Classes of supply', t('sus').rows.map(r => `${r[0]}: ${r[1]}`)],
  ];
}
export const cheatHtml = () => `<!doctype html><html lang="en"><meta charset="utf-8"><title>Battle staff cheat sheet</title><style>body{font:11pt/1.35 Arial,sans-serif;margin:14mm;color:#111}h1{font-size:18pt;margin:0 0 4mm}main{columns:2;column-gap:9mm}section{break-inside:avoid;margin:0 0 5mm}h2{font-size:12pt;margin:0 0 1mm;border-bottom:1px solid #111}ul{margin:0;padding-left:4.5mm}</style><h1>Battle staff cheat sheet</h1><main>${cheatRows().map(([h, r]) => `<section><h2>${esc(h)}</h2><ul>${r.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>`).join('')}</main><p>Study aid built from public doctrine, checked ${esc(DB.library.checked)}. The current FM wins if they differ.</p></html>`;
export function libraryView(root) {
  const L = DB.library, ap = 'https://armypubs.army.mil/ProductMaps/PubForm/';
  root.innerHTML = `<h1 tabindex="-1">Library</h1><nav class="chips" aria-label="Sections">${[['lib-new', 'What changed'], ['lib-pubs', 'Publications'], ['lib-dis', 'Open questions'], ['lib-sheet', 'Cheat sheet'], ['lib-glo', 'Glossary'], ['lib-src', 'Sources']].map(([i, t]) => `<button class="chip" data-go="${i}" id="go-${i}">${t}</button>`).join('')}</nav>
    <section id="lib-new"><h2>What changed in doctrine</h2><p class="lead">Many card decks online still teach the left column.</p>${table(['Older material says', 'Current doctrine', 'Source'], L.changes)}</section>
    <section id="lib-pubs"><h2>Publications to use</h2><p class="mute">Edition dates checked ${esc(L.checked)} against the Army Publishing Directorate listing, except where marked. Download them from <a href="${ap}FM.aspx" target="_blank" rel="noopener">armypubs.army.mil</a>.</p>${table(['Number', 'Title and why', 'Edition'], L.pubs.map(p => [p[0], { html: `<strong>${esc(p[1])}</strong><br><span class="mute">${esc(p[4])}</span>` }, { html: esc(p[2]) + (p[3] ? '' : ' <span class="tag no">Not confirmed</span>') }]))}</section>
    <section id="lib-dis"><h2>Where sources disagree</h2><dl class="points">${L.conflicts.map(c => `<div><dt>${esc(c[0])}</dt><dd>${esc(c[1])}</dd></div>`).join('')}</dl></section>
    <section id="lib-sheet"><h2>Cheat sheet</h2><p>Two to three printed pages with the lists worth memorizing. Check your ISAP before you bring notes to a graded event.</p><div class="row"><button class="btn" id="ch-dl" hidden>Download to print</button><button class="btn ghost" id="ch-cp">Copy as text</button></div></section>
    <section id="lib-glo"><h2>Glossary</h2><label class="search">${icon('search')}<input type="search" id="gl-find" placeholder="Find an acronym"></label><dl class="glo" id="glo">${L.glossary.map(g => `<div><dt>${esc(g[0])}</dt><dd><b>${esc(g[1])}</b>${esc(g[2] || '')}</dd></div>`).join('')}</dl></section>
    <section id="lib-src"><h2>Sources</h2><ul class="src">${L.sources.map(s => `<li><a href="${esc(s[1])}" target="_blank" rel="noopener">${esc(s[0])}</a><span class="mute small">${esc(s[2])}</span></li>`).join('')}</ul><p class="mute small">Questions, cards and model answers are original, written from public doctrine. No course test items are used. This is a personal study aid, not an official Army product.</p></section>`;
  $$('[data-go]', root).forEach(b => b.onclick = () => $('#' + b.dataset.go, root).scrollIntoView({ behavior: 'smooth' })); $('#gl-find', root).oninput = e => { const q = e.target.value.trim().toLowerCase(); $$('#glo > div', root).forEach(d => d.hidden = q && !d.textContent.toLowerCase().includes(q)); };
  $('#ch-cp', root).onclick = () => copy(cheatRows().map(([h, r]) => h.toUpperCase() + '\n' + r.map(x => '- ' + x).join('\n')).join('\n\n'));
  files().then(f => { const b = $('#ch-dl', root); if (f && b) { b.hidden = false; b.onclick = () => keepFile(f, 'Battle staff cheat sheet.html', cheatHtml()); } });
}
// Files save through the page around the app when there is one, and through the browser everywhere else.
const browserSave = { async save({ filename, data }) { const u = URL.createObjectURL(new Blob([data], { type: /json$/.test(filename) ? 'application/json' : 'text/html' })), a = document.createElement('a'); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); } };
let fcap; const files = () => fcap || (fcap = window.claude?.use ? window.claude.use('downloads').catch(() => null) : Promise.resolve(browserSave));
async function keepFile(f, filename, data) { try { await f.save({ filename, data }); toast('Saved'); } catch (e) { if (e?.code !== 'declined') toast('The file could not be saved here. Try on a computer.'); } }

// ---- setup
export const SYNC = { starting: 'Connecting', waiting: 'Connecting to your saved record', slow: 'Saved on this device. Still trying to reach your saved record.', synced: 'Saved to your account. It follows you to any device.', local: 'Saved in this browser only. Use a backup to move it.', error: 'The last save did not go through. It will try again after your next change.' };
export function setupView(root) {
  root.innerHTML = `<h1 tabindex="-1">Setup</h1><form class="form wide" onsubmit="return false"><label class="field" for="su-date">Class start date<input type="date" id="su-date" value="${S.cfg.start}"></label><label class="field" for="su-min">Minutes per day<select id="su-min">${[20, 30, 45, 60, 90, 120].map(m => `<option ${m === S.cfg.mins ? 'selected' : ''}>${m}</option>`).join('')}</select></label><button class="btn" id="su-ok" type="button">Save</button></form><p class="mute">Use the date on your orders or welcome letter. The plan rebuilds around it.</p>
    <h2>Your record</h2><p id="su-sync">${SYNC[sync.mode] || ''}</p><div class="row"><button class="btn ghost" id="su-out" hidden>Download backup</button><button class="btn ghost" id="su-copy">Copy backup</button></div><label class="field" for="su-in">Restore from a backup file<input type="file" id="su-in" accept=".json,application/json"></label>
    <h2>Start over</h2><p class="mute">Clears answers, scores and plan progress ${window.claude ? 'on every device' : 'in this browser'}. Your class date stays.</p><button class="btn danger" id="su-reset">Clear my progress</button>
    <h2>About this guide</h2><p class="mute">An unofficial study aid, written from public doctrine checked ${esc(DB.library.checked)}. It is not endorsed by the Army or the NCO Leadership Center of Excellence, and it holds no course test items. ${window.claude ? '' : 'After the first open it also works offline, and it updates itself when you are online.'}</p>`;
  $('#su-ok', root).onclick = () => { S.cfg.mins = +$('#su-min', root).value; if (setDate($('#su-date', root).value)) location.hash = '#home'; };
  $('#su-copy', root).onclick = () => copy(JSON.stringify(S)); files().then(f => { const b = $('#su-out', root); if (f && b) { b.hidden = false; b.onclick = () => keepFile(f, `Battle staff backup ${dayStr()}.json`, JSON.stringify(S)); } });
  $('#su-in', root).onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const x = JSON.parse(await f.text()); if (x?.v !== 1 || !x.items) throw 0; if (await ask('Restore this backup?', `It holds ${plural(Object.keys(x.items).length, 'answered item')}. It replaces what is here now.`, 'Restore')) { replaceState(x); toast('Backup restored'); setupView(root); } } catch { toast('That file is not a backup from this app.'); } e.target.value = ''; };
  $('#su-reset', root).onclick = async () => { if (await ask('Clear all progress?', 'This cannot be undone unless you have a backup.', 'Clear it', 'Keep it')) { resetAll(); toast('Progress cleared'); location.hash = '#home'; } };
}
export function moreView(root) {
  const it = [['#plan', 'plan', 'Study plan'], ['#events', 'events', 'Graded events'], ['#labs', 'labs', 'Labs and tools'], ['#progress', 'progress', 'Progress'], ['#library', 'library', 'Library'], ['#setup', 'setup', 'Setup']];
  root.innerHTML = `<h1 tabindex="-1">More</h1><ul class="list">${it.map(([h, i, t]) => `<li><a class="line" href="${h}">${icon(i)}<span class="grow"><strong>${t}</strong></span>${icon('next', 'mute')}</a></li>`).join('')}</ul>`;
}

// ---- search
export function openSearch() {
  const d = $('#dialog'); d.innerHTML = `<div class="row between"><h2 id="dlg-t">Search</h2><button class="btn ghost sm" id="se-x">${icon('close')}Close</button></div><label class="search">${icon('search')}<input type="search" id="se-q" placeholder="Try CCIR, breach or Annex W" autocomplete="off"></label><ul class="list" id="se-r"></ul>`;
  const idx = [...DB.lessons.flatMap(l => [{ t: l.title, d: l.why, h: '#learn-' + l.id, k: 'Lesson', w: 3 }, ...l.points.map(p => ({ t: p[0], d: p[1], h: '#learn-' + l.id, k: l.short, w: 2 }))]), ...DB.cards.map(c => ({ t: c.f, d: c.b, h: '#learn-' + c.l, k: 'Card', w: 1.5 })), ...DB.library.glossary.map(g => ({ t: g[0], d: g[1] + (g[2] ? '. ' + g[2] : ''), h: '#library', k: 'Glossary', w: 2.2 })), ...DB.drills.annexes.filter(a => a[1] !== 'Spare').map(a => ({ t: 'Annex ' + a[0], d: a[1] + '. ' + a[3], h: '#orders', k: 'Orders', w: 2 })), ...DB.drills.graphics.map(g => ({ t: g[1], d: g[2], h: '#symbols', k: 'Graphic', w: 1.6 })), ...DB.library.pubs.map(p => ({ t: p[0], d: p[1] + ', ' + p[2], h: '#library', k: 'Publication', w: 2 })), ...DB.library.changes.map(c => ({ t: c[0], d: c[1], h: '#library', k: 'Changed', w: 1.4 }))];
  const go = () => { const q = $('#se-q').value.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean), hit = !q ? [] : idx.map(x => { const t = x.t.toLowerCase(), b = (x.t + ' ' + x.d).toLowerCase(); if (!words.every(w => b.includes(w))) return null; return { x, s: x.w * (t === q ? 6 : t.startsWith(q) ? 3 : t.includes(q) ? 2 : 1) }; }).filter(Boolean).sort((a, b) => b.s - a.s).slice(0, 14); $('#se-r').innerHTML = hit.map(({ x }) => `<li><a class="line" href="${x.h}"><span class="grow"><strong>${esc(x.t)}</strong><span class="mute small">${esc(x.d.length > 150 ? x.d.slice(0, 148).replace(/\s\S*$/, '') + ' ...' : x.d)}</span></span><span class="tag">${esc(x.k)}</span></a></li>`).join('') || (q ? '<li class="mute pad">No match. Try a shorter word.</li>' : ''); };
  $('#se-q').oninput = go; $('#se-x').onclick = () => d.close(); $('#se-r').onclick = e => { if (e.target.closest('a')) d.close(); }; d.oncancel = null; $('#se-q').onkeydown = e => { if (e.key === 'Enter') { const a = $('#se-r a'); if (a) { d.close(); location.hash = a.getAttribute('href'); } e.preventDefault(); } };
  d.showModal(); $('#se-q').focus();
}
