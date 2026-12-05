/* Tests for citation links (src/js/core/03-ui.js finds them, src/js/core/04-data.js says where each one opens).

     node tools/test_cites.js          check, and print a short tally
     node tools/test_cites.js --list   also print every citation found in the content and its link

   Runs the real code over src/data in a sandbox (no browser, no network). Every citation the content holds must open
   somewhere on a known public site, never on the House U.S. Code site (its section links answer "Page Not Found"), and
   a FAR, DFARS, PGI or AFARS cite that tools/far_anchors.py or tools/cite_links.py found on its page must open at its
   own place on that page, not at the top. A list of known cites pins the link each one must give. tools/check_content.py
   runs it too. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = path.join(__dirname, '..', 'src');
const LIST = process.argv.indexOf('--list') >= 0;
const data = {};
fs.readdirSync(path.join(SRC, 'data')).filter(function (f) { return /\.json$/.test(f) && f.charAt(0) !== '_'; })
  .forEach(function (f) { data[f.replace(/\.json$/, '')] = JSON.parse(fs.readFileSync(path.join(SRC, 'data', f), 'utf8')); });

const ls = {};
const sandbox = { console: console, setTimeout: setTimeout, clearTimeout: clearTimeout,
  localStorage: { getItem: function (k) { return k in ls ? ls[k] : null; }, setItem: function (k, v) { ls[k] = String(v); }, removeItem: function (k) { delete ls[k]; } },
  document: { getElementById: function () { return null; }, querySelector: function () { return null; }, querySelectorAll: function () { return []; }, addEventListener: function () {} },
  addEventListener: function () {}, CORB_DATA: data };
sandbox.window = sandbox; vm.createContext(sandbox);
['00-namespace.js', '01-store.js', '03-ui.js', '04-data.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(SRC, 'js', 'core', f), 'utf8'), sandbox, { filename: f }); });
const CORB = sandbox.CORB;
CORB.store.load(); CORB.data.init();
const url = function (c, o) { return CORB.data.citeUrl(c, o); };

let failed = 0, passed = 0;
function ok(cond, what) { if (cond) passed++; else { failed++; console.log('  FAIL: ' + what); } }
function is(c, want, o) { const got = url(c, o); ok(got === want, c + (o && o.legacy ? ' (old number)' : '') + ' should open ' + want + ', got ' + got); }

// ---- known cites and the link each must give
const RFO = 'https://www.acquisition.gov/far-overhaul/far-part-deviation-guide/far-overhaul-part-';
is('FAR 16.104', RFO + '16#FAR_16_104');
is('RFO FAR 16.104', RFO + '16#FAR_16_104');
is('FAR subpart 15.4', RFO + '15#FAR_Subpart_15_4');
is('FAR Part 19', RFO + '19#FAR_Part_19');
is('FAR 6.302-1', 'https://www.acquisition.gov/far/6.302-1', { legacy: true });
is('10 U.S.C. 3374', 'https://www.law.cornell.edu/uscode/text/10/3374');
is('10 USC 3374', 'https://www.law.cornell.edu/uscode/text/10/3374');
is('10 U.S.C. 2371b', 'https://www.law.cornell.edu/uscode/text/10/2371b');
is('41 U.S.C. § 1908', 'https://www.law.cornell.edu/uscode/text/41/1908');
is('48 CFR 52.212-4', 'https://www.ecfr.gov/current/title-48/section-52.212-4');
is('2 CFR 200.320(c)', 'https://www.ecfr.gov/current/title-2/section-200.320#p-200.320(c)');
is('2 CFR part 200, subpart D', 'https://www.ecfr.gov/current/title-2/part-200/subpart-D');
is('B-318046', 'https://www.gao.gov/products/b-318046');
is('91 FR 56056', 'https://www.federalregister.gov/citation/91-FR-56056');
// documents cited by name
is('DoDI 5000.74', 'https://www.esd.whs.mil/Portals/54/Documents/DD/issuances/dodi/500074p.PDF');
is('AR 25-1', 'https://armypubs.army.mil/ProductMaps/PubForm/Details.aspx?PUB_ID=1004709');
is('AR 25-10', null);
is('U.S.-ROK SOFA Article XV', 'https://www.usfk.mil/Portals/105/Documents/SOFA/A01_SOFA.Art.I-XXXI.pdf#page=14');
is('DoD FMR 7000.14-R Vol 5 Ch 13', 'https://comptroller.war.gov/Portals/45/Documents/fmr/current/Policy/VOLUME_05.pdf');
is('DoD FMR Vol. 2A ch. 1', 'https://comptroller.war.gov/Portals/45/Documents/fmr/current/Policy/VOLUME_02.pdf');
is('Class Deviation 2026-O0048', 'https://www.acq.osd.mil/dpap/dars/dfars_far_overhaul_class_deviations.html#:~:text=Class%20Deviation%202026%2DO0048');
is('DoDGARs', 'https://www.ecfr.gov/current/title-32/subtitle-A/chapter-I/subchapter-C');
is('DoDGARs 22.105', 'https://www.ecfr.gov/current/title-32/section-22.105');
ok((CORB.ui.citeRe().exec('per SOFA Article XV; USFKI 4901.01') || [])[0] === 'SOFA Article XV', 'a document cited by name is found in text');
ok(/^https:\/\/www\.acquisition\.gov\/dfars\/part-225[^#]*#DFARS_225\.7002-1$/.test(url('DFARS 225.7002-1') || ''), 'DFARS 225.7002-1 should open its section on the DFARS part 225 page, got ' + url('DFARS 225.7002-1'));
ok(/#DFARS_252\.225-7001$/.test(url('DFARS 252.225-7001') || ''), 'DFARS 252.225-7001 should keep all four clause digits and open the clause, got ' + url('DFARS 252.225-7001'));
ok(/^https:\/\/www\.acquisition\.gov\/afars\//.test(url('AFARS 5101.105-3') || '') || /afars-combined.*#page=\d+$/.test(url('AFARS 5101.105-3') || ''), 'AFARS 5101.105-3 should open on acquisition.gov or at its page of the AFARS, got ' + url('AFARS 5101.105-3'));
ok((CORB.ui.citeRe().exec('see DFARS 252.225-7001 for') || [])[0] === 'DFARS 252.225-7001', 'the citation finder should keep all four clause digits');

// ---- every citation in the content
const A = data.far_anchors || {}, L = data.cite_links || {};
const strings = [];
(function walk(x) { if (typeof x === 'string') strings.push(x); else if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') Object.keys(x).forEach(function (k) { if (k !== 'far_anchors' && k !== 'cite_links') walk(x[k]); }); })(
  Object.keys(data).filter(function (k) { return k !== 'far_anchors' && k !== 'cite_links'; }).map(function (k) { return data[k]; }));
const seen = {};
strings.forEach(function (s) { const re = CORB.ui.citeRe(); let m; while ((m = re.exec(s))) seen[m[0].replace(/\s+/g, ' ')] = (seen[m[0].replace(/\s+/g, ' ')] || 0) + 1; });
const hosts = {}, noAnchor = [];
const KNOWN = /^https:\/\/(www\.acquisition\.gov|www\.law\.cornell\.edu|www\.ecfr\.gov|www\.federalregister\.gov|www\.gao\.gov|www\.acq\.osd\.mil|api\.army\.mil|www\.esd\.whs\.mil|dodsoco\.ogc\.osd\.mil|comptroller\.war\.gov|armypubs\.army\.mil|www\.usfk\.mil|www\.state\.gov|armyeitaas\.sharepoint-mil\.us)\//;
Object.keys(seen).sort().forEach(function (c) {
  const u = url(c), host = CORB.data.citeHost(u) || '(none)';
  hosts[host] = (hosts[host] || 0) + 1;
  if (LIST) console.log(c + '  ->  ' + u);
  ok(!!u, c + ' should open somewhere');
  if (!u) return;
  ok(!/uscode\.house\.gov/.test(u), c + ' must not open the House U.S. Code site');
  ok(KNOWN.test(u), c + ' opens an unexpected site: ' + u);
  const r = c.replace(/^RFO\s+/i, '');
  const f = /^FAR\s+(.*)$/i.exec(r);
  if (f) {
    const key = f[1].replace(/^(part|subpart)\s+/i, function (m0, w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() + ' '; });
    if (A[key]) ok(u.indexOf('#') > 0, c + ' is on its RFO page but opens at the top: ' + u);
  }
  const s = /^(DFARS PGI|AFARS PGI|PGI|DFARS|AFARS)\s+/i.exec(r);
  if (s && u.indexOf('#') < 0) noAnchor.push(c);
});
ok(noAnchor.length <= 25, noAnchor.length + ' DFARS, PGI or AFARS cites open a page with no place on it (allowed 25): ' + noAnchor.slice(0, 25).join(', '));

console.log('test_cites: ' + Object.keys(seen).length + ' different citations; ' + Object.keys(hosts).sort(function (a, b) { return hosts[b] - hosts[a]; }).map(function (h) { return h + ' ' + hosts[h]; }).join(', '));
console.log((failed ? 'FAILED ' + failed + ' of ' : 'passed all ') + (passed + failed) + ' checks');
process.exit(failed ? 1 : 0);
