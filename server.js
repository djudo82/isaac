// ───── ISAAC Geo-Risk API ─────────────────────────────────────────────
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import { synthData } from './src/data/ingest/synth.js';
import { normalizeInput } from './src/utils/normalize.js';
import { calculateRiskIndex } from './src/logic/formula.js';

const app = express();
app.use(cors());
app.use(express.json());
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'src', 'data');
const FORMULA_HISTORY_DIR = path.join(DATA_DIR, 'formula-history');
const FORMULA_CALIBRATION_DIR = path.join(DATA_DIR, 'formula-calibration');
const HAZARD_WATCHLIST_DIR = path.join(DATA_DIR, 'hazard-watchlists');
const UPDATE_TOKEN = process.env.ISAAC_UPDATE_TOKEN || 'change-me-local-token';
const AUTO_UPDATE_CRON = process.env.ISAAC_AUTO_UPDATE_CRON || '*/15 * * * *';
const DEFAULT_WATCHLIST_THRESHOLD = Number(process.env.ISAAC_WATCHLIST_THRESHOLD || 65);

if (!process.env.ISAAC_UPDATE_TOKEN) {
  console.warn('[SECURITY] ISAAC_UPDATE_TOKEN not set. Using local fallback token.');
}

function safeRegion(region = 'global') {
  return String(region || 'global').trim().replace(/[^\w-]/g, '_');
}

function cachePath(region) {
  return path.join(DATA_DIR, `cache-${safeRegion(region)}.json`);
}

function historyPath(region) {
  return path.join(FORMULA_HISTORY_DIR, `formula-history-${safeRegion(region)}.json`);
}

function calibrationPath(region) {
  return path.join(FORMULA_CALIBRATION_DIR, `formula-calibration-${safeRegion(region)}.json`);
}

function watchlistPath(region) {
  return path.join(HAZARD_WATCHLIST_DIR, `hazard-watchlist-${safeRegion(region)}.json`);
}

function readCache(region) {
  const file = cachePath(region);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeCache(region, payload) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(cachePath(region), JSON.stringify(payload, null, 2), 'utf8');
}

