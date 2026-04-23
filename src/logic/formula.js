import { decay } from './decay.js';
import { getWeights } from './weights.js';
import { getFoPatternScore } from './fo-pattern.js';
import { calculateVolcanicFactor } from './volcano.js';
import { applyMLCorrection } from '../ml/correction.js';

/**
 * Computes the ISAAC Sentinel Omega Risk_Index_V6.1
 * 
 * @param {object} data - Normalized input structure (from synth.js)
 * @returns {object} Full report with riskScore, level, topDrivers, and V
 */
export function calculateRiskIndex(data) {
  const {
    S = 0, T = 0, M = 0,
    Bz = 0, Bz_timestamp,
    X = 0, X_timestamp,
    A = 0, Qf = 0, ET = 0, L = 0, Gt = 0, Cr = 0,
    Fo = 0, region = "global",
    SO2 = 0, deltaCr = 0, Fo_v = 0, VEI_hist = 1
  } = data;

  const weights = getWeights(region);

  // Decay multipliers
  const Bz_decay = decay(Bz_timestamp, 24, 24);
  const X_decay = decay(X_timestamp, 48, 36);

  // Seismic pattern recognition
  const Fo_pattern_score = getFoPatternScore(Fo, region);

  // Volcanic activity factor (composite)
  const V = calculateVolcanicFactor({ SO2, deltaCr, Fo_v, VEI_hist });
  const volcanicComponent = V * (weights.V ?? 1.0); // ensure fallback

  // ⚙️ Risk Score Calculation
  const baseScore = (
    (S * weights.S) +
    (T * weights.T) +
    (M * weights.M) +
    (Bz * weights.Bz * Bz_decay) +
    (X * weights.X * X_decay) +
    (A * weights.A) +
    (Qf * weights.Qf) +
    (ET * weights.ET) +
    (L * weights.L) +
    (Gt * weights.Gt) +
    (Cr * weights.Cr) +
    (Fo * weights.Fo * Fo_pattern_score) +
    volcanicComponent
  );

  const riskScore = applyMLCorrection(baseScore, data);
  const level = getAlertLevel(riskScore);

  // 📊 Analyze top drivers
  const contributions = [
    { factor: "Fo", value: Fo * weights.Fo * Fo_pattern_score },
    { factor: "Bz", value: Bz * weights.Bz * Bz_decay },
    { factor: "X", value: X * weights.X * X_decay },
    { factor: "Cr", value: Cr * weights.Cr },
    { factor: "Qf", value: Qf * weights.Qf },
    { factor: "S", value: S * weights.S },
    { factor: "T", value: T * weights.T },
    { factor: "M", value: M * weights.M },
    { factor: "V", value: volcanicComponent }
  ];

  const sorted = contributions
    .sort((a, b) => b.value - a.value)
    .slice(0, 3);

  return {
    riskScore: parseFloat(riskScore.toFixed(1)),
    level,
    topDrivers: sorted.map(entry => ({
      factor: entry.factor,
      value: parseFloat(entry.value.toFixed(2)),
      contribution: parseFloat((entry.value / riskScore).toFixed(2))
    })),
    V: parseFloat(V.toFixed(2))
  };
}

/**
 * Maps score to an alert level.
 * @param {number} score - Final risk score
 * @returns {"green"|"yellow"|"orange"|"red"}
 */
function getAlertLevel(score) {
  if (score >= 850) return "red";
  if (score >= 500) return "orange";
  if (score >= 250) return "yellow";
  return "green";
}