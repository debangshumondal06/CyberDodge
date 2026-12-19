/**
 * SecurePixel — File Preview Card Renderer
 */

import { formatBytes, truncateFilename } from "../utils/formatters.js";

export function renderFilePreview({ previewEl, imgEl, nameEl, sizeEl, dimsEl, formatEl }, fileState) {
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
