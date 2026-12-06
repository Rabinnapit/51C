/* Tests for the optional accounts (src/js/core/10-account.js).

     node tools/test_account.js

   No network and no browser. Each "device" is a sandbox with its own storage that runs the real 00-namespace.js,
   01-store.js and 10-account.js; the account server is simulated (sign-up, sign-in, one row per account that is replaced
   only if the caller saw the current copy, exactly the rule the real table and the app agree on). The simulated server
   re-orders the keys of what it stores, as the real database does, and writes times the way the real one does
   (microseconds and "+00:00"), so comparing and addressing a saved copy is tested too.
   Run it after any change to 10-account.js or to what 01-store.js stamps. tools/check_content.py runs it as well. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const CORE = path.join(__dirname, '..', 'src', 'js', 'core');
const CODE = ['00-namespace.js', '01-store.js', '10-account.js'].map(function (f) { return { name: f, text: fs.readFileSync(path.join(CORE, f), 'utf8') }; });
const SECRET_KEY = 'sk-THIS-MUST-NEVER-LEAVE', PASSCODE = 'PASSCODE-9731';

let failed = 0, passed = 0;
function ok(cond, what) { if (cond) passed++; else { failed++; console.log('  FAIL: ' + what); } }
function eq(a, b, what) { const x = JSON.stringify(canon(a)), y = JSON.stringify(canon(b)); ok(x === y, what + (x === y ? '' : '\n        got      ' + x.slice(0, 300) + '\n        expected ' + y.slice(0, 300))); }
function canon(v) { if (Array.isArray(v)) return v.map(canon); if (v && typeof v === 'object') { const o = {}; Object.keys(v).sort().forEach(function (k) { o[k] = canon(v[k]); }); return o; } return v; }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function settle() { return sleep(140); }   // longer than every shortened timer in a sandbox plus the requests that follow

// ---------------------------------------------------------------- the simulated account server
function makeServer() {
  const users = {}, rows = {}, tokens = {}, refresh = {};
  let clock = Date.parse('2026-11-29T10:00:00Z'), seq = 0;
  const server = { requests: [], restDown: false, rows: rows, users: users };
  function stamp() { clock += 1000; return new Date(clock).toISOString().replace('Z', '') + '417+00:00'; }
  // the database keeps an object's keys shortest first, then in alphabetical order
  function jsonb(v) {
    if (Array.isArray(v)) return v.map(jsonb);
    if (v && typeof v === 'object') { const o = {}; Object.keys(v).sort(function (a, b) { return a.length - b.length || (a < b ? -1 : a > b ? 1 : 0); }).forEach(function (k) { o[k] = jsonb(v[k]); }); return o; }
    return v;
  }
  function res(status, json) { return { ok: status >= 200 && status < 300, status: status, text: function () { return Promise.resolve(json === undefined ? '' : JSON.stringify(json)); } }; }
  function userOut(u) { return { id: u.id, email: u.email, user_metadata: { name: u.name } }; }
  function grant(u) { const t = 'access-' + (++seq), r = 'refresh-' + seq; tokens[t] = u.id; refresh[r] = u.id; return { access_token: t, refresh_token: r, expires_in: 3600, user: userOut(u) }; }
  function byId(id) { return Object.keys(users).map(function (e) { return users[e]; }).filter(function (u) { return u.id === id; })[0]; }
  server.addUser = function (name, email, password) { users[email] = { id: 'user-' + (++seq), email: email, password: password, name: name }; return users[email]; };
  server.tokenFor = function (email) { return grant(users[email]); };
  // deleted from another device: the sign-ins already handed out stay good for a while, as they do on the real server
  server.dropUser = function (email) { const u = users[email]; delete rows[u.id]; delete users[email]; };
  // the server stops accepting the sign-ins it handed out (renewing still works)
  server.revokeAccess = function (email) { const u = users[email]; Object.keys(tokens).forEach(function (t) { if (tokens[t] === u.id) delete tokens[t]; }); };
  server.row = function (email) { const u = users[email]; return u ? rows[u.id] || null : null; };
  server.handle = function (url, o) {
    const u = new URL(url), p = u.pathname, q = u.searchParams, method = o.method || 'GET';
    const auth = String((o.headers && o.headers.Authorization) || '').replace(/^Bearer /, ''), who = tokens[auth];
    const body = o.body ? JSON.parse(o.body) : null;
    server.requests.push({ method: method, path: p, query: u.search, body: o.body || '' });
    if (!(o.headers && o.headers.apikey)) return res(401, { message: 'No API key found in request' });
    if (p === '/functions/v1/signup') {
      if (users[body.email]) return res(400, { error: 'That email already has an account. Sign in instead.' });
      server.addUser(body.name, body.email, body.password); return res(200, { ok: true });
    }
    if (p === '/auth/v1/token' && q.get('grant_type') === 'password') {
      const usr = users[body.email];
      return usr && usr.password === body.password ? res(200, grant(usr)) : res(400, { error_description: 'Invalid login credentials' });
    }
    if (p === '/auth/v1/token' && q.get('grant_type') === 'refresh_token') {
      const id = refresh[body.refresh_token]; if (!id || !byId(id)) return res(400, { error_description: 'Invalid Refresh Token: Refresh Token Not Found' });
      delete refresh[body.refresh_token]; return res(200, grant(byId(id)));
    }
    if (p === '/auth/v1/user') { if (!who || !byId(who)) return res(401, { msg: 'invalid JWT' }); if (method === 'PUT' && body && body.data && body.data.name != null) byId(who).name = body.data.name; return res(200, userOut(byId(who))); }
    if (p === '/auth/v1/logout') { delete tokens[auth]; return res(204); }
    if (p === '/functions/v1/delete-account') {
      if (!who || !byId(who)) return res(401, { error: 'Not signed in.' });
      const gone = byId(who); delete users[gone.email]; delete rows[who];   // the row goes with the account (on delete cascade)
      Object.keys(tokens).forEach(function (t) { if (tokens[t] === who) delete tokens[t]; });
      return res(200, { ok: true });
    }
    if (p === '/rest/v1/boardready_progress') {
      if (server.restDown) return res(503, { message: 'upstream unavailable' });
      if (!who) return res(401, { message: 'JWT expired' });
      const uidEq = String(q.get('user_id') || '').replace(/^eq\./, ''), atEq = String(q.get('updated_at') || '').replace(/^eq\./, '');
      if (method === 'GET') { const r = rows[who]; return res(200, r && (!uidEq || uidEq === who) ? [{ state: r.state, updated_at: r.updated_at }] : []); }
      if (method === 'POST') {
        if (body.user_id !== who) return res(403, { message: 'new row violates row-level security policy' });
        if (!byId(who)) return res(409, { code: '23503', details: 'Key is not present in table "users".', message: 'insert or update on table "boardready_progress" violates foreign key constraint "boardready_progress_user_id_fkey"' });
        if (rows[who]) return res(409, { message: 'duplicate key value violates unique constraint "boardready_progress_pkey"' });
        rows[who] = { state: jsonb(body.state), updated_at: stamp() }; return res(201, [{ updated_at: rows[who].updated_at }]);
      }
      if (method === 'PATCH') {
        const r = rows[who];
        if (!r || uidEq !== who || (q.has('updated_at') && atEq !== r.updated_at)) return res(200, []);   // nothing matched: nothing changed
        r.state = jsonb(body.state); r.updated_at = stamp(); return res(200, [{ updated_at: r.updated_at }]);
      }
    }
    return res(404, { message: 'not found: ' + method + ' ' + p });
  };
  return server;
}

// ---------------------------------------------------------------- one device
function makeDevice(server, opts) {
  opts = opts || {};
  const ls = Object.assign({}, opts.storage || {}), listeners = {}, docListeners = {};
  const dev = { toasts: [], modal: null, modals: [], redraws: 0, online: true, ls: ls };
  const sandbox = {
    console: console, URL: URL, AbortController: AbortController,
    // every wait in the app is shortened: the 4 s save delay, the 2.5 s check on opening, the 20 s request limit
    setTimeout: function (fn, ms) { return setTimeout(fn, Math.min(ms || 0, 20)); }, clearTimeout: clearTimeout,
    setInterval: function (fn, ms) { return setInterval(fn, Math.min(ms || 0, 10)); }, clearInterval: clearInterval,
    localStorage: { getItem: function (k) { return Object.prototype.hasOwnProperty.call(ls, k) ? ls[k] : null; }, setItem: function (k, v) { ls[k] = String(v); }, removeItem: function (k) { delete ls[k]; } },
    location: { hash: opts.hash || '', search: '', origin: 'http://localhost:8791', pathname: '/boardready/', href: '' },
    history: { replaceState: function (a, b, url) { dev.replaced = url; sandbox.location.hash = String(url).replace(/^[^#]*/, ''); } },
    navigator: { onLine: true },
    fetch: function (url, o) { return Promise.resolve().then(function () { if (!dev.online) throw new TypeError('Failed to fetch'); return server.handle(url, o || {}); }); },
    document: {
      visibilityState: 'visible',
      getElementById: function () { return null; }, querySelector: function () { return null; }, querySelectorAll: function () { return []; },
      addEventListener: function (evt, fn) { (docListeners[evt] = docListeners[evt] || []).push(fn); },
      body: { contains: function (box) { return !!(box && box.open); } }
    },
    addEventListener: function (evt, fn) { (listeners[evt] = listeners[evt] || []).push(fn); },
    CORB_DATA: { meta: { app_name: 'Board Ready', web: true, sync: { url: 'https://example.supabase.co', key: 'publishable-key', google: true, reset: false } },
      units: [{ id: 'all', default: true }, { id: '411' }, { id: '410' }] }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(CODE[0].text, sandbox, { filename: CODE[0].name });
  vm.runInContext(CODE[1].text, sandbox, { filename: CODE[1].name });
  const CORB = dev.CORB = sandbox.CORB;
  // the screens are not drawn here: a pop-up is recorded so the test can press one of its buttons
  function el() { return { open: true, className: '', style: {}, dataset: {}, appendChild: function () {}, classList: { toggle: function () {}, add: function () {} }, setAttribute: function () {}, addEventListener: function () {} }; }
  CORB.ui = {
    h: function () { return el(); }, icon: function () { return el(); },
    toast: function (msg) { dev.toasts.push(String(msg)); },
    modal: function (o) { CORB.ui.closeModal(); const box = el(); box.o = o; dev.modal = box; dev.modals.push(o.title); return box; },
    closeModal: function () { if (dev.modal) dev.modal.open = false; dev.modal = null; }
  };
  CORB.render = function () { dev.redraws++; };
  CORB.route = function () { return { id: dev.page || 'dashboard' }; };
  CORB.unit = function () { return CORB.get('profile.unit') || 'all'; };
  CORB.store.load();
  vm.runInContext(CODE[2].text, sandbox, { filename: CODE[2].name });
  dev.acct = CORB.account;
  dev.sandbox = sandbox;
  dev.fire = function (evt, arg) { (listeners[evt] || []).forEach(function (fn) { fn(arg || {}); }); };
  dev.fireDoc = function (evt) { (docListeners[evt] || []).forEach(function (fn) { fn({}); }); };
  dev.open = function () { CORB.emit('boot'); };                         // opening the app
  dev.offline = function () { dev.online = false; sandbox.navigator.onLine = false; };
  dev.backOnline = function () { dev.online = true; sandbox.navigator.onLine = true; dev.fire('online'); };
  dev.press = function (label) {                                          // press a button of the open pop-up
    const box = dev.modal; if (!box) throw new Error('no pop-up is open (wanted "' + label + '")');
    const a = (box.o.actions || []).filter(function (x) { return x.label === label; })[0]; if (!a) throw new Error('no button "' + label + '"');
    a.onClick(); CORB.ui.closeModal();
  };
  dev.session = function () { return JSON.parse(ls['b2b.account'] || 'null'); };
  dev.notes = function () { return JSON.parse(ls['corb.sync'] || 'null'); };
  dev.progress = function () { return JSON.parse(JSON.stringify(CORB.state.progress)); };
  return dev;
}
function seen(dev) { return Object.keys(dev.CORB.state.progress.seen || {}).sort().join(','); }
function rowSeen(row) { return Object.keys((row && row.state.progress.seen) || {}).sort().join(','); }
function quizRec(id, score) { return { id: id, score: score, total: 10 }; }

