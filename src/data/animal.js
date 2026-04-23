import fs from 'fs';

const ANIMAL_LOG_PATH = 'src/data/animal-log.json';

/**
 * Calculates anomaly weight A based on region-specific animal behavior logs.
 * A = Σ (proximity × weirdness × recencyWeight)
 *
 * @param {string} region - Region name (e.g., "Japan")
 * @param {Date} date - Optional reference date (defaults to now)
 * @returns {number} Animal signal index (0.00–1.00+)
 */
export function getAnimalSignal(region, date = new Date()) {
  if (!fs.existsSync(ANIMAL_LOG_PATH)) return 0;

  let log;
  try {
    const raw = fs.readFileSync(ANIMAL_LOG_PATH, 'utf8');
    log = JSON.parse(raw);
  } catch (err) {
    console.warn("⚠️ Failed to parse animal-log.json:", err.message);
    return 0;
  }

  const now = new Date(date);
  const regionEvents = log.filter(e => e.region === region);

  const score = regionEvents.reduce((sum, e) => {
    const eventDate = new Date(e.date);
    const daysAgo = (now - eventDate) / 86400000;
    if (daysAgo < 0 || daysAgo > 30) return sum; // skip future/very old
    const recencyWeight = Math.max(0, 1 - daysAgo / 10); // fades linearly over 10 days
    return sum + (e.proximity * e.weirdness * recencyWeight);
  }, 0);

  return parseFloat(score.toFixed(2));
}