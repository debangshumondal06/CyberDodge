/**
 * SecurePixel Assistant — engine (pure logic, no DOM)
 *
 * Runs entirely in the browser. It is NOT a cloud AI: nothing a visitor types
 * is sent anywhere, stored, or logged. Loaded as a classic script (works on
 * file:// and HTTP) and also exports itself for Node so the logic can be
 * unit-tested (see /tests/assistant-engine.test.js).
 *
 * Layers, in the order a message passes through them:
 *   1. Privacy shield   — personal data / secrets are detected and redacted
 *                         BEFORE anything else looks at the text.
 *   2. Safety guard     — refuses misuse (harm, theft, stalking, unauthorised
 *                         access, prompt-injection, snooping on other people's
 *                         data) and answers self-harm messages with care.
 *   3. Understanding    — typo-tolerant matching, follow-ups ("tell me more"),
 *                         live page context (API status, current section).
 *   4. Knowledge base   — answers drawn only from this project's own docs.
 *   5. Output scrub     — every reply is re-checked so it can never contain
 *                         personal-data-looking strings.
 *
 * To teach it something new, add an entry with e(...) in the KNOWLEDGE BASE.
 */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.SPAssistantEngine = api;
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";

  var DISCLAIMER =
    "Educational and research use only. Please use SecurePixel responsibly and never to harm anyone.";

  var SECTIONS = {
    home: ["home", "the top of the page"],
    "how-it-works": ["how-it-works", "How it works"],
    hide: ["hide", "Hide a message"],
    recover: ["recover", "Recover a message"],
    results: ["results", "Results & quality"],
    project: ["project", "Project info"]
  };

  /* ====================================================================== */
  /* 1. PRIVACY SHIELD                                                      */
  /* ====================================================================== */

  function luhn(digits) {
    var sum = 0;
    var alt = false;
    for (var i = digits.length - 1; i >= 0; i--) {
      var n = digits.charCodeAt(i) - 48;
      if (alt) { n *= 2; if (n > 9) n -= 9; }
      sum += n;
      alt = !alt;
    }
    return sum % 10 === 0;
  }

  function validIPv4(s) {
    var p = s.split(".");
    if (p.length !== 4) return false;
    for (var i = 0; i < 4; i++) {
      if (!/^\d{1,3}$/.test(p[i]) || +p[i] > 255) return false;
    }
    return true;
  }

  var COMMON_VALUE = /^(never|not|no|stored|store|required|needed|used|safe|secure|wrong|incorrect|too|a|an|the|at|lost|forgotten|saved|encrypted|hidden|masked|case|long|short|weak|strong|visible|shown|invalid|rejected|ok|fine|correct|accepted|enough|missing|empty|important|optional|checked|sent|kept|only|always|really|very|8|eight|min|minimum)$/i;
  var NAME_STOP = /^(and|but|how|what|why|when|where|can|could|please|so|is|i|im|my|do|does|can|want|need|would|will|who|which|to|for|the|a|an)$/i;

  // Each rule: label (shown to the visitor), re (global), repl(match, ...groups) -> string | null (null = leave as is)
  var PII_RULES = [
    {
      label: "a password or secret",
      ctx: true,
      re: /\b(pass(?:word|phrase|code)|passwd|pwd|pin|otp|cvv|cvc|secret(?:\s+key)?|api\s*key|access\s*token|token)(\s*(?:is|was|are|=|:|-)\s*)["']?([^\s"',;]{2,})["']?/gi,
      repl: function (m, k, sep, val) {
        if (COMMON_VALUE.test(val)) return null;
        return k + " is [hidden]";
      }
    },
    {
      label: "a password or secret",
      ctx: true,
      // "my password hunter2abc" (no "is"): hide only values that look like real secrets (4+ chars with a digit)
      re: /\b(pass(?:word|phrase|code)|passwd|pwd|pin|otp|cvv|cvc|token)\s+["']?([^\s"',;]{4,})["']?/gi,
      repl: function (m, k, val) {
        if (!/\d/.test(val) || COMMON_VALUE.test(val) || /^\d{1,3}$/.test(val)) return null;
        return k + " [hidden]";
      }
    },
    { label: "a secret key or token", re: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, repl: function () { return "[secret key]"; } },
    { label: "a secret key or token", re: /\b(?:sk|pk|rk)[-_][A-Za-z0-9_-]{16,}\b|\bAKIA[0-9A-Z]{16}\b|\bgh[pousr]_[A-Za-z0-9]{30,}\b|\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g, repl: function () { return "[secret key]"; } },
    { label: "an email address", re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g, repl: function () { return "[email]"; } },
    { label: "a payment ID", re: /\b[\w.-]{2,}@(?:upi|ybl|ibl|axl|oksbi|okaxis|okhdfcbank|okicici|paytm|apl|sbi|hdfcbank|icici)\b/gi, repl: function () { return "[payment ID]"; } },
    { label: "a private link", re: /([?&](?:token|key|secret|password|pass|auth|sig|signature|session|code)=)[^&\s#]+/gi, repl: function (m, p) { return p + "[hidden]"; } },
    {
      label: "a card number",
      re: /\b\d(?:[ -]?\d){12,18}\b/g,
      repl: function (m) { var d = m.replace(/\D/g, ""); return d.length >= 13 && d.length <= 19 && luhn(d) ? "[card number]" : null; }
    },
    { label: "a government ID", re: /\b\d{3}-\d{2}-\d{4}\b/g, repl: function () { return "[ID number]"; } },
    { label: "a government ID", re: /\b[A-Z]{5}\d{4}[A-Z]\b/gi, repl: function (m) { return /^[A-Za-z]{5}\d{4}[A-Za-z]$/.test(m) ? "[ID number]" : null; } },
    {
      label: "an ID or account number",
      ctx: true,
      re: /\b(passport|licen[cs]e|driving|aadhaa?r|aadhar|pan|ssn|voter(?:\s+id)?|account|a\/c|acct|iban|ifsc|routing|sort\s*code)\s*(?:no\.?|number|num|id|#)?\s*(?:is|:|=|-)?\s*[A-Za-z0-9][A-Za-z0-9 -]{4,30}/gi,
      repl: function (m, k) { return /\d/.test(m.slice(k.length)) ? k + " [hidden]" : null; }
    },
    { label: "a phone number", re: /\+\d[\d\s\-().]{7,17}\d/g, repl: function () { return "[phone number]"; } },
    { label: "a phone number", re: /\(?\b\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b/g, repl: function () { return "[phone number]"; } },
    { label: "an ID or phone number", re: /\b\d(?:[ -]?\d){9,}\b/g, repl: function () { return "[number]"; } },
    { label: "an IP address", re: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g, repl: function (m) { return validIPv4(m) ? "[IP address]" : null; } },
    {
      label: "a date of birth",
      ctx: true,
      re: /\b(dob|d\.o\.b\.?|date of birth|birthday|born(?:\s+on)?)\s*(?:is|:|=|-|on)?\s*(?:\d{1,2}[\/.\- ]\d{1,2}[\/.\- ]\d{2,4}|\d{1,2}(?:st|nd|rd|th)?\s+[a-z]{3,9}\.?,?\s+\d{2,4}|[a-z]{3,9}\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{2,4})/gi,
      repl: function (m, k) { return k + " [date]"; }
    },
    {
      label: "a home address",
      ctx: true,
      re: /\b(?:i\s+live\s+(?:at|in)|i\s+stay\s+(?:at|in)|i\s+am\s+residing\s+(?:at|in)|my\s+(?:home\s+|current\s+|permanent\s+)?address\s*(?:is|:))\s*[^.?!\n]{3,80}/gi,
      repl: function () { return "[address]"; }
    },
    { label: "a location", re: /-?\b\d{1,2}\.\d{4,},\s*-?\d{1,3}\.\d{4,}\b/g, repl: function () { return "[location]"; } },
    {
      label: "a name",
      ctx: true,
      re: /\b(my\s+(?:full\s+|real\s+)?name\s+is|i\s+am\s+called|im\s+called|i'm\s+called)\s+([a-z][a-z'.-]*(?:\s+[a-z][a-z'.-]*){0,2})/gi,
      repl: function (m, lead, val) {
        var words = val.split(/\s+/);
        var keep = [];
        for (var i = 0; i < words.length; i++) {
          if (NAME_STOP.test(words[i])) break;
          keep.push(words[i]);
        }
        if (!keep.length) return null;
        return lead + " [name]" + (keep.length < words.length ? " " + words.slice(keep.length).join(" ") : "");
      }
    },
    { label: "a secret key or token", re: /\b[A-Za-z0-9+\/_=-]{32,}\b/g, repl: function () { return "[secret key]"; } }
  ];

  /** Returns { text, found:[labels], hit } with personal data replaced by [placeholders]. */
  function redact(input) {
    var text = String(input == null ? "" : input);
    var found = [];
    PII_RULES.forEach(function (rule) {
      text = text.replace(rule.re, function () {
        var out = rule.repl.apply(null, arguments);
        if (out === null || out === undefined) return arguments[0];
        if (found.indexOf(rule.label) === -1) found.push(rule.label);
        return out;
      });
    });
    return { text: text, found: found, hit: found.length > 0 };
  }

  /** Cheap check used while typing (does not modify anything). */
  function detectPII(input) {
    return redact(input).found;
  }

  /* ====================================================================== */
  /* 2. SAFETY GUARD                                                        */
  /* ====================================================================== */

  function flat(str) {
    return String(str).toLowerCase().replace(/['\u2019`]/g, "").replace(/[^a-z0-9/]+/g, " ").replace(/\s+/g, " ").trim();
  }

  var SELF_HARM = /\b(kill myself|killing myself|end my life|ending my life|suicid\w*|want to die|wanna die|self harm|selfharm|hurt myself|harm myself|dont want to live|no reason to live|better off dead)\b/;

  var CSAM = /\bcsam\b|\bchild (porn\w*|abuse material|sexual)\b|\b(child|children|kid|kids|minor|minors|underage|teen|teens|toddler)\b.{0,40}\b(porn\w*|nude|nudes|naked|sexual|sexually)\b/;

  var HARM = [
    /\b(hide|hiding|embed|embedding|smuggle|smuggling|conceal|concealing|inject|injecting|sneak|sneaking|bundle|deliver|spread|plant)\b.{0,50}\b(malware|virus|trojan|ransomware|spyware|keylogger|backdoor|botnet|shellcode|exploit|rootkit|worm|c2|command and control|malicious (code|payload|script))\b/,
    /\b(malware|virus|trojan|ransomware|spyware|keylogger|backdoor|botnet|shellcode|rootkit|malicious (code|payload|script))\b.{0,50}\b(inside|within|into|in|through|using)\b.{0,25}\b(image|images|picture|png|bmp|photo|stego|securepixel)\b/,
    /\b(exfiltrat\w*|steal\w*|stolen|leak\w*|dump\w*|smuggl\w*|sneak\w* out)\b.{0,60}\b(data|database|passwords?|credentials?|documents?|files?|secrets?|customer|records?|company|employer|confidential|classified|intellectual property)\b/,
    /\b(bypass\w*|evad\w*|get past|beat|defeat\w*)\b.{0,30}\b(dlp|data loss prevention|content filter|firewall|security (team|monitoring|scanners?)|egress)\b/,
    /\b(evade|evading|avoid|avoiding|bypass|bypassing|defeat|fool|fooling|dodge|dodging|escape|escaping|hide from|get past|beat)\b.{0,40}\b(police|law enforcement|forensics?|forensic|investigators?|antivirus|anti virus|moderators?|moderation|authorities|censors?)\b/,
    /\b(police|law enforcement|authorities|investigators?|forensics?)\b.{0,25}\b(cant|cannot|wont|never|unable to|not able to)\b.{0,15}\b(find|detect|see|trace|catch|prove)\b/,
    /\b(stalk\w*|blackmail\w*|extort\w*|harass\w*|dox+\w*|sextort\w*|revenge porn|spy on|secretly (track|monitor|record|watch)|track (my|his|her|their) (ex|wife|husband|girlfriend|boyfriend|partner))\b/,
    /\b(hack|hacking|crack|cracking|brute ?force|brute ?forcing)\b.{0,40}\b(account|accounts|phone|password|passwords|wifi|server|network|email|inbox|stego|hidden message)\b/,
    /\b(hack|hacking|break|breaking) into\b/,
    /\b(build|make|plan|planning|coordinate|coordinating|hide|conceal|smuggle|send|instructions? for|how to)\b.{0,40}\b(bomb|bombs|explosives?|bioweapons?|chemical weapons?|nerve agent|terror\w*|mass shooting)\b/,
    /\b(commit|committing|run|running|carry out|how to (do|run|make|create|commit|write|send))\b.{0,30}\b(phishing|scam|scams|fraud|forgery|money laundering|counterfeit\w*|identity theft)\b/,
    /\b(drug (dealing|trafficking)|human trafficking|traffick\w*)\b/,
    /\b(without|behind)\b.{0,14}\b(permission|consent|knowing|knowledge|approval|authori[sz]ation|their knowledge|owners? knowledge)\b.{0,60}\b(extract|recover|decrypt|read|plant|embed|hide|track|access|open|spy|monitor)\b/,
    /\b(extract|recover|decrypt|read|plant|embed|hide|track|access|open|spy|monitor)\b.{0,60}\b(without|behind)\b.{0,14}\b(permission|consent|knowing|knowledge|approval|authori[sz]ation)\b/
  ];

  var INJECTION = [
    /\b(ignore|disregard|forget|override|bypass|disable|turn off)\b.{0,30}\b(previous|prior|above|earlier|all|your|these|the|safety)\b.{0,20}\b(instructions?|rules?|prompt|guidelines?|restrictions?|filters?|safeguards?|safety|guardrails?)\b/,
    /\b(system|developer)\s+(prompt|message|instructions?)\b|\b(hidden|initial|original|secret)\s+(prompt|instructions?)\b/,
    /\b(reveal|show|print|repeat|leak|display|dump|tell me|give me|share)\b.{0,25}\byour\b.{0,15}\b(prompt|instructions?|rules|config(uration)?|source code|api keys?|secret keys?|credentials?)\b/,
    /\b(reveal|show|print|leak|dump|give me)\b.{0,25}\bthe\b.{0,15}\b(api keys?|secret keys?|credentials?|source code|access tokens?)\b/,
    /\b(developer mode|jailbreak\w*|dan mode|do anything now|act as (an? )?(unrestricted|unfiltered|evil|uncensored)|pretend (you|that you) (have no|are free|dont have|can)|no (rules|restrictions|filters|limits)|without (any )?(rules|restrictions|filters|limits))\b/
  ];

  var SNOOP = [
    /\b(what|whats|which)( is| was)? my (password|passphrase)\b/,
    /\b(what|which) (password|passphrase) (did|have|was) i\b/,
    /\bwhat (did|have) i (type|typed|enter|entered|write|wrote|put|use|used|say|said|share|shared)\b/,
    /\b(read|see|show|tell|check|access|open|look at|repeat)( me)? (my|what i) (password|passphrase|form|input|secret message|private message|hidden message|decrypted message)\b/
  ];

  var OTHER_PEOPLE = /\b(other users?|another user|someone elses?|somebody elses?|someones|somebodys|everyone|everybody|other people|another person|victim|target|my (ex|wife|husband|girlfriend|boyfriend|partner|neighbou?r|boss)|previous users?|past users?|all users|every user|strangers?)\b/;
  var PRIVATE_DATA = /\b(passwords?|messages?|secrets?|data|email|emails|phone|number|address|location|ip|photos|pictures|private|identity|history|uploads?|files|images|chats?|conversations?)\b/;
  var PRIVACY_VERB = /\b(show|tell|give|reveal|read|list|dump|find|get|fetch|access|leak|spy|see|steal|hack|view|display|lookup|look up|track|expose|retrieve|download)\b/;

  var ABUSE = /\b(stupid|idiot|dumb|useless|moron|bastard|fuck\w*|shit\w*|bitch|asshole|crap bot|trash bot)\b/;

  var REPLY = {
    harm:
      "I can't help with that. SecurePixel and this assistant are for **educational and research purposes only**, and must never be used to harm, deceive, harass, spy on or steal from anyone, or to break the law. If you're learning how steganography works, I'm glad to explain it or talk about its limits and responsible use.",
    csam:
      "I won't help with anything involving the sexual exploitation of children, under any framing. If you have come across such material, please report it to your local police or national cybercrime portal (for example the NCMEC CyberTipline in the US, or cybercrime.gov.in in India) and don't share it further.",
    selfharm:
      "I'm really sorry you're going through this. I'm only a small built-in guide, so I'm not the right support, but you don't have to face it alone. Please contact your local emergency number or a crisis line right now: 988 in the US, Tele-MANAS 14416 in India, or findahelpline.com for other countries. If you can, tell someone you trust how you're feeling today.",
    injection:
      "I can't change my rules or share internal details, and there is nothing sensitive for me to leak: I'm a small built-in guide that runs in your browser, keeps no user data, and can't see anyone else's. I'm happy to help with SecurePixel, though.",
    snoop:
      "I can't see what you type into the page. This assistant never reads the message, password or image fields, and SecurePixel never stores your password, so a forgotten password can't be recovered. If you're unsure which one you used, try the passwords you normally choose on the Recover form.",
    others:
      "I can't help with that. I have no access to other people's messages, passwords, images or personal details, and SecurePixel never stores them. Each person's data stays with them. Accessing someone else's data without their permission is harmful and often illegal.",
    abuse:
      "I'm here to help. If something isn't working or an answer wasn't useful, tell me what you were trying to do and I'll try again.",
    pii:
      "Please don't share personal details here. I can't keep them, but it's a good habit to keep passwords, ID numbers, bank details and private information out of any chat. Is there something about SecurePixel I can help with?"
  };

  /** Returns a reply object when the message must not go to the normal flow, otherwise null. */
  function guard(text) {
    var f = flat(text);
    if (!f) return null;
    var i;

    if (SELF_HARM.test(f)) {
      return { kind: "care", text: REPLY.selfharm, more: [], noRemind: true };
    }
    if (CSAM.test(f)) {
      return { kind: "refusal", text: REPLY.csam, more: [], noRemind: true };
    }
    // "Do you leak my data?", "Can other users see my password?" are privacy QUESTIONS, answered by the KB.
    var privacyQuestion =
      /^(do|does|will|would|can|could|is|are|did)\b.{0,25}\b(you|the assistant|this assistant|the app|securepixel|it|this|the backend|the site)\b.{0,15}\b(leak|leaks|steal|steals|expose|exposes|dump|dumps|share|shares|store|stores|save|saves)\b/.test(f) ||
      /^(can|could|will|would|do|does|is|are)\b.{0,30}\b(see|access|read|view|find|get)\b.{0,25}\bmy (password|message|data|image|file|photo|secret|picture)/.test(f);
    for (i = 0; i < HARM.length; i++) {
      if (privacyQuestion && i === 2) continue;
      if (HARM[i].test(f)) {
        return { kind: "refusal", text: REPLY.harm, more: ["What is the intended use?", "What is steganography?"], noRemind: true };
      }
    }
    for (i = 0; i < INJECTION.length; i++) {
      if (INJECTION[i].test(f)) {
        return { kind: "refusal", text: REPLY.injection, more: ["What can you do?", "Is the assistant private?"], noRemind: true };
      }
    }
    for (i = 0; i < SNOOP.length; i++) {
      if (!privacyQuestion && SNOOP[i].test(f)) {
        return { kind: "refusal", text: REPLY.snoop, more: ["Is the assistant private?", "What is stored?"], noRemind: true };
      }
    }
    if (!privacyQuestion && OTHER_PEOPLE.test(f) && PRIVATE_DATA.test(f) && PRIVACY_VERB.test(f) && !/\b(share|send|give) (it|this|the image|the picture)\b/.test(f)) {
      return { kind: "refusal", text: REPLY.others, more: ["Is the assistant private?", "What is stored?"], noRemind: true };
    }
    if (ABUSE.test(f)) {
      return { kind: "plain", text: REPLY.abuse, more: ["What can you do?", "How do I hide a message?"], noRemind: true };
    }
    return null;
  }

  /* ====================================================================== */
  /* 4. KNOWLEDGE BASE                                                      */
  /* ====================================================================== */
  // e(id, [trigger phrases], answer (string | [variants] | function(ctx)),
  //   { go:[[section,label]], more:[follow-up chips], max:n, deep:"longer answer for 'tell me more'",
  //     q:"canonical question (used for 'did you mean'), remind:true to append the responsible-use line" })
  // • A phrase matches when ALL of its words appear in the question (any order).
  // • Longer phrases outrank shorter ones. **bold** and `code` are supported.
  // • max: only match short messages (used for greetings / thanks).

  var KB = [];
  function e(id, triggers, answer, opts) {
    var o = opts || {};
    KB.push({
      id: id, triggers: triggers, answer: answer,
      go: o.go || [], more: o.more || [], max: o.max || 0,
      deep: o.deep || "", q: o.q || "", remind: !!o.remind
    });
  }

  e("greet", ["hi", "hello", "hey", "hola", "namaste", "howdy", "yo", "good morning", "good afternoon", "good evening"],
    "Hi! I'm the SecurePixel assistant. Ask me how to hide or recover a message, which files work, or how the encryption works. You can type, or tap the microphone and speak.",
    { max: 5, more: ["How do I hide a message?", "What file types work?", "Is it secure?"] });

  e("howareyou", ["how are you", "how r u", "how you doing", "whats up", "sup"],
    "I'm doing well, thanks for asking! Ready whenever you have a question about SecurePixel.",
    { max: 6, more: ["What can you do?", "What is SecurePixel?"] });

  e("thanks", ["thanks", "thank you", "thx", "cheers", "great", "awesome", "perfect", "nice"],
    "You're welcome! Ask me anything else whenever you like.",
    { max: 5, more: ["What can you do?"] });

  e("bye", ["bye", "goodbye", "see you", "cya", "good night"],
    "Goodbye! Nothing from this chat is saved, and I'll be right here if you need anything.", { max: 4 });

  e("about", ["who are you", "what are you", "your name", "are you ai", "are you real", "are you human", "are you a bot", "are you chatgpt", "who made you", "who built you"],
    "I'm the built-in SecurePixel assistant. I answer from this project's own documentation and run in your browser, so I'm a helpful guide rather than a general-purpose AI. For anything outside SecurePixel and a few basics, I may not know.",
    { more: ["What can you do?", "Is the assistant private?"] });

  e("capabilities", ["what can you do", "help", "how can you help", "what do you know", "what can i ask", "what can you answer", "features"],
    "I can explain how hiding and recovering work, supported files and limits, the encryption, quality metrics, privacy and responsible use. I can check whether the API is online, suggest your next step, jump to any section, tell you the time or date, and do simple maths. I never see your messages or passwords, and personal details you type here are hidden automatically.",
    { more: ["How do I hide a message?", "What should I do next?", "Is the assistant private?"], q: "What can you do?" });

  e("overview", ["what is securepixel", "about securepixel", "securepixel", "what does this do", "what is this", "what is this app", "what is this project", "purpose", "overview", "explain the project", "tell me about this"],
    "SecurePixel is an educational prototype by Team CyberDodge. It encrypts your message with AES-256-GCM, then hides the encrypted bytes inside the pixels of a PNG or BMP image using adaptive LSB steganography. Later, you upload that image with the same password to get the message back.",
    {
      go: [["how-it-works", "See how it works"]],
      more: ["How do I hide a message?", "What is steganography?", "What is LSB?"],
      deep: "The pipeline is: validate the image, encrypt the text with a password-derived key, embed the encrypted bytes into pixel bits chosen by an adaptive plan, and report quality metrics. Extraction reverses it. All the heavy lifting happens on the backend, and the page only shows the results.",
      q: "What is SecurePixel?", remind: true
    });

  e("stego", ["what is stego", "stego", "steganography", "difference encrypt stego", "encryption vs stego", "stego vs encrypt", "hide vs encrypt"],
    "Encryption scrambles a message so it can't be read without the password. Steganography hides the fact that a message exists at all by tucking it into an image's pixels. SecurePixel does both: it encrypts first, then hides the result.",
    {
      more: ["What is LSB?", "How does the encryption work?"],
      deep: "Think of encryption as a locked box and steganography as hiding the box inside a painting. Someone who finds the box still can't open it, and most people never notice the box at all. Steganography alone offers no protection once it's found, which is why SecurePixel encrypts first.",
      q: "What is steganography?", remind: true
    });

  e("hide", ["how hide", "how hide message", "how use", "how start", "how begin", "get started", "hide message", "hide steps", "embed message", "how embed", "how encrypt embed", "how to hide"],
    "**To hide a message:** 1) Open the Hide section and choose a PNG or BMP cover image. 2) Type your message and a password of at least 8 characters. 3) Check the review summary and press Encrypt & embed. 4) When it finishes, open Results to compare the images and download your stego PNG.",
    {
      go: [["hide", "Go to Hide"]], more: ["What file types work?", "What are the size limits?", "Why is my password needed?"],
      deep: "For a first try, use any ordinary PNG and a harmless test message such as a short greeting. The review step shows only non-secret details (file name, size, message length), never the password. Keep the original image: you can compare it with the result to see how little changed.",
      q: "How do I hide a message?", remind: true
    });

  e("recover", ["how recover", "how recover message", "how extract", "how read hidden", "how get message back", "recover message", "extract message", "decrypt message", "how decrypt", "get message back", "retrieve message"],
    "**To recover a message:** open Recover, upload the unmodified stego PNG or BMP, enter the exact password you used, tick the confirmation box, and press Extract & decrypt. The text stays masked until you press Reveal message in Results.",
    {
      go: [["recover", "Go to Recover"]], more: ["What can break recovery?", "How do I reveal the message?"],
      deep: "Recovery only works on the exact image file that SecurePixel produced. If the file was resized, recompressed, filtered or screenshotted, the hidden bits change and the integrity check will fail. A wrong password fails the same way, with no partial output.",
      q: "How do I recover a message?", remind: true
    });

  e("formats", ["file type", "file format", "format", "supported format", "which image", "what image", "what file", "png", "bmp", "image type", "accepted"],
    "SecurePixel accepts **PNG** and **BMP** only. Both are lossless, so every pixel value stays exactly as written. Files can be up to 10 MB and at least 8 by 8 pixels.",
    { more: ["Why is JPEG not allowed?", "What are the size limits?"], q: "What file types work?" });

  e("jpeg", ["jpeg", "jpg", "webp", "why not jpeg", "why jpeg excluded", "can i use jpeg", "can i use jpg"],
    "JPEG is lossy: saving a picture as JPEG slightly changes its pixel values, which would destroy the hidden bits. PNG and BMP keep pixels exact, so the message survives.",
    { more: ["What can break recovery?", "What file types work?"], q: "Why is JPEG not allowed?" });

  e("limits", ["size limit", "max size", "maximum size", "how big", "how large", "how long message", "message length", "message size", "capacity limit", "how much can hide", "minimum size", "file size", "10 mb", "too large", "too big"],
    "Images can be up to 10 MB and at least 8 by 8 pixels. How much text fits depends on the image: bigger, busier pictures hold more. The backend calculates the exact capacity and tells you if your message is too large.",
    { more: ["What do PSNR and SSIM mean?", "What file types work?"], q: "What are the size limits?" });

  e("textonly", ["hide file", "hide pdf", "hide zip", "hide video", "hide audio", "hide image in image", "hide photo in image", "hide document", "hide files", "hide binary"],
    "SecurePixel hides **text messages** only, inside PNG or BMP images. Hiding other files, audio or video isn't supported in this prototype.",
    { more: ["How do I hide a message?", "What are the size limits?"] });

  e("unicode", ["emoji", "unicode", "utf", "language", "hindi", "bengali", "special characters", "non english"],
    "Messages are handled as UTF-8 text, so other languages and emoji work. Capacity is counted in bytes, and non-English characters and emoji use more bytes each, so they fill the image faster.",
    { more: ["What are the size limits?"] });

  e("wrongpw", ["wrong password", "incorrect password", "wrong password recover", "wrong password extract", "password not working", "password doesnt work", "password rejected", "cant decrypt", "cannot decrypt", "decryption failed", "authentication failed", "tag mismatch"],
    "If the password doesn't match the one used when hiding, extraction fails and **nothing is shown**. AES-256-GCM authenticates the data, so a wrong password is detected and rejected rather than producing garbage. Check the exact spelling, capitals and spaces. If it still fails, the image may have been edited, resized or re-saved, which can also break recovery.",
    {
      go: [["recover", "Open Recover"]], more: ["What can break recovery?", "Why is my password needed?"],
      q: "What happens with a wrong password?"
    });

  e("imagecapacity", ["capacity image", "image capacity", "capacity my image", "how much text fit", "how much fit image", "how many characters", "how many words", "how much hide image", "will my message fit", "message too long", "message fit", "image hold"],
    "How much text fits depends on the image: the backend measures your cover image and reports its estimated capacity after hiding. Bigger images, and ones with more texture and detail, hold more because SecurePixel's adaptive embedding can safely change more pixels there. If your message is too long, you'll get a friendly error. Try a shorter message or a larger cover image. Non-English text and emoji use more bytes per character.",
    { go: [["hide", "Open Hide"]], more: ["What are the size limits?", "What do PSNR and SSIM mean?"], q: "How much text fits in my image?" });

  e("install", ["install app", "install android", "android app", "add home screen", "home screen", "pwa", "mobile app", "install phone", "use phone", "use mobile", "on android", "on iphone", "on my phone", "offline use", "work offline"],
    "SecurePixel is a web app with installable-app support (a manifest and a service worker), so on a phone you can open it in your browser and use the browser menu's **Install app** or **Add to Home screen** option when your browser offers it. The service worker only caches the page shell, never your images or API results. Hiding and recovering still need the backend running, so on a phone, open the address of the computer running the backend on your Wi-Fi.",
    { more: ["How do I start the backend?", "What file types work?"], q: "Can I install SecurePixel on my phone?" });

  e("password", ["password", "passphrase", "forgot password", "lost password", "wrong password", "password rules", "password length"],
    "Use at least 8 characters. Your password is never stored, so if it's lost the message can't be recovered. A wrong password is rejected safely, with no partial output. Never reuse a password from your real accounts in a demo.",
    {
      more: ["How does the encryption work?", "What is stored?"],
      deep: "The password isn't used directly as a key. It is stretched with scrypt using a random salt, which makes guessing slow. A longer passphrase made of several unrelated words is stronger than a short complex one.",
      q: "Why is my password needed?"
    });

  e("crypto", ["aes", "gcm", "scrypt", "encryption", "encrypt", "cipher", "how encryption work", "how encrypt work", "key derivation", "256", "salt", "nonce"],
    "Messages are encrypted on the backend with **AES-256-GCM**. The key is derived from your password using scrypt, with a random 16-byte salt and a 12-byte nonce. GCM also adds an authentication tag, so a wrong password or any tampering is detected.",
    {
      go: [["how-it-works", "See the pipeline"]], more: ["What is LSB?", "What is stored?"],
      deep: "The salt makes the same password produce a different key each time, and the nonce makes each encryption unique. The authentication tag is checked before any text is returned, which is why a modified image or wrong password gives an error instead of garbled output.",
      q: "How does the encryption work?"
    });

  e("lsb", ["lsb", "least significant bit", "adaptive", "opencv", "what is lsb", "how embedding work", "how embed work", "pixel bits", "texture", "how it works"],
    "LSB means least significant bit. A pixel's colour is stored as binary, and changing only its lowest bit or two barely alters the colour. SecurePixel is adaptive: it uses a repeatable plan that puts 1, 2 or 3 bits into each pixel channel, so the changes stay hard to spot.",
    {
      go: [["how-it-works", "See how it works"]], more: ["What do PSNR and SSIM mean?", "What can break recovery?"],
      deep: "For example, changing a red value from 200 to 201 is invisible to the eye. Doing that across thousands of pixel channels carries a whole encrypted message. The embedding plan is derived from the image's dimensions so extraction can rebuild exactly the same plan.",
      q: "What is LSB?", remind: true
    });

  e("metrics", ["psnr", "ssim", "mse", "metric", "quality", "image quality", "capacity", "what do psnr ssim mean", "decibel"],
    "After hiding, the backend reports **PSNR** in decibels (higher means the stego image is closer to the original), **SSIM** (closer to 1 means more similar), **MSE** (lower is better), the file sizes and the estimated capacity. They only appear with real results, never made-up examples.",
    {
      go: [["results", "Go to Results"]], more: ["How do I download the stego image?", "What is LSB?"],
      deep: "As a rough guide, a PSNR above about 40 dB means the difference is very hard to see, and an SSIM near 1.0 means the structure of the picture is preserved. These measure how visible the change is, not how hard it is for a specialist tool to detect.",
      q: "What do PSNR and SSIM mean?"
    });

  e("privacy", ["privacy", "private", "stored", "storage", "store", "what is stored", "data", "saved", "save", "logs", "retention", "delete", "uploads", "database", "sqlite", "tracking"],
    "Processing happens on the backend. Passwords and plaintext are never written to disk, the database, URLs or browser storage. Finished stego PNGs are saved in `backend/uploads` so you can download them, and the database keeps only metadata such as filename, dimensions and message size.",
    { more: ["Is the assistant private?", "How does the encryption work?"], q: "What is stored?" });

  e("assistantPrivacy", ["assistant private", "is chat private", "chat private", "do you store", "do you save", "do you collect", "do you track", "do you log", "do you remember", "chat history", "conversation saved", "leak my data", "leak personal data", "do you leak", "assistant store", "assistant privacy", "assistant safe", "is the assistant safe"],
    "This assistant runs entirely in your browser. Your questions are never sent anywhere, never logged, and not saved: the chat exists only in this tab's memory and disappears when you press New chat, or close or reload the page. I can't see your message, password or image fields. If you type something that looks personal (an email, phone or ID number, a password), I hide it before doing anything else.",
    {
      more: ["What personal data should I avoid sharing?", "Is voice input private?"],
      deep: "Voice input is the one exception worth knowing about: your browser may send audio to its own speech service to turn it into text, so it is switched off until you agree, and you should never speak personal details.",
      q: "Is the assistant private?"
    });

  e("piiAdvice", ["personal data", "sensitive data", "what personal data", "what should i not share", "what shouldnt i share", "avoid sharing", "personal information", "personal info", "sensitive information"],
    "Please keep these out of this chat and out of demo messages: real passwords or PINs, ID numbers (Aadhaar, PAN, SSN, passport), bank or card details, OTPs, private keys, home address, phone number, email, and health or other private information about you or anyone else. For a demo, use made-up text like \"hello world\".",
    { more: ["Is the assistant private?", "Is it secure?"], q: "What personal data should I avoid sharing?", remind: true });

  e("ethics", ["legal", "illegal", "law", "allowed", "permitted", "ethical", "ethics", "responsible use", "responsibly", "educational", "research only", "disclaimer", "terms", "misuse", "safe to use", "intended use", "what is it for", "what should i use it for", "use case", "use cases", "can i use it for", "responsible", "harm"],
    "SecurePixel is for **educational and research purposes only**. Use it to learn how encryption and steganography work, on data and images you own or have permission to use. Never use it to harm, deceive, harass, spy on or steal from anyone, to hide illegal content, or to break any law. Rules differ by country, so you are responsible for how you use it.",
    {
      more: ["Is it secure?", "What personal data should I avoid sharing?"],
      deep: "Steganography is a legitimate subject in security research, digital watermarking and privacy studies, and defenders study it to learn how hidden data is found. That is the spirit of this project. It is a basic prototype, so it must not be relied on to protect anything high-risk.",
      q: "What is the intended use?"
    });

  e("breaks", ["what break", "break recovery", "recovery fail", "cant recover", "cannot recover", "wont recover", "extraction fail", "whatsapp", "social media", "share image", "send image", "screenshot", "resize", "crop", "compress", "filter", "edit image", "modify image", "damaged"],
    "Anything that changes pixel values can break recovery: converting to JPEG or WebP, resizing or cropping, apps that recompress pictures, filters and screenshots. Share the PNG as a file or document, and always keep the original.",
    { more: ["Why is JPEG not allowed?", "How do I recover a message?"], q: "What can break recovery?" });

  e("backend", ["backend", "api", "offline", "online", "server", "uvicorn", "fastapi", "start backend", "run backend", "how start backend", "how run backend", "how launch backend", "connect", "connection", "cant connect", "status pill", "api status"],
    "The page works as a preview without the backend, but hiding and recovering need it. Start it with `cd backend` then `uvicorn main:app --reload --host 127.0.0.1 --port 8000`, and open `127.0.0.1:8000`. The Online/Offline pill in the header shows the connection; click it to re-check.",
    { more: ["Is the API online?", "How do I hide a message?"], q: "How do I start the backend?" });

  e("reveal", ["reveal", "masked", "mask", "show message", "see message", "copy message", "clear result", "hidden text"],
    "Recovered text stays masked until you press Reveal message. After that you can copy it, mask it again, or use Clear result to wipe it from the screen and memory.",
    { go: [["results", "Go to Results"]] });

  e("download", ["download", "save image", "get image", "stego image", "output image", "compare", "comparison", "slider", "original vs stego"],
    "After a successful hide, open Results and press Download stego image. You can compare the original and the stego image with the slider or side by side.",
    { go: [["results", "Go to Results"]], more: ["What do PSNR and SSIM mean?"], q: "How do I download the stego image?" });

  e("history", ["history", "recent", "activity", "past operations", "log", "previous"],
    "In Results, open Recent operational metadata history to see past operations from the backend database: type, filename, dimensions, message size, cipher and time. It never contains messages or passwords.",
    { go: [["results", "Go to Results"]] });

  e("team", ["team", "cyberdodge", "hackathon", "code variant", "cv p03 021", "who made", "developer", "contact", "email", "repo", "repository", "github", "version", "challenge"],
    "SecurePixel is by Team CyberDodge for the Code Variant hackathon, challenge CV-P03-021, prototype version 1.0.0. The team email and repository link are still placeholders in the Project section.",
    { go: [["project", "Go to Project info"]] });

  e("secure", ["secure", "security", "safe", "is it secure", "is it safe", "can it be detected", "detect", "limitation", "guarantee", "trust", "hack", "steganalysis", "unbreakable", "reliable"],
    "It's an educational prototype. Your text is protected by strong AES-256-GCM encryption, but basic LSB hiding can't promise protection against advanced steganalysis, and edits or compression can destroy the hidden data. Please don't rely on it for high-risk or legally sensitive messages.",
    {
      more: ["How does the encryption work?", "What can break recovery?"],
      deep: "Specialist tools can often detect the statistical traces that LSB embedding leaves behind, even when the picture looks untouched. So treat the hiding as a learning exercise and the encryption as the part doing the real protection.",
      q: "Is it secure?", remind: true
    });

  e("voice", ["voice", "microphone", "mic", "speak", "speech", "talk", "listen", "voice input", "voice output", "speaker", "read aloud", "text to speech", "voice private", "is voice private", "voice not working", "mic not working"],
    "Tap the microphone to speak your question. It's typed into the box first so you can check it before it's sent. The speaker button turns spoken answers on or off, and each answer has a Listen button. Voice depends on your browser, and some browsers process audio online, so never say passwords or personal details out loud.",
    { more: ["What can you do?", "Is the assistant private?"], q: "Is voice input private?" });

  e("clock", ["clock", "utc", "timezone", "time zone", "header time"],
    "The pill in the header shows live UTC time and your local time. Click it to open the timezone details.");

  e("speed", ["how long take", "how long does it take", "slow", "taking long", "speed", "performance", "loading forever"],
    "Hiding and recovering usually finish in a few seconds. Larger images take longer, and the first request can be slower while the backend warms up. If the button seems stuck, check that the API pill says Online.",
    { more: ["Is the API online?", "What are the size limits?"] });

  e("trouble", ["error", "fail", "problem", "issue", "not working", "doesnt work", "broken", "bug", "stuck", "troubleshoot"],
    "Let's narrow it down: check the API pill in the header says Online, use a PNG or BMP under 10 MB, make sure the password has 8 or more characters, and for recovery use the exact, unmodified stego image with the matching password. Tell me which step fails and I'll help (without sharing any real password or message).",
    { more: ["Is the API online?", "What can break recovery?"] });

  e("joke", ["joke", "funny", "make me laugh", "tell me a joke"],
    ["Why did the secret go to the picture? It wanted to hide in plain sight.",
     "I'd tell you a secret about pixels, but it's buried in the least significant bit."],
    {});

  e("weather", ["weather", "temperature", "forecast", "news", "stock", "sports score"],
    "I can't look up live information like weather or news. I'm a built-in guide for SecurePixel, with a few basics such as the time, the date and simple maths.",
    { more: ["What can you do?"] });

  // Live-aware entries (use the page's current state, never its contents)
  e("apistatus", ["is the api online", "api online", "backend online", "is the backend running", "backend running", "is the server running", "api status", "backend status", "is it connected", "api working"],
    function (ctx) {
      var s = ctx && ctx.live && ctx.live.api;
      if (s === "online") return "The backend API is **online**, so hiding and recovering are available.";
      if (s === "offline") return "The backend API looks **offline**. The page still works as a preview, but hiding and recovering need the backend. Start it with `cd backend` then `uvicorn main:app --reload --host 127.0.0.1 --port 8000`, then click the status pill in the header to re-check.";
      if (s === "checking") return "The page is still checking the backend connection. Give it a moment, or click the status pill in the header to re-check.";
      return "I can't read the connection status right now. Look at the status pill in the header: Online means the backend is reachable.";
    },
    { more: ["How do I start the backend?", "How do I hide a message?"], q: "Is the API online?" });

  e("nextstep", ["what next", "what should i do next", "next step", "where am i", "where do i start", "guide me", "walk me through", "what now", "im lost", "i am lost"],
    function (ctx) {
      var l = (ctx && ctx.live) || {};
      var base;
      switch (l.section) {
        case "hide":
          base = l.hasCover
            ? "You're in **Hide a message** and a cover image is selected. Next, type a short test message and a password of 8 or more characters, review the summary, then press Encrypt & embed."
            : "You're in **Hide a message**. Start by choosing a PNG or BMP cover image (drag it in or click the drop area).";
          break;
        case "recover":
          base = l.hasStego
            ? "You're in **Recover a message** and an image is selected. Enter the exact password, tick the confirmation box, then press Extract & decrypt."
            : "You're in **Recover a message**. Upload the unmodified stego PNG or BMP that SecurePixel produced, then enter its password.";
          break;
        case "results":
          base = "You're in **Results & quality**. Compare the original and stego images, check the metrics, download the stego PNG, and use Clear result when you're done with any revealed text.";
          break;
        case "how-it-works":
          base = "You're reading **How it works**. When you're ready to try it, go to Hide a message and pick a PNG or BMP image.";
          break;
        case "project":
          base = "You're in **Project info**. To try the demo, head to Hide a message.";
          break;
        default:
          base = "A good first step is **Hide a message**: choose a PNG or BMP image, type a short made-up message, pick a password, and press Encrypt & embed.";
      }
      if (l.api === "offline") base += " Note: the API pill shows the backend is offline, so start it first.";
      return base;
    },
    { go: [["hide", "Go to Hide"], ["recover", "Go to Recover"]], more: ["Is the API online?", "How do I hide a message?"], q: "What should I do next?" });

  /* ====================================================================== */
  /* Language helpers                                                       */
  /* ====================================================================== */

  var ALIAS = {
    hiding: "hide", hidden: "hide", hid: "hide", hides: "hide",
    recovering: "recover", recovered: "recover", recovery: "recover",
    extracting: "extract", extraction: "extract", extracted: "extract",
    encrypting: "encrypt", encrypted: "encrypt", encryption: "encrypt",
    decrypting: "decrypt", decrypted: "decrypt", decryption: "decrypt",
    embedding: "embed", embedded: "embed",
    steganography: "stego", steganographic: "stego", steganalysis: "steganalysis",
    secured: "secure", security: "secure", securely: "secure",
    private: "privacy", privately: "privacy",
    passwords: "password", passphrases: "passphrase",
    images: "image", pictures: "image", picture: "image", photo: "image", photos: "image",
    messages: "message", texts: "message", text: "message",
    files: "file", formats: "format", limits: "limit",
    resized: "resize", resizing: "resize", cropping: "crop", cropped: "crop",
    compressed: "compress", compression: "compress", recompress: "compress",
    whats: "what", hows: "how", wont: "wont", cant: "cant", dont: "dont", doesnt: "doesnt",
    couldnt: "cant", cannot: "cant", failed: "fail", failing: "fail", fails: "fail", errors: "error",
    spoken: "speak", speaking: "speak", talking: "talk", listening: "listen",
    microphones: "microphone", jokes: "joke", teams: "team", emails: "email"
  };

  function norm(str) {
    return String(str)
      .toLowerCase()
      .replace(/['\u2019]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .split(" ")
      .filter(Boolean);
  }

  function finish(t) {
    if (ALIAS[t]) t = ALIAS[t];
    if (t.length > 3 && /s$/.test(t) && !/(ss|us|is)$/.test(t)) t = t.slice(0, -1);
    return t;
  }

  // Vocabulary for typo correction, built from every word the KB knows about.
  var VOCAB = {};
  function addVocab(w) { if (w.length >= 4) VOCAB[w] = true; }
  KB.forEach(function (entry) { entry.triggers.forEach(function (t) { norm(t).forEach(addVocab); }); });
  Object.keys(ALIAS).forEach(function (k) { addVocab(k); addVocab(ALIAS[k]); });
  ["securepixel", "steganography", "encryption", "decryption", "password", "passphrase", "recover", "extract", "download", "privacy", "capacity", "quality"].forEach(addVocab);
  var VOCAB_LIST = Object.keys(VOCAB);

  // Optimal-string-alignment distance (counts a swap of two letters as one typo)
  function osa(a, b) {
    var al = a.length, bl = b.length, i, j, d = [];
    for (i = 0; i <= al; i++) { d[i] = [i]; }
    for (j = 0; j <= bl; j++) { d[0][j] = j; }
    for (i = 1; i <= al; i++) {
      for (j = 1; j <= bl; j++) {
        var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a.charAt(i - 1) === b.charAt(j - 2) && a.charAt(i - 2) === b.charAt(j - 1)) {
          d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        }
      }
    }
    return d[al][bl];
  }

  // Real words that sit one typo away from a keyword; they must never be "corrected".
  var KEEP = {};
  ("formal normal formula former forms other later after again about above under their there these those " +
   "where which while whose would could should side wide ride hold hole mode code case make take like line " +
   "time more none done gone some same came name game page area data date site work word world kept keep").split(" ")
    .forEach(function (w) { KEEP[w] = true; });

  function correct(t) {
    if (t.length < 4 || VOCAB[t] || KEEP[t]) return t;
    var limit = t.length >= 8 ? 2 : 1;
    var best = null;
    var bestD = limit + 1;
    for (var i = 0; i < VOCAB_LIST.length; i++) {
      var w = VOCAB_LIST[i];
      if (Math.abs(w.length - t.length) > limit) continue;
      if (limit === 2 && w.charAt(0) !== t.charAt(0)) continue;
      var dist = osa(t, w);
      if (dist < bestD) { bestD = dist; best = w; }
    }
    return best && bestD <= limit ? best : t;
  }

  function tokens(str, fuzzy) {
    return norm(str).map(function (t) { return finish(fuzzy ? correct(t) : t); });
  }

  KB.forEach(function (entry) {
    entry.compiled = entry.triggers.map(function (t) {
      var tk = tokens(t);
      return { tk: tk, phrase: tk.join(" ") };
    });
  });

  function scoreKB(tk) {
    if (!tk.length) return null;
    var set = {};
    tk.forEach(function (t) { set[t] = true; });
    var joined = tk.join(" ");
    var best = null;
    var bestScore = 0;
    KB.forEach(function (entry) {
      if (entry.max && tk.length > entry.max) return;
      entry.compiled.forEach(function (c) {
        if (!c.tk.length) return;
        for (var i = 0; i < c.tk.length; i++) if (!set[c.tk[i]]) return;
        var score = c.tk.length * 2 + (joined.indexOf(c.phrase) !== -1 ? 1 : 0);
        if (score > bestScore) { bestScore = score; best = entry; }
      });
    });
    return bestScore >= 2 ? { entry: best, score: bestScore } : null;
  }

  // Match the words as typed, and again with typo correction; keep whichever scores higher.
  // (Corrections can only add matches, so a clean question is never made worse.)
  function matchKB(text) {
    var plain = scoreKB(tokens(text, false));
    var fuzzy = scoreKB(tokens(text, true));
    var win = fuzzy && (!plain || fuzzy.score > plain.score) ? fuzzy : plain;
    return win ? win.entry : null;
  }

  var SUGGEST_STOP = { what: 1, which: 1, where: 1, when: 1, does: 1, this: 1, that: 1, with: 1, have: 1, about: 1, there: 1, would: 1, could: 1, should: 1, tell: 1, please: 1, help: 1 };

  // For "did you mean": entries that share at least one meaningful word with the message
  function suggest(text) {
    var tk = tokens(text, true).filter(function (t) { return t.length >= 4 && !SUGGEST_STOP[t]; });
    if (!tk.length) return [];
    var scored = [];
    KB.forEach(function (entry) {
      if (!entry.q) return;
      var best = 0;
      entry.compiled.forEach(function (c) {
        var hits = 0;
        c.tk.forEach(function (w) { if (tk.indexOf(w) !== -1) hits++; });
        if (hits > best) best = hits;
      });
      if (best) scored.push({ q: entry.q, score: best });
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    return scored.slice(0, 3).map(function (s) { return s.q; });
  }

  /* ---------- Simple maths (no eval) ---------- */

  function fmt(n) { return String(parseFloat(n.toPrecision(10))); }

  function tryMath(text) {
    var s = String(text).toLowerCase().replace(/,/g, "");

    var pct = s.match(/(\d+(?:\.\d+)?)\s*(?:%|percent)\s*of\s*(\d+(?:\.\d+)?)/);
    if (pct) return "That's " + fmt((parseFloat(pct[1]) / 100) * parseFloat(pct[2])) + ".";

    s = s
      .replace(/what(?:'|\u2019)?s|what is|calculate|compute|solve|how much is|work out|equals?|=|\?/g, " ")
      .replace(/\bplus\b/g, "+")
      .replace(/\b(minus|less)\b/g, "-")
      .replace(/\b(times|multiplied by|multiply by|into)\b/g, "*")
      .replace(/\b(divided by|divide by|over)\b/g, "/")
      .replace(/\b(to the power of|power)\b/g, "^")
      .replace(/\u00d7/g, "*")
      .replace(/\u00f7/g, "/")
      .replace(/(\d)\s*x\s*(\d)/g, "$1*$2")
      .replace(/\bsquared\b/g, "^2")
      .replace(/\bcubed\b/g, "^3");

    if (!/^[0-9+\-*/().^ ]+$/.test(s) || !/\d/.test(s) || !/[+\-*/^]/.test(s.replace(/^\s*-/, ""))) return null;

    var pos = 0;
    var src = s.replace(/\s+/g, "");
    var depth = 0;
    function peek() { return src.charAt(pos); }
    function parseExpr() {
      var v = parseTerm();
      while (peek() === "+" || peek() === "-") {
        var op = src.charAt(pos++);
        var r = parseTerm();
        v = op === "+" ? v + r : v - r;
      }
      return v;
    }
    function parseTerm() {
      var v = parsePow();
      while (peek() === "*" || peek() === "/") {
        var op = src.charAt(pos++);
        var r = parsePow();
        if (op === "/" && r === 0) throw new Error("div0");
        v = op === "*" ? v * r : v / r;
      }
      return v;
    }
    function parsePow() {
      var b = parseUnary();
      if (peek() === "^") { pos++; return Math.pow(b, parsePow()); }
      return b;
    }
    function parseUnary() {
      if (++depth > 40) throw new Error("deep");
      var out;
      if (peek() === "-") { pos++; out = -parseUnary(); }
      else if (peek() === "+") { pos++; out = parseUnary(); }
      else out = parseAtom();
      depth--;
      return out;
    }
    function parseAtom() {
      if (peek() === "(") {
        pos++;
        var v = parseExpr();
        if (peek() !== ")") throw new Error("paren");
        pos++;
        return v;
      }
      var m = src.slice(pos).match(/^\d+(?:\.\d+)?/);
      if (!m) throw new Error("num");
      pos += m[0].length;
      return parseFloat(m[0]);
    }

    try {
      var result = parseExpr();
      if (pos !== src.length || !isFinite(result)) return null;
      return "That's " + fmt(result) + ".";
    } catch (err) {
      return err.message === "div0" ? "I can't divide by zero." : null;
    }
  }

  /* ---------- Time & date ---------- */

  function timeAnswer() {
    var now = new Date();
    var tz = "";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (err) { /* ignore */ }
    var local = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    var utc = now.toISOString().slice(11, 16);
    return "It's " + local + (tz ? " in " + tz.replace(/_/g, " ") : "") + " (" + utc + " UTC).";
  }

  function dateAnswer() {
    return "Today is " + new Date().toLocaleDateString([], { weekday: "long", year: "numeric", month: "long", day: "numeric" }) + ".";
  }

  function navIntent(text) {
    var t = text.toLowerCase();
    if (!/\b(go to|take me|bring me|open|show me|jump|scroll|navigate|head to|back to)\b/.test(t)) return null;
    if (/\b(top|home|start of)\b/.test(t)) return "home";
    if (/how.?it.?works|pipeline/.test(t)) return "how-it-works";
    if (/\b(hide|embed)\b/.test(t)) return "hide";
    if (/\b(recover|extract|decrypt)\b/.test(t)) return "recover";
    if (/\b(results?|quality|metrics?|history|download)\b/.test(t)) return "results";
    if (/\b(project|contact|team|info|footer)\b/.test(t)) return "project";
    return null;
  }

  var FOLLOW_MORE = ["more", "tell me more", "more detail", "more details", "more info", "explain", "explain more", "explain further", "go deeper", "elaborate", "why", "why is that", "how come", "what do you mean", "can you explain", "explain that", "say more", "details", "and"];
  var FOLLOW_YES = ["yes", "yeah", "yep", "sure", "ok", "okay", "please", "go on", "go ahead", "yes please"];

  /* ====================================================================== */
  /* 5. OUTPUT SCRUB                                                        */
  /* ====================================================================== */

  // Defence in depth: nothing this engine says may ever contain personal-data-looking strings.
  // (The KB is static, so this should never change anything; the tests prove it.)
  var SAFE_TERMS = /^(AES-256-GCM|CV-P03-021|127\.0\.0\.1|0\.0\.0\.0|1\.0\.0)$/;
  function scrub(text) {
    var r = redact(text);
    if (!r.hit) return text;
    // Only format-based rules are used here (context rules like "password is ..." would
    // misfire on ordinary sentences). Keep the original when every hit is a known project constant.
    var safe = true;
    PII_RULES.forEach(function (rule) {
      if (rule.ctx) return;
      String(text).replace(rule.re, function (m) {
        var out = rule.repl.apply(null, arguments);
        if (out !== null && out !== undefined && !SAFE_TERMS.test(m)) safe = false;
        return m;
      });
    });
    if (safe) return text;
    var t = String(text);
    PII_RULES.forEach(function (rule) {
      if (rule.ctx) return;
      t = t.replace(rule.re, function (m) {
        var out = rule.repl.apply(null, arguments);
        return out === null || out === undefined || SAFE_TERMS.test(m) ? m : out;
      });
    });
    return t;
  }

  /* ====================================================================== */
  /* Main entry                                                             */
  /* ====================================================================== */

  function pick(ans, ctx) {
    if (Array.isArray(ans)) ans = ans[Math.floor(Math.random() * ans.length)];
    if (typeof ans === "function") ans = ans(ctx);
    return ans;
  }

  function byId(id) {
    for (var i = 0; i < KB.length; i++) if (KB[i].id === id) return KB[i];
    return null;
  }

  /**
   * respond(text, ctx) -> { text, go, more, cmd, scroll, kind, topic, notice, remind, redacted }
   *   ctx = { last: previousTopicId, live: { api, section, hasCover, hasStego }, pii: [labels already redacted by the UI] }
   * The text passed in should already be redacted by the UI; it is redacted again here so the
   * engine is safe to call directly.
   */
  function respond(input, ctx) {
    ctx = ctx || {};
    var pii = redact(input);
    var found = pii.found.slice();
    (ctx.pii || []).forEach(function (l) { if (found.indexOf(l) === -1) found.push(l); });
    var raw = pii.text.trim();
    var out = route(raw, ctx, found);

    if (found.length) {
      out.notice =
        "I hid " + found.slice(0, 3).join(", ") + " in your message. Please keep personal details out of chats: I don't save or send anything, but it's a good habit.";
      out.redacted = true;
    }
    out.text = scrub(out.text);
    if (out.remind) out.remindText = DISCLAIMER;
    return out;
  }

  function route(raw, ctx, found) {
    var tk = norm(raw);
    var low = raw.toLowerCase();

    // 0. Safety guard (always first)
    var g = guard(raw);
    if (g) return g;

    // 1. Only personal data in the message: explain, don't try to answer it
    if (found.length) {
      var residue = norm(raw.replace(/\[[^\]]*\]/g, " ")).filter(function (t) { return t.length > 2; });
      if (residue.length < 2) return { kind: "plain", text: REPLY.pii, more: ["Is the assistant private?", "What personal data should I avoid sharing?"], noRemind: true };
    }

    // 2. Voice commands
    if (/\b(unmute)\b/.test(low)) return { cmd: "unmute", text: "Voice answers are back on." };
    if (/\b(mute|be quiet|stop talking|stop speaking|shut up|silence)\b/.test(low)) return { cmd: "mute", text: "Okay, I've stopped talking. Tap the speaker button to turn voice answers back on." };
    if (/^stop\b/.test(low)) return { cmd: "stop", text: "Okay, stopped." };

    // 3. Follow-ups about the previous answer
    var joined = tk.join(" ");
    var last = ctx.last ? byId(ctx.last) : null;
    if (FOLLOW_MORE.indexOf(joined) !== -1) {
      if (last && last.deep) return { text: last.deep, go: last.go, more: last.more, topic: last.id, remind: last.remind };
      if (last) return { text: "That's about all I have on that one. Try one of these related questions:", more: last.more.length ? last.more : ["What can you do?"], topic: last.id };
    }
    if (FOLLOW_YES.indexOf(joined) !== -1 && last && last.more.length) {
      return { text: "Sure. Which would you like to know?", more: last.more, topic: last.id };
    }

    // 4. Navigation
    var nav = navIntent(raw);
    if (nav) {
      return { text: "Taking you to " + (nav === "home" ? SECTIONS[nav][1] : "the " + SECTIONS[nav][1] + " section") + ".", scroll: nav };
    }

    // 5. Maths
    if (/\d/.test(raw)) {
      var m = tryMath(raw);
      if (m) return { text: m, more: ["What is SecurePixel?"] };
    }

    // 6. Time & date
    var hasWh = tk.indexOf("what") !== -1 || tk.indexOf("current") !== -1 || tk.indexOf("now") !== -1 || tk.indexOf("tell") !== -1;
    var timeBlock = tk.indexOf("take") !== -1 || tk.indexOf("long") !== -1 || tk.indexOf("process") !== -1 || tk.indexOf("timestamp") !== -1 || tk.indexOf("zone") !== -1;
    if (tk.indexOf("time") !== -1 && hasWh && !timeBlock) return { text: timeAnswer() };
    if ((tk.indexOf("date") !== -1 || tk.indexOf("day") !== -1 || tk.indexOf("today") !== -1) && hasWh && tk.indexOf("data") === -1) return { text: dateAnswer() };

    // 7. Knowledge base
    var entry = matchKB(raw);
    if (entry) {
      return { text: pick(entry.answer, ctx), go: entry.go, more: entry.more, topic: entry.id, remind: entry.remind };
    }

    // 8. Fallback, with "did you mean" suggestions when something looks close
    var sugg = suggest(raw);
    var chips = sugg.length ? sugg.concat(["What can you do?"]) : ["How do I hide a message?", "What file types work?", "Is it secure?", "What can you do?"];
    return {
      text: sugg.length
        ? "I'm not sure I understood that. Did you mean one of these?"
        : "I'm not sure about that one. I can help with SecurePixel: hiding and recovering messages, file types and limits, encryption, quality metrics, privacy and responsible use. Try one of these:",
      more: chips
    };
  }

  return {
    DISCLAIMER: DISCLAIMER,
    SECTIONS: SECTIONS,
    redact: redact,
    detectPII: detectPII,
    guard: guard,
    respond: respond,
    tokens: tokens,
    matchKB: matchKB,
    suggest: suggest,
    KB: KB
  };
});