/**
 * SecurePixel — Application Bootstrap (CV-P03-021)
 * Connects navigation, subtle hero optical pixel canvas, workflow controllers,
 * persistent progress stepper, backend health status, scroll reveals, and cleanup.
 */

import { subscribe, getState, updateApiStatus, setActiveMode } from "./state/store.js";
import { computeHideStep, computeRecoverStep } from "./state/workflow-state.js";
import { checkApiHealth } from "./services/stego-service.js";
import { initNavigation } from "./components/navigation.js";
import { initDualClock } from "./components/dual-clock.js";
import { renderPersistentStepper } from "./components/stepper.js";
import { initPrivacyDialog } from "./components/toast-and-dialog.js";
import { initHideController } from "./workflows/hide-controller.js";
import { initRecoverController } from "./workflows/recover-controller.js";
import { initResultsController } from "./workflows/results-controller.js";
import { initLiveRegions, prefersReducedMotion, scrollToSection } from "./utils/accessibility.js";
import { revokeAllObjectUrls } from "./utils/cleanup.js";

function renderApiPills(status) {
  const pills = document.querySelectorAll("[data-api-status-pill]");
  const labelMap = {
    checking: "Checking",
    online: "Online",
    offline: "Offline",
  };
  const titleMap = {
    checking: "Checking backend API connectivity…",
    online: "Backend API is online — click to re-check",
    offline: "Backend API is offline — UI preview works locally; click to retry",
  };
  pills.forEach((pill) => {
    pill.dataset.state = status;
    pill.title = titleMap[status] || "Backend API status";
    const textEl = pill.querySelector(".api-pill-text");
    if (textEl) textEl.textContent = labelMap[status] || "API";
  });
}

function initHeroCanvas() {
  const canvas = document.getElementById("hero-pixel-canvas");
  if (!canvas || prefersReducedMotion()) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const cols = 20;
  const rows = 15;
  const cells = [];

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      // Deterministic pseudo-texture bias toward central architectural plate
      const dist = Math.hypot((c - cols * 0.54) / cols, (r - rows * 0.46) / rows);
      if (dist < 0.42 && ((r * 7 + c * 13) % 11) < 3) {
        cells.push({
          c,
          r,
          phase: (c * 0.45 + r * 0.65) % (Math.PI * 2),
          speed: 0.45 + ((c + r) % 4) * 0.14,
          brass: (c + r) % 5 === 0,
        });
      }
    }
  }

  let rafId = null;
  let running = true;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(now) {
    if (!running) return;
    const rect = canvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    const cw = w / cols;
    const ch = h / rows;

    ctx.clearRect(0, 0, w, h);

    const t = now * 0.001;
    cells.forEach((cell) => {
      const wave = (Math.sin(t * cell.speed + cell.phase) + 1) * 0.5;
      const alpha = 0.04 + wave * 0.24;
      ctx.fillStyle = cell.brass
        ? `rgba(217, 186, 97, ${alpha.toFixed(3)})`
        : `rgba(244, 240, 230, ${(alpha * 0.5).toFixed(3)})`;
      ctx.fillRect(
        Math.floor(cell.c * cw) + 2,
        Math.floor(cell.r * ch) + 2,
        Math.max(2, Math.floor(cw) - 4),
        Math.max(2, Math.floor(ch) - 4)
      );
    });

    rafId = window.requestAnimationFrame(draw);
  }

  resize();
  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      running = false;
      if (rafId) window.cancelAnimationFrame(rafId);
    } else if (!running && !prefersReducedMotion()) {
      running = true;
      rafId = window.requestAnimationFrame(draw);
    }
  });

  rafId = window.requestAnimationFrame(draw);
}

function initScrollReveals() {
  const nodes = Array.from(document.querySelectorAll(".reveal"));
  if (!nodes.length) return;
  if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
    nodes.forEach((n) => n.classList.add("is-visible"));
    return;
  }

  // Mark elements currently in/above the viewport visible immediately before enabling transitions
  const vh = window.innerHeight || document.documentElement.clientHeight || 800;
  nodes.forEach((n) => {
    const rect = n.getBoundingClientRect();
    if (rect.top < vh * 1.05) {
      n.classList.add("is-visible");
    }
  });

  document.documentElement.classList.add("sp-js-ready");

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.04, rootMargin: "0px 0px -10px 0px" }
  );

  nodes.forEach((n) => {
    if (!n.classList.contains("is-visible")) observer.observe(n);
  });

  // Safety fallback: ensure nothing stays hidden on short screens or instant anchor jumps
  window.addEventListener("hashchange", () => {
    nodes.forEach((n) => n.classList.add("is-visible"));
  }, { passive: true });
}

/**
 * Run one start-up step in isolation so a failure in any single widget (or an
 * offline / failing API) can never stop the rest of the page from opening.
 */
