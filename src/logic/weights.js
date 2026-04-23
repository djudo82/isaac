/**
 * Factor weight mappings for ISAAC's risk scoring system.
 * Used by formula.js to assign relative importance to each input signal.
 * Adjust regionally to improve predictive accuracy based on geophysical patterns.
 */

/** 🌍 Default base weights for global regions */
export const defaultWeights = {
  S: 1.0,     // Seismic swarm energy
  T: 1.0,     // Tectonic stress
  M: 0.9,     // Max magnitude boost
  Bz: 1.4,    // Geomagnetic disturbance
  X: 1.2,     // Solar flare intensity
  A: 0.8,     // Animal behavioral anomalies
  Qf: 1.0,    // Quiet field (seismic stress decay)
  ET: 1.1,    // Total Electron Content
  L: 0.8,     // Lunar alignment/tide cycles
  Gt: 0.9,    // Global Schumann resonance
  Cr: 1.3,    // Crustal thermal anomaly (IRSat)
  Fo: 1.7,    // Foreshock clustering & pattern
  V: 1.0      // Volcanic activity factor (injected via formula)
};

/** 🌐 Region-specific tuning adjustments */
export const regionalWeights = {
  Japan: {
    Bz: 1.6,
    Fo: 2.0,
    Cr: 1.5,
    V: 1.2
  },
  Cascadia: {
    S: 1.3,
    ET: 1.4,
    Gt: 1.2,
    V: 1.1
  },
  California: {
    Fo: 1.8,
    M: 1.1,
    T: 1.2
  },
  "New Zealand": {
    T: 1.3,
    L: 1.0,
    V: 1.0
  }
};

/**
 * Returns the weight map for a given region.
 * Region weights override the global defaults.
 *
 * @param {string} region - e.g., "Japan"
 * @returns {Record<string, number>} Weighted factors
 */
export function getWeights(region = "global") {
  const regionOverride = regionalWeights[region] || {};
  return { ...defaultWeights, ...regionOverride };
}