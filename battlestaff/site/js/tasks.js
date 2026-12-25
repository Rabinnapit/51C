// Written and drawn work: the timer, self-scoring beside the model, and what to pick up again.
import { DB, EVENTS, loadPictures, termsIn } from './data.js';
import { S, save, count, spend, finishTask, isReady, READY, typing } from './state.js';
import { $, $$, esc, pc, clock, toast, ask, choose, plural } from './ui.js';
import { grade, gradeText, aiError, hideAI } from './ai.js';
import { run, keepRun, ROOM, termsBox } from './practice.js';

const link = id => '#write-' + id.replace('_', '-');
export const scenario = () => DB.drills.scenario.split('\n').map(p => { const i = p.indexOf(':'); return `<p><b>${esc(p.slice(0, i))}:</b>${esc(p.slice(i + 1))}</p>`; }).join('');

// ---- one clock per task. It runs only while that task's page is open.
const now = t => t.acc + (t.on ? (Date.now() - t.on) / 1000 : 0);   // while it runs, the record on the device is refreshed every 15 seconds
let beat = 0;
export function timer(id, mins) {
  const t = run.timers[id] = run.timers[id] || { acc: 0, on: 0 };
  return { spent: () => now(t), stop() { t.acc = now(t); t.on = 0; clearInterval(beat); },
    html: `<div class="timer"><span class="num" id="t-out">${clock(now(t))}</span><span class="mute small">of ${mins} min</span><button class="btn ghost sm" id="t-go">${t.on ? 'Pause' : t.acc ? 'Resume' : 'Start timer'}</button></div>`,
    bind(root) {
      const o = $('#t-out', root), b = $('#t-go', root); let n = 0;
      const p = () => { if (!o.isConnected) return clearInterval(beat); o.textContent = clock(now(t)); o.classList.toggle('late', now(t) > mins * 60); b.textContent = t.on ? 'Pause' : t.acc ? 'Resume' : 'Start timer'; if (t.on && ++n % 15 === 0) keepRun(); };
      clearInterval(beat); beat = setInterval(p, 1000); p(); b.onclick = () => { if (t.on) { t.acc = now(t); t.on = 0; } else t.on = Date.now(); delete t.gap; p(); keepRun(); };
    } };
}
export function leaveTask() { for (const t of Object.values(run.timers)) if (t.on) { t.acc = now(t); t.on = 0; } clearInterval(beat); keepRun(); }

// ---- everything left open, newest first. Home offers the first one as its main button.
export function openWork() {
  const a = [], z = run.quiz, on = q => q && !q.done && (Object.keys(q.ans).length || q.part), say = q => `${q.title}: question ${q.i + 1} of ${q.items.length}`;
  if (on(z)) a.push({ k: 'quiz', h: '#session', t: say(z) });
  run.parked.forEach((q, i) => { if (on(q)) a.push({ k: 'park', i, h: '#session', t: say(q) }); });
  if (run.cards?.q.length && run.cards.done) a.push({ k: 'cards', h: '#cards', t: `Flashcards: ${run.cards.q.length} left` });
  for (const w of DB.written) { const d = S.dr[w.id], x = S.wr[w.id], t = run.timers[w.id]; if (d?.x?.trim() && d.t > (x?.t || 0) && Date.now() - d.t < 14 * 864e5) a.push({ k: 'write', h: link(w.id), t: `${w.t}: ${plural(d.x.trim().split(/\s+/).length, 'word')} so far`, at: d.t }); else if (t && now(t) > 60 && !d?.x?.trim()) a.push({ k: 'write', h: link(w.id), t: w.t, at: 0 }); }
  for (const o of DB.overlays) { const t = run.timers['ov' + o.id]; if (t && now(t) > 60) a.push({ k: 'draw', h: '#overlay-' + o.id, t: `${o.t}: ${Math.round(now(t) / 60)} of ${o.mins} min`, at: 0 }); }
  const rank = { quiz: 0, cards: 1, write: 2, draw: 3, park: 4 }; return a.sort((x, y) => rank[x.k] - rank[y.k] || (y.at || 0) - (x.at || 0));
}

