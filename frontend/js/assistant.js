/**
 * SecurePixel — Floating Assistant (UI layer; classic script, works on file:// and HTTP)
 *
 * A built-in guide that answers questions about this project. It runs entirely in
 * the browser using js/assistant-engine.js (load that file first). It is not a large
 * language model and it never sends what you type anywhere.
 *
 * Privacy & responsible-use design
 *   • Educational-use gate: before the first chat of each browser session the visitor must
 *     read and accept that SecurePixel and the assistant are for educational and research
 *     purposes only, and must never be used to harm anyone.
 *   • A reminder banner stays visible in the panel the whole time.
 *   • Personal data typed into the box (emails, phone/ID/card numbers, passwords, keys…) is
 *     flagged while typing and replaced with [placeholders] before it is displayed or
 *     processed. The raw text is never kept.
 *   • The assistant cannot read the page's message / password / image fields. It only looks
 *     at coarse, non-personal state: API online/offline, which section is on screen, and
 *     whether a file is selected (yes/no, never the file itself).
 *   • Nothing is persisted: no cookies, localStorage, or network calls. The chat lives in
 *     memory and is wiped on "New chat", after 10 idle minutes with the panel closed, or when
 *     the page closes. (Only a "terms accepted" flag is kept, in sessionStorage.)
 *   • Voice input is off until the visitor opts in, because browsers may send audio to a
 *     speech service.
 *
 * Public API:  window.SecurePixelAssistant.open() / .close() / .reset()
 */
