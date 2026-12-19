/**
 * SecurePixel — Steganography Domain Service
 * Maps Hide, Extract, Health, and History operations to the verified FastAPI endpoints.
 * No cryptographic or LSB logic is implemented in the browser.
 */

import { APP_CONFIG } from "../config.js";
import { apiRequest, ApiError } from "./api-client.js";
import { createMockHideResponse, createMockExtractResponse } from "../mocks/api-fixtures.js";

export async function checkApiHealth() {
  if (APP_CONFIG.devMockMode) {
    return { ok: true, service: "Mock Adapter (Development Only)" };
  }
  const { data } = await apiRequest(APP_CONFIG.endpoints.health, {
    method: "GET",
    timeoutMs: APP_CONFIG.healthTimeoutMs,
  });
  return {
    ok: Boolean(data && data.status === "ok"),
    service: (data && data.service) || "SecurePixel API",
  };
}

export async function hideMessageRequest({ coverFile, message, password }) {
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

export async function extractMessageRequest({ stegoFile, password }) {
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

export async function fetchProcessingHistory() {
  if (APP_CONFIG.devMockMode) {
    return [];
  }
  const { data } = await apiRequest(APP_CONFIG.endpoints.history, {
    method: "GET",
    timeoutMs: 10_000,
  });
  return Array.isArray(data) ? data : [];
}