function readFormulaHistory(region) {
  const file = historyPath(region);
  if (!fs.existsSync(file)) {
    return {
      region,
      updatedAt: null,
      pending: null,
      resolved: [],
      leaderboard: []
    };
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeFormulaHistory(region, payload) {
  if (!fs.existsSync(FORMULA_HISTORY_DIR)) {
    fs.mkdirSync(FORMULA_HISTORY_DIR, { recursive: true });
  }
  fs.writeFileSync(historyPath(region), JSON.stringify(payload, null, 2), 'utf8');
}

function defaultCalibration() {
  const defaultFactorAdjustments = {
    S: 1, T: 1, M: 1, Bz: 1, X: 1, A: 1, Qf: 1, ET: 1, L: 1, Gt: 1, Cr: 1, Fo: 1, V: 1
  };
  return {
    updatedAt: null,
    learningMode: 'balanced',
    safety: {
      autoFallbackEnabled: true,
      recentMeanAccuracy: null,
      consecutiveDeclines: 0,
      lastAutoFallbackAt: null
    },
    formulas: {
      v6_1_default: { scale: 1, bias: 0, samples: 0, factorAdjustments: { ...defaultFactorAdjustments } },
      seismic_focus: { scale: 1, bias: 0, samples: 0, factorAdjustments: { ...defaultFactorAdjustments } },
      space_weather_focus: { scale: 1, bias: 0, samples: 0, factorAdjustments: { ...defaultFactorAdjustments } }
    }
  };
}

function readCalibration(region) {
  const file = calibrationPath(region);
  if (!fs.existsSync(file)) {
    return defaultCalibration();
  }
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!parsed.learningMode) parsed.learningMode = 'balanced';
  if (!parsed.safety) {
    parsed.safety = defaultCalibration().safety;
  }
  return parsed;
}

function writeCalibration(region, payload) {
  if (!fs.existsSync(FORMULA_CALIBRATION_DIR)) {
    fs.mkdirSync(FORMULA_CALIBRATION_DIR, { recursive: true });
  }
  fs.writeFileSync(calibrationPath(region), JSON.stringify(payload, null, 2), 'utf8');
}

function defaultWatchlist(region) {
  return {
    region,
    threshold: DEFAULT_WATCHLIST_THRESHOLD,
    lastState: {},
    alerts: [],
    updatedAt: null
  };
}

function readWatchlist(region) {
  const file = watchlistPath(region);
  if (!fs.existsSync(file)) return defaultWatchlist(region);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeWatchlist(region, payload) {
  if (!fs.existsSync(HAZARD_WATCHLIST_DIR)) {
    fs.mkdirSync(HAZARD_WATCHLIST_DIR, { recursive: true });
  }
  fs.writeFileSync(watchlistPath(region), JSON.stringify(payload, null, 2), 'utf8');
}

function rebuildLeaderboard(resolved = []) {
  const byFormula = new Map();

  for (const entry of resolved) {
    for (const formula of entry.formulas || []) {
      if (!byFormula.has(formula.id)) {
        byFormula.set(formula.id, {
          id: formula.id,
          label: formula.label,
          observations: 0,
          totalAbsError: 0,
          totalAccuracy: 0
        });
      }
      const bucket = byFormula.get(formula.id);
      bucket.observations += 1;
      bucket.totalAbsError += Number(formula.absError ?? 0);
      bucket.totalAccuracy += Number(formula.accuracy ?? 0);
    }
  }

  return Array.from(byFormula.values())
    .map((entry) => ({
      id: entry.id,
      label: entry.label,
      observations: entry.observations,
      meanAbsoluteError: Number((entry.totalAbsError / Math.max(1, entry.observations)).toFixed(2)),
      meanAccuracy: Number((entry.totalAccuracy / Math.max(1, entry.observations)).toFixed(2))
    }))
    .sort((a, b) => b.meanAccuracy - a.meanAccuracy);
}

function tweakInputs(normalized, multipliers) {
  const adjusted = { ...normalized };
  Object.entries(multipliers).forEach(([key, factor]) => {
    const value = adjusted[key];
    if (typeof value === 'number') {
      adjusted[key] = value * factor;
    }
  });
  return adjusted;
}

function buildFormulaOutputs(normalized, calibration = defaultCalibration()) {
  const variants = [
    { id: 'v6_1_default', label: 'V6.1 Default', multipliers: {} },
    { id: 'seismic_focus', label: 'Seismic Focus', multipliers: { S: 1.2, Fo: 1.25, Qf: 1.15, Cr: 1.1 } },
    { id: 'space_weather_focus', label: 'Space Weather Focus', multipliers: { Bz: 1.35, X: 1.2, ET: 1.15, Gt: 1.1 } }
  ];

  const outputs = variants.map((variant) => {
    const adaptive = calibration.formulas?.[variant.id]?.factorAdjustments ?? {};
    const effectiveMultipliers = {};
    const allFactorKeys = new Set([...Object.keys(variant.multipliers), ...Object.keys(adaptive)]);
    for (const key of allFactorKeys) {
      const base = variant.multipliers[key] ?? 1;
      const learned = adaptive[key] ?? 1;
      effectiveMultipliers[key] = base * learned;
    }
    const adjustedInput = tweakInputs(normalized, effectiveMultipliers);
    const result = calculateRiskIndex(adjustedInput);
    return {
      id: variant.id,
      label: variant.label,
      riskScore: result.riskScore,
      alertLevel: result.level,
      topDrivers: result.topDrivers,
      factorVector: {
        S: adjustedInput.S ?? 0,
        T: adjustedInput.T ?? 0,
        M: adjustedInput.M ?? 0,
        Bz: adjustedInput.Bz ?? 0,
        X: adjustedInput.X ?? 0,
        A: adjustedInput.A ?? 0,
        Qf: adjustedInput.Qf ?? 0,
        ET: adjustedInput.ET ?? 0,
        L: adjustedInput.L ?? 0,
        Gt: adjustedInput.Gt ?? 0,
        Cr: adjustedInput.Cr ?? 0,
        Fo: adjustedInput.Fo ?? 0,
        V: adjustedInput.V ?? 0
      }
    };
  });

  const avg = outputs.reduce((sum, model) => sum + model.riskScore, 0) / outputs.length;
  const withConsensus = outputs.map((model) => {
    const delta = Math.abs(model.riskScore - avg);
    const estimatedAccuracy = Math.max(0, Math.min(100, Number((100 - delta * 0.35).toFixed(1))));
    return { ...model, estimatedAccuracy };
  });

  withConsensus.sort((a, b) => b.estimatedAccuracy - a.estimatedAccuracy);
  return withConsensus;
}

function calibrateScore(rawScore, calibration = { scale: 1, bias: 0 }) {
  const calibrated = rawScore * calibration.scale + calibration.bias;
  return Number(Math.max(0, calibrated).toFixed(1));
}

function learnCalibrationFromHistory(resolved = [], previousCalibration = defaultCalibration()) {
  const next = {
    updatedAt: new Date().toISOString(),
    learningMode: previousCalibration.learningMode || 'balanced',
    safety: { ...defaultCalibration().safety, ...(previousCalibration.safety || {}) },
    formulas: { ...defaultCalibration().formulas }
  };
  const learningRateByMode = {
    conservative: 0.008,
    balanced: 0.015,
    aggressive: 0.03
  };
  const learningRate = learningRateByMode[next.learningMode] ?? learningRateByMode.balanced;

  for (const formulaId of Object.keys(next.formulas)) {
    const samples = [];
    for (const entry of resolved) {
      for (const formula of entry.formulas || []) {
        if (formula.id === formulaId && Number.isFinite(formula.rawRiskScore) && Number.isFinite(formula.actualRiskScore)) {
          samples.push({ x: Number(formula.rawRiskScore), y: Number(formula.actualRiskScore) });
        }
      }
    }

    const recent = samples.slice(-120);
    if (recent.length < 10) {
      next.formulas[formulaId] = {
        ...previousCalibration.formulas?.[formulaId],
        samples: recent.length
      };
      continue;
    }

    const n = recent.length;
    const sumX = recent.reduce((s, p) => s + p.x, 0);
    const sumY = recent.reduce((s, p) => s + p.y, 0);
    const meanX = sumX / n;
    const meanY = sumY / n;
    const numerator = recent.reduce((s, p) => s + (p.x - meanX) * (p.y - meanY), 0);
    const denominator = recent.reduce((s, p) => s + (p.x - meanX) ** 2, 0);
    const rawScale = denominator > 0 ? numerator / denominator : 1;
    const rawBias = meanY - rawScale * meanX;

    // Clamp learned params to keep the model stable and avoid overfitting spikes.
    const scale = Number(Math.min(1.35, Math.max(0.65, rawScale)).toFixed(4));
    const bias = Number(Math.min(120, Math.max(-120, rawBias)).toFixed(3));

    const previousAdjustments = previousCalibration.formulas?.[formulaId]?.factorAdjustments ?? defaultCalibration().formulas[formulaId].factorAdjustments;
    const tunedAdjustments = { ...previousAdjustments };
    const factorKeys = Object.keys(tunedAdjustments);
    const recentResolved = resolved.slice(-120);
    for (const entry of recentResolved) {
      const formula = (entry.formulas || []).find((f) => f.id === formulaId);
      if (!formula || !formula.factorVector || !Number.isFinite(formula.actualRiskScore) || !Number.isFinite(formula.rawRiskScore)) continue;
      const err = Number(formula.actualRiskScore) - Number(formula.rawRiskScore);
      const normalizedError = Math.max(-1, Math.min(1, err / 100));

      for (const key of factorKeys) {
        const feature = Number(formula.factorVector[key] ?? 0);
        const centeredFeature = Math.max(-1, Math.min(1, feature / 100 - 0.5));
        const delta = learningRate * normalizedError * centeredFeature;
        tunedAdjustments[key] = Number(Math.min(1.8, Math.max(0.5, tunedAdjustments[key] + delta)).toFixed(4));
      }
    }

    next.formulas[formulaId] = { scale, bias, samples: n, factorAdjustments: tunedAdjustments };
  }

  // Safety switch: if aggressive mode keeps degrading, auto-fallback to balanced.
  const latestAccuracies = (resolved || [])
    .slice(-20)
    .map((entry) => {
      const formulas = entry.formulas || [];
      if (!formulas.length) return null;
      return formulas.reduce((sum, f) => sum + Number(f.accuracy ?? 0), 0) / formulas.length;
    })
    .filter((v) => Number.isFinite(v));

  const previousMean = Number.isFinite(next.safety.recentMeanAccuracy) ? next.safety.recentMeanAccuracy : null;
  const currentMean = latestAccuracies.length
    ? latestAccuracies.reduce((s, v) => s + v, 0) / latestAccuracies.length
    : previousMean;

  if (Number.isFinite(previousMean) && Number.isFinite(currentMean) && currentMean < previousMean - 0.35) {
    next.safety.consecutiveDeclines = (next.safety.consecutiveDeclines || 0) + 1;
  } else if (Number.isFinite(currentMean) && Number.isFinite(previousMean) && currentMean >= previousMean) {
    next.safety.consecutiveDeclines = 0;
  }

  next.safety.recentMeanAccuracy = Number.isFinite(currentMean) ? Number(currentMean.toFixed(2)) : null;

  if (
    next.safety.autoFallbackEnabled &&
    next.learningMode === 'aggressive' &&
    (next.safety.consecutiveDeclines || 0) >= 3
  ) {
    next.learningMode = 'balanced';
    next.safety.lastAutoFallbackAt = new Date().toISOString();
    next.safety.consecutiveDeclines = 0;
  }

  return next;
}

async function buildSnapshot(region) {
  const raw = await synthData(region);
  const normalized = normalizeInput(raw);
  const primary = calculateRiskIndex(normalized);
  const now = new Date().toISOString();
  const history = readFormulaHistory(region);
  const existingCalibration = readCalibration(region);
  const formulaOutputsRaw = buildFormulaOutputs(normalized, existingCalibration);

  if (history.pending?.formulas?.length) {
    const resolvedFormulas = history.pending.formulas.map((predicted) => {
      const absError = Math.abs(predicted.predictedRiskScore - primary.riskScore);
      const accuracy = Number(Math.max(0, 100 - absError).toFixed(2));
      return {
        ...predicted,
        actualRiskScore: primary.riskScore,
        absError: Number(absError.toFixed(2)),
        accuracy
      };
    });

    history.resolved.push({
      predictedAt: history.pending.timestamp,
      resolvedAt: now,
      actualRiskScore: primary.riskScore,
      formulas: resolvedFormulas
    });

    if (history.resolved.length > 500) {
      history.resolved = history.resolved.slice(-500);
    }
  }

  const learnedCalibration = learnCalibrationFromHistory(history.resolved, existingCalibration);
  writeCalibration(region, learnedCalibration);

  const formulaOutputs = formulaOutputsRaw
    .map((formula) => {
      const formulaCalibration = learnedCalibration.formulas?.[formula.id] ?? { scale: 1, bias: 0, samples: 0 };
      const calibratedRiskScore = calibrateScore(formula.riskScore, formulaCalibration);
      return {
        ...formula,
        rawRiskScore: formula.riskScore,
        riskScore: calibratedRiskScore,
        calibration: formulaCalibration,
        factorVector: formula.factorVector
      };
    })
    .sort((a, b) => b.estimatedAccuracy - a.estimatedAccuracy);

  history.pending = {
    timestamp: now,
    formulas: formulaOutputs.map((formula) => ({
      id: formula.id,
      label: formula.label,
      rawRiskScore: formula.rawRiskScore,
      predictedRiskScore: formula.riskScore,
      factorVector: formula.factorVector
    }))
  };
  history.updatedAt = now;
  history.leaderboard = rebuildLeaderboard(history.resolved);
  writeFormulaHistory(region, history);

  return {
    region,
    timestamp: now,
    riskScore: primary.riskScore,
    alertLevel: primary.level,
    topDrivers: primary.topDrivers,
    formulaOutputs,
    calibration: learnedCalibration,
    formulaLeaderboard: history.leaderboard,
    resolvedFormulaSamples: history.resolved.slice(-10).reverse(),
    recommendedFormula: formulaOutputs[0]?.id ?? 'v6_1_default',
    raw,
    normalized
  };
}

function readUpdateToken(req) {
  const headerToken = req.headers['x-api-token'];
  const auth = req.headers.authorization || '';
  if (typeof headerToken === 'string' && headerToken.trim()) return headerToken.trim();
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

function requireUpdateToken(req, res, next) {
  const incomingToken = readUpdateToken(req);
  if (!incomingToken || incomingToken !== UPDATE_TOKEN) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Valid API token required for update endpoint.'
    });
  }
  return next();
}

