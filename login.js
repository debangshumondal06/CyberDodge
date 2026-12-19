(() => {
  "use strict";

  const config = Object.assign(
    {
      existingUserId: undefined,
      userIdStorageKeys: [],
      allowUserIdEdit: true,
      logoSrc: "assets/securepixel-logo.svg",
      loginEndpoint: "",
      redirectOnSuccess: "",
      minPasswordLength: 1,
      supportsPasswordRecovery: false,
      forgotPasswordUrl: "",
      onAuthenticate: null,     // Optional custom async adapter: ({ userId, password, rememberMe }) => ({ ok, message, redirectUrl })
      onForgotPassword: null,   // Optional custom recovery handler
      onLoginSuccess: null      // Optional callback after verified backend success
    },
    window.SECUREPIXEL_AUTH_CONFIG || {}
  );

  // DOM References
  const brandLogo = document.getElementById("brandLogo");
  const brandLogoFallback = document.getElementById("brandLogoFallback");
  const pixelMatrix = document.getElementById("pixelMatrix");

  const form = document.getElementById("loginForm");
  const userIdInput = document.getElementById("userIdInput");
  const userIdBadge = document.getElementById("userIdBadge");
  const userIdHelp = document.getElementById("userIdHelp");
  const userIdError = document.getElementById("userIdError");

  const passwordInput = document.getElementById("passwordInput");
  const passwordError = document.getElementById("passwordError");
  const togglePasswordBtn = document.getElementById("togglePasswordBtn");
  const eyeOpenIcon = togglePasswordBtn.querySelector(".sp-eye-open");
  const eyeClosedIcon = togglePasswordBtn.querySelector(".sp-eye-closed");

  const rememberMeCheckbox = document.getElementById("rememberMe");
  const forgotPasswordLink = document.getElementById("forgotPasswordLink");

  const submitBtn = document.getElementById("loginSubmitBtn");
  const btnSpinner = submitBtn.querySelector(".sp-btn-spinner");
  const btnLabel = submitBtn.querySelector(".sp-btn-label");
  const btnArrow = submitBtn.querySelector(".sp-btn-arrow");

  const formStatus = document.getElementById("formStatus");
  const formStatusText = document.getElementById("formStatusText");

  const userIdWrap = form.querySelector('[data-field="userId"]');
  const passwordWrap = form.querySelector('[data-field="password"]');

  let isSubmitting = false;

  /* ------------------------------------------------------------------------
     Logo Asset Setup (preserves existing project logo; graceful monogram fallback)
     ------------------------------------------------------------------------ */
  function initLogo() {
    if (!brandLogo) return;
    brandLogo.addEventListener("error", () => {
      brandLogo.hidden = true;
      if (brandLogoFallback) brandLogoFallback.hidden = false;
    });
    if (config.logoSrc) {
      brandLogo.src = config.logoSrc;
    }
  }

  /* ------------------------------------------------------------------------
     Subtle Steganographic Pixel Artwork (deterministic — no fake metrics)
     ------------------------------------------------------------------------ */
  function initPixelMatrix() {
    if (!pixelMatrix) return;
    const total = 100;
    const goldIndices = new Set([13, 27, 34, 46, 52, 65, 74, 83]);
    const forestIndices = new Set([
      2, 6, 11, 18, 22, 25, 31, 38, 41, 49, 56, 61, 69, 77, 81, 88, 93
    ]);

    const fragment = document.createDocumentFragment();
    for (let i = 0; i < total; i++) {
      const cell = document.createElement("span");
      cell.className = "sp-pixel";
      if (goldIndices.has(i)) {
        cell.classList.add("sp-pixel--gold");
        cell.style.animationDelay = `${(i % 7) * 0.75}s`;
      } else if (forestIndices.has(i)) {
        cell.classList.add("sp-pixel--forest");
      }
      fragment.appendChild(cell);
    }
    pixelMatrix.appendChild(fragment);
  }

  /* ------------------------------------------------------------------------
     Existing User ID Discovery
     IMPORTANT: Strictly reads existing state only. Never generates, randomizes,
     replaces, or hardcodes a User ID.
     ------------------------------------------------------------------------ */
  function resolveExistingUserId() {
    if (typeof config.existingUserId === "string" && config.existingUserId.trim()) {
      return { value: config.existingUserId.trim(), source: "config" };
    }

    const bodyAttr = document.body.dataset.existingUserId;
    if (typeof bodyAttr === "string" && bodyAttr.trim()) {
      return { value: bodyAttr.trim(), source: "template" };
    }

    if (Array.isArray(config.userIdStorageKeys)) {
      for (const key of config.userIdStorageKeys) {
        try {
          const val =
            window.sessionStorage.getItem(key) ||
            window.localStorage.getItem(key);
          if (typeof val === "string" && val.trim()) {
            return { value: val.trim(), source: `storage:${key}` };
          }
        } catch {
          // Storage access may be restricted by browser settings.
        }
      }
    }

    return null;
  }

  function hydrateExistingUserId() {
    const existing = resolveExistingUserId();

    if (existing) {
      userIdInput.value = existing.value;
      userIdBadge.hidden = false;

      if (!config.allowUserIdEdit) {
        userIdInput.readOnly = true;
        userIdInput.setAttribute("aria-readonly", "true");
        userIdHelp.textContent = "Prepopulated from your existing SecurePixel session.";
      } else {
        userIdHelp.textContent = "Existing User ID loaded automatically.";
      }
      userIdHelp.hidden = false;
      passwordInput.focus();
    } else {
      userIdInput.value = "";
      userIdBadge.hidden = true;
      userIdHelp.textContent =
        "Existing User ID integration not detected. Connect your project config to prepopulate automatically.";
      userIdHelp.hidden = false;
    }
  }

  /* ------------------------------------------------------------------------
     Conditional Forgot Password Link
     Enabled ONLY when the existing project supports password recovery.
     ------------------------------------------------------------------------ */
  function initPasswordRecovery() {
    const supported =
      config.supportsPasswordRecovery === true &&
      (Boolean(config.forgotPasswordUrl) || typeof config.onForgotPassword === "function");

    if (!supported) {
      forgotPasswordLink.hidden = true;
      return;
    }

    forgotPasswordLink.hidden = false;
    forgotPasswordLink.href = config.forgotPasswordUrl || "#";

    if (typeof config.onForgotPassword === "function") {
      forgotPasswordLink.addEventListener("click", (event) => {
        if (!config.forgotPasswordUrl) {
          event.preventDefault();
        }
        config.onForgotPassword({ userId: userIdInput.value.trim() });
      });
    }
  }

  /* ------------------------------------------------------------------------
     UI Feedback Helpers
     ------------------------------------------------------------------------ */
  function setBanner(type, message) {
    if (!message) {
      formStatus.hidden = true;
      formStatus.className = "sp-banner";
      formStatusText.textContent = "";
      return;
    }
    formStatus.className = `sp-banner sp-banner--${type}`;
    formStatusText.textContent = message;
    formStatus.hidden = false;
  }

  function setFieldError(input, wrap, errorEl, message) {
    if (message) {
      wrap.classList.add("is-invalid");
      input.setAttribute("aria-invalid", "true");
      errorEl.textContent = message;
      errorEl.hidden = false;
    } else {
      wrap.classList.remove("is-invalid");
      input.removeAttribute("aria-invalid");
      errorEl.textContent = "";
      errorEl.hidden = true;
    }
  }

  function setLoading(loading) {
    isSubmitting = loading;
    submitBtn.disabled = loading;
    submitBtn.setAttribute("aria-busy", String(loading));
    btnSpinner.hidden = !loading;
    btnArrow.hidden = loading;
    btnLabel.textContent = loading ? "Signing In..." : "Sign In";
  }

  /* ------------------------------------------------------------------------
     Password Visibility Toggle
     ------------------------------------------------------------------------ */
  togglePasswordBtn.addEventListener("click", () => {
    const isHidden = passwordInput.type === "password";
    passwordInput.type = isHidden ? "text" : "password";
    togglePasswordBtn.setAttribute("aria-pressed", String(isHidden));
    togglePasswordBtn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
    eyeOpenIcon.hidden = isHidden;
    eyeClosedIcon.hidden = !isHidden;
    passwordInput.focus();
  });

  /* ------------------------------------------------------------------------
     Validation
     ------------------------------------------------------------------------ */
  function validateForm() {
    let valid = true;
    const userId = userIdInput.value.trim();
    const password = passwordInput.value;

    if (!userId) {
      setFieldError(userIdInput, userIdWrap, userIdError, "User ID is required.");
      valid = false;
    } else {
      setFieldError(userIdInput, userIdWrap, userIdError, "");
    }

    if (!password) {
      setFieldError(passwordInput, passwordWrap, passwordError, "Password is required.");
      valid = false;
    } else if (password.length < config.minPasswordLength) {
      setFieldError(
        passwordInput,
        passwordWrap,
        passwordError,
        `Password must be at least ${config.minPasswordLength} characters.`
      );
      valid = false;
    } else {
      setFieldError(passwordInput, passwordWrap, passwordError, "");
    }

    return { valid, userId, password, rememberMe: rememberMeCheckbox.checked };
  }

  userIdInput.addEventListener("input", () => {
    if (userIdError.textContent) {
      setFieldError(userIdInput, userIdWrap, userIdError, "");
    }
  });

  passwordInput.addEventListener("input", () => {
    if (passwordError.textContent) {
      setFieldError(passwordInput, passwordWrap, passwordError, "");
    }
  });

  /* ------------------------------------------------------------------------
     Form Submission (Real Backend Integration Only — No Fake Auth)
     ------------------------------------------------------------------------ */
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    setBanner("", "");
    const { valid, userId, password, rememberMe } = validateForm();
    if (!valid) return;

    // Require an actual backend adapter or endpoint; never simulate success.
    const hasAdapter = typeof config.onAuthenticate === "function";
    const hasEndpoint = typeof config.loginEndpoint === "string" && config.loginEndpoint.trim().length > 0;

    if (!hasAdapter && !hasEndpoint) {
      setBanner(
        "warning",
        "Authentication backend is not connected yet. Configure SECUREPIXEL_AUTH_CONFIG.loginEndpoint or onAuthenticate to enable real sign-in."
      );
      return;
    }

    setLoading(true);

    try {
      let result;

      if (hasAdapter) {
        result = await config.onAuthenticate({ userId, password, rememberMe });
      } else {
        const response = await fetch(config.loginEndpoint.trim(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ userId, password, rememberMe })
        });

        let payload = null;
        try {
          payload = await response.json();
        } catch {
          payload = null;
        }

        if (!response.ok) {
          const message =
            (payload && (payload.error || payload.message)) ||
            "Invalid credentials or authentication failed.";
          throw new Error(message);
        }

        result = {
          ok: true,
          message: (payload && payload.message) || "Signed in successfully.",
          redirectUrl: (payload && payload.redirectUrl) || config.redirectOnSuccess
        };
      }

      if (!result || result.ok !== true) {
        throw new Error(
          (result && result.message) || "Authentication could not be verified."
        );
      }

      setBanner("success", result.message || "Signed in successfully.");

      if (typeof config.onLoginSuccess === "function") {
        config.onLoginSuccess(result);
      } else if (result.redirectUrl) {
        window.location.assign(result.redirectUrl);
      }
    } catch (error) {
      setBanner(
        "error",
        error && error.message
          ? error.message
          : "Unable to complete sign-in. Please verify your credentials and try again."
      );
      passwordInput.focus();
    } finally {
      setLoading(false);
    }
  });

  // Initialize
  initLogo();
  initPixelMatrix();
  hydrateExistingUserId();
  initPasswordRecovery();
})();