// src/api/latest.js

import fs from 'fs';
import { config } from '../config.js';

/**
 * GET endpoint to return the latest ISAAC alert data.
 * Used by frontend and third-party clients.
 * @returns {Response}
 */
export async function GET() {
  try {
    const report = readLatestReport();

    const response = {
      status: 'ok',
      riskScore: parseFloat(report.riskScore?.toFixed(1)) || 0,
      level: report.level || 'unknown',
      timestamp: report.timestamp || new Date().toISOString(),
      topDrivers: report.topDrivers || [],
      region: report.data?.region || 'global',
      V: parseFloat(report.data?.V?.toFixed(2)) || 0,
      explanation: `This alert is driven by ${report.topDrivers?.[0]?.factor || 'unknown'} and ${report.topDrivers?.[1]?.factor || 'others'}.`,
      data: report.data || {}
    };

    return new Response(JSON.stringify(response, null, 2), {
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (err) {
    console.error('❌ Failed to serve /latest:', err.message);
    return new Response(JSON.stringify({
      status: 'error',
      message: "ISAAC's cache is unavailable or malformed."
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

/**
 * CLI fallback for testing: run via `node src/api/latest.js`
 */
if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const report = readLatestReport();

    const response = {
      status: 'ok',
      riskScore: parseFloat(report.riskScore?.toFixed(1)) || 0,
      level: report.level || 'unknown',
      timestamp: report.timestamp || new Date().toISOString(),
      topDrivers: report.topDrivers || [],
      region: report.data?.region || 'global',
      V: parseFloat(report.data?.V?.toFixed(2)) || 0,
      explanation: `This alert is driven by ${report.topDrivers?.[0]?.factor || 'unknown'} and ${report.topDrivers?.[1]?.factor || 'others'}.`,
      data: report.data || {}
    };

    console.log(JSON.stringify(response, null, 2));
  } catch (err) {
    console.error('❌ CLI run failed: ISAAC cache unavailable or malformed.');
  }
}

/**
 * Loads the latest cached report from disk.
 * @returns {object} Parsed report object
 */
function readLatestReport() {
  if (!fs.existsSync(config.CACHE_PATH)) {
    throw new Error(`Cache file not found at ${config.CACHE_PATH}`);
  }

  const raw = fs.readFileSync(config.CACHE_PATH, 'utf8');
  return JSON.parse(raw);
}