function adminStatus(region) {
  const cache = readCache(region);
  const history = readFormulaHistory(region);
  const lastUpdate = cache?.timestamp ?? null;
  const ageMinutes = lastUpdate
    ? Number(((Date.now() - new Date(lastUpdate).getTime()) / 60000).toFixed(1))
    : null;

  return {
    region,
    tokenValidation: {
      configured: Boolean(process.env.ISAAC_UPDATE_TOKEN),
      usingDefaultToken: !process.env.ISAAC_UPDATE_TOKEN,
      requestTokenValid: false
    },
    schedule: {
      cron: AUTO_UPDATE_CRON,
      recommendation: 'Configure Render cron to POST /api/update/:region using your API token.',
      endpointTemplate: '/api/update/:region'
    },
    lastUpdate,
    cacheAgeMinutes: ageMinutes,
    formulaLeaderboard: history.leaderboard || [],
    resolvedSamples: (history.resolved || []).slice(-10).reverse(),
    calibration: readCalibration(region),
    continuousBacktest: {
      enabled: true,
      mode: 'auto-after-each-update',
      learningMode: readCalibration(region).learningMode || 'balanced',
      note: 'Each refresh resolves previous predictions, recomputes error, and recalibrates formula output.'
    }
  };
}

function severityBand(score) {
  if (score >= 85) return 'critical';
  if (score >= 65) return 'high';
  if (score >= 40) return 'moderate';
  return 'low';
}

