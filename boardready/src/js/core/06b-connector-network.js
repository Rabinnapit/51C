/* CORE-06B-CONNECTOR-NETWORK — "Ask an AI": one block of three links that open Google AI Mode, ChatGPT or Claude in a new
   tab, in the reader's own account, with the question and the board's context already filled in (no copy and paste, no
   key, no account in this app). A plain link: nothing is sent until the reader taps one, and this file makes no request
   of its own. The same block, same look and same words, sits under Mentor's answers in the chat bubble
   (core/11-buddy.js) and under every answer and critique on the Mentor page (views/mentor.js). Each prompt stays under
   MAX characters so it fits in a web address (Google's is the tightest); a long answer is cut with a visible "…".
   tools/build.py leaves this file out of the offline candidate edition, so that edition shows no such links and Mentor
   answers from the app only. */
(function () {
  'use strict';
  var CORB = window.CORB, cx = CORB.connector;
  if (!cx) return;
  cx.online = true;

  var MAX = 1800;
  var SITES = [['Google AI Mode', 'https://www.google.com/search?udm=50&q='], ['ChatGPT', 'https://chatgpt.com/?q='], ['Claude', 'https://claude.ai/new?q=']];
  var CONTEXT = 'I am a U.S. Army contracting professional preparing for a Contracting Officer Review Board (the warrant board). ' +
    'The FAR in force is the one rewritten by the Revolutionary FAR Overhaul (RFO numbering since 1 February 2026). ';
  var STUDY = 'This is for study: I will check every cite myself.';
  cx.PROMPT_MAX = MAX;
  cx.SITES = SITES.map(function (s) { return s[0]; });

  function str(v) { return v == null ? '' : String(v); }
  // keeps single line breaks, drops runs of spaces and blank lines, so a pasted answer costs as few characters as possible
  function tidy(s) { return str(s).replace(/\r/g, '').replace(/[ \t ]+/g, ' ').replace(/ ?\n[\s\n]*/g, '\n').trim(); }
  // cut at a word, never mid-word, and end in "…" so a cut text never looks whole
  function clip(s, n) {
    s = tidy(s); n = Math.max(0, Math.floor(n));
    if (s.length <= n) return s;
    if (n < 2) return '';
    var cut = s.slice(0, n - 1), sp = Math.max(cut.lastIndexOf(' '), cut.lastIndexOf('\n'));
    if (sp > n * 0.6) cut = cut.slice(0, sp);
    return cut.replace(/[\s,;:.\-–—]+$/, '') + '…';
  }

  // Explain: the reader's question with the board's context.
  cx.explainPrompt = function (q) {
    var head = CONTEXT + 'Please answer for that, name the FAR, DFARS or AFARS cite, and say what the board would probe. ' + STUDY + '\n\nMy question: ';
    return head + clip(q, MAX - head.length);
  };

  // Critique: grade the reader's answer against the question and the board rubric. o = { question, mine, model, rubric: [names] }.
  // The question keeps up to a quarter of the room, the reader's answer most of the rest, and the app's study answer what is
  // left (it is left out when too little room remains to be of use).
  cx.critiquePrompt = function (o) {
    o = o || {};
    var dims = (Array.isArray(o.rubric) ? o.rubric : []).map(str).filter(Boolean);
    var head = CONTEXT + 'Grade my answer the way the board would. ' +
      (dims.length ? 'Score me 1 to 5 on each: ' + dims.join('; ') + '. ' : 'Score me 1 to 5. ') +
      'Say what I got right, what a board member would probe, and give a better answer with the FAR, DFARS or AFARS cite. ' + STUDY;
    var qLbl = '\n\nQuestion: ', mLbl = '\n\nMy answer: ', sLbl = '\n\nThe study answer in my app, for comparison (it may be unverified): ';
    var mine = tidy(o.mine), model = tidy(o.model);
    var room = MAX - head.length - qLbl.length - mLbl.length;
    var q = clip(o.question || 'see my answer', Math.min(420, Math.max(120, room * 0.25)));
    room -= q.length;
    if (!mine) mine = '(none yet: give me a board-ready answer instead)';
    var withModel = !!model && room - Math.min(mine.length, room * 0.6) - sLbl.length >= 160;
    var m = clip(mine, withModel ? Math.max(room * 0.6, room - sLbl.length - model.length) : room);
    room -= m.length;
    var out = head + qLbl + q + mLbl + m;
    if (withModel) out += sLbl + clip(model, room - sLbl.length);
    return out.slice(0, MAX);
  };

  // On Android the ChatGPT and Claude apps claim chatgpt.com and claude.ai, so a direct link leaves Board Ready for that
  // app. There those two buttons go through the site's hand-off page (/51C/ask-ai.html, outside every installed app's
  // scope; the repository's src/web/root/ask-ai.html), which opens in the in-app tab with an X, as Google AI Mode does,
  // and moves on by itself. The AI and the prompt travel in the # part, which never reaches the web server. Everywhere
  // else, and for Google, the link is direct.
  var VIA_HANDOFF = { ChatGPT: 'chatgpt', Claude: 'claude' };
  function android() { try { return /Android/i.test(String(navigator.userAgent || '')); } catch (e) { return false; } }
  function handoffPage() {
    var site = str(((CORB.DATA && CORB.DATA.meta) || {}).site_url).trim();   // https://<owner>.github.io/51C/boardready/
    return site ? site.replace(/\/+$/, '').replace(/\/[^\/]*$/, '/') + 'ask-ai.html' : '../ask-ai.html';
  }
  cx.handoffPage = handoffPage;

  // the three links for a prompt
  cx.links = function (prompt, o) {
    var p = str(prompt), viaPage = o && 'android' in o ? !!o.android : android();
    if (p.length > MAX) p = clip(p, MAX);
    return SITES.map(function (s) {
      var id = VIA_HANDOFF[s[0]];
      return { label: s[0], url: viaPage && id ? handoffPage() + '#ai=' + id + '&q=' + encodeURIComponent(p) : s[1] + encodeURIComponent(p) };
    });
  };
  cx.askOnline = function (q) { return cx.links(cx.explainPrompt(q)); };

  // The block: a short label, the three buttons and one line on what happens. The same everywhere it appears.
  cx.askBlock = function (prompt) {
    var h = CORB.ui.h, icon = CORB.ui.icon;
    return h('div.ask-ai', { role: 'group', 'aria-label': 'Ask an AI' },
      h('p.ask-ai-lbl', {}, icon('spark'), h('span', {}, 'Need more depth? Ask an AI:')),
      h('div.ask-ai-btns', {}, cx.links(prompt).map(function (a) {
        return h('a.btn.sm.ask-ai-btn', { href: a.url, target: '_blank', rel: 'noopener noreferrer', title: 'Opens ' + a.label + ' in a new tab with the question filled in' }, a.label, icon('external'));
      })),
      h('p.ask-ai-note', {}, 'Opens in a new tab, in your own account, with the question filled in. Nothing is sent until you tap one.'));
  };
})();