// ---------------------------------------------------------------- combining two copies
function mergeTests() {
  console.log('combining two copies');
  const d = makeDevice(makeServer()), M = d.acct._merge;
  function st(progress, extra) { return Object.assign({ version: 'corb-state-1', profile: {}, progress: progress, settings: {}, arcade: { best: {} }, meta: {} }, extra || {}); }
  let m, t, out;

  m = st({ seen: { a: '2026-11-01', b: '2026-11-20' }, bookmarks: { a: true, c: false } });
  t = st({ seen: { b: '2026-11-10', c: '2026-11-05' }, bookmarks: { c: true, d: true } });
  out = M(m, t);
  eq(out.progress.seen, { a: '2026-11-01', b: '2026-11-20', c: '2026-11-05' }, 'questions seen: every one from both, the later date');
  eq(out.progress.bookmarks, { a: true, c: true, d: true }, 'bookmarks: marked on either device stays marked');

  m = st({ srs: { x: { last: '2026-11-20', reps: 2, due: '2026-11-25' }, y: { last: '2026-11-10', reps: 5 }, z: { last: '2026-11-12', reps: 1 } } });
  t = st({ srs: { x: { last: '2026-11-18', reps: 4, due: '2026-11-30' }, y: { last: '2026-11-10', reps: 6 }, w: { last: '2026-11-01', reps: 1 } } });
  out = M(m, t);
  eq(out.progress.srs.x, { last: '2026-11-20', reps: 2, due: '2026-11-25' }, 'flashcard schedule: the card graded last');
  ok(out.progress.srs.y.reps === 6, 'flashcard schedule: same day, the copy with more repetitions');
  ok(out.progress.srs.z && out.progress.srs.w, 'flashcard schedule: cards from both devices');

  const q1 = Object.assign(quizRec('', 7), { ts: '2026-11-01T10:00:00.000Z' }), q2 = Object.assign(quizRec('', 9), { ts: '2026-11-03T10:00:00.000Z' }), q3 = Object.assign(quizRec('', 5), { ts: '2026-11-02T10:00:00.000Z' });
  out = M(st({ quiz: [q1, q2] }), st({ quiz: [q1, q3] }));
  eq(out.progress.quiz.map(function (r) { return r.score; }), [7, 5, 9], 'quiz runs: each once, oldest first');

  m = st({ notes: { a: 'mine newer', b: '', c: 'only here', e: 'no dates here' }, notesAt: { a: '2026-11-20T00:00:00Z', b: '2026-11-21T00:00:00Z' } });
  t = st({ notes: { a: 'theirs older', b: 'cleared later on the other device', d: 'only there', e: '' }, notesAt: { a: '2026-11-10T00:00:00Z', b: '2026-11-15T00:00:00Z', d: '2026-11-01T00:00:00Z' } });
  out = M(m, t);
  ok(out.progress.notes.a === 'mine newer', 'notes: the newer copy of a note');
  ok(out.progress.notes.b === '', 'notes: a note cleared later stays cleared');
  ok(out.progress.notes.c === 'only here' && out.progress.notes.d === 'only there', 'notes: notes from both devices');
  ok(out.progress.notes.e === 'no dates here', 'notes: with no dates, the copy that has text');
  out = M(t, m);
  ok(out.progress.notes.a === 'mine newer' && out.progress.notes.b === '' && out.progress.notes.e === 'no dates here', 'notes: the same result whichever side is "this device"');

  m = st({ games: { jeopardy: { best: 400, plays: 3, history: [{ ts: '2026-11-01T00:00:00Z', score: 400 }], board: { live: 1 } }, scen_a: { best: 80, plays: 1, history: [] } } });
  t = st({ games: { jeopardy: { best: 900, plays: 2, history: [{ ts: '2026-11-02T00:00:00Z', score: 900 }] }, scen_b: { best: 60, plays: 4, history: [] } } });
  out = M(m, t);
  ok(out.progress.games.jeopardy.best === 900 && out.progress.games.jeopardy.plays === 3 && out.progress.games.jeopardy.history.length === 2, 'games: the best score, the higher play count, both histories');
  ok(out.progress.games.scen_a && out.progress.games.scen_b, 'games: games from both devices');

  m = st({ path: { generated: '2026-11-20', days: 42, done: { t1: true }, primersRead: { p1: '2026-11-01' }, process: { c1: '2026-11-02', c2: false } } });
  t = st({ path: { generated: '2026-11-10', days: 30, done: { t9: true }, primersRead: { p2: '2026-11-03' }, process: { c2: '2026-11-04', c3: '2026-11-05' } } });
  out = M(m, t);
  ok(out.progress.path.days === 42, 'study plan: the plan made last');
  eq(out.progress.path.done, { t1: true }, 'study plan: ticks of an older plan do not mix into the newer one');
  eq(Object.keys(out.progress.path.primersRead).sort(), ['p1', 'p2'], 'primers read on either device');
  eq(Object.keys(out.progress.path.process).filter(function (k) { return out.progress.path.process[k]; }).sort(), ['c1', 'c2', 'c3'], 'packet checklist: ticked on either device');
  out = M(st({ path: { generated: '2026-11-20', done: { t1: true } } }), st({ path: { generated: '2026-11-20', done: { t2: true } } }));
  eq(out.progress.path.done, { t1: true, t2: true }, 'study plan: the same plan on both devices keeps the ticks of both');

  m = st({ regs: { checked: { a: true }, calc: { v: 1 } }, flashcards: { sessions: [{ ts: '2026-11-02T00:00:00Z', n: 5 }] }, mentor: [{ id: 'm1', ts: '2026-11-02T00:00:00Z', role: 'user' }], boards_live: { x: 1 }, projector: { y: 1 }, mockboard: null });
  t = st({ regs: { checked: { b: true } }, flashcards: { sessions: [{ ts: '2026-11-01T00:00:00Z', n: 3 }] }, mentor: [{ id: 'm0', ts: '2026-11-01T00:00:00Z', role: 'user' }], mockboard: { step: 2 } });
  out = M(m, t);
  eq(out.progress.regs.checked, { a: true, b: true }, 'regulation checklist: ticked on either device');
  ok(out.progress.flashcards.sessions.length === 2 && out.progress.flashcards.sessions[0].n === 3, 'flashcard sessions: both, oldest first');
  eq(out.progress.mentor.map(function (x) { return x.id; }), ['m0', 'm1'], 'mentor thread: both, oldest first');
  ok(!('boards_live' in out.progress) && !('projector' in out.progress), 'live board-room state is never part of a saved copy');

  m = st({}, { profile: { name: 'New Name', unit: '411', targetClass: '', started: '2026-11-10' }, meta: { profileAt: '2026-11-20T00:00:00Z' }, settings: { tts: false }, arcade: { best: { 'g@recruit': { best: 50, plays: 2, lastAt: '2026-11-20T00:00:00Z', last: 50 } } } });
  t = st({}, { profile: { name: 'Old Name', unit: '410', targetClass: 'II', started: '2026-10-01' }, meta: { profileAt: '2026-11-01T00:00:00Z' }, settings: { tts: true, ttsRate: 1.2 }, arcade: { best: { 'g@recruit': { best: 90, plays: 1, lastAt: '2026-11-01T00:00:00Z', last: 90 }, 'h@veteran': { best: 10, plays: 1 } } } });
  out = M(m, t);
  eq(out.profile, { name: 'New Name', unit: '411', targetClass: '', started: '2026-10-01' }, 'profile: the side that changed it last, and the earliest start date');
  eq(out.settings, { tts: false, ttsRate: 1.2 }, 'settings: this device first, the rest from the account');
  ok(out.arcade.best['g@recruit'].best === 90 && out.arcade.best['g@recruit'].plays === 2 && out.arcade.best['g@recruit'].last === 50 && out.arcade.best['h@veteran'], 'Arcade: the best score of both');
  out = M(st({}, { profile: { name: '', unit: '', targetClass: '' } }), t);
  ok(out.profile.name === 'Old Name' && out.profile.targetClass === 'II', 'profile: a device with no profile takes the account\'s');

  // "Reset my progress"
  m = st({ seen: {} }, { meta: { resetAt: '2026-11-20T00:00:00.000Z', updatedAt: '2026-11-20T00:00:00.001Z' } });
  t = st({ seen: { old: '2026-11-01' } }, { meta: { updatedAt: '2026-11-10T00:00:00.000Z' } });
  eq(M(m, t).progress.seen, {}, 'a reset made after the other device last changed stands');
  eq(M(t, m).progress.seen, {}, 'a reset stands whichever side is "this device"');
  t = st({ seen: { newer: '2026-11-25' } }, { meta: { updatedAt: '2026-11-25T00:00:00.000Z' } });
  eq(M(m, t).progress.seen, { newer: '2026-11-25' }, 'work done after a reset is kept');
  t = st({ seen: { legacy: '2026-10-01' } }, { meta: {} });
  eq(M(m, t).progress.seen, { legacy: '2026-10-01' }, 'progress with no date (made before accounts existed) is never dropped by a reset');

  // combining again changes nothing
  m = st({ seen: { a: '2026-11-01' }, quiz: [q1], notes: { a: 'x' }, notesAt: { a: '2026-11-20T00:00:00Z' }, bookmarks: { a: true } });
  t = st({ seen: { b: '2026-11-02' }, quiz: [q2], notes: { b: 'y' }, notesAt: { b: '2026-11-21T00:00:00Z' }, games: { g: { best: 1, plays: 1, history: [] } } });
  const once = M(m, t), twice = M(once, t), other = M(t, m);
  eq(twice.progress, once.progress, 'combining a second time changes nothing');
  eq(other.progress, once.progress, 'both devices arrive at the same progress');
}

