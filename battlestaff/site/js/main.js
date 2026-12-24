import { DB, loadData } from './data.js';
import { sync, loadLocal, connect, onChange, push } from './state.js';
import { hookPlan } from './plan.js';
import { initAI } from './ai.js';
import { $, $$, icon, fitScroll } from './ui.js';
import * as V from './views.js';
import * as P from './practice.js';
import * as L from './labs.js';
import { loadClass, courseView } from './course.js';

const NAV = [['home', 'Home', 'home'], ['plan', 'Study plan', 'plan'], ['course', 'Course days', 'course'], ['learn', 'Learn', 'learn'], ['cards', 'Flashcards', 'cards'], ['practice', 'Practice', 'practice'], ['events', 'Graded events', 'events'], ['labs', 'Labs', 'labs'], ['progress', 'Progress', 'progress'], ['library', 'Library', 'library'], ['setup', 'Setup', 'setup']];
const TABS = [['home', 'Home', 'home'], ['learn', 'Learn', 'learn'], ['cards', 'Cards', 'cards'], ['practice', 'Practice', 'practice'], ['more', 'More', 'more']];
const PARENT = { session: 'practice', event: 'events', write: 'events', overlay: 'events', symbols: 'labs', builder: 'labs', orders: 'labs', sequences: 'labs', risk: 'labs', clock: 'labs', matrix: 'labs' };
const PAGE = { home: V.homeView, plan: V.planView, course: courseView, learn: V.learnView, cards: P.cardsView, practice: V.practiceView, events: V.eventsView, labs: L.labsView, progress: V.progressView, library: V.libraryView, setup: V.setupView, more: V.moreView, session: P.sessionView, symbols: L.symbolsView, builder: L.builderView, orders: L.ordersView, sequences: L.sequencesView, risk: L.riskView, clock: L.clockView, matrix: L.matrixView };
const root = $('#view');
let first = true;
function route(focus = true) {
  const h = location.hash.slice(1), [a, ...rest] = h.split('-'), id = rest.join('-'); let ok = true;
  if (a === 'start' && P.homeOf(id)) { history.replaceState(history.state, '', P.homeOf(id)); route(focus); P.startTask(id); return; }
  root.className = 'v-' + (a || 'home');
  if (a === 'learn' && id) ok = V.lessonView(root, id); else if (a === 'course') courseView(root, +id || 0); else if (a === 'event') ok = V.eventView(root, id); else if (a === 'write') ok = P.writeView(root, id.replace('-', '_')); else if (a === 'overlay') ok = P.overlayView(root, id); else if (h === 'plan-kit') { V.planView(root); $('#kit', root).scrollIntoView(); } else if (h === 'setup-app') V.setupAt(root); else if (PAGE[a] && !id) PAGE[a](root); else { V.homeView(root); if (h && h !== 'home') ok = false; }
  if (ok === false) { root.className = 'v-home'; V.homeView(root); }
  const cur = ok === false || !a ? 'home' : PARENT[a] || a;
  $$('[data-nav]').forEach(x => { const on = x.dataset.nav === cur || (x.dataset.nav === 'more' && ['plan', 'course', 'events', 'labs', 'progress', 'library', 'setup'].includes(cur)); x.toggleAttribute('data-on', on); if (on) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
  if (!first && focus && !['setup-app', 'plan-kit'].includes(h)) { scrollTo(0, 0); $('h1', root)?.focus({ preventScroll: true }); } first = false;
}
function shell() {
  $('#rail-nav').innerHTML = NAV.filter(([k]) => k !== 'course' || DB.klass).map(([k, t, i]) => `<a href="#${k}" data-nav="${k}">${icon(i)}<span>${t}</span></a>`).join('');
  $('#tabs').innerHTML = TABS.map(([k, t, i]) => `<a href="#${k}" data-nav="${k}">${icon(i)}<span>${t}</span></a>`).join('');
  $('#find').innerHTML = icon('search') + '<span class="vh">Search</span>'; $('#find').onclick = V.openSearch; $('#find-rail').innerHTML = icon('search') + '<span>Search</span><kbd>/</kbd>'; $('#find-rail').onclick = V.openSearch;
}
const paintSync = () => { const e = $('#sync'); if (e) { e.textContent = { synced: 'Synced', local: 'On this device', error: 'Not saved online', slow: 'Offline', waiting: 'Connecting', starting: 'Connecting' }[sync.mode] || ''; e.dataset.s = sync.mode; } const s = $('#su-sync'); if (s) s.textContent = V.SYNC[sync.mode] || ''; };
const passive = () => { const a = location.hash.slice(1).split('-')[0]; return !['session', 'write', 'overlay', 'builder', 'matrix', 'clock', 'setup'].includes(a) && !(a === 'cards' && P.run.cards); };

async function start(kept) {
  loadLocal(); shell();
  try { await loadData((n, all) => { const e = $('#boot'); if (e) e.textContent = `Loading study content, ${n} of ${all}`; }); }
  catch { if (window.restart?.()) return; root.innerHTML = '<div class="empty"><h1 tabindex="-1">The study content did not load</h1><p>Check your connection, then try again.</p><button class="btn" id="again">Try again</button></div>'; $('#again').onclick = () => { root.innerHTML = '<p class="mute pad" id="boot">Loading study content</p>'; start(kept); }; return; }
  await loadClass(); if (DB.klass) shell(); hookPlan(); P.restoreRun();
  if (kept?.run) { Object.assign(P.run, kept.run); for (const k in P.run.timers) { const t = P.run.timers[k]; if (t.on && Date.now() - t.on > 36e5) t.on = 0; } }
  if (kept?.lab) { Object.assign(L.bstate, kept.lab.b); Object.assign(L.plan0, kept.lab.p); Object.assign(L.mx, kept.lab.m); }
  addEventListener('hashchange', () => { if ($('#dialog').open) $('#dialog').close(); route(); });
  addEventListener('keydown', e => { if ($('#dialog').open) return; if ((e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) && !e.target.matches('input,textarea,select')) { e.preventDefault(); V.openSearch(); return; } P.quizKeys(e); P.cardKeys(e); });
  addEventListener('pagehide', () => { P.keepRun(); push(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) P.keepRun(); }); addEventListener('app-offer', () => { if (location.hash.startsWith('#setup')) route(false); }); addEventListener('resize', fitScroll); new MutationObserver(fitScroll).observe(root, { childList: true });
  onChange(why => { if (why === 'sync') paintSync(); else if (why === 'remote' && passive()) route(false); });
  route(); paintSync(); initAI(); connect(); document.documentElement.classList.add('is-ready'); if (/[?&]again=/.test(location.search) && !window.failed) history.replaceState(history.state, '', location.pathname + location.hash);
}
// The website keeps a saved copy for days with no signal (sw.js). Inside claude.ai the page around the app does the loading.
if (!window.claude && 'serviceWorker' in navigator && /^http/.test(location.protocol)) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ run: P.run, lab: { b: L.bstate, p: L.plan0, m: L.mx } }));
if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
