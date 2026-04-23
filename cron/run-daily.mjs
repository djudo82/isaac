// cron/run-daily.js

import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';

import { synthData } from '../src/data/ingest/synth.js';
import { fetchUSGSData } from '../src/data/ingest/usgs.js';

import { normalizeInput } from '../src/utils/normalize.js';
import { calculateRiskIndex } from '../src/logic/formula.js';
import { getAlertDescriptor } from '../src/logic/thresholds.js'; // ✅ FIXED
import { getAstroIndex } from '../src/data/acf.mjs';              // ✅ FIXED
import { config } from '../src/config.js';
const REGIONS_PATH = 'src/data/regions.json';
const ANIMAL_LOG_PATH = 'src/data/animal-log.json';
const EVENT_LOG_PATH = 'src/data/event-log.json';

const REGIONS = fs.existsSync(REGIONS_PATH)
  ? Object.keys(JSON.parse(fs.readFileSync(REGIONS_PATH)))
  : ['Global'];

function calcAnimalBehaviorScore(region) {
  if (!fs.existsSync(ANIMAL_LOG_PATH)) return 1.0;
  const logs = JSON.parse(fs.readFileSync(ANIMAL_LOG_PATH));
  const now = Date.now();
  let score = 0;

  for (const entry of logs) {
    if (entry.region !== region) continue;
    const daysAgo = (now - new Date(entry.date).getTime()) / 86400000;
    const recency = Math.max(0, 1 - daysAgo / 10); // decay over 10 days
    score += entry.proximity * entry.weirdness * recency;
  }

  return Math.min(1 + score, 2.0);
}

