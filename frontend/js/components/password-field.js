/**
 * SecurePixel — Accessible Password Field Component (Reveal / Hide Toggle)
 */

export function initPasswordField({ inputEl, toggleBtn }) {
  if (!inputEl || !toggleBtn) return;

  toggleBtn.addEventListener("click", () => {
    const isHidden = inputEl.type === "password";
    inputEl.type = isHidden ? "text" : "password";
    toggleBtn.setAttribute("aria-pressed", String(isHidden));
    toggleBtn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
    toggleBtn.textContent = isHidden ? "Hide" : "Show";
  });
}

export function resetPasswordFieldVisibility(inputEl, toggleBtn) {
  if (inputEl) inputEl.type = "password";
  if (toggleBtn) {
    toggleBtn.setAttribute("aria-pressed", "false");
    toggleBtn.setAttribute("aria-label", "Show password");
    toggleBtn.textContent = "Show";
  }
}