const REGION_GEO = {
  global: { center: { lat: 20, lon: 0 }, bounds: { north: 85, south: -60, east: 180, west: -180 } },
  Japan: { center: { lat: 36.2, lon: 138.3 }, bounds: { north: 46.5, south: 24, east: 146.5, west: 122 } },
  Cascadia: { center: { lat: 45.5, lon: -124 }, bounds: { north: 52, south: 39, east: -116, west: -130 } },
  California: { center: { lat: 36.8, lon: -119.4 }, bounds: { north: 42.1, south: 32.2, east: -114.1, west: -124.7 } },
  Philippines: { center: { lat: 12.7, lon: 122.8 }, bounds: { north: 21.5, south: 4.5, east: 127.5, west: 116.5 } },
  Indonesia: { center: { lat: -2.5, lon: 118 }, bounds: { north: 6.5, south: -11.5, east: 141.5, west: 95 } },
  Alaska: { center: { lat: 64.2, lon: -150 }, bounds: { north: 71.5, south: 51, east: -129, west: -170 } },
  'New Zealand': { center: { lat: -41.2, lon: 174.7 }, bounds: { north: -33.8, south: -47.8, east: 179.1, west: 166 } }
};

function probabilityBucket(confidence) {
  if (confidence >= 80) return '80%+';
  if (confidence >= 60) return '60%+';
  if (confidence >= 40) return '40%+';
  return '20%+';
}

