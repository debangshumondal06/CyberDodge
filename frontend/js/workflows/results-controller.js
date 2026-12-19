/**
 * SecurePixel — Results & Quality Controller
 * Renders server-verified Hide outputs (comparison + metrics + safe download)
 * and Recover outputs (masked by default, reveal-gated copy, Clear Result),
 * plus collapsible metadata-only operational history from GET /api/history.
 */

import { getState, patchResult, clearResultSlice } from "../state/store.js";
import { initImageComparison } from "../components/image-comparison.js";
import { renderMetricsPanel } from "../components/metric-panel.js";
import { downloadStegoImage } from "../services/download-service.js";
import { fetchProcessingHistory } from "../services/stego-service.js";
import { showToast } from "../components/toast-and-dialog.js";
import { announce, scrollToSection } from "../utils/accessibility.js";
import { formatTimestamp, truncateFilename } from "../utils/formatters.js";
import { revokeTrackedObjectUrl } from "../utils/cleanup.js";

export function initResultsController({ onStartAgainHide, onStartAgainRecover }) {
  const emptyState = document.getElementById("results-empty");
  const hideOutcome = document.getElementById("results-hide-outcome");
  const recoverOutcome = document.getElementById("results-recover-outcome");
  const resultsStatusBadge = document.getElementById("results-status-badge");

  // Hide outcome elements
  const hideFilenameEl = document.getElementById("result-stego-filename");
  const hideTimestampEl = document.getElementById("result-hide-timestamp");
  const downloadBtn = document.getElementById("result-download-btn");
  const downloadHintEl = document.getElementById("result-download-feedback");
  const sendToRecoverBtn = document.getElementById("result-try-recover-btn");
  const clearHideResultBtn = document.getElementById("result-hide-clear-btn");

  const origSliderImg = document.getElementById("compare-orig-img");
  const stegoSliderImg = document.getElementById("compare-stego-img");
  const origSideImg = document.getElementById("side-orig-img");
  const stegoSideImg = document.getElementById("side-stego-img");
  const metricsGrid = document.getElementById("results-metrics-grid");

  // Recover outcome elements
  const recoverTimestampEl = document.getElementById("result-recover-timestamp");
  const maskedBox = document.getElementById("recovered-masked-box");
  const revealedBox = document.getElementById("recovered-revealed-box");
  const recoveredTextEl = document.getElementById("recovered-plaintext-content");
  const revealBtn = document.getElementById("reveal-message-btn");
  const hideAgainBtn = document.getElementById("remask-message-btn");
  const copyBtn = document.getElementById("copy-message-btn");
  const copyFeedbackEl = document.getElementById("copy-feedback");
  const clearRecoverBtn = document.getElementById("clear-recover-result-btn");
  const recoverAgainBtn = document.getElementById("result-recover-again-btn");

  // History elements
  const historyDisclosure = document.getElementById("history-disclosure");
  const historyRefreshBtn = document.getElementById("history-refresh-btn");
  const historyBody = document.getElementById("history-table-body");
  const historyEmpty = document.getElementById("history-empty-note");
  const historyTableWrap = document.getElementById("history-table-wrap");

  const comparison = initImageComparison({
    sliderBtn: document.getElementById("compare-mode-slider"),
    sideBySideBtn: document.getElementById("compare-mode-side"),
    sliderView: document.getElementById("compare-slider-view"),
    sideBySideView: document.getElementById("compare-side-view"),
    stageEl: document.getElementById("compare-slider-stage"),
    overlayEl: document.getElementById("compare-overlay"),
    dividerEl: document.getElementById("compare-divider"),
    handleEl: document.getElementById("compare-handle"),
    rangeInput: document.getElementById("compare-range-input"),
    percentLabel: document.getElementById("compare-percent-label"),
  });

  function setStatus(key, label, icon) {
    if (!resultsStatusBadge) return;
    resultsStatusBadge.dataset.status = key;
    resultsStatusBadge.innerHTML = `<span aria-hidden="true">${icon}</span><span>${label}</span>`;
  }

  function renderResult() {
    const { result } = getState();

    if (!result.type) {
      emptyState.hidden = false;
      hideOutcome.hidden = true;
      recoverOutcome.hidden = true;
      setStatus("ready", "Awaiting result", "○");
      return;
    }

    emptyState.hidden = true;

    if (result.type === "hide-success") {
      hideOutcome.hidden = false;
      recoverOutcome.hidden = true;
      setStatus("complete", "Complete", "✓");

      if (hideFilenameEl) {
        hideFilenameEl.textContent = result.stegoFilename || "securepixel_output.png";
      }
      if (hideTimestampEl) {
        hideTimestampEl.textContent = `Completed ${formatTimestamp(result.timestamp)}`;
      }
      if (downloadHintEl) downloadHintEl.textContent = "";

      if (origSliderImg && result.originalPreviewUrl) {
        origSliderImg.src = result.originalPreviewUrl;
      }
      if (origSideImg && result.originalPreviewUrl) {
        origSideImg.src = result.originalPreviewUrl;
      }
      if (stegoSliderImg && result.stegoDataUri) {
        stegoSliderImg.src = result.stegoDataUri;
      }
      if (stegoSideImg && result.stegoDataUri) {
        stegoSideImg.src = result.stegoDataUri;
      }

      if (downloadBtn) {
        downloadBtn.disabled = !result.stegoDataUri && !result.stegoFilename;
      }

      comparison.setPercent(50);
      renderMetricsPanel(metricsGrid, result.metrics);
      announce("Stego image and verified quality metrics are ready in the Results section.");
      return;
    }

    if (result.type === "recover-success") {
      hideOutcome.hidden = true;
      recoverOutcome.hidden = false;
      setStatus("complete", "Authenticated", "✓");

      if (recoverTimestampEl) {
        recoverTimestampEl.textContent = `Authenticated ${formatTimestamp(result.timestamp)}`;
      }

      const revealed = Boolean(result.isMessageRevealed);
      if (maskedBox) maskedBox.hidden = revealed;
      if (revealedBox) revealedBox.hidden = !revealed;
      if (copyBtn) copyBtn.disabled = !revealed;
      if (copyFeedbackEl) copyFeedbackEl.textContent = "";

      if (recoveredTextEl) {
        // Populate textContent only when revealed; clear from DOM when masked
        recoveredTextEl.textContent = revealed ? (result.recoveredMessage || "") : "";
      }
      return;
    }
  }

  function clearCurrentResult() {
    const { result, hide } = getState();
    if (result.originalPreviewUrl && result.originalPreviewUrl !== hide.previewUrl) {
      revokeTrackedObjectUrl(result.originalPreviewUrl);
    }
    if (recoveredTextEl) recoveredTextEl.textContent = "";
    if (origSliderImg) origSliderImg.removeAttribute("src");
    if (stegoSliderImg) stegoSliderImg.removeAttribute("src");
    if (origSideImg) origSideImg.removeAttribute("src");
    if (stegoSideImg) stegoSideImg.removeAttribute("src");
    if (metricsGrid) metricsGrid.innerHTML = "";
    clearResultSlice();
    renderResult();
    showToast("Result cleared from this session.", "info");
    announce("Session result and any displayed content have been cleared.");
  }

  if (downloadBtn) {
    downloadBtn.addEventListener("click", async () => {
      const { result } = getState();
      downloadBtn.disabled = true;
      if (downloadHintEl) downloadHintEl.textContent = "Preparing lossless PNG download…";
      try {
        const res = await downloadStegoImage({
          filename: result.stegoFilename,
          dataUri: result.stegoDataUri,
        });
        if (downloadHintEl) downloadHintEl.textContent = `Saved ${res.filename}. Keep it as PNG/BMP to preserve embedded bits.`;
        showToast(`Downloaded ${res.filename}`, "success");
      } catch (err) {
        const msg = err && err.message ? err.message : "Download failed. Please try again.";
        if (downloadHintEl) downloadHintEl.textContent = msg;
        showToast(msg, "error");
      } finally {
        downloadBtn.disabled = false;
      }
    });
  }

  if (revealBtn) {
    revealBtn.addEventListener("click", () => {
      patchResult({ isMessageRevealed: true });
      renderResult();
      announce("Recovered message revealed on screen.");
    });
  }

  if (hideAgainBtn) {
    hideAgainBtn.addEventListener("click", () => {
      patchResult({ isMessageRevealed: false });
      renderResult();
      announce("Recovered message masked again.");
    });
  }

  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const { result } = getState();
      if (!result.isMessageRevealed || typeof result.recoveredMessage !== "string") return;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(result.recoveredMessage);
        } else {
          // Safe fallback for non-HTTPS contexts
          const temp = document.createElement("textarea");
          temp.value = result.recoveredMessage;
          temp.setAttribute("readonly", "");
          temp.style.position = "fixed";
          temp.style.opacity = "0";
          document.body.appendChild(temp);
          temp.select();
          document.execCommand("copy");
          document.body.removeChild(temp);
        }
        if (copyFeedbackEl) copyFeedbackEl.textContent = "Copied to clipboard.";
        showToast("Recovered message copied to clipboard.", "success");
      } catch {
        const msg = "Clipboard access was blocked. Select and copy the text manually.";
        if (copyFeedbackEl) copyFeedbackEl.textContent = msg;
        showToast(msg, "error");
      }
    });
  }

  if (clearHideResultBtn) clearHideResultBtn.addEventListener("click", clearCurrentResult);
  if (clearRecoverBtn) clearRecoverBtn.addEventListener("click", clearCurrentResult);

  if (sendToRecoverBtn) {
    sendToRecoverBtn.addEventListener("click", () => {
      scrollToSection("recover", "#recover-dropzone");
    });
  }

  if (recoverAgainBtn) {
    recoverAgainBtn.addEventListener("click", () => {
      if (typeof onStartAgainRecover === "function") onStartAgainRecover();
      scrollToSection("recover", "#recover-dropzone");
    });
  }

  const startHideBtn = document.getElementById("results-empty-hide-btn");
  const startRecoverBtn = document.getElementById("results-empty-recover-btn");
  if (startHideBtn) {
    startHideBtn.addEventListener("click", () => {
      if (typeof onStartAgainHide === "function") onStartAgainHide();
      scrollToSection("hide", "#hide-dropzone");
    });
  }
  if (startRecoverBtn) {
    startRecoverBtn.addEventListener("click", () => {
      if (typeof onStartAgainRecover === "function") onStartAgainRecover();
      scrollToSection("recover", "#recover-dropzone");
    });
  }

  async function refreshHistory() {
    if (!historyBody || !historyEmpty || !historyTableWrap) return;
    try {
      const items = await fetchProcessingHistory();
      historyBody.innerHTML = "";
      if (!items.length) {
        historyTableWrap.hidden = true;
        historyEmpty.hidden = false;
        historyEmpty.textContent = "No server operations recorded yet.";
        return;
      }

      items.slice(0, 20).forEach((row) => {
        const tr = document.createElement("tr");

        const opTd = document.createElement("td");
        const pill = document.createElement("span");
        const isExtract = String(row.operation || "").toLowerCase() === "extract";
        pill.className = isExtract ? "op-pill op-pill--extract" : "op-pill";
        pill.textContent = row.operation || "—";
        opTd.appendChild(pill);

        const fileTd = document.createElement("td");
        fileTd.textContent = truncateFilename(row.original_filename || "—", 28);
        fileTd.title = row.original_filename || "";

        const dimsTd = document.createElement("td");
        dimsTd.className = "mono-cell";
        dimsTd.textContent = row.image_width && row.image_height
          ? `${row.image_width} × ${row.image_height}`
          : "—";

        const sizeTd = document.createElement("td");
        sizeTd.className = "mono-cell";
        sizeTd.textContent = Number.isFinite(Number(row.message_size)) ? `${row.message_size} B` : "—";

        const algTd = document.createElement("td");
        algTd.className = "mono-cell";
        algTd.textContent = row.encryption_algorithm || "AES-256-GCM";

        const timeTd = document.createElement("td");
        timeTd.className = "mono-cell";
        timeTd.textContent = formatTimestamp(row.created_at);

        tr.append(opTd, fileTd, dimsTd, sizeTd, algTd, timeTd);
        historyBody.appendChild(tr);
      });

      historyEmpty.hidden = true;
      historyTableWrap.hidden = false;
    } catch {
      historyTableWrap.hidden = true;
      historyEmpty.hidden = false;
      historyEmpty.textContent = "Backend metadata history is unavailable while the API is offline.";
    }
  }

  if (historyDisclosure) {
    historyDisclosure.addEventListener("toggle", () => {
      if (historyDisclosure.open) refreshHistory();
    });
  }
  if (historyRefreshBtn) {
    historyRefreshBtn.addEventListener("click", refreshHistory);
  }

  renderResult();

  return { renderResult, refreshHistory };
}
