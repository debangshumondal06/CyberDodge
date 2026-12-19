/**
 * SecurePixel — Formatting Utilities
 */

export function formatBytes(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value < 0) return "—";
  if (value < 1024) return `${Math.round(value)} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatNumber(value, decimals = 2) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "—";
  return num.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatUtf8ByteLength(text) {
  if (typeof text !== "string") return 0;
  try {
    return new TextEncoder().encode(text).length;
  } catch {
    return text.length;
  }
}

export function formatTimestamp(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function truncateFilename(name, maxLen = 34) {
  const str = String(name || "");
  if (str.length <= maxLen) return str;
  const extIndex = str.lastIndexOf(".");
  if (extIndex > 0 && str.length - extIndex <= 6) {
    const ext = str.slice(extIndex);
    return `${str.slice(0, maxLen - ext.length - 3)}...${ext}`;
  }
  return `${str.slice(0, maxLen - 3)}...`;
}
