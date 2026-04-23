// src/data/ingest/et.js
import axios from 'axios';

export async function fetchET() {
  try {
    // Simulated proxy until GNSS TEC API is connected
    const { data } = await axios.get('https://services.swpc.noaa.gov/json/goes/primary/xrays-1-day.json');
    const latest = data.at(-1); // Most recent
    const flux = parseFloat(latest.flux); // typically between 1e-9 to 1e-4

    // Normalize X-ray flux to 0–100 scale
    const normalized = Math.min(100, Math.max(0, Math.log10(flux) * 50 + 50)); // empirical scale
    return normalized;
  } catch (err) {
    console.error("ET fallback: returning 40");
    return 40; // fallback if API fails
  }
}