/**
 * Computes a composite score reflecting anomalous foreshock activity,
 * combining statistical and spatial seismic behaviors:
 *
 * - 📈 Omori law acceleration (surge in foreshocks)
 * - 📉 b-value drop (indicates increasing stress)
 * - 🧭 Hypocenter migration (expanding rupture zone)
 *
 * Output: a normalized multiplier (1.0 = neutral, >1.0 = concerning)
 *
 * @param {number|object} Fo - Either raw foreshock count or metadata object
 * @param {string} region - Region tag for future model tuning
 * @returns {number} Normalized foreshock pattern score
 */
export function getFoPatternScore(Fo, region = "global") {
  try {
    // Fallback: numeric foreshock count only
    if (typeof Fo === 'number') {
      return Fo >= 15 ? 1.4 : Fo >= 5 ? 1.2 : 1.0;
    }

    // Destructure full seismic metadata
    const {
      foreshock_count = 0,
      expected_count = 5,
      b_value = 1.0,
      baseline_b_value = 1.1,
      migration_kmph = 0
    } = Fo;

    // Omori score: acceleration relative to expectation
    const omoriScore = 1 + Math.log10(Math.max(1, foreshock_count) / expected_count);

    // b-value stress score: inverse relationship
    const bScore = 2 - Math.min(2, b_value / (baseline_b_value || 1.1));

    // Migration score: fast spatial spread = higher risk
    const migrationScore = 1 + Math.min(1.5, migration_kmph / 10);

    // Composite multiplier
    const composite = omoriScore * bScore * migrationScore;

    // Clamp to safe range (e.g. 1.0–3.0)
    return Math.max(1.0, Math.min(parseFloat(composite.toFixed(2)), 3.0));
  } catch (e) {
    console.warn("⚠️ Foreshock pattern error:", e);
    return 1.0;
  }
}