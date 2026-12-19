/**
 * SecurePixel — Recover a Message Workflow Controller
 * Dedicated, uncluttered workflow separate from Hide.
 * Warns about lossy edits/screenshots and requires explicit confirmation
 * before revealing recovered text on-screen in Results & quality.
 */

import {
  getState,
  patchRecover,
  patchResult,
  setActiveMode,
  hasUnsavedRecoverInput,
  resetRecoverSlice,
} from "../state/store.js";
import { extractMessageRequest } from "../services/stego-service.js";
import { initUploadDropzone } from "../components/upload-dropzone.js";
import { renderFilePreview } from "../components/file-preview.js";
import { initPasswordField, resetPasswordFieldVisibility } from "../components/password-field.js";
import { showToast, showConfirmDialog } from "../components/toast-and-dialog.js";
import { validatePassword } from "../utils/validation.js";
import { announce, scrollToSection, setFieldError } from "../utils/accessibility.js";
import { revokeTrackedObjectUrl, clearInputElement } from "../utils/cleanup.js";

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

export function initRecoverController({ onHistoryRefresh }) {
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
