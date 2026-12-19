/**
 * SecurePixel — Persistent & Inline Workflow Stepper Renderer
 */

import { HIDE_STEPS, RECOVER_STEPS } from "../state/workflow-state.js";

export function renderPersistentStepper({ barEl, modeLabelEl, listEl }, mode, activeStep) {
  if (!barEl || !listEl || !modeLabelEl) return;

  if (!mode) {
    barEl.hidden = true;
    return;
  }

  const steps = mode === "recover" ? RECOVER_STEPS : HIDE_STEPS;
  modeLabelEl.textContent = mode === "recover" ? "Recover Workflow" : "Hide Workflow";

  listEl.innerHTML = "";
  steps.forEach((step) => {
    const li = document.createElement("li");
    li.className = "stepper-item";
    if (step.id < activeStep) li.classList.add("is-complete");
    if (step.id === activeStep) {
      li.classList.add("is-active");
      li.setAttribute("aria-current", "step");
    }

    const dot = document.createElement("span");
    dot.className = "stepper-dot";
    dot.setAttribute("aria-hidden", "true");
    dot.textContent = step.id < activeStep ? "✓" : String(step.id);

    const text = document.createElement("span");
    text.className = "stepper-label-text";
    text.textContent = step.label;

    li.append(dot, text);
    listEl.appendChild(li);
  });

  barEl.hidden = false;
}

export function renderInlineHideStepper(containerEl, activeStep, isComplete) {
  if (!containerEl) return;
  const items = containerEl.querySelectorAll("[data-hide-step]");
  items.forEach((el) => {
    const stepNum = Number(el.getAttribute("data-hide-step"));
    el.classList.remove("is-active", "is-complete");
    el.removeAttribute("aria-current");

    const numEl = el.querySelector(".hide-step-num");
    if (isComplete || stepNum < activeStep) {
      el.classList.add("is-complete");
      if (numEl) numEl.textContent = "✓";
    } else if (stepNum === activeStep) {
      el.classList.add("is-active");
      el.setAttribute("aria-current", "step");
      if (numEl) numEl.textContent = String(stepNum);
    } else {
      if (numEl) numEl.textContent = String(stepNum);
    }
  });
}
