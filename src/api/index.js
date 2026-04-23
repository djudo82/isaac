// src/api/index.js

import fs from 'fs';
import { config } from '../config.js';

const VERSION = '1.0.0';

/**
 * Root API metadata response.
 * Returns basic info, last update time, and endpoint map.
 *
 * @type {import('@sveltejs/kit').RequestHandler}
 */
export async function GET() {
  let lastUpdate = 'unknown';
  let riskScore = null;
  let V = null;

  try {
    if (fs.existsSync(config.CACHE_PATH)) {
      const cache = JSON.parse(fs.readFileSync(config.CACHE_PATH, 'utf8'));
      lastUpdate = cache?.timestamp || lastUpdate;
      riskScore = cache?.riskScore != null ? parseFloat(cache.riskScore.toFixed(1)) : null;
      V = cache?.data?.V != null ? parseFloat(cache.data.V.toFixed(2)) : null;
    }
  } catch (err) {
    console.warn('⚠️ Could not read cache.json:', err.message);
  }

  const response = {
    status: 'ok',
    name: 'ISAAC',
    description: 'Integrated Seismic & Atmospheric Alert Core',
    version: VERSION,
    lastUpdate,
    riskScore,
    volcanicFactor: V,
    endpoints: {
      root: '/api',
      latest: '/api/latest',
      forecast: '/api/forecast',
      feedback: '/api/feedback'
    }
  };

  return new Response(JSON.stringify(response, null, 2), {
    headers: { 'Content-Type': 'application/json' }
  });
}