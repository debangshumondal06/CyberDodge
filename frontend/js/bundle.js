/**
 * SecurePixel — Classic (non-module) Runtime Bundle (CV-P03-021)
 * Generated from the modular ES files in frontend/js/ so that opening
 * index.html directly via file:// (double-click) OR via FastAPI HTTP works
 * identically with zero CORS module errors.
 */
(function () {
  "use strict";
  const __spFactories = Object.create(null);
  const __spCache = Object.create(null);

  function __spRequire(id) {
    if (__spCache[id]) return __spCache[id];
    const fn = __spFactories[id];
    if (!fn) throw new Error("SecurePixel bundle missing module: " + id);
    const mod = fn(__spRequire) || {};
    __spCache[id] = mod;
    return mod;
  }

  __spFactories["config.js"] = function (__spRequire) {
    /**
     * SecurePixel — Non-secret UI & Backend API Contract Configuration (CV-P03-021)
     * Mirrors the verified FastAPI backend contract in backend/main.py & schemas.py.
     * Do NOT store secrets, credentials, or user data here.
     */

    const runtimeOverride = typeof window !== "undefined" ? (window.__SECUREPIXEL_CONFIG__ || {}) : {};

    function resolveApiBaseUrl() {
      if (typeof runtimeOverride.apiBaseUrl === "string" && runtimeOverride.apiBaseUrl.trim()) {
        return runtimeOverride.apiBaseUrl.trim().replace(/\/+$/, "");
      }
      if (typeof window !== "undefined") {
        if (typeof window.SECUREPIXEL_API_URL === "string" && window.SECUREPIXEL_API_URL.trim()) {
          return window.SECUREPIXEL_API_URL.trim().replace(/\/+$/, "");
        }
        try {
          const queryApi = new URLSearchParams(window.location.search).get("api");
          if (queryApi && /^https?:\/\//i.test(queryApi.trim())) {
            return queryApi.trim().replace(/\/+$/, "");
          }
        } catch {
          // Ignore malformed query string
        }
        if (window.location.protocol === "file:") {
          return "http://127.0.0.1:8000";
        }
        const host = window.location.hostname || "127.0.0.1";
        const port = window.location.port;
        const isLocalHost = host === "127.0.0.1" || host === "localhost" || host === "0.0.0.0";
        const isBackendPort = port === "8000" || port === "8001";
        if (isLocalHost && port && !isBackendPort) {
          return `http://${host === "0.0.0.0" ? "127.0.0.1" : host}:8000`;
        }
      }
      return "";
    }

    /**
     * Extra API origins probed (in order) when the primary one does not answer.
     * Only used for file:// or local development servers so IPv4/IPv6 loopback
     * differences and reverse-proxied local setups always connect cleanly.
     */
    function resolveApiFallbacks() {
      if (typeof window === "undefined") return [];
      if (typeof runtimeOverride.apiBaseUrl === "string" && runtimeOverride.apiBaseUrl.trim()) return [];
      if (typeof window.SECUREPIXEL_API_URL === "string" && window.SECUREPIXEL_API_URL.trim()) return [];
      if (window.location.protocol === "file:") {
        return ["http://localhost:8000"];
      }
      const host = window.location.hostname || "127.0.0.1";
      const port = window.location.port;
      const isLocalHost = host === "127.0.0.1" || host === "localhost" || host === "0.0.0.0";
      const isBackendPort = port === "8000" || port === "8001";
      if (isLocalHost && port && !isBackendPort) {
        const alt = host === "localhost" ? "http://127.0.0.1:8000" : "http://localhost:8000";
        return [alt, ""];
      }
      return [];
    }

    const APP_CONFIG = Object.freeze({
      projectCode: "CV-P03-021",
      projectName: "SecurePixel",
      prototypeVersion: "1.0.0",
      apiBaseUrl: resolveApiBaseUrl(),
      apiFallbackUrls: Object.freeze(resolveApiFallbacks()),
      requestTimeoutMs: 60_000,
      healthTimeoutMs: 15_000,

      endpoints: Object.freeze({
        health: "/api/health",
        hide: "/api/hide",
        extract: "/api/extract",
        history: "/api/history",
        downloads: "/api/downloads",
      }),

      // Verified backend input constraints (client checks are usability hints only; server is authoritative)
      upload: Object.freeze({
        allowedExtensions: Object.freeze([".png", ".bmp"]),
        allowedMimeTypes: Object.freeze(["image/png", "image/bmp", "image/x-ms-bmp", "image/x-bmp"]),
        acceptAttribute: ".png,.bmp,image/png,image/bmp",
        maxFileSizeBytes: 10 * 1024 * 1024, // 10 MB
        minWidthPx: 8,
        minHeightPx: 8,
      }),

      credentials: Object.freeze({
        required: true,
        minLength: 8,
        algorithmLabel: "AES-256-GCM (scrypt-derived key)",
      }),

      // Verified retention behavior sourced from README.md & backend/main.py
      privacy: Object.freeze({
        plaintextStored: false,
        passwordStored: false,
        stegoOutputSavedOnServer: true,
        stegoOutputLocation: "backend/uploads/",
        metadataHistoryLogged: true,
      }),

      // Dev-only toggle: never enabled by default; never silently replaces backend
      devMockMode: Boolean(runtimeOverride.devMockMode),
    });

    return { APP_CONFIG };

  };

  __spFactories["utils/formatters.js"] = function (__spRequire) {
    /**
     * SecurePixel — Formatting Utilities
     */

    function formatBytes(bytes) {
      const value = Number(bytes);
      if (!Number.isFinite(value) || value < 0) return "—";
      if (value < 1024) return `${Math.round(value)} B`;
      if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
      return `${(value / (1024 * 1024)).toFixed(2)} MB`;
    }

    function formatNumber(value, decimals = 2) {
      const num = Number(value);
      if (!Number.isFinite(num)) return "—";
      return num.toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });
    }

    function formatUtf8ByteLength(text) {
      if (typeof text !== "string") return 0;
      try {
        return new TextEncoder().encode(text).length;
      } catch {
        return text.length;
      }
    }

    function formatTimestamp(isoString) {
      if (!isoString) return "—";
      const date = new Date(isoString);
      if (Number.isNaN(date.getTime())) return "—";
      return date.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    }

    function truncateFilename(name, maxLen = 34) {
      const str = String(name || "");
      if (str.length <= maxLen) return str;
      const extIndex = str.lastIndexOf(".");
      if (extIndex > 0 && str.length - extIndex <= 6) {
        const ext = str.slice(extIndex);
        return `${str.slice(0, maxLen - ext.length - 3)}...${ext}`;
      }
      return `${str.slice(0, maxLen - 3)}...`;
    }

    return { formatBytes, formatNumber, formatUtf8ByteLength, formatTimestamp, truncateFilename };

  };

  __spFactories["utils/cleanup.js"] = function (__spRequire) {
    /**
     * SecurePixel — Cleanup & Memory Hygiene Utilities
     * Revokes temporary object URLs and clears sensitive values from inputs/memory.
     */

    const trackedUrls = new Set();

    function createTrackedObjectUrl(fileOrBlob) {
      const url = URL.createObjectURL(fileOrBlob);
      trackedUrls.add(url);
      return url;
    }

    function revokeTrackedObjectUrl(url) {
      if (!url || typeof url !== "string" || !url.startsWith("blob:")) return;
      if (trackedUrls.has(url)) {
        URL.revokeObjectURL(url);
        trackedUrls.delete(url);
      }
    }

    function revokeAllObjectUrls() {
      trackedUrls.forEach((url) => URL.revokeObjectURL(url));
      trackedUrls.clear();
    }

    function clearInputElement(inputEl) {
      if (!inputEl) return;
      inputEl.value = "";
    }

    return { createTrackedObjectUrl, revokeTrackedObjectUrl, revokeAllObjectUrls, clearInputElement };

  };

  __spFactories["utils/accessibility.js"] = function (__spRequire) {
    /**
     * SecurePixel — Accessibility Helpers
     * Live region announcements, safe reduced-motion check, smooth focus & scroll.
     */

    let politeRegion = null;
    let assertiveRegion = null;

    function initLiveRegions() {
      politeRegion = document.getElementById("live-region-polite");
      assertiveRegion = document.getElementById("live-region-assertive");
    }

    function announce(message, priority = "polite") {
      const target = priority === "assertive" ? assertiveRegion : politeRegion;
      if (!target || !message) return;
      target.textContent = "";
      window.setTimeout(() => {
        target.textContent = message;
      }, 30);
    }

    function prefersReducedMotion() {
      return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }

    function scrollToSection(sectionId, focusTargetSelector = null) {
      const el = document.getElementById(sectionId);
      if (!el) return;
      el.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });

      if (focusTargetSelector) {
        window.setTimeout(() => {
          const target = el.querySelector(focusTargetSelector) || el;
          if (target && typeof target.focus === "function") {
            if (!target.hasAttribute("tabindex") && !/^(INPUT|TEXTAREA|BUTTON|A|SELECT)$/.test(target.tagName)) {
              target.setAttribute("tabindex", "-1");
            }
            target.focus({ preventScroll: true });
          }
        }, prefersReducedMotion() ? 0 : 420);
      }
    }

    function setFieldError(inputEl, errorEl, message) {
      if (!inputEl || !errorEl) return;
      if (message) {
        inputEl.setAttribute("aria-invalid", "true");
        errorEl.textContent = message;
        errorEl.hidden = false;
      } else {
        inputEl.removeAttribute("aria-invalid");
        errorEl.textContent = "";
        errorEl.hidden = true;
      }
    }

    return { initLiveRegions, announce, prefersReducedMotion, scrollToSection, setFieldError };

  };

  __spFactories["utils/validation.js"] = function (__spRequire) {
    /**
     * SecurePixel — Client-Side Usability Validation
     * NOTE: Browser validation is strictly for immediate user feedback.
     * It is NOT a security boundary; the backend validates actual bytes,
     * dimensions, encryption parameters, and capacity authoritatively.
     */

    const { APP_CONFIG } = __spRequire("config.js");
    const { formatBytes } = __spRequire("utils/formatters.js");

    function getExtension(filename) {
      const value = String(filename || "");
      const dotIndex = value.lastIndexOf(".");
      return dotIndex >= 0 ? value.slice(dotIndex).toLowerCase() : "";
    }

    function validateImageFile(file) {
      if (!file) {
        return { valid: false, message: "Please select a PNG or BMP image file." };
      }

      const ext = getExtension(file.name);
      const { allowedExtensions, maxFileSizeBytes } = APP_CONFIG.upload;

      if (ext === ".jpg" || ext === ".jpeg" || file.type === "image/jpeg") {
        return {
          valid: false,
          message: "JPEG files are not supported by this backend because lossy compression damages embedded pixel data. Please select a lossless PNG or BMP image.",
        };
      }

      if (!allowedExtensions.includes(ext)) {
        return {
          valid: false,
          message: `Unsupported file format (${ext || "unknown"}). Only PNG and BMP images are accepted by the backend.`,
        };
      }

      if (file.size <= 0) {
        return { valid: false, message: "The selected file appears to be empty." };
      }

      if (file.size > maxFileSizeBytes) {
        return {
          valid: false,
          message: `File is ${formatBytes(file.size)}, which exceeds the ${formatBytes(maxFileSizeBytes)} limit.`,
        };
      }

      return { valid: true, message: "" };
    }

    function validateImageDimensions(width, height) {
      const { minWidthPx, minHeightPx } = APP_CONFIG.upload;
      if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        return { valid: false, message: "The selected file could not be decoded as a valid image." };
      }
      if (width < minWidthPx || height < minHeightPx) {
        return {
          valid: false,
          message: `Image must be at least ${minWidthPx} × ${minHeightPx} pixels (selected: ${width} × ${height} px).`,
        };
      }
      return { valid: true, message: "" };
    }

    function validateMessage(message) {
      if (typeof message !== "string" || !message.trim()) {
        return { valid: false, message: "Please enter a message to hide before continuing." };
      }
      return { valid: true, message: "" };
    }

    function validatePassword(password) {
      const minLength = APP_CONFIG.credentials.minLength;
      if (typeof password !== "string" || password.length < minLength) {
        return {
          valid: false,
          message: `Password must be at least ${minLength} characters.`,
        };
      }
      return { valid: true, message: "" };
    }

    return { validateImageFile, validateImageDimensions, validateMessage, validatePassword };

  };

  __spFactories["state/store.js"] = function (__spRequire) {
    /**
     * SecurePixel — Ephemeral In-Memory Interface Store
     * Strictly in-memory: never writes messages, passwords, files, or recovered
     * plaintext to localStorage, sessionStorage, URLs, or console logs.
     */

    const initialState = () => ({
      apiStatus: "checking", // "checking" | "online" | "offline"
      activeMode: null, // null | "hide" | "recover"

      hide: {
        step: 1, // 1: Image, 2: Message, 3: Review, 4: Processing
        status: "ready", // "ready" | "uploading" | "processing" | "complete" | "attention"
        file: null,
        previewUrl: null,
        metadata: null, // { name, size, type, width, height }
        message: "",
        password: "",
        isSubmitting: false,
        error: null, // { message, requestId }
        requestId: null,
      },

      recover: {
        status: "ready",
        file: null,
        previewUrl: null,
        metadata: null,
        password: "",
        confirmRevealBeforeSubmit: false,
        isSubmitting: false,
        error: null,
        requestId: null,
      },

      result: {
        type: null, // null | "hide-success" | "recover-success" | "error"
        sourceMode: null, // "hide" | "recover"
        originalPreviewUrl: null,
        stegoDataUri: null,
        stegoFilename: null,
        metrics: null, // server-returned only
        recoveredMessage: null, // cleared immediately on Clear Result
        isMessageRevealed: false,
        error: null,
        timestamp: null,
      },
    });

    const state = initialState();
    const listeners = new Set();

    function getState() {
      return state;
    }

    function subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }

    function notify(slice = "all") {
      listeners.forEach((fn) => fn(state, slice));
    }

    function updateApiStatus(apiStatus) {
      if (state.apiStatus === apiStatus) return;
      state.apiStatus = apiStatus;
      notify("api");
    }

    function setActiveMode(mode) {
      state.activeMode = mode;
      notify("mode");
    }

    function patchHide(patch) {
      Object.assign(state.hide, patch);
      notify("hide");
    }

    function patchRecover(patch) {
      Object.assign(state.recover, patch);
      notify("recover");
    }

    function patchResult(patch) {
      Object.assign(state.result, patch);
      notify("result");
    }

    function hasUnsavedHideInput() {
      return Boolean(state.hide.file || state.hide.message.length > 0 || state.hide.password.length > 0);
    }

    function hasUnsavedRecoverInput() {
      return Boolean(state.recover.file || state.recover.password.length > 0);
    }

    function resetHideSlice() {
      state.hide = initialState().hide;
      notify("hide");
    }

    function resetRecoverSlice() {
      state.recover = initialState().recover;
      notify("recover");
    }

    function clearResultSlice() {
      state.result = initialState().result;
      notify("result");
    }

    return { getState, subscribe, notify, updateApiStatus, setActiveMode, patchHide, patchRecover, patchResult, hasUnsavedHideInput, hasUnsavedRecoverInput, resetHideSlice, resetRecoverSlice, clearResultSlice };

  };

  __spFactories["state/workflow-state.js"] = function (__spRequire) {
    /**
     * SecurePixel — Hide / Recover Workflow Step Definitions & Transitions
     */

    const HIDE_STEPS = Object.freeze([
      { id: 1, key: "image", label: "Image", caption: "Select PNG/BMP" },
      { id: 2, key: "message", label: "Message", caption: "Text & password" },
      { id: 3, key: "review", label: "Review", caption: "Confirm summary" },
      { id: 4, key: "processing", label: "Processing", caption: "Encrypt & embed" },
    ]);

    const RECOVER_STEPS = Object.freeze([
      { id: 1, key: "stego", label: "Stego Image", caption: "Upload PNG/BMP" },
      { id: 2, key: "credential", label: "Credential", caption: "Enter password" },
      { id: 3, key: "processing", label: "Processing", caption: "Extract & decrypt" },
      { id: 4, key: "result", label: "Result", caption: "Reveal safely" },
    ]);

    function computeHideStep({ file, message, password, isSubmitting, hasCompleteResult }) {
      if (isSubmitting || hasCompleteResult) return 4;
      if (!file) return 1;
      if (!message.trim() || password.length < 8) return 2;
      return 3;
    }

    function computeRecoverStep({ file, password, isSubmitting, hasRecoverResult }) {
      if (hasRecoverResult) return 4;
      if (isSubmitting) return 3;
      if (!file) return 1;
      return 2;
    }

    return { computeHideStep, computeRecoverStep, HIDE_STEPS, RECOVER_STEPS };

  };

  __spFactories["mocks/api-fixtures.js"] = function (__spRequire) {
    /**
     * SecurePixel — Development-Only Mock Fixtures
     * STRICTLY FOR UI LAYOUT TESTING WHEN devMockMode IS EXPLICITLY ENABLED.
     * Never used silently in place of the backend API, and never implies working
     * cryptography or real steganography.
     */

    function createMockHideResponse() {
      return Promise.reject(
        new Error(
          "Mock preview mode is disabled for real encryption safety. Run the FastAPI backend to perform AES-256-GCM encryption and OpenCV adaptive-LSB embedding."
        )
      );
    }

    function createMockExtractResponse() {
      return Promise.reject(
        new Error(
          "Mock preview mode is disabled for real decryption safety. Run the FastAPI backend to extract and authenticate hidden payloads."
        )
      );
    }

    return { createMockHideResponse, createMockExtractResponse };

  };

  __spFactories["services/api-client.js"] = function (__spRequire) {
    /**
     * SecurePixel — Centralized HTTP API Client
     * Handles timeout, safe error normalization, empty/malformed responses,
     * and correlation IDs without exposing stack traces or sensitive payloads.
     */

    const { APP_CONFIG } = __spRequire("config.js");

    class ApiError extends Error {
      constructor(message, { status = 0, code = "API_ERROR", requestId = null, isNetwork = false, isTimeout = false } = {}) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.code = code;
        this.requestId = requestId;
        this.isNetwork = isNetwork;
        this.isTimeout = isTimeout;
      }
    }

    let activeApiBase = APP_CONFIG.apiBaseUrl;

    /** Remember which API origin actually answered (set by the health probe). */
    function setActiveApiBase(base) {
      activeApiBase = typeof base === "string" ? base : APP_CONFIG.apiBaseUrl;
    }

    function buildUrl(path) {
      return `${activeApiBase}${path}`;
    }

    function extractRequestId(headers) {
      return headers.get("x-request-id") || headers.get("x-correlation-id") || null;
    }

    function mapStatusToFriendlyMessage(status, detail) {
      if (typeof detail === "string" && detail.trim().length > 0 && detail.length < 400) {
        return detail.trim();
      }
      if (status === 400) return "The server could not process those inputs. Check the file format, size, and password.";
      if (status === 401 || status === 403) return "Authentication failed. Verify your password and try again.";
      if (status === 404) return "The requested resource was not found on the server.";
      if (status === 413) return "The uploaded image exceeds the server size limit.";
      if (status === 502 || status === 503 || status === 504) {
        return "The server is waking up or restarting. Please wait a few seconds and try again.";
      }
      if (status >= 500) return "The processing service encountered an internal error. Please try again.";
      return "The request could not be completed. Please try again.";
    }

    async function apiRequest(path, { method = "GET", body = undefined, headers = {}, timeoutMs = APP_CONFIG.requestTimeoutMs } = {}) {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

      let response;
      try {
        response = await fetch(buildUrl(path), {
          method,
          body,
          headers,
          cache: method === "GET" ? "no-store" : "default",
          signal: controller.signal,
        });
      } catch (err) {
        if (err && err.name === "AbortError") {
          throw new ApiError(
            "The request timed out before the server responded. Processing may still be finishing — wait briefly before retrying to avoid duplicate work.",
            { code: "TIMEOUT", isTimeout: true }
          );
        }
        throw new ApiError(
          "The SecurePixel API is not reachable right now. The interface stays fully usable, but hiding and recovering need the API. Check that the API is running (or that apiBaseUrl in runtime-config.js is correct), then try again.",
          { code: "NETWORK_ERROR", isNetwork: true }
        );
      } finally {
        window.clearTimeout(timeoutId);
      }

      const requestId = extractRequestId(response.headers);
      const contentType = response.headers.get("content-type") || "";
      let payload = null;

      if (contentType.includes("application/json")) {
        try {
          payload = await response.json();
        } catch {
          throw new ApiError("The server returned malformed JSON data.", {
            status: response.status,
            code: "MALFORMED_RESPONSE",
            requestId,
          });
        }
      } else if (response.ok) {
        const text = await response.text();
        if (!text) {
          throw new ApiError("The server returned an empty response.", {
            status: response.status,
            code: "EMPTY_RESPONSE",
            requestId,
          });
        }
        payload = text;
      }

      if (!response.ok) {
        const detail = payload && typeof payload === "object" ? (payload.detail || payload.message) : null;
        throw new ApiError(mapStatusToFriendlyMessage(response.status, detail), {
          status: response.status,
          code: `HTTP_${response.status}`,
          requestId,
        });
      }

      return { data: payload, requestId };
    }

    function getDownloadUrl(filename) {
      const safeName = encodeURIComponent(String(filename || "").split(/[\\/]/).pop());
      return buildUrl(`${APP_CONFIG.endpoints.downloads}/${safeName}`);
    }

    return { apiRequest, getDownloadUrl, setActiveApiBase, ApiError };

  };

  __spFactories["services/download-service.js"] = function (__spRequire) {
    /**
     * SecurePixel — Safe Stego Image Download Service
     * Validates URL safety, triggers lossless PNG download, and falls back gracefully
     * if the server download route fails.
     */

    const { getDownloadUrl } = __spRequire("services/api-client.js");

    function sanitizeFilename(name) {
      const base = String(name || "securepixel_stego.png").split(/[\\/]/).pop();
      const clean = base.replace(/[^a-zA-Z0-9._-]/g, "_");
      return clean.toLowerCase().endsWith(".png") ? clean : `${clean}.png`;
    }

    function isSafeImageDataUri(uri) {
      return typeof uri === "string" && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(uri);
    }

    function triggerAnchorDownload(href, filename) {
      const link = document.createElement("a");
      link.href = href;
      link.download = filename;
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }

    async function downloadStegoImage({ filename, dataUri }) {
      const safeName = sanitizeFilename(filename);

      // Prefer fetching from the safe in-memory data URI first to guarantee zero extra network failure
      if (isSafeImageDataUri(dataUri)) {
        try {
          const response = await fetch(dataUri);
          const blob = await response.blob();
          const blobUrl = URL.createObjectURL(blob);
          try {
            triggerAnchorDownload(blobUrl, safeName);
          } finally {
            window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2_000);
          }
          return { ok: true, filename: safeName };
        } catch {
          // Fall through to server download endpoint
        }
      }

      // Fallback to backend /downloads/{filename} endpoint
      if (filename) {
        const url = getDownloadUrl(safeName);
        const res = await fetch(url, { method: "GET" });
        if (!res.ok) {
          throw new Error("Could not download the stego image from the server. It may have been cleared.");
        }
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        try {
          triggerAnchorDownload(blobUrl, safeName);
        } finally {
          window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2_000);
        }
        return { ok: true, filename: safeName };
      }

      throw new Error("No downloadable stego image is currently available.");
    }

    return { downloadStegoImage };

  };

  __spFactories["services/stego-service.js"] = function (__spRequire) {
    /**
     * SecurePixel — Steganography Domain Service
     * Maps Hide, Extract, Health, and History operations to the verified FastAPI endpoints.
     * No cryptographic or LSB logic is implemented in the browser.
     */

    const { APP_CONFIG } = __spRequire("config.js");
    const { apiRequest, ApiError, setActiveApiBase } = __spRequire("services/api-client.js");
    const { createMockHideResponse, createMockExtractResponse } = __spRequire("mocks/api-fixtures.js");

    async function checkApiHealth() {
      if (APP_CONFIG.devMockMode) {
        return { ok: true, service: "Mock Adapter (Development Only)" };
      }
      // Probe the primary origin first, then any local-dev fallback. A failing or
      // missing API never throws out of here: the caller just shows "Offline".
      const candidates = [APP_CONFIG.apiBaseUrl, ...(APP_CONFIG.apiFallbackUrls || [])];
      for (const base of candidates) {
        setActiveApiBase(base);
        try {
          const { data } = await apiRequest(APP_CONFIG.endpoints.health, {
            method: "GET",
            timeoutMs: APP_CONFIG.healthTimeoutMs,
          });
          if (data && data.status === "ok") {
            return { ok: true, service: data.service || "SecurePixel API" };
          }
        } catch {
          // try the next candidate
        }
      }
      setActiveApiBase(APP_CONFIG.apiBaseUrl);
      return { ok: false, service: "SecurePixel API" };
    }

    async function hideMessageRequest({ coverFile, message, password }) {
      if (APP_CONFIG.devMockMode) {
        return createMockHideResponse();
      }

      const formData = new FormData();
      formData.append("cover_image", coverFile, coverFile.name);
      formData.append("message", message);
      formData.append("password", password);

      const { data, requestId } = await apiRequest(APP_CONFIG.endpoints.hide, {
        method: "POST",
        body: formData,
      });

      if (!data || data.success !== true || !data.image_base64) {
        throw new ApiError("The server response did not include a valid stego image.", {
          code: "INVALID_HIDE_RESPONSE",
          requestId,
        });
      }

      return {
        filename: data.filename || "securepixel_output.png",
        imageBase64: data.image_base64,
        metrics: data.metrics || null,
        requestId,
      };
    }

    async function extractMessageRequest({ stegoFile, password }) {
      if (APP_CONFIG.devMockMode) {
        return createMockExtractResponse();
      }

      const formData = new FormData();
      formData.append("stego_image", stegoFile, stegoFile.name);
      formData.append("password", password);

      const { data, requestId } = await apiRequest(APP_CONFIG.endpoints.extract, {
        method: "POST",
        body: formData,
      });

      if (!data || data.success !== true || typeof data.message !== "string") {
        throw new ApiError("The server response did not include a valid recovered message.", {
          code: "INVALID_EXTRACT_RESPONSE",
          requestId,
        });
      }

      return {
        message: data.message,
        requestId,
      };
    }

    async function fetchProcessingHistory() {
      if (APP_CONFIG.devMockMode) {
        return [];
      }
      const { data } = await apiRequest(APP_CONFIG.endpoints.history, {
        method: "GET",
        timeoutMs: 10_000,
      });
      return Array.isArray(data) ? data : [];
    }

    return { checkApiHealth, hideMessageRequest, extractMessageRequest, fetchProcessingHistory };

  };

  __spFactories["components/navigation.js"] = function (__spRequire) {
    /**
     * SecurePixel — Global Navigation Component
     * Sticky header scroll state, active section tracking, keyboard-operable
     * mobile menu drawer with focus management, and Escape closing.
     */

    const { scrollToSection } = __spRequire("utils/accessibility.js");

    function initNavigation() {
      const header = document.getElementById("site-header");
      const navToggle = document.getElementById("mobile-nav-toggle");
      const drawer = document.getElementById("mobile-nav-drawer");
      const backdrop = document.getElementById("mobile-nav-backdrop");
      const closeBtn = document.getElementById("mobile-nav-close");
      const desktopLinks = Array.from(document.querySelectorAll(".nav-desktop .nav-link"));
      const mobileLinks = Array.from(document.querySelectorAll(".mobile-nav-drawer .mobile-nav-link"));

      let lastFocusedEl = null;

      function updateHeaderScroll() {
        if (!header) return;
        header.classList.toggle("is-scrolled", window.scrollY > 24);
      }

      function openDrawer() {
        if (!drawer || !backdrop || !navToggle) return;
        lastFocusedEl = document.activeElement;
        drawer.hidden = false;
        backdrop.hidden = false;
        navToggle.setAttribute("aria-expanded", "true");
        document.body.style.overflow = "hidden";
        window.requestAnimationFrame(() => closeBtn && closeBtn.focus());
      }

      function closeDrawer(restoreFocus = true) {
        if (!drawer || !backdrop || !navToggle) return;
        drawer.hidden = true;
        backdrop.hidden = true;
        navToggle.setAttribute("aria-expanded", "false");
        document.body.style.overflow = "";
        if (restoreFocus && lastFocusedEl && typeof lastFocusedEl.focus === "function") {
          lastFocusedEl.focus();
        }
      }

      if (navToggle) {
        navToggle.addEventListener("click", () => {
          const isExpanded = navToggle.getAttribute("aria-expanded") === "true";
          if (isExpanded) closeDrawer();
          else openDrawer();
        });
      }

      if (closeBtn) closeBtn.addEventListener("click", () => closeDrawer());
      if (backdrop) backdrop.addEventListener("click", () => closeDrawer());

      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && drawer && !drawer.hidden) {
          closeDrawer();
        }
        // Simple focus trap while drawer is open
        if (event.key === "Tab" && drawer && !drawer.hidden) {
          const focusables = drawer.querySelectorAll("a[href], button:not(:disabled)");
          if (!focusables.length) return;
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      });

      // Close mobile drawer when selecting a nav link
      mobileLinks.forEach((link) => {
        link.addEventListener("click", () => closeDrawer(false));
      });

      // Wire Launch Demo / scroll links
      document.querySelectorAll("[data-scroll-target]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const target = btn.getAttribute("data-scroll-target");
          if (target) {
            closeDrawer(false);
            scrollToSection(target);
          }
        });
      });

      // Active section highlight via IntersectionObserver
      const sections = ["home", "how-it-works", "hide", "recover", "results", "project"]
        .map((id) => document.getElementById(id))
        .filter(Boolean);

      if ("IntersectionObserver" in window && sections.length) {
        const observer = new IntersectionObserver(
          (entries) => {
            const visible = entries
              .filter((e) => e.isIntersecting)
              .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
            if (!visible.length) return;
            const activeId = visible[0].target.id;
            [...desktopLinks, ...mobileLinks].forEach((link) => {
              const href = link.getAttribute("href");
              link.classList.toggle("is-active", href === `#${activeId}`);
            });
          },
          { rootMargin: "-25% 0px -55% 0px", threshold: [0.1, 0.35, 0.6] }
        );
        sections.forEach((sec) => observer.observe(sec));
      }

      window.addEventListener("scroll", updateHeaderScroll, { passive: true });
      updateHeaderScroll();
    }

    return { initNavigation };

  };

  __spFactories["components/dual-clock.js"] = function (__spRequire) {
    /**
     * SecurePixel — Live Dual Clock Component (UTC + Automatic Local Country Time)
     * Pure Intl.DateTimeFormat — zero external API calls, works 100% offline/file://.
     * Automatically detects the visitor's device/country timezone (e.g. India IST,
     * France CET/CEST, Germany CET/CEST, USA EST/EDT, etc.) and updates every second.
     */

    const CITY_COUNTRY_MAP = Object.freeze({
      "Asia/Kolkata": "India",
      "Asia/Calcutta": "India",
      "Europe/Paris": "France",
      "Europe/Berlin": "Germany",
      "Europe/London": "United Kingdom",
      "Europe/Madrid": "Spain",
      "Europe/Rome": "Italy",
      "Europe/Amsterdam": "Netherlands",
      "Europe/Zurich": "Switzerland",
      "America/New_York": "United States",
      "America/Chicago": "United States",
      "America/Denver": "United States",
      "America/Los_Angeles": "United States",
      "America/Toronto": "Canada",
      "America/Sao_Paulo": "Brazil",
      "Asia/Tokyo": "Japan",
      "Asia/Seoul": "South Korea",
      "Asia/Singapore": "Singapore",
      "Asia/Dubai": "UAE",
      "Asia/Shanghai": "China",
      "Asia/Hong_Kong": "Hong Kong",
      "Australia/Sydney": "Australia",
      "Pacific/Auckland": "New Zealand",
    });

    function formatUtcOffset(date, timeZone) {
      try {
        const parts = new Intl.DateTimeFormat("en-US", {
          timeZone,
          timeZoneName: "shortOffset",
        }).formatToParts(date);
        const tzPart = parts.find((p) => p.type === "timeZoneName");
        if (tzPart && tzPart.value) {
          return tzPart.value.replace(/^GMT/, "UTC");
        }
      } catch {
        // Fallback below
      }
      const offsetMin = -date.getTimezoneOffset();
      const sign = offsetMin >= 0 ? "+" : "-";
      const abs = Math.abs(offsetMin);
      const hh = String(Math.floor(abs / 60)).padStart(2, "0");
      const mm = String(abs % 60).padStart(2, "0");
      return `UTC${sign}${hh}:${mm}`;
    }

    function getShortTzLabel(date, timeZone) {
      // Crisp standard abbreviations for common zones where Chromium reports GMT+x
      const offset = formatUtcOffset(date, timeZone);
      if (timeZone === "Asia/Kolkata" || timeZone === "Asia/Calcutta") return "IST";
      if (/^Europe\/(Paris|Berlin|Madrid|Rome|Amsterdam|Zurich|Brussels|Vienna|Warsaw|Prague|Stockholm|Oslo|Copenhagen)$/.test(timeZone)) {
        return offset === "UTC+2" ? "CEST" : "CET";
      }
      if (timeZone === "Europe/London") return offset === "UTC+1" ? "BST" : "GMT";
      if (timeZone === "Asia/Tokyo") return "JST";
      if (timeZone === "Asia/Seoul") return "KST";
      if (timeZone === "Asia/Singapore") return "SGT";
      if (timeZone === "Asia/Dubai") return "GST";
      if (timeZone === "Asia/Shanghai" || timeZone === "Asia/Hong_Kong") return "CST";

      try {
        const parts = new Intl.DateTimeFormat("en-US", {
          timeZone,
          timeZoneName: "short",
        }).formatToParts(date);
        const raw = parts.find((p) => p.type === "timeZoneName")?.value || "";
        if (raw && !/^GMT[+-]/.test(raw) && !/^UTC[+-]/.test(raw)) {
          return raw.toUpperCase();
        }
      } catch {
        // Fall through
      }

      // Extract clean city code fallback from IANA timezone
      const city = String(timeZone || "").split("/").pop() || "LOC";
      return city.replace(/_/g, " ").slice(0, 4).toUpperCase();
    }

    function getRegionLabel(timeZone) {
      if (CITY_COUNTRY_MAP[timeZone]) return CITY_COUNTRY_MAP[timeZone];
      const parts = String(timeZone || "Local").split("/");
      const city = parts[parts.length - 1].replace(/_/g, " ");
      return city || "Local Time";
    }

    function formatTime(date, timeZone) {
      return new Intl.DateTimeFormat("en-GB", {
        timeZone,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(date);
    }

    function formatDate(date, timeZone) {
      return new Intl.DateTimeFormat("en-GB", {
        timeZone,
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(date);
    }

    function initDualClock() {
      const triggerBtn = document.getElementById("clock-popover-trigger");
      const popover = document.getElementById("clock-popover");
      const closeBtn = document.getElementById("clock-popover-close");

      const navUtcTime = document.querySelectorAll("[data-clock-utc-time]");
      const navLocalTime = document.querySelectorAll("[data-clock-local-time]");
      const navLocalLabel = document.querySelectorAll("[data-clock-local-label]");
      const navUtcDate = document.querySelectorAll("[data-clock-utc-date]");
      const navLocalDate = document.querySelectorAll("[data-clock-local-date]");
      const navLocalZone = document.querySelectorAll("[data-clock-local-zone]");
      const navLocalOffset = document.querySelectorAll("[data-clock-local-offset]");
      const navLocalRegion = document.querySelectorAll("[data-clock-local-region]");

      if (!navUtcTime.length && !navLocalTime.length) return;

      const detectedTz = (() => {
        try {
          return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
        } catch {
          return "UTC";
        }
      })();

      const regionName = getRegionLabel(detectedTz);

      function renderTick() {
        const now = new Date();
        const utcStr = formatTime(now, "UTC");
        const localStr = formatTime(now, detectedTz);
        const utcDateStr = formatDate(now, "UTC");
        const localDateStr = formatDate(now, detectedTz);
        const shortTz = getShortTzLabel(now, detectedTz);
        const offsetStr = formatUtcOffset(now, detectedTz);

        navUtcTime.forEach((el) => { el.textContent = utcStr; });
        navLocalTime.forEach((el) => { el.textContent = localStr; });
        navLocalLabel.forEach((el) => { el.textContent = shortTz; });
        navUtcDate.forEach((el) => { el.textContent = utcDateStr; });
        navLocalDate.forEach((el) => { el.textContent = localDateStr; });
        navLocalZone.forEach((el) => { el.textContent = detectedTz; });
        navLocalOffset.forEach((el) => { el.textContent = offsetStr; });
        navLocalRegion.forEach((el) => { el.textContent = regionName; });

        if (triggerBtn) {
          triggerBtn.title = `UTC: ${utcStr} · ${regionName} (${shortTz}, ${offsetStr}): ${localStr} — Click for full telemetry`;
        }
      }

      function setPopoverOpen(isOpen) {
        if (!popover || !triggerBtn) return;
        popover.hidden = !isOpen;
        triggerBtn.setAttribute("aria-expanded", String(isOpen));
      }

      if (triggerBtn && popover) {
        triggerBtn.addEventListener("click", (event) => {
          event.stopPropagation();
          setPopoverOpen(popover.hidden);
        });

        if (closeBtn) {
          closeBtn.addEventListener("click", () => {
            setPopoverOpen(false);
            triggerBtn.focus();
          });
        }

        document.addEventListener("click", (event) => {
          if (!popover.hidden && !popover.contains(event.target) && !triggerBtn.contains(event.target)) {
            setPopoverOpen(false);
          }
        });

        document.addEventListener("keydown", (event) => {
          if (event.key === "Escape" && !popover.hidden) {
            setPopoverOpen(false);
            triggerBtn.focus();
          }
        });
      }

      renderTick();
      // Align updates closely to the top of each second
      const initialDelay = 1000 - (Date.now() % 1000);
      window.setTimeout(() => {
        renderTick();
        window.setInterval(renderTick, 1000);
      }, initialDelay);
    }

    return { initDualClock };

  };

  __spFactories["components/upload-dropzone.js"] = function (__spRequire) {
    /**
     * SecurePixel — Accessible Upload Dropzone Component
     * Supports click-to-browse, drag/drop, keyboard activation, safe local image
     * dimension inspection, and immediate usability error feedback.
     */

    const { validateImageFile, validateImageDimensions } = __spRequire("utils/validation.js");
    const { createTrackedObjectUrl, revokeTrackedObjectUrl } = __spRequire("utils/cleanup.js");

    function inspectImageDimensions(objectUrl) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
        img.onerror = () => reject(new Error("The selected file could not be decoded as a valid image."));
        img.src = objectUrl;
      });
    }

    function initUploadDropzone({ dropzoneEl, inputEl, browseBtn, onFileAccepted, onError }) {
      if (!dropzoneEl || !inputEl) return;

      async function processFile(file) {
        const fileCheck = validateImageFile(file);
        if (!fileCheck.valid) {
          dropzoneEl.classList.add("has-error");
          onError(fileCheck.message);
          inputEl.value = "";
          return;
        }

        const previewUrl = createTrackedObjectUrl(file);
        try {
          const { width, height } = await inspectImageDimensions(previewUrl);
          const dimCheck = validateImageDimensions(width, height);
          if (!dimCheck.valid) {
            revokeTrackedObjectUrl(previewUrl);
            dropzoneEl.classList.add("has-error");
            onError(dimCheck.message);
            inputEl.value = "";
            return;
          }

          dropzoneEl.classList.remove("has-error");
          onFileAccepted({
            file,
            previewUrl,
            metadata: {
              name: file.name,
              size: file.size,
              type: file.type || (file.name.toLowerCase().endsWith(".bmp") ? "image/bmp" : "image/png"),
              width,
              height,
            },
          });
        } catch (err) {
          revokeTrackedObjectUrl(previewUrl);
          dropzoneEl.classList.add("has-error");
          onError(err.message || "Unable to read the selected image.");
          inputEl.value = "";
        }
      }

      dropzoneEl.addEventListener("click", (event) => {
        if (event.target.closest("button")) return;
        inputEl.click();
      });

      if (browseBtn) {
        browseBtn.addEventListener("click", (event) => {
          event.stopPropagation();
          inputEl.click();
        });
      }

      dropzoneEl.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          inputEl.click();
        }
      });

      inputEl.addEventListener("change", () => {
        const file = inputEl.files && inputEl.files[0];
        if (file) processFile(file);
      });

      ["dragenter", "dragover"].forEach((evtName) => {
        dropzoneEl.addEventListener(evtName, (event) => {
          event.preventDefault();
          event.stopPropagation();
          dropzoneEl.classList.add("is-dragover");
        });
      });

      ["dragleave", "drop"].forEach((evtName) => {
        dropzoneEl.addEventListener(evtName, (event) => {
          event.preventDefault();
          event.stopPropagation();
          dropzoneEl.classList.remove("is-dragover");
        });
      });

      dropzoneEl.addEventListener("drop", (event) => {
        const files = event.dataTransfer && event.dataTransfer.files;
        if (files && files.length > 0) {
          processFile(files[0]);
        }
      });
    }

    return { initUploadDropzone };

  };

  __spFactories["components/file-preview.js"] = function (__spRequire) {
    /**
     * SecurePixel — File Preview Card Renderer
     */

    const { formatBytes, truncateFilename } = __spRequire("utils/formatters.js");

    function renderFilePreview({ previewEl, imgEl, nameEl, sizeEl, dimsEl, formatEl }, fileState) {
      if (!previewEl) return;

      if (!fileState || !fileState.previewUrl || !fileState.metadata) {
        previewEl.hidden = true;
        if (imgEl) imgEl.removeAttribute("src");
        return;
      }

      const { name, size, width, height, type } = fileState.metadata;
      if (imgEl) {
        imgEl.src = fileState.previewUrl;
        imgEl.alt = `Preview of selected image ${name} (${width} by ${height} pixels)`;
      }
      if (nameEl) {
        nameEl.textContent = truncateFilename(name, 42);
        nameEl.title = name;
      }
      if (sizeEl) sizeEl.textContent = formatBytes(size);
      if (dimsEl) dimsEl.textContent = `${width} × ${height} px`;
      if (formatEl) {
        const ext = name.includes(".") ? name.split(".").pop().toUpperCase() : (type || "IMG");
        formatEl.textContent = ext;
      }

      previewEl.hidden = false;
    }

    return { renderFilePreview };

  };

  __spFactories["components/stepper.js"] = function (__spRequire) {
    /**
     * SecurePixel — Persistent & Inline Workflow Stepper Renderer
     */

    const { HIDE_STEPS, RECOVER_STEPS } = __spRequire("state/workflow-state.js");

    function renderPersistentStepper({ barEl, modeLabelEl, listEl }, mode, activeStep) {
      if (!barEl || !listEl || !modeLabelEl) return;

      if (!mode) {
        barEl.hidden = true;
        return;
      }

      const steps = mode === "recover" ? RECOVER_STEPS : HIDE_STEPS;
      modeLabelEl.textContent = mode === "recover" ? "Recover Workflow" : "Hide Workflow";

      listEl.innerHTML = "";
      steps.forEach((step) => {
        const li = document.createElement("li");
        li.className = "stepper-item";
        if (step.id < activeStep) li.classList.add("is-complete");
        if (step.id === activeStep) {
          li.classList.add("is-active");
          li.setAttribute("aria-current", "step");
        }

        const dot = document.createElement("span");
        dot.className = "stepper-dot";
        dot.setAttribute("aria-hidden", "true");
        dot.textContent = step.id < activeStep ? "✓" : String(step.id);

        const text = document.createElement("span");
        text.className = "stepper-label-text";
        text.textContent = step.label;

        li.append(dot, text);
        listEl.appendChild(li);
      });

      barEl.hidden = false;
    }

    function renderInlineHideStepper(containerEl, activeStep, isComplete) {
      if (!containerEl) return;
      const items = containerEl.querySelectorAll("[data-hide-step]");
      items.forEach((el) => {
        const stepNum = Number(el.getAttribute("data-hide-step"));
        el.classList.remove("is-active", "is-complete");
        el.removeAttribute("aria-current");

        const numEl = el.querySelector(".hide-step-num");
        if (isComplete || stepNum < activeStep) {
          el.classList.add("is-complete");
          if (numEl) numEl.textContent = "✓";
        } else if (stepNum === activeStep) {
          el.classList.add("is-active");
          el.setAttribute("aria-current", "step");
          if (numEl) numEl.textContent = String(stepNum);
        } else {
          if (numEl) numEl.textContent = String(stepNum);
        }
      });
    }

    return { renderPersistentStepper, renderInlineHideStepper };

  };

  __spFactories["components/password-field.js"] = function (__spRequire) {
    /**
     * SecurePixel — Accessible Password Field Component (Reveal / Hide Toggle)
     */

    function initPasswordField({ inputEl, toggleBtn }) {
      if (!inputEl || !toggleBtn) return;

      toggleBtn.addEventListener("click", () => {
        const isHidden = inputEl.type === "password";
        inputEl.type = isHidden ? "text" : "password";
        toggleBtn.setAttribute("aria-pressed", String(isHidden));
        toggleBtn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
        toggleBtn.textContent = isHidden ? "Hide" : "Show";
      });
    }

    function resetPasswordFieldVisibility(inputEl, toggleBtn) {
      if (inputEl) inputEl.type = "password";
      if (toggleBtn) {
        toggleBtn.setAttribute("aria-pressed", "false");
        toggleBtn.setAttribute("aria-label", "Show password");
        toggleBtn.textContent = "Show";
      }
    }

    return { initPasswordField, resetPasswordFieldVisibility };

  };

  __spFactories["components/image-comparison.js"] = function (__spRequire) {
    /**
     * SecurePixel — Accessible Original vs. Stego Comparison Component
     * Works with pointer drag, touch, keyboard arrows (range input), and provides
     * an explicit Side-by-Side fallback view.
     */

    function initImageComparison({
      sliderBtn,
      sideBySideBtn,
      sliderView,
      sideBySideView,
      stageEl,
      overlayEl,
      dividerEl,
      handleEl,
      rangeInput,
      percentLabel,
    }) {
      if (!stageEl || !overlayEl || !dividerEl || !rangeInput) return { setPercent: () => {}, setMode: () => {} };

      function setPercent(rawPercent) {
        const clamped = Math.max(0, Math.min(100, Number(rawPercent) || 0));
        overlayEl.style.clipPath = `inset(0 ${100 - clamped}% 0 0)`;
        dividerEl.style.left = `${clamped}%`;
        if (handleEl) handleEl.style.left = `${clamped}%`;
        rangeInput.value = String(clamped);
        if (percentLabel) percentLabel.textContent = `${Math.round(clamped)}%`;
      }

      function setMode(mode) {
        const isSide = mode === "side-by-side";
        if (sliderBtn) sliderBtn.setAttribute("aria-pressed", String(!isSide));
        if (sideBySideBtn) sideBySideBtn.setAttribute("aria-pressed", String(isSide));
        if (sliderView) sliderView.hidden = isSide;
        if (sideBySideView) sideBySideView.hidden = !isSide;
      }

      if (sliderBtn) sliderBtn.addEventListener("click", () => setMode("slider"));
      if (sideBySideBtn) sideBySideBtn.addEventListener("click", () => setMode("side-by-side"));

      rangeInput.addEventListener("input", () => {
        setPercent(rangeInput.value);
      });

      // Pointer/touch scrubbing directly on the comparison frame
      let isDragging = false;
      function updateFromClientX(clientX) {
        const rect = stageEl.getBoundingClientRect();
        if (rect.width <= 0) return;
        const pct = ((clientX - rect.left) / rect.width) * 100;
        setPercent(pct);
      }

      stageEl.addEventListener("pointerdown", (event) => {
        isDragging = true;
        if (stageEl.setPointerCapture) {
          stageEl.setPointerCapture(event.pointerId);
        }
        updateFromClientX(event.clientX);
      });

      stageEl.addEventListener("pointermove", (event) => {
        if (!isDragging) return;
        updateFromClientX(event.clientX);
      });

      ["pointerup", "pointercancel"].forEach((evt) => {
        stageEl.addEventListener(evt, () => {
          isDragging = false;
        });
      });

      setPercent(50);
      setMode("slider");

      return { setPercent, setMode };
    }

    return { initImageComparison };

  };

  __spFactories["components/metric-panel.js"] = function (__spRequire) {
    /**
     * SecurePixel — Server-Returned Metrics Panel Renderer
     * Strictly renders ONLY values returned by the backend API. Zero fabricated values.
     */

    const { formatBytes, formatNumber } = __spRequire("utils/formatters.js");

    function createMetricCard({ label, value, unit, interpretation, helpText }) {
      const card = document.createElement("article");
      card.className = "metric-card";

      const labelEl = document.createElement("div");
      labelEl.className = "metric-label";
      labelEl.textContent = label;

      const valueEl = document.createElement("div");
      valueEl.className = "metric-value";
      valueEl.textContent = value;
      if (unit) {
        const unitEl = document.createElement("span");
        unitEl.className = "metric-unit";
        unitEl.textContent = unit;
        valueEl.appendChild(unitEl);
      }

      const interpEl = document.createElement("p");
      interpEl.className = "metric-interpretation";
      interpEl.textContent = interpretation;

      const details = document.createElement("details");
      details.className = "metric-help";
      const summary = document.createElement("summary");
      summary.textContent = "What does this mean?";
      const helpP = document.createElement("p");
      helpP.textContent = helpText;
      details.append(summary, helpP);

      card.append(labelEl, valueEl, interpEl, details);
      return card;
    }

    function renderMetricsPanel(gridEl, metrics) {
      if (!gridEl) return;
      gridEl.innerHTML = "";

      if (!metrics || typeof metrics !== "object") {
        gridEl.hidden = true;
        return;
      }

      const definitions = [];

      if (Number.isFinite(Number(metrics.psnr_db))) {
        const psnr = Number(metrics.psnr_db);
        definitions.push({
          label: "PSNR",
          value: formatNumber(psnr, 2),
          unit: "dB",
          interpretation: psnr >= 45
            ? "Very small pixel-level difference from the cover image."
            : psnr >= 35
              ? "Low visual distortion relative to the cover image."
              : "Measurable distortion present; inspect visually.",
          helpText: "Peak Signal-to-Noise Ratio measures the ratio between maximum pixel signal and embedding error on a logarithmic decibel (dB) scale. Higher values indicate closer fidelity to the cover image.",
        });
      }

      if (Number.isFinite(Number(metrics.ssim))) {
        const ssim = Number(metrics.ssim);
        definitions.push({
          label: "SSIM",
          value: formatNumber(ssim, 5),
          unit: "score",
          interpretation: ssim >= 0.995
            ? "Structural similarity is nearly indistinguishable to the eye."
            : "Compares luminance, contrast, and structure (1.0 is identical).",
          helpText: "Structural Similarity Index ranges up to 1.0, comparing perceived structural fidelity between the original cover and generated stego grayscale representations.",
        });
      }

      if (Number.isFinite(Number(metrics.mse))) {
        const mse = Number(metrics.mse);
        definitions.push({
          label: "MSE",
          value: formatNumber(mse, 5),
          unit: "sq. int.",
          interpretation: mse === 0
            ? "Zero measured mean squared pixel variance."
            : "Average squared pixel intensity difference across channels.",
          helpText: "Mean Squared Error averages the squared intensity difference between corresponding pixels of the original and stego images. Lower values indicate fewer/smaller pixel adjustments.",
        });
      }

      if (Number.isFinite(Number(metrics.capacity_bytes))) {
        definitions.push({
          label: "Estimated Capacity",
          value: formatBytes(metrics.capacity_bytes),
          unit: `(${Number(metrics.capacity_bytes).toLocaleString()} B)`,
          interpretation: "Adaptive raw capacity reported by OpenCV analysis before payload framing.",
          helpText: "Calculated by the backend from per-pixel texture and edge complexity scores (1, 2, or 3 LSBs per complex region). Encrypted framing adds overhead for salt, nonce, tag, and headers.",
        });
      }

      if (Number.isFinite(Number(metrics.original_size_bytes)) && Number.isFinite(Number(metrics.stego_size_bytes))) {
        definitions.push({
          label: "File Sizes",
          value: formatBytes(metrics.stego_size_bytes),
          unit: "stego PNG",
          interpretation: `Original cover uploaded: ${formatBytes(metrics.original_size_bytes)}.`,
          helpText: "Lossless PNG re-encoding can change file size compared to the original PNG or BMP even when visual changes are tiny.",
        });
      }

      if (Number.isFinite(Number(metrics.image_width)) && Number.isFinite(Number(metrics.image_height))) {
        definitions.push({
          label: "Dimensions",
          value: `${metrics.image_width} × ${metrics.image_height}`,
          unit: "px",
          interpretation: "Preserved spatial resolution confirmed by the backend.",
          helpText: "Steganographic embedding preserves exact pixel dimensions. Resizing or cropping a stego image after download can destroy the embedded payload.",
        });
      }

      if (!definitions.length) {
        gridEl.hidden = true;
        return;
      }

      definitions.forEach((def) => gridEl.appendChild(createMetricCard(def)));
      gridEl.hidden = false;
    }

    return { renderMetricsPanel };

  };

  __spFactories["components/toast-and-dialog.js"] = function (__spRequire) {
    /**
     * SecurePixel — Toast Notifications & Accessible Dialog Controller
     */

    const { announce } = __spRequire("utils/accessibility.js");

    function showToast(message, tone = "info", durationMs = 4600) {
      const region = document.getElementById("toast-region");
      if (!region || !message) return;

      const toast = document.createElement("div");
      toast.className = "toast";
      toast.dataset.tone = tone;
      toast.setAttribute("role", tone === "error" ? "alert" : "status");

      const icon = document.createElement("span");
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = tone === "success" ? "✓" : tone === "error" ? "!" : "i";
      icon.style.fontWeight = "700";

      const body = document.createElement("span");
      body.textContent = message;

      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "toast-close";
      closeBtn.setAttribute("aria-label", "Dismiss notification");
      closeBtn.textContent = "×";

      const remove = () => {
        toast.remove();
      };

      closeBtn.addEventListener("click", remove);
      toast.append(icon, body, closeBtn);
      region.appendChild(toast);

      announce(message, tone === "error" ? "assertive" : "polite");

      if (durationMs > 0) {
        window.setTimeout(remove, durationMs);
      }
    }

    function initPrivacyDialog() {
      const dialog = document.getElementById("privacy-dialog");
      if (!dialog) return;

      const openers = document.querySelectorAll("[data-open-privacy]");
      const closers = dialog.querySelectorAll("[data-close-dialog]");

      openers.forEach((btn) => {
        btn.addEventListener("click", () => {
          if (typeof dialog.showModal === "function") {
            dialog.showModal();
          } else {
            dialog.setAttribute("open", "");
          }
        });
      });

      closers.forEach((btn) => {
        btn.addEventListener("click", () => {
          if (typeof dialog.close === "function") {
            dialog.close();
          } else {
            dialog.removeAttribute("open");
          }
        });
      });

      dialog.addEventListener("click", (event) => {
        if (event.target === dialog && typeof dialog.close === "function") {
          dialog.close();
        }
      });
    }

    function showConfirmDialog({ title, body, confirmLabel = "Confirm reset", onConfirm }) {
      const dialog = document.getElementById("confirm-dialog");
      const titleEl = document.getElementById("confirm-dialog-title");
      const bodyEl = document.getElementById("confirm-dialog-body");
      const confirmBtn = document.getElementById("confirm-dialog-accept");
      const cancelBtn = document.getElementById("confirm-dialog-cancel");

      if (!dialog || !confirmBtn || !cancelBtn) {
        if (window.confirm(`${title}\n\n${body}`)) onConfirm();
        return;
      }

      titleEl.textContent = title;
      bodyEl.textContent = body;
      confirmBtn.textContent = confirmLabel;

      const cleanup = () => {
        confirmBtn.removeEventListener("click", handleConfirm);
        cancelBtn.removeEventListener("click", handleCancel);
        dialog.removeEventListener("cancel", handleCancel);
      };

      const handleConfirm = () => {
        cleanup();
        dialog.close();
        onConfirm();
      };

      const handleCancel = () => {
        cleanup();
        if (dialog.open) dialog.close();
      };

      confirmBtn.addEventListener("click", handleConfirm);
      cancelBtn.addEventListener("click", handleCancel);
      dialog.addEventListener("cancel", handleCancel);
      dialog.showModal();
    }

    return { showToast, initPrivacyDialog, showConfirmDialog };

  };

  __spFactories["workflows/hide-controller.js"] = function (__spRequire) {
    /**
     * SecurePixel — Hide a Message Workflow Controller
     * Coordinates cover-image selection, message/password usability checks,
     * non-secret review summary, duplicate-submit guard, real POST /api/hide call,
     * error handling with preserved inputs, and safe cleanup.
     */

    const { getState, patchHide, patchResult, setActiveMode, hasUnsavedHideInput, resetHideSlice } = __spRequire("state/store.js");
    const { computeHideStep } = __spRequire("state/workflow-state.js");
    const { hideMessageRequest } = __spRequire("services/stego-service.js");
    const { initUploadDropzone } = __spRequire("components/upload-dropzone.js");
    const { renderFilePreview } = __spRequire("components/file-preview.js");
    const { renderInlineHideStepper } = __spRequire("components/stepper.js");
    const { initPasswordField, resetPasswordFieldVisibility } = __spRequire("components/password-field.js");
    const { showToast, showConfirmDialog } = __spRequire("components/toast-and-dialog.js");
    const { validateMessage, validatePassword } = __spRequire("utils/validation.js");
    const { formatBytes, formatUtf8ByteLength, truncateFilename } = __spRequire("utils/formatters.js");
    const { announce, scrollToSection, setFieldError } = __spRequire("utils/accessibility.js");
    const { revokeTrackedObjectUrl, clearInputElement } = __spRequire("utils/cleanup.js");

    const STATUS_META = Object.freeze({
      ready: { label: "Ready", icon: "○" },
      uploading: { label: "Uploading", icon: "↑" },
      processing: { label: "Processing", icon: "◐" },
      complete: { label: "Complete", icon: "✓" },
      attention: { label: "Needs attention", icon: "!" },
    });

    function setStatusBadge(badgeEl, statusKey) {
      if (!badgeEl) return;
      const meta = STATUS_META[statusKey] || STATUS_META.ready;
      badgeEl.dataset.status = statusKey;
      badgeEl.innerHTML = `<span aria-hidden="true">${meta.icon}</span><span>${meta.label}</span>`;
    }

    function initHideController({ onHistoryRefresh }) {
      const form = document.getElementById("hide-form");
      const dropzoneEl = document.getElementById("hide-dropzone");
      const fileInput = document.getElementById("hide-file-input");
      const browseBtn = document.getElementById("hide-browse-btn");
      const fileErrorEl = document.getElementById("hide-file-error");
      const previewEls = {
        previewEl: document.getElementById("hide-file-preview"),
        imgEl: document.getElementById("hide-preview-img"),
        nameEl: document.getElementById("hide-preview-name"),
        sizeEl: document.getElementById("hide-preview-size"),
        dimsEl: document.getElementById("hide-preview-dims"),
        formatEl: document.getElementById("hide-preview-format"),
      };
      const replaceBtn = document.getElementById("hide-replace-btn");
      const removeBtn = document.getElementById("hide-remove-btn");

      const messageInput = document.getElementById("hide-message");
      const messageCountEl = document.getElementById("hide-message-count");
      const messageErrorEl = document.getElementById("hide-message-error");

      const passwordInput = document.getElementById("hide-password");
      const passwordToggleBtn = document.getElementById("hide-password-toggle");
      const passwordErrorEl = document.getElementById("hide-password-error");

      const inlineStepper = document.getElementById("hide-inline-stepper");
      const statusBadge = document.getElementById("hide-status-badge");
      const processingBanner = document.getElementById("hide-processing-banner");
      const errorBanner = document.getElementById("hide-error-banner");
      const errorText = document.getElementById("hide-error-text");
      const errorReqId = document.getElementById("hide-error-reqid");

      const reviewImage = document.getElementById("review-image-val");
      const reviewLength = document.getElementById("review-length-val");
      const reviewAuth = document.getElementById("review-auth-val");
      const reviewStatus = document.getElementById("review-status-val");

      const submitBtn = document.getElementById("hide-submit-btn");
      const resetBtn = document.getElementById("hide-reset-btn");

      initPasswordField({ inputEl: passwordInput, toggleBtn: passwordToggleBtn });

      function clearHideErrorBanner() {
        if (errorBanner) errorBanner.hidden = true;
        if (errorText) errorText.textContent = "";
        if (errorReqId) {
          errorReqId.textContent = "";
          errorReqId.hidden = true;
        }
      }

      function showHideErrorBanner(message, requestId = null) {
        if (!errorBanner || !errorText) return;
        errorText.textContent = message;
        if (errorReqId && requestId) {
          errorReqId.textContent = `Reference ID: ${requestId}`;
          errorReqId.hidden = false;
        } else if (errorReqId) {
          errorReqId.hidden = true;
        }
        errorBanner.hidden = false;
      }

      function syncUI() {
        const { hide, result } = getState();
        const isComplete = result.type === "hide-success" && !hide.isSubmitting;
        const step = computeHideStep({
          file: hide.file,
          message: hide.message,
          password: hide.password,
          isSubmitting: hide.isSubmitting,
          hasCompleteResult: isComplete,
        });

        if (hide.step !== step) {
          hide.step = step;
        }

        renderInlineHideStepper(inlineStepper, step, isComplete);
        setStatusBadge(statusBadge, hide.status);

        // Update message byte + char counter (never logs content)
        if (messageCountEl) {
          const chars = hide.message.length;
          const bytes = formatUtf8ByteLength(hide.message);
          messageCountEl.textContent = `${chars.toLocaleString()} chars · ${bytes.toLocaleString()} UTF-8 bytes`;
        }

        // Update non-secret review summary (NEVER echoes message plaintext!)
        if (reviewImage) {
          reviewImage.textContent = hide.metadata
            ? `${truncateFilename(hide.metadata.name, 26)} (${hide.metadata.width} × ${hide.metadata.height} px, ${formatBytes(hide.metadata.size)})`
            : "Not selected yet";
        }
        if (reviewLength) {
          const bytes = formatUtf8ByteLength(hide.message);
          reviewLength.textContent = hide.message.trim()
            ? `${hide.message.length.toLocaleString()} characters (${bytes.toLocaleString()} bytes) — content hidden`
            : "Not entered yet";
        }
        if (reviewAuth) {
          reviewAuth.textContent = hide.password.length >= 8
            ? "Entered (≥ 8 chars; masked)"
            : "Required (min 8 chars)";
        }
        if (reviewStatus) {
          const ready = Boolean(hide.file && hide.message.trim() && hide.password.length >= 8);
          reviewStatus.textContent = hide.isSubmitting
            ? "Sending to backend service…"
            : ready
              ? "Ready to encrypt & embed"
              : "Complete inputs above";
        }

        // Processing state & duplicate-submit protection
        if (processingBanner) processingBanner.hidden = !hide.isSubmitting;
        if (submitBtn) {
          submitBtn.disabled = hide.isSubmitting;
          submitBtn.innerHTML = hide.isSubmitting
            ? `<span class="btn-spinner" aria-hidden="true"></span><span>Encrypting &amp; embedding…</span>`
            : `<span>Encrypt &amp; embed</span><span aria-hidden="true">→</span>`;
        }
        if (resetBtn) resetBtn.disabled = hide.isSubmitting;
      }

      function removeCoverFile() {
        const { hide, result } = getState();
        // Only revoke if not actively used by the visible comparison view
        if (hide.previewUrl && hide.previewUrl !== result.originalPreviewUrl) {
          revokeTrackedObjectUrl(hide.previewUrl);
        }
        clearInputElement(fileInput);
        patchHide({ file: null, previewUrl: null, metadata: null, status: "ready" });
        renderFilePreview(previewEls, null);
        if (dropzoneEl) dropzoneEl.hidden = false;
        setFieldError(dropzoneEl, fileErrorEl, "");
        syncUI();
        announce("Cover image removed.");
      }

      function performReset() {
        const { hide, result } = getState();
        if (hide.previewUrl && hide.previewUrl !== result.originalPreviewUrl) {
          revokeTrackedObjectUrl(hide.previewUrl);
        }
        clearInputElement(fileInput);
        if (messageInput) messageInput.value = "";
        if (passwordInput) passwordInput.value = "";
        resetPasswordFieldVisibility(passwordInput, passwordToggleBtn);
        setFieldError(dropzoneEl, fileErrorEl, "");
        setFieldError(messageInput, messageErrorEl, "");
        setFieldError(passwordInput, passwordErrorEl, "");
        clearHideErrorBanner();
        resetHideSlice();
        renderFilePreview(previewEls, null);
        if (dropzoneEl) dropzoneEl.hidden = false;
        syncUI();
        showToast("Hide form cleared.", "info");
      }

      initUploadDropzone({
        dropzoneEl,
        inputEl: fileInput,
        browseBtn,
        onFileAccepted: ({ file, previewUrl, metadata }) => {
          const prevUrl = getState().hide.previewUrl;
          const resultUrl = getState().result.originalPreviewUrl;
          if (prevUrl && prevUrl !== resultUrl) {
            revokeTrackedObjectUrl(prevUrl);
          }
          setActiveMode("hide");
          setFieldError(dropzoneEl, fileErrorEl, "");
          clearHideErrorBanner();
          patchHide({ file, previewUrl, metadata, status: "ready", error: null });
          renderFilePreview(previewEls, { previewUrl, metadata });
          if (dropzoneEl) dropzoneEl.hidden = true;
          syncUI();
          announce(`Cover image selected: ${metadata.name}, ${metadata.width} by ${metadata.height} pixels.`);
        },
        onError: (msg) => {
          setFieldError(dropzoneEl, fileErrorEl, msg);
          patchHide({ status: "attention" });
          syncUI();
          announce(msg, "assertive");
        },
      });

      if (replaceBtn) {
        replaceBtn.addEventListener("click", () => fileInput && fileInput.click());
      }
      if (removeBtn) {
        removeBtn.addEventListener("click", removeCoverFile);
      }

      if (messageInput) {
        messageInput.addEventListener("input", () => {
          setActiveMode("hide");
          patchHide({ message: messageInput.value, status: "ready" });
          if (messageInput.getAttribute("aria-invalid") === "true" && validateMessage(messageInput.value).valid) {
            setFieldError(messageInput, messageErrorEl, "");
          }
          syncUI();
        });
      }

      if (passwordInput) {
        passwordInput.addEventListener("input", () => {
          setActiveMode("hide");
          patchHide({ password: passwordInput.value, status: "ready" });
          if (passwordInput.getAttribute("aria-invalid") === "true" && validatePassword(passwordInput.value).valid) {
            setFieldError(passwordInput, passwordErrorEl, "");
          }
          syncUI();
        });
      }

      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          if (hasUnsavedHideInput()) {
            showConfirmDialog({
              title: "Clear Hide workflow inputs?",
              body: "Your selected cover image, drafted message, and password will be removed from this browser session.",
              confirmLabel: "Clear inputs",
              onConfirm: performReset,
            });
          } else {
            performReset();
          }
        });
      }

      if (form) {
        form.addEventListener("submit", async (event) => {
          event.preventDefault();
          const { hide } = getState();
          if (hide.isSubmitting) return; // Prevent duplicate submissions

          setActiveMode("hide");
          clearHideErrorBanner();

          let hasError = false;
          if (!hide.file) {
            setFieldError(dropzoneEl, fileErrorEl, "Please select a PNG or BMP cover image.");
            hasError = true;
          } else {
            setFieldError(dropzoneEl, fileErrorEl, "");
          }

          const msgCheck = validateMessage(hide.message);
          setFieldError(messageInput, messageErrorEl, msgCheck.valid ? "" : msgCheck.message);
          if (!msgCheck.valid) hasError = true;

          const pwCheck = validatePassword(hide.password);
          setFieldError(passwordInput, passwordErrorEl, pwCheck.valid ? "" : pwCheck.message);
          if (!pwCheck.valid) hasError = true;

          if (hasError) {
            patchHide({ status: "attention" });
            syncUI();
            announce("Please review the highlighted fields before submitting.", "assertive");
            const firstInvalid = form.querySelector("[aria-invalid='true']");
            if (firstInvalid && typeof firstInvalid.focus === "function") firstInvalid.focus();
            return;
          }

          // Preserve a safe object URL snapshot for comparison in Results
          const originalPreviewSnapshot = hide.previewUrl;

          patchHide({ isSubmitting: true, status: "processing", error: null });
          syncUI();
          announce("Uploading image and requesting server-side encryption and adaptive-LSB embedding.");

          try {
            const res = await hideMessageRequest({
              coverFile: hide.file,
              message: hide.message,
              password: hide.password,
            });

            // Clear password input immediately after successful submission for hygiene
            if (passwordInput) passwordInput.value = "";
            resetPasswordFieldVisibility(passwordInput, passwordToggleBtn);

            patchHide({
              isSubmitting: false,
              status: "complete",
              password: "",
              requestId: res.requestId || null,
            });

            // Clean up any previous result object URL if distinct
            const prevResultUrl = getState().result.originalPreviewUrl;
            if (prevResultUrl && prevResultUrl !== originalPreviewSnapshot && prevResultUrl !== getState().hide.previewUrl) {
              revokeTrackedObjectUrl(prevResultUrl);
            }

            patchResult({
              type: "hide-success",
              sourceMode: "hide",
              originalPreviewUrl: originalPreviewSnapshot,
              stegoDataUri: res.imageBase64,
              stegoFilename: res.filename,
              metrics: res.metrics,
              recoveredMessage: null,
              isMessageRevealed: false,
              error: null,
              timestamp: new Date().toISOString(),
            });

            syncUI();
            showToast("Stego image generated successfully.", "success");
            if (typeof onHistoryRefresh === "function") onHistoryRefresh();
            scrollToSection("results", "#results-heading");
          } catch (err) {
            const friendly = err && err.message ? err.message : "Could not encrypt and embed the message.";
            const reqId = err && err.requestId ? err.requestId : null;
            patchHide({ isSubmitting: false, status: "attention", error: { message: friendly, requestId: reqId } });
            showHideErrorBanner(friendly, reqId);
            syncUI();
            showToast(friendly, "error", 6200);
          }
        });
      }

      syncUI();

      return { syncUI, performReset };
    }

    return { initHideController };

  };

  __spFactories["workflows/recover-controller.js"] = function (__spRequire) {
    /**
     * SecurePixel — Recover a Message Workflow Controller
     * Dedicated, uncluttered workflow separate from Hide.
     * Warns about lossy edits/screenshots and requires explicit confirmation
     * before revealing recovered text on-screen in Results & quality.
     */

    const { getState, patchRecover, patchResult, setActiveMode, hasUnsavedRecoverInput, resetRecoverSlice } = __spRequire("state/store.js");
    const { extractMessageRequest } = __spRequire("services/stego-service.js");
    const { initUploadDropzone } = __spRequire("components/upload-dropzone.js");
    const { renderFilePreview } = __spRequire("components/file-preview.js");
    const { initPasswordField, resetPasswordFieldVisibility } = __spRequire("components/password-field.js");
    const { showToast, showConfirmDialog } = __spRequire("components/toast-and-dialog.js");
    const { validatePassword } = __spRequire("utils/validation.js");
    const { announce, scrollToSection, setFieldError } = __spRequire("utils/accessibility.js");
    const { revokeTrackedObjectUrl, clearInputElement } = __spRequire("utils/cleanup.js");

    const STATUS_META = Object.freeze({
      ready: { label: "Ready", icon: "○" },
      processing: { label: "Processing", icon: "◐" },
      complete: { label: "Complete", icon: "✓" },
      attention: { label: "Needs attention", icon: "!" },
    });

    function setStatusBadge(badgeEl, statusKey) {
      if (!badgeEl) return;
      const meta = STATUS_META[statusKey] || STATUS_META.ready;
      badgeEl.dataset.status = statusKey;
      badgeEl.innerHTML = `<span aria-hidden="true">${meta.icon}</span><span>${meta.label}</span>`;
    }

    function initRecoverController({ onHistoryRefresh }) {
      const form = document.getElementById("recover-form");
      const dropzoneEl = document.getElementById("recover-dropzone");
      const fileInput = document.getElementById("recover-file-input");
      const browseBtn = document.getElementById("recover-browse-btn");
      const fileErrorEl = document.getElementById("recover-file-error");
      const previewEls = {
        previewEl: document.getElementById("recover-file-preview"),
        imgEl: document.getElementById("recover-preview-img"),
        nameEl: document.getElementById("recover-preview-name"),
        sizeEl: document.getElementById("recover-preview-size"),
        dimsEl: document.getElementById("recover-preview-dims"),
        formatEl: document.getElementById("recover-preview-format"),
      };
      const replaceBtn = document.getElementById("recover-replace-btn");
      const removeBtn = document.getElementById("recover-remove-btn");

      const passwordInput = document.getElementById("recover-password");
      const passwordToggleBtn = document.getElementById("recover-password-toggle");
      const passwordErrorEl = document.getElementById("recover-password-error");
      const confirmCheckbox = document.getElementById("recover-confirm-reveal");
      const confirmErrorEl = document.getElementById("recover-confirm-error");

      const statusBadge = document.getElementById("recover-status-badge");
      const processingBanner = document.getElementById("recover-processing-banner");
      const errorBanner = document.getElementById("recover-error-banner");
      const errorText = document.getElementById("recover-error-text");
      const errorReqId = document.getElementById("recover-error-reqid");

      const submitBtn = document.getElementById("recover-submit-btn");
      const resetBtn = document.getElementById("recover-reset-btn");

      initPasswordField({ inputEl: passwordInput, toggleBtn: passwordToggleBtn });

      function clearErrorBanner() {
        if (errorBanner) errorBanner.hidden = true;
        if (errorText) errorText.textContent = "";
        if (errorReqId) {
          errorReqId.textContent = "";
          errorReqId.hidden = true;
        }
      }

      function showErrorBanner(message, requestId = null) {
        if (!errorBanner || !errorText) return;
        errorText.textContent = message;
        if (errorReqId && requestId) {
          errorReqId.textContent = `Reference ID: ${requestId}`;
          errorReqId.hidden = false;
        } else if (errorReqId) {
          errorReqId.hidden = true;
        }
        errorBanner.hidden = false;
      }

      function syncUI() {
        const { recover } = getState();
        setStatusBadge(statusBadge, recover.status);
        if (processingBanner) processingBanner.hidden = !recover.isSubmitting;
        if (submitBtn) {
          submitBtn.disabled = recover.isSubmitting;
          submitBtn.innerHTML = recover.isSubmitting
            ? `<span class="btn-spinner" aria-hidden="true"></span><span>Extracting &amp; decrypting…</span>`
            : `<span>Extract &amp; decrypt</span><span aria-hidden="true">→</span>`;
        }
        if (resetBtn) resetBtn.disabled = recover.isSubmitting;
      }

      function removeStegoFile() {
        const { recover } = getState();
        if (recover.previewUrl) revokeTrackedObjectUrl(recover.previewUrl);
        clearInputElement(fileInput);
        patchRecover({ file: null, previewUrl: null, metadata: null, status: "ready" });
        renderFilePreview(previewEls, null);
        if (dropzoneEl) dropzoneEl.hidden = false;
        setFieldError(dropzoneEl, fileErrorEl, "");
        syncUI();
        announce("Stego image removed.");
      }

      function performReset() {
        const { recover } = getState();
        if (recover.previewUrl) revokeTrackedObjectUrl(recover.previewUrl);
        clearInputElement(fileInput);
        if (passwordInput) passwordInput.value = "";
        if (confirmCheckbox) confirmCheckbox.checked = false;
        resetPasswordFieldVisibility(passwordInput, passwordToggleBtn);
        setFieldError(dropzoneEl, fileErrorEl, "");
        setFieldError(passwordInput, passwordErrorEl, "");
        setFieldError(confirmCheckbox, confirmErrorEl, "");
        clearErrorBanner();
        resetRecoverSlice();
        renderFilePreview(previewEls, null);
        if (dropzoneEl) dropzoneEl.hidden = false;
        syncUI();
        showToast("Recover form cleared.", "info");
      }

      initUploadDropzone({
        dropzoneEl,
        inputEl: fileInput,
        browseBtn,
        onFileAccepted: ({ file, previewUrl, metadata }) => {
          const prevUrl = getState().recover.previewUrl;
          if (prevUrl) revokeTrackedObjectUrl(prevUrl);
          setActiveMode("recover");
          setFieldError(dropzoneEl, fileErrorEl, "");
          clearErrorBanner();
          patchRecover({ file, previewUrl, metadata, status: "ready", error: null });
          renderFilePreview(previewEls, { previewUrl, metadata });
          if (dropzoneEl) dropzoneEl.hidden = true;
          syncUI();
          announce(`Stego image selected: ${metadata.name}, ${metadata.width} by ${metadata.height} pixels.`);
        },
        onError: (msg) => {
          setFieldError(dropzoneEl, fileErrorEl, msg);
          patchRecover({ status: "attention" });
          syncUI();
          announce(msg, "assertive");
        },
      });

      if (replaceBtn) replaceBtn.addEventListener("click", () => fileInput && fileInput.click());
      if (removeBtn) removeBtn.addEventListener("click", removeStegoFile);

      if (passwordInput) {
        passwordInput.addEventListener("input", () => {
          setActiveMode("recover");
          patchRecover({ password: passwordInput.value, status: "ready" });
          if (passwordInput.getAttribute("aria-invalid") === "true" && validatePassword(passwordInput.value).valid) {
            setFieldError(passwordInput, passwordErrorEl, "");
          }
        });
      }

      if (confirmCheckbox) {
        confirmCheckbox.addEventListener("change", () => {
          patchRecover({ confirmRevealBeforeSubmit: confirmCheckbox.checked });
          if (confirmCheckbox.checked) {
            setFieldError(confirmCheckbox, confirmErrorEl, "");
          }
        });
      }

      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          if (hasUnsavedRecoverInput()) {
            showConfirmDialog({
              title: "Clear Recover workflow inputs?",
              body: "Your selected stego image and entered password will be removed from this browser session.",
              confirmLabel: "Clear inputs",
              onConfirm: performReset,
            });
          } else {
            performReset();
          }
        });
      }

      if (form) {
        form.addEventListener("submit", async (event) => {
          event.preventDefault();
          const { recover } = getState();
          if (recover.isSubmitting) return;

          setActiveMode("recover");
          clearErrorBanner();

          let hasError = false;
          if (!recover.file) {
            setFieldError(dropzoneEl, fileErrorEl, "Please select a stego PNG or BMP image.");
            hasError = true;
          } else {
            setFieldError(dropzoneEl, fileErrorEl, "");
          }

          const pwCheck = validatePassword(recover.password);
          setFieldError(passwordInput, passwordErrorEl, pwCheck.valid ? "" : pwCheck.message);
          if (!pwCheck.valid) hasError = true;

          if (!confirmCheckbox || !confirmCheckbox.checked) {
            setFieldError(
              confirmCheckbox,
              confirmErrorEl,
              "Please confirm that decrypted content may appear on this screen after recovery."
            );
            hasError = true;
          } else {
            setFieldError(confirmCheckbox, confirmErrorEl, "");
          }

          if (hasError) {
            patchRecover({ status: "attention" });
            syncUI();
            announce("Please complete the required fields to extract and decrypt.", "assertive");
            const firstInvalid = form.querySelector("[aria-invalid='true']");
            if (firstInvalid && typeof firstInvalid.focus === "function") firstInvalid.focus();
            return;
          }

          patchRecover({ isSubmitting: true, status: "processing", error: null });
          syncUI();
          announce("Uploading stego image to extract and authenticate encrypted payload.");

          try {
            const res = await extractMessageRequest({
              stegoFile: recover.file,
              password: recover.password,
            });

            // Clear password input immediately after success
            if (passwordInput) passwordInput.value = "";
            resetPasswordFieldVisibility(passwordInput, passwordToggleBtn);

            patchRecover({
              isSubmitting: false,
              status: "complete",
              password: "",
              requestId: res.requestId || null,
            });

            // Always start masked behind explicit "Reveal message" control
            patchResult({
              type: "recover-success",
              sourceMode: "recover",
              originalPreviewUrl: null,
              stegoDataUri: null,
              stegoFilename: null,
              metrics: null,
              recoveredMessage: res.message,
              isMessageRevealed: false,
              error: null,
              timestamp: new Date().toISOString(),
            });

            syncUI();
            showToast("Encrypted payload authenticated. Ready to reveal in Results.", "success");
            if (typeof onHistoryRefresh === "function") onHistoryRefresh();
            scrollToSection("results", "#results-heading");
          } catch (err) {
            const friendly = err && err.message ? err.message : "Could not extract or decrypt a message from this image.";
            const reqId = err && err.requestId ? err.requestId : null;
            patchRecover({ isSubmitting: false, status: "attention", error: { message: friendly, requestId: reqId } });
            showErrorBanner(friendly, reqId);
            syncUI();
            showToast(friendly, "error", 6200);
          }
        });
      }

      syncUI();

      return { syncUI, performReset };
    }

    return { initRecoverController };

  };

  __spFactories["workflows/results-controller.js"] = function (__spRequire) {
    /**
     * SecurePixel — Results & Quality Controller
     * Renders server-verified Hide outputs (comparison + metrics + safe download)
     * and Recover outputs (masked by default, reveal-gated copy, Clear Result),
     * plus collapsible metadata-only operational history from GET /api/history.
     */

    const { getState, patchResult, clearResultSlice } = __spRequire("state/store.js");
    const { initImageComparison } = __spRequire("components/image-comparison.js");
    const { renderMetricsPanel } = __spRequire("components/metric-panel.js");
    const { downloadStegoImage } = __spRequire("services/download-service.js");
    const { fetchProcessingHistory } = __spRequire("services/stego-service.js");
    const { showToast } = __spRequire("components/toast-and-dialog.js");
    const { announce, scrollToSection } = __spRequire("utils/accessibility.js");
    const { formatTimestamp, truncateFilename } = __spRequire("utils/formatters.js");
    const { revokeTrackedObjectUrl } = __spRequire("utils/cleanup.js");

    function initResultsController({ onStartAgainHide, onStartAgainRecover }) {
      const emptyState = document.getElementById("results-empty");
      const hideOutcome = document.getElementById("results-hide-outcome");
      const recoverOutcome = document.getElementById("results-recover-outcome");
      const resultsStatusBadge = document.getElementById("results-status-badge");

      // Hide outcome elements
      const hideFilenameEl = document.getElementById("result-stego-filename");
      const hideTimestampEl = document.getElementById("result-hide-timestamp");
      const downloadBtn = document.getElementById("result-download-btn");
      const downloadHintEl = document.getElementById("result-download-feedback");
      const sendToRecoverBtn = document.getElementById("result-try-recover-btn");
      const clearHideResultBtn = document.getElementById("result-hide-clear-btn");

      const origSliderImg = document.getElementById("compare-orig-img");
      const stegoSliderImg = document.getElementById("compare-stego-img");
      const origSideImg = document.getElementById("side-orig-img");
      const stegoSideImg = document.getElementById("side-stego-img");
      const metricsGrid = document.getElementById("results-metrics-grid");

      // Recover outcome elements
      const recoverTimestampEl = document.getElementById("result-recover-timestamp");
      const maskedBox = document.getElementById("recovered-masked-box");
      const revealedBox = document.getElementById("recovered-revealed-box");
      const recoveredTextEl = document.getElementById("recovered-plaintext-content");
      const revealBtn = document.getElementById("reveal-message-btn");
      const hideAgainBtn = document.getElementById("remask-message-btn");
      const copyBtn = document.getElementById("copy-message-btn");
      const copyFeedbackEl = document.getElementById("copy-feedback");
      const clearRecoverBtn = document.getElementById("clear-recover-result-btn");
      const recoverAgainBtn = document.getElementById("result-recover-again-btn");

      // History elements
      const historyDisclosure = document.getElementById("history-disclosure");
      const historyRefreshBtn = document.getElementById("history-refresh-btn");
      const historyBody = document.getElementById("history-table-body");
      const historyEmpty = document.getElementById("history-empty-note");
      const historyTableWrap = document.getElementById("history-table-wrap");

      const comparison = initImageComparison({
        sliderBtn: document.getElementById("compare-mode-slider"),
        sideBySideBtn: document.getElementById("compare-mode-side"),
        sliderView: document.getElementById("compare-slider-view"),
        sideBySideView: document.getElementById("compare-side-view"),
        stageEl: document.getElementById("compare-slider-stage"),
        overlayEl: document.getElementById("compare-overlay"),
        dividerEl: document.getElementById("compare-divider"),
        handleEl: document.getElementById("compare-handle"),
        rangeInput: document.getElementById("compare-range-input"),
        percentLabel: document.getElementById("compare-percent-label"),
      });

      function setStatus(key, label, icon) {
        if (!resultsStatusBadge) return;
        resultsStatusBadge.dataset.status = key;
        resultsStatusBadge.innerHTML = `<span aria-hidden="true">${icon}</span><span>${label}</span>`;
      }

      function renderResult() {
        const { result } = getState();

        if (!result.type) {
          emptyState.hidden = false;
          hideOutcome.hidden = true;
          recoverOutcome.hidden = true;
          setStatus("ready", "Awaiting result", "○");
          return;
        }

        emptyState.hidden = true;

        if (result.type === "hide-success") {
          hideOutcome.hidden = false;
          recoverOutcome.hidden = true;
          setStatus("complete", "Complete", "✓");

          if (hideFilenameEl) {
            hideFilenameEl.textContent = result.stegoFilename || "securepixel_output.png";
          }
          if (hideTimestampEl) {
            hideTimestampEl.textContent = `Completed ${formatTimestamp(result.timestamp)}`;
          }
          if (downloadHintEl) downloadHintEl.textContent = "";

          if (origSliderImg && result.originalPreviewUrl) {
            origSliderImg.src = result.originalPreviewUrl;
          }
          if (origSideImg && result.originalPreviewUrl) {
            origSideImg.src = result.originalPreviewUrl;
          }
          if (stegoSliderImg && result.stegoDataUri) {
            stegoSliderImg.src = result.stegoDataUri;
          }
          if (stegoSideImg && result.stegoDataUri) {
            stegoSideImg.src = result.stegoDataUri;
          }

          if (downloadBtn) {
            downloadBtn.disabled = !result.stegoDataUri && !result.stegoFilename;
          }

          comparison.setPercent(50);
          renderMetricsPanel(metricsGrid, result.metrics);
          announce("Stego image and verified quality metrics are ready in the Results section.");
          return;
        }

        if (result.type === "recover-success") {
          hideOutcome.hidden = true;
          recoverOutcome.hidden = false;
          setStatus("complete", "Authenticated", "✓");

          if (recoverTimestampEl) {
            recoverTimestampEl.textContent = `Authenticated ${formatTimestamp(result.timestamp)}`;
          }

          const revealed = Boolean(result.isMessageRevealed);
          if (maskedBox) maskedBox.hidden = revealed;
          if (revealedBox) revealedBox.hidden = !revealed;
          if (copyBtn) copyBtn.disabled = !revealed;
          if (copyFeedbackEl) copyFeedbackEl.textContent = "";

          if (recoveredTextEl) {
            // Populate textContent only when revealed; clear from DOM when masked
            recoveredTextEl.textContent = revealed ? (result.recoveredMessage || "") : "";
          }
          return;
        }
      }

      function clearCurrentResult() {
        const { result, hide } = getState();
        if (result.originalPreviewUrl && result.originalPreviewUrl !== hide.previewUrl) {
          revokeTrackedObjectUrl(result.originalPreviewUrl);
        }
        if (recoveredTextEl) recoveredTextEl.textContent = "";
        if (origSliderImg) origSliderImg.removeAttribute("src");
        if (stegoSliderImg) stegoSliderImg.removeAttribute("src");
        if (origSideImg) origSideImg.removeAttribute("src");
        if (stegoSideImg) stegoSideImg.removeAttribute("src");
        if (metricsGrid) metricsGrid.innerHTML = "";
        clearResultSlice();
        renderResult();
        showToast("Result cleared from this session.", "info");
        announce("Session result and any displayed content have been cleared.");
      }

      if (downloadBtn) {
        downloadBtn.addEventListener("click", async () => {
          const { result } = getState();
          downloadBtn.disabled = true;
          if (downloadHintEl) downloadHintEl.textContent = "Preparing lossless PNG download…";
          try {
            const res = await downloadStegoImage({
              filename: result.stegoFilename,
              dataUri: result.stegoDataUri,
            });
            if (downloadHintEl) downloadHintEl.textContent = `Saved ${res.filename}. Keep it as PNG/BMP to preserve embedded bits.`;
            showToast(`Downloaded ${res.filename}`, "success");
          } catch (err) {
            const msg = err && err.message ? err.message : "Download failed. Please try again.";
            if (downloadHintEl) downloadHintEl.textContent = msg;
            showToast(msg, "error");
          } finally {
            downloadBtn.disabled = false;
          }
        });
      }

      if (revealBtn) {
        revealBtn.addEventListener("click", () => {
          patchResult({ isMessageRevealed: true });
          renderResult();
          announce("Recovered message revealed on screen.");
        });
      }

      if (hideAgainBtn) {
        hideAgainBtn.addEventListener("click", () => {
          patchResult({ isMessageRevealed: false });
          renderResult();
          announce("Recovered message masked again.");
        });
      }

      if (copyBtn) {
        copyBtn.addEventListener("click", async () => {
          const { result } = getState();
          if (!result.isMessageRevealed || typeof result.recoveredMessage !== "string") return;
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              await navigator.clipboard.writeText(result.recoveredMessage);
            } else {
              // Safe fallback for non-HTTPS contexts
              const temp = document.createElement("textarea");
              temp.value = result.recoveredMessage;
              temp.setAttribute("readonly", "");
              temp.style.position = "fixed";
              temp.style.opacity = "0";
              document.body.appendChild(temp);
              temp.select();
              document.execCommand("copy");
              document.body.removeChild(temp);
            }
            if (copyFeedbackEl) copyFeedbackEl.textContent = "Copied to clipboard.";
            showToast("Recovered message copied to clipboard.", "success");
          } catch {
            const msg = "Clipboard access was blocked. Select and copy the text manually.";
            if (copyFeedbackEl) copyFeedbackEl.textContent = msg;
            showToast(msg, "error");
          }
        });
      }

      if (clearHideResultBtn) clearHideResultBtn.addEventListener("click", clearCurrentResult);
      if (clearRecoverBtn) clearRecoverBtn.addEventListener("click", clearCurrentResult);

      if (sendToRecoverBtn) {
        sendToRecoverBtn.addEventListener("click", () => {
          scrollToSection("recover", "#recover-dropzone");
        });
      }

      if (recoverAgainBtn) {
        recoverAgainBtn.addEventListener("click", () => {
          if (typeof onStartAgainRecover === "function") onStartAgainRecover();
          scrollToSection("recover", "#recover-dropzone");
        });
      }

      const startHideBtn = document.getElementById("results-empty-hide-btn");
      const startRecoverBtn = document.getElementById("results-empty-recover-btn");
      if (startHideBtn) {
        startHideBtn.addEventListener("click", () => {
          if (typeof onStartAgainHide === "function") onStartAgainHide();
          scrollToSection("hide", "#hide-dropzone");
        });
      }
      if (startRecoverBtn) {
        startRecoverBtn.addEventListener("click", () => {
          if (typeof onStartAgainRecover === "function") onStartAgainRecover();
          scrollToSection("recover", "#recover-dropzone");
        });
      }

      async function refreshHistory() {
        if (!historyBody || !historyEmpty || !historyTableWrap) return;
        try {
          const items = await fetchProcessingHistory();
          historyBody.innerHTML = "";
          if (!items.length) {
            historyTableWrap.hidden = true;
            historyEmpty.hidden = false;
            historyEmpty.textContent = "No server operations recorded yet.";
            return;
          }

          items.slice(0, 20).forEach((row) => {
            const tr = document.createElement("tr");

            const opTd = document.createElement("td");
            const pill = document.createElement("span");
            const isExtract = String(row.operation || "").toLowerCase() === "extract";
            pill.className = isExtract ? "op-pill op-pill--extract" : "op-pill";
            pill.textContent = row.operation || "—";
            opTd.appendChild(pill);

            const fileTd = document.createElement("td");
            fileTd.textContent = truncateFilename(row.original_filename || "—", 28);
            fileTd.title = row.original_filename || "";

            const dimsTd = document.createElement("td");
            dimsTd.className = "mono-cell";
            dimsTd.textContent = row.image_width && row.image_height
              ? `${row.image_width} × ${row.image_height}`
              : "—";

            const sizeTd = document.createElement("td");
            sizeTd.className = "mono-cell";
            sizeTd.textContent = Number.isFinite(Number(row.message_size)) ? `${row.message_size} B` : "—";

            const algTd = document.createElement("td");
            algTd.className = "mono-cell";
            algTd.textContent = row.encryption_algorithm || "AES-256-GCM";

            const timeTd = document.createElement("td");
            timeTd.className = "mono-cell";
            timeTd.textContent = formatTimestamp(row.created_at);

            tr.append(opTd, fileTd, dimsTd, sizeTd, algTd, timeTd);
            historyBody.appendChild(tr);
          });

          historyEmpty.hidden = true;
          historyTableWrap.hidden = false;
        } catch {
          historyTableWrap.hidden = true;
          historyEmpty.hidden = false;
          historyEmpty.textContent = "Backend metadata history is unavailable while the API is offline.";
        }
      }

      if (historyDisclosure) {
        historyDisclosure.addEventListener("toggle", () => {
          if (historyDisclosure.open) refreshHistory();
        });
      }
      if (historyRefreshBtn) {
        historyRefreshBtn.addEventListener("click", refreshHistory);
      }

      renderResult();

      return { renderResult, refreshHistory };
    }

    return { initResultsController };

  };

  __spFactories["app.js"] = function (__spRequire) {
    /**
     * SecurePixel — Application Bootstrap (CV-P03-021)
     * Connects navigation, subtle hero optical pixel canvas, workflow controllers,
     * persistent progress stepper, backend health status, scroll reveals, and cleanup.
     */

    const { subscribe, getState, updateApiStatus, setActiveMode } = __spRequire("state/store.js");
    const { computeHideStep, computeRecoverStep } = __spRequire("state/workflow-state.js");
    const { checkApiHealth } = __spRequire("services/stego-service.js");
    const { initNavigation } = __spRequire("components/navigation.js");
    const { initDualClock } = __spRequire("components/dual-clock.js");
    const { renderPersistentStepper } = __spRequire("components/stepper.js");
    const { initPrivacyDialog } = __spRequire("components/toast-and-dialog.js");
    const { initHideController } = __spRequire("workflows/hide-controller.js");
    const { initRecoverController } = __spRequire("workflows/recover-controller.js");
    const { initResultsController } = __spRequire("workflows/results-controller.js");
    const { initLiveRegions, prefersReducedMotion, scrollToSection } = __spRequire("utils/accessibility.js");
    const { revokeAllObjectUrls } = __spRequire("utils/cleanup.js");

    function renderApiPills(status) {
      const pills = document.querySelectorAll("[data-api-status-pill]");
      const labelMap = {
        checking: "Checking",
        online: "Online",
        offline: "Offline",
      };
      const titleMap = {
        checking: "Checking backend API connectivity…",
        online: "Backend API is online — click to re-check",
        offline: "Backend API is offline — UI preview works locally; click to retry",
      };
      pills.forEach((pill) => {
        pill.dataset.state = status;
        pill.title = titleMap[status] || "Backend API status";
        const textEl = pill.querySelector(".api-pill-text");
        if (textEl) textEl.textContent = labelMap[status] || "API";
      });
    }

    function initHeroCanvas() {
      const canvas = document.getElementById("hero-pixel-canvas");
      if (!canvas || prefersReducedMotion()) return;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const plate = canvas.parentElement;
      const heroImg = plate ? plate.querySelector(".hero-plate-img") : null;
      const scanEl = plate ? plate.querySelector(".hero-scanline") : null;

      // ---- Fine pixel grid (small square pixels) ----------------------------
      const cols = 80;
      const rows = 60;
      const total = cols * rows;
      const cx = cols * 0.56;
      const cy = rows * 0.45;
      const S = cols / 32; // scale factor for speeds/radii

      const TAU = Math.PI * 2;
      const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
      const hash = (n) => {
        const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
        return s - Math.floor(s);
      };

      // ---- Theme palette: emerald -> ivory -> brass (+ bright gold accent)
      const HUE_N = 24;
      const GOLD = HUE_N;
      const LV = [0.07, 0.16, 0.28, 0.42, 0.6, 0.82];
      const STOPS = [[86, 176, 128], [244, 240, 230], [224, 195, 108]];
      const palette = [];
      for (let h = 0; h <= HUE_N; h += 1) {
        let col;
        if (h === GOLD) {
          col = [236, 204, 108];
        } else {
          const u = (h / (HUE_N - 1)) * 2; // 0..2 across the three stops
          const k = Math.min(1, Math.floor(u));
          const f = u - k;
          col = STOPS[k].map((v, j) => Math.round(v + (STOPS[k + 1][j] - v) * f));
        }
        palette.push(LV.map((a) => "rgba(" + col[0] + "," + col[1] + "," + col[2] + "," + a + ")"));
      }
      const lvlOf = (a) => clamp(Math.floor(a * 6), 0, 5);
      const EMERALD = 2;
      const IVORY = 12;
      const BRASS = 21;
      // ping-pong so colour cycles never jump from brass back to emerald
      const wrapHue = (x) => {
        const period = 2 * (HUE_N - 1);
        const v = ((Math.floor(x) % period) + period) % period;
        return v < HUE_N ? v : period - v;
      };

      // ---- Binary "steganography" layer, in the page theme (brass / emerald / ivory)
      const MESSAGE = "SECUREPIXEL: A MESSAGE HIDDEN IN PLAIN SIGHT. ";
      const byteBits = [];
      const bits = [];
      for (let k = 0; k < MESSAGE.length; k += 1) {
        const code = MESSAGE.charCodeAt(k) & 255;
        const row = [];
        for (let b = 7; b >= 0; b -= 1) {
          row.push((code >> b) & 1);
          bits.push((code >> b) & 1);
        }
        byteBits.push(row);
      }
      const bitAt = (n) => bits[((n % bits.length) + bits.length) % bits.length];

      const GX = 9;  // glyph column step (css px)
      const GY = 12; // glyph row step
      const GW = 7;
      const GH = 12;
      const GCOL = [[224, 195, 108], [86, 176, 128], [244, 240, 230]]; // 0 brass, 1 emerald, 2 ivory
      const GLV = [0.14, 0.26, 0.4, 0.58, 0.78, 1];
      let glyphs = [];
      let gcols = 1;
      let grows = 1;
      const streams = [];
      const heads = [];

      // Pre-rendered "0"/"1" sprites keep hundreds of digits cheap to draw
      function buildGlyphs(dpr) {
        glyphs = GCOL.map((col) =>
          GLV.map((a) =>
            [0, 1].map((bit) => {
              const g = document.createElement("canvas");
              g.width = Math.ceil(GW * dpr);
              g.height = Math.ceil(GH * dpr);
              const gctx = g.getContext("2d");
              gctx.scale(dpr, dpr);
              gctx.font = "600 10px 'JetBrains Mono', ui-monospace, monospace";
              gctx.textAlign = "center";
              gctx.textBaseline = "middle";
              gctx.fillStyle = "rgba(" + col[0] + "," + col[1] + "," + col[2] + "," + a + ")";
              gctx.fillText(String(bit), GW / 2, GH / 2 + 0.5);
              return g;
            })
          )
        );
      }
      function glyph(ci, lv, bit, x, y) {
        if (glyphs.length) ctx.drawImage(glyphs[ci][lv][bit], Math.round(x), Math.round(y), GW, GH);
      }
      function initStreams() {
        gcols = Math.max(4, Math.floor(W / GX));
        grows = Math.max(4, Math.floor(H / GY));
        streams.length = 0;
        for (let gc = 0; gc < gcols; gc += 1) {
          if (hash(gc * 3 + 9) < 0.5) {
            streams.push({
              gc,
              y: Math.random() * (grows + 12) - 6,
              speed: 5 + Math.random() * 9,
              len: 7 + Math.floor(Math.random() * 9),
            });
          }
        }
      }

      const heat = new Float32Array(total);
      const heatHue = new Uint8Array(total);

      // Ambient shimmering pixels, denser around the plate core
      const cells = [];
      const bandCells = [];
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const i = r * cols + c;
          const dist = Math.hypot((c - cx) / cols, (r - cy) / rows);
          const chance = dist < 0.18 ? 0.5 : dist < 0.34 ? 0.26 : 0.09;
          if (hash(i + 1) < chance) {
            cells.push({
              c,
              r,
              phase: hash(i + 13) * TAU,
              speed: 0.6 + hash(i + 41) * 1.5,
              size: hash(i + 7) < 0.05 ? 2 : 1,
              gold: hash(i + 97) < 0.14,
            });
          }
          if (hash(i + 555) < 0.4) bandCells.push(i);
        }
      }

      function heatAt(c, r, v, h) {
        if (c < 0 || r < 0 || c >= cols || r >= rows) return;
        const i = r * cols + c;
        if (v >= heat[i]) {
          heat[i] = v;
          heatHue[i] = h;
        }
      }

      // ---- Data packets streaming in toward the core ------------------------
      const packets = [];
      function spawnPacket(p, initial) {
        const vertical = Math.random() < 0.4;
        p.vertical = vertical;
        p.lane = vertical
          ? clamp(Math.round(cx + (Math.random() - 0.5) * cols * 0.7), 1, cols - 2)
          : clamp(Math.round(cy + (Math.random() - 0.5) * rows * 0.7), 1, rows - 2);
        const target = vertical ? cy : cx;
        p.pos = initial ? Math.random() * target : -2 - Math.random() * 10;
        p.target = target + (Math.random() - 0.5) * 6;
        p.speed = (6 + Math.random() * 9) * S;
        const roll = Math.random();
        p.hue = roll < 0.5 ? EMERALD : roll < 0.8 ? IVORY : GOLD;
        p.wait = 0;
        p.tail = 9 + Math.floor(Math.random() * 8);
      }
      for (let k = 0; k < 16; k += 1) {
        const p = {};
        spawnPacket(p, true);
        packets.push(p);
      }

      // ---- Ripples, particles, glitch ---------------------------------------
      const ripples = [];
      let nextPulse = 0.6;
      const parts = [];
      let glitch = null;
      let nextGlitch = 3.5;

      // ---- Cursor state ------------------------------------------------------
      const pointer = { x: 0, y: 0, inside: false };
      const ps = { x: 0, y: 0 }; // smoothed pointer
      let infl = 0;              // cursor influence 0..1 (eased)
      const tilt = { x: 0, y: 0 };
      let lastTiltCss = "";
      let lastEmit = { x: -999, y: -999 };

      // ---- Pixelate lens (real mosaic of the artwork) ------------------------
      const art = document.createElement("canvas");
      art.width = 800;
      art.height = 600;
      const artCtx = art.getContext("2d");
      let artReady = false;
      function bakeArt() {
        if (!heroImg || !artCtx) return;
        try {
          artCtx.clearRect(0, 0, 800, 600);
          artCtx.drawImage(heroImg, 0, 0, 800, 600);
          artReady = true;
        } catch (e) {
          artReady = false;
        }
      }
      if (heroImg) {
        if (heroImg.complete && heroImg.naturalWidth > 0) bakeArt();
        else heroImg.addEventListener("load", bakeArt, { once: true });
      }
      const mosaic = document.createElement("canvas");
      const mosaicCtx = mosaic.getContext("2d");
      const lens = { x: 0, y: 0, ready: false };

      let W = 1;
      let H = 1;
      let rafId = null;
      let running = false;
      let lastFrame = 0;
      let lastBits = 0;
      let visible = true;
      const FRAME_MS = 1000 / 30;

      function resize() {
        // clientWidth/Height ignore the 3D tilt transform
        const w = canvas.clientWidth || canvas.getBoundingClientRect().width;
        const h = canvas.clientHeight || canvas.getBoundingClientRect().height;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = Math.max(1, w);
        H = Math.max(1, h);
        canvas.width = Math.max(1, Math.floor(W * dpr));
        canvas.height = Math.max(1, Math.floor(H * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        buildGlyphs(dpr);
        initStreams();
      }

      function toLocal(e) {
        const rect = canvas.getBoundingClientRect();
        return {
          x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * W,
          y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * H,
        };
      }
      function onMove(e) {
        const p = toLocal(e);
        if (!pointer.inside) {
          ps.x = p.x;
          ps.y = p.y;
          lastEmit = { x: p.x, y: p.y };
        }
        pointer.x = p.x;
        pointer.y = p.y;
        pointer.inside = true;
      }
      function onLeave() {
        pointer.inside = false;
      }
      function burst(x, y) {
        for (let k = 0; k < 28 && parts.length < 260; k += 1) {
          const ang = (k / 28) * TAU + Math.random() * 0.3;
          const sp = 40 + Math.random() * 120;
          parts.push({
            x,
            y,
            vx: Math.cos(ang) * sp,
            vy: Math.sin(ang) * sp,
            life: 0.6 + Math.random() * 0.6,
            max: 1.2,
            size: Math.random() < 0.3 ? 4 : 3,
            hue: Math.random() < 0.25 ? GOLD : Math.floor(EMERALD + Math.random() * (BRASS - EMERALD)),
          });
        }
      }
      function onDown(e) {
        const p = toLocal(e);
        ripples.push({
          x: p.x / (W / cols),
          y: p.y / (H / rows),
          born: performance.now() * 0.001,
          strong: true,
        });
        burst(p.x, p.y);
      }
      if (plate) {
        plate.addEventListener("pointermove", onMove, { passive: true });
        plate.addEventListener("pointerenter", onMove, { passive: true });
        plate.addEventListener("pointerleave", onLeave, { passive: true });
        plate.addEventListener("pointercancel", onLeave, { passive: true });
        plate.addEventListener("pointerdown", onDown, { passive: true });
      }

      function drawLens(t, cw, ch) {
        if (!artReady || !mosaicCtx) return;

        const lw = Math.round(cols * 0.3) * cw;
        const lh = Math.round(rows * 0.3) * ch;

        let tx;
        let ty;
        if (pointer.inside) {
          tx = pointer.x - lw / 2;
          ty = pointer.y - lh / 2;
        } else {
          tx = W * (0.5 + 0.2 * Math.sin(t * 0.21)) - lw / 2;
          ty = H * (0.5 + 0.18 * Math.sin(t * 0.33 + 1.2)) - lh / 2;
        }
        tx = clamp(tx, 0, W - lw);
        ty = clamp(ty, 0, H - lh);
        if (!lens.ready) {
          lens.x = tx;
          lens.y = ty;
          lens.ready = true;
        }
        lens.x += (tx - lens.x) * 0.14;
        lens.y += (ty - lens.y) * 0.14;
        const lx = Math.round(lens.x / cw) * cw;
        const ly = Math.round(lens.y / ch) * ch;

        // Pixelate in -> resolve -> pixelate out in discrete block sizes
        const period = 7;
        const p = (t % period) / period;
        const k = 1 - Math.abs(p * 2 - 1);
        const levels = [2, 3, 5, 8, 12, 18];
        const coarse = 1 - k;
        const block = levels[Math.min(levels.length - 1, Math.floor(coarse * levels.length))];

        const mw = Math.max(1, Math.ceil(lw / block));
        const mh = Math.max(1, Math.ceil(lh / block));
        if (mosaic.width !== mw || mosaic.height !== mh) {
          mosaic.width = mw;
          mosaic.height = mh;
        }
        mosaicCtx.imageSmoothingEnabled = true;
        mosaicCtx.clearRect(0, 0, mw, mh);
        mosaicCtx.drawImage(art, (lx / W) * 800, (ly / H) * 600, (lw / W) * 800, (lh / H) * 600, 0, 0, mw, mh);

        const alpha = 0.2 + 0.7 * Math.min(1, coarse * 1.15);
        ctx.save();
        ctx.beginPath();
        ctx.rect(lx, ly, lw, lh);
        ctx.clip();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = alpha;
        ctx.drawImage(mosaic, 0, 0, mw, mh, lx, ly, mw * block, mh * block);
        // theme tint over the mosaic
        ctx.globalCompositeOperation = "screen";
        const g = ctx.createLinearGradient(lx, ly, lx + lw, ly + lh);
        g.addColorStop(0, "rgba(86,176,128,0.32)");
        g.addColorStop(0.55, "rgba(244,240,230,0.14)");
        g.addColorStop(1, "rgba(224,195,108,0.30)");
        ctx.fillStyle = g;
        ctx.fillRect(lx, ly, lw, lh);
        // hologram scanlines inside the lens
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = "#04120f";
        for (let y = ly; y < ly + lh; y += 4) ctx.fillRect(lx, y, lw, 1);
        ctx.restore();

        // Chromatic-split corner brackets (magenta / cyan)
        const b = Math.max(8, Math.round(cw * 2));
        const brackets = (ox, color) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(lx + ox, ly + b); ctx.lineTo(lx + ox, ly); ctx.lineTo(lx + b + ox, ly);
          ctx.moveTo(lx + lw - b + ox, ly); ctx.lineTo(lx + lw + ox, ly); ctx.lineTo(lx + lw + ox, ly + b);
          ctx.moveTo(lx + lw + ox, ly + lh - b); ctx.lineTo(lx + lw + ox, ly + lh); ctx.lineTo(lx + lw - b + ox, ly + lh);
          ctx.moveTo(lx + b + ox, ly + lh); ctx.lineTo(lx + ox, ly + lh); ctx.lineTo(lx + ox, ly + lh - b);
          ctx.stroke();
        };
        brackets(-1.5, "rgba(86,176,128,0.75)");
        brackets(1, "rgba(239,224,174,0.95)");

        ctx.font = "600 10px 'JetBrains Mono', ui-monospace, monospace";
        ctx.fillStyle = "rgba(239,224,174,0.95)";
        ctx.textBaseline = "bottom";
        ctx.fillText(
          "DECRYPT " + byteBits[Math.floor(t * 2) % byteBits.length].join("") + " · BLK " + block + "px",
          lx + 2,
          ly - 4 < 10 ? ly + lh + 12 : ly - 4
        );
      }

      function draw(now) {
        if (!running) return;
        rafId = window.requestAnimationFrame(draw);
        if (now - lastFrame < FRAME_MS) return;
        const dt = Math.min(0.1, (now - lastFrame) / 1000 || 0.033);
        lastFrame = now;

        const t = now * 0.001;
        const cw = W / cols;
        const ch = H / rows;

        // --- cursor easing + 3D hologram tilt/glare via CSS variables
        infl += ((pointer.inside ? 1 : 0) - infl) * 0.18;
        if (pointer.inside) {
          ps.x += (pointer.x - ps.x) * 0.35;
          ps.y += (pointer.y - ps.y) * 0.35;
        }
        const nx = pointer.inside ? pointer.x / W : 0.5;
        const ny = pointer.inside ? pointer.y / H : 0.5;
        tilt.x += (-(ny - 0.5) * 10 - tilt.x) * 0.14;
        tilt.y += ((nx - 0.5) * 14 - tilt.y) * 0.14;
        if (plate) {
          const css = tilt.x.toFixed(2) + "|" + tilt.y.toFixed(2) + "|" + (nx * 100).toFixed(0) + "|" + (ny * 100).toFixed(0);
          if (css !== lastTiltCss) {
            lastTiltCss = css;
            plate.style.setProperty("--holo-rx", tilt.x.toFixed(2) + "deg");
            plate.style.setProperty("--holo-ry", tilt.y.toFixed(2) + "deg");
            plate.style.setProperty("--gx", (nx * 100).toFixed(0) + "%");
            plate.style.setProperty("--gy", (ny * 100).toFixed(0) + "%");
          }
        }

        // --- decay heat
        const decay = Math.pow(0.003, dt);
        for (let i = 0; i < total; i += 1) heat[i] *= decay;

        // --- binary rain streams
        for (let n = 0; n < streams.length; n += 1) {
          const st = streams[n];
          st.y += st.speed * dt;
          if (st.y - st.len > grows) {
            st.y = -Math.random() * 10;
            st.speed = 5 + Math.random() * 9;
            st.len = 7 + Math.floor(Math.random() * 9);
          }
        }

        // --- core embedding pulse
        if (t >= nextPulse) {
          ripples.push({ x: cx, y: cy, born: t, strong: false });
          nextPulse = t + 3.4;
        }
        for (let n = ripples.length - 1; n >= 0; n -= 1) {
          const rp = ripples[n];
          const age = t - rp.born;
          const radius = age * (rp.strong ? 15 : 11) * S;
          const maxR = (rp.strong ? 14 : 22) * S;
          if (radius > maxR) {
            ripples.splice(n, 1);
            continue;
          }
          const fade = 1 - radius / maxR;
          const hRing = clamp(Math.round(EMERALD + (1 - fade) * (BRASS - EMERALD)), 0, HUE_N - 1);
          const x0 = Math.max(0, Math.floor(rp.x - radius - 2));
          const x1 = Math.min(cols - 1, Math.ceil(rp.x + radius + 2));
          const y0 = Math.max(0, Math.floor(rp.y - radius - 2));
          const y1 = Math.min(rows - 1, Math.ceil(rp.y + radius + 2));
          for (let r = y0; r <= y1; r += 1) {
            for (let c = x0; c <= x1; c += 1) {
              const d = Math.hypot(c + 0.5 - rp.x, r + 0.5 - rp.y);
              if (Math.abs(d - radius) < 1.1) heatAt(c, r, 0.35 + 0.65 * fade, hRing);
            }
          }
        }

        // --- scanline coupling
        if (scanEl) {
          const sr = scanEl.getBoundingClientRect();
          const cr = canvas.getBoundingClientRect();
          const sy = ((sr.top - cr.top) / Math.max(1, cr.height)) * rows;
          if (sy > -3 && sy < rows + 1) {
            const row = Math.floor(sy);
            const tk = Math.floor(t * 8);
            for (let c = 0; c < cols; c += 1) {
              if (hash(c * 3.1 + row * 7.7 + tk) < 0.6) heatAt(c, row, 0.95, (c + row) % 4 === 0 ? IVORY : EMERALD);
              if (hash(c * 5.3 + row * 2.9 + tk) < 0.45) heatAt(c, row - 1, 0.65, EMERALD);
              if (hash(c * 2.3 + row * 9.1 + tk) < 0.25) heatAt(c, row - 2, 0.4, IVORY);
            }
          }
        }

        // --- bit-flip sparkles
        if (now - lastBits > 100) {
          lastBits = now;
          for (let k = 0; k < 16; k += 1) {
            const c = Math.floor(Math.random() * cols);
            const r = Math.floor(Math.random() * rows);
            const near = Math.hypot((c - cx) / cols, (r - cy) / rows) < 0.4;
            if (near || Math.random() < 0.3) heatAt(c, r, 1, Math.random() < 0.3 ? GOLD : Math.floor(EMERALD + Math.random() * (BRASS - EMERALD)));
          }
        }

        // --- packets
        heads.length = 0;
        for (let n = 0; n < packets.length; n += 1) {
          const p = packets[n];
          if (p.wait > 0) {
            p.wait -= dt;
            if (p.wait <= 0) spawnPacket(p, false);
            continue;
          }
          p.pos += p.speed * dt;
          if (p.pos > 0) {
            heads.push({
              c: p.vertical ? p.lane : Math.floor(p.pos),
              r: p.vertical ? Math.floor(p.pos) : p.lane,
              v: p.vertical,
            });
          }
          for (let s = 0; s < p.tail; s += 1) {
            const q = Math.floor(p.pos) - s;
            const v = 1 - s / p.tail;
            if (p.vertical) heatAt(p.lane, q, v, p.hue);
            else heatAt(q, p.lane, v, p.hue);
          }
          if (p.pos >= p.target) {
            const bx = p.vertical ? p.lane : Math.round(p.target);
            const by = p.vertical ? Math.round(p.target) : p.lane;
            for (let dy = -4; dy <= 4; dy += 1) {
              for (let dx = -4; dx <= 4; dx += 1) {
                const d = Math.hypot(dx, dy);
                if (d <= 4.2 && Math.random() < 0.7) heatAt(bx + dx, by + dy, 1 - d / 5, p.hue);
              }
            }
            p.wait = 0.4 + Math.random() * 1.8;
          }
        }

        // --- cursor: pixel heat + particle trail
        if (pointer.inside) {
          const pc = Math.floor(pointer.x / cw);
          const pr = Math.floor(pointer.y / ch);
          const hb = Math.floor(t * 10);
          for (let dy = -2; dy <= 2; dy += 1) {
            for (let dx = -2; dx <= 2; dx += 1) {
              const d = Math.hypot(dx, dy);
              if (d <= 2.3) heatAt(pc + dx, pr + dy, d < 0.5 ? 1 : 0.8 - d * 0.22, wrapHue(hb + Math.floor(d * 3)));
            }
          }
          const moved = Math.hypot(pointer.x - lastEmit.x, pointer.y - lastEmit.y);
          if (moved > 3) {
            const n = Math.min(5, 1 + Math.floor(moved / 8));
            for (let k = 0; k < n && parts.length < 260; k += 1) {
              parts.push({
                x: pointer.x + (Math.random() - 0.5) * 8,
                y: pointer.y + (Math.random() - 0.5) * 8,
                vx: (Math.random() - 0.5) * 50,
                vy: (Math.random() - 0.5) * 50 - 14,
                life: 0.5 + Math.random() * 0.6,
                max: 1.1,
                size: Math.random() < 0.25 ? 4 : 3,
                hue: Math.random() < 0.2 ? GOLD : Math.floor(EMERALD + Math.random() * (BRASS - EMERALD)),
              });
            }
            lastEmit = { x: pointer.x, y: pointer.y };
          }
        }
        for (let n = parts.length - 1; n >= 0; n -= 1) {
          const q = parts[n];
          q.life -= dt;
          if (q.life <= 0) {
            parts.splice(n, 1);
            continue;
          }
          q.x += q.vx * dt;
          q.y += q.vy * dt;
          q.vx *= 0.96;
          q.vy *= 0.96;
        }

        // --- horizontal holographic interference glitch
        if (!glitch && t >= nextGlitch) {
          glitch = {
            row: Math.floor(Math.random() * rows * 0.8),
            h: 3 + Math.floor(Math.random() * 9),
            shift: (Math.random() < 0.5 ? -1 : 1) * (2 + Math.floor(Math.random() * 4)),
            until: t + 0.2,
          };
        }
        if (glitch && t > glitch.until) {
          glitch = null;
          nextGlitch = t + 4 + Math.random() * 5;
        }

        // ================= render =================
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
        ctx.clearRect(0, 0, W, H);

        drawLens(t, cw, ch);

        // Dark strips behind the scrolling binary tickers
        ctx.fillStyle = "rgba(4,10,7,0.45)";
        ctx.fillRect(0, 2, W, GH + 4);
        ctx.fillRect(0, H - GH - 6, W, GH + 4);
        ctx.fillStyle = "rgba(224,195,108,0.28)";
        ctx.fillRect(0, GH + 6, W, 1);
        ctx.fillRect(0, H - GH - 7, W, 1);

        ctx.globalCompositeOperation = "lighter"; // additive hologram glow

        // Binary rain: ivory head, brass LSB bits, emerald body
        ctx.globalAlpha = 0.8;
        const gOff = (W - gcols * GX) / 2 + 1;
        for (let n = 0; n < streams.length; n += 1) {
          const st = streams[n];
          const head = Math.floor(st.y);
          const gxp = st.gc * GX + gOff;
          for (let k = 0; k < st.len; k += 1) {
            const row = head - k;
            if (row < 0 || row >= grows) continue;
            if (k === 0) {
              glyph(2, 5, Math.random() < 0.5 ? 0 : 1, gxp, row * GY);
            } else {
              const idx = st.gc * 11 + row;
              glyph((idx & 7) === 7 ? 0 : 1, lvlOf(0.75 * (1 - k / st.len) + 0.1), bitAt(idx), gxp, row * GY);
            }
          }
        }
        ctx.globalAlpha = 1;

        // Iridescent sheen band sweeping diagonally across the whole plate
        for (let n = 0; n < bandCells.length; n += 1) {
          const i = bandCells[n];
          const c = i % cols;
          const r = (i - c) / cols;
          const sv = (((c + r * 0.8 - t * 16) % 90) + 90) % 90;
          if (sv >= 11) continue;
          const bnd = 1 - sv / 11;
          const hh = clamp(Math.round(EMERALD + (1 - bnd) * (BRASS - EMERALD) * 0.8), 0, HUE_N - 1);
          ctx.fillStyle = palette[hh][lvlOf(0.15 + bnd * 0.6)];
          ctx.fillRect(Math.round(c * cw), Math.round(r * ch), Math.ceil(cw) - 1, Math.ceil(ch) - 1);
        }

        // Ambient pixels with cursor warp + glitch displacement
        const R = W * 0.17;
        const R2 = R * R;
        for (let n = 0; n < cells.length; n += 1) {
          const cell = cells[n];
          const wave = (Math.sin(t * cell.speed + cell.phase) + 1) * 0.5;
          let a = 0.1 + Math.floor(wave * 4) * 0.12;
          let hh = cell.gold ? GOLD : Math.floor(3 + 14 * (0.5 + 0.5 * Math.sin(cell.c * 0.09 + cell.r * 0.06 - t * 0.5)));
          const bx = cell.c * cw;
          const by = cell.r * ch;
          let ox = 0;
          let oy = 0;

          if (infl > 0.02) {
            const dx = bx + cw * 0.5 - ps.x;
            const dy = by + ch * 0.5 - ps.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < R2) {
              const d = Math.sqrt(d2) || 1;
              let f = 1 - d / R;
              f *= f;
              const push = f * cw * 6 * infl; // pixels are pushed away from the cursor
              ox = (dx / d) * push;
              oy = (dy / d) * push;
              a += f * 0.7 * infl;
              if (f > 0.04) hh = wrapHue(d * 0.18 - t * 9);
            }
          }
          if (glitch && cell.r >= glitch.row && cell.r < glitch.row + glitch.h) ox += glitch.shift * cw;

          ctx.fillStyle = palette[hh][lvlOf(a)];
          ctx.fillRect(
            Math.round(bx + ox),
            Math.round(by + oy),
            Math.ceil(cw * cell.size) - 1,
            Math.ceil(ch * cell.size) - 1
          );
        }

        // Heat pixels (packets, ripples, scan, cursor, sparkles), 4 glow steps
        const pw = Math.ceil(cw) - 1;
        const ph = Math.ceil(ch) - 1;
        for (let i = 0; i < total; i += 1) {
          const h = heat[i];
          if (h < 0.08) continue;
          const q = Math.ceil(h * 4) / 4;
          const c = i % cols;
          const r = (i - c) / cols;
          let x = Math.round(c * cw);
          const y = Math.round(r * ch);
          if (glitch && r >= glitch.row && r < glitch.row + glitch.h) x += Math.round(glitch.shift * cw);
          ctx.fillStyle = palette[heatHue[i]][lvlOf(q * 0.95)];
          ctx.fillRect(x, y, pw, ph);
          if (q >= 1) {
            // chromatic aberration + bright core on hot pixels
            ctx.fillStyle = "rgba(86,176,128,0.6)";
            ctx.fillRect(x - 1, y, pw, ph);
            ctx.fillStyle = "rgba(224,195,108,0.6)";
            ctx.fillRect(x + 1, y, pw, ph);
            ctx.fillStyle = "rgba(255,250,235,0.88)";
            ctx.fillRect(x + 1, y + 1, Math.max(1, pw - 2), Math.max(1, ph - 2));
          }
        }

        // Cursor "decrypt" cloud: scrambled digits settle into the hidden message near the pointer
        if (infl > 0.05) {
          const Rg = W * 0.15;
          const gc0 = Math.max(0, Math.floor((ps.x - Rg - gOff) / GX));
          const gc1 = Math.min(gcols - 1, Math.floor((ps.x + Rg - gOff) / GX));
          const gr0 = Math.max(0, Math.floor((ps.y - Rg) / GY));
          const gr1 = Math.min(grows - 1, Math.floor((ps.y + Rg) / GY));
          const tk = Math.floor(t * 14);
          for (let r = gr0; r <= gr1; r += 1) {
            for (let c = gc0; c <= gc1; c += 1) {
              const gxp = c * GX + gOff;
              const gyp = r * GY;
              const f = 1 - Math.hypot(gxp + GX / 2 - ps.x, gyp + GY / 2 - ps.y) / Rg;
              if (f <= 0.03) continue;
              if (f > 0.5) {
                glyph(((c + r) & 7) === 7 ? 2 : 0, lvlOf(f * infl * 1.15), bitAt(r * gcols + c), gxp, gyp);
              } else {
                glyph(1, lvlOf(f * infl * 1.6), hash(c * 7.3 + r * 3.1 + tk) < 0.5 ? 0 : 1, gxp, gyp);
              }
            }
          }
        }

        // Digits riding on the data packets
        for (let n = 0; n < heads.length; n += 1) {
          const hd = heads[n];
          if (hd.c < 0 || hd.r < 0 || hd.c >= cols || hd.r >= rows) continue;
          const hx = hd.c * cw + cw / 2 - GW / 2;
          const hy = hd.r * ch + ch / 2 - GH / 2;
          glyph(2, 5, Math.random() < 0.5 ? 0 : 1, hx, hy);
          glyph(0, 3, Math.random() < 0.5 ? 0 : 1, hx - (hd.v ? 0 : cw * 1.5), hy - (hd.v ? ch * 1.5 : 0));
        }

        // Scrolling binary tickers: the last bit of every byte (the LSB) is brass
        const BW = 8;
        const byteW = 9 * BW;
        const rowW = byteBits.length * byteW;
        const scroll = (t * 26) % rowW;
        for (let line = 0; line < 2; line += 1) {
          const base = line === 0 ? -scroll : scroll - rowW;
          const gyp = line === 0 ? 4 : H - GH - 4;
          for (let rep = 0; rep < 2; rep += 1) {
            for (let k = 0; k < byteBits.length; k += 1) {
              const bx = base + k * byteW + rep * rowW;
              if (bx > W || bx + byteW < 0) continue;
              for (let b = 0; b < 8; b += 1) {
                const x = bx + b * BW;
                if (x < -GW || x > W) continue;
                if (b === 7) glyph(0, 5, byteBits[k][b], x, gyp);
                else glyph(2, 2, byteBits[k][b], x, gyp);
              }
            }
          }
        }

        // Cursor trail particles (square, grid-snapped)
        for (let n = 0; n < parts.length; n += 1) {
          const q = parts[n];
          const sz = q.size;
          ctx.fillStyle = palette[q.hue][lvlOf(q.life / q.max)];
          ctx.fillRect(Math.round(q.x / sz) * sz, Math.round(q.y / sz) * sz, sz, sz);
        }

        // Holographic targeting reticle made of pixels
        if (infl > 0.05) {
          const lv = lvlOf(0.35 + infl * 0.6);
          const ring = (count, rad, spin, hue) => {
            ctx.fillStyle = palette[hue][lv];
            for (let k = 0; k < count; k += 1) {
              const ang = spin + (k / count) * TAU;
              ctx.fillRect(
                Math.round((ps.x + Math.cos(ang) * rad) / cw) * cw,
                Math.round((ps.y + Math.sin(ang) * rad) / ch) * ch,
                pw,
                ph
              );
            }
          };
          ring(22, cw * 7, t * 1.4, EMERALD);
          ring(12, cw * 3.8, -t * 2.2, BRASS);
          ctx.fillStyle = palette[GOLD][lv];
          for (let k = 0; k < 4; k += 1) {
            const ang = (k * TAU) / 4 + Math.PI / 4;
            for (let s = 0; s < 3; s += 1) {
              ctx.fillRect(
                Math.round((ps.x + Math.cos(ang) * (cw * 9 + s * cw)) / cw) * cw,
                Math.round((ps.y + Math.sin(ang) * (cw * 9 + s * cw)) / ch) * ch,
                pw,
                ph
              );
            }
          }
          ctx.fillStyle = "rgba(255,255,255,0.9)";
          ctx.fillRect(Math.round(ps.x / cw) * cw, Math.round(ps.y / ch) * ch, pw, ph);
        }

        // Interference bar during a glitch
        if (glitch) {
          ctx.fillStyle = "rgba(224,195,108,0.07)";
          ctx.fillRect(0, glitch.row * ch, W, glitch.h * ch);
        }

        ctx.globalCompositeOperation = "source-over";
      }

      function start() {
        if (running || document.hidden || !visible) return;
        running = true;
        lastFrame = 0;
        rafId = window.requestAnimationFrame(draw);
      }
      function stop() {
        running = false;
        if (rafId) window.cancelAnimationFrame(rafId);
        rafId = null;
      }

      resize();
      window.addEventListener("resize", resize, { passive: true });
      if ("ResizeObserver" in window) new ResizeObserver(resize).observe(canvas);
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) stop();
        else start();
      });
      if ("IntersectionObserver" in window) {
        new IntersectionObserver((entries) => {
          visible = entries[0].isIntersecting;
          if (visible) start();
          else stop();
        }, { threshold: 0.01 }).observe(canvas);
      }
      start();
    }

    function initScrollReveals() {
      const nodes = Array.from(document.querySelectorAll(".reveal"));
      if (!nodes.length) return;
      if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
        nodes.forEach((n) => n.classList.add("is-visible"));
        return;
      }

      // Mark elements currently in/above the viewport visible immediately before enabling transitions
      const vh = window.innerHeight || document.documentElement.clientHeight || 800;
      nodes.forEach((n) => {
        const rect = n.getBoundingClientRect();
        if (rect.top < vh * 1.05) {
          n.classList.add("is-visible");
        }
      });

      document.documentElement.classList.add("sp-js-ready");

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.04, rootMargin: "0px 0px -10px 0px" }
      );

      nodes.forEach((n) => {
        if (!n.classList.contains("is-visible")) observer.observe(n);
      });

      // Safety fallback: ensure nothing stays hidden on short screens or instant anchor jumps
      window.addEventListener("hashchange", () => {
        nodes.forEach((n) => n.classList.add("is-visible"));
      }, { passive: true });
    }

    /**
     * Run one start-up step in isolation so a failure in any single widget (or an
     * offline / failing API) can never stop the rest of the page from opening.
     */
    function safeInit(label, fn, fallback = null) {
      try {
        return fn();
      } catch (err) {
        if (typeof console !== "undefined") console.warn("[SecurePixel] " + label + " failed to start:", err);
        return fallback;
      }
    }

    function bootstrap() {
      safeInit("initLiveRegions", initLiveRegions);
      safeInit("initNavigation", initNavigation);
      safeInit("initDualClock", initDualClock);
      safeInit("initPrivacyDialog", initPrivacyDialog);
      safeInit("initHeroCanvas", initHeroCanvas);
      safeInit("initScrollReveals", initScrollReveals);

      const stepperEls = {
        barEl: document.getElementById("workflow-stepper-bar"),
        modeLabelEl: document.getElementById("stepper-mode-label"),
        listEl: document.getElementById("stepper-bar-list"),
      };

      let resultsCtrl = null;
      let hideCtrl = null;
      let recoverCtrl = null;

      resultsCtrl = safeInit("initResultsController", () => initResultsController({
        onStartAgainHide: () => setActiveMode("hide"),
        onStartAgainRecover: () => setActiveMode("recover"),
      }));

      hideCtrl = safeInit("initHideController", () => initHideController({
        onHistoryRefresh: () => {
          const disc = document.getElementById("history-disclosure");
          if (disc && disc.open && resultsCtrl) resultsCtrl.refreshHistory();
        },
      }));

      recoverCtrl = safeInit("initRecoverController", () => initRecoverController({
        onHistoryRefresh: () => {
          const disc = document.getElementById("history-disclosure");
          if (disc && disc.open && resultsCtrl) resultsCtrl.refreshHistory();
        },
      }));

      // Hero & CTA task selector buttons (preserve entered info unless user resets)
      document.querySelectorAll("[data-select-mode]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const mode = btn.getAttribute("data-select-mode");
          if (mode === "hide") {
            setActiveMode("hide");
            scrollToSection("hide", "#hide-dropzone");
          } else if (mode === "recover") {
            setActiveMode("recover");
            scrollToSection("recover", "#recover-dropzone");
          }
        });
      });

      // Reactive store updates
      subscribe((state, slice) => {
        if (slice === "api" || slice === "all") {
          renderApiPills(state.apiStatus);
        }
        if (slice === "result" || slice === "all") {
          if (resultsCtrl) resultsCtrl.renderResult();
        }
        if (slice === "mode" || slice === "hide" || slice === "recover" || slice === "result" || slice === "all") {
          if (state.activeMode === "hide") {
            const step = computeHideStep({
              file: state.hide.file,
              message: state.hide.message,
              password: state.hide.password,
              isSubmitting: state.hide.isSubmitting,
              hasCompleteResult: state.result.type === "hide-success",
            });
            renderPersistentStepper(stepperEls, "hide", step);
          } else if (state.activeMode === "recover") {
            const step = computeRecoverStep({
              file: state.recover.file,
              password: state.recover.password,
              isSubmitting: state.recover.isSubmitting,
              hasRecoverResult: state.result.type === "recover-success",
            });
            renderPersistentStepper(stepperEls, "recover", step);
          } else {
            renderPersistentStepper(stepperEls, null, 1);
          }
        }
      });

      // Check backend health cleanly without throwing unhandled errors, and auto-retry while offline
      let apiRetryTimer = null;
      let apiCheckInFlight = false;

      function scheduleApiRetry() {
        if (apiRetryTimer) return;
        apiRetryTimer = window.setInterval(() => {
          if (document.hidden || getState().apiStatus === "online") {
            if (getState().apiStatus === "online" && apiRetryTimer) {
              window.clearInterval(apiRetryTimer);
              apiRetryTimer = null;
            }
            return;
          }
          runHealthCheck(false);
        }, 5000);
      }

      function runHealthCheck(showChecking = false) {
        if (apiCheckInFlight) return;
        apiCheckInFlight = true;
        if (showChecking) updateApiStatus("checking");
        checkApiHealth()
          .then(({ ok }) => {
            updateApiStatus(ok ? "online" : "offline");
            if (ok && apiRetryTimer) {
              window.clearInterval(apiRetryTimer);
              apiRetryTimer = null;
            } else if (!ok) {
              scheduleApiRetry();
            }
          })
          .catch(() => {
            updateApiStatus("offline");
            scheduleApiRetry();
          })
          .finally(() => {
            apiCheckInFlight = false;
          });
      }

      safeInit("renderApiPills", () => renderApiPills(getState().apiStatus));
      safeInit("runHealthCheck", () => runHealthCheck(false));

      // Allow clicking API badge to re-check backend status immediately
      document.querySelectorAll("[data-api-status-pill]").forEach((pill) => {
        pill.addEventListener("click", () => {
          runHealthCheck(true);
        });
      });

      // Ensure temporary object URLs are revoked when leaving page
      window.addEventListener("beforeunload", () => {
        revokeAllObjectUrls();
      });
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", bootstrap);
    } else {
      bootstrap();
    }

  };

  __spRequire("app.js");
})();