/**
 * SecurePixel — Safe Stego Image Download Service
 * Validates URL safety, triggers lossless PNG download, and falls back gracefully
 * if the server download route fails.
 */

import { getDownloadUrl } from "./api-client.js";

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

export async function downloadStegoImage({ filename, dataUri }) {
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
