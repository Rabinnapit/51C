/* CORE-04-DATA — query API over CORB_DATA with overrides, unit filter, tf-idf search, citation URLs */
(function () {
  'use strict';
  var CORB = window.CORB;
  var data = CORB.data = {};
  var cacheAll = null, index = null;

  data.init = function () { cacheAll = null; index = null; CORB.on('change', function (e) { if (e && e.path && e.path.indexOf('overrides') === 0) { cacheAll = null; index = null; } }); };

  data.all = function () {
    if (cacheAll) return cacheAll;
    var base = (CORB.DATA.questions || []).slice();
    var ov = CORB.get('overrides.questions', {}) || {}; var removed = CORB.get('overrides.removed', {}) || {}; var added = CORB.get('overrides.added', []) || [];
    var out = base.filter(function (q) { return !removed[q.id]; }).map(function (q) { return ov[q.id] ? Object.assign({}, q, ov[q.id]) : q; });
    added.forEach(function (q) { if (q && q.id && !removed[q.id]) out.push(q); });
    cacheAll = out.map(koClasses).filter(Boolean);
    return cacheAll;
  };
  // Korea has no Grants or Agreements officers, so a question carries contracting officer classes only. One tagged just
  // for those tracks (an older saved edit or an imported row) is left out; a mixed tag keeps its Class I to IV part.
  function koClasses(q) {
    var c = q.classes;
    if (!c || !c.length) return q;
    var ko = c.filter(function (x) { return data.KO_CLASSES.indexOf(x) >= 0; });
    if (ko.length === c.length) return q;
    return ko.length ? Object.assign({}, q, { classes: ko }) : null;
  }
  data.byId = function (id) { return data.all().filter(function (q) { return q.id === id; })[0] || null; };

  data.unitAllows = function (q, unit) {
    unit = unit || CORB.unit();
    if (unit === 'all') return true;
    if (unit === '411th CSB' && q.domain === 'Grants & Agreements') return false;   // Korea has no Grants or Agreements officers
    var units = q.units || [q.unit];
    return units.indexOf(unit) >= 0 || units.indexOf('ACC-All') >= 0;
  };

  // Practice (the Quiz and every Arcade game) follows the organization picker by relevance, not by list: a general
  // contracting question from any organization's list applies everywhere, but another organization's local procedures do
  // not. Korea is the 411th CSB list and the Korea, LCS & SOFA topic; Germany is the 409th CSB list and the ABG-75 topic.
  // Korea has no Grants or Agreements officers, so grants, cooperative agreements and other transactions are left out for
  // the 411th CSB (user decisions, 16 and 17 Sep 2026). 'all' keeps everything.
  var LOCAL_TOPIC = { '411th CSB': 'Korea, LCS & SOFA', '409th CSB': 'Germany ABG-75' };
  data.relevantTo = function (q, unit) {
    if (!q) return false;
    unit = unit || CORB.unit();
    if (unit === 'all') return true;
    var units = q.units || [q.unit];
    if (unit === '411th CSB' && q.domain === 'Grants & Agreements') return false;
    if (units.indexOf(unit) >= 0) return true;
    for (var org in LOCAL_TOPIC) {
      if (org !== unit && (units.indexOf(org) >= 0 || q.domain === LOCAL_TOPIC[org])) return false;
    }
    return true;
  };
  // A game card flagged korea-verify-cp (the Fiscal Asteroids Logistics Cost Sharing statements) is Korea procedure.
  data.cardRelevantTo = function (card, unit) {
    unit = unit || CORB.unit();
    return unit === 'all' || unit === '411th CSB' || ((card && card.flags) || []).indexOf('korea-verify-cp') < 0;
  };

  // Every question list follows the profile's warrant class (that class and the classes below it), so readiness,
  // the library, flashcards, scenarios and the mentor all match what the candidate is boarding for. A caller opts out
  // by naming classes itself (f.classes), by naming another class to apply (f.warrant), or with f.anyClass.
  function classScope(f) {
    if (f.anyClass || (f.classes && f.classes.length)) return null;
    var want = data.classesFor(f.warrant != null ? f.warrant : null);
    return want.length ? want : null;
  }
  data.questions = function (f) {
    f = f || {};
    var unit = f.unit || CORB.unit();
    var q = f.q ? String(f.q).toLowerCase().trim() : '';
    var bm = CORB.get('progress.bookmarks', {}) || {}, seen = CORB.get('progress.seen', {}) || {};
    var scope = classScope(f);
    return data.all().filter(function (x) {
      if (!f.ignoreUnit && !data.unitAllows(x, unit)) return false;
      if (scope) { var qc = x.classes || []; if (qc.length && !qc.some(function (c) { return scope.indexOf(c) >= 0; })) return false; }
      if (f.ids && f.ids.indexOf(x.id) < 0) return false;
      if (f.domain && x.domain !== f.domain) return false;
      if (f.topic && x.topic !== f.topic) return false;
      if (f.kind && x.kind !== f.kind) return false;
      if (f.status && x.answer_status !== f.status) return false;
      if (f.flag && (x.flags || []).indexOf(f.flag) < 0) return false;
      if (f.classes && f.classes.length && !f.classes.some(function (c) { return (x.classes || []).indexOf(c) >= 0; })) return false;
      if (f.bookmarked && !bm[x.id]) return false;
      if (f.unseen && seen[x.id]) return false;
      if (f.answered && x.answer_status === 'open') return false;
      if (q) { var hay = (x.question + ' ' + (x.answer || '') + ' ' + x.topic + ' ' + (x.tags || []).join(' ') + ' ' + (x.citations || []).join(' ')).toLowerCase(); if (hay.indexOf(q) < 0) return false; }
      return true;
    });
  };
  data.random = function (f, n) { return CORB.util.shuffle(data.questions(f)).slice(0, n || 1); };
  data.domains = function (f) { var c = {}; data.questions(f).forEach(function (q) { c[q.domain] = (c[q.domain] || 0) + 1; }); return Object.keys(c).sort(function (a, b) { return c[b] - c[a]; }).map(function (k) { return { name: k, count: c[k] }; }); };
  data.topics = function (f) { var c = {}; data.questions(f).forEach(function (q) { c[q.topic] = (c[q.topic] || 0) + 1; }); return Object.keys(c).sort().map(function (k) { return { name: k, count: c[k] }; }); };
  data.DOMAINS = ['Fiscal Law & Funding', 'Competition & Market Research', 'Acquisition Planning & Contract Types', 'Source Selection & Evaluation', 'Pricing, Cost & Payment', 'Contract Administration', 'Terminations & Remedies', 'Protests, Claims & Disputes', 'Responsibility & Exclusions', 'Property, Security & Special Provisions', 'Authority, Ethics & Leadership', 'Small Business & Socioeconomic', 'Grants & Agreements', 'Korea, LCS & SOFA', 'Germany ABG-75', 'General Contracting'];
  data.KO_CLASSES = ['I', 'II', 'III', 'IV'];
  data.CLASSES = data.KO_CLASSES.slice();

  // ---- search index (tf-idf, bag of words) ----
  var STOP = {}; 'a an the and or of to in for on at by with from as is are be this that it its what when how why which who do does your you we our their there these those into under over than then can may must shall should would will not no if any all some more most'.split(' ').forEach(function (w) { STOP[w] = 1; });
  function tokens(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9§.\-\s]/g, ' ').split(/\s+/).filter(function (w) { return w.length > 1 && !STOP[w]; }).map(function (w) { return w.replace(/(ing|ed|es|s)$/, function (m, g, off) { return w.length - m.length >= 4 ? '' : m; }); }); }
  data.tokens = tokens;
  function buildIndex() {
    var docs = [];
    data.all().forEach(function (q) { docs.push({ type: 'Question', id: q.id, title: q.question.slice(0, 140), sub: q.domain + ' · ' + q.topic, text: q.question + ' ' + q.question + ' ' + (q.answer || '') + ' ' + q.topic + ' ' + (q.tags || []).join(' ') + ' ' + (q.key_points || []).join(' '), view: 'library', params: { id: q.id }, ref: q }); });
    (CORB.DATA.primers || []).forEach(function (p) { docs.push({ type: 'Primer', id: p.id, title: p.title, sub: p.domain, text: p.title + ' ' + p.title + ' ' + p.summary + ' ' + (p.sections || []).map(function (s) { return s.heading + ' ' + s.body; }).join(' '), view: 'primers', params: { id: p.id }, ref: p }); });
    (CORB.DATA.glossary || []).forEach(function (g, i) { docs.push({ type: 'Glossary', id: 'g' + i, title: g.term + (g.expansion ? ' — ' + g.expansion : ''), sub: g.domain || '', text: g.term + ' ' + g.term + ' ' + (g.expansion || '') + ' ' + g.definition, view: 'glossary', params: { q: g.term }, ref: g }); });
    var proc = CORB.DATA.process || {};
    (proc.steps || []).forEach(function (s) { docs.push({ type: 'Process', id: 'step' + s.n, title: 'Step ' + s.n + ': ' + (s.what || '').slice(0, 100), sub: s.who || '', text: (s.who || '') + ' ' + (s.what || '') + ' ' + (s.routing || '') + ' ' + (s.checklist || []).map(function (c) { return c.text; }).join(' '), view: 'process', params: { step: s.n }, ref: s }); });
    (proc.vce_howto || []).forEach(function (s, i) { docs.push({ type: 'VCE how-to', id: 'vce' + i, title: s.title, sub: 'VCE-Warrants', text: s.title + ' ' + (s.steps || []).join(' '), view: 'process', params: { tab: 'vce' }, ref: s }); });
    var regs = CORB.DATA.regulations || {};
    (regs.frameworks || []).forEach(function (fw) { (fw.parts || []).forEach(function (p) { docs.push({ type: 'Regulation', id: fw.id + p.num, title: fw.name + ' Part ' + p.num + ': ' + p.title, sub: p.summary ? p.summary.slice(0, 90) : '', text: fw.name + ' part ' + p.num + ' ' + p.title + ' ' + (p.summary || '') + ' ' + (p.key_sections || []).map(function (k) { return k.ref + ' ' + k.title + ' ' + (k.note || ''); }).join(' '), view: 'regulations', params: { fw: fw.id, part: p.num }, ref: p }); }); });
    (regs.thresholds || []).forEach(function (t) { docs.push({ type: 'Threshold', id: t.id, title: t.name + ' — ' + t.value, sub: t.cite || '', text: t.name + ' ' + t.value + ' ' + (t.notes || '') + ' ' + (t.cite || '') + ' threshold', view: 'regulations', params: { tab: 'thresholds' }, ref: t }); });
    var df = {}, N = docs.length;
    docs.forEach(function (d) { var tf = {}; tokens(d.text).forEach(function (w) { tf[w] = (tf[w] || 0) + 1; }); d.tf = tf; Object.keys(tf).forEach(function (w) { df[w] = (df[w] || 0) + 1; }); });
    var idf = {}; Object.keys(df).forEach(function (w) { idf[w] = Math.log(1 + N / df[w]); });
    index = { docs: docs, idf: idf };
  }
  data.search = function (query, opts) {
    opts = opts || {}; if (!index) buildIndex();
    var qt = tokens(query); if (!qt.length) return [];
    var ql = String(query).toLowerCase();
    var scored = index.docs.map(function (d) {
      var s = 0; qt.forEach(function (w) { if (d.tf[w]) s += (1 + Math.log(d.tf[w])) * (index.idf[w] || 1); });
      if (s && d.title.toLowerCase().indexOf(ql) >= 0) s *= 1.6;
      if (opts.types && opts.types.indexOf(d.type) < 0) s = 0;
      if (d.type === 'Question' && !opts.ignoreUnit && !data.unitAllows(d.ref)) s = 0;
      if (s && d.type === 'Question' && !opts.anyClass && !data.classEligible(d.ref)) s *= 0.35;   // questions for other classes still show, after your own
      return { item: d, score: s };
    }).filter(function (r) { return r.score > 0; }).sort(function (a, b) { return b.score - a.score; }).slice(0, opts.limit || 20);
    return scored.map(function (r) { return { type: r.item.type, id: r.item.id, title: r.item.title, sub: r.item.sub, view: r.item.view, params: r.item.params, ref: r.item.ref, score: r.score }; });
  };

  // ---- citation resolution ----
  var cwCache = null;
  function crosswalk() { if (cwCache) return cwCache; cwCache = {}; ((CORB.DATA.regulations || {}).crosswalk || []).forEach(function (c) { if (c.old && c.new) cwCache[c.old.replace(/\s+/g, ' ').toUpperCase()] = c; }); return cwCache; }
  data.rfoFor = function (ref) { var c = crosswalk()[String(ref).replace(/^RFO\s+/i, '').replace(/\s+/g, ' ').toUpperCase()]; return c ? c.new : null; };
  // Every citation opens its source at the cited place (tools/far_anchors.py and tools/cite_links.py read the pages
  // and write the tables this uses; a citation they never saw still gets the best link its number allows):
  //   FAR (RFO numbering)  the RFO part page on acquisition.gov at the section's id, and for a cited paragraph its opening
  //                        words as a text fragment, which the browser scrolls to and marks (far_anchors.json). An old
  //                        FAR number quoted on purpose (the old-to-new table) opens the FAR as codified, which still
  //                        uses the old numbers: acquisition.gov/far/6.302-1.
  //   DFARS, DFARS PGI     the part page on acquisition.gov at the section's id; a number from the DoD RFO class
  //                        deviations, which the codified DFARS does not show yet, opens the DoD deviations page scrolled
  //                        to that part's deviation
  //   AFARS                the part page on acquisition.gov at the section's id; a number from the RFO changes opens the
  //                        page of the combined AFARS PDF where it starts
  //   U.S. Code            Cornell's Legal Information Institute, one section per page. The House site's section links
  //                        answer "Page Not Found" since November 2026 (B2B Exam Prep moved first)
  //   CFR                  eCFR at the section, and at the paragraph's own id when one is cited
  //   others               the Federal Register, GAO decisions and the documents in NAMED below
  var AQ = 'https://www.acquisition.gov/', LII = 'https://www.law.cornell.edu/uscode/text/', ECFR = 'https://www.ecfr.gov/current/title-';
  var RFO_PART = AQ + 'far-overhaul/far-part-deviation-guide/far-overhaul-part-';
  var DEV_PAGE = 'https://www.acq.osd.mil/dpap/dars/dfars_far_overhaul_class_deviations.html';
  function textFrag(t) { return ':~:text=' + encodeURIComponent(t).replace(/-/g, '%2D'); }   // a text fragment reserves "-", "," and "&"
  function links() { return CORB.DATA.cite_links || {}; }
  // 'FAR subpart 15.4' -> 'Subpart 15.4'; 'FAR 1.102(b)(4)' -> '1.102(b)(4)' (tools/far_anchors.py norm_key does the same)
  function farKey(r) { return r.replace(/^FAR\s+/i, '').replace(/^(\d{2})-(\d{3})(?=-|$)/, '$1.$2').replace(/^(part|subpart)\s+/i, function (m, w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() + ' '; }); }
  function farUrl(r, legacy) {
    var A = CORB.DATA.far_anchors || {}, key = farKey(r), a = A[key];
    var m = /^(?:(Part|Subpart) )?(\d{1,2})(?:\.(\d{1,4}))?((?:-\d{1,4})*)/.exec(key);
    if (!m) return AQ + 'far-overhaul';
    var n = +m[2], word = m[1], sub = m[3], dash = m[4] || '';
    var subpart = sub && !dash && (word === 'Subpart' || word === 'Part' || sub.length <= 2) ? m[2] + '.' + sub : null;
    var section = sub && !subpart ? m[2] + '.' + sub + dash : null;
    if (legacy || (A._missing || []).indexOf(key) >= 0) return section ? AQ + 'far/' + section : AQ + 'far/part-' + n + (subpart ? '#FAR_Subpart_' + subpart.replace('.', '_') : '');
    if (a && a.p && a.id) return RFO_PART + a.p + '#' + a.id + (a.t ? textFrag(a.t) : '');
    if (n < 1 || n > 53 || n === 20 || n === 21) return AQ + 'far-overhaul';
    return RFO_PART + n + (section ? '#FAR_' + section.replace(/[.-]/g, '_') : subpart ? '#FAR_Subpart_' + subpart.replace('.', '_') : '');
  }
  function suppUrl(fw, r) {
    var L = links(), T = L[fw] || {};
    var m = /^(?:(Part|Subpart)\s+)?(\d{3,4})(?:\.(\d{1,4}))?((?:-\d{1,4})*)/i.exec(r);
    if (!m) return fw === 'afars' ? AQ + 'afars' : fw === 'pgi' ? AQ + 'dfarspgi' : AQ + 'dfars';
    if (fw === 'pgi' && m[2].length === 4) fw = 'afars', T = L.afars || {};   // "PGI 5101.290" is the AFARS's own PGI
    var word = (m[1] || '').toLowerCase(), sub = m[3], dash = m[4] || '', part = String(+m[2]);
    var key = !sub ? 'Part ' + part : (word === 'subpart' || (sub.length <= 2 && !dash)) ? 'Subpart ' + m[2] + '.' + sub : m[2] + '.' + sub + dash;
    var base = AQ + { dfars: 'dfars/', pgi: 'dfarspgi/', afars: 'afars/' }[fw], slug = (T.slug || {})[part];
    if (slug && T.id && T.id[key]) return base + slug + '#' + T.id[key];
    if (fw === 'afars') { var P = L.afars_pdf || {}; if (P.url && P.page && P.page[key]) return P.url + '#page=' + P.page[key]; }
    if (fw !== 'afars' && (T.missing || []).indexOf(key) >= 0) {
      var dm = /(\d{3})\.(\d{3})/.exec(key), dp = dm && dm[1] === '252' ? dm[2] : m[2];
      if (((L.deviation || {})[fw] || []).indexOf(dp) >= 0) return DEV_PAGE + '#' + textFrag(fw === 'pgi' ? 'Procedures, Guidance, and Information (PGI) ' + dp : 'Defense FAR Supplement (DFARS) Part ' + dp);
      return DEV_PAGE;
    }
    return slug ? base + slug : base.replace(/\/$/, '');
  }
  // documents cited by name: the newest public copy of each, opened and read on 5 Dec 2026 (title and date on its first
  // page). [pattern, address or function(match)]; ui.citeRe finds these in text too. Left out on purpose: JP 4-10 and
  // DFAS-IN 37-1 (no public copy), ABG-75 and ACC Contracting Notes (not public), the 411th's own documents.
  var WHS = 'https://www.esd.whs.mil/Portals/54/Documents/DD/issuances/dodi/', PUBS = 'https://armypubs.army.mil/ProductMaps/PubForm/Details.aspx?PUB_ID=';
  var VAULT = 'https://www.acq.osd.mil/dpap/policy/policyvault/', FMR = 'https://comptroller.war.gov/';
  var AR_ID = { '70-13': 85329, '715-9': 1026535, '525-13': 1032706, '530-1': 3324, '25-1': 1004709, '27-40': 303 };
  var SOFA = 'https://www.usfk.mil/Portals/105/Documents/SOFA/A01_SOFA.Art.I-XXXI.pdf', SOFA_PAGE = { XV: 14, XVI: 16, XVII: 17 };
  function fmrUrl(m) {   // one PDF per volume since the FMR was restructured; Volume 2 took in 2A and 2B
    var v = m[1] || m[2];
    return v === '5' ? FMR + 'Portals/45/Documents/fmr/current/Policy/VOLUME_05.pdf' : v === '2' ? FMR + 'Portals/45/Documents/fmr/current/Policy/VOLUME_02.pdf' : FMR + (v ? 'FMR/VolChap.aspx' : 'FMR/');
  }
  var NAMED = [
    [/DoDI\s+5000\.(72|74|87|66)\b/, function (m) { return WHS + '5000' + m[1] + 'p.PDF'; }],
    [/(?:DoD\s+5500\.07-R|DoDD\s+5500\.07|Joint\s+Ethics\s+Regulation)(?:\s+\(JER\))?/, 'https://dodsoco.ogc.osd.mil/Portals/102/Documents/Issuances/JER%20and%20Directives/JER%20May%2015%202024.pdf'],
    [/(?:DoD\s+)?(?:FMR\s+)?(?:DoD\s+)?7000\.14-R(?:,?\s+(?:FMR\s+)?[Vv]ol(?:ume|\.)?\s*(\d{1,2})[AB]?(?:,?\s+[Cc]h(?:apter|\.)?\s*\d{1,2})?)?|(?:DoD\s+)?FMR,?\s+[Vv]ol(?:ume|\.)?\s*(\d{1,2})[AB]?(?:,?\s+[Cc]h(?:apter|\.)?\s*\d{1,2})?/, fmrUrl],
    [/(?:Army\s+Regulation|AR)\s+(70-13|715-9|525-13|530-1|25-1|27-40)(?![\d-])/, function (m) { return PUBS + AR_ID[m[1]]; }],
    [/DoD\s+Source\s+Selection\s+Procedures|USA000740-22(?:-DPC)?/, VAULT + 'USA000740-22-DPC.pdf'],
    [/DoD\s+(?:Other\s+Transactions|OT)\s+Guide/, 'https://www.acq.osd.mil/asda/dpc/cp/policy/docs/guidebook/DoD%20OT%20Guide%20(July%202023)%20-%20508%20Update_11Jul2025.pdf'],
    [/(?:Defense\s+)?Contingency\s+Contracting\s+Handbook/, 'https://www.acq.osd.mil/asda/dpc/cp/cc/docs/ctrhb/DCC_Handbook_v.5_April2017.pdf'],
    [/(?:U\.S\.-ROK\s+)?SOFA\s+Article\s+([IVXL]+)\b|U\.S\.-ROK\s+(?:SOFA|Status\s+of\s+Forces\s+Agreement)/, function (m) { return SOFA + (SOFA_PAGE[m[1]] ? '#page=' + SOFA_PAGE[m[1]] : ''); }],
    [/(?:U\.S\.-ROK\s+)?Special\s+Measures\s+Agreement/, 'https://www.state.gov/wp-content/uploads/2021/10/21-901-Korea-Defense-SMA.pdf'],
    [/USFKI\s+4901\.01|USFK\s+Instruction\s+4901\.01/, 'https://www.usfk.mil/Portals/105/Documents/Publications/Instructions/USFK-Instruction-4901-01-Invited-Contractor-and-Technical-Representative-Program.pdf'],
    [/USFK\s+Reg(?:ulation|\.)?\s+37-5/, 'https://www.usfk.mil/Portals/105/Documents/Publications/Regulations/USFK-Reg-37-5-Special-Measures-Agreement-Process.pdf'],
    [/(?:GAO\s+)?Red\s+Book|Principles\s+of\s+Federal\s+Appropriations\s+Law/, 'https://www.gao.gov/legal/appropriations-law/red-book'],
    // DoD class deviations: the RFO ones (2026) on the DoD RFO deviations page, at their own line; the others on DPC's list
    [/(?:(?:Do[DW]\s+)?(?:RFO\s+)?[Cc]lass\s+[Dd]eviation\s+)?(\d{4}-O\d{4})/, function (m) {
      return m[1] === '2024-O0011' ? VAULT + 'USA000468-24-DPC.pdf' : /^2026-/.test(m[1]) ? DEV_PAGE + '#' + textFrag('Class Deviation ' + m[1]) : 'https://www.acq.osd.mil/dpap/dars/class_deviations.html#' + textFrag(m[1]);
    }],
    [/USA001395-26(?:-DPCAP)?/, VAULT + 'USA001395-26-DPCAP.pdf'],
    [/DoDGARs(?:\s+[Pp]art\s+(\d{2})(?![.\d]))?/, function (m) { return ECFR + '32/' + (m[1] ? 'part-' + m[1] : 'subtitle-A/chapter-I/subchapter-C'); }],
    [/Army\s+Warranting\s+Program\s+Policy(?:\s+v\d+)?/, 'https://armyeitaas.sharepoint-mil.us/sites/ASA-ALT-PAM-PP/SitePages/Warrant.aspx'],
    [/acquisition\.gov\/far-overhaul(?:\/far-part-deviation-guide)?/, function (m) { return 'https://www.' + m[0]; }]
  ];
  data.citeNamed = NAMED;
  data.citeUrl = function (ref, opts) {
    opts = opts || {};
    var r = String(ref == null ? '' : ref).replace(/^RFO\s+/i, '').replace(/\s+/g, ' ').trim();
    var x = /^AFARS\s+Appendix\s+([A-Z]{2})\b/i.exec(r);
    if (x) {
      var L = links(), ap = x[1].toUpperCase(), P = L.afars_pdf || {};
      if (P.url && P.page && P.page['Appendix ' + ap]) return P.url + '#page=' + P.page['Appendix ' + ap];
      return (L.afars_appendix || {})[ap] ? AQ + 'afars/' + L.afars_appendix[ap] : AQ + 'afars';
    }
    var m = /^(DFARS PGI|AFARS PGI|PGI|FAR|DFARS|AFARS)\s+(.*)$/i.exec(r);
    if (m) {
      var fw = m[1].toUpperCase();
      if (fw === 'FAR') return farUrl(r, opts.legacy);
      return suppUrl({ 'DFARS': 'dfars', 'DFARS PGI': 'pgi', 'PGI': 'pgi', 'AFARS': 'afars', 'AFARS PGI': 'afars' }[fw], m[2]);
    }
    var ch = /^(\d{1,2}) U\.?S\.?C\.? chapter (\d{1,3})\b/i.exec(r);
    if (ch) return (links().usc_chapter || {})[ch[1] + '/' + ch[2]] || LII + ch[1];
    var u = /^(\d{1,2}) U\.?S\.?C\.? (?:§+ ?)?(\d{1,5}[a-z]?)/i.exec(r); if (u) return LII + u[1] + '/' + u[2].toLowerCase();
    var cc = /^(\d{1,2}) C\.?F\.?R\.? chapter ([IVXL]+)(?:,? subchapter ([A-Z]))?/i.exec(r);
    if (cc) return ECFR + cc[1] + '/chapter-' + cc[2].toUpperCase() + (cc[3] ? '/subchapter-' + cc[3].toUpperCase() : '');
    var c = /^(\d{1,2}) C\.?F\.?R\.? (?:§+ ?|parts? )?(\d{1,4})(?:\.(\d+(?:-\d{1,4})*))?((?:\([a-zA-Z0-9]{1,4}\))*)(?:,? subpart ([A-Z])\b)?/i.exec(r);
    if (c) {
      if (c[3]) { var sec = c[2] + '.' + c[3]; return ECFR + c[1] + '/section-' + sec + (c[4] ? '#p-' + sec + c[4] : ''); }
      return ECFR + c[1] + '/part-' + c[2] + (c[5] ? '/subpart-' + c[5].toUpperCase() : '');
    }
    var g = /^DoDGARs (?:part )?(\d{2})\.(\d{3})/i.exec(r); if (g) return ECFR + '32/section-' + g[1] + '.' + g[2];
    var fr = /^(\d{2,3}) FR (\d{3,6})\b/.exec(r); if (fr) return 'https://www.federalregister.gov/citation/' + fr[1] + '-FR-' + fr[2];
    var b = /^(?:GAO )?B-(\d{6})(?:\.(\d{1,2}))?\b/.exec(r); if (b) return 'https://www.gao.gov/products/b-' + b[1] + (b[2] ? '.' + b[2] : '');
    for (var i = 0; i < NAMED.length; i++) { var nm = NAMED[i][0].exec(r); if (nm && nm.index === 0) return typeof NAMED[i][1] === 'function' ? NAMED[i][1](nm) : NAMED[i][1]; }
    return null;
  };
  // where a link opens, for its tooltip: "acquisition.gov", "law.cornell.edu", ...
  data.citeHost = function (url) { var h = /^https?:\/\/(?:www\.)?([^\/#?]+)/i.exec(String(url || '')); return h ? h[1] : ''; };

  // ---- warrant class: the class a candidate is boarding for (profile.targetClass) ----
  // Contracting officer classes are cumulative: a Class III candidate sees Class III questions and the Class I and II
  // fundamentals below them. No choice means every question.
  CORB.warrantClass = function () { var c = String(CORB.get('profile.targetClass', '') || ''); return data.CLASSES.indexOf(c) >= 0 ? c : ''; };
  data.classesFor = function (cls) {
    cls = cls == null ? CORB.warrantClass() : cls;
    var i = data.KO_CLASSES.indexOf(cls);
    return i >= 0 ? data.KO_CLASSES.slice(0, i + 1) : [];
  };
  data.classEligible = function (q, cls) {
    var want = data.classesFor(cls);
    if (!want.length) return true;
    var qc = (q && q.classes) || [];
    if (!qc.length) return true;
    return qc.some(function (c) { return want.indexOf(c) >= 0; });
  };
  // Eligible items, shuffled so about 60% of the order is tagged for the chosen class and the rest come from below it.
  data.byWarrant = function (list, cls) {
    cls = cls == null ? CORB.warrantClass() : cls;
    var pool = (list || []).filter(function (q) { return data.classEligible(q, cls); });
    if (data.KO_CLASSES.indexOf(cls) < 0) return CORB.util.shuffle(pool);
    var at = CORB.util.shuffle(pool.filter(function (q) { return (q.classes || []).indexOf(cls) >= 0; }));
    var below = CORB.util.shuffle(pool.filter(function (q) { return (q.classes || []).indexOf(cls) < 0; }));
    var out = [];
    while (at.length || below.length) out.push(at.length && (!below.length || Math.random() < 0.6) ? at.shift() : below.shift());
    return out;
  };
  data.classLabel = function (cls) { return cls ? 'Class ' + cls : 'All classes'; };

  // ---- readiness helpers over questions ----
  data.coverage = function (unit) {
    var seen = CORB.get('progress.seen', {}) || {}; var out = {};
    data.questions({ unit: unit }).forEach(function (q) { var d = out[q.domain] = out[q.domain] || { total: 0, seen: 0 }; d.total++; if (seen[q.id]) d.seen++; });
    return out;
  };
})();
