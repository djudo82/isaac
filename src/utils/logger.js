/**
 * 🔊 ISAAC Unified Logger
 * Standardized internal logging across subsystems.
 * Supports: info, warning, error
 *
 * Usage:
 *   logInfo("Cache updated", "forecast")
 *   logWarn("Missing NOAA data", "ingestor")
 *   logError("Failed to fetch USGS feed", "usgs")
 */

export function logInfo(message, context = "") {
  console.log(`🟢 [INFO]  ${timestamp()} ${formatContext(context)} ${message}`);
}

export function logWarn(message, context = "") {
  console.warn(`🟡 [WARN]  ${timestamp()} ${formatContext(context)} ${message}`);
}

export function logError(message, context = "") {
  console.error(`🔴 [ERROR] ${timestamp()} ${formatContext(context)} ${message}`);
}

function timestamp() {
  return new Date().toISOString();
}

function formatContext(ctx) {
  return ctx ? `[${ctx}]` : "";
}