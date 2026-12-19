/**
 * SecurePixel — Ephemeral In-Memory Interface Store
 * Strictly in-memory: never writes messages, passwords, files, or recovered
 * plaintext to localStorage, sessionStorage, URLs, or console logs.
 */

const initialState = () => ({
  apiStatus: "checking", // "checking" | "online" | "offline"
  activeMode: null, // null | "hide" | "recover"

  hide: {
    step: 1, // 1: Image, 2: Message, 3: Review, 4: Processing
    status: "ready", // "ready" | "uploading" | "processing" | "complete" | "attention"
    file: null,
    previewUrl: null,
    metadata: null, // { name, size, type, width, height }
    message: "",
    password: "",
    isSubmitting: false,
    error: null, // { message, requestId }
    requestId: null,
  },

  recover: {
    status: "ready",
    file: null,
    previewUrl: null,
    metadata: null,
    password: "",
    confirmRevealBeforeSubmit: false,
    isSubmitting: false,
    error: null,
    requestId: null,
  },

  result: {
    type: null, // null | "hide-success" | "recover-success" | "error"
    sourceMode: null, // "hide" | "recover"
    originalPreviewUrl: null,
    stegoDataUri: null,
    stegoFilename: null,
    metrics: null, // server-returned only
    recoveredMessage: null, // cleared immediately on Clear Result
    isMessageRevealed: false,
    error: null,
    timestamp: null,
  },
});

const state = initialState();
const listeners = new Set();

export function getState() {
  return state;
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function notify(slice = "all") {
  listeners.forEach((fn) => fn(state, slice));
}

export function updateApiStatus(apiStatus) {
  if (state.apiStatus === apiStatus) return;
  state.apiStatus = apiStatus;
  notify("api");
}

export function setActiveMode(mode) {
  state.activeMode = mode;
  notify("mode");
}

export function patchHide(patch) {
  Object.assign(state.hide, patch);
  notify("hide");
}

export function patchRecover(patch) {
  Object.assign(state.recover, patch);
  notify("recover");
}

export function patchResult(patch) {
  Object.assign(state.result, patch);
  notify("result");
}

export function hasUnsavedHideInput() {
  return Boolean(state.hide.file || state.hide.message.length > 0 || state.hide.password.length > 0);
}

export function hasUnsavedRecoverInput() {
  return Boolean(state.recover.file || state.recover.password.length > 0);
}

export function resetHideSlice() {
  state.hide = initialState().hide;
  notify("hide");
}

export function resetRecoverSlice() {
  state.recover = initialState().recover;
  notify("recover");
}

export function clearResultSlice() {
  state.result = initialState().result;
  notify("result");
}
