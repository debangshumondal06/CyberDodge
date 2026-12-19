/**
 * SecurePixel — Toast Notifications & Accessible Dialog Controller
 */

import { announce } from "../utils/accessibility.js";

export function showToast(message, tone = "info", durationMs = 4600) {
  const region = document.getElementById("toast-region");
  if (!region || !message) return;

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.dataset.tone = tone;
  toast.setAttribute("role", tone === "error" ? "alert" : "status");

  const icon = document.createElement("span");
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = tone === "success" ? "✓" : tone === "error" ? "!" : "i";
  icon.style.fontWeight = "700";

  const body = document.createElement("span");
  body.textContent = message;

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "toast-close";
  closeBtn.setAttribute("aria-label", "Dismiss notification");
  closeBtn.textContent = "×";

  const remove = () => {
    toast.remove();
  };

  closeBtn.addEventListener("click", remove);
  toast.append(icon, body, closeBtn);
  region.appendChild(toast);

  announce(message, tone === "error" ? "assertive" : "polite");

  if (durationMs > 0) {
    window.setTimeout(remove, durationMs);
  }
}

export function initPrivacyDialog() {
  const dialog = document.getElementById("privacy-dialog");
  if (!dialog) return;

  const openers = document.querySelectorAll("[data-open-privacy]");
  const closers = dialog.querySelectorAll("[data-close-dialog]");

  openers.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (typeof dialog.showModal === "function") {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
    });
  });

  closers.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    });
  });

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog && typeof dialog.close === "function") {
      dialog.close();
    }
  });
}

export function showConfirmDialog({ title, body, confirmLabel = "Confirm reset", onConfirm }) {
  const dialog = document.getElementById("confirm-dialog");
  const titleEl = document.getElementById("confirm-dialog-title");
  const bodyEl = document.getElementById("confirm-dialog-body");
  const confirmBtn = document.getElementById("confirm-dialog-accept");
  const cancelBtn = document.getElementById("confirm-dialog-cancel");

  if (!dialog || !confirmBtn || !cancelBtn) {
    if (window.confirm(`${title}\n\n${body}`)) onConfirm();
    return;
  }

  titleEl.textContent = title;
  bodyEl.textContent = body;
  confirmBtn.textContent = confirmLabel;

  const cleanup = () => {
    confirmBtn.removeEventListener("click", handleConfirm);
    cancelBtn.removeEventListener("click", handleCancel);
    dialog.removeEventListener("cancel", handleCancel);
  };

  const handleConfirm = () => {
    cleanup();
    dialog.close();
    onConfirm();
  };

  const handleCancel = () => {
    cleanup();
    if (dialog.open) dialog.close();
  };

  confirmBtn.addEventListener("click", handleConfirm);
  cancelBtn.addEventListener("click", handleCancel);
  dialog.addEventListener("cancel", handleCancel);
  dialog.showModal();
}
