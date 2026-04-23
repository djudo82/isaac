// config.js

import path from 'path';
import dotenv from 'dotenv';
dotenv.config();

function getEnv(key, fallback, log = true) {
  const value = process.env[key];
  if (!value && log) {
    console.warn(`⚠️ ENV WARNING: ${key} not set. Using fallback: ${fallback}`);
  }
  return value || fallback;
}

export const config = {
  // APIs
  NOAA_API_KEY: getEnv('NOAA_API_KEY', ''),
  NASA_IR_API: getEnv('NASA_IR_API', 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/c6.1/csv/MODIS_C6_1_Global_24h.csv'),
  USGS_API: getEnv('USGS_API', 'https://earthquake.usgs.gov/fdsnws/event/1/query'),

  // Data Files
  CACHE_PATH: path.resolve(getEnv('ISAAC_CACHE_PATH', 'src/data/cache.json')),
  HISTORY_PATH: path.resolve(getEnv('ISAAC_HISTORY_PATH', 'src/data/history.json')),
  FEEDBACK_LOG: path.resolve(getEnv('ISAAC_FEEDBACK_LOG', 'src/data/feedback-log.json')),

  // ML Integration
  ML_MODEL_URL: getEnv('ML_MODEL_URL', ''),
  ENABLE_ML: getEnv('ENABLE_ML', 'false') === 'true',

  // Global Settings
  DEFAULT_REGION: getEnv('DEFAULT_REGION', 'global'),
  LOG_LEVEL: getEnv('LOG_LEVEL', 'info')
};