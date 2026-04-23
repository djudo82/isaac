import https from 'https';
import { URL } from 'url';
import { config } from '../../config.js';
import fs from 'fs';
import path from 'path';

/**
 * Fetches recent seismic data from USGS within the past 72 hours for a specified region.
 * Converts raw earthquake data into key metrics for the ISAAC engine.
 */
export async function fetchUSGSData(region = "Japan") {
  const now = new Date();
  const past = new Date(now.getTime() - 72 * 3600000).toISOString(); // 72h back

  const regions = {
    Japan:      { minlatitude: 24, maxlatitude: 46, minlongitude: 122, maxlongitude: 146 },
    Cascadia:   { minlatitude: 40, maxlatitude: 50, minlongitude: -130, maxlongitude: -120 },
    California: { minlatitude: 32, maxlatitude: 42, minlongitude: -125, maxlongitude: -114 }
  };

  const box = regions[region] || null;
  const url = new URL(config.USGS_API);

  url.searchParams.set('format', 'geojson');
  url.searchParams.set('starttime', past);
  url.searchParams.set('minmag', 3.5);

  if (box) {
    url.searchParams.set('minlatitude', box.minlatitude);
    url.searchParams.set('maxlatitude', box.maxlatitude);
    url.searchParams.set('minlongitude', box.minlongitude);
    url.searchParams.set('maxlongitude', box.maxlongitude);
  }

  try {
    const data = await fetchGeoJSON(url);
    const snapshot = processEarthquakeData(data);
    const outputPath = path.resolve(`src/data/cache/quakes-${region}.json`);
    fs.writeFileSync(outputPath, JSON.stringify(snapshot, null, 2));
    console.log(`✅ USGS snapshot written: ${outputPath}`);
    return snapshot;
  } catch (err) {
    console.warn('⚠️ USGS data fetch failed:', err.message);
    return {
      S: 0, T: 0, M: 0, Fo: 0, Qf: 0, Fo_v: 0, SwarmScore: 0,
      timestamp: new Date().toISOString()
    };
  }
}

function fetchGeoJSON(url) {
  return new Promise((resolve, reject) => {
    let raw = '';
    https.get(url, res => {
      if (res.statusCode !== 200) return reject(new Error(`HTTP ${res.statusCode}`));
      res.on('data', chunk => raw += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(raw));
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

function processEarthquakeData(feed) {
  const features = feed.features || [];
  if (!features.length) {
    return {
      S: 0, T: 0, M: 0, Fo: 0, Qf: 0, Fo_v: 0, SwarmScore: 0,
      timestamp: new Date().toISOString()
    };
  }

  const magnitudes = features.map(f => f.properties.mag || 0);
  const M = Math.max(...magnitudes);
  const S = magnitudes.reduce((sum, m) => sum + Math.pow(10, 1.5 * m), 0);
  const T = features.length;
  const recent = features.filter(f => Date.now() - f.properties.time < 24 * 3600000);
  const Fo = recent.length;
  const Qf = magnitudes.filter(m => m > 4.5).length;
  const SwarmScore = calcSwarmScore(features);

  return {
    S: parseFloat(S.toFixed(1)),
    T,
    M: parseFloat(M.toFixed(1)),
    Fo,
    Qf,
    Fo_v: estimateVolcanicTremors(T),
    SwarmScore: parseFloat(SwarmScore.toFixed(2)),
    timestamp: new Date().toISOString()
  };
}

function estimateVolcanicTremors(T) {
  return Math.min(10, Math.floor(T / 8));
}

function calcSwarmScore(features) {
  if (!features.length) return 0;
  const mags = features.map(f => f.properties.mag || 0);
  const avgMag = mags.reduce((a, b) => a + b, 0) / mags.length;
  const clusterScore = features.length / 100;
  return avgMag * clusterScore;
}