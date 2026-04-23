import { env } from '$env/dynamic/private';

function baseRift() {
  return String(env.RIFTWATCH_XL_API_BASE || 'http://127.0.0.1:8001').trim();
}

function makeBaseUrl(raw, fallback) {
  const b = (raw || '').trim();
  if (b.startsWith('http://') || b.startsWith('https://')) return b;
  return fallback;
}

function pickCoord(geom) {
  // EONET geometry: { date, type, coordinates: [lon, lat] } or polygons
  const c = geom?.coordinates;
  if (Array.isArray(c) && c.length >= 2 && typeof c[0] === 'number' && typeof c[1] === 'number') {
    return { lon: c[0], lat: c[1] };
  }
  // Polygon -> take first point if present
  if (Array.isArray(c) && Array.isArray(c[0]) && Array.isArray(c[0][0]) && c[0][0].length >= 2) {
    const [lon, lat] = c[0][0];
    if (typeof lon === 'number' && typeof lat === 'number') return { lon, lat };
  }
  return null;
}

function normRiftQuake(e) {
  const c = e?.coordinates;
  if (!Array.isArray(c) || c.length < 2) return null;
  const [lon, lat] = c;
  if (typeof lon !== 'number' || typeof lat !== 'number') return null;
  return {
    type: 'quake',
    title: `Mag ${e?.magnitude ?? '?'}`,
    subtitle: e?.location ?? '',
    time: e?.time ?? null,
    lat,
    lon
  };
}

function normRiftVolcano(e) {
  const c = e?.coordinates;
  if (!Array.isArray(c) || c.length < 2) return null;
  const [lon, lat] = c;
  if (typeof lon !== 'number' || typeof lat !== 'number') return null;
  return {
    type: 'volcano',
    title: e?.name ?? '?',
    subtitle: e?.status ?? '',
    time: e?.time ?? null,
    lat,
    lon
  };
}

function normEonet(evt, type) {
  const geoms = Array.isArray(evt?.geometry) ? evt.geometry : [];
  const latest = geoms.length ? geoms[geoms.length - 1] : null;
  const coord = pickCoord(latest);
  if (!coord) return null;
  return {
    type,
    title: evt?.title ?? evt?.id ?? type,
    subtitle: (evt?.categories && evt.categories[0]?.title) || '',
    time: latest?.date ?? evt?.closed ?? null,
    lat: coord.lat,
    lon: coord.lon,
    link: evt?.link ?? ''
  };
}

export async function GET({ fetch }) {
  const riftBase = makeBaseUrl(baseRift(), 'http://127.0.0.1:8001');

  const results = await Promise.allSettled([
    fetch(new URL('latest/usgs_quakes', riftBase.endsWith('/') ? riftBase : `${riftBase}/`)),
    fetch(new URL('latest/usgs_volcanoes', riftBase.endsWith('/') ? riftBase : `${riftBase}/`)),
    fetch('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&category=severeStorms&limit=50', {
      headers: { 'User-Agent': 'riftwatch-unified/1.0' }
    }),
    fetch('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&category=wildfires&limit=50', {
      headers: { 'User-Agent': 'riftwatch-unified/1.0' }
    })
  ]);

  const qRes = results[0].status === 'fulfilled' ? results[0].value : null;
  const vRes = results[1].status === 'fulfilled' ? results[1].value : null;
  const stormsRes = results[2].status === 'fulfilled' ? results[2].value : null;
  const firesRes = results[3].status === 'fulfilled' ? results[3].value : null;

  const q = qRes ? await qRes.json().catch(() => ({})) : {};
  const v = vRes ? await vRes.json().catch(() => ({})) : {};
  const storms = stormsRes ? await stormsRes.json().catch(() => ({})) : {};
  const fires = firesRes ? await firesRes.json().catch(() => ({})) : {};

  const quakes = Array.isArray(q?.data) ? q.data.map(normRiftQuake).filter(Boolean) : [];
  const volcanoes = Array.isArray(v?.data) ? v.data.map(normRiftVolcano).filter(Boolean) : [];

  const stormItems = Array.isArray(storms?.events)
    ? storms.events.map((e) => normEonet(e, 'storm')).filter(Boolean)
    : [];
  const fireItems = Array.isArray(fires?.events)
    ? fires.events.map((e) => normEonet(e, 'wildfire')).filter(Boolean)
    : [];

  const items = [...quakes, ...volcanoes, ...stormItems, ...fireItems];

  return new Response(
    JSON.stringify({
      ok: true,
      lastUpdated: q?.last_updated || v?.last_updated || null,
      sources: {
        riftwatch: Boolean(qRes && vRes),
        eonetStorms: Boolean(stormsRes),
        eonetWildfires: Boolean(firesRes)
      },
      items
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
}

