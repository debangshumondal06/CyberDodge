(() => {
  "use strict";

  const DB_NAME = "SecurePixelMemberDB";
  const DB_VERSION = 1;
  const STORE_NAME = "members";
  const MEMBERS_LS_KEY = "sp_members_registry_v1";
  const SESSION_KEY = "sp_auth_session_v1";
  const WINDOW_NAME_PREFIX = "sp_auth_session::";

  const config = Object.assign(
    {
      logoSrc: "./assets/securepixel-logo.jpeg",
      redirectOnSuccess: "./index.html",
      minPasswordLength: 8,
      loginEndpoint: "",
      registerEndpoint: "",
      onAuthenticate: null,
      onRegister: null,
    },
    window.SECUREPIXEL_AUTH_CONFIG || {}
  );

  // DOM refs
  const brandLogo = document.getElementById("brandLogo");
  const brandLogoFallback = document.getElementById("brandLogoFallback");
  const authCard = document.getElementById("authCard");
  const memberCountReadout = document.getElementById("memberCountReadout");
  const memberSyncReadout = document.getElementById("memberSyncReadout");
  const vaultStorageNote = document.getElementById("vaultStorageNote");

  const cardKicker = document.getElementById("cardKicker");
  const cardTitle = document.getElementById("cardTitle");
  const cardSubtitle = document.getElementById("cardSubtitle");

  const modeSwitch = document.querySelector(".sp-mode-switch");
  const tabExisting = document.getElementById("tabExisting");
  const tabNew = document.getElementById("tabNew");
  const panelExisting = document.getElementById("panelExisting");
  const panelNew = document.getElementById("panelNew");
  const switchToNewLink = document.getElementById("switchToNewLink");
  const switchToExistingLink = document.getElementById("switchToExistingLink");

  const formStatus = document.getElementById("formStatus");
  const formStatusText = document.getElementById("formStatusText");

  // Existing Member refs
  const savedProfilesWrap = document.getElementById("savedProfilesWrap");
  const savedProfilesList = document.getElementById("savedProfilesList");
  const loginForm = document.getElementById("loginForm");
  const loginUserId = document.getElementById("loginUserId");
  const loginIdBadge = document.getElementById("loginIdBadge");
  const loginUserIdHelp = document.getElementById("loginUserIdHelp");
  const loginUserIdError = document.getElementById("loginUserIdError");
  const loginPassword = document.getElementById("loginPassword");
  const loginPasswordError = document.getElementById("loginPasswordError");
  const loginRemember = document.getElementById("loginRemember");
  const loginSubmitBtn = document.getElementById("loginSubmitBtn");

  // New Member refs
  const registerForm = document.getElementById("registerForm");
  const regUserId = document.getElementById("regUserId");
  const regUserIdError = document.getElementById("regUserIdError");
  const copyIdBtn = document.getElementById("copyIdBtn");
  const regenIdBtn = document.getElementById("regenIdBtn");
  const regName = document.getElementById("regName");
  const regPassword = document.getElementById("regPassword");
  const regPasswordError = document.getElementById("regPasswordError");
  const pwStrengthBar = document.getElementById("pwStrengthBar");
  const pwStrengthLabel = document.getElementById("pwStrengthLabel");
  const regConfirm = document.getElementById("regConfirm");
  const regConfirmError = document.getElementById("regConfirmError");
  const pwMatchBadge = document.getElementById("pwMatchBadge");
  const regRemember = document.getElementById("regRemember");
  const registerSubmitBtn = document.getElementById("registerSubmitBtn");

  // Overlay refs
  const unlockOverlay = document.getElementById("unlockOverlay");
  const unlockTitle = document.getElementById("unlockTitle");
  const unlockMemberId = document.getElementById("unlockMemberId");
  const unlockSub = document.getElementById("unlockSub");

  let activeMode = "existing";
  let isSubmitting = false;
  let cachedMembers = [];
  let serverOnline = false;
  let activeApiBase = "";
  let syncRetryTimer = null;
  let syncProbePromise = null;

  /* ------------------------------------------------------------------------
     Shared Backend API Origin Resolution (works on Render, FastAPI,
     Live Server, LAN IPs on mobile, file://, and runtime-config.js)
     ------------------------------------------------------------------------ */
  function isPrivateOrLocalHost(host) {
    return (
      host === "127.0.0.1" ||
      host === "localhost" ||
      host === "0.0.0.0" ||
      /^192\.168\.\d+\.\d+$/.test(host) ||
      /^10\.\d+\.\d+\.\d+$/.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+$/.test(host) ||
      host.endsWith(".local")
    );
  }

  function resolveApiCandidates() {
    const runtime = window.__SECUREPIXEL_CONFIG__ || {};
    if (typeof runtime.apiBaseUrl === "string" && runtime.apiBaseUrl.trim()) {
      return [runtime.apiBaseUrl.trim().replace(/\/+$/, "")];
    }
    if (typeof window.SECUREPIXEL_API_URL === "string" && window.SECUREPIXEL_API_URL.trim()) {
      return [window.SECUREPIXEL_API_URL.trim().replace(/\/+$/, "")];
    }
    try {
      const q = new URLSearchParams(window.location.search).get("api");
      if (q && /^https?:\/\//i.test(q.trim())) {
        return [q.trim().replace(/\/+$/, "")];
      }
    } catch { /* ignore */ }
    if (window.location.protocol === "file:") {
      return ["http://127.0.0.1:8000", "http://localhost:8000"];
    }
    const host = window.location.hostname || "127.0.0.1";
    const port = window.location.port;
    const isBackendPort = port === "8000" || port === "8001";
    if (isPrivateOrLocalHost(host) && port && !isBackendPort) {
      const primaryHost = host === "0.0.0.0" ? "127.0.0.1" : host;
      const list = [`http://${primaryHost}:8000`];
      if (host === "localhost") list.push("http://127.0.0.1:8000");
      else if (host === "127.0.0.1") list.push("http://localhost:8000");
      list.push("");
      return list;
    }
    return [""];
  }

  async function apiFetch(path, options = {}, timeoutMs = 15000) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const url = `${activeApiBase}${path}`;
      const fetchOpts = Object.assign({ cache: "no-store" }, options, { signal: controller.signal });
      const resp = await fetch(url, fetchOpts);
      let data = null;
      try { data = await resp.json(); } catch { data = null; }
      return { ok: resp.ok, status: resp.status, data };
    } finally {
      window.clearTimeout(timer);
    }
  }

  function updateSyncUI(online) {
    serverOnline = Boolean(online);
    if (serverOnline && syncRetryTimer) {
      window.clearInterval(syncRetryTimer);
      syncRetryTimer = null;
    }
    if (memberSyncReadout) {
      memberSyncReadout.textContent = serverOnline ? "Synced · All Devices" : "Reconnecting · Retry";
      memberSyncReadout.style.color = serverOnline ? "var(--sp-success)" : "var(--sp-warning)";
      memberSyncReadout.style.cursor = "pointer";
      memberSyncReadout.setAttribute("role", "button");
      memberSyncReadout.setAttribute("tabindex", "0");
      memberSyncReadout.title = serverOnline
        ? "Connected to shared server database — click to refresh saved Member IDs"
        : "Server database unreachable (may be waking up) — click to retry now";
    }
    if (vaultStorageNote) {
      vaultStorageNote.innerHTML = serverOnline
        ? "Salted <code>scrypt</code> credentials synced across all devices via the SecurePixel server DB."
        : "Server DB unreachable or waking up — retrying automatically. Local accounts stay on this device until synced.";
    }
  }

  function scheduleSyncRetry() {
    if (syncRetryTimer) return;
    syncRetryTimer = window.setInterval(async () => {
      if (document.hidden || isSubmitting) return;
      if (serverOnline) {
        window.clearInterval(syncRetryTimer);
        syncRetryTimer = null;
        return;
      }
      const members = await loadMergedMembers();
      renderSavedProfiles(members);
      if (serverOnline && syncRetryTimer) {
        window.clearInterval(syncRetryTimer);
        syncRetryTimer = null;
      }
    }, 4000);
  }

  async function probeServerMembers() {
    if (syncProbePromise) return syncProbePromise;
    syncProbePromise = (async () => {
      try {
        const candidates = resolveApiCandidates();
        for (const base of candidates) {
          activeApiBase = base;
          try {
            const ts = Date.now();
            const res = await apiFetch(`/api/auth/members?_t=${ts}`, { method: "GET" }, 15000);
            if (res.ok && res.data && Array.isArray(res.data.members)) {
              updateSyncUI(true);
              return res.data.members;
            }
          } catch {
            // try next candidate
          }
        }
        updateSyncUI(false);
        scheduleSyncRetry();
        return null;
      } finally {
        syncProbePromise = null;
      }
    })();
    return syncProbePromise;
  }

  async function refreshSavedMembers() {
    if (isSubmitting) return;
    if (memberSyncReadout && !syncProbePromise) {
      memberSyncReadout.textContent = "Syncing…";
    }
    const members = await loadMergedMembers();
    renderSavedProfiles(members);
  }

  async function loadMergedMembers() {
    const localMembers = await getAllLocalMembers();
    const serverMembers = await probeServerMembers();
    const map = new Map();
    for (const m of localMembers) {
      if (m && m.memberId) map.set(m.memberId.toUpperCase(), Object.assign({}, m, { source: "local" }));
    }
    if (Array.isArray(serverMembers)) {
      for (const m of serverMembers) {
        if (m && m.memberId) {
          const id = m.memberId.toUpperCase();
          const prev = map.get(id) || {};
          map.set(id, Object.assign({}, prev, m, { memberId: id, source: "server" }));
        }
      }
    }
    const list = Array.from(map.values()).sort(
      (a, b) => new Date(b.lastLoginAt || b.createdAt || 0) - new Date(a.lastLoginAt || a.createdAt || 0)
    );
    cachedMembers = list;
    return list;
  }

  /* ------------------------------------------------------------------------
     Logo Handling (Exact Bold 3D SP Emblem)
     ------------------------------------------------------------------------ */
  function initLogo() {
    if (!brandLogo) return;
    brandLogo.addEventListener("error", () => {
      brandLogo.hidden = true;
      if (brandLogoFallback) brandLogoFallback.hidden = false;
    });
    if (config.logoSrc) brandLogo.src = config.logoSrc;
  }

  /* ------------------------------------------------------------------------
     Live Dual Clock (UTC + Automatic Local Country Time)
     ------------------------------------------------------------------------ */
  function initLoginClock() {
    const utcEl = document.getElementById("loginClockUtc");
    const localEl = document.getElementById("loginClockLocal");
    const tzEl = document.getElementById("loginClockLocalTz");
    if (!utcEl || !localEl || !tzEl) return;

    const tz = (() => {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      } catch {
        return "UTC";
      }
    })();

    function getAbbr(date) {
      if (tz === "Asia/Kolkata" || tz === "Asia/Calcutta") return "IST";
      let offset = "UTC";
      try {
        const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "shortOffset" }).formatToParts(date);
        const found = parts.find((p) => p.type === "timeZoneName");
        if (found) offset = found.value.replace(/^GMT/, "UTC");
      } catch { /* ignore */ }
      if (/^Europe\/(Paris|Berlin|Madrid|Rome|Amsterdam|Zurich|Brussels|Vienna)$/.test(tz)) {
        return offset === "UTC+2" ? "CEST" : "CET";
      }
      if (tz === "Europe/London") return offset === "UTC+1" ? "BST" : "GMT";
      try {
        const s = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" })
          .formatToParts(date)
          .find((p) => p.type === "timeZoneName")?.value;
        if (s && !/^(GMT|UTC)[+-]/.test(s)) return s.toUpperCase();
      } catch { /* ignore */ }
      return (tz.split("/").pop() || "LOC").slice(0, 4).toUpperCase();
    }

    function fmt(date, zone) {
      return new Intl.DateTimeFormat("en-GB", {
        timeZone: zone,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(date);
    }

    function tick() {
      const now = new Date();
      utcEl.textContent = fmt(now, "UTC");
      localEl.textContent = fmt(now, tz);
      tzEl.textContent = getAbbr(now);
    }

    tick();
    window.setInterval(tick, 1000);
  }

  /* ------------------------------------------------------------------------
     Subtle Optical Aluminum / Pixel Canvas
     ------------------------------------------------------------------------ */
  function initOpticalCanvas() {
    const canvas = document.getElementById("spOpticalCanvas");
    if (!canvas) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const cols = 18;
    const rows = 14;
    const nodes = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if ((r * 7 + c * 11) % 9 === 0) {
          nodes.push({
            c,
            r,
            phase: (r * 0.6 + c * 0.4) % (Math.PI * 2),
            speed: 0.45 + ((r + c) % 4) * 0.14,
            tone: (r + c) % 3 === 0 ? "brass" : (r + c) % 2 === 0 ? "emerald" : "silver",
          });
        }
      }
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function draw(now) {
      const rect = canvas.getBoundingClientRect();
      const cw = rect.width / cols;
      const ch = rect.height / rows;
      const t = now * 0.001;
      ctx.clearRect(0, 0, rect.width, rect.height);
      for (const n of nodes) {
        const alpha = 0.05 + ((Math.sin(t * n.speed + n.phase) + 1) * 0.5) * 0.24;
        if (n.tone === "brass") ctx.fillStyle = `rgba(227, 199, 112, ${alpha.toFixed(3)})`;
        else if (n.tone === "emerald") ctx.fillStyle = `rgba(52, 168, 108, ${alpha.toFixed(3)})`;
        else ctx.fillStyle = `rgba(228, 232, 224, ${(alpha * 0.65).toFixed(3)})`;
        ctx.fillRect(Math.floor(n.c * cw) + 3, Math.floor(n.r * ch) + 3, Math.max(3, Math.floor(cw) - 8), Math.max(3, Math.floor(ch) - 8));
      }
      window.requestAnimationFrame(draw);
    }

    resize();
    window.addEventListener("resize", resize, { passive: true });
    window.requestAnimationFrame(draw);
  }

  /* ------------------------------------------------------------------------
     Salted SHA-256 Hashing (Web Crypto API + Pure-JS Fallback for file://)
     ------------------------------------------------------------------------ */
  function randomHex(byteLen = 16) {
    const arr = new Uint8Array(byteLen);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < byteLen; i += 1) arr[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
  }

  function sha256Fallback(ascii) {
    const rightRotate = (value, amount) => (value >>> amount) | (value << (32 - amount));
    const mathPow = Math.pow;
    const maxWord = mathPow(2, 32);
    let result = "";
    const words = [];
    const asciiBitLength = ascii.length * 8;
    const hash = [];
    const k = [];
    let primeCounter = 0;
    const isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate += 1) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
        primeCounter += 1;
      }
    }
    ascii += "\x80";
    while ((ascii.length % 64) - 56) ascii += "\x00";
    for (let i = 0; i < ascii.length; i += 1) {
      const j = ascii.charCodeAt(i);
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;
    for (let j = 0; j < words.length;) {
      const w = words.slice(j, (j += 16));
      const oldHash = hash.slice(0);
      for (let i = 0; i < 64; i += 1) {
        const w15 = w[i - 15];
        const w2 = w[i - 2];
        const a = hash[0];
        const e = hash[4];
        const temp1 =
          hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          (w[i] =
            i < 16
              ? w[i]
              : (w[i - 16] +
                  (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                  w[i - 7] +
                  (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
                0);
        const temp2 =
          (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash.unshift((temp1 + temp2) | 0);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }
      for (let i = 0; i < 8; i += 1) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (let i = 0; i < 8; i += 1) {
      for (let j = 3; j >= 0; j -= 1) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? "0" : "") + b.toString(16);
      }
    }
    return result;
  }

  async function hashPassword(password, salt) {
    const input = `${salt}::${password}::securepixel_v1`;
    if (window.crypto && window.crypto.subtle) {
      try {
        const encoded = new TextEncoder().encode(input);
        const digest = await window.crypto.subtle.digest("SHA-256", encoded);
        return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
      } catch { /* fall through */ }
    }
    return sha256Fallback(unescape(encodeURIComponent(input)));
  }

  /* ------------------------------------------------------------------------
     Persistent Vault Database (IndexedDB + localStorage Mirror)
     Stores ONLY salted password hashes — never plaintext passwords.
     ------------------------------------------------------------------------ */
  function openMemberDB() {
    return new Promise((resolve) => {
      if (!("indexedDB" in window)) {
        resolve(null);
        return;
      }
      try {
        const req = window.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (event) => {
          const db = event.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: "memberId" });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  function readLocalMirror() {
    try {
      const raw = window.localStorage.getItem(MEMBERS_LS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeLocalMirror(members) {
    try {
      window.localStorage.setItem(MEMBERS_LS_KEY, JSON.stringify(members));
    } catch { /* ignore */ }
  }

  async function getAllLocalMembers() {
    const map = new Map();
    for (const m of readLocalMirror()) {
      if (m && m.memberId) map.set(m.memberId.toUpperCase(), m);
    }
    const db = await openMemberDB();
    if (db) {
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, "readonly");
          const req = tx.objectStore(STORE_NAME).getAll();
          req.onsuccess = () => {
            for (const m of req.result || []) {
              if (m && m.memberId) map.set(m.memberId.toUpperCase(), m);
            }
            resolve();
          };
          req.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
      db.close();
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.lastLoginAt || b.createdAt || 0) - new Date(a.lastLoginAt || a.createdAt || 0)
    );
  }

  async function saveLocalMemberRecord(record) {
    const normalized = Object.assign({}, record, { memberId: record.memberId.toUpperCase() });
    const db = await openMemberDB();
    if (db) {
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, "readwrite");
          tx.objectStore(STORE_NAME).put(normalized);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
      db.close();
    }
    const existing = readLocalMirror().filter((m) => (m.memberId || "").toUpperCase() !== normalized.memberId);
    existing.unshift(normalized);
    writeLocalMirror(existing);
    return normalized;
  }

  /* ------------------------------------------------------------------------
     Session Writer (Works seamlessly on HTTP & file:// cross-directory nav!)
     NEVER stores passwords — only { memberId, displayName, isNew, ts }.
     ------------------------------------------------------------------------ */
  function writeAuthSession({ memberId, displayName, isNew, remember }) {
    const payload = JSON.stringify({
      memberId: memberId.toUpperCase(),
      displayName: displayName || memberId.toUpperCase(),
      isNew: Boolean(isNew),
      ts: Date.now(),
    });
    try {
      window.sessionStorage.setItem(SESSION_KEY, payload);
      if (remember) window.localStorage.setItem(SESSION_KEY, payload);
      else window.localStorage.removeItem(SESSION_KEY);
    } catch { /* ignore */ }
    // Reliable same-tab cross-folder bridge for strict file:// browsers (non-secret only)
    try {
      window.name = WINDOW_NAME_PREFIX + payload;
    } catch { /* ignore */ }
  }

  function clearAuthSession() {
    try {
      window.sessionStorage.removeItem(SESSION_KEY);
      window.localStorage.removeItem(SESSION_KEY);
    } catch { /* ignore */ }
    try {
      if (typeof window.name === "string" && window.name.startsWith(WINDOW_NAME_PREFIX)) {
        window.name = "";
      }
    } catch { /* ignore */ }
  }

  /* ------------------------------------------------------------------------
     Member ID Generator & Helpers
     ------------------------------------------------------------------------ */
  function normalizeId(raw) {
    return String(raw || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  }

  function generateMemberId(existingIds = []) {
    const taken = new Set(existingIds.map((id) => id.toUpperCase()));
    for (let i = 0; i < 40; i += 1) {
      const num = Math.floor(10000 + Math.random() * 89999);
      const candidate = `SP-${num}`;
      if (!taken.has(candidate)) return candidate;
    }
    return `SP-${Date.now().toString().slice(-6)}`;
  }

  function setBanner(type, message) {
    if (!message) {
      formStatus.hidden = true;
      formStatus.className = "sp-banner";
      formStatusText.textContent = "";
      return;
    }
    formStatus.className = `sp-banner sp-banner--${type}`;
    formStatusText.textContent = message;
    formStatus.hidden = false;
  }

  function setFieldError(input, wrap, errorEl, msg) {
    if (msg) {
      if (wrap) wrap.classList.add("is-invalid");
      input.setAttribute("aria-invalid", "true");
      errorEl.textContent = msg;
      errorEl.hidden = false;
    } else {
      if (wrap) wrap.classList.remove("is-invalid");
      input.removeAttribute("aria-invalid");
      errorEl.textContent = "";
      errorEl.hidden = true;
    }
  }

  function shakeCard() {
    authCard.classList.remove("is-shaking");
    void authCard.offsetWidth;
    authCard.classList.add("is-shaking");
  }

  function setButtonLoading(btn, loading, idleLabel, busyLabel) {
    btn.disabled = loading;
    btn.setAttribute("aria-busy", String(loading));
    const spinner = btn.querySelector(".sp-btn-spinner");
    const arrow = btn.querySelector(".sp-btn-arrow");
    const label = btn.querySelector(".sp-btn-label");
    if (spinner) spinner.hidden = !loading;
    if (arrow) arrow.hidden = loading;
    if (label) label.textContent = loading ? busyLabel : idleLabel;
  }

  function launchUnlockRedirect({ memberId, displayName, isNew }) {
    unlockMemberId.textContent = memberId;
    unlockTitle.textContent = isNew ? "Member ID Registered" : `Welcome back${displayName && displayName !== memberId ? ", " + displayName.split(" ")[0] : ""}`;
    unlockSub.textContent = isNew
      ? "Saved to vault database · Signing you in automatically…"
      : "Identity verified · Entering SecurePixel workspace…";
    unlockOverlay.hidden = false;

    window.setTimeout(() => {
      window.location.assign(config.redirectOnSuccess || "./index.html");
    }, 1250);
  }

  /* ------------------------------------------------------------------------
     Mode Switcher (Existing Member | New Member)
     ------------------------------------------------------------------------ */
  function setMode(mode, shouldFocus = true) {
    activeMode = mode === "new" ? "new" : "existing";
    modeSwitch.dataset.activeMode = activeMode;
    setBanner("", "");

    const isNew = activeMode === "new";
    tabExisting.classList.toggle("is-active", !isNew);
    tabExisting.setAttribute("aria-selected", String(!isNew));
    tabNew.classList.toggle("is-active", isNew);
    tabNew.setAttribute("aria-selected", String(isNew));

    panelExisting.hidden = isNew;
    panelNew.hidden = !isNew;

    if (isNew) {
      cardKicker.textContent = "New Member Registration";
      cardTitle.textContent = "Create Your Vault ID";
      cardSubtitle.textContent = "Register a new Member ID — saved to the database with automatic sign-in.";
      if (!regUserId.value.trim()) {
        regUserId.value = generateMemberId(cachedMembers.map((m) => m.memberId));
      }
      if (shouldFocus) window.requestAnimationFrame(() => regPassword.focus());
    } else {
      cardKicker.textContent = "Member Verification";
      cardTitle.textContent = "Sign In to SecurePixel";
      cardSubtitle.textContent = "Authenticate with your saved Member ID and password.";
      if (shouldFocus) {
        window.requestAnimationFrame(() => {
          if (loginUserId.value.trim()) loginPassword.focus();
          else loginUserId.focus();
        });
      }
    }
  }

  tabExisting.addEventListener("click", () => setMode("existing"));
  tabNew.addEventListener("click", () => setMode("new"));
  switchToNewLink.addEventListener("click", () => setMode("new"));
  switchToExistingLink.addEventListener("click", () => setMode("existing"));

  /* ------------------------------------------------------------------------
     Hydrate Saved Profiles from Database
     ------------------------------------------------------------------------ */
  function renderSavedProfiles(members) {
    const serverCount = members.filter((m) => m.source === "server").length;
    const localOnlyCount = members.filter((m) => m.source === "local").length;

    if (memberCountReadout) {
      memberCountReadout.textContent = `${members.length} ${members.length === 1 ? "Member" : "Saved"}`;
    }

    savedProfilesList.innerHTML = "";
    if (!members.length) {
      savedProfilesWrap.hidden = true;
      loginIdBadge.hidden = true;
      loginUserIdHelp.textContent = serverOnline
        ? "No Member IDs registered on the server yet. Register under New Member — it will work on every laptop & phone."
        : "Connecting to shared server database… If this stays offline, start the backend or check apiBaseUrl.";
      loginUserIdHelp.hidden = false;
      return;
    }

    savedProfilesWrap.hidden = false;
    if (serverOnline && localOnlyCount > 0) {
      loginUserIdHelp.textContent = `${localOnlyCount} ID${localOnlyCount === 1 ? " is" : "s are"} saved only on this device (not yet on mobile). Sign in with ${localOnlyCount === 1 ? "its" : "their"} password once to sync to all devices.`;
      loginUserIdHelp.hidden = false;
    } else if (!serverOnline && serverCount === 0) {
      loginUserIdHelp.textContent = "Showing local-only IDs on this device. Start the server DB to sync across mobile devices.";
      loginUserIdHelp.hidden = false;
    } else {
      loginUserIdHelp.hidden = true;
    }

    members.slice(0, 6).forEach((member) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sp-profile-chip";
      btn.innerHTML = `<span class="sp-profile-dot" aria-hidden="true"></span><span>${member.memberId}</span>`;
      btn.title = member.displayName && member.displayName !== member.memberId
        ? `${member.displayName} (${member.memberId})`
        : member.memberId;
      btn.addEventListener("click", () => {
        loginUserId.value = member.memberId;
        savedProfilesList.querySelectorAll(".sp-profile-chip").forEach((c) => c.classList.remove("is-selected"));
        btn.classList.add("is-selected");
        checkRecognizedId();
        loginPassword.focus();
      });
      savedProfilesList.appendChild(btn);
    });

    // Pre-fill most recent member ID automatically
    if (!loginUserId.value.trim()) {
      loginUserId.value = members[0].memberId;
      const firstChip = savedProfilesList.querySelector(".sp-profile-chip");
      if (firstChip) firstChip.classList.add("is-selected");
    }
    checkRecognizedId();
  }

  function checkRecognizedId() {
    const id = normalizeId(loginUserId.value);
    const match = cachedMembers.find((m) => m.memberId === id);
    loginIdBadge.hidden = !match;
    if (match) {
      loginIdBadge.textContent = match.displayName && match.displayName !== match.memberId
        ? `Recognized · ${match.displayName.split(" ")[0]}`
        : "Recognized";
    }
  }

  loginUserId.addEventListener("input", () => {
    checkRecognizedId();
    if (loginUserIdError.textContent) {
      setFieldError(loginUserId, loginForm.querySelector('[data-field="loginUserId"]'), loginUserIdError, "");
    }
  });

  loginPassword.addEventListener("input", () => {
    if (loginPasswordError.textContent) {
      setFieldError(loginPassword, loginForm.querySelector('[data-field="loginPassword"]'), loginPasswordError, "");
    }
  });

  /* ------------------------------------------------------------------------
     Password Visibility Toggles (all inputs)
     ------------------------------------------------------------------------ */
  document.querySelectorAll("[data-pw-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-pw-toggle");
      const input = document.getElementById(targetId);
      if (!input) return;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.setAttribute("aria-pressed", String(show));
      btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
      btn.textContent = show ? "Hide" : "Show";
      input.focus();
    });
  });

  /* ------------------------------------------------------------------------
     Member ID Issuer Controls (Copy / Regenerate)
     ------------------------------------------------------------------------ */
  if (regenIdBtn) {
    regenIdBtn.addEventListener("click", () => {
      regUserId.value = generateMemberId(cachedMembers.map((m) => m.memberId));
      setFieldError(regUserId, registerForm.querySelector('[data-field="regUserId"]'), regUserIdError, "");
      regUserId.focus();
    });
  }

  if (copyIdBtn) {
    copyIdBtn.addEventListener("click", async () => {
      const id = normalizeId(regUserId.value);
      if (!id) return;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(id);
        } else {
          const tmp = document.createElement("textarea");
          tmp.value = id;
          document.body.appendChild(tmp);
          tmp.select();
          document.execCommand("copy");
          document.body.removeChild(tmp);
        }
        copyIdBtn.textContent = "Copied";
        window.setTimeout(() => { copyIdBtn.textContent = "Copy"; }, 1400);
      } catch {
        copyIdBtn.textContent = "Select";
        window.setTimeout(() => { copyIdBtn.textContent = "Copy"; }, 1400);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Password Strength Meter & Match Indicator (New Member)
     ------------------------------------------------------------------------ */
  function evaluateStrength(pw) {
    let score = 0;
    if (pw.length >= 8) score += 1;
    if (pw.length >= 12) score += 1;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
    if (/[0-9]/.test(pw)) score += 1;
    if (/[^A-Za-z0-9]/.test(pw)) score += 1;
    return Math.min(4, score);
  }

  function updateStrengthUI() {
    const pw = regPassword.value;
    if (!pw) {
      pwStrengthBar.style.width = "0%";
      pwStrengthLabel.textContent = "Min 8 chars";
      pwStrengthLabel.style.color = "";
      return;
    }
    const level = evaluateStrength(pw);
    const map = [
      { w: "20%", label: "Weak", color: "#f1968c" },
      { w: "40%", label: "Fair", color: "#f1968c" },
      { w: "62%", label: "Good", color: "#ebd07f" },
      { w: "82%", label: "Strong", color: "#86dfb0" },
      { w: "100%", label: "Vault Grade", color: "#34a86c" },
    ];
    const info = map[level];
    pwStrengthBar.style.width = info.w;
    pwStrengthBar.style.backgroundColor = info.color;
    pwStrengthLabel.textContent = info.label;
    pwStrengthLabel.style.color = info.color;
  }

  function updateMatchUI() {
    const matched = regConfirm.value.length > 0 && regConfirm.value === regPassword.value;
    pwMatchBadge.hidden = !matched;
  }

  regPassword.addEventListener("input", () => {
    updateStrengthUI();
    updateMatchUI();
    if (regPasswordError.textContent) {
      setFieldError(regPassword, registerForm.querySelector('[data-field="regPassword"]'), regPasswordError, "");
    }
  });

  regConfirm.addEventListener("input", () => {
    updateMatchUI();
    if (regConfirmError.textContent) {
      setFieldError(regConfirm, registerForm.querySelector('[data-field="regConfirm"]'), regConfirmError, "");
    }
  });

  /* ------------------------------------------------------------------------
     Existing Member Sign-In Submit
     ------------------------------------------------------------------------ */
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    setBanner("", "");

    const idWrap = loginForm.querySelector('[data-field="loginUserId"]');
    const pwWrap = loginForm.querySelector('[data-field="loginPassword"]');
    const id = normalizeId(loginUserId.value);
    const pw = loginPassword.value;

    let valid = true;
    if (!id) {
      setFieldError(loginUserId, idWrap, loginUserIdError, "Please enter your Member ID.");
      valid = false;
    } else {
      setFieldError(loginUserId, idWrap, loginUserIdError, "");
    }

    if (!pw) {
      setFieldError(loginPassword, pwWrap, loginPasswordError, "Please enter your password.");
      valid = false;
    } else {
      setFieldError(loginPassword, pwWrap, loginPasswordError, "");
    }

    if (!valid) {
      shakeCard();
      return;
    }

    isSubmitting = true;
    setButtonLoading(loginSubmitBtn, true, "Authenticate & Enter", "Verifying…");

    try {
      // Optional custom adapter
      if (typeof config.onAuthenticate === "function") {
        const res = await config.onAuthenticate({ userId: id, password: pw, rememberMe: loginRemember.checked });
        if (!res || !res.ok) throw new Error((res && res.message) || "Invalid Member ID or password.");
        writeAuthSession({ memberId: id, displayName: res.displayName || id, isNew: false, remember: loginRemember.checked });
        launchUnlockRedirect({ memberId: id, displayName: res.displayName || id, isNew: false });
        return;
      }

      // 1. Primary path: authenticate against shared FastAPI server DB (works across ALL devices)
      let triedServer = false;
      try {
        if (!serverOnline) await probeServerMembers();
        if (serverOnline || config.loginEndpoint) {
          triedServer = true;
          const endpoint = config.loginEndpoint || "/api/auth/login";
          const res = await apiFetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId: id, password: pw }),
          });

          if (res.ok && res.data && res.data.member) {
            const m = res.data.member;
            updateSyncUI(true);
            writeAuthSession({
              memberId: m.memberId,
              displayName: m.displayName || m.memberId,
              isNew: false,
              remember: loginRemember.checked,
            });
            setBanner("success", `Verified ${m.memberId}. Opening SecurePixel…`);
            launchUnlockRedirect({
              memberId: m.memberId,
              displayName: m.displayName || m.memberId,
              isNew: false,
            });
            return;
          }

          if (res.status === 401) {
            throw new Error((res.data && res.data.detail) || "Incorrect password for this Member ID. Please try again.");
          }

          // If this ID was registered earlier ONLY on this laptop's IndexedDB, auto-migrate it
          // to the shared server DB once verified with the matching password!
          if (res.status === 404) {
            const localMembers = await getAllLocalMembers();
            const localMatch = localMembers.find((m) => m.memberId === id && m.salt && m.passwordHash);
            if (localMatch) {
              const candidateHash = await hashPassword(pw, localMatch.salt);
              if (candidateHash !== localMatch.passwordHash) {
                throw new Error("Incorrect password for this Member ID. Please try again.");
              }
              if (pw.length >= config.minPasswordLength) {
                const mig = await apiFetch("/api/auth/register", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    userId: localMatch.memberId,
                    displayName: localMatch.displayName || localMatch.memberId,
                    password: pw,
                  }),
                });
                if (mig.ok && mig.data && mig.data.member) {
                  const synced = mig.data.member;
                  writeAuthSession({
                    memberId: synced.memberId,
                    displayName: synced.displayName || synced.memberId,
                    isNew: false,
                    remember: loginRemember.checked,
                  });
                  setBanner("success", `Verified & synced ${synced.memberId} to all devices. Opening SecurePixel…`);
                  launchUnlockRedirect({
                    memberId: synced.memberId,
                    displayName: synced.displayName || synced.memberId,
                    isNew: false,
                  });
                  return;
                }
              }
            }
            throw new Error(
              (res.data && res.data.detail) ||
                `Member ID "${id}" was not found in the vault database. Switch to "New Member" to register it.`
            );
          }

          if (res.status >= 400 && res.status < 500) {
            throw new Error((res.data && (res.data.detail || res.data.message)) || "Authentication failed.");
          }
        }
      } catch (serverErr) {
        if (triedServer && serverErr && serverErr.name !== "AbortError" && !/failed to fetch|network/i.test(serverErr.message || "")) {
          throw serverErr;
        }
        updateSyncUI(false);
      }

      // 2. Fallback only when server API is unreachable (offline mode)
      const localMembers = await getAllLocalMembers();
      const record = localMembers.find((m) => m.memberId === id && m.salt && m.passwordHash);

      if (!record) {
        throw new Error(
          serverOnline
            ? `Member ID "${id}" was not found in the vault database.`
            : `Server API is offline and "${id}" is not saved on this device. Start the backend server to sign in across devices.`
        );
      }

      const candidateHash = await hashPassword(pw, record.salt);
      if (candidateHash !== record.passwordHash) {
        throw new Error("Incorrect password for this Member ID. Please try again.");
      }

      record.lastLoginAt = new Date().toISOString();
      await saveLocalMemberRecord(record);

      writeAuthSession({
        memberId: record.memberId,
        displayName: record.displayName || record.memberId,
        isNew: false,
        remember: loginRemember.checked,
      });

      setBanner("success", `Verified ${record.memberId} (offline mode). Opening SecurePixel…`);
      launchUnlockRedirect({
        memberId: record.memberId,
        displayName: record.displayName || record.memberId,
        isNew: false,
      });
    } catch (err) {
      setBanner("error", err && err.message ? err.message : "Authentication failed.");
      shakeCard();
      isSubmitting = false;
      setButtonLoading(loginSubmitBtn, false, "Authenticate & Enter", "Verifying…");
      loginPassword.focus();
    }
  });

  /* ------------------------------------------------------------------------
     New Member Registration Submit (Auto-ID + Persist + Auto-Login!)
     ------------------------------------------------------------------------ */
  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    setBanner("", "");

    const idWrap = registerForm.querySelector('[data-field="regUserId"]');
    const pwWrap = registerForm.querySelector('[data-field="regPassword"]');
    const cfWrap = registerForm.querySelector('[data-field="regConfirm"]');

    const id = normalizeId(regUserId.value);
    const displayName = regName.value.trim();
    const pw = regPassword.value;
    const confirmPw = regConfirm.value;

    regUserId.value = id;

    let valid = true;
    if (!id || id.length < 4 || id.length > 24) {
      setFieldError(regUserId, idWrap, regUserIdError, "Member ID must be 4–24 letters, digits, hyphens, or underscores.");
      valid = false;
    } else {
      setFieldError(regUserId, idWrap, regUserIdError, "");
    }

    if (pw.length < config.minPasswordLength) {
      setFieldError(regPassword, pwWrap, regPasswordError, `Password must be at least ${config.minPasswordLength} characters.`);
      valid = false;
    } else {
      setFieldError(regPassword, pwWrap, regPasswordError, "");
    }

    if (confirmPw !== pw) {
      setFieldError(regConfirm, cfWrap, regConfirmError, "Passwords do not match.");
      valid = false;
    } else {
      setFieldError(regConfirm, cfWrap, regConfirmError, "");
    }

    if (!valid) {
      shakeCard();
      return;
    }

    isSubmitting = true;
    setButtonLoading(registerSubmitBtn, true, "Register ID & Enter", "Registering…");

    try {
      // 1. Primary path: save into shared FastAPI server DB so ALL devices can see & log in!
      let savedOnServer = false;
      let serverMember = null;
      let triedServer = false;

      try {
        if (!serverOnline) await probeServerMembers();
        if (serverOnline || config.registerEndpoint) {
          triedServer = true;
          const endpoint = config.registerEndpoint || "/api/auth/register";
          const res = await apiFetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId: id, displayName, password: pw }),
          });
          if (res.ok && res.data && res.data.member) {
            savedOnServer = true;
            serverMember = res.data.member;
            updateSyncUI(true);
          } else {
            throw new Error(
              (res.data && (res.data.detail || res.data.message)) ||
                `Could not register Member ID "${id}" (HTTP ${res.status}).`
            );
          }
        }
      } catch (serverErr) {
        if (triedServer && serverErr && serverErr.name !== "AbortError" && !/failed to fetch|network/i.test(serverErr.message || "")) {
          throw serverErr;
        }
        updateSyncUI(false);
      }

      // Check local duplicate only if server was unreachable
      if (!savedOnServer) {
        const localMembers = await getAllLocalMembers();
        if (localMembers.some((m) => m.memberId === id)) {
          throw new Error(`Member ID "${id}" is already registered on this device. Tap "New ID" or sign in under Existing Member.`);
        }
      }

      // Mirror salted SHA-256 backup locally (never plaintext!)
      const salt = randomHex(16);
      const passwordHash = await hashPassword(pw, salt);
      const nowIso = new Date().toISOString();

      await saveLocalMemberRecord({
        memberId: (serverMember && serverMember.memberId) || id,
        displayName: (serverMember && serverMember.displayName) || displayName || id,
        salt,
        passwordHash,
        createdAt: (serverMember && serverMember.createdAt) || nowIso,
        lastLoginAt: (serverMember && serverMember.lastLoginAt) || nowIso,
      });

      const finalId = (serverMember && serverMember.memberId) || id;
      const finalName = (serverMember && serverMember.displayName) || displayName || id;

      // Automatic sign-in right after registration
      writeAuthSession({
        memberId: finalId,
        displayName: finalName,
        isNew: true,
        remember: regRemember.checked,
      });

      setBanner(
        savedOnServer ? "success" : "warning",
        savedOnServer
          ? `Registered ${finalId} on shared server DB — works on all devices! Signing you in…`
          : `API offline: registered ${finalId} on this device only. Signing you in…`
      );
      launchUnlockRedirect({ memberId: finalId, displayName: finalName, isNew: true });
    } catch (err) {
      setBanner("error", err && err.message ? err.message : "Could not register Member ID.");
      shakeCard();
      isSubmitting = false;
      setButtonLoading(registerSubmitBtn, false, "Register ID & Enter", "Registering…");
    }
  });

  /* ------------------------------------------------------------------------
     ULTRA-CINEMATIC BRAND INTRO CONTROLLER
     Fade-in → Live Progress Hairline → Cross-Dissolve Fade-Out → Login Page
     ------------------------------------------------------------------------ */
  const introOverlay = document.getElementById("spIntroOverlay");
  const introVideo = document.getElementById("spIntroVideo");
  const introStartGate = document.getElementById("spIntroStartGate");
  const introFallback = document.getElementById("spIntroFallback");
  const introProgress = document.getElementById("spIntroProgress");
  const introSkipBtn = document.getElementById("spIntroSkipBtn");
  const replayIntroBtn = document.getElementById("replayIntroBtn");

  let introClosing = false;
  let introActive = false;
  let introAwaitingGesture = false;
  let introRafId = null;
  let introFallbackTimer = null;

  function clearIntroSafetyTimer() {
    if (introFallbackTimer) {
      window.clearTimeout(introFallbackTimer);
      introFallbackTimer = null;
    }
  }

  function focusActiveInputAfterIntro() {
    window.setTimeout(() => {
      if (activeMode === "new" && regPassword) regPassword.focus();
      else if (loginUserId && loginUserId.value.trim() && loginPassword) loginPassword.focus();
      else if (loginUserId) loginUserId.focus();
    }, 320);
  }

  function finishIntro(skipInstant = false) {
    if (introClosing) return;
    introClosing = true;
    introActive = false;
    introAwaitingGesture = false;

    if (introRafId) {
      window.cancelAnimationFrame(introRafId);
      introRafId = null;
    }
    clearIntroSafetyTimer();

    if (introStartGate) introStartGate.hidden = true;

    if (skipInstant) {
      document.body.classList.remove("sp-intro-active", "sp-intro-exiting");
      document.body.classList.add("sp-intro-done");
      if (introOverlay) {
        introOverlay.classList.remove("is-playing", "is-dipping", "is-leaving");
        introOverlay.hidden = true;
      }
      if (introVideo) {
        introVideo.pause();
        introVideo.volume = 1;
      }
      focusActiveInputAfterIntro();
      return;
    }

    if (introProgress) introProgress.style.width = "100%";

    // Stage 1: Smooth velvet dip-to-obsidian over the final frame + audio taper (1.15s)
    if (introOverlay) introOverlay.classList.add("is-dipping");

    const fadeStartVol = introVideo ? introVideo.volume : 0;
    const fadeStartTs = performance.now();
    const audioFadeMs = 1050;
    function rampAudioDown(now) {
      if (!introVideo) return;
      const ratio = Math.min(1, (now - fadeStartTs) / audioFadeMs);
      introVideo.volume = Math.max(0, fadeStartVol * (1 - ratio));
      if (ratio < 1 && !introVideo.paused) {
        window.requestAnimationFrame(rampAudioDown);
      }
    }
    if (introVideo && !introVideo.paused && fadeStartVol > 0) {
      window.requestAnimationFrame(rampAudioDown);
    }

    // Stage 2: After dipping fully to obsidian, cross-dissolve smoothly into the Login page (1.45s)
    window.setTimeout(() => {
      if (introVideo) {
        introVideo.pause();
        introVideo.volume = 1;
      }
      document.body.classList.add("sp-intro-exiting");
      if (introOverlay) {
        // Force a style flush so browser always animates opacity 1 -> 0 smoothly
        void introOverlay.offsetWidth;
        introOverlay.classList.add("is-leaving");
      }

      window.setTimeout(() => {
        if (introOverlay) {
          introOverlay.hidden = true;
          introOverlay.classList.remove("is-playing", "is-dipping", "is-leaving");
        }
        document.body.classList.remove("sp-intro-active", "sp-intro-exiting");
        document.body.classList.add("sp-intro-done");
        focusActiveInputAfterIntro();
      }, 1500);
    }, 1180);
  }

  function tickIntroProgress() {
    if (!introActive || introClosing || !introVideo) return;
    const dur = introVideo.duration;
    if (Number.isFinite(dur) && dur > 0) {
      const remaining = dur - introVideo.currentTime;
      const pct = Math.min(100, (introVideo.currentTime / dur) * 100);
      if (introProgress) introProgress.style.width = `${pct.toFixed(2)}%`;

      // Gently taper audio during the final 1.2s while letting the FULL video finish
      if (remaining <= 1.2 && remaining > 0) {
        introVideo.volume = Math.max(0, Math.min(1, remaining / 1.2));
      }

      // Only begin the velvet dip-to-black during the last 0.18s (never cuts video short)
      if (dur > 2 && remaining <= 0.18) {
        finishIntro(false);
        return;
      }
    }
    introRafId = window.requestAnimationFrame(tickIntroProgress);
  }

  function showIntroFallback() {
    if (!introOverlay || introClosing) return;
    introAwaitingGesture = false;
    if (introStartGate) introStartGate.hidden = true;
    if (introVideo) introVideo.hidden = true;
    if (introFallback) introFallback.hidden = false;
    introOverlay.classList.add("is-fallback");
    if (introProgress) {
      introProgress.style.transition = "width 2.3s linear";
      window.requestAnimationFrame(() => { introProgress.style.width = "100%"; });
    }
    clearIntroSafetyTimer();
    introFallbackTimer = window.setTimeout(() => finishIntro(false), 2400);
  }

  function startUnmutedVideo() {
    if (!introVideo || introClosing) return;
    introAwaitingGesture = false;
    if (introStartGate) introStartGate.hidden = true;

    // Always play with full sound enabled (no mute/unmute toggle)
    introVideo.muted = false;
    introVideo.volume = 1;
    introVideo.currentTime = 0;

    const onCanPlay = () => {
      if (!introClosing) {
        window.requestAnimationFrame(() => {
          if (!introClosing) introOverlay.classList.add("is-playing");
        });
      }
    };
    introVideo.addEventListener("playing", onCanPlay, { once: true });

    const playPromise = introVideo.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => {
          onCanPlay();
          if (introRafId) window.cancelAnimationFrame(introRafId);
          introRafId = window.requestAnimationFrame(tickIntroProgress);
          clearIntroSafetyTimer();
          introFallbackTimer = window.setTimeout(() => {
            if (introActive && !introClosing) finishIntro(false);
          }, 16000);
        })
        .catch(() => {
          // Browser policy blocked unmuted autoplay on cold load: wait for a single
          // click/key anywhere so the full intro plays FROM 0:00 WITH SOUND ON.
          introAwaitingGesture = true;
          clearIntroSafetyTimer();
          if (introStartGate) introStartGate.hidden = false;
          if (introOverlay) introOverlay.classList.add("is-fallback");
        });
    } else {
      onCanPlay();
      introRafId = window.requestAnimationFrame(tickIntroProgress);
    }
  }

  function playIntro() {
    if (!introOverlay) return;
    introClosing = false;
    introActive = true;
    introAwaitingGesture = false;

    document.body.classList.remove("sp-intro-done", "sp-intro-exiting");
    document.body.classList.add("sp-intro-active");
    introOverlay.hidden = false;
    introOverlay.classList.remove("is-leaving", "is-dipping", "is-playing", "is-fallback");

    if (introProgress) {
      introProgress.style.transition = "";
      introProgress.style.width = "0%";
    }
    if (introFallback) introFallback.hidden = true;
    if (introStartGate) introStartGate.hidden = true;

    if (introVideo) {
      introVideo.hidden = false;
      introVideo.addEventListener("ended", () => finishIntro(false), { once: true });
      introVideo.addEventListener("error", showIntroFallback, { once: true });
      startUnmutedVideo();
    } else {
      showIntroFallback();
    }
  }

  if (introStartGate) {
    introStartGate.addEventListener("click", () => {
      if (introAwaitingGesture && !introClosing) {
        startUnmutedVideo();
      }
    });
  }

  if (introSkipBtn) {
    introSkipBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      finishIntro(false);
    });
  }

  document.addEventListener("keydown", (event) => {
    if (!introActive || introClosing) return;
    if (introAwaitingGesture && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      startUnmutedVideo();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      finishIntro(false);
    }
  });

  if (replayIntroBtn) {
    replayIntroBtn.addEventListener("click", () => playIntro());
  }

  if (memberSyncReadout) {
    memberSyncReadout.addEventListener("click", () => {
      refreshSavedMembers();
    });
    memberSyncReadout.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        refreshSavedMembers();
      }
    });
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !isSubmitting) {
      refreshSavedMembers();
    }
  });

  window.addEventListener("pageshow", (event) => {
    if (event.persisted && !isSubmitting) {
      refreshSavedMembers();
    }
  });

  /* ------------------------------------------------------------------------
     Bootstrap
     ------------------------------------------------------------------------ */
  async function init() {
    initLogo();
    initLoginClock();
    initOpticalCanvas();

    const params = new URLSearchParams(window.location.search);
    const isLogout = params.get("logout") === "1";
    const skipIntro = params.get("skipIntro") === "1" || isLogout;

    if (isLogout) {
      clearAuthSession();
      setBanner("success", "Signed out cleanly. Select a member profile or register a new ID.");
    }

    const members = await loadMergedMembers();
    renderSavedProfiles(members);
    regUserId.value = generateMemberId(members.map((m) => m.memberId));

    if (params.get("mode") === "register" || members.length === 0) {
      setMode("new", false);
    } else {
      setMode("existing", false);
    }

    if (skipIntro) {
      finishIntro(true);
    } else {
      playIntro();
    }
  }

  init();
})();
