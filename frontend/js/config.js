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

export const APP_CONFIG = Object.freeze({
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