async function run() {
  console.log('🔁 [ISAAC] Multi-Region Daily Run Started');

  for (const region of REGIONS) {
    try {
      console.log(`🌍 Region: ${region}`);

      // 1. Pull SO₂ from Earth Engine
      const pythonSO2 = spawnSync('python', ['scripts/sentinel_so2.py', region], { encoding: 'utf8' });
      if (pythonSO2.error) throw new Error(`Python SO₂ failed: ${pythonSO2.error.message}`);
      if (pythonSO2.stderr.trim()) console.warn(`⚠️ [EE stderr] ${region}:`, pythonSO2.stderr.trim());
      const so2 = parseFloat(pythonSO2.stdout.trim());
      if (!isNaN(so2)) console.log(`📡 [SO₂] ${region}: ${so2} mol/m²`);

      // 2. Pull Solar Inputs
     const solar = spawnSync('python', ['scripts/fetch_solar.py'], { encoding: 'utf8' });

let Bz = null, Xflare = null;

if (solar.error) {
  console.warn(`❌ Solar fetch failed: ${solar.error.message}`);
} else {
  if (solar.stderr.trim()) {
    console.warn(`⚠️ [Solar stderr]:`, solar.stderr.trim());
  }

  const rawOutput = solar.stdout.trim();

  try {
    // Validate JSON content
    if (!rawOutput.startsWith('{')) throw new Error("Invalid JSON format from solar script.");
    const solarData = JSON.parse(rawOutput);
    Bz = solarData.Bz ?? null;
    Xflare = solarData.Xflare ?? null;
    console.log(`☀️ [Solar] Bz=${Bz}, Xflare=${Xflare}`);
  } catch (e) {
    console.warn("⚠️ Failed to parse solar data JSON:", e.message);
  }
}

      // 3. Pull Seismic Snapshot
      const seismic = await fetchUSGSData(region);
      fs.mkdirSync('src/data/cache', { recursive: true });
      fs.writeFileSync(`src/data/cache/quakes-${region}.json`, JSON.stringify(seismic, null, 2));
      console.log(`🌐 [USGS] ${region} Quake Snapshot cached`);

      // 4. Synth raw data
      console.log(`🔧 [DEBUG] About to synthesize raw data for region: ${region}`);
const rawData = await synthData(region);
console.log(`✅ [DEBUG] Raw data synthesized for ${region}:`, rawData);

      // 5. Inject SO₂
     console.log(`🔧 [DEBUG] Injecting SO₂...`);
if (!rawData.SO2 && !isNaN(so2)) {
  rawData.SO2 = so2;
  rawData.sourceNotes ||= [];
  rawData.sourceNotes.push(`🛰 SO₂ injected from Earth Engine for ${region}`);
}
console.log(`✅ [DEBUG] SO₂ injection complete. Value: ${rawData.SO2}`);

      // 6. Inject Solar
      console.log(`🔧 [DEBUG] Injecting Solar Data...`);
rawData.Bz = Bz;
rawData.Xflare = Xflare;
rawData.sourceNotes ||= [];
if (Bz !== null) rawData.sourceNotes.push(`☀️ Bz injected from SWPC: ${Bz} nT`);
if (Xflare !== null) rawData.sourceNotes.push(`☀️ X-flare strength: ${Xflare} W/m²`);
console.log(`✅ [DEBUG] Solar injection complete. Bz=${Bz}, X=${Xflare}`);

      // 7. Inject Seismic
      console.log(`🔧 [DEBUG] Injecting Seismic Data...`);
rawData.S = seismic.S;
rawData.M = seismic.M;
rawData.T = seismic.T;
rawData.SwarmScore = seismic.SwarmScore;
rawData.Qf = seismic.Qf;
rawData.sourceNotes.push(`🌐 USGS data injected (SwarmScore=${seismic.SwarmScore})`);
console.log(`✅ [DEBUG] Seismic injection complete.`);

      // 8. Inject Lunar Alignment Index (L)
      console.log(`🔧 [DEBUG] Calculating Lunar Alignment Index...`);
const { L, ...astroDetails } = getAstroIndex(new Date());
console.log(`✅ [DEBUG] Astro Index Calculated. L=${L}`, astroDetails);

rawData.L = L;
rawData.sourceNotes.push(`🌑 Lunar-Alignment Index (L) = ${L}`);
rawData.sourceNotes.push(`🪐 Astro Index Breakdown: ${JSON.stringify(astroDetails)}`);
console.log(`🌑 [Astro Boost] L=${L}`, astroDetails);

      // 9. Inject Animal Behavior (A)
      const A = calcAnimalBehaviorScore(region);
console.log(`🦎 [Animal] Score for ${region} = ${A.toFixed(2)} (from ${ANIMAL_LOG_PATH})`);
rawData.A = A;
rawData.sourceNotes.push(`🦎 A = ${A.toFixed(2)} | Calculated from ${ANIMAL_LOG_PATH} using proximity × weirdness × recency`);

      // 10. Normalize + Score
      const normalized = normalizeInput(rawData);
      const { riskScore, level, topDrivers, V } = calculateRiskIndex(normalized);
      const alert = getAlertDescriptor(riskScore);
      normalized.V = V;

      // 11. Create Report
      const timestamp = new Date().toISOString();
      const report = {
        timestamp,
        region: normalized.region,
        riskScore,
        level,
        topDrivers,
        alert: { ...alert, calculated: true },
        data: normalized
      };

      // 12. Save Cache
      const cachePath = config.CACHE_PATH.replace('.json', `-${region}.json`);
      fs.writeFileSync(cachePath, JSON.stringify(report, null, 2));
      console.log(`✅ [CACHE] → ${cachePath}`);

      // 13. Save History
      const historyPath = config.HISTORY_PATH.replace('.json', `-${region}.json`);
      let history = [];
      if (fs.existsSync(historyPath)) {
        const content = fs.readFileSync(historyPath, 'utf8') || '[]';
        history = JSON.parse(content);
      }
      history.unshift(report);
      fs.writeFileSync(historyPath, JSON.stringify(history.slice(0, 100), null, 2));
      console.log(`🕓 [HISTORY] → ${history.length} entries`);

      // 14. Markdown Report
      const reportPath = `reports/${region}-${timestamp.split("T")[0]}.md`;
      const reportText = `# ISAAC Report: ${region}\n\n` +
  `- 📅 Date: ${timestamp}\n` +
  `- 🌋 Risk: ${riskScore} (${level})\n` +
  `- 🔥 Fires: ${normalized.fireCount}\n` +
  `- 🌀 SO₂: ${normalized.SO2} mol/m² (${normalized.so2Source})\n` +
  `- 📡 Seismic Swarm: ${normalized.SwarmScore}\n` +
  `- ☀️ Bz: ${normalized.Bz ?? 'n/a'}\n` +
  `- ☀️ X-flare: ${normalized.Xflare ?? 'n/a'}\n` +
  `- 🌑 L (Lunar Alignment): ${L} (moon phase = ${astroDetails.phase.toFixed(3)})\n` +
  `- 🦎 A (Animal Behavior): ${A.toFixed(2)}\n` +
  `- ⚡ ET (Energy Transfer Index): ${normalized.ET.toFixed(1)} / Raw: ${rawData.ET.toFixed(1)}\n` +
  `- 🔥 Gt (Geothermal Tension): ${normalized.Gt.toFixed(1)} / Raw: ${rawData.Gt.toFixed(1)}\n` +
  `- 📘 VEI: ${normalized.VEI_hist ?? 'n/a'}\n\n` +
  `### Notes\n${Array.isArray(normalized.sourceNotes) ? normalized.sourceNotes.join('\n') : '⚠️ No notes available'}`


      fs.mkdirSync('reports', { recursive: true });
      fs.writeFileSync(reportPath, reportText);
      console.log(`📝 [REPORT] Written → ${reportPath}`);

      // 15. Event Log
      const logEntry = {
  timestamp,
  region,
  predictedRisk: riskScore,
  riskLevel: level,
  SO2: normalized.SO2 ?? null,
  fireCount: normalized.fireCount ?? 0,
  VEI: normalized.VEI_hist ?? null,
  SwarmScore: normalized.SwarmScore ?? 0,
  Bz: normalized.Bz ?? null,
  Xflare: normalized.Xflare ?? null,
  L: normalized.L ?? null,
  A: normalized.A ?? null,
  ET: rawData.ET ?? null,      // ✅ NEW
  Gt: rawData.Gt ?? null,      // ✅ NEW
  eruptionConfirmed: false,
  verdict: "pending"
};


      let log = [];
      if (fs.existsSync(EVENT_LOG_PATH)) {
        try {
          const raw = fs.readFileSync(EVENT_LOG_PATH, 'utf8') || '[]';
          log = JSON.parse(raw);
        } catch {
          console.warn("⚠️ Failed to parse event-log.json, resetting...");
        }
      }
      log.unshift(logEntry);
      fs.writeFileSync(EVENT_LOG_PATH, JSON.stringify(log.slice(0, 500), null, 2));
      console.log(`📚 [LOG] Entry saved → ${EVENT_LOG_PATH}`);

      // 16. Cosmic Logs
      const cosmicLogPath = 'logs/cosmic-events.log';
      const cosmicEntry = `${timestamp} | ${region} | L=${L} | phase=${astroDetails.phase.toFixed(3)} | ` +
        `perigeeBoost=${astroDetails.perigeeBoost} | eclipse=${astroDetails.eclipseBoost} | ` +
        `conjunction=${astroDetails.conjunctionBoost} | zodiac=${astroDetails.zodiacBoost}\n`;

      fs.mkdirSync('logs', { recursive: true });
      fs.appendFileSync(cosmicLogPath, cosmicEntry);

      const csvPath = 'logs/lunar-index.csv';
      const csvHeader = 'timestamp,region,L,moonPhase,perigeeBoost,eclipseBoost,conjunctionBoost,zodiacBoost\n';
      if (!fs.existsSync(csvPath)) fs.writeFileSync(csvPath, csvHeader);
      const csvLine = `${timestamp},${region},${L},${astroDetails.phase.toFixed(3)},` +
        `${astroDetails.perigeeBoost},${astroDetails.eclipseBoost},${astroDetails.conjunctionBoost},${astroDetails.zodiacBoost}\n`;
      fs.appendFileSync(csvPath, csvLine);

      console.log(`✅ [ISAAC] ${region} done. Risk=${riskScore} (${level.toUpperCase()})\n`);
    } catch (err) {
      console.error(`❌ [ISAAC] ${region} failed:`, err.message);
    }
  }

  console.log('🎯 ISAAC Multi-Region Run Completed.');
}

run();
