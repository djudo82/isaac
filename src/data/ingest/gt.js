// src/data/ingest/gt.js
import axios from 'axios';

export async function fetchGt() {
  try {
    // Pull FIRMS thermal anomaly count
    const { data } = await axios.get('https://firms.modaps.eosdis.nasa.gov/api/area/latest.json'); // example API (needs real endpoint)

    const fireCount = data.global_fire_events || 250; // simulated fallback
    const capped = Math.min(1000, fireCount); // cap to avoid skew
    const normalized = Math.round((capped / 1000) * 100); // scale 0–100

    return normalized;
  } catch (err) {
    console.error("Gt fallback: returning 35");
    return 35; // fallback if API fails
  }
}