import { fetchSpaceWeatherAndIR } from './noaa.js';
import { fetchUSGSData } from './usgs.js';
import { fetchIRSatData } from './irsat.js';
import { fetchET } from './et.js';
import { fetchGt } from './gt.js';
import { calculateVolcanicFactor } from '../../logic/volcano.js'; // ✅ correct

import { getAnimalSignal } from '../animal.js'; // ✅ correct

import upliftData from '../uplift.json' with { type: 'json' }; // ✅ new syntax


/**
 * Synthesizes multi-source input for the ISAAC risk model.
 * Returns consistent field schema for downstream use.
 *
 * @param {string} region - Geographic region (e.g., "Japan")
 * @returns {Promise<object>} Complete and consistent input payload
 */
export async function synthData(region = "Japan") {
  const now = new Date().toISOString();
  const nowDate = new Date(now);

  // 🔀 Pull remote feeds concurrently
  const [space, usgs, ir, ET, Gt] = await Promise.all([
    fetchSpaceWeatherAndIR(region),
    fetchUSGSData(region),
    fetchIRSatData(region),
    fetchET(),
    fetchGt()
  ]);

  // ⚡ Crustal anomaly: IR temp spike + duration
  const deltaCr = ir?.deltaT_K ?? space?.deltaCr ?? 0;
  const anomalyDuration = ir?.anomalyDurationHrs ?? 0;
  const Cr = parseFloat(((deltaCr / 0.5) + (anomalyDuration / 24)).toFixed(2));

  // 🌍 Uplift from static data
  const uplift = upliftData[region]?.value ?? 0;
  const upliftSource = upliftData[region]?.source ?? "unknown";

  // 🧪 Magma index (M = SO₂ × Uplift)
  const SO2 = ir?.SO2 ?? 0;
  const M = parseFloat((SO2 * uplift).toFixed(3)) || 0;

  // 🐾 Animal behavior anomaly signal
  const A = parseFloat(getAnimalSignal(region, nowDate)) || 1.0;

  // 🔥 Volcanic hazard index
  const V = calculateVolcanicFactor({
    SO2,
    deltaCr,
    Fo_v: usgs?.Fo_v ?? 8,
    VEI_hist: ir?.VEI_hist ?? 2
  });

  return {
    region,
    timestamp: now,

    // ───── Seismic / Tectonic ─────
    S: usgs?.S ?? 0,
    T: uplift,
    M,
    Fo: usgs?.Fo ?? 0,
    Qf: usgs?.Qf ?? 0,
    SwarmScore: usgs?.SwarmScore ?? 0,
    Fo_v: usgs?.Fo_v ?? 0,

    // ───── Solar / Geomagnetic ─────
    Bz: space?.Bz ?? 0,
    Bz_timestamp: space?.Bz_timestamp ?? now,
    Xflare: space?.X ?? 0,
    X_timestamp: space?.X_timestamp ?? now,

    // ───── Crustal & Environmental ─────
    Cr,
    ET,           // 🔥 Now dynamic!
    Gt,           // 🔥 Now dynamic!
    A,
    L: 1.0,       // Static lunar multiplier (handled in run-daily)

    // ───── Volcanic Hazard ─────
    V,

    // ───── Meta / Optional ─────
    VEI_hist: ir?.VEI_hist ?? null,
    SO2,
    fireCount: ir?.fireCount ?? null,
    thermalVelocity: ir?.thermalVelocity ?? null,
    so2Source: ir?.so2Source ?? "IRSAT",
    upliftSource
  };
}