function probabilityBands(confidence) {
  return [20, 40, 60, 80].map((v) => ({ threshold: v, reached: confidence >= v }));
}

function hoursFromNow(hours) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

function generateHazardForecast(snapshot) {
  const normalized = snapshot.normalized || {};
  const region = snapshot.region || 'global';
  const geo = REGION_GEO[region] || REGION_GEO.global;
  const hazards = [];

  const seismicScore = Math.min(100, Math.max(0, (normalized.S ?? 0) * 0.45 + (normalized.Fo ?? 0) * 0.4 + (normalized.Qf ?? 0) * 0.15));
  hazards.push({
    type: 'Seismic Escalation',
    where: region,
    windowStart: hoursFromNow(6),
    windowEnd: hoursFromNow(72),
    severityScore: Number(seismicScore.toFixed(1)),
    severity: severityBand(seismicScore),
    confidence: Number((45 + seismicScore * 0.45).toFixed(1)),
    rationale: 'Driven by foreshock clustering, seismic energy, and quiet-field disruption.',
    location: geo
  });

  const volcanicScore = Math.min(100, Math.max(0, (normalized.V ?? 0) * 0.55 + (normalized.Cr ?? 0) * 0.25 + (normalized.M ?? 0) * 0.2));
  hazards.push({
    type: 'Volcanic / Thermal Disturbance',
    where: region,
    windowStart: hoursFromNow(12),
    windowEnd: hoursFromNow(96),
    severityScore: Number(volcanicScore.toFixed(1)),
    severity: severityBand(volcanicScore),
    confidence: Number((35 + volcanicScore * 0.5).toFixed(1)),
    rationale: 'Uses volcanic factor, crustal thermal anomaly, and magma proxy trend.',
    location: geo
  });

  const geomagneticScore = Math.min(100, Math.max(0, (normalized.Bz ?? 0) * 0.45 + (normalized.X ?? 0) * 0.4 + (normalized.ET ?? 0) * 0.15));
  hazards.push({
    type: 'Geomagnetic / Space Weather Stress',
    where: `${region} + connected infrastructure`,
    windowStart: hoursFromNow(3),
    windowEnd: hoursFromNow(48),
    severityScore: Number(geomagneticScore.toFixed(1)),
    severity: severityBand(geomagneticScore),
    confidence: Number((40 + geomagneticScore * 0.45).toFixed(1)),
    rationale: 'Combines geomagnetic delta, flare signal, and ionospheric transfer pressure.',
    location: geo
  });

  const compoundingScore = Math.min(
    100,
    Math.max(
      0,
      snapshot.riskScore * 0.55 +
        (seismicScore + volcanicScore + geomagneticScore) / 3 * 0.45
    )
  );
  hazards.push({
    type: 'Multi-Hazard Compound Window',
    where: region,
    windowStart: hoursFromNow(24),
    windowEnd: hoursFromNow(120),
    severityScore: Number(compoundingScore.toFixed(1)),
    severity: severityBand(compoundingScore),
    confidence: Number((30 + compoundingScore * 0.5).toFixed(1)),
    rationale: 'Represents overlap risk when multiple independent drivers stay elevated.',
    location: geo
  });

  return hazards
    .map((hazard) => ({
      ...hazard,
      probabilityBucket: probabilityBucket(hazard.confidence),
      probabilityBands: probabilityBands(hazard.confidence)
    }))
    .sort((a, b) => b.severityScore - a.severityScore);
}

