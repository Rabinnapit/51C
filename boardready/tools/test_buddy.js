/* Tests for Buddy, the study buddy (src/js/core/11-buddy.js): does a plain question find the right passage?

     node tools/test_buddy.js

   Runs the real namespace, store, data and Buddy code over src/data in a sandbox (no browser, no network) and checks
   the first answer to a list of questions a candidate would ask. tools/check_content.py runs it too, so a content merge
   or a change to the search that breaks an everyday question fails the build. Add a line when a real question from a
   reader is answered badly, then fix the search or the content until it passes. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = path.join(__dirname, '..', 'src');
const data = {};
fs.readdirSync(path.join(SRC, 'data')).filter(function (f) { return /\.json$/.test(f) && f.charAt(0) !== '_'; })
  .forEach(function (f) { data[f.replace(/\.json$/, '')] = JSON.parse(fs.readFileSync(path.join(SRC, 'data', f), 'utf8')); });

function device(unit, cls) {
  const ls = {};
  const sandbox = { console: console, setTimeout: setTimeout, clearTimeout: clearTimeout,
    localStorage: { getItem: function (k) { return k in ls ? ls[k] : null; }, setItem: function (k, v) { ls[k] = String(v); }, removeItem: function (k) { delete ls[k]; } },
    document: { getElementById: function () { return null; }, querySelector: function () { return null; }, querySelectorAll: function () { return []; }, addEventListener: function () {} },
    addEventListener: function () {}, CORB_DATA: JSON.parse(JSON.stringify(data)) };
  sandbox.window = sandbox; vm.createContext(sandbox);
  ['00-namespace.js', '01-store.js', '04-data.js', '11-buddy.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(SRC, 'js', 'core', f), 'utf8'), sandbox, { filename: f }); });
  const CORB = sandbox.CORB;
  CORB.unit = function () { return CORB.get('profile.unit') || unit; };
  CORB.store.load(); CORB.data.init();
  if (cls) CORB.state.profile.targetClass = cls;
  return CORB;
}

let failed = 0, passed = 0;
function ok(cond, what) { if (cond) passed++; else { failed++; console.log('  FAIL: ' + what); } }
// the first answer must be of this kind and its title must match; "good" is the bar Buddy uses before it answers at all
function first(CORB, q) { const r = CORB.buddy.search(q, 6), t = r[0]; return { r: r, top: t, good: !!(t && t.hits >= Math.ceil(t.n / 2) && t.s >= 4) }; }
function expect(CORB, q, type, title) {
  const a = first(CORB, q), t = a.top;
  ok(a.good && t.it.type === type && title.test(t.it.title), '"' + q + '" should open with [' + type + '] ' + title + (t ? ', got [' + t.it.type + '] ' + t.it.title.slice(0, 70) + (a.good ? '' : ' (below the bar)') : ', got nothing'));
}

const C = device('411th CSB', '');
console.log('Buddy: everyday questions');
[
  ['What is the simplified acquisition threshold?', 'Key number', /^Simplified acquisition threshold \(SAT\)/],
  ['how much is the SAT', 'Term', /^SAT \(/],
  ['micro purchase threshold', 'Key number', /^Micro-purchase threshold/],
  ['What is a KO?', 'Term', /^KO \(/],
  ['what is a COR', 'Term', /^COR \(/],
  ['what is a J&A', 'Term', /^J&A \(/],
  ['j and a', 'Term', /^J&A \(/],
  ['what is a D&F', 'Term', /^D&F \(/],
  ['what is O&M', 'Term', /^O&M \(/],
  ['time and materials', 'Term', /^T&M \(/],
  ['firm fixed price', 'Term', /^FFP \(/],
  ['what is the antideficiency act', 'Term', /^ADA \(/],
  ['what is a ratification', 'Term', /^Ratification/],
  ['what is unauthorized commitment', 'Term', /^Unauthorized commitment/],
  ['what is LCS', 'Term', /^LCS \(/],
  ['bona fide need', 'Term', /^Bona fide need/],
  ['What goes in the warrant packet?', 'Packet', /^What goes in the warrant packet/],
  ['how do I get a warrant', 'Warrant process', /^How to get a warrant/],
  ['what does a Class II sign', 'Warrant class', /^Class II warrant/],
  ['How do I pass the board?', 'Board rubric', /^How you pass the board/],
  ['how do I answer a board question', 'Board tips', /^How to answer a board question/],
  ['how often does the board meet', 'The board', /^How often the board meets/],
  ['who sits on the board', 'The board', /^Who sits on the board/],
  ['Where did FAR 15.403 go?', 'Renumbered', /FAR 15\.403/],
  ['FAR 6.302', 'Renumbered', /FAR 6\.302/],
  ['what changed in the FAR overhaul', 'What changed', /FAR overhaul/],
  ['what is reciprocity', 'Term', /^Reciprocity/],
  ['how do I use VCE', 'VCE how-to', /VCE/],
  ['what is a CO', 'Term', /^KO \(/],
  ['what is a contracting officer', 'Term', /^KO \(/],
  ['who approves a JA', 'Key number', /^Who approves a J&A/],
  ['who signs a J&A', 'Key number', /^Who approves a J&A/],
  ['J&A approval levels', 'Key number', /^Who approves a J&A/],
  ['what is a DF', 'Term', /^D&F \(/],
  ['what are protests', 'Term', /^Protest$/],
  ['what are CORs', 'Term', /^COR \(/],
  ['what are J&As', 'Term', /^J&A \(/],
  ['what are BPAs', 'Term', /^BPA \(/],
  ['bidding mistakes', 'Regulation', /Mistakes in bids/],
  ['how is the board scored', 'The board', /^How the board scores/],
  ['what do I need to qualify for a warrant', 'Warrant process', /qualify for a KO warrant/],
  ['why would my warrant be terminated', 'Warrant process', /^Why a warrant is terminated/],
  ['can my warrant be suspended', 'Warrant process', /^Why a warrant is suspended/],
  ['how do I reinstate a warrant', 'Warrant process', /^Reinstating a warrant/],
  ['what happens after I am appointed', 'Warrant process', /^After you are appointed/],
  ['increase my warrant', 'Warrant process', /^Increasing your warrant/],
  ['how long are warrant records kept', 'Warrant process', /^How long warrant records are kept/]
].forEach(function (x) { expect(C, x[0], x[1], x[2]); });

console.log('Buddy: honest about what it does not have, and about scope');
ok(!first(C, 'what is purple monkey dishwasher').good, 'nonsense is not answered');
ok(C.buddy.search('', 5).length === 0 && C.buddy.search('the of and', 5).length === 0, 'an empty question, or only filler words, finds nothing');
ok(C.buddy.starters().every(function (s) { return first(C, s).good; }), 'every starter question on Buddy\'s first screen has an answer');
// a question from another organization's list never answers a 411th reader; "All organizations" sees it
const foreign = data.questions.filter(function (q) { return (q.units || [q.unit]).indexOf('409th CSB') >= 0 && (q.units || [q.unit]).indexOf('411th CSB') < 0 && (q.units || [q.unit]).indexOf('ACC-All') < 0 && q.answer_status !== 'open'; })[0];
if (foreign) {
  const inK = C.buddy.search(foreign.question, 8).some(function (r) { return r.it.q && r.it.q.id === foreign.id; });
  const A = device('all', '');
  const inAll = A.buddy.search(foreign.question, 8).some(function (r) { return r.it.q && r.it.q.id === foreign.id; });
  ok(!inK && inAll, 'a 409th-only question answers "All organizations" but not a 411th reader');
} else ok(true, 'no foreign-only question in this build');
// every board question Buddy shows keeps the label of its answer, and an open question (no answer) is never an answer
const all = C.buddy.search('contract', 400).filter(function (r) { return r.it.q; });
ok(all.length > 0 && all.every(function (r) { return r.it.q.answer_status === 'official' || r.it.q.answer_status === 'ai-draft'; }), 'board questions come with an official answer or a labeled AI draft, never an empty one');
// a Class I candidate gets a Class I question ahead of the same match tagged only for Class IV
const I = device('411th CSB', 'I');
const pool = I.buddy.search('warrant threshold authority contracting officer', 60).filter(function (r) { return r.it.q; });
const mine = pool.filter(function (r) { return I.data.classEligible(r.it.q); }), other = pool.filter(function (r) { return !I.data.classEligible(r.it.q); });
ok(!other.length || !mine.length || mine[0].s >= other[other.length - 1].s, 'questions for the reader\'s class rank ahead of other classes');
// a list stays a list: one item to a line (ui.rich only makes a real list of lines that all start with a mark), and a
// cut answer says so, because half of a list of exceptions looks like all of it
const index = C.buddy._index(), packet = index.filter(function (it) { return it.title === 'What goes in the warrant packet'; })[0];
ok(packet && packet.text.split('\n').length === data.process.packet_checklist.length && packet.text.split('\n').every(function (l, i) { return l.indexOf((i + 1) + '. ') === 0; }), 'the packet answer is a numbered list with one line for each item');
const squashed = index.filter(function (it) { return !it.q && it.text.split('\n').some(function (l) { return /^1[.)] .*\s2[.)] .*\s3[.)] /.test(l) || /^• .*\s• /.test(l); }); });
ok(!squashed.length, 'no answer runs a list together on one line' + (squashed.length ? ': ' + squashed.slice(0, 3).map(function (it) { return it.title.slice(0, 60); }).join(' | ') : ''));
const cut = index.filter(function (it) { return it.q && !(it.q.key_points || []).length && String(it.q.answer).replace(/\s+/g, ' ').trim().length > it.text.replace(/\s+/g, ' ').length + 5; });
ok(cut.length > 0 && cut.every(function (it) { return /…$/.test(it.text); }), 'every board answer that was cut ends in "…"');
// nothing Buddy needs touches the network
const code = fs.readFileSync(path.join(SRC, 'js', 'core', '11-buddy.js'), 'utf8');
ok(!/fetch\(|XMLHttpRequest|sendBeacon|new WebSocket|https?:\/\//.test(code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')), 'core/11-buddy.js has no network code and no web address');

console.log((failed ? 'FAILED: ' + failed + ' of ' : 'OK: all ') + (passed + failed) + ' Buddy checks' + (failed ? '' : ' pass'));
process.exit(failed ? 1 : 0);
