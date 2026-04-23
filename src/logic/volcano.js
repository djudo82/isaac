// src/lib/volcano.js

/**
 * Calculates the volcanic activity index V for ISAAC.
 *
 * Formula:
 *   V = (SO₂ / 500) × (1 + ΔCr / 2) × (Fo_v / 10) + 0.5 × VEI_hist
 *
 * Inputs:
 *   - SO2: Sulfur dioxide flux (tons/day)
 *   - deltaCr: Surface thermal anomaly (°C)
 *   - Fo_v: Seismic tremor events (count)
 *   - VEI_hist: Historical Volcanic Explosivity Index (0–8)
 *
 * @param {object} params
 * @param {number} params.SO2 - Volcanic gas output
 * @param {number} params.deltaCr - IR surface anomaly (°C)
 * @param {number} params.Fo_v - Volcanic tremor bursts
 * @param {number} params.VEI_hist - Historical VEI value
 * @returns {number} V – composite volcanic hazard index
 */
export function calculateVolcanicFactor({
  SO2 = 0,
  deltaCr = 0,
  Fo_v = 0,
  VEI_hist = 1
} = {}) {
  try {
    // 🔒 Input validation & bounding
    const safeSO2 = Math.max(0, Number(SO2) || 0); // tons/day
    const safeDeltaCr = Math.max(0, Number(deltaCr) || 0); // °C
    const safeFo_v = Math.max(0, Number(Fo_v) || 0); // tremor count
    const safeVEI = Math.min(8, Math.max(0, Number(VEI_hist) || 1)); // clamp VEI 0–8

    // 🔬 Subcomponents
    const gasLoad = safeSO2 / 500;
    const thermalFactor = 1 + (safeDeltaCr / 2);
    const tremorIntensity = safeFo_v / 10;
    const historicalAmplifier = 0.5 * safeVEI;

    // 🔢 Final formula
    const raw = (gasLoad * thermalFactor * tremorIntensity) + historicalAmplifier;
    const V = isFinite(raw) ? parseFloat(raw.toFixed(2)) : 0;

    return Math.max(0, V);
  } catch (e) {
    console.warn("⚠️ Volcanic factor calculation failed:", e);
    return 0;
  }
}