// ---- scoring yourself: one tick per line, with the words in the model that earn it
const rubric = (items, name, ev) => `<ul class="checks" id="${name}">${items.map((r, i) => `<li><label><input type="checkbox" id="${name}-${i}"><span>${esc(r)}</span></label>${ev?.[i] ? `<p class="hit" id="${name}-h${i}"></p>` : ''}${ev ? `<p class="ev">${ev[i] ? `In the model: ${ev[i].map(t => `"${esc(t)}"`).join(' ... ')}` : 'No single line shows this. Judge the whole answer.'}</p>` : ''}</li>`).join('')}</ul>`;
// Words of a scoring line, or of the model behind it, that turn up in the answer. It is a word match, not a grade, and it shows only the reader's own words.
const STOP = new Set('that this with from into then than they them their there which while when what where will would have been were each other over under only also most more must such does about after before between both because every through these those your you the and for not are its his her our can may one two all any but how who why yes out use used uses using give gives given say says said state states name names named line lines answer answers model define defines explain explains show shows describe describes cover covers list lists least clear clearly correct example examples right'.split(' '));
// Words that fit almost any line, so on their own they prove little about this one.
const PLAIN = new Set('commander commanders operation operations want wants wanted need needs information staff staffs unit units force forces mission missions plan plans planning task tasks step steps product products time times order orders section sections decision brigade battalion company army enemy'.split(' '));
const keysIn = t => (t.match(/[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*/g) || []).filter(x => (x.length > 3 || /\d.*\d/.test(x) || /^[A-Z]{2,}$/.test(x)) && !STOP.has(x.toLowerCase())), stem = t => { t = t.toLowerCase(); return t.length > 6 ? t.slice(0, 6) : t.replace(/s$/, ''); };
// For every line: all its words, and the ones that are its own. Words of the task's title, plain words and words in three lines or more are not a line's own.
export function lineKeys(groups, topic = '') {
  const all = groups.map(g => new Set(g.flatMap(keysIn).map(stem))), own = groups.map(g => new Set(g.flatMap(keysIn).filter(x => !PLAIN.has(x.toLowerCase())).map(stem))), skip = new Set(keysIn(topic).map(stem)), n = {};
  for (const s of all) for (const x of s) n[x] = (n[x] || 0) + 1; return all.map((s, i) => ({ all: s, own: new Set([...own[i]].filter(x => n[x] < 3 && !skip.has(x))) }));
}
export function matches(want, text) { const got = new Map(); for (const x of keysIn(text)) if (want.has(stem(x)) && !got.has(stem(x))) got.set(stem(x), x); return [...got.values()]; }
// What to say under one line. Without any match a tick does not count, so junk cannot score. General words alone are a reminder to look again.
export function hint(k, text) {
  const own = matches(k.own, text), any = own.length ? own : matches(k.all, text), say = any.slice(0, 7).join(', ');
  return !any.length ? k.all.size > 2 ? { none: 1, t: 'No key word for this line is in your answer yet. A tick here does not count until one is.' } : { t: '' } : own.length ? { t: `Words that match: ${say}` } : { t: `Only general words match: ${say}. Check that your answer says this.` };
}
const ticks = (root, name) => $$(`#${name} input`, root).map(c => c.checked), share = a => a.length ? a.filter(Boolean).length / a.length : 0;
const missed = (x, lines) => x?.miss?.length ? `<section class="note again"><strong>Last time you missed</strong><ul class="dots-list">${x.miss.map(i => lines[i]).filter(Boolean).map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>` : '';
const best = x => x ? `Best score ${pc(x.s)}%, scored by you, ${plural(x.n, 'try', 'tries')}. ${isReady(x) ? 'Ready.' : `Ready means ${pc(READY)}% or more on two tries, each on its own visit.`}` : 'Not tried yet.';
// Saving twice on one visit corrects the score. A rewritten answer keeps the better score. Neither counts as a second try.
function keeper(map, id, task) {
  const was = S[map][id] ? { ...S[map][id] } : null; let first = true, top = 0, cur = 0;
  const put = (s, miss, sec, extra = {}) => { cur = s; const b = Math.max(top, s); S[map][id] = { ...extra, s: Math.max(was?.s || 0, b), last: s, n: (was?.n || 0) + 1, hi: (was?.hi || 0) + (b >= READY - .001 ? 1 : 0), miss, t: Date.now() }; if (first) { count('w'); spend(sec); finishTask(task); first = false; } save(); };
  put.rewrite = () => { top = Math.max(top, cur); }; return put;
}
const savedNote = (s, miss, back) => `<strong>Saved: ${pc(s)}%, scored by you</strong><p>${miss.length ? `The ${plural(miss.length, 'line')} you left open will show at the top next time.` : 'Every line ticked.'} <a href="${back}">Back to the list</a></p>`;

export function writeView(root, id) {
  const w = DB.W[id]; if (!w) return false;
  const past = S.wr[id], tm = timer(id, w.mins), old = S.dr[id] && past && past.t >= S.dr[id].t && S.dr[id].x?.trim(), draft = old ? '' : S.dr[id]?.x || '', sk = w.ev === 'coa' ? DB.O[w.o || 'coa'] : null, order = sk?.order, context = w.sc || w.ev === 'poa' || w.ev === 'sae', put = keeper('wr', id, 'W:' + id);
  const facts = (context ? scenario() : '') + (order ? `<ol class="nums">${order.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : '');
  const about = [w.p, context ? DB.drills.scenario : '', order?.join(' ') || ''].join(' '), asked = new Set(termsIn(w.t + (w.ev === 'sar' ? ' ' + w.p : '')).map(g => g[0]));
  root.innerHTML = `<p class="crumb"><a href="#event-${w.ev}">${EVENTS[w.ev].n}</a></p><h1 tabindex="-1">${esc(w.t)}</h1>
    <p class="mute">${w.words ? `Aim for about ${w.words} words. ` : ''}<span id="best">${best(past)}</span></p>
    <p class="lead ask">${esc(w.p)}</p>${missed(past, w.r)}${facts ? `<details class="scn" id="facts" ${w.sc || order ? 'open' : ''}><summary>${order ? 'Facts from the order' : 'Practice scenario'}</summary>${facts}</details>` : ''}${sk ? `<p><a href="#overlay-${sk.id}">Draw it first: ${esc(sk.t)}</a></p>` : ''}
    <div id="terms">${termsBox(about, asked)}</div>
    <div class="wbar">${tm.html}${facts ? `<button class="btn ghost sm" id="see" type="button">${order ? 'Order facts' : 'Scenario'}</button>` : ''}</div>
    <label for="ans" class="lab">Your answer</label><textarea id="ans" rows="${w.ev === 'sae' ? 14 : 8}" placeholder="Write it as you would hand it in." maxlength="${Math.max(ROOM[w.ev], draft.length + 500)}">${esc(draft)}</textarea>
    <div class="row between"><span class="mute small" id="wc"></span><span class="mute small" id="saved" role="status">${draft ? 'Draft restored' : ''}</span></div>${old ? `<p class="mute">This is a fresh try. <button class="link" id="old">Bring back your last answer</button></p>` : ''}
    <div class="row"><button class="btn" id="check">Check my answer</button><button class="btn ghost ai-only" id="ask-ai">Get feedback from Claude</button><button class="btn ghost not-ai" id="cp-ai">Copy for your own AI</button></div>
    <div id="ai-out" aria-live="polite"></div>
    <section id="score" hidden><h2 tabindex="-1" id="sc-h">Score yourself</h2><p>Read your answer once more, then tick a line only if your words clearly say it. Open the model to see what earns each line. The words shown under each line are a hint, not a grade.</p><p class="warn" id="thin" hidden></p>
      <details id="mdl"><summary>${w.x ? 'Show the model outline and what earns each line' : 'Show the model answer and what earns each line'}</summary><div class="model">${esc(w.m).replace(/\n/g, '<br>')}</div></details>${w.x ? `<details id="full"><summary>Read a full example essay</summary><div class="model">${w.x.split('\n\n').map(t => `<p>${esc(t)}</p>`).join('')}</div></details>` : ''}
      ${rubric(w.r, 'rub', w.e)}<div class="row"><button class="btn" id="keep">Save score</button><strong class="num" id="sc-now">0%</strong></div><div id="kept" class="fb good" role="status" hidden></div><p class="mute small">Reference: ${esc(DB.L[w.l].refs.join('; '))}</p></section>`;
  const ta = $('#ans', root), size = () => { ta.style.height = 'auto'; ta.style.height = Math.min(1400, ta.scrollHeight + 4) + 'px'; }, wc = () => { const n = (ta.value.trim().match(/\S+/g) || []).length; $('#wc', root).textContent = plural(n, 'word'); return n; }; wc(); size(); tm.bind(root); let h = 0;
  const keepDraft = () => { S.dr[id] = { x: ta.value, t: Date.now() }; save(true); const e = $('#saved', root); if (e) e.textContent = ta.value.trim() ? 'Draft saved' : ''; };
  ta.oninput = () => { size(); if (!wc()) { $('#score', root).hidden = true; } typing(id, ta.value); clearTimeout(h); h = setTimeout(keepDraft, 700); }; ta.onblur = () => { if (!old && (S.dr[id]?.x || '') !== ta.value) keepDraft(); };
  if ($('#old', root)) $('#old', root).onclick = e => { ta.value = S.dr[id].x; e.target.closest('p').remove(); wc(); size(); ta.focus(); };
  if ($('#see', root)) $('#see', root).onclick = () => choose(order ? 'Facts from the order' : 'Practice scenario', facts, [['ok', 'Back to my answer']]);
  let trusted = new Set(), scored = null;   // lines Claude judged met, and the text the last saved score belongs to
  const want = w.words || w.m.split(/\s+/).length, need = want * (w.words ? .4 : .25), MIN = 10;
  // A very short answer can only save a small score, however many lines are ticked. The button shows what will be saved.
  const cap = () => { const n = wc(); return n >= need ? 1 : Math.max(.1, Math.round(n / need * 5) / 10); }, thin = () => cap() < 1, counted = () => ticks(root, 'rub').map((x, i) => x && (trusted.has(i) || !$(`#rub-h${i}`, root)?.classList.contains('none'))), worth = () => Math.min(share(counted()), cap()), now = () => $('#sc-now', root).textContent = pc(worth()) + '%';
  const enough = () => { const n = wc(); if (n >= MIN) return true; toast(n ? `You have ${plural(n, 'word')}. Write at least ${MIN} to check it.` : 'Write your answer first.'); ta.focus(); return false; };
  const show = () => { $('#score', root).hidden = false; const e = $('#thin', root); e.hidden = !thin(); e.textContent = `Your answer is ${plural(wc(), 'word')}. A full one runs about ${Math.round(want / 10) * 10}. Score only what is on the page. This short, it is saved as ${pc(cap())}% at most.`; $('#terms', root).innerHTML = termsBox(about + ' ' + w.m); hits(); now(); };
  // A rewritten answer has not been scored yet, so the old ticks and the old result go.
  const renew = () => { scored = null; trusted = new Set(); put.rewrite(); $$('#rub input', root).forEach(c => { c.checked = false; }); $('#kept', root).hidden = true; $('#keep', root).textContent = 'Save score'; };
  const keys = lineKeys(w.r.map((r, i) => [r, ...(w.e?.[i] || [])]), w.t);
  const hits = () => (w.e || []).forEach((ev, i) => { const e = $(`#rub-h${i}`, root); if (!e) return; const h = hint(keys[i], ta.value); e.classList.toggle('none', !!h.none); e.textContent = h.t; });
  $('#check', root).onclick = () => { if (!enough()) return; if (scored !== null && scored !== ta.value) renew(); show(); $('#score', root).scrollIntoView({ behavior: 'smooth' }); $('#sc-h', root).focus({ preventScroll: true }); };
  $('#rub', root).onchange = () => { now(); $('#kept', root).hidden = true; $('#keep', root).textContent = 'Save score'; }; $('#mdl', root).ontoggle = e => $('#rub', root).classList.toggle('with-ev', e.target.open);
  $('#keep', root).onclick = () => { if (scored !== null && scored !== ta.value) { $('#check', root).click(); return; } hits(); const miss = counted().flatMap((x, i) => x ? [] : [i]), s = worth(), sec = tm.spent(); scored = ta.value;
    // A late draft save must not turn a scored answer back into a draft.
    clearTimeout(h); tm.stop(); S.dr[id] = { x: ta.value, t: Date.now() - 1 }; put(s, miss, sec); run.timers[id] = { acc: 0, on: 0 }; keepRun(); const k = $('#kept', root); k.innerHTML = savedNote(s, miss, '#event-' + w.ev); k.hidden = false; $('#best', root).textContent = best(S.wr[id]); $('#keep', root).textContent = 'Saved'; $('#mdl', root).open = true; };
  $('#cp-ai', root).onclick = async () => {
    if (!enough()) return;
    try { await navigator.clipboard.writeText(gradeText(w, DB.drills.scenario, ta.value)); $('#ai-out', root).innerHTML = '<div class="fb"><strong>Copied, with the task and the scoring lines</strong><p>Paste it into the AI you use, such as Claude or ChatGPT. Leave out real unit plans and anything marked CUI. AI can be wrong, so check doctrine points against the reference.</p></div>'; } catch { toast('Copy was blocked by the browser.'); }
  };
  let ctl = null;
  $('#ask-ai', root).onclick = async () => {
    const b = $('#ask-ai', root), out = $('#ai-out', root); if (ctl) { ctl.abort(); return; } if (!enough()) return;
    ctl = new AbortController(); b.textContent = 'Stop'; out.innerHTML = '<p class="mute">Reading your answer. This can take up to a minute.</p>';
    try {
      const j = await grade(w, DB.drills.scenario, ta.value, ctl.signal), met = w.r.map((_, i) => j?.met?.[i] === true); if (scored !== null && scored !== ta.value) renew(); met.forEach((m, i) => { $(`#rub-${i}`, root).checked = m; }); trusted = new Set(met.flatMap((m, i) => m ? [i] : [])); show();
      const fix = Array.isArray(j?.fix) ? j.fix.slice(0, 3) : [];
      out.innerHTML = `<div class="fb"><strong>Claude scored this ${met.filter(Boolean).length} of ${met.length}</strong><p>${esc(j?.good)}</p>${fix.length ? `<ul>${fix.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}${j?.better ? `<p><b>Stronger version:</b> ${esc(j.better)}</p>` : ''}<p class="mute small">Claude can be wrong. Check doctrine points against the reference. Adjust the ticks below, then save.</p></div>`;
    } catch (e) { hideAI(e); out.innerHTML = e?.code === 'cancelled' ? '' : `<p class="warn">${esc(aiError(e))}</p>`; }
    ctl = null; b.textContent = 'Get feedback from Claude';
  };
  return true;
}

export function overlayView(root, id) {
  const o = DB.O[id]; if (!o) return false; const past = S.ov[id], tm = timer('ov' + id, o.mins), put = keeper('ov', id, 'O:' + id), clk = run.timers['ov' + id], gap = Math.round((clk.gap || 0) / 60);
  root.innerHTML = `<p class="crumb"><a href="#event-${o.ev}">${EVENTS[o.ev].n}</a></p><h1 tabindex="-1">${esc(o.t)}</h1>
    <p class="mute">${esc(o.unit)}. ${o.items.length} scored items. <span id="best">${best(past)}</span></p>
    <p class="lead">${esc(o.intro)}</p>${missed(past, o.items)}<section class="order"><h2>From the order</h2><ol>${o.order.map(x => `<li>${esc(x)}</li>`).join('')}</ol></section>${termsBox(o.order.join(' '))}
    <div class="wbar">${tm.html}</div><p class="mute small" id="clock-note">The clock keeps running if your phone locks while you draw. It stops when you leave this page or close the app.</p>${gap ? `<p class="note" id="gap">The app closed while this clock was running, ${plural(gap, 'minute')} ago. <button class="link" id="gap-add" type="button">Count those ${plural(gap, 'minute')}</button> if you were still drawing.</p>` : ''}
    <button class="btn" id="reveal">I am done drawing. Show the model</button>
    <section id="model" hidden><h2 tabindex="-1" id="mo-h">Model overlay</h2><div class="row"><button class="btn ghost sm" id="zoom" aria-pressed="false">Enlarge</button><span class="mute small" id="zo-t">Enlarge it to read the small labels.</span></div><div class="sheet" id="sheet" tabindex="0" role="region" aria-label="Model overlay"><p class="mute pad">Loading the drawing</p></div><p class="mute small">On the map: brown lines are hills, blue is a stream, the wide tan line is a road and small gray squares are a town.</p>
      <h2>Score your drawing</h2><p>Tick an item only if it is drawn and labeled correctly.</p>${rubric(o.items, 'ovr')}<div class="row"><button class="btn" id="keep">Save score</button><strong class="num" id="sc-now">0%</strong></div><div id="kept" class="fb good" role="status" hidden></div><p class="mute small">Graphics are drawn by the Army's open-source MIL-STD-2525 renderer. Positions are approximate. Check details in FM 1-02.2.</p></section>`;
  tm.bind(root); if ($('#gap', root)) $('#gap-add', root).onclick = () => { clk.acc += clk.gap; delete clk.gap; $('#gap', root).remove(); $('#t-out', root).textContent = clock(tm.spent()); keepRun(); $('#t-go', root).focus(); }; $('#ovr', root).onchange = () => { $('#sc-now', root).textContent = pc(share(ticks(root, 'ovr'))) + '%'; $('#kept', root).hidden = true; $('#keep', root).textContent = 'Save score'; };
  const model = () => loadPictures().then(() => { const s = $('#sheet', root); if (s?.isConnected) s.innerHTML = `<svg viewBox="0 -54 936 684" role="img" aria-label="Model overlay for ${esc(o.t)}. The checklist below names everything on it.">${DB.M[id]}</svg>`; }).catch(() => { const s = $('#sheet', root); if (s) s.innerHTML = '<p class="warn pad">The drawing did not load. Check your connection and open this page again.</p>'; });
  $('#reveal', root).onclick = async () => {
    const m = tm.spent() / 60; if (m < o.mins * .15 && !await ask('Show the model now?', `${m < 1 ? 'The clock has hardly started.' : `You have worked for ${plural(Math.round(m), 'minute')}.`} Drawing it yourself first is what builds the skill.`, 'Show the model', 'Keep drawing')) return;
    tm.stop(); keepRun(); $('#model', root).hidden = false; $('#reveal', root).hidden = true; $('.wbar', root).hidden = $('#clock-note', root).hidden = true; model(); $('#model', root).scrollIntoView({ behavior: 'smooth' }); $('#mo-h', root).focus({ preventScroll: true });
  };
  $('#zoom', root).onclick = e => { const on = $('#sheet', root).classList.toggle('big'); e.target.textContent = on ? 'Fit to screen' : 'Enlarge'; e.target.setAttribute('aria-pressed', on); $('#zo-t', root).textContent = on ? 'Scroll sideways to see it all.' : 'Enlarge it to read the small labels.'; };
  $('#keep', root).onclick = async () => { const t = ticks(root, 'ovr'), miss = t.flatMap((x, i) => x ? [] : [i]), s = share(t), sec = tm.spent();
    if (sec < 60 && s > .5 && $('#keep', root).textContent !== 'Saved' && !await ask('Did you draw it?', 'The clock on this drawing never ran. Score only what is on your paper, or readiness will look better than it is.', 'Yes, save it', 'Go back')) return;
    put(s, miss, sec, { m: Math.round(sec) }); run.timers['ov' + id] = { acc: 0, on: 0 }; keepRun(); const k = $('#kept', root); k.innerHTML = savedNote(s, miss, '#event-' + o.ev); k.hidden = false; $('#best', root).textContent = best(S.ov[id]); $('#keep', root).textContent = 'Saved'; };
  return true;
}
