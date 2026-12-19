/**
 * SecurePixel — Accessibility Helpers
 * Live region announcements, safe reduced-motion check, smooth focus & scroll.
 */

let politeRegion = null;
let assertiveRegion = null;

export function initLiveRegions() {
  politeRegion = document.getElementById("live-region-polite");
  assertiveRegion = document.getElementById("live-region-assertive");
}

export function announce(message, priority = "polite") {
  const target = priority === "assertive" ? assertiveRegion : politeRegion;
  if (!target || !message) return;
  target.textContent = "";
  window.setTimeout(() => {
    target.textContent = message;
  }, 30);
}

export function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function scrollToSection(sectionId, focusTargetSelector = null) {
  const el = document.getElementById(sectionId);
  if (!el) return;
  el.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });

  if (focusTargetSelector) {
    window.setTimeout(() => {
      const target = el.querySelector(focusTargetSelector) || el;
      if (target && typeof target.focus === "function") {
        if (!target.hasAttribute("tabindex") && !/^(INPUT|TEXTAREA|BUTTON|A|SELECT)$/.test(target.tagName)) {
          target.setAttribute("tabindex", "-1");
        }
        target.focus({ preventScroll: true });
      }
    }, prefersReducedMotion() ? 0 : 420);
  }
}

export function setFieldError(inputEl, errorEl, message) {
  if (!inputEl || !errorEl) return;
  if (message) {
    inputEl.setAttribute("aria-invalid", "true");
    errorEl.textContent = message;
    errorEl.hidden = false;
  } else {
    inputEl.removeAttribute("aria-invalid");
    errorEl.textContent = "";
    errorEl.hidden = true;
  }
}
