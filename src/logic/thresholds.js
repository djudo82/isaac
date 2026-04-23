// src/lib/thresholds.js

/**
 * ISAAC Alert Threshold Definitions
 * Each level defines a min risk score, explanation, emoji, and recommended advice steps.
 */
export const ALERT_LEVELS = {
  red: {
    min: 850,
    text: "High risk of major seismic activity (M7.5+ likely)",
    emoji: "🔴",
    advice: [
      "Avoid coastal zones & high structures",
      "Charge devices and fill water containers",
      "Check emergency bag location"
    ]
  },
  orange: {
    min: 500,
    text: "Elevated risk (M6.0+ possible within 7 days)",
    emoji: "🟠",
    advice: [
      "Prepare supplies & backup comms",
      "Check local safety alerts daily"
    ]
  },
  yellow: {
    min: 250,
    text: "Advisory – increasing tension (watch for changes)",
    emoji: "🟡",
    advice: [
      "Stay aware of seismic trends in your region",
      "Review emergency contacts"
    ]
  },
  green: {
    min: 0,
    text: "Low risk – background tectonic activity only",
    emoji: "🟢",
    advice: [
      "Normal conditions, no action required"
    ]
  }
};

/**
 * Determines alert level name from numeric risk score.
 * @param {number} score - Computed risk index (0–1000+)
 * @returns {"green"|"yellow"|"orange"|"red"} Risk tier
 */
export function getAlertLevel(score) {
  if (score >= ALERT_LEVELS.red.min) return "red";
  if (score >= ALERT_LEVELS.orange.min) return "orange";
  if (score >= ALERT_LEVELS.yellow.min) return "yellow";
  return "green";
}

/**
 * Returns full metadata for the current alert level.
 * Includes emoji, advisory tips, and description.
 *
 * @param {number} score - Risk score
 * @returns {object} Alert descriptor object
 */
export function getAlertDescriptor(score) {
  const level = getAlertLevel(score);
  return {
    level,
    ...ALERT_LEVELS[level]
  };
}