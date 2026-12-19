/**
 * SecurePixel — Live Dual Clock Component (UTC + Automatic Local Country Time)
 * Pure Intl.DateTimeFormat — zero external API calls, works 100% offline/file://.
 * Automatically detects the visitor's device/country timezone (e.g. India IST,
 * France CET/CEST, Germany CET/CEST, USA EST/EDT, etc.) and updates every second.
 */

const CITY_COUNTRY_MAP = Object.freeze({
  "Asia/Kolkata": "India",
  "Asia/Calcutta": "India",
  "Europe/Paris": "France",
  "Europe/Berlin": "Germany",
  "Europe/London": "United Kingdom",
  "Europe/Madrid": "Spain",
  "Europe/Rome": "Italy",
  "Europe/Amsterdam": "Netherlands",
  "Europe/Zurich": "Switzerland",
  "America/New_York": "United States",
  "America/Chicago": "United States",
  "America/Denver": "United States",
  "America/Los_Angeles": "United States",
  "America/Toronto": "Canada",
  "America/Sao_Paulo": "Brazil",
  "Asia/Tokyo": "Japan",
  "Asia/Seoul": "South Korea",
  "Asia/Singapore": "Singapore",
  "Asia/Dubai": "UAE",
  "Asia/Shanghai": "China",
  "Asia/Hong_Kong": "Hong Kong",
  "Australia/Sydney": "Australia",
  "Pacific/Auckland": "New Zealand",
});

function formatUtcOffset(date, timeZone) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      timeZoneName: "shortOffset",
    }).formatToParts(date);
    const tzPart = parts.find((p) => p.type === "timeZoneName");
    if (tzPart && tzPart.value) {
      return tzPart.value.replace(/^GMT/, "UTC");
    }
  } catch {
    // Fallback below
  }
  const offsetMin = -date.getTimezoneOffset();
  const sign = offsetMin >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMin);
  const hh = String(Math.floor(abs / 60)).padStart(2, "0");
  const mm = String(abs % 60).padStart(2, "0");
  return `UTC${sign}${hh}:${mm}`;
}

function getShortTzLabel(date, timeZone) {
  // Crisp standard abbreviations for common zones where Chromium reports GMT+x
  const offset = formatUtcOffset(date, timeZone);
  if (timeZone === "Asia/Kolkata" || timeZone === "Asia/Calcutta") return "IST";
  if (/^Europe\/(Paris|Berlin|Madrid|Rome|Amsterdam|Zurich|Brussels|Vienna|Warsaw|Prague|Stockholm|Oslo|Copenhagen)$/.test(timeZone)) {
    return offset === "UTC+2" ? "CEST" : "CET";
  }
  if (timeZone === "Europe/London") return offset === "UTC+1" ? "BST" : "GMT";
  if (timeZone === "Asia/Tokyo") return "JST";
  if (timeZone === "Asia/Seoul") return "KST";
  if (timeZone === "Asia/Singapore") return "SGT";
  if (timeZone === "Asia/Dubai") return "GST";
  if (timeZone === "Asia/Shanghai" || timeZone === "Asia/Hong_Kong") return "CST";

  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      timeZoneName: "short",
    }).formatToParts(date);
    const raw = parts.find((p) => p.type === "timeZoneName")?.value || "";
    if (raw && !/^GMT[+-]/.test(raw) && !/^UTC[+-]/.test(raw)) {
      return raw.toUpperCase();
    }
  } catch {
    // Fall through
  }

  // Extract clean city code fallback from IANA timezone
  const city = String(timeZone || "").split("/").pop() || "LOC";
  return city.replace(/_/g, " ").slice(0, 4).toUpperCase();
}

function getRegionLabel(timeZone) {
  if (CITY_COUNTRY_MAP[timeZone]) return CITY_COUNTRY_MAP[timeZone];
  const parts = String(timeZone || "Local").split("/");
  const city = parts[parts.length - 1].replace(/_/g, " ");
  return city || "Local Time";
}

function formatTime(date, timeZone) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

function formatDate(date, timeZone) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function initDualClock() {
  const triggerBtn = document.getElementById("clock-popover-trigger");
  const popover = document.getElementById("clock-popover");
  const closeBtn = document.getElementById("clock-popover-close");

  const navUtcTime = document.querySelectorAll("[data-clock-utc-time]");
  const navLocalTime = document.querySelectorAll("[data-clock-local-time]");
  const navLocalLabel = document.querySelectorAll("[data-clock-local-label]");
  const navUtcDate = document.querySelectorAll("[data-clock-utc-date]");
  const navLocalDate = document.querySelectorAll("[data-clock-local-date]");
  const navLocalZone = document.querySelectorAll("[data-clock-local-zone]");
  const navLocalOffset = document.querySelectorAll("[data-clock-local-offset]");
  const navLocalRegion = document.querySelectorAll("[data-clock-local-region]");

  if (!navUtcTime.length && !navLocalTime.length) return;

  const detectedTz = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
      return "UTC";
    }
  })();

  const regionName = getRegionLabel(detectedTz);

  function renderTick() {
    const now = new Date();
    const utcStr = formatTime(now, "UTC");
    const localStr = formatTime(now, detectedTz);
    const utcDateStr = formatDate(now, "UTC");
    const localDateStr = formatDate(now, detectedTz);
    const shortTz = getShortTzLabel(now, detectedTz);
    const offsetStr = formatUtcOffset(now, detectedTz);

    navUtcTime.forEach((el) => { el.textContent = utcStr; });
    navLocalTime.forEach((el) => { el.textContent = localStr; });
    navLocalLabel.forEach((el) => { el.textContent = shortTz; });
    navUtcDate.forEach((el) => { el.textContent = utcDateStr; });
    navLocalDate.forEach((el) => { el.textContent = localDateStr; });
    navLocalZone.forEach((el) => { el.textContent = detectedTz; });
    navLocalOffset.forEach((el) => { el.textContent = offsetStr; });
    navLocalRegion.forEach((el) => { el.textContent = regionName; });

    if (triggerBtn) {
      triggerBtn.title = `UTC: ${utcStr} · ${regionName} (${shortTz}, ${offsetStr}): ${localStr} — Click for full telemetry`;
    }
  }

  function setPopoverOpen(isOpen) {
    if (!popover || !triggerBtn) return;
    popover.hidden = !isOpen;
    triggerBtn.setAttribute("aria-expanded", String(isOpen));
  }

  if (triggerBtn && popover) {
    triggerBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      setPopoverOpen(popover.hidden);
    });

    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        setPopoverOpen(false);
        triggerBtn.focus();
      });
    }

    document.addEventListener("click", (event) => {
      if (!popover.hidden && !popover.contains(event.target) && !triggerBtn.contains(event.target)) {
        setPopoverOpen(false);
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !popover.hidden) {
        setPopoverOpen(false);
        triggerBtn.focus();
      }
    });
  }

  renderTick();
  // Align updates closely to the top of each second
  const initialDelay = 1000 - (Date.now() % 1000);
  window.setTimeout(() => {
    renderTick();
    window.setInterval(renderTick, 1000);
  }, initialDelay);
}
