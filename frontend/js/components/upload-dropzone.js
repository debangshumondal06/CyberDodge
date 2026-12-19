/**
 * SecurePixel — Accessible Upload Dropzone Component
 * Supports click-to-browse, drag/drop, keyboard activation, safe local image
 * dimension inspection, and immediate usability error feedback.
 */

import { validateImageFile, validateImageDimensions } from "../utils/validation.js";
import { createTrackedObjectUrl, revokeTrackedObjectUrl } from "../utils/cleanup.js";

function inspectImageDimensions(objectUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("The selected file could not be decoded as a valid image."));
    img.src = objectUrl;
  });
}

export function initUploadDropzone({ dropzoneEl, inputEl, browseBtn, onFileAccepted, onError }) {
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
