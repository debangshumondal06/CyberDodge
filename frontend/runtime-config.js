/*
 * Runtime settings for static deployments.
 * Keep apiBaseUrl empty when the API is served from the same origin.
 * For a separately deployed API, use its HTTPS origin, without a trailing slash:
 *   window.__SECUREPIXEL_CONFIG__.apiBaseUrl = "https://your-api.example.com";
 * This file contains public configuration only. Never put passwords or API secrets here.
 */
window.__SECUREPIXEL_CONFIG__ = window.__SECUREPIXEL_CONFIG__ || {};
window.__SECUREPIXEL_CONFIG__.apiBaseUrl = window.__SECUREPIXEL_CONFIG__.apiBaseUrl || "";
