/**
 * SecurePixel — Hide / Recover Workflow Step Definitions & Transitions
 */

export const HIDE_STEPS = Object.freeze([
  { id: 1, key: "image", label: "Image", caption: "Select PNG/BMP" },
  { id: 2, key: "message", label: "Message", caption: "Text & password" },
  { id: 3, key: "review", label: "Review", caption: "Confirm summary" },
  { id: 4, key: "processing", label: "Processing", caption: "Encrypt & embed" },
]);

export const RECOVER_STEPS = Object.freeze([
  { id: 1, key: "stego", label: "Stego Image", caption: "Upload PNG/BMP" },
  { id: 2, key: "credential", label: "Credential", caption: "Enter password" },
  { id: 3, key: "processing", label: "Processing", caption: "Extract & decrypt" },
  { id: 4, key: "result", label: "Result", caption: "Reveal safely" },
]);

export function computeHideStep({ file, message, password, isSubmitting, hasCompleteResult }) {
  if (isSubmitting || hasCompleteResult) return 4;
  if (!file) return 1;
  if (!message.trim() || password.length < 8) return 2;
  return 3;
}

export function computeRecoverStep({ file, password, isSubmitting, hasRecoverResult }) {
  if (hasRecoverResult) return 4;
  if (isSubmitting) return 3;
  if (!file) return 1;
  return 2;
}
