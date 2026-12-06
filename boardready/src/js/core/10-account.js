/* CORE-10-ACCOUNT (web edition only; tools/build.py leaves this file out of the single-file editions)
   Optional accounts, the same ones as B2B Exam Prep. A reader who signs in (an email address and a password, or Google
   when meta.sync.google is on) gets their Board Ready progress saved to the account a few seconds after every change
   and brought back on any other phone or computer where they sign in. Sign-up, sign-in and the account screen are
   pop-ups; the top bar shows the account button. Nothing is sent until the reader signs in, and the app works the same
   without an account.
   Backend: the Supabase project 51C (meta.sync: url, publishable key, google, reset), shared with B2B Exam Prep. Board
   Ready's row lives in its own table, boardready_progress (supabase/migrations/): each signed-in reader can read and
   write only their own row. The signup function creates accounts that work at once; delete-account removes the
   caller's account and, through the foreign key, both apps' saved progress.
   One sign-in for both apps: the two apps are served from the same website, so they share the session in this browser
   (localStorage b2b.account {name, email, uid, access, refresh, exp, lastSync, lastLocal}; the last two are B2B's own
   sync notes and are passed through untouched). Board Ready's sync notes are in corb.sync {uid, lastSync, lastLocal}.
   What is saved: profile (name, organization, warrant class, start date), progress, the settings that are not secrets,
   and the Arcade's best scores. The board room passcode never leaves the device.
   Two rules B2B's module does not have: a save never overwrites a newer copy in the account (it is sent only if the
   account still holds the copy this device last saw; otherwise the two are combined first), and two devices that both
   changed are combined, record by record, instead of asking the reader to throw one away. */