(function () {
  "use strict";

  var E = window.SPAssistantEngine;
  if (!E) {
    if (window.console) console.warn("SecurePixel assistant: js/assistant-engine.js must load first.");
    return;
  }

  /* ====================================================================== */
  /* Environment                                                            */
  /* ====================================================================== */

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  var synth = "speechSynthesis" in window ? window.speechSynthesis : null;
  var finePointer = window.matchMedia && window.matchMedia("(pointer: fine)").matches;

  var CONSENT_KEY = "securepixel-assistant-terms-v1";
  var IDLE_WIPE_MS = 10 * 60 * 1000;
  // Keep the assistant self-contained and use the supplied, always-available brand asset.
  var LOGO_SRC = "./assets/securepixel-logo.jpeg";

  function readConsent() {
    try { return window.sessionStorage.getItem(CONSENT_KEY) === "1"; } catch (err) { return false; }
  }
  function writeConsent() {
    try { window.sessionStorage.setItem(CONSENT_KEY, "1"); } catch (err) { /* private mode: asked again next open */ }
  }

  /* ====================================================================== */
  /* Page context (coarse, non-personal)                                    */
  /* ====================================================================== */

  var SECTION_IDS = ["home", "how-it-works", "hide", "recover", "results", "project"];

  function currentSection() {
    var best = "home";
    var line = window.innerHeight * 0.4;
    SECTION_IDS.forEach(function (id) {
      var n = document.getElementById(id);
      if (n && n.getBoundingClientRect().top <= line) best = id;
    });
    return best;
  }

  function hasFile(id) {
    var n = document.getElementById(id);
    return !!(n && n.files && n.files.length); // yes/no only; the file is never read
  }

  function liveContext() {
    var pill = document.querySelector("[data-api-status-pill]");
    return {
      api: pill ? pill.getAttribute("data-state") || "checking" : "unknown",
      section: currentSection(),
      hasCover: hasFile("hide-file-input"),
      hasStego: hasFile("recover-file-input")
    };
  }

  /* ====================================================================== */
  /* Speech (output)                                                        */
  /* ====================================================================== */

  var voiceOn = false; // spoken answers start OFF; every answer still has a Listen button
  var speaking = false;
  var speakToken = 0;
  var chosenVoice = null;

  function pickVoice() {
    if (!synth) return;
    var voices = synth.getVoices() || [];
    if (!voices.length) return;
    var pref = (navigator.language || "en-US").toLowerCase();
    var score = function (v) {
      var s = 0;
      var l = (v.lang || "").toLowerCase();
      if (l === pref) s += 4;
      else if (l.slice(0, 2) === "en") s += 2;
      if (/natural|neural|google|premium|enhanced/i.test(v.name)) s += 2;
      if (v.localService) s += 0.5;
      return s;
    };
    chosenVoice = voices.slice().sort(function (a, b) { return score(b) - score(a); })[0] || null;
    if (chosenVoice && (chosenVoice.lang || "").toLowerCase().slice(0, 2) !== "en") chosenVoice = null;
  }

  if (synth) {
    pickVoice();
    if (typeof synth.addEventListener === "function") synth.addEventListener("voiceschanged", pickVoice);
    else synth.onvoiceschanged = pickVoice;
  }

  function speechify(raw) {
    return String(raw)
      .replace(/\*\*/g, "")
      .replace(/`/g, "")
      .replace(/AES-256-GCM/g, "A E S 256 G C M")
      .replace(/CV-P03-021/g, "C V P 0 3 0 2 1")
      .replace(/\bGCM\b/g, "G C M")
      .replace(/\bAES\b/g, "A E S")
      .replace(/\bPSNR\b/g, "P S N R")
      .replace(/\bSSIM\b/g, "S S I M")
      .replace(/\bMSE\b/g, "M S E")
      .replace(/\bLSB\b/g, "L S B")
      .replace(/\bOpenCV\b/g, "Open C V")
      .replace(/\bPNG\b/g, "P N G")
      .replace(/\bBMP\b/g, "B M P")
      .replace(/\bJPEG\b/g, "J peg")
      .replace(/\bAPI\b/g, "A P I")
      .replace(/\bUTC\b/g, "U T C")
      .replace(/\bUTF-8\b/g, "U T F 8")
      .replace(/\bMB\b/g, "megabytes")
      .replace(/\bSecurePixel\b/g, "Secure Pixel")
      .replace(/\bCyberDodge\b/g, "Cyber Dodge")
      .replace(/\buvicorn\b/gi, "you vee corn")
      .replace(/[\u2192\u2190\u2022\u00b7]/g, ",")
      .replace(/[\u2014\u2013]/g, ", ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function chunkText(text) {
    var parts = text.match(/[^.!?:]+[.!?:]?\s*/g) || [text];
    var chunks = [];
    var cur = "";
    parts.forEach(function (p) {
      if ((cur + p).length > 170 && cur) { chunks.push(cur.trim()); cur = p; }
      else cur += p;
    });
    if (cur.trim()) chunks.push(cur.trim());
    return chunks;
  }

  var onSpeakChange = function () {};
  var playingBtn = null;

  function stopSpeaking() {
    speakToken++;
    if (synth) {
      try { synth.cancel(); } catch (err) { /* ignore */ }
    }
    speaking = false;
    if (playingBtn) { playingBtn.classList.remove("is-playing"); playingBtn = null; }
    onSpeakChange();
  }

  function speak(raw, btn) {
    if (!synth) return;
    stopSpeaking();
    var text = speechify(raw);
    if (!text) return;
    var chunks = chunkText(text);
    var token = ++speakToken;
    speaking = true;
    if (btn) { btn.classList.add("is-playing"); playingBtn = btn; }
    onSpeakChange();

    var finish = function () {
      if (token !== speakToken) return;
      speaking = false;
      if (playingBtn) { playingBtn.classList.remove("is-playing"); playingBtn = null; }
      onSpeakChange();
    };

    // Small delay: Chrome can drop speak() issued right after cancel()
    window.setTimeout(function () {
      if (token !== speakToken) return;
      chunks.forEach(function (c, i) {
        var u = new SpeechSynthesisUtterance(c);
        u.lang = chosenVoice ? chosenVoice.lang : (navigator.language && /^en/i.test(navigator.language) ? navigator.language : "en-US");
        if (chosenVoice) u.voice = chosenVoice;
        u.rate = 1.02;
        u.pitch = 1;
        if (i === chunks.length - 1) u.onend = finish;
        u.onerror = finish;
        synth.speak(u);
      });
    }, 60);
  }

  /* ====================================================================== */
  /* UI                                                                     */
  /* ====================================================================== */

  var ICON = {
    chat:
      '<svg class="ic-chat" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M6 9.5A4.5 4.5 0 0 1 10.5 5h11A4.5 4.5 0 0 1 26 9.5v7a4.5 4.5 0 0 1-4.5 4.5H15l-5.2 4.6c-.6.5-1.5.1-1.5-.7V21A4.5 4.5 0 0 1 6 16.5v-7Z" fill="currentColor"/><rect x="10.5" y="11" width="3.2" height="3.2" rx=".6" fill="#e0c36c"/><rect x="15" y="11" width="3.2" height="3.2" rx=".6" fill="#e0c36c" opacity=".7"/><rect x="10.5" y="15.4" width="3.2" height="3.2" rx=".6" fill="#e0c36c" opacity=".7"/><path class="sp-spark" d="M25.5 2.5l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9.9-2.3Z" fill="currentColor"/></svg>',
    close:
      '<svg class="ic-close" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M9 9l14 14M23 9L9 23"/></svg>',
    mic:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>',
    send:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12 20 4l-4.5 16-3.5-6.5L4 12Z"/><path d="M12 13.5 20 4"/></svg>',
    speakerOn:
      '<svg class="ic-on" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    speakerOff:
      '<svg class="ic-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
    reset:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v4.5h4.5"/></svg>',
    minimise:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>',
    play:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.8l-10-6.5A1 1 0 0 0 8 5.5Z"/></svg>',
    arrow:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    shield:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v5.5c0 4.4 2.9 8.3 7 9.5 4.1-1.2 7-5.1 7-9.5V6l-7-3Z"/><path d="M12 8.5v4.2M12 15.6v.1"/></svg>'
  };

  var root, panel, log, chips, input, sendBtn, micBtn, speakerBtn, fab, nudge, statusEl, warnEl, gateEl, gateCheck, gateAccept;
  var open = false;
  var busy = false;
  var listening = false;
  var thinking = false;
  var rec = null;
  var autoSendTimer = null;
  var recFinal = "";
  var introShown = false;
  var consented = readConsent();
  var voiceInputAllowed = false; // must opt in each session
  var lastTopic = "";
  var lastActivity = Date.now();
  var spokenReply = false;

  function el(tagName, className, html) {
    var n = document.createElement(tagName);
    if (className) n.className = className;
    if (html) n.innerHTML = html;
    return n;
  }

  function build() {
    root = el("div", "sp-assist");
    root.setAttribute("data-open", "false");
    root.setAttribute("data-state", "idle");
    root.setAttribute("data-gate", consented ? "false" : "true");

    root.innerHTML =
      '<div class="sp-assist-nudge" role="status"><strong>Need a hand?</strong><br>Ask me anything about SecurePixel.</div>' +
      '<section class="sp-assist-panel" id="sp-assist-panel" role="dialog" aria-label="SecurePixel assistant" aria-modal="false">' +
        '<header class="sp-assist-head">' +
          '<div class="sp-orb" aria-hidden="true"><span class="sp-orb-ripple"></span><span class="sp-orb-ripple"></span><span class="sp-orb-arc"></span>' +
            '<img class="sp-orb-logo" src="' + LOGO_SRC + '" alt="" width="42" height="42" /></div>' +
          '<div class="sp-assist-title"><strong>SecurePixel Assistant</strong><span class="sp-assist-status" aria-live="polite">Online \u00b7 built-in guide</span></div>' +
          '<button type="button" class="sp-assist-iconbtn sp-assist-speaker" aria-pressed="false" aria-label="Spoken answers: off" title="Spoken answers: off">' + ICON.speakerOn + ICON.speakerOff + '</button>' +
          '<button type="button" class="sp-assist-iconbtn sp-assist-reset" aria-label="Start a new chat (clears this conversation)" title="New chat (clears this conversation)">' + ICON.reset + '</button>' +
          '<button type="button" class="sp-assist-iconbtn sp-assist-min" aria-label="Close assistant" title="Close">' + ICON.minimise + '</button>' +
        '</header>' +

        // Educational-use gate (shown until accepted, once per browser session)
        '<div class="sp-gate" role="group" aria-labelledby="sp-gate-title">' +
          '<div class="sp-gate-icon">' + ICON.shield + '</div>' +
          '<h3 class="sp-gate-title" id="sp-gate-title">Before we start</h3>' +
          '<p class="sp-gate-lead">SecurePixel and this assistant are for <strong>educational and research purposes only</strong>.</p>' +
          '<ul class="sp-gate-list">' +
            '<li><strong>Use it responsibly.</strong> Never use it to harm, deceive, harass, spy on or steal from anyone, to hide illegal content, or to break the law.</li>' +
            '<li><strong>Keep personal data out.</strong> Don\u2019t type passwords, ID or card numbers, bank details, or private information. Anything that looks personal is hidden automatically, but don\u2019t rely on that.</li>' +
            '<li><strong>Nothing is saved or sent.</strong> This chat exists only in this tab and is wiped when you reset it or close the page. Voice input is optional and off until you turn it on.</li>' +
            '<li><strong>It\u2019s a guide, not an expert.</strong> It can be wrong, so don\u2019t use it for high-risk or legally sensitive decisions.</li>' +
          '</ul>' +
          '<label class="sp-gate-check"><input type="checkbox" class="sp-gate-checkbox" /><span>I understand, and I will use SecurePixel responsibly and only for learning and research.</span></label>' +
          '<div class="sp-gate-actions">' +
            '<button type="button" class="sp-gate-btn sp-gate-btn--ghost sp-gate-decline">No thanks</button>' +
            '<button type="button" class="sp-gate-btn sp-gate-accept" disabled>Start chatting</button>' +
          '</div>' +
        '</div>' +

        '<button type="button" class="sp-assist-banner" title="Read the responsible-use terms again">' + ICON.shield +
          '<span><strong>Educational &amp; research use only.</strong> Use responsibly, never to harm anyone. Don\u2019t share personal data.</span></button>' +
        '<div class="sp-assist-log" role="log" aria-live="polite" aria-label="Conversation" tabindex="0"></div>' +
        '<div class="sp-assist-chips" aria-label="Suggested questions"></div>' +
        '<div class="sp-assist-warn" role="status" aria-live="polite" hidden></div>' +
        '<form class="sp-assist-form" autocomplete="off">' +
          '<button type="button" class="sp-assist-mic" aria-pressed="false" aria-label="Speak your question" title="Speak your question">' + ICON.mic +
            '<span class="sp-mic-wave" aria-hidden="true"><b></b><b></b><b></b><b></b></span></button>' +
          '<div class="sp-assist-field"><input class="sp-assist-input" type="text" name="q" placeholder="Ask a question\u2026" aria-label="Type your question" maxlength="300" enterkeyhint="send" autocomplete="off" autocapitalize="off" spellcheck="false" data-lpignore="true" /></div>' +
          '<button type="submit" class="sp-assist-send" aria-label="Send question" disabled>' + ICON.send + '</button>' +
        '</form>' +
        '<p class="sp-assist-note">Built-in guide \u00b7 runs in your browser, nothing is saved or sent. Never share passwords or personal details.</p>' +
      '</section>' +
      '<button type="button" class="sp-assist-fab" aria-expanded="false" aria-controls="sp-assist-panel" aria-label="Open SecurePixel assistant">' +
        '<span class="sp-assist-fab-label">Ask the assistant</span>' +
        '<span class="sp-assist-fab-icon">' + ICON.chat + ICON.close + '</span>' +
      '</button>';

    document.body.appendChild(root);

    panel = root.querySelector(".sp-assist-panel");
    log = root.querySelector(".sp-assist-log");
    chips = root.querySelector(".sp-assist-chips");
    input = root.querySelector(".sp-assist-input");
    sendBtn = root.querySelector(".sp-assist-send");
    micBtn = root.querySelector(".sp-assist-mic");
    speakerBtn = root.querySelector(".sp-assist-speaker");
    fab = root.querySelector(".sp-assist-fab");
    nudge = root.querySelector(".sp-assist-nudge");
    statusEl = root.querySelector(".sp-assist-status");
    warnEl = root.querySelector(".sp-assist-warn");
    gateEl = root.querySelector(".sp-gate");
    gateCheck = root.querySelector(".sp-gate-checkbox");
    gateAccept = root.querySelector(".sp-gate-accept");
  }

  /* ---------- State ---------- */

  function updateState() {
    var s = listening ? "listening" : thinking ? "thinking" : speaking ? "speaking" : "idle";
    root.setAttribute("data-state", s);
    statusEl.textContent =
      s === "listening" ? "Listening\u2026" :
      s === "thinking" ? "Thinking\u2026" :
      s === "speaking" ? "Speaking\u2026" :
      "Online \u00b7 built-in guide";
  }
  onSpeakChange = function () { if (root) updateState(); };

  function syncSend() {
    sendBtn.disabled = busy || !input.value.trim();
  }

  function touch() { lastActivity = Date.now(); }

  /* ---------- Messages ---------- */

  function scrollLog() {
    if (log.scrollTo) log.scrollTo({ top: log.scrollHeight, behavior: reduceMotion ? "auto" : "smooth" });
    else log.scrollTop = log.scrollHeight;
  }

  // Render **bold**, `code` and newlines, wrapping words for the reveal effect.
  function renderRich(container, text, step) {
    var i = 0;
    var parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/);
    parts.forEach(function (part) {
      if (!part) return;
      var target = container;
      var content = part;
      if (/^\*\*[^*]+\*\*$/.test(part)) {
        target = el("strong");
        container.appendChild(target);
        content = part.slice(2, -2);
      } else if (/^`[^`]+`$/.test(part)) {
        target = el("code");
        container.appendChild(target);
        content = part.slice(1, -1);
      }
      content.split(/(\n|\s+)/).forEach(function (w) {
        if (w === "") return;
        if (w === "\n") { target.appendChild(document.createElement("br")); return; }
        if (/^\s+$/.test(w)) { target.appendChild(document.createTextNode(" ")); return; }
        var s = el("span", "sp-w");
        s.textContent = w; // textContent only: never innerHTML with user-derived text
        if (step) s.style.setProperty("--d", i * step + "ms");
        target.appendChild(s);
        i++;
      });
    });
  }

  function addUser(text, redacted) {
    var m = el("div", "sp-msg sp-msg--user");
    var b = el("div", "sp-bubble");
    b.textContent = text; // already redacted
    m.appendChild(b);
    if (redacted) {
      var tag = el("span", "sp-redacted", ICON.shield + "<span>Personal details hidden</span>");
      m.appendChild(tag);
    }
    log.appendChild(m);
    scrollLog();
  }

  function addTyping() {
    var m = el("div", "sp-msg sp-msg--bot");
    m.innerHTML = '<div class="sp-bubble"><span class="sp-typing-dots" role="img" aria-label="Assistant is typing"><i></i><i></i><i></i></span></div>';
    log.appendChild(m);
    scrollLog();
    return m;
  }

  function goTo(id) {
    var target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    if (window.matchMedia && window.matchMedia("(max-width: 640px)").matches) {
      window.setTimeout(function () { setOpen(false); }, 450);
    }
  }

  function addBot(res, opts) {
    var o = opts || {};
    var m = el("div", "sp-msg sp-msg--bot" + (res.kind === "refusal" || res.kind === "care" ? " sp-msg--" + res.kind : ""));

    if (res.notice) {
      var n = el("div", "sp-notice", ICON.shield + "<span></span>");
      n.lastChild.textContent = res.notice;
      m.appendChild(n);
    }

    var b = el("div", "sp-bubble");
    var words = res.text.split(/\s+/).length;
    var step = reduceMotion ? 0 : Math.max(10, Math.min(36, 1500 / words));
    renderRich(b, res.text, step);
    m.appendChild(b);

    if (res.remind && res.remindText && !o.noRemind) {
      var r = el("p", "sp-remind");
      r.textContent = res.remindText;
      m.appendChild(r);
    }

    var actions = el("div", "sp-msg-actions");
    (res.go || []).forEach(function (g) {
      var btn = el("button", "sp-msg-btn", "<span></span>" + ICON.arrow);
      btn.type = "button";
      btn.firstChild.textContent = g[1];
      btn.addEventListener("click", function () { goTo(g[0]); });
      actions.appendChild(btn);
    });
    if (synth && !o.noListen) {
      var listen = el("button", "sp-msg-btn sp-msg-btn--ghost", ICON.play + "<span>Listen</span>");
      listen.type = "button";
      listen.setAttribute("aria-label", "Listen to this answer");
      listen.addEventListener("click", function () {
        if (listen.classList.contains("is-playing")) stopSpeaking();
        else speak(res.text, listen);
      });
      actions.appendChild(listen);
    }
    if (o.extraButton) actions.appendChild(o.extraButton);
    if (actions.children.length) m.appendChild(actions);

    log.appendChild(m);
    scrollLog();
    return m;
  }

  function botNote(text, extraButton) {
    return addBot({ text: text }, { noListen: true, noRemind: true, extraButton: extraButton });
  }

  function setChips(list) {
    chips.innerHTML = "";
    (list || []).slice(0, 4).forEach(function (q, i) {
      var c = el("button", "sp-chip");
      c.type = "button";
      c.textContent = q;
      c.style.setProperty("--i", i);
      c.addEventListener("click", function () { ask(q); });
      chips.appendChild(c);
    });
  }

  /* ---------- Live personal-data hint while typing ---------- */

  function updateWarn() {
    var found = input.value ? E.detectPII(input.value) : [];
    if (found.length) {
      warnEl.hidden = false;
      warnEl.textContent = "This looks like " + found.slice(0, 2).join(" and ") + ". It will be hidden before sending. Please don\u2019t share personal details here.";
      root.classList.add("has-warn");
    } else {
      warnEl.hidden = true;
      warnEl.textContent = "";
      root.classList.remove("has-warn");
    }
  }

  /* ---------- Asking ---------- */

  function ask(text, viaVoice) {
    text = (text || "").trim();
    if (!text || busy || !consented) return;
    window.clearTimeout(autoSendTimer);
    stopListening();
    stopSpeaking();
    hideNudge();
    touch();

    // Privacy shield: redact first. The raw text is dropped immediately and never shown, kept or sent.
    var safe = E.redact(text);
    text = null;
    busy = true;
    input.value = "";
    updateWarn();
    syncSend();
    setChips([]);
    addUser(safe.text, safe.hit);
    spokenReply = !!viaVoice;

    thinking = true;
    updateState();
    var typingEl = addTyping();
    var delay = reduceMotion ? 0 : 420 + Math.random() * 420;

    window.setTimeout(function () {
      var res = E.respond(safe.text, { last: lastTopic, live: liveContext(), pii: safe.found });
      typingEl.remove();
      thinking = false;
      busy = false;
      if (res.topic) lastTopic = res.topic;
      if (res.cmd === "mute") setVoice(false, true);
      if (res.cmd === "unmute") setVoice(true, true);
      var msg = addBot(res, { noListen: res.cmd === "mute", noRemind: res.noRemind });
      setChips(res.more);
      updateState();
      syncSend();
      var shouldSpeak = (voiceOn || spokenReply) && synth && res.cmd !== "mute" && res.cmd !== "stop";
      if (shouldSpeak) speak(res.text, msg.querySelector(".sp-msg-btn--ghost"));
      if (res.scroll) window.setTimeout(function () { goTo(E.SECTIONS[res.scroll][0]); }, 350);
      if (viaVoice === undefined) input.focus({ preventScroll: true });
    }, delay);
  }

  /* ---------- Voice toggle ---------- */

  function setVoice(on, silent) {
    voiceOn = on;
    speakerBtn.setAttribute("aria-pressed", String(on));
    speakerBtn.setAttribute("aria-label", "Spoken answers: " + (on ? "on" : "off"));
    speakerBtn.title = "Spoken answers: " + (on ? "on" : "off");
    if (!on) stopSpeaking();
    if (!silent && on && synth) speak("Voice answers on.");
  }

  /* ---------- Voice input (opt-in) ---------- */

  function stopListening() {
    window.clearTimeout(autoSendTimer);
    if (rec && listening) {
      try { rec.stop(); } catch (err) { /* ignore */ }
    }
  }

  function askVoiceConsent() {
    var btn = el("button", "sp-msg-btn", "<span>Turn on voice input</span>");
    btn.type = "button";
    btn.addEventListener("click", function () {
      voiceInputAllowed = true;
      btn.disabled = true;
      btn.firstChild.textContent = "Voice input on";
      startListening();
    });
    botNote(
      "Before you use your voice: your browser may send the audio to its own speech service (for example Google or Apple) to turn it into text. SecurePixel itself doesn\u2019t keep or send it. Never say passwords or personal details out loud. Turn it on?",
      btn
    );
  }

  function startListening() {
    if (!SR) {
      botNote("Voice input isn't supported in this browser. Try Chrome, Edge or Safari, or just type your question.");
      return;
    }
    if (!voiceInputAllowed) { askVoiceConsent(); return; }
    stopSpeaking(); // don't let the microphone hear the assistant
    window.clearTimeout(autoSendTimer);
    recFinal = "";

    rec = new SR();
    rec.lang = navigator.language && /^en/i.test(navigator.language) ? navigator.language : "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    rec.onstart = function () {
      listening = true;
      micBtn.setAttribute("aria-pressed", "true");
      micBtn.setAttribute("aria-label", "Stop listening");
      input.placeholder = "Listening\u2026 speak now";
      updateState();
    };

    rec.onresult = function (ev) {
      var interim = "";
      var finals = "";
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        var r = ev.results[i];
        if (r.isFinal) finals += r[0].transcript;
        else interim += r[0].transcript;
      }
      if (finals) recFinal += finals;
      input.value = (recFinal + interim).trim();
      updateWarn();
      syncSend();
    };

    rec.onerror = function (ev) {
      var code = ev && ev.error;
      if (code === "not-allowed" || code === "service-not-allowed") {
        botNote("I couldn't use the microphone. Allow microphone access for this page in your browser, or open the site at http://127.0.0.1:8000 (some browsers block the mic on local files). You can always type instead.");
      } else if (code === "audio-capture") {
        botNote("I can't find a microphone. Plug one in, or type your question instead.");
      } else if (code === "network") {
        botNote("Your browser's speech service couldn't be reached. Check your connection, or type your question instead.");
      } else if (code === "no-speech") {
        input.placeholder = "Didn't catch that \u2014 tap the mic and try again";
      }
    };

    rec.onend = function () {
      listening = false;
      micBtn.setAttribute("aria-pressed", "false");
      micBtn.setAttribute("aria-label", "Speak your question");
      if (input.placeholder.indexOf("Didn") !== 0) input.placeholder = "Ask a question\u2026";
      updateState();
      syncSend();
      var heard = input.value.trim();
      if (recFinal.trim() && heard && !busy) {
        // Send automatically unless the visitor touches the text box (personal data is redacted on send)
        autoSendTimer = window.setTimeout(function () { ask(input.value, true); }, 1300);
      }
    };

    try {
      rec.start();
    } catch (err) {
      listening = false;
      updateState();
    }
  }

  /* ---------- Gate (educational-use terms) ---------- */

  function setGate(on) {
    root.setAttribute("data-gate", on ? "true" : "false");
  }

  function acceptTerms() {
    consented = true;
    writeConsent();
    setGate(false);
    showIntro();
    if (finePointer) window.setTimeout(function () { input.focus({ preventScroll: true }); }, 60);
  }

  function declineTerms() {
    gateCheck.checked = false;
    gateAccept.disabled = true;
    setOpen(false);
    fab.focus();
  }

  /* ---------- Open / close ---------- */

  function showIntro() {
    if (introShown || !consented) return;
    introShown = true;
    addBot({
      text: "Hi! I'm the SecurePixel assistant. Ask me about hiding or recovering a message, supported files, how the encryption works, or responsible use. Type below, or tap the microphone to speak.",
      go: []
    }, { noListen: true, noRemind: true });
    setChips(["How do I hide a message?", "What file types work?", "Is it secure?", "Is the assistant private?"]);
  }

  function setOpen(next) {
    if (open === next) return;
    open = next;
    root.setAttribute("data-open", String(open));
    fab.setAttribute("aria-expanded", String(open));
    fab.setAttribute("aria-label", open ? "Close SecurePixel assistant" : "Open SecurePixel assistant");
    hideNudge();
    touch();
    if (open) {
      if (consented) showIntro();
      window.setTimeout(function () {
        scrollLog();
        if (!consented) gateCheck.focus({ preventScroll: true });
        else if (finePointer) input.focus({ preventScroll: true });
      }, reduceMotion ? 0 : 260);
    } else {
      stopListening();
      stopSpeaking();
    }
  }

  function resetChat(silent) {
    stopListening();
    stopSpeaking();
    window.clearTimeout(autoSendTimer);
    busy = false;
    thinking = false;
    lastTopic = "";
    log.innerHTML = "";
    chips.innerHTML = "";
    introShown = false;
    input.value = "";
    updateWarn();
    updateState();
    syncSend();
    if (silent !== true && open) showIntro();
  }

  // Privacy: wipe the conversation if the panel has been closed and untouched for a while.
  function startIdleWipe() {
    window.setInterval(function () {
      if (!open && introShown && Date.now() - lastActivity > IDLE_WIPE_MS) resetChat(true);
    }, 30000);
  }

  /* ---------- Greeting bubble ---------- */

  var nudgeTimer = null;
  var nudgeDone = false;

  function hideNudge() {
    nudgeDone = true;
    window.clearTimeout(nudgeTimer);
    nudge.classList.remove("is-shown");
  }

  function scheduleNudge() {
    if (reduceMotion) return;
    nudgeTimer = window.setTimeout(function () {
      if (open || nudgeDone) return;
      fab.classList.add("is-waving");
      nudge.classList.add("is-shown");
      window.setTimeout(function () { fab.classList.remove("is-waving"); }, 1100);
      nudgeTimer = window.setTimeout(function () { nudge.classList.remove("is-shown"); nudgeDone = true; }, 9000);
    }, 5000);
  }

  /* ---------- Interactive extras ---------- */

  function addRipple(target, ev) {
    if (reduceMotion) return;
    var r = target.getBoundingClientRect();
    var size = Math.max(r.width, r.height) * 2;
    var x = (ev.clientX || r.left + r.width / 2) - r.left - size / 2;
    var y = (ev.clientY || r.top + r.height / 2) - r.top - size / 2;
    var s = el("span", "sp-ripple");
    s.style.cssText = "width:" + size + "px;height:" + size + "px;left:" + x + "px;top:" + y + "px";
    target.appendChild(s);
    window.setTimeout(function () { s.remove(); }, 650);
  }

  function magnetic() {
    if (reduceMotion || !finePointer) return;
    var raf = 0;
    var px = 0;
    var py = 0;
    function apply() {
      raf = 0;
      var r = fab.getBoundingClientRect();
      var cx = r.left + r.width / 2;
      var cy = r.top + r.height / 2;
      var dx = px - cx;
      var dy = py - cy;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 120 && !open) {
        fab.style.setProperty("--mx", (dx * 0.28).toFixed(1) + "px");
        fab.style.setProperty("--my", (dy * 0.28).toFixed(1) + "px");
      } else {
        fab.style.setProperty("--mx", "0px");
        fab.style.setProperty("--my", "0px");
      }
    }
    window.addEventListener("pointermove", function (ev) {
      px = ev.clientX;
      py = ev.clientY;
      if (!raf) raf = window.requestAnimationFrame(apply);
    }, { passive: true });
    document.addEventListener("pointerleave", function () {
      fab.style.setProperty("--mx", "0px");
      fab.style.setProperty("--my", "0px");
    });
  }

  /* ====================================================================== */
  /* Init                                                                   */
  /* ====================================================================== */

  function init() {
    if (document.querySelector(".sp-assist")) return;
    build();
    setGate(!consented);

    fab.addEventListener("click", function () { setOpen(!open); });
    root.querySelector(".sp-assist-min").addEventListener("click", function () { setOpen(false); fab.focus(); });
    root.querySelector(".sp-assist-reset").addEventListener("click", function () { resetChat(); });
    nudge.addEventListener("click", function () { setOpen(true); });

    // Terms gate
    gateCheck.addEventListener("change", function () { gateAccept.disabled = !gateCheck.checked; });
    gateAccept.addEventListener("click", function () { if (gateCheck.checked) acceptTerms(); });
    root.querySelector(".sp-gate-decline").addEventListener("click", declineTerms);
    root.querySelector(".sp-assist-banner").addEventListener("click", function () {
      // Tapping the reminder re-opens the full terms
      stopListening();
      consented = false;
      gateCheck.checked = false;
      gateAccept.disabled = true;
      setGate(true);
    });

    speakerBtn.addEventListener("click", function () { setVoice(!voiceOn); });
    if (!synth) {
      speakerBtn.disabled = true;
      speakerBtn.title = "Spoken answers aren't supported in this browser";
      speakerBtn.setAttribute("aria-pressed", "false");
    }

    if (!SR) micBtn.setAttribute("title", "Voice input isn't supported in this browser");
    micBtn.addEventListener("click", function () {
      if (listening) stopListening();
      else startListening();
    });

    root.querySelector(".sp-assist-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      ask(input.value);
    });

    input.addEventListener("input", function () {
      window.clearTimeout(autoSendTimer); // typing cancels a pending voice auto-send
      updateWarn();
      syncSend();
      touch();
    });
    input.addEventListener("focus", function () { window.clearTimeout(autoSendTimer); });

    root.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && open) {
        setOpen(false);
        fab.focus();
      }
    });

    // Ripple on every assistant button
    root.addEventListener("pointerdown", function (ev) {
      var t = ev.target.closest && ev.target.closest(".sp-assist-fab, .sp-assist-send, .sp-assist-mic, .sp-chip, .sp-msg-btn, .sp-assist-iconbtn, .sp-gate-btn");
      if (t && !t.disabled) addRipple(t, ev);
    });

    // Nobody wants a talking page when they leave it
    window.addEventListener("pagehide", stopSpeaking);
    document.addEventListener("visibilitychange", function () { if (document.hidden) stopSpeaking(); });

    magnetic();
    scheduleNudge();
    startIdleWipe();
    updateState();
    syncSend();

    window.SecurePixelAssistant = {
      open: function () { setOpen(true); },
      close: function () { setOpen(false); },
      reset: function () { resetChat(); }
    };

    // Any element marked data-open-assistant opens the panel
    document.addEventListener("click", function (ev) {
      var t = ev.target.closest && ev.target.closest("[data-open-assistant]");
      if (t) { ev.preventDefault(); setOpen(true); }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
