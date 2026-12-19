/**
 * SecurePixel — Hide a Message Workflow Controller
 * Coordinates cover-image selection, message/password usability checks,
 * non-secret review summary, duplicate-submit guard, real POST /api/hide call,
 * error handling with preserved inputs, and safe cleanup.
 */

import {
  getState,
  patchHide,
  patchResult,
  setActiveMode,
  hasUnsavedHideInput,
  resetHideSlice,
} from "../state/store.js";
import { computeHideStep } from "../state/workflow-state.js";
import { hideMessageRequest } from "../services/stego-service.js";
import { initUploadDropzone } from "../components/upload-dropzone.js";
import { renderFilePreview } from "../components/file-preview.js";
import { renderInlineHideStepper } from "../components/stepper.js";
import { initPasswordField, resetPasswordFieldVisibility } from "../components/password-field.js";
import { showToast, showConfirmDialog } from "../components/toast-and-dialog.js";
import { validateMessage, validatePassword } from "../utils/validation.js";
import { formatBytes, formatUtf8ByteLength, truncateFilename } from "../utils/formatters.js";
import { announce, scrollToSection, setFieldError } from "../utils/accessibility.js";
import { revokeTrackedObjectUrl, clearInputElement } from "../utils/cleanup.js";

const STATUS_META = Object.freeze({
  ready: { label: "Ready", icon: "○" },
  uploading: { label: "Uploading", icon: "↑" },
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

export function initHideController({ onHistoryRefresh }) {
  const form = document.getElementById("hide-form");
  const dropzoneEl = document.getElementById("hide-dropzone");
  const fileInput = document.getElementById("hide-file-input");
  const browseBtn = document.getElementById("hide-browse-btn");
  const fileErrorEl = document.getElementById("hide-file-error");
  const previewEls = {
    previewEl: document.getElementById("hide-file-preview"),
    imgEl: document.getElementById("hide-preview-img"),
    nameEl: document.getElementById("hide-preview-name"),
    sizeEl: document.getElementById("hide-preview-size"),
    dimsEl: document.getElementById("hide-preview-dims"),
    formatEl: document.getElementById("hide-preview-format"),
  };
  const replaceBtn = document.getElementById("hide-replace-btn");
  const removeBtn = document.getElementById("hide-remove-btn");

  const messageInput = document.getElementById("hide-message");
  const messageCountEl = document.getElementById("hide-message-count");
  const messageErrorEl = document.getElementById("hide-message-error");

  const passwordInput = document.getElementById("hide-password");
  const passwordToggleBtn = document.getElementById("hide-password-toggle");
  const passwordErrorEl = document.getElementById("hide-password-error");

  const inlineStepper = document.getElementById("hide-inline-stepper");
  const statusBadge = document.getElementById("hide-status-badge");
  const processingBanner = document.getElementById("hide-processing-banner");
  const errorBanner = document.getElementById("hide-error-banner");
  const errorText = document.getElementById("hide-error-text");
  const errorReqId = document.getElementById("hide-error-reqid");

  const reviewImage = document.getElementById("review-image-val");
  const reviewLength = document.getElementById("review-length-val");
  const reviewAuth = document.getElementById("review-auth-val");
  const reviewStatus = document.getElementById("review-status-val");

  const submitBtn = document.getElementById("hide-submit-btn");
  const resetBtn = document.getElementById("hide-reset-btn");

  initPasswordField({ inputEl: passwordInput, toggleBtn: passwordToggleBtn });

  function clearHideErrorBanner() {
    if (errorBanner) errorBanner.hidden = true;
    if (errorText) errorText.textContent = "";
    if (errorReqId) {
      errorReqId.textContent = "";
      errorReqId.hidden = true;
    }
  }

  function showHideErrorBanner(message, requestId = null) {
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
    const { hide, result } = getState();
    const isComplete = result.type === "hide-success" && !hide.isSubmitting;
    const step = computeHideStep({
      file: hide.file,
      message: hide.message,
      password: hide.password,
      isSubmitting: hide.isSubmitting,
      hasCompleteResult: isComplete,
    });

    if (hide.step !== step) {
      hide.step = step;
    }

    renderInlineHideStepper(inlineStepper, step, isComplete);
    setStatusBadge(statusBadge, hide.status);

    // Update message byte + char counter (never logs content)
    if (messageCountEl) {
      const chars = hide.message.length;
      const bytes = formatUtf8ByteLength(hide.message);
      messageCountEl.textContent = `${chars.toLocaleString()} chars · ${bytes.toLocaleString()} UTF-8 bytes`;
    }

    // Update non-secret review summary (NEVER echoes message plaintext!)
    if (reviewImage) {
      reviewImage.textContent = hide.metadata
        ? `${truncateFilename(hide.metadata.name, 26)} (${hide.metadata.width} × ${hide.metadata.height} px, ${formatBytes(hide.metadata.size)})`
        : "Not selected yet";
    }
    if (reviewLength) {
      const bytes = formatUtf8ByteLength(hide.message);
      reviewLength.textContent = hide.message.trim()
        ? `${hide.message.length.toLocaleString()} characters (${bytes.toLocaleString()} bytes) — content hidden`
        : "Not entered yet";
    }
    if (reviewAuth) {
      reviewAuth.textContent = hide.password.length >= 8
        ? "Entered (≥ 8 chars; masked)"
        : "Required (min 8 chars)";
    }
    if (reviewStatus) {
      const ready = Boolean(hide.file && hide.message.trim() && hide.password.length >= 8);
      reviewStatus.textContent = hide.isSubmitting
        ? "Sending to backend service…"
        : ready
          ? "Ready to encrypt & embed"
          : "Complete inputs above";
    }

    // Processing state & duplicate-submit protection
    if (processingBanner) processingBanner.hidden = !hide.isSubmitting;
    if (submitBtn) {
      submitBtn.disabled = hide.isSubmitting;
      submitBtn.innerHTML = hide.isSubmitting
        ? `<span class="btn-spinner" aria-hidden="true"></span><span>Encrypting &amp; embedding…</span>`
        : `<span>Encrypt &amp; embed</span><span aria-hidden="true">→</span>`;
    }
    if (resetBtn) resetBtn.disabled = hide.isSubmitting;
  }

  function removeCoverFile() {
    const { hide, result } = getState();
    // Only revoke if not actively used by the visible comparison view
    if (hide.previewUrl && hide.previewUrl !== result.originalPreviewUrl) {
      revokeTrackedObjectUrl(hide.previewUrl);
    }
    clearInputElement(fileInput);
    patchHide({ file: null, previewUrl: null, metadata: null, status: "ready" });
    renderFilePreview(previewEls, null);
    if (dropzoneEl) dropzoneEl.hidden = false;
    setFieldError(dropzoneEl, fileErrorEl, "");
    syncUI();
    announce("Cover image removed.");
  }

  function performReset() {
    const { hide, result } = getState();
    if (hide.previewUrl && hide.previewUrl !== result.originalPreviewUrl) {
      revokeTrackedObjectUrl(hide.previewUrl);
    }
    clearInputElement(fileInput);
    if (messageInput) messageInput.value = "";
    if (passwordInput) passwordInput.value = "";
    resetPasswordFieldVisibility(passwordInput, passwordToggleBtn);
    setFieldError(dropzoneEl, fileErrorEl, "");
    setFieldError(messageInput, messageErrorEl, "");
    setFieldError(passwordInput, passwordErrorEl, "");
    clearHideErrorBanner();
    resetHideSlice();
    renderFilePreview(previewEls, null);
    if (dropzoneEl) dropzoneEl.hidden = false;
    syncUI();
    showToast("Hide form cleared.", "info");
  }

  initUploadDropzone({
    dropzoneEl,
    inputEl: fileInput,
    browseBtn,
    onFileAccepted: ({ file, previewUrl, metadata }) => {
      const prevUrl = getState().hide.previewUrl;
      const resultUrl = getState().result.originalPreviewUrl;
      if (prevUrl && prevUrl !== resultUrl) {
        revokeTrackedObjectUrl(prevUrl);
      }
      setActiveMode("hide");
      setFieldError(dropzoneEl, fileErrorEl, "");
      clearHideErrorBanner();
      patchHide({ file, previewUrl, metadata, status: "ready", error: null });
      renderFilePreview(previewEls, { previewUrl, metadata });
      if (dropzoneEl) dropzoneEl.hidden = true;
      syncUI();
      announce(`Cover image selected: ${metadata.name}, ${metadata.width} by ${metadata.height} pixels.`);
    },
    onError: (msg) => {
      setFieldError(dropzoneEl, fileErrorEl, msg);
      patchHide({ status: "attention" });
      syncUI();
      announce(msg, "assertive");
    },
  });

  if (replaceBtn) {
    replaceBtn.addEventListener("click", () => fileInput && fileInput.click());
  }
  if (removeBtn) {
    removeBtn.addEventListener("click", removeCoverFile);
  }

  if (messageInput) {
    messageInput.addEventListener("input", () => {
      setActiveMode("hide");
      patchHide({ message: messageInput.value, status: "ready" });
      if (messageInput.getAttribute("aria-invalid") === "true" && validateMessage(messageInput.value).valid) {
        setFieldError(messageInput, messageErrorEl, "");
      }
      syncUI();
    });
  }

  if (passwordInput) {
    passwordInput.addEventListener("input", () => {
      setActiveMode("hide");
      patchHide({ password: passwordInput.value, status: "ready" });
      if (passwordInput.getAttribute("aria-invalid") === "true" && validatePassword(passwordInput.value).valid) {
        setFieldError(passwordInput, passwordErrorEl, "");
      }
      syncUI();
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (hasUnsavedHideInput()) {
        showConfirmDialog({
          title: "Clear Hide workflow inputs?",
          body: "Your selected cover image, drafted message, and password will be removed from this browser session.",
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
      const { hide } = getState();
      if (hide.isSubmitting) return; // Prevent duplicate submissions

      setActiveMode("hide");
      clearHideErrorBanner();

      let hasError = false;
      if (!hide.file) {
        setFieldError(dropzoneEl, fileErrorEl, "Please select a PNG or BMP cover image.");
        hasError = true;
      } else {
        setFieldError(dropzoneEl, fileErrorEl, "");
      }

      const msgCheck = validateMessage(hide.message);
      setFieldError(messageInput, messageErrorEl, msgCheck.valid ? "" : msgCheck.message);
      if (!msgCheck.valid) hasError = true;

      const pwCheck = validatePassword(hide.password);
      setFieldError(passwordInput, passwordErrorEl, pwCheck.valid ? "" : pwCheck.message);
      if (!pwCheck.valid) hasError = true;

      if (hasError) {
        patchHide({ status: "attention" });
        syncUI();
        announce("Please review the highlighted fields before submitting.", "assertive");
        const firstInvalid = form.querySelector("[aria-invalid='true']");
        if (firstInvalid && typeof firstInvalid.focus === "function") firstInvalid.focus();
        return;
      }

      // Preserve a safe object URL snapshot for comparison in Results
      const originalPreviewSnapshot = hide.previewUrl;

      patchHide({ isSubmitting: true, status: "processing", error: null });
      syncUI();
      announce("Uploading image and requesting server-side encryption and adaptive-LSB embedding.");

      try {
        const res = await hideMessageRequest({
          coverFile: hide.file,
          message: hide.message,
          password: hide.password,
        });

        // Clear password input immediately after successful submission for hygiene
        if (passwordInput) passwordInput.value = "";
        resetPasswordFieldVisibility(passwordInput, passwordToggleBtn);

        patchHide({
          isSubmitting: false,
          status: "complete",
          password: "",
          requestId: res.requestId || null,
        });

        // Clean up any previous result object URL if distinct
        const prevResultUrl = getState().result.originalPreviewUrl;
        if (prevResultUrl && prevResultUrl !== originalPreviewSnapshot && prevResultUrl !== getState().hide.previewUrl) {
          revokeTrackedObjectUrl(prevResultUrl);
        }

        patchResult({
          type: "hide-success",
          sourceMode: "hide",
          originalPreviewUrl: originalPreviewSnapshot,
          stegoDataUri: res.imageBase64,
          stegoFilename: res.filename,
          metrics: res.metrics,
          recoveredMessage: null,
          isMessageRevealed: false,
          error: null,
          timestamp: new Date().toISOString(),
        });

        syncUI();
        showToast("Stego image generated successfully.", "success");
        if (typeof onHistoryRefresh === "function") onHistoryRefresh();
        scrollToSection("results", "#results-heading");
      } catch (err) {
        const friendly = err && err.message ? err.message : "Could not encrypt and embed the message.";
        const reqId = err && err.requestId ? err.requestId : null;
        patchHide({ isSubmitting: false, status: "attention", error: { message: friendly, requestId: reqId } });
        showHideErrorBanner(friendly, reqId);
        syncUI();
        showToast(friendly, "error", 6200);
      }
    });
  }

  syncUI();

  return { syncUI, performReset };
}
