/**
 * SecurePixel — Server-Returned Metrics Panel Renderer
 * Strictly renders ONLY values returned by the backend API. Zero fabricated values.
 */

import { formatBytes, formatNumber } from "../utils/formatters.js";

function createMetricCard({ label, value, unit, interpretation, helpText }) {
  const card = document.createElement("article");
  card.className = "metric-card";

  const labelEl = document.createElement("div");
  labelEl.className = "metric-label";
  labelEl.textContent = label;

  const valueEl = document.createElement("div");
  valueEl.className = "metric-value";
  valueEl.textContent = value;
  if (unit) {
    const unitEl = document.createElement("span");
    unitEl.className = "metric-unit";
    unitEl.textContent = unit;
    valueEl.appendChild(unitEl);
  }

  const interpEl = document.createElement("p");
  interpEl.className = "metric-interpretation";
  interpEl.textContent = interpretation;

  const details = document.createElement("details");
  details.className = "metric-help";
  const summary = document.createElement("summary");
  summary.textContent = "What does this mean?";
  const helpP = document.createElement("p");
  helpP.textContent = helpText;
  details.append(summary, helpP);

  card.append(labelEl, valueEl, interpEl, details);
  return card;
}

export function renderMetricsPanel(gridEl, metrics) {
  if (!gridEl) return;
  gridEl.innerHTML = "";

  if (!metrics || typeof metrics !== "object") {
    gridEl.hidden = true;
    return;
  }

  const definitions = [];

  if (Number.isFinite(Number(metrics.psnr_db))) {
    const psnr = Number(metrics.psnr_db);
    definitions.push({
      label: "PSNR",
      value: formatNumber(psnr, 2),
      unit: "dB",
      interpretation: psnr >= 45
        ? "Very small pixel-level difference from the cover image."
        : psnr >= 35
          ? "Low visual distortion relative to the cover image."
          : "Measurable distortion present; inspect visually.",
      helpText: "Peak Signal-to-Noise Ratio measures the ratio between maximum pixel signal and embedding error on a logarithmic decibel (dB) scale. Higher values indicate closer fidelity to the cover image.",
    });
  }

  if (Number.isFinite(Number(metrics.ssim))) {
    const ssim = Number(metrics.ssim);
    definitions.push({
      label: "SSIM",
      value: formatNumber(ssim, 5),
      unit: "score",
      interpretation: ssim >= 0.995
        ? "Structural similarity is nearly indistinguishable to the eye."
        : "Compares luminance, contrast, and structure (1.0 is identical).",
      helpText: "Structural Similarity Index ranges up to 1.0, comparing perceived structural fidelity between the original cover and generated stego grayscale representations.",
    });
  }

  if (Number.isFinite(Number(metrics.mse))) {
    const mse = Number(metrics.mse);
    definitions.push({
      label: "MSE",
      value: formatNumber(mse, 5),
      unit: "sq. int.",
      interpretation: mse === 0
        ? "Zero measured mean squared pixel variance."
        : "Average squared pixel intensity difference across channels.",
      helpText: "Mean Squared Error averages the squared intensity difference between corresponding pixels of the original and stego images. Lower values indicate fewer/smaller pixel adjustments.",
    });
  }

  if (Number.isFinite(Number(metrics.capacity_bytes))) {
    definitions.push({
      label: "Estimated Capacity",
      value: formatBytes(metrics.capacity_bytes),
      unit: `(${Number(metrics.capacity_bytes).toLocaleString()} B)`,
      interpretation: "Adaptive raw capacity reported by OpenCV analysis before payload framing.",
      helpText: "Calculated by the backend from per-pixel texture and edge complexity scores (1, 2, or 3 LSBs per complex region). Encrypted framing adds overhead for salt, nonce, tag, and headers.",
    });
  }

  if (Number.isFinite(Number(metrics.original_size_bytes)) && Number.isFinite(Number(metrics.stego_size_bytes))) {
    definitions.push({
      label: "File Sizes",
      value: formatBytes(metrics.stego_size_bytes),
      unit: "stego PNG",
      interpretation: `Original cover uploaded: ${formatBytes(metrics.original_size_bytes)}.`,
      helpText: "Lossless PNG re-encoding can change file size compared to the original PNG or BMP even when visual changes are tiny.",
    });
  }

  if (Number.isFinite(Number(metrics.image_width)) && Number.isFinite(Number(metrics.image_height))) {
    definitions.push({
      label: "Dimensions",
      value: `${metrics.image_width} × ${metrics.image_height}`,
      unit: "px",
      interpretation: "Preserved spatial resolution confirmed by the backend.",
      helpText: "Steganographic embedding preserves exact pixel dimensions. Resizing or cropping a stego image after download can destroy the embedded payload.",
    });
  }

  if (!definitions.length) {
    gridEl.hidden = true;
    return;
  }

  definitions.forEach((def) => gridEl.appendChild(createMetricCard(def)));
  gridEl.hidden = false;
}
