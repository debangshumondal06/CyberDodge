/**
 * SecurePixel — Client-Side Usability Validation
 * NOTE: Browser validation is strictly for immediate user feedback.
 * It is NOT a security boundary; the backend validates actual bytes,
 * dimensions, encryption parameters, and capacity authoritatively.
 */

import { APP_CONFIG } from "../config.js";
import { formatBytes } from "./formatters.js";

function getExtension(filename) {
  const value = String(filename || "");
  const dotIndex = value.lastIndexOf(".");
  return dotIndex >= 0 ? value.slice(dotIndex).toLowerCase() : "";
}

export function validateImageFile(file) {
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

export function validateImageDimensions(width, height) {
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

export function validateMessage(message) {
  if (typeof message !== "string" || !message.trim()) {
    return { valid: false, message: "Please enter a message to hide before continuing." };
  }
  return { valid: true, message: "" };
}

export function validatePassword(password) {
  const minLength = APP_CONFIG.credentials.minLength;
  if (typeof password !== "string" || password.length < minLength) {
    return {
      valid: false,
      message: `Password must be at least ${minLength} characters.`,
    };
  }
  return { valid: true, message: "" };
}
