/**
 * 🔧 ISAAC Input Normalization Layer
 *
 * Converts diverse raw geophysical values into normalized (0–100) inputs
 * suitable for scoring, modeling, and ML correlation.
 */

export function normalizeInput(rawData) {
  return {
    // 🔢 Normalized metrics
    S: logNormalize(rawData.S, 1e15),                 // Seismic energy (Joules)
    T: scale(rawData.T, 0, 5),                        // Uplift (cm/yr)
    M: scale(rawData.M, 0, 10),                       // Magma factor (SO₂ × uplift)
    Bz: scale(Math.abs(rawData.Bz), 0, 50),           // Geomagnetic delta (nT)
    X: scale(rawData.Xflare, 0, 10),                  // Solar flare X index
    A: scale(rawData.A, 0, 100),                      // Animal anomaly composite
    Qf: scale(rawData.Qf, 0, 100),                    // Quiet field disruption
    ET: scale(rawData.ET, 0, 100),                    // Energy Transfer Index (now dynamic)
    Gt: scale(rawData.Gt, 0, 100),                    // Geothermal Tension (now dynamic)
    Cr: scale(rawData.Cr, 0, 5),                      // Crustal IR anomaly
    L: scale(rawData.L, 0, 100),                      // Lunar alignment strength
    V: scale(rawData.V, 0, 10),                       // Volcanic hazard index
    SwarmScore: scale(rawData.SwarmScore, 0, 5),      // Swarm cluster intensity

    // 📎 Contextual passthroughs
    region: rawData.region || "global",
    timestamp: rawData.timestamp,
    Bz_timestamp: rawData.Bz_timestamp,
    X_timestamp: rawData.X_timestamp,
    fireCount: rawData.fireCount ?? null,
    VEI_hist: rawData.VEI_hist ?? null,
    thermalVelocity: rawData.thermalVelocity ?? null,
    SO2: rawData.SO2 ?? null,
    so2Source: rawData.so2Source ?? null,
    upliftSource: rawData.upliftSource ?? null
  };
}

/**
 * 🔢 Linear scaling to 0–100 range
 * @param {number} value - Input number
 * @param {number} min - Minimum expected value
 * @param {number} max - Maximum expected value
 */
function scale(value, min, max) {
  if (typeof value !== "number" || isNaN(value)) return 0;
  const clamped = Math.max(min, Math.min(value, max));
  return ((clamped - min) / (max - min)) * 100;
}

/**
 * 🧮 Logarithmic normalization (base 10)
 * Ideal for seismic energy and other exponential quantities.
 * @param {number} value - Raw value (e.g., Joules)
 * @param {number} baseline - Typical median scale (e.g., 1e15)
 */
function logNormalize(value, baseline = 1e15) {
  try {
    if (typeof value !== "number" || value <= 0) return 0;
    return Math.min(100, Math.max(0, Math.log10(value / baseline) * 20));
  } catch {
    return 0;
  }
}