/* Tests for the Ask Mentor bubble (src/js/core/11-buddy.js; the code keeps the old name, Buddy): does a plain question
   find the right passage? Also: the reader sees one name, Mentor; no API key or request in the mentor's code; and the
   "Ask an AI" links (core/06b-connector-network.js) and the Android hand-off page (the repository's src/web/root/ask-ai.html).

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
  Object.defineProperty(CORB, '__sb', { value: sandbox });   // to load more of the app's files into this device later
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

// ---- one name for the reader: Mentor (the code keeps "buddy"), and "Ask an AI" with no key ----
console.log('Mentor: one name, and Ask an AI without a key');
ok(C.buddy.name() === 'Mentor', 'the bubble is called Mentor (meta.buddy.name), got ' + C.buddy.name());
// every string literal in the app's code, comments left out (a small tokenizer: quotes inside comments and regular
// expressions would fool a plain regex)
function literals(code) {
  const out = []; let i = 0;
  while (i < code.length) {
    const c = code[i], n = code[i + 1];
    if (c === '/' && n === '*') { const e = code.indexOf('*/', i + 2); i = e < 0 ? code.length : e + 2; continue; }
    if (c === '/' && n === '/') { const e = code.indexOf('\n', i); i = e < 0 ? code.length : e; continue; }
    if (c === '/' && /[(,=:[!&|?{};]\s*$/.test(code.slice(Math.max(0, i - 20), i))) {   // a regular expression
      i++; let cls = false;
      while (i < code.length && (code[i] !== '/' || cls)) { if (code[i] === '\\') i++; else if (code[i] === '[') cls = true; else if (code[i] === ']') cls = false; else if (code[i] === '\n') break; i++; }
      i++; continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1, s = '';
      while (j < code.length && code[j] !== c) { if (code[j] === '\\') { s += code[j + 1]; j += 2; continue; } if (code[j] === '\n' && c !== '`') break; s += code[j]; j++; }
      out.push(s); i = j + 1; continue;
    }
    i++;
  }
  return out;
}
function jsFiles(dir) { return fs.readdirSync(dir, { withFileTypes: true }).flatMap(function (e) { const p = path.join(dir, e.name); return e.isDirectory() ? jsFiles(p) : /\.js$/.test(e.name) ? [p] : []; }); }
const appJs = jsFiles(path.join(SRC, 'js')).concat(fs.existsSync(path.join(SRC, 'arcade', 'js')) ? jsFiles(path.join(SRC, 'arcade', 'js')) : []);
const said = [];
appJs.forEach(function (f) { literals(fs.readFileSync(f, 'utf8')).forEach(function (s) { if (/\s/.test(s) && /buddy|api key|connect an ai|ai endpoint|ai connector/i.test(s)) said.push(path.basename(f) + ': ' + s.slice(0, 70)); }); });
ok(!said.length, 'no text the reader sees says Buddy, API key, AI endpoint or AI connector' + (said.length ? ': ' + said.slice(0, 4).join(' | ') : ''));
// the mentor and its links hold no key and make no request
const strip = function (s) { return s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1'); };
['core/06-connector.js', 'core/06b-connector-network.js', 'core/11-buddy.js', 'views/mentor.js', 'views/settings.js'].forEach(function (f) {
  const code = strip(fs.readFileSync(path.join(SRC, 'js', f), 'utf8'));
  ok(!/fetch\(|XMLHttpRequest|sendBeacon|new WebSocket/.test(code), f + ' makes no request of its own');
  ok(!/api ?key|apiKey|baseUrl|settings\.connector/i.test(code), f + ' has no API key, endpoint or connector setting');
});
// the links: the three sites, the question in each, a prompt that fits in a web address
['06-connector.js', '06b-connector-network.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(SRC, 'js', 'core', f), 'utf8'), C.__sb, { filename: f }); });
const cx = C.connector;
const links = cx.askOnline('What is a J&A?');
ok(links.map(function (a) { return a.label; }).join('|') === 'Google AI Mode|ChatGPT|Claude', 'the three buttons are Google AI Mode, ChatGPT and Claude');
ok(/^https:\/\/www\.google\.com\/search\?udm=50&q=/.test(links[0].url) && /^https:\/\/chatgpt\.com\/\?q=/.test(links[1].url) && /^https:\/\/claude\.ai\/new\?q=/.test(links[2].url), 'each button opens its own site');
ok(links.every(function (a) { return a.url.indexOf(encodeURIComponent('What is a J&A?')) > 0 && a.url.indexOf(encodeURIComponent('RFO numbering since 1 February 2026')) > 0; }), 'each link carries the question and the board context');
const longQ = 'Explain the bona fide needs rule in detail. '.repeat(120), ep = cx.explainPrompt(longQ);
ok(ep.length <= cx.PROMPT_MAX && /…$/.test(ep), 'a long question is cut to fit (' + ep.length + ' characters) and ends in "…"');
const dims = ['Regulatory knowledge', 'Judgment and risk awareness', 'Communication', 'Composure and professionalism'];
const cpLong = cx.critiquePrompt({ question: 'When may a KO limit sources under FAR 6.103-1? '.repeat(20), mine: 'My long answer about the rule and the cite. '.repeat(80), model: 'The model answer with every exception. '.repeat(80), rubric: dims });
ok(cpLong.length <= cx.PROMPT_MAX && cpLong.indexOf('…') > 0 && /Question: /.test(cpLong) && /My answer: /.test(cpLong) && dims.every(function (d) { return cpLong.indexOf(d) > 0; }), 'a long critique is cut to fit (' + cpLong.length + ' characters), with the question, the answer and the rubric');
const cpShort = cx.critiquePrompt({ question: 'What is the SAT?', mine: 'The simplified acquisition threshold.', model: '$350,000 under the RFO.', rubric: dims });
ok(cpShort.indexOf('The simplified acquisition threshold.') > 0 && cpShort.indexOf('$350,000 under the RFO.') > 0 && cpShort.indexOf('…') < 0, 'a short critique is sent whole, with the app\'s study answer');
ok(/none yet/.test(cx.critiquePrompt({ question: 'What is the SAT?', mine: '', rubric: dims })), 'a critique with no answer asks for a board-ready answer instead');
// Android: ChatGPT and Claude go through the site's hand-off page, the prompt in the # part; Google stays direct
const and = cx.links('What is a J&A?', { android: true });
ok(/^https:\/\/www\.google\.com\/search\?udm=50&q=/.test(and[0].url) && and[1].url.indexOf('https://rabinnapit.github.io/51C/ask-ai.html#ai=chatgpt&q=') === 0 && and[2].url.indexOf('https://rabinnapit.github.io/51C/ask-ai.html#ai=claude&q=') === 0, 'on Android ChatGPT and Claude open through /51C/ask-ai.html#ai=…');
ok(cx.links('x', { android: false })[1].url.indexOf('https://chatgpt.com/?q=') === 0, 'everywhere else the links are direct');
// the hand-off page itself (in the repository's src/web/root/): each AI goes to its own site with the prompt; anything else nowhere
const pageFile = path.join(__dirname, '..', '..', 'src', 'web', 'root', 'ask-ai.html');
if (fs.existsSync(pageFile)) {
  const page = fs.readFileSync(pageFile, 'utf8'), script = (page.match(/<script>([\s\S]*?)<\/script>/) || [])[1] || '';
  ok(!/<(script|link|img|iframe)[^>]+(src|href)="https?:/.test(page) && /noindex/.test(page), 'the hand-off page loads nothing from outside and is not indexed');
  const go = function (hash) {
    const els = { msg: { textContent: '' }, go: { href: '', textContent: '', hidden: true } }, sb = { replaced: null };
    sb.location = { hash: hash, replace: function (u) { sb.replaced = u; } };
    sb.document = { title: '', getElementById: function (id) { return els[id]; } };
    vm.createContext(sb); vm.runInContext(script, sb); return sb.replaced;
  };
  const prompt = 'I am preparing for the warrant board. My question: what is a J&A? 100% + more';
  [['google', 'https://www.google.com/search?udm=50&q='], ['chatgpt', 'https://chatgpt.com/?q='], ['claude', 'https://claude.ai/new?q=']].forEach(function (s) {
    ok(go('#ai=' + s[0] + '&q=' + encodeURIComponent(prompt)) === s[1] + encodeURIComponent(prompt), 'the hand-off page sends ai=' + s[0] + ' to ' + s[1].split('?')[0] + ' with the prompt');
  });
  ok(['#ai=evil&q=x', '#ai=constructor&q=x', '#ai=__proto__&q=x', '#q=x', '', '#ai=https://evil.example&q=x'].every(function (h) { return go(h) === null; }), 'the hand-off page goes nowhere for any other value');
} else ok(false, 'the hand-off page src/web/root/ask-ai.html is missing');

console.log((failed ? 'FAILED: ' + failed + ' of ' : 'OK: all ') + (passed + failed) + ' Buddy checks' + (failed ? '' : ' pass'));
process.exit(failed ? 1 : 0);
