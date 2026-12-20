/**
 * SecurePixel — Centralized HTTP API Client
 * Handles timeout, safe error normalization, empty/malformed responses,
 * and correlation IDs without exposing stack traces or sensitive payloads.
 */

import { APP_CONFIG } from "../config.js";

export class ApiError extends Error {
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

export async function apiRequest(path, { method = "GET", body = undefined, headers = {}, timeoutMs = APP_CONFIG.requestTimeoutMs } = {}) {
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

export { setActiveApiBase };

export function getDownloadUrl(filename) {
  const safeName = encodeURIComponent(String(filename || "").split(/[\\/]/).pop());
  return buildUrl(`${APP_CONFIG.endpoints.downloads}/${safeName}`);
}