// ---------------------------------------------------------------- devices and one account
async function syncTests() {
  console.log('devices and one account');
  const server = makeServer();
  const EMAIL = 'candidate@example.com', PW = 'correct-horse-1';

  // 1. a candidate with progress from before accounts existed makes an account
  // this device still holds the removed AI connector's key and address from an older version: loading deletes both
  const A = makeDevice(server, { storage: { 'corb.secret.v1': JSON.stringify({ apiKey: SECRET_KEY }),
    'corb.state.v1': JSON.stringify({ version: 'corb-state-1', settings: { connector: { provider: 'openai', baseUrl: 'https://endpoint.example/v1', model: 'm' } } }) } });
  ok(!('corb.secret.v1' in A.ls) && !('connector' in A.CORB.state.settings) && String(A.ls['corb.state.v1']).indexOf('endpoint.example') < 0, 'an old AI connector key and address are deleted from the device on load');
  A.CORB.state.progress.seen = { q1: '2026-11-01' };               // no date on it: made before 1.3.0
  A.CORB.state.progress.notes = { q1: 'legacy note' };
  A.CORB.state.settings.boardPasscode = PASSCODE; A.CORB.state.settings.voice = 'Microsoft Aria'; A.CORB.state.settings.theme = 'dark';
  A.CORB.state.progress.boards_live = { secretRoom: 1 };
  let r = await A.acct.signUp('Casey Candidate', EMAIL, PW);
  ok(r === 'saved', 'a new account takes this device\'s progress (got ' + r + ')');
  ok(A.acct.signedIn() && A.acct.firstName() === 'Casey', 'signed in, and the account knows the name');
  ok(rowSeen(server.row(EMAIL)) === 'q1', 'the account holds the progress');
  ok(A.CORB.get('profile.name') === 'Casey Candidate', 'the name on the account greets a reader who had none');
  ok(A.modals.length === 0, 'no question was asked');

  // 2. a second, fresh device signs in and gets everything
  const B = makeDevice(server);
  r = await B.acct.signIn('  Candidate@Example.com ', PW);
  ok(r === 'restored', 'a fresh device takes the account\'s progress (got ' + r + ')');
  ok(seen(B) === 'q1' && B.CORB.state.progress.notes.q1 === 'legacy note', 'the second device has the progress and the notes');
  ok(B.redraws === 1 && B.modals.length === 0, 'the page is redrawn once and no question is asked');
  ok(B.CORB.state.settings.voice === undefined && !B.CORB.state.settings.connector && !B.CORB.state.settings.boardPasscode, 'voice, AI connector and passcode did not travel');

  // 3. a change is saved a few seconds later, and the other device gets it on opening
  B.CORB.set('progress.seen.q2', '2026-11-29');
  await settle();
  ok(rowSeen(server.row(EMAIL)) === 'q1,q2', 'a change is saved to the account by itself');
  ok(B.notes().lastLocal === B.CORB.state.meta.updatedAt, 'the device remembers what it saved');
  const before = server.requests.length;
  B.CORB.set('progress.lastView', { id: 'library', ts: new Date().toISOString() });   // looking at a page is not progress
  B.CORB.set('profile.theme', 'dark');
  await settle();
  ok(server.requests.length === before, 'looking around and changing the theme send nothing');
  A.open(); await settle();
  ok(seen(A) === 'q1,q2', 'the first device gets the change when the app is opened');
  ok(A.toasts.some(function (t) { return /progress from your account/i.test(t); }), 'and says so');
  ok(A.CORB.state.settings.boardPasscode === PASSCODE && A.CORB.state.progress.boards_live, 'this device\'s passcode and live board stay where they are');

  // 4. both devices study while one is offline: nothing is lost
  A.offline();
  A.CORB.set('progress.seen.q3', '2026-11-29'); A.CORB.setNote('q3', 'written offline');
  A.CORB.sandboxQuiz = Object.assign(quizRec('', 6), { ts: '2026-11-29T11:00:00.000Z' }); A.CORB.push('progress.quiz', A.CORB.sandboxQuiz);
  await settle();
  B.CORB.set('progress.seen.q4', '2026-11-29'); B.CORB.set('progress.bookmarks.q4', true);
  B.CORB.push('progress.quiz', Object.assign(quizRec('', 8), { ts: '2026-11-29T11:05:00.000Z' }));
  await settle();
  ok(rowSeen(server.row(EMAIL)) === 'q1,q2,q4', 'the online device saved; the offline one could not');
  A.backOnline(); await settle();
  ok(seen(A) === 'q1,q2,q3,q4', 'back online, the offline device has both sets of work');
  ok(rowSeen(server.row(EMAIL)) === 'q1,q2,q3,q4' && server.row(EMAIL).state.progress.quiz.length === 2, 'and so does the account');
  ok(server.row(EMAIL).state.progress.notes.q3 === 'written offline', 'the note written offline reached the account');
  B.open(); await settle();
  ok(seen(B) === 'q1,q2,q3,q4' && B.CORB.state.progress.quiz.length === 2 && B.CORB.state.progress.bookmarks.q4 === true, 'the other device catches up when it is opened');
  ok(A.modals.length === 0 && B.modals.length === 0, 'still no question asked');
  const calm = server.requests.length;
  A.open(); B.open(); await settle();
  ok(server.requests.filter(function (q, i) { return i >= calm && q.method !== 'GET'; }).length === 0, 'two devices that are level only look, they do not save again');

  // 5. signing in on a device that has other progress asks once
  const C = makeDevice(server);
  C.CORB.set('progress.seen.q9', '2026-11-28');
  let pending = C.acct.signIn(EMAIL, PW); await settle();
  ok(C.modal && C.modal.o.title === 'You have progress in two places', 'a device with other progress is asked what to do');
  C.press('Combine both'); r = await pending;
  ok(r === 'combined' && seen(C) === 'q1,q2,q3,q4,q9' && rowSeen(server.row(EMAIL)) === 'q1,q2,q3,q4,q9', '"Combine both" keeps everything, here and in the account');

  const D = makeDevice(server);
  D.CORB.set('progress.seen.q10', '2026-11-28');
  pending = D.acct.signIn(EMAIL, PW); await settle();
  D.press('Use my account only'); r = await pending;
  ok(r === 'restored' && seen(D) === 'q1,q2,q3,q4,q9' && rowSeen(server.row(EMAIL)) === 'q1,q2,q3,q4,q9', '"Use my account only" drops this device\'s progress and leaves the account as it was');

  const E = makeDevice(server);
  E.CORB.set('progress.seen.q11', '2026-11-28');
  pending = E.acct.signIn(EMAIL, PW); await settle();
  E.CORB.ui.closeModal(); r = await pending;                       // closed with the x
  ok(r === 'combined' && /q11/.test(seen(E)) && /q11/.test(rowSeen(server.row(EMAIL))), 'closing the question combines, so nothing is lost');

  const F = makeDevice(server);                                   // only looked at a primer and played the Arcade
  F.CORB.set('progress.path.primersLast', 'p1'); F.CORB.set('progress.lastView', { id: 'primers' });
  r = await F.acct.signIn(EMAIL, PW);
  ok(r === 'restored' && F.modals.length === 0, 'a device that was only looked around on is not asked anything');
  const G = makeDevice(server, { storage: { 'boardready.arcade.v1': JSON.stringify({ 'g@recruit': { best: 77, plays: 1, lastAt: '2026-11-28T00:00:00Z' } }) } });
  pending = G.acct.signIn(EMAIL, PW); await settle();
  ok(G.modal && G.modal.o.title === 'You have progress in two places', 'Arcade scores count as progress');
  G.press('Combine both'); await pending;
  ok(server.row(EMAIL).state.arcade.best['g@recruit'].best === 77, 'and reach the account');

  // 6. signing out and in again on the same device carries on without a question
  A.open(); await settle();
  A.acct.signOut(); await sleep(30);
  ok(!A.acct.signedIn() && A.notes() && seen(A).indexOf('q11') >= 0, 'signing out keeps the progress on the device');
  A.CORB.set('progress.seen.q12', '2026-11-29'); await settle();
  ok(!/q12/.test(rowSeen(server.row(EMAIL))), 'signed out, nothing is sent');
  const asked = A.modals.length;
  r = await A.acct.signIn(EMAIL, PW);
  ok(r === 'saved' && A.modals.length === asked && /q12/.test(rowSeen(server.row(EMAIL))), 'signing in again saves what was done meanwhile, with no question (got ' + r + ')');

  // 7. nothing secret ever left the device
  const sent = server.requests.map(function (q) { return q.body; }).join('\n'), stored = JSON.stringify(server.rows);
  ok(sent.indexOf(SECRET_KEY) < 0 && stored.indexOf(SECRET_KEY) < 0, 'the AI connector key was never sent');
  ok(sent.indexOf(PASSCODE) < 0 && sent.indexOf('endpoint.example') < 0 && sent.indexOf('Microsoft Aria') < 0 && sent.indexOf('secretRoom') < 0, 'nor the passcode, the endpoint, the voice or the live board');
  ok(!('connector' in server.row(EMAIL).state.settings) && !('theme' in server.row(EMAIL).state.settings) && !('role' in server.row(EMAIL).state.profile), 'the saved copy has no connector, theme or role');
  ok(server.requests.every(function (q) { return q.path.indexOf('/rest/v1/progress') < 0; }), 'B2B Exam Prep\'s own table is never touched');

  // 8. "Reset my progress" on one device empties the others, but never work done after it
  await sleep(5);
  B.open(); await settle();
  B.offline(); B.CORB.set('progress.seen.q20', '2026-11-29'); await sleep(5);      // before the reset, unsent
  A.CORB.store.resetProgress(); await settle();
  ok(rowSeen(server.row(EMAIL)) === '' && seen(A) === '', 'a reset empties the account too');
  B.backOnline(); await settle();
  ok(seen(B) === '', 'a device whose unsent work is older than the reset is emptied');
  C.offline(); await sleep(5); C.CORB.set('progress.seen.q21', '2026-11-29'); C.backOnline(); await settle();
  ok(/q21/.test(seen(C)), 'work done after the reset is kept');

  // 9. two devices sign in to a brand-new account at the same moment
  const server2 = makeServer(); server2.addUser('Two Devices', 'two@example.com', PW);
  const H = makeDevice(server2), I = makeDevice(server2);
  H.CORB.set('progress.seen.h1', '2026-11-29'); I.CORB.set('progress.seen.i1', '2026-11-29');
  const both = [H.acct.signIn('two@example.com', PW), I.acct.signIn('two@example.com', PW)];
  await settle();
  [H, I].forEach(function (dev) { if (dev.modal) dev.press('Combine both'); });
  const rs = await Promise.all(both);
  ok(rs.slice().sort().join(',') === 'combined,saved' && rowSeen(server2.row('two@example.com')) === 'h1,i1', 'the second one finds the first one\'s copy and combines (got ' + rs.join(',') + ')');

  // 10. the account server is unreachable right after signing in: signed in, and matched later by itself
  const server3 = makeServer(); server3.addUser('Slow Net', 'slow@example.com', PW);
  const J = makeDevice(server3); J.CORB.set('progress.seen.j1', '2026-11-29');
  server3.restDown = true;
  r = await J.acct.signIn('slow@example.com', PW);
  ok(r === 'pending' && J.acct.signedIn() && !J.notes(), 'signed in although the progress could not be matched yet (got ' + r + ')');
  server3.restDown = false;
  J.CORB.set('progress.seen.j2', '2026-11-29'); await settle();
  ok(rowSeen(server3.row('slow@example.com')) === 'j1,j2', 'the next change matches the progress and saves it');
  r = await J.acct.signIn('slow@example.com', 'wrong-password').then(function () { return 'signed in'; }, function (e) { return e.message; });
  ok(/do not match/.test(r), 'a wrong password says so plainly');

  // 11. one sign-in for both apps: B2B Exam Prep's own notes in the shared sign-in are never changed
  const server4 = makeServer(); const u4 = server4.addUser('Shared Session', 'shared@example.com', PW), g4 = server4.tokenFor('shared@example.com');
  const b2bSession = { name: 'Shared Session', email: 'shared@example.com', uid: u4.id, access: 'expired', refresh: g4.refresh_token, exp: Date.now() - 1000, lastSync: 'B2B-LAST-SYNC', lastLocal: 'B2B-LAST-LOCAL' };
  const K = makeDevice(server4, { storage: { 'b2b.account': JSON.stringify(b2bSession) } });
  ok(K.acct.signedIn() && K.acct.email() === 'shared@example.com', 'signed in to B2B Exam Prep in this browser means signed in to Board Ready');
  K.CORB.set('progress.seen.k1', '2026-11-29');
  K.open(); await settle();
  ok(rowSeen(server4.row('shared@example.com')) === 'k1', 'Board Ready saves to its own table with that sign-in');
  ok(K.toasts.filter(function (t) { return /signed in as shared@example\.com/.test(t) && /saved to your account/.test(t); }).length === 1, 'and tells the reader once, because this app never showed them a sign-in');
  K.open(); await settle();
  ok(K.toasts.filter(function (t) { return /signed in as/.test(t); }).length === 1, 'it does not say it again on the next opening');
  ok(K.session().lastSync === 'B2B-LAST-SYNC' && K.session().lastLocal === 'B2B-LAST-LOCAL' && K.session().access !== 'expired', 'the sign-in was renewed and B2B Exam Prep\'s own notes are untouched');
  ok(K.notes().uid === u4.id && K.notes().lastSync, 'Board Ready keeps its own notes apart');
  K.acct.signOut(); await sleep(30);
  ok(!K.session(), 'signing out here signs out of both apps in this browser');
  r = await K.acct.signIn('shared@example.com', PW);
  ok(K.session().lastSync === 'B2B-LAST-SYNC' && K.session().lastLocal === 'B2B-LAST-LOCAL', 'signing in again here gives B2B Exam Prep its notes back, so it has nothing to ask');
  server4.addUser('Someone Else', 'else@example.com', PW);
  K.acct.signOut(); await sleep(30);
  r = await K.acct.signIn('else@example.com', PW);
  ok(K.session().lastSync === '' && K.session().lastLocal === '', 'another account on the same device does not inherit them');
  K.acct.signOut(); await sleep(30);
  r = await K.acct.signIn('shared@example.com', PW);
  K.ls['b2b.account'] = ''; delete K.ls['b2b.account']; K.fire('storage', { key: 'b2b.account' });
  ok(!K.acct.signedIn(), 'signing out in B2B Exam Prep signs Board Ready out too');

  // 12. back from Google: the sign-in arrives in the address and is taken out of it before the app starts
  const server5 = makeServer(); server5.addUser('Google Person', 'google@example.com', PW); const g5 = server5.tokenFor('google@example.com');
  const L = makeDevice(server5, { hash: '#access_token=' + g5.access_token + '&expires_in=3600&refresh_token=' + g5.refresh_token + '&token_type=bearer' });
  ok(L.replaced === '/boardready/#/dashboard', 'the address is cleaned before the app reads it');
  L.CORB.set('progress.seen.g1', '2026-11-29');
  L.open(); await settle();
  ok(L.acct.signedIn() && L.acct.email() === 'google@example.com' && rowSeen(server5.row('google@example.com')) === 'g1', 'the Google sign-in is finished and the progress saved');
  const N = makeDevice(server5, { hash: '#error=access_denied&error_description=The+user+denied+access' });
  N.open(); await settle();
  ok(!N.acct.signedIn() && N.toasts.some(function (t) { return /denied access/.test(t); }), 'a refused Google sign-in is explained');

  // 13. deleting the account
  r = await L.acct.deleteAccount().then(function () { return 'deleted'; }, function (e) { return e.message; });
  ok(r === 'deleted' && !server5.users['google@example.com'] && !Object.keys(server5.rows).length, 'the account and its saved progress are gone');
  ok(!L.acct.signedIn() && !L.notes() && seen(L) === 'g1', 'the device is signed out and keeps its progress');

  // 14. a sign-in that the server no longer accepts signs the device out instead of failing forever
  const server6 = makeServer(); const u6 = server6.addUser('Gone', 'gone@example.com', PW);
  const O = makeDevice(server6, { storage: { 'b2b.account': JSON.stringify({ name: 'Gone', email: 'gone@example.com', uid: u6.id, access: 'old', refresh: 'no-longer-valid', exp: Date.now() - 1000, lastSync: '', lastLocal: '' }) } });
  O.open(); await settle();
  ok(!O.acct.signedIn(), 'an expired sign-in ends quietly');

  // 15. the account is deleted on one device while another is still signed in
  const server7 = makeServer(); server7.addUser('Two Phones', 'phones@example.com', PW);
  const P = makeDevice(server7), Q = makeDevice(server7);
  P.CORB.set('progress.seen.p1', '2026-11-29');
  await P.acct.signIn('phones@example.com', PW); await Q.acct.signIn('phones@example.com', PW); await settle();
  server7.dropUser('phones@example.com');                          // what "Delete my account" on the other phone does
  const beforeGone = server7.requests.length;
  Q.CORB.set('progress.seen.q1', '2026-11-29'); await settle();
  ok(!Q.acct.signedIn() && !Q.notes(), 'the other device signs out by itself');
  ok(Q.toasts.some(function (t) { return /no longer exists/.test(t); }) && /p1/.test(seen(Q)) && /q1/.test(seen(Q)), 'it says why, and keeps its progress');
  const afterGone = server7.requests.length;
  Q.CORB.set('progress.seen.q2', '2026-11-29'); await settle();
  ok(server7.requests.length === afterGone && afterGone - beforeGone <= 3, 'and it stops asking the server (' + (afterGone - beforeGone) + ' requests, then none)');

  // 16. the server refuses a sign-in the device still thinks is good: the device renews it and carries on
  const server8 = makeServer(); server8.addUser('Renew Me', 'renew@example.com', PW);
  const R = makeDevice(server8);
  await R.acct.signIn('renew@example.com', PW); await settle();
  server8.revokeAccess('renew@example.com');
  R.CORB.set('progress.seen.r1', '2026-11-29'); await settle();
  ok(R.acct.signedIn() && !/r1/.test(rowSeen(server8.row('renew@example.com'))), 'the refused save leaves the device signed in');
  R.CORB.set('progress.seen.r2', '2026-11-29'); await settle();
  ok(rowSeen(server8.row('renew@example.com')) === 'r1,r2' && !R.acct.error, 'the next save renews the sign-in and gets through');
}

(async function () {
  try { mergeTests(); await syncTests(); }
  catch (e) { failed++; console.log('  ERROR: ' + (e && e.stack || e)); }
  console.log((failed ? 'FAILED: ' + failed + ' of ' : 'OK: all ') + (passed + failed) + ' account checks' + (failed ? '' : ' pass'));
  process.exit(failed ? 1 : 0);
})();