(function () {
  'use strict';
  var CORB = window.CORB;
  var SESSION = 'b2b.account', SYNC = 'corb.sync', ASK = 'corb.acctAsk', B2B_NOTES = 'corb.b2bSync', HERE = 'corb.signedHere';
  var TABLE = 'boardready_progress', ARCADE_BEST = 'boardready.arcade.v1', STATE_V = 'corb-state-1';
  var LOCAL_PROGRESS = { boards_live: 1, projector: 1 };                                             // live board-room state stays on the device
  // secrets and this device's own choices (a voice exists on one device only); connector: the removed AI connector's
  // settings, which core/01-store.js deletes on load, never travel either way
  var LOCAL_SETTINGS = { connector: 1, boardPasscode: 1, projector: 1, termsAccepted: 1, theme: 1, voice: 1 };
  var acct = CORB.account = { error: '' };

  function meta() { return (CORB.DATA && CORB.DATA.meta) || {}; }
  function cfg() { return meta().sync || {}; }
  function appName() { return CORB.appName ? CORB.appName() : 'Board Ready'; }
  function read(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  function write(key, v) { try { if (v) localStorage.setItem(key, JSON.stringify(v)); else localStorage.removeItem(key); } catch (e) {} }
  function load() { return read(SESSION); }
  function save(s) { write(SESSION, s); }
  function notes() { return read(SYNC); }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function clone(v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); }
  function enc(v) { return encodeURIComponent(v); }

  acct.ready = function () { var c = cfg(); return !!(c.url && c.key); };
  acct.signedIn = function () { var s = load(); return !!(s && s.refresh); };
  acct.email = function () { var s = load(); return (s && s.email) || ''; };
  acct.name = function () { var s = load(); return (s && s.name) || ''; };
  acct.firstName = function () { return acct.name().trim().split(/\s+/)[0] || ''; };
  acct.lastSync = function () { var s = load(), n = notes(); return (s && n && n.uid === s.uid && n.lastSync) || ''; };
  function initials() {
    var w = (acct.name() || acct.email().replace(/@.*/, '')).split(/[\s._-]+/).filter(Boolean);
    return ((w[0] || '?').charAt(0) + (w.length > 1 ? w[w.length - 1].charAt(0) : '')).toUpperCase();
  }
  function changed() { CORB.emit('change', { path: 'account' }); }
  function home() { return location.origin + location.pathname; }

  // ---- talking to Supabase (plain fetch: no library) ----
  function friendly(msg, status) {
    if (/invalid login credentials/i.test(msg)) return 'That email and password do not match an account.';
    if (/provider is not enabled/i.test(msg)) return 'Google sign-in is not switched on yet.';
    if (status === 429) return 'Too many tries. Wait a minute and try again.';
    return msg;
  }
  function call(path, o) {
    var c = cfg();
    if (!c.url || !c.key) return Promise.reject(new Error('Accounts are not set up in this copy.'));
    var headers = { apikey: c.key, 'Content-Type': 'application/json' };
    if (o.token) headers.Authorization = 'Bearer ' + o.token;
    Object.keys(o.headers || {}).forEach(function (k) { headers[k] = o.headers[k]; });
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 20000) : 0;
    return fetch(c.url + path, { method: o.method || 'GET', headers: headers, body: o.body ? JSON.stringify(o.body) : undefined, signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        clearTimeout(timer);
        return r.text().then(function (txt) {
          var j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) {}
          if (!r.ok) {
            var err = new Error(friendly((j && (j.error_description || j.msg || j.message || j.error)) || 'Error ' + r.status, r.status)); err.status = r.status; err.code = (j && j.code) || '';
            // the table refused a sign-in this device still thinks is good: renew it before the next try (a refused renewal signs out)
            if (r.status === 401 && o.token && path.indexOf('/rest/') === 0) { var cur = load(); if (cur) { cur.exp = 0; save(cur); } }
            throw err;
          }
          return j;
        });
      }, function () {
        clearTimeout(timer);
        throw new Error(navigator.onLine === false ? 'You are offline. Try again when you have a connection.' : 'Could not reach the account server. Try again in a moment.');
      });
  }
  // B2B Exam Prep reads the same session, so its own two fields (lastSync, lastLocal) are kept as they are. Signing out
  // here removes the session, and those two fields with it; they are set aside (corb.b2bSync) and put back when the
  // same account signs in again here, so B2B Exam Prep does not ask "which progress should we keep?" for nothing.
  function setAside(s) { if (s && s.uid) write(B2B_NOTES, { uid: s.uid, lastSync: s.lastSync || '', lastLocal: s.lastLocal || '' }); }
  function keep(j, email) {
    var prev = load() || {}, md = (j.user && j.user.user_metadata) || {};
    var uid = (j.user && j.user.id) || prev.uid || '', same = !!prev.uid && prev.uid === uid;
    var aside = same ? prev : read(B2B_NOTES), mine = !!(aside && aside.uid === uid);
    var s = { name: md.name || md.full_name || (same && prev.name) || '', email: email || (j.user && j.user.email) || (same && prev.email) || '', uid: uid,
      access: j.access_token, refresh: j.refresh_token, exp: Date.now() + ((j.expires_in || 3600) - 60) * 1000,
      lastSync: mine ? aside.lastSync || '' : '', lastLocal: mine ? aside.lastLocal || '' : '' };
    save(s); return s;
  }
  // a valid access token, refreshed when it is about to run out; a refused refresh signs the reader out on this device
  function session() {
    var s = load();
    if (!s || !s.refresh) return Promise.reject(new Error('Not signed in.'));
    if (s.access && Date.now() < s.exp) return Promise.resolve(s);
    return call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh } })
      .then(function (j) { return keep(j, s.email); }, function (e) {
        var now = load();   // another tab, or B2B Exam Prep, may have renewed the shared sign-in a moment ago: use that
        if (now && now.refresh && now.refresh !== s.refresh && now.access && Date.now() < now.exp) return now;
        if (e.status === 400 || e.status === 401) { setAside(now || s); save(null); changed(); }
        throw e;
      });
  }

  // ---- what is saved to the account, and putting a saved copy back ----
  function arcadeBest() { var b = read(ARCADE_BEST); return isObj(b) ? b : {}; }
  function snapshot() {
    var st = CORB.state || {}, p = {}, se = {}, pr = st.profile || {}, m = st.meta || {};
    Object.keys(st.progress || {}).forEach(function (k) { if (!LOCAL_PROGRESS[k]) p[k] = st.progress[k]; });
    Object.keys(st.settings || {}).forEach(function (k) { if (!LOCAL_SETTINGS[k]) se[k] = st.settings[k]; });
    return clone({ version: STATE_V, app: 'boardready', appVersion: CORB.VERSION,
      profile: { name: pr.name || '', unit: pr.unit || '', targetClass: pr.targetClass || '', started: pr.started || '' },
      progress: p, settings: se, arcade: { best: arcadeBest() },
      meta: { updatedAt: m.updatedAt || '', profileAt: m.profileAt || '', resetAt: m.resetAt || '' } });
  }
  function okState(s) { return isObj(s) && s.version === STATE_V && isObj(s.progress); }
  var applying = false;
  // Replace this device's progress with a saved copy. Secrets, live board-room state and the look of the app stay as they are.
  function applyState(s, redraw) {
    applying = true;
    try {
      var st = CORB.state, fresh = clone(s.progress) || {};
      var base = { seen: {}, srs: {}, quiz: [], boards: [], games: {}, notes: {}, notesAt: {}, bookmarks: {}, path: {}, mentor: [] };
      Object.keys(base).forEach(function (k) { if (fresh[k] == null || Array.isArray(fresh[k]) !== Array.isArray(base[k]) || typeof fresh[k] !== 'object') fresh[k] = base[k]; });
      Object.keys(LOCAL_PROGRESS).forEach(function (k) { if (st.progress && st.progress[k] != null) fresh[k] = st.progress[k]; else delete fresh[k]; });
      st.progress = fresh;
      var pr = isObj(s.profile) ? s.profile : {}, units = (CORB.DATA.units || []).map(function (u) { return u.id; });
      if (typeof pr.name === 'string' && pr.name.trim()) st.profile.name = pr.name.slice(0, 60);
      if (typeof pr.unit === 'string' && units.indexOf(pr.unit) >= 0) st.profile.unit = pr.unit;
      if (typeof pr.targetClass === 'string' && ['', 'I', 'II', 'III', 'IV'].indexOf(pr.targetClass) >= 0) st.profile.targetClass = pr.targetClass;
      if (typeof pr.started === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(pr.started)) st.profile.started = pr.started;
      var se = isObj(s.settings) ? s.settings : {};
      Object.keys(se).forEach(function (k) { if (!LOCAL_SETTINGS[k]) st.settings[k] = clone(se[k]); });
      if (s.arcade && isObj(s.arcade.best)) write(ARCADE_BEST, s.arcade.best);
      var m = isObj(s.meta) ? s.meta : {};
      st.meta = st.meta || {};
      st.meta.updatedAt = m.updatedAt || ''; st.meta.profileAt = m.profileAt || ''; st.meta.resetAt = m.resetAt || '';
      CORB.store.persistNow();
      CORB.emit('change', { path: '*' });
      Array.prototype.forEach.call(document.querySelectorAll('.unit-select'), function (el) { try { el.value = CORB.unit(); } catch (e) {} });
      if (redraw) CORB.render();
    } finally { applying = false; }
  }

  // ---- combining two copies (this device's and the account's) so that neither loses work ----
  function later(a, b) { a = a == null ? '' : String(a); b = b == null ? '' : String(b); return a >= b ? a : b; }
  function unionMap(a, b, pick) {
    var out = {}; a = isObj(a) ? a : {}; b = isObj(b) ? b : {};
    Object.keys(a).forEach(function (k) { out[k] = Object.prototype.hasOwnProperty.call(b, k) ? pick(a[k], b[k], k) : a[k]; });
    Object.keys(b).forEach(function (k) { if (!Object.prototype.hasOwnProperty.call(a, k)) out[k] = b[k]; });
    return out;
  }
  // records that carry a time (quiz runs, mock boards, flashcard sessions, mentor messages): each one once, oldest first
  function byTime(a, b, cap) {
    var seen = {}, out = [];
    (Array.isArray(a) ? a : []).concat(Array.isArray(b) ? b : []).forEach(function (r) {
      if (!r || typeof r !== 'object') return;
      var k = (r.id || '') + '|' + (r.ts || ''); if (k === '|') k = JSON.stringify(r);
      if (seen[k]) return; seen[k] = 1; out.push(r);
    });
    out.sort(function (x, y) { var p = String(x.ts || ''), q = String(y.ts || ''); return p < q ? -1 : p > q ? 1 : 0; });
    return cap && out.length > cap ? out.slice(-cap) : out;
  }
  function either(x, y) { return x || y; }
  function mergeProgress(m, t) {   // m: this device, t: the account
    m = isObj(m) ? m : {}; t = isObj(t) ? t : {};
    var out = {};
    // anything not named below: this device's copy, or the account's where this device has none
    Object.keys(t).forEach(function (k) { out[k] = t[k]; });
    Object.keys(m).forEach(function (k) { if (m[k] != null) out[k] = m[k]; });
    out.seen = unionMap(m.seen, t.seen, function (x, y) { return typeof x === 'string' && typeof y === 'string' ? later(x, y) : (x || y); });
    // a flashcard's schedule: the copy graded last (more repetitions on the same day)
    out.srs = unionMap(m.srs, t.srs, function (x, y) {
      if (!isObj(x) || !isObj(y)) return isObj(x) ? x : y;
      var lx = String(x.last || ''), ly = String(y.last || '');
      return ly > lx || (ly === lx && (+y.reps || 0) > (+x.reps || 0)) ? y : x;
    });
    out.quiz = byTime(m.quiz, t.quiz);
    out.boards = byTime(m.boards, t.boards);
    out.mentor = byTime(m.mentor, t.mentor, 60);
    out.bookmarks = unionMap(m.bookmarks, t.bookmarks, function (x, y) { return !!(x || y); });
    // notes: the newer copy of each one (a note cleared later stays cleared)
    var na = isObj(m.notes) ? m.notes : {}, nb = isObj(t.notes) ? t.notes : {}, sa = isObj(m.notesAt) ? m.notesAt : {}, sb = isObj(t.notesAt) ? t.notesAt : {};
    out.notes = {}; out.notesAt = unionMap(sa, sb, later);
    Object.keys(na).concat(Object.keys(nb)).forEach(function (id) {
      if (Object.prototype.hasOwnProperty.call(out.notes, id)) return;
      var inA = Object.prototype.hasOwnProperty.call(na, id), inB = Object.prototype.hasOwnProperty.call(nb, id);
      var useB = !inA || (inB && String(sb[id] || '') > String(sa[id] || ''));
      if (inA && inB && !sa[id] && !sb[id]) useB = !String(na[id] || '').trim() && !!String(nb[id] || '').trim();   // no dates: the one with text
      out.notes[id] = useB ? nb[id] : na[id];
    });
    out.games = unionMap(m.games, t.games, function (x, y) {
      if (!isObj(x) || !isObj(y)) return x != null ? x : y;
      var g = Object.assign({}, y, x);
      g.best = Math.max(+x.best || 0, +y.best || 0); g.plays = Math.max(+x.plays || 0, +y.plays || 0);
      if (Array.isArray(x.history) || Array.isArray(y.history)) g.history = byTime(x.history, y.history, 20);
      return g;
    });
    if (isObj(m.flashcards) || isObj(t.flashcards)) {
      var fm = isObj(m.flashcards) ? m.flashcards : {}, ft = isObj(t.flashcards) ? t.flashcards : {};
      out.flashcards = Object.assign({}, ft, fm); out.flashcards.sessions = byTime(fm.sessions, ft.sessions, 40);
    }
    if (isObj(m.regs) || isObj(t.regs)) {
      var rm = isObj(m.regs) ? m.regs : {}, rt = isObj(t.regs) ? t.regs : {};
      out.regs = Object.assign({}, rt, rm); out.regs.checked = unionMap(rm.checked, rt.checked, either);
    }
    // the study plan: the newer plan with its own ticks; checklist ticks and primers read from both
    var pm = isObj(m.path) ? m.path : {}, pt = isObj(t.path) ? t.path : {};
    var mine = String(pm.generated || '') >= String(pt.generated || ''), path = Object.assign({}, mine ? pt : pm, mine ? pm : pt);
    path.done = String(pm.generated || '') === String(pt.generated || '') ? unionMap(pm.done, pt.done, function (x, y) { return !!(x || y); }) : (isObj((mine ? pm : pt).done) ? (mine ? pm : pt).done : {});
    if (!pm.generated && !pt.generated && !Object.keys(path.done).length) delete path.done;
    if (isObj(pm.primersRead) || isObj(pt.primersRead)) path.primersRead = unionMap(pm.primersRead, pt.primersRead, later);
    if (isObj(pm.process) || isObj(pt.process)) path.process = unionMap(pm.process, pt.process, either);
    out.path = path;
    var views = [m.lastView, t.lastView].filter(isObj).sort(function (x, y) { return String(x.ts || '') < String(y.ts || '') ? 1 : -1; });
    if (views.length) out.lastView = views[0]; else delete out.lastView;
    Object.keys(LOCAL_PROGRESS).forEach(function (k) { delete out[k]; });
    return clone(out);
  }
  function mergeStates(m, t) {   // m: this device, t: the account
    var mm = isObj(m.meta) ? m.meta : {}, tm = isObj(t.meta) ? t.meta : {};
    // "Reset my progress" on one side, later than anything done on the other side, stands. Progress with no date (made
    // before accounts existed) is never thrown away this way: it is combined.
    if (mm.resetAt && tm.updatedAt && mm.resetAt > tm.updatedAt) return clone(m);
    if (tm.resetAt && mm.updatedAt && tm.resetAt > mm.updatedAt) return clone(t);
    // name, organization and warrant class: the side that changed them last; a blank is filled from the other side
    var newer = String(tm.profileAt || '') > String(mm.profileAt || '') ? t : m, older = newer === m ? t : m;
    var np = isObj(newer.profile) ? newer.profile : {}, op = isObj(older.profile) ? older.profile : {}, set = !!(isObj(newer.meta) && newer.meta.profileAt);
    var best = unionMap((m.arcade || {}).best, (t.arcade || {}).best, function (x, y) {
      if (!isObj(x) || !isObj(y)) return isObj(x) ? x : y;
      var g = Object.assign({}, String(y.lastAt || '') > String(x.lastAt || '') ? y : x);
      g.best = Math.max(+x.best || 0, +y.best || 0); g.plays = Math.max(+x.plays || 0, +y.plays || 0);
      return g;
    });
    return clone({ version: STATE_V, app: 'boardready', appVersion: CORB.VERSION,
      profile: { name: np.name || op.name || '', unit: np.unit || op.unit || '', targetClass: set ? (np.targetClass || '') : (np.targetClass || op.targetClass || ''),
        started: [np.started, op.started].filter(Boolean).sort()[0] || '' },
      progress: mergeProgress(m.progress, t.progress),
      settings: Object.assign({}, isObj(t.settings) ? t.settings : {}, isObj(m.settings) ? m.settings : {}),
      arcade: { best: best },
      meta: { updatedAt: new Date().toISOString(), profileAt: later(mm.profileAt, tm.profileAt), resetAt: later(mm.resetAt, tm.resetAt) } });
  }
  acct._merge = mergeStates;   // for tests

  // ---- the row in the account ----
  // The table allows 2 MB a row. A heavy user stays far below it; if a copy ever comes near, the mentor thread and the
  // oldest practice records are left out of the saved copy (they stay on the device).
  function fit(snap) {
    function size() { return JSON.stringify(snap).length; }
    if (size() < 1500000) return snap;
    snap.progress.mentor = [];
    if (size() < 1500000) return snap;
    if (Array.isArray(snap.progress.boards)) snap.progress.boards = snap.progress.boards.slice(-30);
    if (Array.isArray(snap.progress.quiz)) snap.progress.quiz = snap.progress.quiz.slice(-100);
    if (size() < 1900000) return snap;
    throw new Error('Your progress is too large to save to the account. Email the owner from the About page.');
  }
  function getRow() {
    return session().then(function (s) { return call('/rest/v1/' + TABLE + '?select=state,updated_at&user_id=eq.' + enc(s.uid), { token: s.access }); })
      .then(function (rows) { return (rows && rows[0]) || null; });
  }
  // Save this device's copy. Once this device has seen the account's copy, the save goes through only if the account
  // still holds that copy; if another device saved in between, the error carries .conflict and sync() combines the two.
  function putRow() {
    var snap, stamp;
    try { snap = fit(snapshot()); stamp = snap.meta.updatedAt; } catch (e) { return Promise.reject(e); }
    return session().then(function (s) {
      var n = notes(), known = !!(n && n.uid === s.uid && n.lastSync);
      var req = known
        ? call('/rest/v1/' + TABLE + '?user_id=eq.' + enc(s.uid) + '&updated_at=eq.' + enc(n.lastSync) + '&select=updated_at', { method: 'PATCH', token: s.access, headers: { Prefer: 'return=representation' }, body: { state: snap } })
        : call('/rest/v1/' + TABLE + '?select=updated_at', { method: 'POST', token: s.access, headers: { Prefer: 'return=representation' }, body: { user_id: s.uid, state: snap } });
      return req.then(function (rows) {
        if (!rows || !rows.length) { var c = new Error('The account was changed from another device.'); c.conflict = true; throw c; }
        write(SYNC, { uid: s.uid, lastSync: rows[0].updated_at, lastLocal: stamp });
        acct.error = ''; changed();
      }, function (e) {
        if (e.status === 409 && e.code === '23503') { gone(); throw new Error(GONE); }   // no such account any more: not a clash with another device
        if (e.status === 409) e.conflict = true;
        throw e;
      });
    });
  }
  // The account was deleted on another device while this one was still signed in (its sign-in stays good for up to an
  // hour, so the table is where it shows: a row for an account that does not exist is refused). Sign out here, quietly.
  var GONE = 'This account no longer exists. Your progress stays on this device.';
  function gone() {
    save(null); write(SYNC, null); write(B2B_NOTES, null); changed();
    whenFree(function () { CORB.ui.toast(GONE, 'warn', 7000); });
  }
  function useRow(row, redraw) {
    if (!row || !okState(row.state)) return false;
    applyState(row.state, redraw);
    var s = load(); if (s) write(SYNC, { uid: s.uid, lastSync: row.updated_at, lastLocal: CORB.state.meta.updatedAt || '' });
    changed();
    return true;
  }
  function combine(row, redraw) {
    var s = load();
    if (row && okState(row.state)) applyState(mergeStates(snapshot(), row.state), redraw);
    if (s) write(SYNC, row ? { uid: s.uid, lastSync: row.updated_at, lastLocal: '' } : { uid: s.uid, lastSync: '', lastLocal: '' });
    return putRow();
  }
  // has this device already matched its progress with the signed-in account?
  function settled() { var s = load(), n = notes(); return !!(s && n && n.uid === s.uid); }

  // wait until no other screen (install, terms, tour, another question) is open
  function whenFree(fn) { if (document.querySelector('.modal-scrim, .tour-layer, .inst-page')) setTimeout(function () { whenFree(fn); }, 1500); else fn(); }
  function when(t) { try { return t ? new Date(t).toLocaleString() : 'not yet'; } catch (e) { return t; } }
  // Signing in on a device that already has progress, to an account that has other progress: combine them (the default,
  // nothing is lost) or take the account's copy alone. Closing the question combines.
  function choose(row) {
    return new Promise(function (resolve, reject) {
      // asked from the sign-in pop-up: that pop-up gives way to the question; otherwise wait for a quiet moment
      var ask = function (fn) { if (document.querySelector('.modal-scrim .acct-modal')) { CORB.ui.closeModal(); fn(); } else whenFree(fn); };
      ask(function () {
        var h = CORB.ui.h, done = false;
        function finish(mode) {
          if (done) return; done = true; clearInterval(watch);
          if (mode === 'account') { useRow(row, true); resolve('restored'); return; }
          combine(row, true).then(function () { resolve('combined'); }, reject);   // a save that met another device's is tried again by sync()
        }
        var box = CORB.ui.modal({ title: 'You have progress in two places', sticky: true, body: h('div', {},
            h('p', {}, 'Your account and this device both have ' + appName() + ' progress.'),
            h('ul.acct-two', {}, h('li', {}, h('b', {}, 'Your account: '), 'saved ' + when(row.updated_at)), h('li', {}, h('b', {}, 'This device: '), CORB.state.meta.updatedAt ? 'last changed ' + when(CORB.state.meta.updatedAt) : 'progress from before you signed in')),
            h('p.small.muted', {}, 'Combine keeps everything from both. Choose your account only if this device\'s progress is not yours.')),
          actions: [
            { label: 'Use my account only', onClick: function () { finish('account'); } },
            { label: 'Combine both', primary: true, onClick: function () { finish('combine'); } }] });
        var watch = setInterval(function () { if (!document.body.contains(box)) finish('combine'); }, 500);
      });
    });
  }
  // the same content? The database stores a copy with its keys in another order, so both sides are put in one order
  // first; where the reader last was is not content.
  function canon(v) {
    if (Array.isArray(v)) return v.map(canon);
    if (!isObj(v)) return v;
    var out = {}; Object.keys(v).sort().forEach(function (k) { out[k] = canon(v[k]); }); return out;
  }
  function content(s) {
    var p = Object.assign({}, s.progress), pr = isObj(s.profile) ? s.profile : {}; delete p.lastView;
    return JSON.stringify(canon([p, { name: pr.name || '', unit: pr.unit || '', targetClass: pr.targetClass || '' }, (s.arcade || {}).best || {}]));
  }
  function sameProgress(a, b) { return content(a) === content(b); }
  // right after signing in: a new account takes this device's progress; a fresh device takes the account's
  function firstSync(row) {
    if (!row) return putRow().then(function () { return 'saved'; });
    if (!okState(row.state)) return combine(null).then(function () { return 'saved'; });
    if (!CORB.store.hasProgress() && !Object.keys(arcadeBest()).length) { useRow(row, true); return Promise.resolve('restored'); }
    if (sameProgress(row.state, snapshot())) { var s = load(); write(SYNC, { uid: s.uid, lastSync: row.updated_at, lastLocal: CORB.state.meta.updatedAt || '' }); changed(); return Promise.resolve('same'); }
    return choose(row);
  }
  // Compare this device with the account and bring them level. `redraw`: redraw the page when the account's copy comes
  // in. If another device saves at the same moment, the comparison is simply made again (three times at most).
  var busy = null;
  function sync(redraw) {
    if (busy) return busy;
    function attempt(left) {
      return getRow().then(function (row) {
        if (!settled()) return firstSync(row);
        var n = notes();
        if (!row) { write(SYNC, { uid: n.uid, lastSync: '', lastLocal: '' }); return putRow().then(function () { return 'saved'; }); }
        var here = (CORB.state.meta.updatedAt || '') !== (n.lastLocal || ''), there = row.updated_at !== n.lastSync;
        if (there && !here) { useRow(row, redraw); return 'pulled'; }
        if (there && here) return combine(row, redraw).then(function () { return 'combined'; });
        if (here) return putRow().then(function () { return 'saved'; });
        return 'same';
      }).catch(function (e) { if (e.conflict && left > 0) return attempt(left - 1); throw e; });
    }
    busy = attempt(2).then(function (r) { busy = null; acct.error = ''; changed(); return r; }, function (e) { busy = null; acct.error = e.message; changed(); throw e; });
    return busy;
  }
  // a save that met a newer copy in the account combines the two
  function saveOrCombine() {
    return putRow().catch(function (e) { if (!e.conflict) throw e; return sync(quietPage()); });
  }
  // only pages that show totals are redrawn when progress arrives while the reader is using the app: a quiz, a flashcard
  // session or a mock board in progress is never redrawn under the reader
  function quietPage() { var r = CORB.route ? CORB.route() : null; return !!(r && (r.id === 'dashboard' || r.id === 'home' || r.id === 'settings')); }
  function hello(result) {
    var n = acct.firstName() ? ', ' + acct.firstName() : '';
    return result === 'pending' ? 'You are signed in' + n + '. Your progress will be matched with your account as soon as the connection allows.'
      : result === 'restored' || result === 'pulled' ? 'Welcome back' + n + '. Your saved progress is here.'
      : result === 'combined' ? 'Welcome back' + n + '. Your account and this device are combined.'
      : 'Hello' + n + '. Your progress is saved to your account.';
  }
  // the name on the account greets the reader when this device has none yet
  function adoptName() { if (!String(CORB.get('profile.name', '') || '').trim() && acct.name()) CORB.set('profile.name', acct.name().slice(0, 60)); }
  // The sign-in itself has worked by now. If matching the progress fails (the connection dropped), the reader stays signed
  // in and the app tries again by itself: when the connection is back, when the app is opened, at the next change.
  function afterSignIn() {
    changed();
    return sync(true).then(function (r) { adoptName(); return r; }, function (e) { if (!acct.signedIn()) throw e; acct.error = e.message; changed(); return 'pending'; });
  }

  // ---- account actions ----
  acct.signIn = function (email, password) {
    email = String(email || '').trim().toLowerCase();
    return call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: email, password: password } })
      .then(function (j) { write(HERE, keep(j, email).uid); return afterSignIn(); });
  };
  acct.signUp = function (name, email, password) {
    email = String(email || '').trim().toLowerCase();
    return call('/functions/v1/signup', { method: 'POST', body: { name: name, email: email, password: password } }).then(function () { return acct.signIn(email, password); });
  };
  // This device only: the account stays signed in on the reader's other devices. The sync notes stay too, so signing in
  // again with the same account carries on where it left off instead of asking about "progress in two places".
  acct.signOut = function () {
    var s = load(); setAside(s); save(null); changed();
    if (s && s.access) call('/auth/v1/logout?scope=local', { method: 'POST', token: s.access }).catch(function () {});
  };
  acct.saveNow = function () { return settled() ? saveOrCombine() : sync(quietPage()); };
  acct.setName = function (name) {
    name = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    return session().then(function (s) { return call('/auth/v1/user', { method: 'PUT', token: s.access, body: { data: { name: name } } }); })
      .then(function () { var c = load(); if (c) { c.name = name; save(c); } changed(); });
  };
  acct.deleteAccount = function () {
    return session().then(function (s) { return call('/functions/v1/delete-account', { method: 'POST', token: s.access }); })
      .then(function () { save(null); write(SYNC, null); write(B2B_NOTES, null); write(HERE, null); changed(); });
  };
  acct.google = function () {
    if (navigator.onLine === false) { CORB.ui.toast('You are offline. Connect to the internet to continue with Google.', 'warn', 5000); return; }
    location.href = cfg().url + '/auth/v1/authorize?provider=google&redirect_to=' + enc(home());
  };
  acct.sendReset = function (email) {
    return call('/auth/v1/recover?redirect_to=' + enc(home()), { method: 'POST', body: { email: String(email || '').trim().toLowerCase() } });
  };

  // Back from Google or from a password-reset email: the sign-in arrives in the address after # (an error that Supabase
  // could not tie to a sign-in arrives after ?). The router reads the part after # as a page, so the answer is taken out
  // of the address now, before the app starts, and handled once it has.
  var arrived = (function () {
    var raw = location.hash || '';
    if (raw.indexOf('access_token=') < 0 && raw.indexOf('error_description=') < 0) raw = (location.search || '').indexOf('error_description=') >= 0 ? location.search : '';
    if (!raw) return null;
    var p = {};
    raw.replace(/^[#?]/, '').split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) { try { p[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); } catch (e) {} } });
    try { history.replaceState(null, '', location.pathname + '#/dashboard'); } catch (e) { try { location.hash = '#/dashboard'; } catch (e2) {} }
    return p;
  })();
  function fromRedirect() {
    var p = arrived; arrived = null;
    if (!p) return false;
    if (p.error_description) {
      var msg = /state has expired|bad_oauth_state/i.test(p.error_description + ' ' + (p.error_code || '')) ? 'That sign-in took too long. Tap Continue with Google again and finish within a few minutes.' : p.error_description;
      whenFree(function () { CORB.ui.toast(msg, 'warn', 8000); }); return false;
    }
    if (!p.access_token) return false;
    call('/auth/v1/user', { token: p.access_token }).then(function (u) {
      write(HERE, keep({ access_token: p.access_token, refresh_token: p.refresh_token, expires_in: +p.expires_in || 3600, user: u }, u && u.email).uid);
      if (p.type === 'recovery') { changed(); whenFree(newPassword); return; }
      return afterSignIn().then(function (r) { whenFree(function () { CORB.ui.toast(hello(r), 'ok', 5000); }); });
    }).catch(function (e) { whenFree(function () { CORB.ui.toast(e.message, 'warn', 7000); }); });
    return true;
  }

  // save a few seconds after every real change while signed in (and again when the connection comes back)
  var push = CORB.util.debounce(function () {
    if (applying || !acct.signedIn() || navigator.onLine === false) return;
    if (!settled()) { firstCheck(quietPage()); return; }   // signed in, but not yet matched with the account
    var n = notes();
    if ((CORB.state.meta.updatedAt || '') === (n.lastLocal || '')) return;
    saveOrCombine().catch(function (e) { acct.error = e.message; changed(); });
  }, 4000);
  CORB.on('stamp', function () { if (!applying && acct.signedIn()) push(); });
  window.addEventListener('online', function () {
    if (!acct.ready() || !acct.signedIn()) return;
    if (settled()) push(); else firstCheck(quietPage());   // signed in while offline (or in B2B Exam Prep): match the two now
  });
  // an app left open (or installed and brought back to the front) checks the account again, at most every five minutes
  var lastCheck = 0;
  function check(redraw) { lastCheck = Date.now(); return sync(redraw).catch(function () {}); }
  // The reader signed in somewhere else (B2B Exam Prep in this browser, or this app in another tab), so this app never
  // showed them a sign-in. The first time their progress here is matched with the account, say that it happened.
  function firstCheck(redraw) {
    var s = load(), tell = !!s && read(HERE) !== s.uid;   // signed in through this app's own screens: they know already
    return check(redraw).then(function (r) {
      if (tell && r && r !== 'pending' && acct.signedIn()) whenFree(function () {
        CORB.ui.toast(r === 'restored' || r === 'combined' ? hello(r) : 'You are signed in as ' + acct.email() + '. Your ' + appName() + ' progress is saved to your account.', 'ok', 7000);
      });
      adoptName();
      return r;
    });
  }
  // B2B Exam Prep, or this app in another tab, signed in or out: the top bar follows, and a new sign-in is matched
  window.addEventListener('storage', function (e) {
    if (e.key !== SESSION || !acct.ready()) return;
    changed();
    if (acct.signedIn() && !settled() && navigator.onLine !== false) firstCheck(quietPage());
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible' || !acct.ready() || !acct.signedIn() || navigator.onLine === false) return;
    if (Date.now() - lastCheck < 5 * 60 * 1000) return;
    check(quietPage()).then(function (r) { if (r === 'pulled' || r === 'combined') CORB.ui.toast('Progress from your other device is here.', 'ok', 4000); });
  });

  // on opening: finish a Google sign-in or a reset, then bring in progress saved from another device or send up what changed here
  CORB.on('boot', function () {
    if (!acct.ready()) return;
    if (fromRedirect() || !acct.signedIn()) return;
    setTimeout(function () {
      whenFree(function () {
        if (!settled()) { firstCheck(true); return; }
        check(true).then(function (r) { if (r === 'pulled' || r === 'combined') CORB.ui.toast('Your progress from your account is here.', 'ok', 4000); adoptName(); });
      });
    }, 2500);
  });

  // ---- screens ----
  function field(h, type, label, ac, value) { return h('input.input', { type: type, autocomplete: ac, placeholder: label, 'aria-label': label, value: value || null }); }
  function pwField(h, label, ac) {
    var input = field(h, 'password', label, ac);
    var eye = h('button.pw-eye', { type: 'button', 'aria-label': 'Show password', 'aria-pressed': 'false', title: 'Show password' }, CORB.ui.icon('eye'));
    eye.addEventListener('click', function () {
      var show = input.type === 'password'; input.type = show ? 'text' : 'password';
      eye.setAttribute('aria-pressed', String(show)); eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); eye.title = eye.getAttribute('aria-label');
      eye.replaceChildren(CORB.ui.icon(show ? 'eye-off' : 'eye')); input.focus();
    });
    return { el: h('div.pw', {}, input, eye), input: input };
  }
  function googleButton(h) {
    return h('button.btn.google-btn', { type: 'button', onclick: function () { acct.google(); } },
      h('span.g-logo', { html: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.4 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.8-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z"/></svg>' }),
      'Continue with Google');
  }
  function errorLine(h) { return h('p.acct-msg.bad', { role: 'alert' }); }
  // said once, on both pop-ups: the account is the one B2B Exam Prep uses
  function sameAccount(h) { return h('p.small.muted.acct-same', {}, 'One free account for ' + appName() + ' and B2B Exam Prep.'); }

  acct.openSignIn = function (prefill) {
    var h = CORB.ui.h, c = cfg();
    var email = field(h, 'email', 'Email', 'email', prefill), pw = pwField(h, 'Password', 'current-password'), err = errorLine(h);
    var btn = h('button.btn.primary.acct-go', { type: 'submit' }, 'Sign in');
    var form = h('form.acct-form', { onsubmit: function (e) {
      e.preventDefault(); err.className = 'acct-msg bad'; err.textContent = '';
      if (!email.value || !pw.input.value) { err.textContent = 'Enter your email and your password.'; return; }
      btn.disabled = true; btn.textContent = 'Signing in…';
      acct.signIn(email.value, pw.input.value).then(function (r) { if (document.body.contains(form)) CORB.ui.closeModal(); CORB.ui.toast(hello(r), 'ok', 5000); },
        function (x) { btn.disabled = false; btn.textContent = 'Sign in'; err.textContent = x.message; });
    } }, email, pw.el, err, btn);
    CORB.ui.modal({ title: 'Sign in to ' + appName(), body: h('div.acct-modal', {},
      sameAccount(h),
      c.google ? googleButton(h) : null, c.google ? h('div.acct-or', {}, h('span', {}, 'or')) : null, form,
      h('button.linkish', { type: 'button', onclick: function () {
        err.className = 'acct-msg bad'; err.textContent = '';
        if (!c.reset) { err.className = 'acct-msg'; err.textContent = 'This app sends no email, so there is no reset link. Make a new account with a different email address (this one is taken), or email the owner from the About page to have the password reset. Either way, the progress on this device stays with you' + (c.google ? '. Or continue with Google, which needs no password.' : '.'); return; }
        if (!email.value) { err.textContent = 'Type your email above first.'; return; }
        acct.sendReset(email.value).then(function () { err.className = 'acct-msg ok'; err.textContent = 'Check your email for a link to set a new password.'; },
          function (x) { err.className = 'acct-msg bad'; err.textContent = x.message; });
      } }, 'Forgot your password?'),
      h('p.acct-switch', {}, 'New here? ', h('button.linkish', { type: 'button', onclick: function () { acct.openSignUp(email.value); } }, 'Create an account'))) });
    setTimeout(function () { try { (prefill ? pw.input : email).focus(); } catch (e) {} }, 60);
  };

  acct.openSignUp = function (prefill) {
    var h = CORB.ui.h, c = cfg();
    var name = field(h, 'text', 'Your name', 'name'), email = field(h, 'email', 'Email', 'email', prefill), pw = pwField(h, 'Password (8 or more characters)', 'new-password'), err = errorLine(h);
    var agree = h('input', { type: 'checkbox', id: 'acct-agree' });
    var btn = h('button.btn.primary.acct-go', { type: 'submit' }, 'Create account');
    var form = h('form.acct-form', { onsubmit: function (e) {
      e.preventDefault(); err.textContent = '';
      if (!name.value.trim()) { err.textContent = 'Enter your name.'; return; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.value.trim())) { err.textContent = 'Enter a valid email address.'; return; }
      if (pw.input.value.length < 8) { err.textContent = 'Use a password of at least 8 characters.'; return; }
      if (!agree.checked) { err.textContent = 'Please agree to the terms of use.'; return; }
      btn.disabled = true; btn.textContent = 'Creating your account…';
      acct.signUp(name.value.trim(), email.value, pw.input.value).then(function (r) {
        if (document.body.contains(form)) CORB.ui.closeModal();
        CORB.ui.toast(r === 'pending' ? hello(r) : 'Welcome, ' + (acct.firstName() || 'friend') + '! Your account is ready and your progress is saved to it.', 'ok', 6000);
      }, function (x) { btn.disabled = false; btn.textContent = 'Create account'; err.textContent = x.message; });
    } }, name, email, pw.el,
      h('label.acct-agree', { for: 'acct-agree' }, agree, h('span', {}, 'I agree to the terms of use')),
      CORB.terms && CORB.terms.body ? h('details.acct-terms', {}, h('summary', {}, 'Read the terms of use'), CORB.terms.body(h)) : null,
      err, btn);
    CORB.ui.modal({ title: 'Create your account', body: h('div.acct-modal', {},
      h('p.small.muted', {}, 'Free. Saves your progress and your notes so you can pick up on any phone or computer.'),
      sameAccount(h),
      c.google ? googleButton(h) : null, c.google ? h('div.acct-or', {}, h('span', {}, 'or')) : null, form,
      h('p.acct-switch', {}, 'Already have an account? ', h('button.linkish', { type: 'button', onclick: function () { acct.openSignIn(email.value); } }, 'Sign in'))) });
    setTimeout(function () { try { name.focus(); } catch (e) {} }, 60);
  };

  function newPassword() {
    var h = CORB.ui.h, pw = pwField(h, 'New password (8 or more characters)', 'new-password'), err = errorLine(h);
    var btn = h('button.btn.primary.acct-go', { type: 'submit' }, 'Save new password');
    CORB.ui.modal({ title: 'Set a new password', sticky: true, body: h('div.acct-modal', {}, h('form.acct-form', { onsubmit: function (e) {
      e.preventDefault(); err.textContent = '';
      if (pw.input.value.length < 8) { err.textContent = 'Use at least 8 characters.'; return; }
      btn.disabled = true;
      session().then(function (s) { return call('/auth/v1/user', { method: 'PUT', token: s.access, body: { password: pw.input.value } }); })
        .then(function () { CORB.ui.closeModal(); CORB.ui.toast('Password changed. You are signed in.', 'ok', 5000); afterSignIn().catch(function () {}); },
          function (x) { btn.disabled = false; err.textContent = x.message; });
    } }, pw.el, err, btn)) });
  }

  acct.openMenu = function () {
    var h = CORB.ui.h, icon = CORB.ui.icon, note = h('p.acct-msg', { role: 'status' }, acct.error || '');
    if (acct.error) note.className = 'acct-msg bad';
    var nameIn = field(h, 'text', 'Your name', 'name', acct.name());
    CORB.ui.modal({ title: 'Your account', body: h('div.acct-modal', {},
      h('div.acct-who', {}, h('span.avatar.lg', {}, initials()), h('div', {}, h('b', {}, 'Hello' + (acct.firstName() ? ', ' + acct.firstName() : '') + '!'), h('span', {}, acct.email()), h('span', {}, 'Saved to your account: ' + when(acct.lastSync())))),
      note,
      h('div.row.mt-3', {},
        h('button.btn.sm', { type: 'button', onclick: function () { note.className = 'acct-msg'; note.textContent = 'Saving…'; acct.saveNow().then(function () { note.className = 'acct-msg ok'; note.textContent = 'Saved.'; }, function (x) { note.className = 'acct-msg bad'; note.textContent = x.message; }); } }, icon('upload'), 'Save now'),
        h('button.btn.sm.ghost', { type: 'button', onclick: function () { acct.signOut(); CORB.ui.closeModal(); CORB.ui.toast('Signed out. Your progress stays on this device.', 'ok', 4000); } }, icon('arrow-left'), 'Sign out')),
      h('details.acct-more', {}, h('summary', {}, 'Change your name'),
        h('form.acct-form', { onsubmit: function (e) { e.preventDefault(); acct.setName(nameIn.value).then(function () { CORB.ui.closeModal(); CORB.ui.toast('Name saved.', 'ok'); }, function (x) { note.className = 'acct-msg bad'; note.textContent = x.message; }); } },
          nameIn, h('button.btn.sm', { type: 'submit' }, 'Save name'))),
      h('details.acct-more', {}, h('summary', {}, 'Delete my account'),
        h('p.small', {}, 'This deletes your account and the progress saved in it, in ' + appName() + ' and in B2B Exam Prep, for good. The progress on this device stays.'),
        h('button.btn.sm.danger', { type: 'button', onclick: function (e) {
          var b = e.currentTarget; if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to delete for good'; return; }
          b.disabled = true;
          acct.deleteAccount().then(function () { CORB.ui.closeModal(); CORB.ui.toast('Your account was deleted. Your progress stays on this device.', 'ok', 6000); },
            function (x) { b.disabled = false; note.className = 'acct-msg bad'; note.textContent = x.message; });
        } }, icon('trash'), 'Delete my account'))) });
  };

  // ---- asking at the right moment: once on the first quiz result ("Save this score on every device"), once more a week
  //      later on the dashboard, then never. The count lives in this browser only (corb.acctAsk), not in the saved progress. ----
  var askLive = {};
  acct.ask = function (where) {   // 'results' or 'home'; a small card, or null when it is not the moment
    if (!acct.ready() || acct.signedIn()) return null;
    var st = read(ASK) || {}, n = st.n || 0, now = Date.now();
    if (!st.first) { st.first = now; write(ASK, st); }
    var due = where === 'results' ? n === 0 : (n === 0 ? now - st.first >= 7 * 864e5 : n === 1 && now - (st.at || 0) >= 7 * 864e5);
    if (!due && !askLive[where]) return null;
    if (!askLive[where]) { askLive[where] = true; write(ASK, { first: st.first, n: n + 1, at: now }); }   // shown counts as asked; it stays for this visit
    var h = CORB.ui.h, icon = CORB.ui.icon, box;
    function close() { askLive[where] = false; if (box && box.parentNode) box.parentNode.removeChild(box); }
    box = h('div.card.acct-ask', { role: 'region', 'aria-label': 'Save your progress in an account' }, h('span.acct-ask-ico', { 'aria-hidden': 'true' }, icon('user')),
      h('div.acct-ask-copy', {}, h('b', {}, where === 'results' ? 'Save this score on every device' : 'Keep your progress on every device'), h('span', {}, 'A free account takes 30 seconds.')),
      h('div.row.tight', {}, h('button.btn.primary.sm', { type: 'button', onclick: function () { close(); acct.openSignUp(); } }, 'Create account'),
        h('button.btn.sm.ghost', { type: 'button', onclick: close }, 'Not now')));
    return box;
  };

  // the top bar's account button: initials once signed in, otherwise Sign in
  acct.topButton = function () {
    var h = CORB.ui.h, b = h('button.btn.sm.ghost.acct-btn', { type: 'button', onclick: function () { if (acct.signedIn()) acct.openMenu(); else acct.openSignIn(); } });
    function paint() {
      b.innerHTML = ''; b.classList.toggle('out', !acct.signedIn());   // signed out: a phone shows the icon with a dot
      if (acct.signedIn()) { b.appendChild(h('span.avatar', {}, initials())); b.setAttribute('aria-label', 'Your account'); b.title = acct.name() || acct.email(); }
      else { b.appendChild(CORB.ui.icon('user')); b.appendChild(h('span.acct-label', {}, 'Sign in')); b.setAttribute('aria-label', 'Sign in'); b.title = 'Sign in to save your progress'; }
    }
    paint();
    var off = CORB.on('change', function (e) { var p = e && e.path; if (!document.body.contains(b)) { off(); return; } if (p === 'account' || p === '*') paint(); });
    return b;
  };

  // ---- the card on Settings ----
  acct.card = function () {
    var h = CORB.ui.h, icon = CORB.ui.icon, box = h('div.acct-card');
    function draw() {
      box.innerHTML = '';
      if (acct.signedIn()) {
        box.appendChild(h('div.acct-who', {}, h('span.avatar.lg', {}, initials()), h('div', {}, h('b', {}, acct.name() || acct.email()), h('span', {}, acct.email()), h('span', {}, 'Saved to your account: ' + when(acct.lastSync())))));
        if (acct.error) box.appendChild(h('p.acct-msg.bad', {}, acct.error));
        box.appendChild(h('div.row.mt-3', {}, h('button.btn.sm.primary', { type: 'button', onclick: acct.openMenu }, icon('user'), 'Your account')));
        return;
      }
      box.appendChild(h('p', {}, 'Create a free account and your progress and notes follow you to any phone or computer. Without one, they stay on this device only.'));
      box.appendChild(h('div.row', {}, h('button.btn.primary', { type: 'button', onclick: function () { acct.openSignUp(); } }, icon('plus'), 'Create account'),
        h('button.btn', { type: 'button', onclick: function () { acct.openSignIn(); } }, icon('user'), 'Sign in')));
      box.appendChild(h('p.small.muted.mt-3', {}, 'It is the same account as B2B Exam Prep. Only your name, email address, progress and notes are stored, with Supabase in the United States (with Google, also the profile picture link Google shares).'));
    }
    draw();
    var off = CORB.on('change', function (e) { var p = e && e.path; if (!box.isConnected) { if (box.dataset.seen) off(); return; } box.dataset.seen = '1'; if (p === 'account' || p === '*') draw(); });
    return box;
  };
})();
