import { ALERT_LEVELS } from './thresholds.js';

/**
 * Generates a readable narrative summary for the risk score and its top contributors.
 *
 * @param {number} score - Calculated risk score (0–1000+)
 * @param {Array<{factor: string, contribution: number}>} topDrivers - Ranked factor list
 * @param {string} region - Target region (e.g., "Japan", "global")
 * @returns {string} Human-readable explanation of the alert
 */
export function generateExplanation(score, topDrivers = [], region = "global") {
  const level = getAlertLevel(score);
  const alertText = ALERT_LEVELS[level]?.text || "Unclassified alert";

  const driverText =
    topDrivers.length > 0
      ? `Driven by ${topDrivers[0].factor}` +
        (topDrivers[1] ? ` and ${topDrivers[1].factor}` : "") + "."
      : "No dominant drivers identified.";

  const regionPrefix = region !== "global" ? `Region: ${region}. ` : "";

  return `${regionPrefix}${alertText} ${driverText}`;
}

/**
 * Classifies a numeric score into alert level buckets.
 *
 * @param {number} score - Raw ISAAC risk score
 * @returns {"green"|"yellow"|"orange"|"red"} Alert level string
 */
function getAlertLevel(score) {
  if (score >= 850) return "red";
  if (score >= 500) return "orange";
  if (score >= 250) return "yellow";
  return "green";
}