function evaluateWatchlist(region, hazards) {
  const watchlist = readWatchlist(region);
  const threshold = Number(watchlist.threshold ?? DEFAULT_WATCHLIST_THRESHOLD);
  const lastState = { ...(watchlist.lastState || {}) };
  const newlyTriggered = [];

  for (const hazard of hazards) {
    const key = `${hazard.type}|${hazard.where}`;
    const isAbove = hazard.severityScore >= threshold;
    const wasAbove = Boolean(lastState[key]);
    if (isAbove && !wasAbove) {
      const alert = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        createdAt: new Date().toISOString(),
        type: hazard.type,
        where: hazard.where,
        severityScore: hazard.severityScore,
        severity: hazard.severity,
        confidence: hazard.confidence,
        threshold,
        message: `${hazard.type} crossed watchlist threshold ${threshold} in ${hazard.where}.`
      };
      newlyTriggered.push(alert);
      watchlist.alerts.unshift(alert);
    }
    lastState[key] = isAbove;
  }

  watchlist.lastState = lastState;
  watchlist.updatedAt = new Date().toISOString();
  watchlist.threshold = threshold;
  watchlist.alerts = (watchlist.alerts || []).slice(0, 100);
  writeWatchlist(region, watchlist);

  return {
    threshold,
    newlyTriggered,
    recentAlerts: watchlist.alerts.slice(0, 20)
  };
}

