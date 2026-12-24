// Content and logic checks. Run: node battlestaff/tests/unit.mjs   (no packages needed; GitHub Actions runs it before every publish)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), site = path.join(here, '../site');
globalThis.fetch = async u => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(path.join(site, u), 'utf8')) });
globalThis.localStorage = { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = v; } };
const D = await import('../site/js/data.js'), St = await import('../site/js/state.js'), Pl = await import('../site/js/plan.js'), U = await import('../site/js/ui.js');
const { DB, RISK, EVENTS } = D; await D.loadData();
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } }, sec = t => console.log(t);
const uniq = a => new Set(a).size === a.length;

sec('Content structure');
ok(DB.lessons.length === 28, '28 lessons'); ok([1, 2, 3, 4].map(b => DB.lessons.filter(l => l.block === b).length).join() === '8,8,8,4', 'the home map has full rows'); ok(DB.lessons.every((l, i) => !i || l.block >= DB.lessons[i - 1].block), 'lessons in module order'); ok(uniq(DB.lessons.map(l => l.id)), 'lesson ids'); ok(uniq(DB.questions.map(q => q.id)), 'question ids'); ok(uniq(DB.cards.map(c => c.id)), 'card ids'); ok(uniq(DB.written.map(c => c.id)), 'written ids');
ok(uniq(DB.questions.map(q => q.q)), 'no repeated questions'); ok(uniq(DB.cards.map(c => c.f)), 'no repeated card fronts');
for (const q of DB.questions) { ok(DB.L[q.l], q.id + ' lesson'); ok(q.o.length === 4 && uniq(q.o.map(x => x.toLowerCase())), q.id + ' options'); ok(q.w && q.r && q.q, q.id + ' why and ref'); ok(q.q.length < 190, q.id + ' stem length'); }
for (const c of DB.cards) ok(DB.L[c.l] && c.f && c.b && c.b.length < 330, c.id);
for (const l of DB.lessons) { ok(l.qs.length >= 6, l.id + ' has 6+ questions'); ok(l.cs.length >= 3, l.id + ' has 3+ cards'); ok(l.refs.length && l.traps.length && l.points.length >= 7 && l.graded && l.why, l.id + ' complete'); ok(l.ev.every(e => EVENTS[e]), l.id + ' events'); for (const t of [l.table, l.table2].filter(Boolean)) ok(t.cap && t.rows.length && t.rows.every(r => r.length === t.head.length), l.id + ' table shape'); for (const f of l.figs || []) ok(DB.G[f] && DB.gName[f], l.id + ' figure ' + f); }
for (const w of DB.written) { ok(DB.L[w.l] && EVENTS[w.ev] && w.p && w.m.length > 80 && w.r.length >= 5 && w.mins > 0, w.id); ok(!w.sc || DB.drills.scenario.length > 200, w.id + ' scenario'); }
for (const e of Object.keys(EVENTS)) ok(DB.written.some(w => w.ev === e) || DB.overlays.some(o => o.ev === e), 'practice exists for ' + e);
ok(DB.drills.annexes.length === 26 && DB.drills.annexes.map(a => a[0]).join('') === 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'annexes A to Z'); ok(DB.annex.I[1] === 'Air Defense', 'Annex I is Air Defense (FM 5-0, 2024)'); ok(DB.annex.W[1] === 'Operational Contract Support', 'Annex W'); ok(DB.annex.N[1] === 'Space Operations', 'Annex N is Space Operations (FM 5-0, Change 1, 2022)'); ok(!DB.drills.annexQuiz.some(a => DB.annex[a][1] === 'Spare'), 'spare annexes are not quizzed');
ok(DB.drills.steps7.length === 7 && uniq(DB.drills.mdmp.map(m => m[0])) && uniq(DB.drills.mdmp.map(m => m[1] + m[3])), 'each MDMP product has one answer'); for (const m of DB.drills.mdmp) ok(m.length === 5 && m[2] >= 0 && m[2] <= 6 && /^[io]$/.test(m[3]) && m[4], 'MDMP product ' + m[0]); for (let i = 0; i < 7; i++) ok(DB.drills.mdmp.some(m => m[2] === i && m[3] === 'o'), 'MDMP drill covers step ' + (i + 1));
for (const g of ['eq', 'in', 'ac']) ok(DB.equip.filter(u => u.g === g).length >= 4, 'enough symbols to quiz: ' + g); for (const u of [...DB.units, ...DB.equip]) ok(u.s.includes('<') && u.n && u.c && u.b, 'symbol ' + u.id); ok(uniq(DB.equip.map(u => u.n)) && uniq([...DB.units, ...DB.equip].map(u => u.id)), 'symbol names');
for (const s of DB.drills.sorter) ok(s[2] >= 0 && s[2] <= 4 && s[3], s[0]); for (let i = 0; i < 5; i++) ok(DB.drills.sorter.filter(s => s[2] === i).length >= 1, 'sorter covers paragraph ' + (i + 1));
for (const s of DB.drills.sequences) ok(uniq(s[3]) && s[3].length >= 4 && DB.L[s[1]], s[0]); for (const g of DB.drills.graphics) ok(DB.G[g[0]]?.s.includes('<') && g[2], 'graphic ' + g[0]); for (const b of DB.drills.builds) ok(DB.U[b[2].e], b[0]);
for (const o of DB.overlays) { ok(o.svg.length > 5000 && o.items.length >= 20 && uniq(o.items) && o.order.length >= 8, 'overlay ' + o.id); ok(!/undefined|NaN|ERROR/.test(o.svg), 'overlay svg clean ' + o.id); }
ok(uniq(DB.library.glossary.map(g => g[0])), 'glossary unique'); for (const s of DB.library.sources) ok(/^https:\/\//.test(s[1]), 'source https ' + s[0]); for (const g of DB.library.glossary) ok(g.length === 3 && g[1] && /\.$/.test(g[2]) && g[2].length < 160, 'glossary meaning ' + g[0]);

{ // A test-taker who knows nothing should not score by looking at the shape of the options.
  const by = pickLen => DB.questions.reduce((s, q) => { const n = q.o.map(x => x.length), m = pickLen(...n); return s + (n[0] === m ? 1 / n.filter(x => x === m).length : 0); }, 0) / DB.questions.length;
  ok(by(Math.max) < .33, 'the longest option is not a giveaway: ' + by(Math.max).toFixed(2)); ok(by(Math.min) < .33, 'the shortest option is not a giveaway: ' + by(Math.min).toFixed(2));
}
for (const w of DB.written.filter(w => w.ev === 'sae')) { const n = w.x?.split(/\s+/).length || 0; ok(n > w.words * .85 && n < w.words * 1.15, w.id + ' has a full example essay at the length asked: ' + n); }

sec('The site as files');
const rd = f => fs.readFileSync(path.join(site, f), 'utf8'), list = d => fs.readdirSync(path.join(site, d)).map(f => d + '/' + f), sw = rd('sw.js'), inSw = new Function('self', sw.slice(sw.indexOf('const CACHE'), sw.indexOf('self.addEventListener')) + 'return FILES;')({ location: 'https://x/a/sw.js' });
for (const f of inSw) ok(f === './' || fs.existsSync(path.join(site, f)), 'offline list names a real file: ' + f); for (const f of [...list('js'), ...list('data'), ...list('css'), ...list('fonts').filter(f => /woff2$/.test(f)), ...list('vendor')]) ok(inSw.includes(f), 'works offline: ' + f);
for (const f of ['index.html', 'css/app.css', 'sw.js', 'manifest.webmanifest', ...list('js')]) ok(!/(src|href)="(https?:)?\/\/|url\(['"]?https?:|import\(['"]https?:|from ['"]https?:|fetch\(['"`]https?:/.test(rd(f).replace(/<a [^>]*>/g, '')), f + ' loads nothing from another site'); ok(JSON.parse(rd('manifest.webmanifest')).icons.every(i => fs.existsSync(path.join(site, i.src))), 'icons exist');

sec('Overlay orders match the drawings');
const need = { offense: ['PL ASH', 'PL BIRCH', 'PL CEDAR', 'AA HAWK', 'STEEL', 'IRON', 'OBJ LION', 'OBJ TIGER', 'SBF 1', 'NAI 1', 'AB1001', '3/52', '2-79 IN', '6-52 CAV'], defense: ['FEBA', 'PL ELM', 'PL PINE', 'BHL', 'EA HAMMER', 'NAI 1', 'NAI 2', 'TAI 1', 'AA FOX', 'CATK', 'AB2001', '1-79 IN', '2-79 IN'], coa: ['PL RED', 'PL WHITE', 'PL BLUE', 'OBJ DENVER', 'OBJ AUSTIN', 'NAI 3', 'FSCL', 'KESSLER', '1/52', '2/52', 'BSA', 'ME'] };
for (const [k, a] of Object.entries(need)) for (const t of a) ok(DB.O[k].svg.includes(t), `${k} drawing shows ${t}`);

sec('Doctrine guardrails');
const all = JSON.stringify([DB.lessons.map(l => [l.points, l.steps, l.table, l.graded]), DB.questions.map(q => [q.o[0], q.w]), DB.cards, DB.written.map(w => [w.r, w.m]), DB.overlays.map(o => [o.order, o.items])]);
ok(!/\bADRP\b/.test(JSON.stringify([DB.cards, DB.questions.map(q => q.r), DB.lessons.map(l => l.refs)])), 'no ADRP cited as a reference'); ok(!/\bWARNO\b/.test(all), 'uses WARNORD'); ok(!/battlefield \(IPB\)|\bIPB\b/.test(JSON.stringify([DB.cards, DB.written])), 'uses IPOE'); ok(!/decisive operation|shaping operation/i.test(JSON.stringify([DB.cards, DB.written, DB.overlays.map(o => o.order)])), 'uses main and supporting efforts');
const exp = 'EH EH H H M|EH H H M L|H M M L L|M L L L L'; ok(RISK.m.map(r => r.join(' ')).join('|') === exp, 'risk matrix'); ok(DB.L.rsk.table.rows.map(r => r.slice(1).join(' ')).join('|') === exp, 'risk table in the lesson matches the drill');
ok(DB.seq.q_mdmp[3].length === 7 && DB.L.pln.table.rows.length === 7, 'MDMP has seven steps'); ok(DB.L.ops.table.rows.length === 9, 'nine imperatives'); ok(DB.seq.q_tlp[3].length === 8, 'eight TLPs'); ok(DB.L.sus.table.rows.length === 10, 'ten classes of supply');
ok(DB.L.man.steps.items.length === 17, 'mission analysis has 17 steps'); ok(DB.L.pln.table2.rows.length === 7, 'inputs for all seven steps'); ok(DB.L.joi.table.rows.length === 12, 'twelve joint principles'); ok(DB.L.jpp.steps.items.length === 7 && DB.L.jpp.table.rows.length === 7, 'JPP has seven steps');
ok(DB.L.stb.steps.items.length === 6 && DB.L.stb.table2.rows.length === 3, 'six stability tasks, three kinds of duty status'); ok(DB.L.tac.points.filter(p => p[0] === 'Forms of maneuver' && /frontal attack/.test(p[1])).length === 1 && !/frontal assault/i.test(JSON.stringify([DB.cards, DB.questions.map(q => q.o[0]), DB.lessons.map(l => l.points), DB.written.map(w => w.m)])), 'frontal attack, as FM 3-90 (2023) has it');
ok(!/decisive action/i.test(JSON.stringify([DB.cards, DB.written, DB.lessons.map(l => l.steps)])), 'decisive action is not taught as a current term'); ok(!/\bto defeat\b/i.test(JSON.stringify([DB.drills.scenario, DB.written.filter(w => /poa|coa/.test(w.ev)).map(w => w.m), DB.overlays.map(o => [o.order, o.items])])), 'practice orders use listed tactical mission tasks');
ok(!/ATP 6-22\.6|TC 7-100 series/.test(JSON.stringify([DB.lessons.map(l => l.refs), DB.questions.map(q => q.r), DB.library.pubs])), 'no reference that is off the current lists');
ok(!/—/.test(JSON.stringify(DB.lessons) + JSON.stringify(DB.questions) + JSON.stringify(DB.cards) + JSON.stringify(DB.written)), 'plain punctuation');
const longest = DB.questions.filter(q => q.o[0].length > 1.25 * Math.max(...q.o.slice(1).map(x => x.length))).length; ok(longest / DB.questions.length < .2, `correct answer stands out by length in only ${longest} of ${DB.questions.length}`);

sec('Study plan');
for (const n of [1, 2, 3, 5, 8, 14, 21, 40, 69, 120, 300]) for (const mins of [20, 30, 45, 60, 90, 120]) {
  St.S.cfg.created = '2026-12-23'; St.S.cfg.start = U.addDays('2026-12-23', n); St.S.cfg.mins = mins; const p = Pl.plan(), k = `${n} days at ${mins}`;
  ok(p.days.length === n && p.days[0].d === '2026-12-23' && p.days[n - 1].d === U.addDays(St.S.cfg.start, -1), k + ': dates'); ok(uniq(p.all.map(t => t.id)), k + ': unique task ids');
  for (const l of DB.lessons) ok(p.all.filter(t => t.key === 'L:' + l.id).length === (p.out.includes(l.id) ? 0 : 1), `${k}: lesson ${l.id} once, or named as left out`);
  for (const x of ['O:offense', 'O:coa', 'O:defense', 'W:e_integ', 'W:e_mc', 'W:o_mission', 'W:o_warno', 'W:w_mdo', 'L:sym', 'L:ops', 'L:tac', 'L:man', 'L:ord']) ok(p.all.some(t => t.key === x), `${k}: ${x} stays however short the time`);
  if (n >= 40 && mins >= 45) ok(!p.out.length, k + ': every lesson fits');
  ok(p.days.every(d => d.tasks[0].key === 'C'), k + ': daily cards'); ok(p.all.every(t => t.t && t.m > 0 && t.h.startsWith('#')), k + ': tasks complete'); ok(p.weeks.flatMap(w => w.days).length === n, k + ': weeks');
  if (n >= 21 && mins >= 60) ok(p.days.every(d => d.m <= mins * 1.4 + 10), `${k}: heavy days are evened out (longest ${Math.max(...p.days.map(d => d.m))})`);
  if (n >= 21 && mins >= 45) { const over = p.days.filter(d => d.m > mins * 1.6 + 25); ok(!over.length, `${k}: no day far over the limit (${over.map(d => d.d + ' ' + d.m)})`); ok(p.days.filter(d => d.tasks.length === 1).length <= 1, k + ': no empty days'); }
  if (n >= 8) ok(p.days.slice(-2).every(d => d.light), k + ': light finish');
}
const order = (() => { St.S.cfg.start = '2027-02-01'; St.S.cfg.mins = 45; return Pl.plan().all.map(t => t.key); })(); for (const w of DB.written.filter(w => w.ev === 'sar' || w.ev === 'poa')) if (order.includes('W:' + w.id)) ok(order.indexOf('L:' + w.l) < order.indexOf('W:' + w.id), 'lesson comes before ' + w.id); ok(order.indexOf('L:coa') < order.indexOf('O:coa') && order.indexOf('L:sym') < order.indexOf('O:offense'), 'lesson comes before drawing');
St.S.tasks['L:grd#1@2026-12-23'] = Date.parse('2026-12-24T10:00'); St.S.cfg.created = '2026-12-30'; ok(!Pl.plan().all.some(t => t.key === 'L:grd'), 're-plan drops finished lessons'); delete St.S.tasks['L:grd#1@2026-12-23'];

sec('Saving and merging');
const A = St.sane({ v: 1, items: { q1: { n: 1, c: 1, l: 1, t: 10 }, q2: { n: 1, c: 0, l: 0, t: 30 } }, log: { '2026-12-23': { q: 5 } } }), B = St.sane({ v: 1, items: { q1: { n: 2, c: 1, l: 0, t: 20 }, q3: { n: 1, c: 1, l: 1, t: 5 } }, log: { '2026-12-23': { q: 3, c: 9 } }, read: { ops: 7 } }), M = St.merge(A, B), N = St.merge(B, A);
ok(M.items.q1.l === 0 && M.items.q2 && M.items.q3 && M.read.ops === 7, 'newest entry wins, nothing lost'); ok(M.log['2026-12-23'].q === 5 && M.log['2026-12-23'].c === 9, 'daily counts keep the larger'); ok(St.same(M.items, N.items) && St.same(M.log, N.log), 'merge order does not matter'); ok(St.same(St.merge(M, M), M), 'merge is stable');
const T1 = St.sane({ v: 1, tasks: { a: 100 } }), T2 = St.sane({ v: 1, tasks: { a: -200 } }); ok(St.merge(T1, T2).tasks.a === -200 && St.merge(T2, T1).tasks.a === -200, 'a later untick wins on both sides');
const W1 = St.sane({ v: 1, wr: { w: { s: .9, last: .9, n: 2, t: 10 } } }), W2 = St.sane({ v: 1, wr: { w: { s: .5, last: .5, n: 1, t: 20 } } }); ok([St.merge(W1, W2), St.merge(W2, W1)].every(m => m.wr.w.s === .9 && m.wr.w.last === .5 && m.wr.w.n === 2), 'the best score survives a merge');
const C1 = St.sane({ v: 1, cfg: { created: '2026-12-23', t: 0 } }), C2 = St.sane({ v: 1, cfg: { created: '2026-12-26', t: 0 } }); ok(St.merge(C1, C2).cfg.created === '2026-12-23' && St.merge(C2, C1).cfg.created === '2026-12-23', 'the first plan wins when no date was set');
const X = St.sane({ v: 1, exams: Object.fromEntries(Array.from({ length: 90 }, (_, i) => [1000 + i, { t: 1000 + i }])) }); St.trimExams(X); ok(Object.keys(X.exams).length === 60 && X.exams[1089] && !X.exams[1000], 'history keeps the newest 60'); ok(!St.hasWork(St.sane({})) && St.hasWork(A), 'a blank record is not worth saving');
const R = St.sane({ v: 1, epoch: 99 }); ok(!Object.keys(St.merge(A, R).items).length && !Object.keys(St.merge(R, A).items).length, 'a reset wins on every device');
for (const junk of [null, 5, 'x', [], {}, { v: 2 }, { v: 1, items: null, cfg: { start: 'soon', mins: 'NaN' } }, { v: 1, cards: [1, 2] }]) { const s = St.sane(junk); ok(U.daysBetween(U.dayStr(), s.cfg.start) === 42 && s.cfg.mins === 45 && typeof s.items === 'object' && !Array.isArray(s.cards), 'bad data is repaired: ' + JSON.stringify(junk)); }

sec('Class files');
const K = await import('../site/js/course.js'), day = n => ({ n, title: 'Day', blocks: [['Topic', 2, 'tac']] }), cls = { kind: 'bsprep-class', v: 1, label: 'Class 001', days: [day(1), day(2)], ready: [['k_a', 'Orders', 'Letter']] };
ok(K.good(cls), 'a class file is accepted'); for (const [m, x] of [['nothing', null], ['a backup', { v: 1, items: {} }], ['no days', { ...cls, days: [] }], ['a skipped day', { ...cls, days: [day(1), day(3)] }], ['due dates as text', { ...cls, days: [{ ...day(1), due: 'SAR' }] }], ['openings as text', { ...cls, days: [{ ...day(1), open: 'SAR' }] }], ['a bad checklist id', { ...cls, ready: [['"><img', 'x', 'y']] }]]) ok(!K.good(x), 'refused: ' + m);
St.S.cfg.start = '2027-02-02'; ok(K.dayDate(1) === '2027-02-02' && K.dayDate(4) === '2027-02-05' && K.dayDate(5) === '2027-02-08' && K.dayDate(22) === '2027-03-03', 'class days skip weekends'); St.S.cfg.start = '2027-02-06'; ok(K.dayDate(1) === '2027-02-08', 'a weekend start moves to Monday');
ok(K.good({ ...cls, sheets: [{ c: 'L1', t: 'One', l: ['tac'], goal: 'Do it', read: [['FM', '1-1']] }], editions: [['FM', 'old', 'new']] }), 'course sheets are accepted'); for (const [m, x] of [['sheet without a goal', { sheets: [{ c: 'L1', t: 'One', l: [], read: [] }] }], ['reading as text', { sheets: [{ c: 'L1', t: 'One', l: [], goal: 'x', read: 'FM 5-0' }] }], ['editions with two columns', { editions: [['FM', 'old']] }]]) ok(!K.good({ ...cls, ...x }), 'refused: ' + m);
ok(!/\bBS10\d/.test(list('data').map(rd).join('')), 'no course sheet numbers in the public data');
ok(!fs.existsSync(path.join(site, 'data/class.json')) && !/class-file/.test(rd('index.html')), 'no class schedule in the public site');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.name === 'node_modules' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]), packet = walk(path.join(site, '..')).filter(f => /\.(pdf|pptx?|docx?|xlsx?)$/i.test(f) || (/\.json$/i.test(f) && /"kind"\s*:\s*"bsprep-class"/.test(fs.readFileSync(f, 'utf8'))));
ok(!packet.length, 'this repository is public: remove the class file or course packet ' + packet.map(f => path.basename(f)).join(', '));

sec('Dates');
ok(U.daysBetween('2026-12-23', '2027-02-01') === 40, '40 days to 1 February'); ok(U.addDays('2026-12-31', 1) === '2027-01-01', 'year rollover'); ok(U.daysBetween('2027-03-13', '2027-03-15') === 2, 'daylight saving change'); ok(U.dtg(new Date(2027, 1, 12, 5, 0)) === '120500FEB27', 'date-time group');
console.log(`\n${pass} checks passed, ${fail} failed`); process.exit(fail ? 1 : 0);
