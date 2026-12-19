/*
 * Runtime settings for ANY deployment (static host, FastAPI, Docker, file://).
 * The interface always opens, even when the API is missing, down or misconfigured:
 * the header pill simply shows "Offline" and retries in the background.
 *
 * apiBaseUrl:
 *   ""  (default) -> same origin as the page (e.g. when FastAPI serves this folder)
 *   "https://your-api.example.com" -> a separately deployed API (no trailing slash)
 * You can also override it per visit with  ?api=https://your-api.example.com
 *
 * Public configuration only. Never put passwords or API secrets here.
 */
window.__SECUREPIXEL_CONFIG__ = window.__SECUREPIXEL_CONFIG__ || {};
window.__SECUREPIXEL_CONFIG__.apiBaseUrl = window.__SECUREPIXEL_CONFIG__.apiBaseUrl || "";