// ─────────────────────────────────────────────
// 🔵 Root route for simple health display
// ─────────────────────────────────────────────
app.get('/', (req, res) => {
  res.send('🌐 ISAAC Geo-Risk API is online. Try /api/status or /api/latest/global');
});

// ─────────────────────────────────────────────
// ✅ /api/status → Basic health check
// ─────────────────────────────────────────────
app.get('/api/status', (req, res) => {
  res.json({ ok: true, message: "ISAAC backend is running properly" });
});

app.get('/api/help', (req, res) => {
  res.json({
    intro: 'ISAAC is a geophysical risk dashboard that compares multiple formula variants and summarizes elevated risk drivers.',
    howToUse: [
      'Select a region in the web UI and click "Update Data Info" to fetch the newest signals.',
      'Review the formula comparison table to see which model currently looks most reliable.',
      'Use the alert level and top drivers as a directional guide rather than a deterministic prediction.'
    ],
    endpoints: {
      latest: '/api/latest/:region',
      update: '/api/update/:region',
      admin: '/api/admin/:region',
      status: '/api/status'
    }
  });
});

// ─────────────────────────────────────────────
// 🔄 /api/latest/:region → Full JSON risk report
// ─────────────────────────────────────────────
app.get('/api/latest/:region', async (req, res) => {
  try {
    const region = req.params.region;
    const shouldRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    let payload = null;

    if (!shouldRefresh) {
      payload = readCache(region);
    }
    if (!payload) {
      payload = await buildSnapshot(region);
      writeCache(region, payload);
    }

    res.json({ ...payload, source: shouldRefresh ? 'live-refresh' : 'cache-or-live' });
  } catch (err) {
    console.error(`[API ERROR] /latest/${req.params.region} → ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/update/:region', requireUpdateToken, async (req, res) => {
  try {
    const region = req.params.region;
    const payload = await buildSnapshot(region);
    writeCache(region, payload);
    res.json({ ok: true, message: 'Region data refreshed.', ...payload, source: 'manual-update' });
  } catch (err) {
    console.error(`[API ERROR] /update/${req.params.region} → ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/:region', (req, res) => {
  try {
    const region = req.params.region;
    const status = adminStatus(region);
    const incomingToken = readUpdateToken(req);
    status.tokenValidation.requestTokenValid = Boolean(incomingToken && incomingToken === UPDATE_TOKEN);
    status.schedulerPresets = [
      { region: 'global', cron: '*/15 * * * *', reason: 'Global baseline monitoring' },
      { region: 'Japan', cron: '*/10 * * * *', reason: 'High seismic activity region' },
      { region: 'Cascadia', cron: '*/10 * * * *', reason: 'Subduction zone tracking' },
      { region: 'California', cron: '*/10 * * * *', reason: 'Dense fault network' },
      { region: 'Philippines', cron: '*/12 * * * *', reason: 'Volcanic and seismic overlap' },
      { region: 'Indonesia', cron: '*/10 * * * *', reason: 'Ring of Fire hotspot' },
      { region: 'Alaska', cron: '*/12 * * * *', reason: 'Frequent high-magnitude events' },
      { region: 'New Zealand', cron: '*/15 * * * *', reason: 'Active plate boundary' }
    ];
    res.json(status);
  } catch (err) {
    console.error(`[API ERROR] /admin/${req.params.region} → ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/:region/learning-mode', requireUpdateToken, (req, res) => {
  try {
    const region = req.params.region;
    const mode = String(req.body?.mode || '').trim().toLowerCase();
    if (!['conservative', 'balanced', 'aggressive'].includes(mode)) {
      return res.status(400).json({
        error: 'Invalid mode',
        message: 'Mode must be one of: conservative, balanced, aggressive.'
      });
    }
    const calibration = readCalibration(region);
    calibration.learningMode = mode;
    calibration.updatedAt = new Date().toISOString();
    writeCalibration(region, calibration);
    return res.json({ ok: true, region, learningMode: mode });
  } catch (err) {
    console.error(`[API ERROR] /admin/${req.params.region}/learning-mode → ${err.message}`);
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/:region/safety-switch', requireUpdateToken, (req, res) => {
  try {
    const region = req.params.region;
    const enabled = Boolean(req.body?.enabled);
    const calibration = readCalibration(region);
    calibration.safety = {
      ...defaultCalibration().safety,
      ...(calibration.safety || {}),
      autoFallbackEnabled: enabled
    };
    calibration.updatedAt = new Date().toISOString();
    writeCalibration(region, calibration);
    return res.json({ ok: true, region, autoFallbackEnabled: enabled });
  } catch (err) {
    console.error(`[API ERROR] /admin/${req.params.region}/safety-switch → ${err.message}`);
    return res.status(500).json({ error: err.message });
  }
});

app.get('/api/backtest/:region', (req, res) => {
  try {
    const region = req.params.region;
    const history = readFormulaHistory(region);
    const calibration = readCalibration(region);
    const leaderboard = rebuildLeaderboard(history.resolved || []);

    res.json({
      region,
      runs: (history.resolved || []).length,
      leaderboard,
      calibration,
      message: 'Backtest summary generated from resolved historical predictions.'
    });
  } catch (err) {
    console.error(`[API ERROR] /backtest/${req.params.region} → ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/hazards/:region', async (req, res) => {
  try {
    const region = req.params.region;
    const shouldRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    let snapshot = null;
    if (!shouldRefresh) {
      snapshot = readCache(region);
    }
    if (!snapshot) {
      snapshot = await buildSnapshot(region);
      writeCache(region, snapshot);
    }

    const hazards = generateHazardForecast(snapshot);
    const watchlist = evaluateWatchlist(region, hazards);
    res.json({
      region,
      generatedAt: new Date().toISOString(),
      basedOnTimestamp: snapshot.timestamp,
      outlookHorizonHours: 120,
      hazards,
      watchlist
    });
  } catch (err) {
    console.error(`[API ERROR] /hazards/${req.params.region} → ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/hazards/:region/watchlist', requireUpdateToken, (req, res) => {
  try {
    const region = req.params.region;
    const threshold = Number(req.body?.threshold);
    if (!Number.isFinite(threshold) || threshold < 0 || threshold > 100) {
      return res.status(400).json({
        error: 'Invalid threshold',
        message: 'Threshold must be a number between 0 and 100.'
      });
    }
    const watchlist = readWatchlist(region);
    watchlist.threshold = Number(threshold.toFixed(1));
    watchlist.updatedAt = new Date().toISOString();
    writeWatchlist(region, watchlist);
    return res.json({ ok: true, region, threshold: watchlist.threshold });
  } catch (err) {
    console.error(`[API ERROR] /hazards/${req.params.region}/watchlist → ${err.message}`);
    return res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────
// 📝 /api/report/:region → Daily markdown summary
// ─────────────────────────────────────────────
app.get('/api/report/:region', (req, res) => {
  const { region } = req.params;
  const today = new Date().toISOString().split("T")[0];
  const filePath = path.join('reports', `${region}-${today}.md`);

  try {
    if (fs.existsSync(filePath)) {
      const markdown = fs.readFileSync(filePath, 'utf8');
      res.type('text/markdown').send(markdown);
    } else {
      res.status(404).json({ error: `No report found for ${region} on ${today}` });
    }
  } catch (err) {
    console.error(`[API ERROR] /report/${region} → ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────
// 🚀 Start server
// ─────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () =>
  console.log(`🌐 ISAAC API running on http://localhost:${PORT}`)
);

// 🛡️ Prevent early shutdown (for some node setups)
setInterval(() => {}, 1000);