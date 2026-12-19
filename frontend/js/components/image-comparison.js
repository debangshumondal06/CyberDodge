/**
 * SecurePixel — Accessible Original vs. Stego Comparison Component
 * Works with pointer drag, touch, keyboard arrows (range input), and provides
 * an explicit Side-by-Side fallback view.
 */

export function initImageComparison({
  sliderBtn,
  sideBySideBtn,
  sliderView,
  sideBySideView,
  stageEl,
  overlayEl,
  dividerEl,
  handleEl,
  rangeInput,
  percentLabel,
}) {
  if (!stageEl || !overlayEl || !dividerEl || !rangeInput) return { setPercent: () => {}, setMode: () => {} };

  function setPercent(rawPercent) {
    const clamped = Math.max(0, Math.min(100, Number(rawPercent) || 0));
    overlayEl.style.clipPath = `inset(0 ${100 - clamped}% 0 0)`;
    dividerEl.style.left = `${clamped}%`;
    if (handleEl) handleEl.style.left = `${clamped}%`;
    rangeInput.value = String(clamped);
    if (percentLabel) percentLabel.textContent = `${Math.round(clamped)}%`;
  }

  function setMode(mode) {
    const isSide = mode === "side-by-side";
    if (sliderBtn) sliderBtn.setAttribute("aria-pressed", String(!isSide));
    if (sideBySideBtn) sideBySideBtn.setAttribute("aria-pressed", String(isSide));
    if (sliderView) sliderView.hidden = isSide;
    if (sideBySideView) sideBySideView.hidden = !isSide;
  }

  if (sliderBtn) sliderBtn.addEventListener("click", () => setMode("slider"));
  if (sideBySideBtn) sideBySideBtn.addEventListener("click", () => setMode("side-by-side"));

  rangeInput.addEventListener("input", () => {
    setPercent(rangeInput.value);
  });

  // Pointer/touch scrubbing directly on the comparison frame
  let isDragging = false;
  function updateFromClientX(clientX) {
    const rect = stageEl.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPercent(pct);
  }

  stageEl.addEventListener("pointerdown", (event) => {
    isDragging = true;
    if (stageEl.setPointerCapture) {
      stageEl.setPointerCapture(event.pointerId);
    }
    updateFromClientX(event.clientX);
  });

  stageEl.addEventListener("pointermove", (event) => {
    if (!isDragging) return;
    updateFromClientX(event.clientX);
  });

  ["pointerup", "pointercancel"].forEach((evt) => {
    stageEl.addEventListener(evt, () => {
      isDragging = false;
    });
  });

  setPercent(50);
  setMode("slider");

  return { setPercent, setMode };
}
