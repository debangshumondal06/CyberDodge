/**
 * SecurePixel — Cleanup & Memory Hygiene Utilities
 * Revokes temporary object URLs and clears sensitive values from inputs/memory.
 */

const trackedUrls = new Set();

export function createTrackedObjectUrl(fileOrBlob) {
  const url = URL.createObjectURL(fileOrBlob);
  trackedUrls.add(url);
  return url;
}

export function revokeTrackedObjectUrl(url) {
  if (!url || typeof url !== "string" || !url.startsWith("blob:")) return;
  if (trackedUrls.has(url)) {
    URL.revokeObjectURL(url);
    trackedUrls.delete(url);
  }
}

export function revokeAllObjectUrls() {
  trackedUrls.forEach((url) => URL.revokeObjectURL(url));
  trackedUrls.clear();
}

export function clearInputElement(inputEl) {
  if (!inputEl) return;
  inputEl.value = "";
}
