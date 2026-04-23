/**
 * 🕒 ISAAC Time Utilities
 * Utilities for parsing, comparing, and formatting timestamps.
 */

/**
 * Parses ISO date string to JavaScript Date.
 * @param {string} isoString - ISO 8601 string
 * @returns {Date}
 */
export function parseISO(isoString) {
  return new Date(isoString);
}

/**
 * Returns time difference in hours between now and a given ISO timestamp.
 * @param {string} isoString - Timestamp of event
 * @returns {number} Hours elapsed
 */
export function hoursSince(isoString) {
  const now = Date.now();
  const then = new Date(isoString).getTime();
  return (now - then) / 3600000; // ms → hr
}

/**
 * Returns time difference in minutes between now and a given ISO timestamp.
 * @param {string} isoString
 * @returns {number} Minutes elapsed
 */
export function minutesSince(isoString) {
  const now = Date.now();
  const then = new Date(isoString).getTime();
  return (now - then) / 60000; // ms → min
}

/**
 * Formats a Date or ISO string to human-readable output.
 * @param {Date|string} input
 * @returns {string}
 */
export function formatReadable(input) {
  const date = typeof input === "string" ? new Date(input) : input;
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

/**
 * Returns true if an ISO timestamp is older than the threshold (in hours).
 * Useful for detecting stale cache data.
 * 
 * @param {string} isoString - ISO timestamp
 * @param {number} threshold - Hours before considered stale (default: 6)
 * @returns {boolean}
 */
export function isStale(isoString, threshold = 6) {
  return hoursSince(isoString) > threshold;
}