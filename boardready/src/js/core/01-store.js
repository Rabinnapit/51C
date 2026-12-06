/* CORE-01-STORE — state, storage-safe persistence, progress export/import, save-a-copy */
(function () {
  'use strict';
  var CORB = window.CORB;
  var KEY = 'corb.state.v1', THEME = 'corb.theme', TEXT = 'corb.textsize';
  // The app once had an "AI connector" that kept the reader's AI key in its own entry (OLD_SECRET) and the address, model
  // and headers in settings.connector. It is gone: every load deletes both, and an imported or exported progress file
  // drops settings.connector (dropConnector), so no key stays on anyone's device.
  var OLD_SECRET = 'corb.secret.v1';

  var store = CORB.store = {
    available: null,
    safeGet: function (k) { try { var v = localStorage.getItem(k); store.available = true; return v; } catch (e) { store.available = false; return null; } },
    safeSet: function (k, v) { try { localStorage.setItem(k, v); store.available = true; return true; } catch (e) { store.available = false; return false; } },
    safeDel: function (k) { try { localStorage.removeItem(k); return true; } catch (e) { return false; } }
  };

  function defaults() {
    return {
      version: 'corb-state-1',
      profile: { name: '', role: '', unit: '', targetClass: '', theme: '', textSize: 0, started: '' },
      progress: { seen: {}, srs: {}, quiz: [], boards: [], games: {}, notes: {}, notesAt: {}, bookmarks: {}, path: {}, mentor: [] },
      settings: { tts: true, ttsRate: 1, projector: false, boardPasscode: '', showDrafts: true, hideAnswersDefault: true },
      overrides: { questions: {}, added: [], removed: {}, meta: {} },
      // updatedAt: when study progress or the profile last really changed (the account sync compares it); profileAt: the
      // same for name, organization and warrant class alone, so two devices can tell whose profile is newer
      meta: { savedAt: '', lastOpened: '', updatedAt: '', profileAt: '' }
    };
  }

  function merge(base, extra) {
    if (!extra || typeof extra !== 'object') return base;
    Object.keys(extra).forEach(function (k) {
      if (extra[k] && typeof extra[k] === 'object' && !Array.isArray(extra[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) merge(base[k], extra[k]);
      else base[k] = extra[k];
    });
    return base;
  }

  // non-empty notes only: { questionId: text }
  function cleanNotes(o) {
    var out = {};
    if (o && typeof o === 'object') Object.keys(o).forEach(function (id) { if (typeof o[id] === 'string' && o[id].trim()) out[id] = o[id]; });
    return out;
  }

  CORB.state = defaults();
  CORB.embedded = null;      // content of the embeddedState block (overrides + settings, and notes, baked into this file)
  CORB.dirty = false;

  store.load = function () {
    var st = defaults();
    // 1) embedded (a saved copy of the app carries content overrides and default settings)
    try {
      var raw = document.getElementById('embeddedState');
      var es = raw ? JSON.parse(raw.textContent || 'null') : null;
      if (es && typeof es === 'object') { CORB.embedded = es; if (es.overrides) merge(st.overrides, es.overrides); if (es.settings) merge(st.settings, es.settings); if (es.profile) merge(st.profile, es.profile); }
    } catch (e) { CORB.embedded = null; }
    // 2) this viewer's own progress (optional)
    try { var saved = store.safeGet(KEY); if (saved) { var p = JSON.parse(saved); if (p && p.version) { merge(st, p); } } } catch (e) {}
    // 3) notes saved into this file: a note comes back when the browser has none, or when the file holds a newer copy
    var es0 = CORB.embedded || {}, fileAt = (es0.notesAt && typeof es0.notesAt === 'object') ? es0.notesAt : {};
    store.fileNotes = cleanNotes(es0.notes);
    var notes = st.progress.notes = (st.progress.notes && typeof st.progress.notes === 'object') ? st.progress.notes : {};
    var at = st.progress.notesAt = (st.progress.notesAt && typeof st.progress.notesAt === 'object') ? st.progress.notesAt : {};
    Object.keys(store.fileNotes).forEach(function (id) {
      var has = Object.prototype.hasOwnProperty.call(notes, id), newer = !!fileAt[id] && (!at[id] || fileAt[id] > at[id]);
      if (!has || newer) { notes[id] = store.fileNotes[id]; if (fileAt[id]) at[id] = fileAt[id]; }
    });
    var dropped = dropConnector(st);
    if (store.safeGet(OLD_SECRET) !== null) { store.safeDel(OLD_SECRET); dropped = true; }
    var th = store.safeGet(THEME); if (th) st.profile.theme = th; else if (st.settings.theme) st.profile.theme = st.settings.theme;
    var tx = store.safeGet(TEXT); if (tx !== null && /^[0-3]$/.test(tx)) st.profile.textSize = +tx;
    if (!st.profile.started) st.profile.started = CORB.util.today();
    st.meta.lastOpened = new Date().toISOString();
    CORB.state = st;
    if (dropped) write();   // the saved copy loses the old connector settings now, not at the next change
    return st;
  };
  // the old AI connector's settings (endpoint, model, headers, key): removed wherever they turn up
  function dropConnector(st) {
    if (!st || !st.settings || typeof st.settings !== 'object' || !Object.prototype.hasOwnProperty.call(st.settings, 'connector')) return false;
    delete st.settings.connector;
    return true;
  }

  function write() {
    store.safeSet(KEY, JSON.stringify(CORB.util.deepClone(CORB.state)));
  }
  var persist = CORB.util.debounce(write, 300);
  store.persistNow = write;

  // ---- when did study progress really change? ----
  // The account sync (web edition, core/10-account.js) sends progress up when meta.updatedAt moves. A page view must not
  // move it: where the reader last was, a live board, the look of the app and scratch values are not study progress, and
  // stamping them would make every device look "changed" each time it opens.
  var NO_STAMP = /^(progress\.(lastView|boards_live|projector|regs\.calc|path\.primersLast|games\.jeopardy\.board)|profile\.(theme|textSize|role))(\.|$)/;
  var PROFILE_AT = /^profile\.(name|unit|targetClass)$/;
  store.stamp = function (profile) {
    var now = new Date().toISOString();
    CORB.state.meta = CORB.state.meta || {};
    CORB.state.meta.updatedAt = now;
    if (profile) CORB.state.meta.profileAt = now;
    CORB.emit('stamp', { at: now });
  };
  // has this reader done anything yet? (what NO_STAMP leaves out does not count: where they last were, scratch values)
  store.hasProgress = function () {
    var p = Object.assign({}, CORB.get('progress', {}) || {});
    ['lastView', 'boards_live', 'projector'].forEach(function (k) { delete p[k]; });
    function without(o, k) { if (!o || typeof o !== 'object' || Array.isArray(o)) return o; var c = Object.assign({}, o); delete c[k]; return c; }
    p.regs = without(p.regs, 'calc'); p.path = without(p.path, 'primersLast');
    if (p.games && typeof p.games === 'object' && !Array.isArray(p.games)) { p.games = Object.assign({}, p.games); p.games.jeopardy = without(p.games.jeopardy, 'board'); }
    function some(v, depth) {
      if (Array.isArray(v)) return v.length > 0;
      if (v && typeof v === 'object') return depth > 2 ? Object.keys(v).length > 0 : Object.keys(v).some(function (k) { return some(v[k], depth + 1); });
      return !!v;
    }
    return Object.keys(p).some(function (k) { return some(p[k], 0); });
  };

  CORB.get = function (path, fallback) {
    var cur = CORB.state; var parts = path.split('.');
    for (var i = 0; i < parts.length; i++) { if (cur == null) return fallback; cur = cur[parts[i]]; }
    return cur === undefined ? fallback : cur;
  };
  CORB.set = function (path, value, opts) {
    var parts = path.split('.'); var cur = CORB.state;
    for (var i = 0; i < parts.length - 1; i++) { if (cur[parts[i]] == null || typeof cur[parts[i]] !== 'object') cur[parts[i]] = {}; cur = cur[parts[i]]; }
    cur[parts[parts.length - 1]] = value;
    if ((path.indexOf('progress') === 0 || path.indexOf('profile') === 0) && !(opts && opts.stamp === false) && !NO_STAMP.test(path)) store.stamp(PROFILE_AT.test(path));
    if (!(opts && opts.silent)) CORB.emit('change', { path: path, value: value });
    if (path === 'profile.theme') store.safeSet(THEME, value || '');
    if (path === 'profile.textSize') store.safeSet(TEXT, String(value || 0));
    if (!(opts && opts.noPersist)) persist();
    if (path.indexOf('overrides') === 0) CORB.dirty = true;
    return value;
  };
  CORB.update = function (path, fn) { return CORB.set(path, fn(CORB.get(path))); };
  // Every note write goes through here so progress.notesAt knows which copy is newer when the file's notes are merged.
  CORB.setNote = function (id, text) {
    CORB.set('progress.notesAt.' + id, new Date().toISOString(), { silent: true });
    return CORB.set('progress.notes.' + id, text == null ? '' : String(text));
  };
  CORB.push = function (path, item) { var arr = CORB.get(path, []); arr = Array.isArray(arr) ? arr : []; arr.push(item); return CORB.set(path, arr); };

  // ---- downloads ----
  store.download = function (name, text, type) {
    try {
      var blob = new Blob([text], { type: type || 'application/octet-stream' });
      var url = URL.createObjectURL(blob); var a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click();
      setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 800);
      return true;
    } catch (e) { console.error(e); return false; }
  };

  store.exportProgress = function () {
    var copy = CORB.util.deepClone(CORB.state);
    dropConnector(copy);
    copy.meta.savedAt = new Date().toISOString();
    var name = (CORB.get('profile.name') || 'candidate').replace(/[^\w-]+/g, '_');
    var file = 'CORB-progress_' + name + '_' + CORB.util.stamp() + '.json';
    store.download(file, JSON.stringify(copy, null, 1), 'application/json');
    return file;
  };
  store.importProgress = function (file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () {
        try { var p = JSON.parse(r.result); if (!p || p.version !== 'corb-state-1') throw new Error('Not a progress file from this app.'); merge(CORB.state, p); dropConnector(CORB.state); store.stamp(true); persist(); CORB.emit('change', { path: '*' }); resolve(p); }
        catch (e) { reject(e); }
      };
      r.onerror = function () { reject(new Error('Could not read the file.')); };
      r.readAsText(file);
    });
  };
  // meta.resetAt tells the account sync that the emptiness is deliberate, so another device's older progress does not come back
  store.resetProgress = function () { var st = CORB.state; st.progress = defaults().progress; st.meta.resetAt = new Date().toISOString(); store.stamp(); persist(); CORB.emit('change', { path: '*' }); };

  // ---- save a copy of the app with embedded overrides (facilitator/content editor) ----
  store.buildSavedHtml = function (pristine, payloadJson) {
    var safe = payloadJson.replace(/</g, '\\u003c');
    var re = /(<script[^>]*id="embeddedState"[^>]*>)[\s\S]*?(<\/script>)/;
    if (!re.test(pristine)) throw new Error('embedded data block not found');
    return pristine.replace(re, function (m, a, b) { return a + safe + b; });
  };
  store.saveCopy = function (opts) {
    opts = opts || {};
    if (typeof window.PRISTINE_HTML !== 'string') throw new Error('Page snapshot unavailable.');
    var markers = ['CORE-00-NAMESPACE', 'CORE-01-STORE', 'CORE-02-ROUTER', 'CORE-03-UI', 'CORE-04-DATA', 'CORE-07-SCORING', 'BOOT-LAST-BLOCK'];
    var missing = markers.filter(function (m) { return window.PRISTINE_HTML.indexOf(m) < 0; });
    if (missing.length) throw new Error('Page snapshot incomplete (' + missing[0] + ') — do not distribute this save.');
    var payload = { version: 'corb-embedded-1', savedAt: new Date().toISOString(), overrides: CORB.util.deepClone(CORB.state.overrides), settings: {} };
    var s = CORB.state.settings;
    payload.settings = { showDrafts: s.showDrafts, hideAnswersDefault: s.hideAnswersDefault, tts: s.tts, theme: opts.includeTheme ? (CORB.get('profile.theme') || '') : '' };
    if (opts.includePasscode && s.boardPasscode) payload.settings.boardPasscode = s.boardPasscode;
    if (opts.defaultUnit) payload.profile = { unit: opts.defaultUnit };
    var html = store.buildSavedHtml(window.PRISTINE_HTML, JSON.stringify(payload));
    var name = (CORB.DATA.meta && CORB.DATA.meta.app_name || 'CORB-App').replace(/[^\w-]+/g, '') + '_' + CORB.util.stamp() + '.html';
    store.download(name, html, 'text/html');
    CORB.dirty = false;
    return name;
  };

  // ---- my notes inside the app file ----
  // Browser storage can be wiped (a managed computer that clears site data at restart, a private window), so notes can also
  // be written into this file's embeddedState block, next to anything a facilitator baked in. Where the browser allows it
  // (Edge and Chrome), the reader picks the file once and later saves write straight to it; otherwise a copy downloads.
  store.fileNotes = {};
  var fileHandle = null;
  store.unsavedNotes = function () {
    var cur = cleanNotes(CORB.get('progress.notes', {})), file = store.fileNotes || {}, n = 0;
    Object.keys(cur).forEach(function (id) { if (cur[id] !== file[id]) n++; });
    Object.keys(file).forEach(function (id) { if (!cur[id]) n++; });
    return n;
  };
  store.appFileName = function () {
    var n = '';
    try { n = decodeURIComponent(String(location.pathname || '').split('/').pop() || ''); } catch (e) {}
    if (/\.html?$/i.test(n)) return n;
    var app = String((CORB.DATA.meta && CORB.DATA.meta.app_name) || 'Board Ready').replace(/[^\w-]+/g, '');
    return app + (CORB.isCandidateEdition && CORB.isCandidateEdition() ? '-Candidate' : '') + '.html';
  };
  store.saveNotesToFile = function () {
    if (typeof window.PRISTINE_HTML !== 'string') return Promise.reject(new Error('this copy cannot save itself'));
    var now = new Date().toISOString(), notes = cleanNotes(CORB.get('progress.notes', {})), stamps = CORB.get('progress.notesAt', {}) || {}, at = {};
    Object.keys(notes).forEach(function (id) { at[id] = stamps[id] || now; });
    var payload = CORB.util.deepClone(CORB.embedded && typeof CORB.embedded === 'object' ? CORB.embedded : {});
    if (!payload.version) payload.version = 'corb-embedded-1';
    payload.notes = notes; payload.notesAt = at; payload.notesSavedAt = now;
    var html = store.buildSavedHtml(window.PRISTINE_HTML, JSON.stringify(payload));
    var name = store.appFileName();
    function done(how, fileName) {
      store.fileNotes = notes; CORB.embedded = payload;
      Object.keys(at).forEach(function (id) { if (!stamps[id]) CORB.set('progress.notesAt.' + id, at[id], { silent: true }); });
      CORB.emit('change', { path: 'progress.notesFile' });
      return { how: how, name: fileName || name, count: Object.keys(notes).length };
    }
    function download() {
      if (!store.download(name, html, 'text/html')) throw new Error('the browser blocked the download');
      return done('download');
    }
    if (typeof window.showSaveFilePicker !== 'function') return Promise.resolve().then(download);
    // Ask for the file inside the click that started the save; the browser only opens the picker during a user gesture.
    var pick = fileHandle ? Promise.resolve(fileHandle) : window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'Board Ready app', accept: { 'text/html': ['.html', '.htm'] } }] });
    return pick.then(function (handle) {
      var ask = handle.requestPermission ? handle.requestPermission({ mode: 'readwrite' }) : Promise.resolve('granted');
      return ask.then(function (state) {
        if (state !== 'granted') throw new Error('permission refused');
        return handle.createWritable();
      }).then(function (w) {
        return w.write(html).then(function () { return w.close(); });
      }).then(function () { fileHandle = handle; return done('file', handle.name); });
    }).catch(function (e) {
      if (e && e.name === 'AbortError') return { how: 'cancel' };
      fileHandle = null;
      return download();   // blocked by policy, or the file could not be written: fall back to a downloaded copy
    });
  };

  window.addEventListener('beforeunload', function (e) { if (CORB.dirty) { e.preventDefault(); e.returnValue = ''; } });
})();
