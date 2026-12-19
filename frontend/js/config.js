/**
 * SecurePixel — Non-secret UI & Backend API Contract Configuration (CV-P03-021)
 * Mirrors the verified FastAPI backend contract in backend/main.py & schemas.py.
 * Do NOT store secrets, credentials, or user data here.
 */

const runtimeOverride = typeof window !== "undefined" ? (window.__SECUREPIXEL_CONFIG__ || {}) : {};

function resolveApiBaseUrl() {
  if (typeof runtimeOverride.apiBaseUrl === "string") {
    return runtimeOverride.apiBaseUrl.replace(/\/+$/, "");
  }
  if (typeof window !== "undefined" && window.location.protocol === "file:") {
    return "http://127.0.0.1:8000";
  }
  return "";
}

export const APP_CONFIG = Object.freeze({
  projectCode: "CV-P03-021",
  projectName: "SecurePixel",
  prototypeVersion: "1.0.0",
  apiBaseUrl: resolveApiBaseUrl(),
  requestTimeoutMs: 45_000,
  healthTimeoutMs: 6_000,

  endpoints: Object.freeze({
    health: "/api/health",
    hide: "/api/hide",
    extract: "/api/extract",
    history: "/api/history",
    downloads: "/downloads",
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
