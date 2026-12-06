/* CORE-11-BUDDY — the "Ask Mentor" chat bubble (the reader sees one name, Mentor, here and on the Mentor page; the name
   and tagline are in meta.buddy; the code keeps its old name, CORB.buddy). A chat bubble on every page of the shell: the
   reader asks in plain words and Mentor answers from the app's own content, on this device, with no internet and no AI
   account. It is not an AI: it finds the passage that answers the question (the glossary, dollar thresholds, the old-to-
   new citation crosswalk, the regulation map, what changed, the study primers, the warrant process and packet, the
   board and its rubric, the board questions and the links), shows it with the same labels the pages use (official
   answer, AI draft, verify locally) and an Open button, and lists related passages.
   For more depth: in the editions that have core/06b-connector-network.js, the "Ask an AI" block under each answer
   sends the question, with the board's context, to Google AI Mode, ChatGPT or Claude in the reader's own account
   (CORB.connector.askBlock; the offline edition has neither that file nor the block), and "Open the Mentor page"
   carries the question to the Mentor page in every edition.
   No network code here, so this file is in every edition. The shell draws the bubble (core/02-router.js); the panel
   lives on body and survives page changes. The same engine as B2B Exam Prep's Buddy, over Board Ready's content. */
(function () {
  'use strict';
  var CORB = window.CORB;
  var buddy = CORB.buddy = {};
  function meta() { return (CORB.DATA && CORB.DATA.meta) || {}; }
  function cfg() { return meta().buddy || {}; }
  function name() { return cfg().name || 'Mentor'; }
  function app() { return CORB.appName ? CORB.appName() : 'Board Ready'; }
  buddy.name = name;
  function arr(a) { return Array.isArray(a) ? a : []; }
  function obj(o) { return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }
  function str(s) { return s == null ? '' : String(s); }

  // ---- words: lower-case, no punctuation, no filler words, light stemming so "thresholds" finds "threshold" ----
  var STOP = {};
  'a an and are as at be by can could do does did for from how i if in is it its of on or so that the this to us was we what when where which who why will with you your me my our should would there their them they go get got have has had need about tell know want much many long please mean means am im happen happens'.split(' ').forEach(function (w) { STOP[w] = 1; });
  // "J&A" and "J and A" are one word, so the acronyms with an ampersand (J&A, D&F, O&M, T&M) can be asked either way
  function norm(s) { return String(s || '').toLowerCase().replace(/[$,’']/g, '').replace(/\b([a-z])\s*(?:&|\band\b)\s*([a-z])\b/g, '$1&$2').replace(/[^a-z0-9.&\-\s]+/g, ' '); }
  // one word for "price", "prices", "priced" and "pricing"; "policy" and "policies"; "class" and "classes"; "BPA" and "BPAs"
  function stem(w) {
    if (/^warrant(s|ed|ing)?$/.test(w)) return 'warrant';
    var n = w.length, cut;
    if (n > 3) {
      if (/(?:ss|x|z|ch|sh)es$/.test(w)) w = w.slice(0, -2);
      else if (n > 4 && /ies$/.test(w)) w = w.slice(0, -3) + 'y';
      else if (/[^s]s$/.test(w)) w = w.slice(0, -1);
    }
    if (w.length > 4) {
      cut = /ing$/.test(w) ? 3 : /[^e]ed$/.test(w) || /ly$/.test(w) ? 2 : 0;
      if (cut) w = w.slice(0, -cut);
      if (cut && w.length > 3) w = w.replace(/([bdgmnprt])\1$/, '$1');   // "bidding" is "bid", "planned" is "plan"
    }
    return w.length > 4 ? w.replace(/e$/, '') : w;
  }
  // a hyphenated word counts as itself and as its parts ("time-and-materials" answers "time and materials"); a citation stays whole
  function toks(s, keepStop) {
    var out = [];
    norm(s).split(/\s+/).forEach(function (w) {
      w = w.replace(/^[.&\-]+|[.&\-]+$/g, ''); if (!w) return;
      (/-/.test(w) && !/\d/.test(w) ? [w].concat(w.split('-')) : [w]).forEach(function (x) { if (x.length > 1 && (keepStop || !STOP[x])) out.push(stem(x)); });
    });
    return out;
  }
  // a citation matches the sections under it: "15.403" finds 15.403-1 and 15.403-4
  function has(list, w) {
    if (list.indexOf(w) >= 0) return true;
    if (!/\d/.test(w) || w.length < 3) return false;
    for (var i = 0; i < list.length; i++) { var x = list[i]; if (x.length > w.length && x.indexOf(w) === 0 && /[.\-]/.test(x.charAt(w.length))) return true; }
    return false;
  }
  function plain(s) { return norm(s).split(/\s+/).filter(function (w) { return w && !STOP[w]; }).join(' '); }   // without its filler words
  function one(s) { return s.replace(/([^s])s$/, '$1'); }   // "severable services" and "severable service", "BPAs" and "BPA"
  function flat(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
  // text that keeps its line breaks: ui.rich makes a real list of lines that all start with "1." or "•"
  function lines(s) { return String(s || '').replace(/\r/g, '').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); }
  // a glossary title: "COR (Contracting Officer's Representative)", but never "Protest (Protest)"
  function named(term, full) { var t = flat(term), f = flat(full); return !f ? t : f.toLowerCase().indexOf(t.toLowerCase()) === 0 && /^($|[\s(])/.test(f.slice(t.length)) ? f : t + ' (' + f + ')'; }
  function numbered(a) { return arr(a).map(flat).filter(Boolean).map(function (s, i) { return (i + 1) + '. ' + s; }).join('\n'); }
  function dotted(a, n) {   // the first n of a list, and how many more the page has
    a = arr(a).map(flat).filter(Boolean); n = n || a.length;
    return a.slice(0, n).map(function (s) { return '• ' + s; }).join('\n') + (a.length > n ? '\n\nAnd ' + (a.length - n) + ' more in the app.' : '');
  }
  function clip(s, n) {   // one line, cut at the end of a sentence
    s = flat(s); if (s.length <= n) return s;
    var cut = s.slice(0, n), i = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '));
    return i > n * 0.5 ? cut.slice(0, i + 1).replace(/;$/, '…') : cut.replace(/\s\S*$/, '') + '…';
  }
  function clipText(s, n) {   // keeps the lines, cuts at a line or a sentence, and ends in "…" so a cut answer never looks whole
    s = lines(s); if (s.length <= n) return s;
    var cut = s.slice(0, n), at = Math.max(cut.lastIndexOf('\n'), cut.lastIndexOf('. ') + 1, cut.lastIndexOf('; ') + 1);
    return (at > n * 0.5 ? cut.slice(0, at) : cut.replace(/\s\S*$/, '')).replace(/[\s;,]+$/, '') + ' …';
  }

  // ---- the index: short passages, each with the place in the app that holds it ----
  // { type, title, text, view, params, w, badges[], q (a board question), tt (title words), tx (all words) }
  var idx = null;
  function build() {
    idx = [];
    var D = CORB.DATA || {};
    function add(type, title, text, view, params, extra, w, more) {
      var t = flat(title), x = lines(text);
      if (!t || !x) return;
      var it = { type: type, title: t, text: x, view: view, params: params || {}, w: w || 1, tt: toks(t, true), tx: toks(t + ' ' + x + ' ' + (extra || ''), true) };
      if (more) Object.keys(more).forEach(function (k) { it[k] = more[k]; });
      idx.push(it);
    }
    // glossary
    arr(D.glossary).forEach(function (g) {
      add('Term', named(g.term, g.expansion), g.definition + (g.cite ? ' (' + g.cite + ')' : ''), 'glossary', { q: g.term }, 'what is means meaning define stand for ' + (g.domain || ''), 1.3, { alt: one(plain(g.expansion)) });   // "contracting officer" finds KO
    });
    // regulations: thresholds, the crosswalk, the map, what changed
    var regs = obj(D.regulations);
    arr(Array.isArray(regs.thresholds) ? regs.thresholds : obj(regs.thresholds).thresholds).forEach(function (t) {
      add('Key number', t.name, t.value + (t.notes ? '. ' + clip(t.notes, 380) : '') + (t.cite ? ' (' + t.cite + ')' : ''), 'regulations', { tab: 'thresholds', q: str(t.name).replace(/\s*\(.*$/, '') },
        'threshold amount dollars how much limit ceiling ' + (t.applies || ''), 1.4, { badges: ['verify-locally'] });
    });
    // who approves a J&A: the DoD tiers together, because one row on its own is half an answer
    var dod = arr(Array.isArray(regs.thresholds) ? regs.thresholds : obj(regs.thresholds).thresholds).filter(function (t) { return /^ja_dod_tier/.test(t.id); });
    if (dod.length > 1) add('Key number', 'Who approves a J&A (DoD tiers)', dotted(dod.map(function (t) { return t.value; })) + '\n\nFor DoD, these replace the governmentwide FAR table. Local routing is not in the table: confirm it with C&P. (' + dod[0].cite + ')',
      'regulations', { tab: 'thresholds', q: 'justification approval' }, 'j&a justification approval approve approver who signs sign certify tier level authority sole source other than full and open competition', 1.6, { badges: ['verify-locally'] });
    arr(Array.isArray(regs.crosswalk) ? regs.crosswalk : obj(regs.crosswalk).entries).forEach(function (c) {
      if (!c || !c.old || !c.new) return;
      add('Renumbered', (c.title ? c.title + ': ' : '') + c.old + ' → ' + c.new, 'Was ' + c.old + '; now ' + c.new + ' under the FAR overhaul.' + (c.note ? ' ' + c.note : ''), 'regulations', { tab: 'crosswalk', q: c.old },
        c.old + ' ' + c.new + ' moved renumbered old new where cite citation number crosswalk', 1.2, c.confidence && c.confidence !== 'verified' ? { badges: ['rfo-unverifiable'] } : null);
    });
    arr(regs.frameworks).forEach(function (fw) {
      var short = { far: 'FAR', dfars: 'DFARS', pgi: 'DFARS PGI', afars: 'AFARS' }[fw.id] || fw.abbr || fw.short || str(fw.name).split(/[\s(]/)[0];
      arr(fw.parts).forEach(function (p) {
        add('Regulation', short + ' Part ' + p.num + ': ' + p.title, p.summary || arr(p.key_sections).map(function (k) { return k.ref + ' ' + k.title; }).join('; '), 'regulations', { tab: 'map', fw: fw.id, part: p.num }, 'part ' + p.num + ' ' + short, 1);
        arr(p.key_sections).forEach(function (k) { if (k && k.ref && k.note) add('Regulation', k.ref + ': ' + (k.title || ''), k.note, 'regulations', { tab: 'map', fw: fw.id, part: p.num }, short + ' section', 0.95); });
      });
    });
    arr(regs.updates).forEach(function (u) { add('What changed', u.title + (u.date ? ' (' + u.date + ')' : ''), clip(u.text, 460), 'regulations', { tab: 'map' }, 'changed change new update latest recent overhaul rfo news', 1.05); });
    // study primers
    arr(D.primers).forEach(function (p) {
      add('Primer', p.title, p.summary, 'primers', { id: p.id }, (p.domain || '') + ' primer study read', 1.1);
      arr(p.sections).forEach(function (s) { add('Primer', p.title + ' › ' + (s.heading || s.h || ''), clip(s.body, 460), 'primers', { id: p.id }, '', 1); });
      arr(p.board_angles).forEach(function (a) { if (a && a.q && a.a) add('Board angle', a.q, a.a, 'primers', { id: p.id }, p.title, 1.05); });
    });
    // the warrant process (the 411th workflow: every answer says to verify locally)
    var proc = obj(D.process), ps = obj(proc.policy_summary), local = { badges: ['verify-locally'] };
    arr(proc.steps).forEach(function (s) {
      add('Warrant process', 'Step ' + s.n + (s.who ? ' (' + s.who + ')' : '') + ': ' + clip(s.what, 90), clip(s.what, 420) + (s.routing ? ' Routing: ' + s.routing : '') + (s.timeline ? ' Timeline: ' + s.timeline : ''), 'process', { step: s.n },
        'step process how do i get apply warrant route routing timeline next ' + arr(s.checklist).map(function (c) { return c.text; }).join(' ') + ' ' + arr(s.tips).join(' '), 1.2, local);
    });
    // one passage that lays out the whole road to a warrant
    if (arr(proc.steps).length) add('Warrant process', 'How to get a warrant: the steps', numbered(arr(proc.steps).map(function (s) { return (s.who ? s.who + ': ' : '') + clip(s.what, 110); })), 'process', { tab: 'steps' },
      'how do i get apply request become warrant warranted steps process start begin road', 1.6, local);
    arr(proc.packet_checklist).forEach(function (c) {
      add('Packet', 'Packet: ' + c.text, (c.required ? 'Required. ' : 'When it applies. ') + (c.who ? 'From: ' + c.who + '. ' : '') + (c.pii ? 'Contains personal information: keep it in the official system, not in this app. ' : '') + (c.source ? 'Source: ' + c.source + '.' : ''), 'process', { tab: 'packet' },
        'packet checklist document documents submit upload what goes need required', 1.2, local);
    });
    if (arr(proc.packet_checklist).length) add('Packet', 'What goes in the warrant packet', numbered(arr(proc.packet_checklist).map(function (c) { return c.text; })), 'process', { tab: 'packet' }, 'packet checklist documents list submit what goes in need required', 1.5, local);
    arr(proc.warrant_classes).forEach(function (c) {
      add('Warrant class', 'Class ' + c.cls + ' warrant', 'Dollar levels: ' + arr(c.thresholds).join(', ') + '. ' + (c.who || '') + (c.board_focus ? ' Board focus: ' + c.board_focus : ''), 'process', { tab: 'classes' },
        'class ' + c.cls + ' ' + ({ I: '1 one', II: '2 two', III: '3 three', IV: '4 four' }[c.cls] || '') + ' warrant level authority sign how much', 1.3, local);
    });
    var B = obj(proc.board);
    [['How often the board meets', B.cadence, 'cadence when often meet schedule date'], ['Who sits on the board', B.composition, 'composition members chair who sits voting'], ['What the board is like', B.format, 'format long questions how many what expect happens'],
      ['How the board scores', B.scoring_note, 'score scoring scored rubric'], ['How the board decides', B.decision_rule, 'decision pass fail vote unanimous decide'], ['Waiving the board', B.waiver, 'waiver waive skip board']
    ].forEach(function (r) { if (r[1]) add('The board', r[0], clip(r[1], 460), 'process', { tab: 'board' }, 'board corb review ' + r[2], 1.3, local); });
    [['Why warrants exist and who grants them', ps.purpose, 'purpose why authority'], ['The chain of authority', ps.authority_chain_detail, 'authority chain hca spe who grants appoints'], ['What you need to qualify for a KO warrant', dotted(arr(obj(ps.qualifications).ko)), 'qualifications qualify need requirements eligible education experience training certification'],
      ['Waivers', ps.waivers, 'waiver waive'], ['Older warrants', ps.legacy_warrants, 'legacy old existing warrant'], ['More than one warrant', ps.multiple_warrants, 'multiple two warrants'],
      ['The certificate and the letter', ps.certificate_and_letter, 'sf 1402 certificate appointment letter'], ['What counts toward the dollar limit', ps.thresholds_rule, 'cumulative value options ceiling modification limit count']
    ].forEach(function (r) { if (r[1]) add('Warrant process', r[0], clipText(r[1], /\n/.test(String(r[1])) ? 1800 : 460), 'process', { tab: 'overview' }, 'warrant ' + r[2], 1.2, local); });
    arr(proc.vce_howto).forEach(function (v) { add('VCE how-to', v.title, numbered(v.steps), 'process', { tab: 'vce' }, 'vce warrants system how do i submit request', 1.2, local); });
    var rec = obj(proc.reciprocity);
    [['Reciprocity: the policy', rec.policy_basis], ['Reciprocity: recognizing a warrant', rec.recognition], ['Reciprocity: transferring', rec.transfer], ['Reciprocity: from outside the Army', rec.external], ['Reinstating an inactive warrant', rec.reinstating_inactive], ['Reciprocity at the 411th', rec.at_411th]
    ].forEach(function (r) { if (typeof r[1] === 'string' && r[1]) add('Reciprocity', r[0], clip(r[1], 460), 'process', { tab: 'reciprocity' }, 'reciprocity transfer pcs move another command recognize reinstate', 1.15, local); });
    // life with a warrant: what to do once appointed (each point's first sentence), and why one is suspended or ended
    var after = arr(proc.after_appointment).map(function (a) { return typeof a === 'string' ? a : (a.title ? a.title + (a.text ? ': ' : '') : '') + clip(a.text, 130); });
    if (after.length) add('Warrant process', 'After you are appointed', dotted(after, 6), 'process', { tab: 'reciprocity' }, 'after appointed appointment new ko now what keep records increase name change', 1.2, local);
    arr(proc.after_appointment).forEach(function (a) { if (a && a.title && a.text) add('Warrant process', a.title, clipText(a.text, 460), 'process', { tab: 'reciprocity' }, 'after appointment warrant', 1.05, local); });
    var st = obj(proc.suspension_termination);
    [['Why a warrant is suspended', st.suspension_reasons, st.suspension_rule, 'suspend suspended suspension pause lose reasons'],
      ['Why a warrant is terminated', st.termination_reasons, st.termination_rule, 'terminate terminated termination end ended revoke revoked lose reasons pcs']
    ].forEach(function (r) { if (arr(r[1]).length) add('Warrant process', r[0], 'Reasons include:\n\n' + dotted(r[1]) + (r[2] ? '\n\n' + r[2] : ''), 'process', { tab: 'reciprocity' }, r[3], 1.2, local); });
    [['Terminating a warrant at the 411th', st.termination_411th_process, 'terminate termination pcs leaving depart clear'], ['Terminating a warrant in VCE-Warrants', st.termination_vce_steps, 'terminate termination vce steps administrator'],
      ['Reinstating a warrant', st.reinstatement, 'reinstate reinstatement suspended terminated restore'], ['How long warrant records are kept', st.retention, 'retention records keep dispose years how long']
    ].forEach(function (r) { if (typeof r[1] === 'string' && r[1]) add('Warrant process', r[0], clipText(r[1], 620), 'process', { tab: 'reciprocity' }, r[2], 1.1, local); });
    // the board rubric and the board guide (the mock board page scores with them)
    var rb = obj(D.rubric_board), rub = obj(rb.rubric), bg = obj(rb.board_guide), af = obj(bg.answer_framework);
    arr(rub.dimensions).forEach(function (d) { add('Board rubric', 'Scored on: ' + d.name, (d.description || '') + (d.anchors && d.anchors['5'] ? ' A top answer: ' + clip(d.anchors['5'], 260) : ''), 'mockboard', {}, 'rubric score scored dimension graded judge', 1.2); });
    if (rub.pass_rule_text) add('Board rubric', 'How you pass the board', clip(rub.pass_rule_text, 460), 'mockboard', {}, 'pass fail rule unanimous vote score decision', 1.4);
    if (rub.scale) add('Board rubric', 'The scoring scale', rub.scale + (rub.numeric_guide ? ' ' + clip(rub.numeric_guide, 300) : ''), 'mockboard', {}, 'scale score points 1 to 5 rubric', 1.2);
    if (af.name) add('Board tips', 'How to answer a board question (' + af.name + ')', (af.tagline ? af.tagline + '\n\n' : '') + numbered(arr(af.steps).map(function (s) { return clip(s, 200); })), 'mockboard', {}, 'answer framework structure how to answer respond method technique', 1.4);
    if (arr(bg.candidate_tips).length) add('Board tips', 'Tips for the board', dotted(bg.candidate_tips, 6), 'mockboard', {}, 'tips advice prepare ready nervous', 1.2);
    if (arr(bg.failure_modes).length) add('Board tips', 'How candidates fail the board', dotted(bg.failure_modes), 'mockboard', {}, 'fail mistakes avoid wrong failure', 1.2);
    if (arr(bg.day_of_checklist).length) add('Board tips', 'The day of the board', dotted(bg.day_of_checklist, 7), 'mockboard', {}, 'day of board checklist morning bring wear arrive', 1.25);
    Object.keys(obj(bg.class_focus)).forEach(function (c) { add('Board tips', 'What a Class ' + c + ' board focuses on', clip(bg.class_focus[c], 460), 'mockboard', {}, 'class ' + c + ' focus expect questions board', 1.15); });
    // the board questions (every one keeps the label its answer carries on the Question library page)
    (CORB.data && CORB.data.all ? CORB.data.all() : arr(D.questions)).forEach(function (q) {
      if (!q || !q.question) return;
      var kp = arr(q.key_points), ans = kp.length ? kp.map(function (k) { return '• ' + k; }).join('\n') : str(q.answer);
      if (!ans.trim() || q.answer_status === 'open') return;
      var it = { type: 'Board question', title: flat(q.question), text: kp.length ? ans : clipText(ans, 520), view: 'library', params: { id: q.id }, w: 1, q: q,
        tt: toks(q.question, true), tx: toks(q.question + ' ' + ans + ' ' + (q.topic || '') + ' ' + arr(q.tags).join(' ') + ' ' + arr(q.citations).join(' '), true) };
      idx.push(it);
    });
    // links
    arr(D.resources).forEach(function (l) { add('Link', l.title, (l.note || '') + ' ' + (l.url || ''), 'resources', {}, (l.kind || '') + ' website link address where find official source', 0.9); });
  }
  var INTENT = [
    [/how much|dollar|\$|threshold|ceiling|\blimit\b|who (approves?|signs?|certif)|approval (level|tier|author)/, 'Key number', 1.35],
    [/what (is|are|does)|whats|\bmean|define|stand for/, 'Term', 1.25],
    [/packet|checklist|what (goes|do i need)|documents?\b|submit|upload/, 'Packet', 1.4],
    [/\bstep|process|how do i (get|apply|request|become|start)|routing|route|timeline|how long|\bwarrants?\b.*\b(suspend|terminat|revok|reinstat|taken away)|\b(suspend|terminat|revok|reinstat|lose|losing)\w*\b.*\bwarrant|after (i am|im|being|my|the) (appoint|warrant)/, 'Warrant process', 1.5],
    [/scor(e|ed|ing)|rubric|\bpass\b|\bfail|vote|unanimous|graded/, 'Board rubric', 1.4],
    [/how (do|should) i answer|tips?\b|advice|nervous|day of|prepare for the board/, 'Board tips', 1.4],
    [/who sits|board members?|how often|when (is|does) the board|what is the board like|waive|board (is |gets )?scor/, 'The board', 1.4],
    [/old (cite|number|citation)|new (cite|number|citation)|renumber|\bmoved\b|where (is|did|was)|crosswalk|used to be/, 'Renumbered', 1.5],
    [/what changed|latest|overhaul|\brfo\b|whats new/, 'What changed', 1.3],
    [/\bclass (i{1,3}|iv|[1-4])\b|warrant (class|level)/, 'Warrant class', 1.5],
    [/\bvce\b/, 'VCE how-to', 1.4], [/reciprocity|transfer|\bpcs\b|another command/, 'Reciprocity', 1.4]];
  // other ways people write the same thing: the glossary says KO, J&A and D&F
  function said(q) { return String(q || '').replace(/\bco(s?)\b(?![-&.])/gi, 'KO$1').replace(/\bja(s?)\b/gi, 'J&A$1').replace(/\bdf(s?)\b/gi, 'D&F$1'); }
  buddy._index = function () { if (!idx) build(); return idx; };   // for tools/test_buddy.js
  buddy.search = function (q, limit) {
    if (!idx) build();
    q = said(q);
    var ql = String(q || '').toLowerCase(), qs = toks(q), whole = plain(q);   // the question without its filler
    if (!qs.length) return [];
    var D = CORB.data, out = [], cite = /\d/.test(ql) || /\b(old|new|renumber\w*|moved|where|crosswalk|used to be|cite|citation)\b/.test(ql);
    for (var i = 0; i < idx.length; i++) {
      var it = idx[i], s = 0, hits = 0;
      if (it.q && D && D.unitAllows && !D.unitAllows(it.q)) continue;              // another organization's list
      for (var j = 0; j < qs.length; j++) {
        var w = qs[j], inT = has(it.tt, w), inX = inT || has(it.tx, w), k = /\d/.test(w) && w.length > 2 ? 3 : 1;   // a cite or a number is very specific
        if (inT) s += 5 * k; else if (inX) s += 2 * k;
        if (inX) hits++;
      }
      if (!hits) continue;
      if (hits < qs.length) s *= hits / qs.length;                 // a passage that misses half the words ranks low
      var tl = it.title.toLowerCase(), head = tl.replace(/\s*\(.*$/, '').replace(/[?.:]+$/, '');   // "KO (Contracting Officer)" answers "what is a KO"
      if (tl === whole || one(head) === one(whole) || (it.alt && it.alt === one(whole))) s += 14; else if (whole.length > 2 && tl.indexOf(whole) >= 0) s += 7;
      if (it.q) s *= Math.min(1, 9 / Math.max(9, it.tt.length));                    // a long question matches many words by its length alone
      if (it.type === 'Renumbered' && !cite) s *= 0.6;                              // the old-to-new list is for questions about a citation
      s *= it.w;
      for (var m = 0; m < INTENT.length; m++) if (it.type === INTENT[m][1] && INTENT[m][0].test(ql)) s *= INTENT[m][2];   // the kind of question hints at the kind of answer
      if (it.q && D && D.classEligible && !D.classEligible(it.q)) s *= 0.35;       // questions for other classes still show, after your own
      out.push({ it: it, s: s, hits: hits, n: qs.length });
    }
    out.sort(function (a, b) { return b.s - a.s; });
    return out.slice(0, limit || 6);
  };
  // the content editor changes the question bank; another organization or class changes what applies
  if (CORB.on) CORB.on('change', function (e) { var p = e && e.path ? String(e.path) : ''; if (p === '*' || p.indexOf('overrides') === 0) idx = null; });

  // ---- the chat panel ----
  var panel = null, log = null, input = null, chips = null, lastQ = '', shown = 0;
  var STARTERS = ['What is the simplified acquisition threshold?', 'What is a KO?', 'What goes in the warrant packet?', 'How do I pass the board?', 'Where did FAR 15.403 go?', 'What is a J&A?'];
  buddy.starters = function () { return STARTERS.slice(); };
  function h() { return CORB.ui.h.apply(null, arguments); }
  function icon(n) { return CORB.ui.icon(n); }
  function narrow() { return window.innerWidth <= 860; }
  function online() { return !!(CORB.connector && CORB.connector.askBlock); }
  // The reader's question goes to the bottom of the log; an answer is shown from its top (with the question above it),
  // because a long answer scrolled to its end shows the links and hides the answer.
  function say(node, who) {
    var m = h('div.bmsg.' + who, {}, node); log.appendChild(m);
    var prev = m.previousElementSibling, from = who === 'bot' && prev && prev.classList.contains('me') ? prev : who === 'bot' ? m : null;
    log.scrollTop = from ? Math.max(0, from.offsetTop - log.offsetTop - 8) : log.scrollHeight;
    return m;
  }
  function openIt(it) { CORB.go(it.view, it.params); if (narrow()) buddy.close(); }
  function mentor(q) { CORB.go('mentor', { q: String(q).slice(0, 200) }); if (narrow()) buddy.close(); }
  // more depth: the "Ask an AI" block right under the answer, where it is seen (the same block as on the Mentor page;
  // only in the editions that have core/06b-connector-network.js) ...
  function askAI(q) { return online() ? CORB.connector.askBlock(CORB.connector.explainPrompt(q)) : null; }
  // ... and the Mentor page, in every edition
  function mentorRow(q) {
    if (!(CORB.views && CORB.views.mentor)) return null;
    return h('div.buddy-ai', {}, online() ? null : h('span', {}, 'More depth?'),
      h('button.btn.sm.ghost', { type: 'button', onclick: function () { mentor(q); } }, icon('chat'), 'Open the Mentor page'));
  }
  function card(it) {
    var speakable = CORB.speech && CORB.speech.available, q = it.q;
    var badges = q ? CORB.ui.flagsFor(q) : arr(it.badges);
    return h('div.bcard', {},
      h('div.bcard-top', {}, h('span.badge.neutral', {}, it.type), badges.map(function (b) { return CORB.ui.badge(b); })),
      h('b.bcard-title', {}, it.title),
      CORB.ui.rich(it.text, { cls: 'bcard-text' }),
      q && arr(q.citations_rfo && q.citations_rfo.length ? q.citations_rfo : q.citations).length ? h('p.bcard-cite', { html: 'Cite: ' + CORB.ui.linkCites(CORB.ui.esc(arr(q.citations_rfo && q.citations_rfo.length ? q.citations_rfo : q.citations).slice(0, 4).join('; '))) }) : null,
      h('div.row', {},
        h('button.btn.sm', { type: 'button', onclick: function () { openIt(it); } }, icon('arrow-right'), q ? 'Open the question' : 'Open in the app'),
        speakable ? h('button.btn.sm.ghost', { type: 'button', onclick: function (e) { CORB.speech.speak(it.title + '. ' + it.text.replace(/•\s*/g, ''), { owner: e.currentTarget }); } }, icon('volume'), 'Listen') : null));   // the answer closed or replaced: the voice stops
  }
  function more(list) {
    if (!list.length) return null;
    return h('div.bmore', {}, h('span', {}, 'Also in the app:'), list.map(function (r) {
      return h('button.linkish', { type: 'button', onclick: function () { openIt(r.it); } }, clip(r.it.title, 110) + ' (' + r.it.type.toLowerCase() + ')');
    }));
  }
  function canned(q) {
    var s = q.toLowerCase().trim();
    if (/^(hi|hello|hey|yo|sup|good (morning|afternoon|evening)|hola)\b/.test(s)) return 'Hi! Ask me anything about the warrant board, the packet or the regulations, in plain words. Try one of the questions below.';
    if (/\bthank/.test(s)) return 'Any time. Ask me another one.';
    if (/\b(who|what) (are|r) (you|u)\b|who made you|are you (an? )?(ai|robot|bot)/.test(s)) return 'I am ' + name() + ', built into ' + app() + (meta().owner ? ' by ' + meta().owner : '') + '. I am not an AI: I find the part of the app that answers you, right on this device, so I work with no signal. Every answer keeps its label (official, AI draft, verify locally).' + (online() ? ' Need more depth? Under my answers, one tap asks Google AI Mode, ChatGPT or Claude.' : ' For more practice, open the Mentor page.');
    if (/\b(voice|voices|accent|read aloud|read-aloud|listen button|robotic)\b/.test(s)) return 'Pick a voice in Settings → Voice. ' + (CORB.voices && CORB.voices.available ? 'The App voices (Amber and Joe for US English, Cori and Leo for UK English; Joe and Leo are men) download once, about 63 MB each plus 31 MB the first time, and then work offline on any phone; B2B Exam Prep shares the same downloads. ' : '') + 'The list also shows the voices your phone or computer already has, the natural ones first; on an iPhone the Apple Enhanced and Premium voices sound best. Speed and Tone are on the same card.';
    if (/^(help|\?)$/.test(s)) return 'Ask in plain words: "what is a J&A", "how much is the SAT", "what goes in the packet", "how is the board scored", "where did FAR 15.403 go", "what does a Class II sign". I answer from the app and show where to read more.';
    return null;
  }
  function reply(q) {
    var c = canned(q);
    if (c) { say(h('div.bcard.plain', {}, h('p', {}, c)), 'bot'); return; }
    var res;
    if (/^(more|next|other|another|else)\b/.test(q.toLowerCase()) && lastQ) { res = buddy.search(lastQ, shown + 4).slice(shown); q = lastQ; }
    else { res = buddy.search(q, 8); lastQ = q; shown = 0; }
    var top = res[0], good = top && top.hits >= Math.ceil(top.n / 2) && top.s >= 4;
    if (!good) {
      say(h('div', {}, h('div.bcard.plain', {}, h('p', {}, 'I could not find that in the app. Try other words or an acronym (KO, COR, J&A, SAT).'),
        top ? h('p.small.muted', {}, 'Closest I have: ', h('button.linkish', { type: 'button', onclick: function () { openIt(top.it); } }, clip(top.it.title, 110))) : null),
        askAI(q), mentorRow(q)), 'bot');
      return;
    }
    shown += 1;
    var rest = res.slice(1, 4).filter(function (r) { return r.s >= top.s * 0.35; });
    shown += rest.length;
    say(h('div', {}, card(top.it), askAI(q), more(rest), mentorRow(q), shown < res.length ? h('p.small.muted', {}, 'Say "more" for other matches.') : null), 'bot');
  }
  buddy.ask = function (q) {
    q = String(q || '').replace(/\s+/g, ' ').trim(); if (!q) return;
    if (!panel) buddy.open();
    if (chips) { chips.remove(); chips = null; }
    say(h('p', {}, q), 'me');
    setTimeout(function () { reply(q); }, 120);
  };
  buddy.open = function (q) {
    if (!panel) {
      var n = name();
      log = h('div.buddy-log', { role: 'log', 'aria-live': 'polite' });
      input = h('input.input', { type: 'text', placeholder: 'Ask ' + n + '…', 'aria-label': 'Ask ' + n, autocomplete: 'off', enterkeyhint: 'send' });
      chips = h('div.buddy-chips', {}, STARTERS.map(function (s) { return h('button.chip', { type: 'button', onclick: function () { buddy.ask(s); } }, s); }));
      panel = h('div.buddy', { role: 'dialog', 'aria-label': n, onkeydown: function (e) { if (e.key === 'Escape') { e.stopPropagation(); buddy.close(); } } },
        h('div.buddy-head', {}, h('span.buddy-avatar', {}, n.charAt(0)),
          h('div.grow', {}, h('b', {}, n), h('span', {}, cfg().tagline || 'Answers from the app')),
          h('button.btn.icon.sm.ghost', { type: 'button', 'aria-label': 'Close', onclick: buddy.close }, icon('x'))),
        log,
        h('form.buddy-ask', { onsubmit: function (e) { e.preventDefault(); var v = input.value; input.value = ''; buddy.ask(v); input.focus(); } },
          input, h('button.btn.primary.icon', { type: 'submit', 'aria-label': 'Send' }, icon('arrow-right'))),
        h('p.buddy-foot', {}, n + ' answers from the app, on this device. Training aid: verify before you rely on it.' + (online() ? ' Your question leaves the device only if you tap Google AI Mode, ChatGPT or Claude.' : '')));
      say(h('div.bcard.plain', {}, h('p', {}, 'Hi, I am ' + n + '. Ask me anything in the app: a term, a dollar threshold, an old or new citation, the packet, the board, or a board question.'), chips), 'bot');
      document.body.appendChild(panel);
    }
    document.querySelectorAll('.buddy-fab').forEach(function (b) { b.hidden = true; b.classList.remove('nudge'); });
    if (!CORB.get('settings.buddyUsed')) CORB.set('settings.buddyUsed', true);   // the bubble stops nudging once Buddy has been opened
    if (q) buddy.ask(q); else setTimeout(function () { try { input.focus(); } catch (e) {} }, 60);
  };
  buddy.close = function () {
    if (panel) { panel.remove(); panel = null; log = null; input = null; chips = null; }
    document.querySelectorAll('.buddy-fab').forEach(function (b) { b.hidden = false; });
  };
  buddy.isOpen = function () { return !!panel; };

  // The chat bubble the shell draws on every page. Until Buddy has been opened once it nudges now and then, at random
  // moments (a few seconds after a page opens, then every 9 to 30 seconds): the bubble draws itself from a dot at its
  // tail, three typing dots pop in, the button lifts and a ring spreads (CSS .nudge.go). Never while the tab is hidden,
  // Buddy is open or another screen is on top; reduced motion turns the movement off (CSS).
  var nudgeT = 0;
  function nudgeSoon(ms) {
    clearTimeout(nudgeT);
    nudgeT = setTimeout(function () {
      if (CORB.get('settings.buddyUsed')) return;
      var b = document.querySelector('.buddy-fab.nudge:not([hidden])');
      if (b && !panel && !document.hidden && !document.querySelector('.modal-scrim, .tour-layer, .inst-page, .intro-layer')) { b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); setTimeout(function () { b.classList.remove('go'); }, 1900); }
      nudgeSoon(9000 + Math.random() * 21000);
    }, ms);
  }
  var BUBBLE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">' +
    '<path class="bb-line" pathLength="100" d="M12 20.5l-3.6-3.5H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-2.4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<circle class="bb-dot" cx="8" cy="10.5" r="1.4" fill="currentColor"/><circle class="bb-dot" cx="12" cy="10.5" r="1.4" fill="currentColor"/><circle class="bb-dot" cx="16" cy="10.5" r="1.4" fill="currentColor"/></svg>';
  var scrollOn = false;
  buddy.fab = function () {
    var ic = h('span.bb-ic', { 'aria-hidden': 'true' }); ic.innerHTML = BUBBLE;
    if (!CORB.get('settings.buddyUsed')) nudgeSoon(3000 + Math.random() * 4000);
    // on a phone the button tucks away while the reader scrolls down (it covered the answer or the button under it) and
    // comes back on the way up or at the top
    if (!scrollOn) {
      scrollOn = true; var lastY = 0;
      window.addEventListener('scroll', function () {
        var y = window.pageYOffset || 0, b = document.querySelector('.buddy-fab'); if (!b) return;
        if (Math.abs(y - lastY) < 12) return;
        b.classList.toggle('tuck', y > lastY && y > 120); lastY = y;
      }, { passive: true });
    }
    return h('button.buddy-fab' + (CORB.get('settings.buddyUsed') ? '' : '.nudge'), { type: 'button', 'aria-label': 'Ask ' + name(), title: 'Ask ' + name() + ' a question', hidden: !!panel, onclick: function () { buddy.open(); } }, ic, h('span', {}, 'Ask ' + name()));
  };
})();
