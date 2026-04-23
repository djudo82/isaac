// src/data/acf.mjs
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const Astronomy = require('astronomy-engine');

const CACHE_PATH = 'src/data/cache/perigee.json';

function getPhaseLabel(phase) {
  if (phase <= 0.05 || phase >= 0.95) return "New/Full Moon";
  if (phase < 0.25) return "Waxing Crescent";
  if (phase < 0.45) return "First Quarter";
  if (phase < 0.55) return "Waxing Gibbous";
  if (phase < 0.75) return "Full Moon";
  return "Waning Gibbous";
}

function getCachedPerigee(currentDate = new Date(), retries = 3) {
  try {
    console.log("🔁 [acf] Checking perigee cache...");
    if (fs.existsSync(CACHE_PATH)) {
      const cache = JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
      const cachedDate = new Date(cache.date);
      if (!isNaN(cachedDate.getTime()) &&
          Math.abs(currentDate - cachedDate) < 7 * 86400000) {
        console.log("📦 [acf] Using cached perigee date:", cachedDate.toISOString());
        return cachedDate;
      }
    }
  } catch (err) {
    console.warn("⚠️ [Perigee Cache] Failed to read cache:", err.message);
  }

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      console.log(`🔬 [acf] Attempting perigee calc (try ${attempt})...`);
      let time = Astronomy.MakeTime(currentDate);
      let search = Astronomy.SearchLunarApsis(time);

      let loopCount = 0;
      while (search.kind !== 'perigee' && loopCount < 10) {
        search = Astronomy.NextLunarApsis(search);
        loopCount++;
      }

      if (search.kind !== 'perigee') {
        throw new Error("Failed to find lunar perigee after 10 iterations.");
      }

      const perigee = search.time.date;
      fs.mkdirSync(path.dirname(CACHE_PATH), { recursive: true });
      fs.writeFileSync(CACHE_PATH, JSON.stringify({
        date: perigee,
        updated: new Date().toISOString()
      }));
      console.log("✅ [acf] New perigee calculated:", perigee.toISOString());
      return perigee;
    } catch (err) {
      console.warn(`⚠️ [acf] Perigee calc failed on attempt ${attempt}:`, err.message);
    }
  }

  console.error("❌ [acf] All perigee calculation attempts failed. Using current date.");
  return currentDate;
}

function isEclipseWindow(date = new Date()) {
  try {
    const phase = Astronomy.MoonPhase(date);
    return phase <= 0.05 || phase >= 0.95;
  } catch {
    return false;
  }
}

function getConjunctionBoost(date = new Date()) {
  try {
    const sun = Astronomy.Equator("Sun", Astronomy.MakeTime(date), "observer", true, true);
    const planets = ["Venus", "Mars", "Jupiter"];
    let alignments = 0;

    for (const planet of planets) {
      try {
        const pos = Astronomy.Equator(planet, Astronomy.MakeTime(date), "observer", true, true);
        const separation = Math.abs(sun.ra - pos.ra);
        if (separation < 0.02) alignments++;
      } catch {}
    }

    return 1.0 + (0.05 * Math.min(alignments, 3));
  } catch {
    return 1.0;
  }
}

function getZodiacBoost(date = new Date()) {
  try {
    const sunEq = Astronomy.Equator("Sun", Astronomy.MakeTime(date), "observer", true, true);
    const sun = Astronomy.Ecliptic(sunEq);
    const degrees = sun.elon * (180 / Math.PI);
    const signs = [
      "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
      "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"
    ];
    const index = Math.floor(degrees / 30) % 12;
    const sign = signs[index];
    const boost = ["Pisces", "Cancer", "Scorpio"].includes(sign) ? 1.05 : 1.0;
    return { boost, sign };
  } catch {
    return { boost: 1.0, sign: "Unknown" };
  }
}

export function getAstroIndex(date = new Date()) {
  if (!(date instanceof Date) || isNaN(date.getTime())) {
    date = new Date();
  }

  try {
    console.log("🧠 [acf] getAstroIndex() started for:", date.toISOString());

    const phaseRaw = Astronomy.MoonPhase(date);
    const phaseLabel = getPhaseLabel(phaseRaw);

    console.log("🔧 [acf] Moon phase:", phaseRaw.toFixed(3), phaseLabel);

    const perigeeDate = getCachedPerigee(date);
    const daysFromPerigee = Math.abs((date - perigeeDate) / 86400000);
    console.log("📅 [acf] Days from perigee:", daysFromPerigee.toFixed(2));

    const conjunctionBoost = getConjunctionBoost(date);
    const zodiac = getZodiacBoost(date);

    const boosts = {
      base: (phaseRaw <= 0.05 || phaseRaw >= 0.95) ? 1.1 : 1.0,
      perigee: daysFromPerigee <= 2 ? 1.1 : 1.0,
      eclipse: isEclipseWindow(date) ? 1.05 : 1.0,
      conjunction: conjunctionBoost,
      zodiac: zodiac.boost
    };

    const L = parseFloat((
      boosts.base *
      boosts.perigee *
      boosts.eclipse *
      boosts.conjunction *
      boosts.zodiac
    ).toFixed(3));

    console.log("🔢 [acf] Final L Index:", L);

    return {
      L: Math.min(L, 1.3),
      phase: parseFloat(phaseRaw.toFixed(3)),
      phaseLabel,
      daysFromPerigee: parseFloat(daysFromPerigee.toFixed(2)),
      ...boosts,
      zodiacSign: zodiac.sign
    };
  } catch (err) {
    console.error("❌ [Astro Index Failed]", err);
    return {
      L: 1.0,
      phase: 0,
      phaseLabel: "Unknown",
      daysFromPerigee: 0,
      base: 1.0,
      perigee: 1.0,
      eclipse: 1.0,
      conjunction: 1.0,
      zodiac: 1.0,
      zodiacSign: "Unknown"
    };
  }
}