function safeInit(label, fn, fallback = null) {
  try {
    return fn();
  } catch (err) {
    if (typeof console !== "undefined") console.warn("[SecurePixel] " + label + " failed to start:", err);
    return fallback;
  }
}

function bootstrap() {
  safeInit("initLiveRegions", initLiveRegions);
  safeInit("initNavigation", initNavigation);
  safeInit("initDualClock", initDualClock);
  safeInit("initPrivacyDialog", initPrivacyDialog);
  safeInit("initHeroCanvas", initHeroCanvas);
  safeInit("initScrollReveals", initScrollReveals);

  const stepperEls = {
    barEl: document.getElementById("workflow-stepper-bar"),
    modeLabelEl: document.getElementById("stepper-mode-label"),
    listEl: document.getElementById("stepper-bar-list"),
  };

  let resultsCtrl = null;
  let hideCtrl = null;
  let recoverCtrl = null;

  resultsCtrl = safeInit("initResultsController", () => initResultsController({
    onStartAgainHide: () => setActiveMode("hide"),
    onStartAgainRecover: () => setActiveMode("recover"),
  }));

  hideCtrl = safeInit("initHideController", () => initHideController({
    onHistoryRefresh: () => {
      const disc = document.getElementById("history-disclosure");
      if (disc && disc.open && resultsCtrl) resultsCtrl.refreshHistory();
    },
  }));

  recoverCtrl = safeInit("initRecoverController", () => initRecoverController({
    onHistoryRefresh: () => {
      const disc = document.getElementById("history-disclosure");
      if (disc && disc.open && resultsCtrl) resultsCtrl.refreshHistory();
    },
  }));

  // Hero & CTA task selector buttons (preserve entered info unless user resets)
  document.querySelectorAll("[data-select-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.getAttribute("data-select-mode");
      if (mode === "hide") {
        setActiveMode("hide");
        scrollToSection("hide", "#hide-dropzone");
      } else if (mode === "recover") {
        setActiveMode("recover");
        scrollToSection("recover", "#recover-dropzone");
      }
    });
  });

  // Reactive store updates
  subscribe((state, slice) => {
    if (slice === "api" || slice === "all") {
      renderApiPills(state.apiStatus);
    }
    if (slice === "result" || slice === "all") {
      if (resultsCtrl) resultsCtrl.renderResult();
    }
    if (slice === "mode" || slice === "hide" || slice === "recover" || slice === "result" || slice === "all") {
      if (state.activeMode === "hide") {
        const step = computeHideStep({
          file: state.hide.file,
          message: state.hide.message,
          password: state.hide.password,
          isSubmitting: state.hide.isSubmitting,
          hasCompleteResult: state.result.type === "hide-success",
        });
        renderPersistentStepper(stepperEls, "hide", step);
      } else if (state.activeMode === "recover") {
        const step = computeRecoverStep({
          file: state.recover.file,
          password: state.recover.password,
          isSubmitting: state.recover.isSubmitting,
          hasRecoverResult: state.result.type === "recover-success",
        });
        renderPersistentStepper(stepperEls, "recover", step);
      } else {
        renderPersistentStepper(stepperEls, null, 1);
      }
    }
  });

  // Check backend health cleanly without throwing unhandled errors, and auto-retry while offline
  let apiRetryTimer = null;
  let apiCheckInFlight = false;

  function scheduleApiRetry() {
    if (apiRetryTimer) return;
    apiRetryTimer = window.setInterval(() => {
      if (document.hidden || getState().apiStatus === "online") {
        if (getState().apiStatus === "online" && apiRetryTimer) {
          window.clearInterval(apiRetryTimer);
          apiRetryTimer = null;
        }
        return;
      }
      runHealthCheck(false);
    }, 5000);
  }

  function runHealthCheck(showChecking = false) {
    if (apiCheckInFlight) return;
    apiCheckInFlight = true;
    if (showChecking) updateApiStatus("checking");
    checkApiHealth()
      .then(({ ok }) => {
        updateApiStatus(ok ? "online" : "offline");
        if (ok && apiRetryTimer) {
          window.clearInterval(apiRetryTimer);
          apiRetryTimer = null;
        } else if (!ok) {
          scheduleApiRetry();
        }
      })
      .catch(() => {
        updateApiStatus("offline");
        scheduleApiRetry();
      })
      .finally(() => {
        apiCheckInFlight = false;
      });
  }

  safeInit("renderApiPills", () => renderApiPills(getState().apiStatus));
  safeInit("runHealthCheck", () => runHealthCheck(false));

  // Allow clicking API badge to re-check backend status immediately
  document.querySelectorAll("[data-api-status-pill]").forEach((pill) => {
    pill.addEventListener("click", () => {
      runHealthCheck(true);
    });
  });

  // Ensure temporary object URLs are revoked when leaving page
  window.addEventListener("beforeunload", () => {
    revokeAllObjectUrls();
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootstrap);
} else {
  bootstrap();
}
