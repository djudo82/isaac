// src/api/forecast.js

import fs from 'fs';
import { config } from '../config.js';
import { decay } from '../logic/decay.js';
import { getAlertLevel } from '../logic/thresholds.js';

/**
 * Returns time-decayed risk forecast based on latest cache.
 * Forecast spans: now, 12h, 24h, 48h into the future.
 *
 * @type {import('@sveltejs/kit').RequestHandler}
 */
export async function GET() {
  try {
    if (!fs.existsSync(config.CACHE_PATH)) {
      throw new Error('No cached report available.');
    }

    const raw = fs.readFileSync(config.CACHE_PATH, 'utf8');
    const cached = JSON.parse(raw);

    const baseRisk = parseFloat(cached?.riskScore || 0);
    const timestamp = cached?.timestamp ? new Date(cached.timestamp) : new Date();
    const now = new Date();
    const hoursSince = Math.floor((now - timestamp) / 3600000);

    const decayFn = (hoursAhead) =>
      Math.max(0, parseFloat((baseRisk * decay(timestamp.toISOString(), 36, hoursAhead)).toFixed(1)));

    const forecast = {
      status: 'ok',
      timestamp: now.toISOString(),
      now: {
        time: timestamp.toISOString(),
        score: baseRisk,
        level: getAlertLevel(baseRisk),
        V: cached?.data?.V || 0
      },
      projections: [
        {
          horizon: '12h',
          predictedScore: decayFn(hoursSince + 12),
          confidence: 0.85
        },
        {
          horizon: '24h',
          predictedScore: decayFn(hoursSince + 24),
          confidence: 0.74
        },
        {
          horizon: '48h',
          predictedScore: decayFn(hoursSince + 48),
          confidence: 0.65
        }
      ]
    };

    return new Response(JSON.stringify(forecast, null, 2), {
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (err) {
    console.error('❌ Forecast API Error:', err.message);
    return new Response(
      JSON.stringify({
        status: 'error',
        message: err.message || 'Forecast failed'
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
}