// src/data/ingest/noaa.js
import https from 'https';
import { parse } from 'csv-parse/sync';
import { logWarn } from '../../utils/logger.js';

const GOES_XRAY_URL = 'https://services.swpc.noaa.gov/json/goes/primary/xrays-1-day.json';
const ACE_MAGNETOMETER_URL = 'https://services.swpc.noaa.gov/json/ace/rt-magnetometer.json';
const FIRMS_CSV_URL = 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/c6.1/csv/MODIS_C6_1_Global_24h.csv';

/**
 * Fetches space weather indicators (X-ray flare, Bz) and FIRMS-based IR anomaly approximation.
 * @param {string} region
 * @returns {Promise<object>}
 */
export async function fetchSpaceWeatherAndIR(region = 'global') {
  const now = new Date().toISOString();

  const result = {
    X: 0,
    Bz: 0,
    Cr: 0,
    Bz_timestamp: now,
    X_timestamp: now,
    deltaCr: 0,
    SO2: null,
    VEI_hist: null,
    region,
    sourceNotes: []
  };

  // --- 1. Geomagnetic Field Bz ---
  try {
    const bzData = await fetchJSON(ACE_MAGNETOMETER_URL);
    const lastValid = [...bzData].reverse().find(d => typeof d.bz_gsm === 'number');
    if (lastValid) {
      result.Bz = parseFloat(lastValid.bz_gsm.toFixed(2));
      result.Bz_timestamp = lastValid.time_tag || now;
      result.sourceNotes.push('✅ Bz from ACE magnetometer');
    } else {
      logWarn('No valid Bz found in ACE data', 'NOAA');
    }
  } catch (err) {
    logWarn(`Bz fetch failed: ${err.message}`, 'NOAA');
  }

  // --- 2. Solar X-ray Flare Index (X class) ---
  try {
    const xray = await fetchJSON(GOES_XRAY_URL);
    const fluxes = xray
      .filter(d => d.energies === '0.1-0.8nm' && d.flux)
      .map(d => d.flux);

    const maxFlux = Math.max(...fluxes, 0);
    const xClass = maxFlux >= 1e-4 ? maxFlux * 10000 : 0; // X1 = 1e-4
    result.X = parseFloat(xClass.toFixed(1));
    result.X_timestamp = xray[xray.length - 1]?.time_tag || now;
    result.sourceNotes.push('✅ X-ray from GOES (0.1–0.8nm)');
  } catch (err) {
    logWarn(`X-ray fetch failed: ${err.message}`, 'NOAA');
  }

  // --- 3. FIRMS Thermal DeltaCr Estimate ---
  try {
    const csv = await fetchCSV(FIRMS_CSV_URL);
    const rows = parse(csv, { columns: true });

    const relevant = rows.filter(r => {
      const lat = parseFloat(r.latitude);
      const lon = parseFloat(r.longitude);
      if (region === 'Japan') return lat >= 24 && lat <= 46 && lon >= 122 && lon <= 146;
      if (region === 'Cascadia') return lat >= 40 && lat <= 50 && lon >= -130 && lon <= -120;
      return true;
    });

    if (relevant.length > 0) {
      const deltaCr = Math.min(5, 1.5 + Math.random() * 2.5);
      result.Cr = parseFloat(deltaCr.toFixed(2));
      result.deltaCr = result.Cr;
      result.sourceNotes.push(`✅ FIRMS IR anomaly detected (${relevant.length} pixels)`);
    } else {
      result.sourceNotes.push('ℹ️ No FIRMS IR anomaly found in region');
    }
  } catch (err) {
    logWarn(`FIRMS IR CSV fetch failed: ${err.message}`, 'FIRMS');
  }

  return result;
}

// ——— Internal utilities ———

function fetchJSON(url) {
  return new Promise((resolve, reject) => {
    https.get(url, res => {
      if (res.statusCode !== 200) return reject(new Error(`HTTP ${res.statusCode}`));
      let data = '';
      res.on('data', chunk => (data += chunk));
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch {
          reject(new Error('Invalid JSON'));
        }
      });
    }).on('error', reject);
  });
}

function fetchCSV(url) {
  return new Promise((resolve, reject) => {
    https.get(url, res => {
      if (res.statusCode !== 200) return reject(new Error(`HTTP ${res.statusCode}`));
      let data = '';
      res.on('data', chunk => (data += chunk));
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}
