<script>
  import { onMount } from 'svelte';

  let mapEl;
  let error = null;
  let lastUpdated = null;
  let items = [];
  let selectedIndex = null;
  let mapInstance = null;
  let markersLayer = null;
  let circleByIndex = [];

  function fmtTime(v) {
    if (!v) return '';
    if (typeof v === 'number') {
      try {
        return new Date(v).toISOString().replace('T', ' ').replace('Z', ' UTC');
      } catch {
        return String(v);
      }
    }
    const s = String(v);
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString().replace('T', ' ').replace('Z', ' UTC');
    }
    return s;
  }

  function toNumTime(v) {
    if (typeof v === 'number') return v;
    const d = new Date(String(v));
    const t = d.getTime();
    return Number.isNaN(t) ? 0 : t;
  }

  async function loadLatest() {
    error = null;
    try {
      const payload = await fetch('/api/map').then((r) => r.json());
      lastUpdated = payload?.lastUpdated ?? null;
      const raw = Array.isArray(payload?.items) ? payload.items : [];

      items = raw
        .map((it) => ({
          type: it?.type || 'unknown',
          title: it?.title ?? '',
          subtitle: it?.subtitle ?? '',
          time: it?.time ?? null,
          lat: it?.lat,
          lon: it?.lon
        }))
        .filter((it) => typeof it.lat === 'number' && typeof it.lon === 'number')
        .sort((a, b) => toNumTime(b.time) - toNumTime(a.time));

      return items;
    } catch (e) {
      error = e?.message ?? String(e);
      items = [];
      return [];
    }
  }

  function scrollListTo(index) {
    const el = document.getElementById('event-row-' + index);
    if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function zoomToItem(index) {
    if (!mapInstance || !items[index]) return;
    const it = items[index];
    mapInstance.setView([it.lat, it.lon], 8);
    selectedIndex = index;
    scrollListTo(index);
  }

  onMount(async () => {
    const L = await import('leaflet');

    const map = L.map(mapEl, { worldCopyJump: true }).setView([20, 0], 2);

    const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    });
    const topo = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
      maxZoom: 17,
      attribution: '&copy; OpenStreetMap, SRTM &copy; OpenTopoMap'
    });
    const esri = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      attribution: '&copy; Esri'
    });
    const ocean = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 13,
      attribution: '&copy; Esri'
    });
    const positron = L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
      attribution: '&copy; CARTO'
    });

    const baseLayers = {
      'OpenStreetMap': osm,
      'Topographic (OpenTopoMap)': topo,
      'Satellite (Esri)': esri,
      'Ocean (Esri)': ocean,
      'Light (Carto)': positron
    };
    osm.addTo(map);
    L.control.layers(baseLayers).addTo(map);

    const layer = L.layerGroup().addTo(map);
    mapInstance = map;
    markersLayer = layer;

    async function refreshPins() {
      const all = await loadLatest();
      layer.clearLayers();
      circleByIndex = [];

      function styleFor(t) {
        if (t === 'quake')
          return { radius: 5, color: '#ff3b30', weight: 2, opacity: 1, fillColor: '#ff3b30', fillOpacity: 0.9 };
        if (t === 'volcano')
          return { radius: 5, color: '#ff9f0a', weight: 2, opacity: 1, fillColor: '#ff9f0a', fillOpacity: 0.9 };
        if (t === 'storm')
          return { radius: 5, color: '#0a84ff', weight: 2, opacity: 1, fillColor: '#0a84ff', fillOpacity: 0.9 };
        if (t === 'wildfire')
          return { radius: 5, color: '#bf5af2', weight: 2, opacity: 1, fillColor: '#bf5af2', fillOpacity: 0.9 };
        return { radius: 5, color: '#8e8e93', weight: 2, opacity: 1, fillColor: '#8e8e93', fillOpacity: 0.9 };
      }

      function labelFor(t) {
        if (t === 'quake') return 'Quake';
        if (t === 'volcano') return 'Volcano';
        if (t === 'storm') return 'Storm';
        if (t === 'wildfire') return 'Wildfire';
        return 'Event';
      }

      for (let i = 0; i < all.length; i++) {
        const it = all[i];
        const tip = `${labelFor(it.type)} • ${fmtTime(it.time)}\n${it.title}${it.subtitle ? ` • ${it.subtitle}` : ''}`;
        const circle = L.circleMarker([it.lat, it.lon], styleFor(it.type))
          .bindTooltip(tip, { direction: 'top', opacity: 0.95 })
          .on('click', () => {
            selectedIndex = i;
            scrollListTo(i);
          })
          .addTo(layer);
        circleByIndex[i] = circle;
      }
    }

    await refreshPins();
    const interval = setInterval(refreshPins, 60_000);
    return () => clearInterval(interval);
  });
</script>

<svelte:head>
  <link rel="stylesheet" href="/node_modules/leaflet/dist/leaflet.css" />
</svelte:head>

<h2>🗺️ World Map</h2>

<div class="meta">
  <span class="pill">Pins: quakes (red) • volcanoes (orange) • storms (blue) • wildfires (purple)</span>
  {#if lastUpdated}<span class="pill">Last updated: {lastUpdated}</span>{/if}
  <a class="link" href="/riftwatch">Ingest now</a>
</div>

{#if error}
  <div class="err">Error: {error}</div>
{/if}

<div bind:this={mapEl} class="map"></div>

<div class="card">
  <div class="head">Recent events</div>
  <div class="body">
    {#if items?.length}
      <div class="list">
        {#each items.slice(0, 100) as it, i}
          <div
            id="event-row-{i}"
            class="row"
            class:selected={selectedIndex === i}
            role="button"
            tabindex="0"
            on:click={() => zoomToItem(i)}
            on:keydown={(e) => e.key === 'Enter' && zoomToItem(i)}
          >
            <div class={"tag tag-" + it.type}>{it.type}</div>
            <div class="mainline">
              <div class="title">{it.title}</div>
              <div class="sub muted">{it.subtitle}</div>
            </div>
            <div class="time muted">{fmtTime(it.time)}</div>
          </div>
        {/each}
      </div>
    {:else}
      <div class="muted">No events yet. Go to <a class="inline" href="/riftwatch">RiftWatch</a> and click “Ingest now”.</div>
    {/if}
  </div>
</div>

<style>
  h2 {
    margin: 0 0 12px 0;
  }
  .map {
    height: 70vh;
    min-height: 520px;
    border-radius: 12px;
    border: 1px solid #23305a;
    overflow: hidden;
  }
  .card {
    background: #121a33;
    border: 1px solid #23305a;
    border-radius: 12px;
    overflow: hidden;
    margin-top: 12px;
  }
  .head {
    padding: 10px 12px;
    border-bottom: 1px solid #23305a;
    font-weight: 750;
  }
  .body {
    padding: 10px 12px;
  }
  .list {
    display: grid;
    gap: 8px;
    max-height: 420px;
    overflow: auto;
    padding-right: 4px;
  }
  .row {
    display: grid;
    grid-template-columns: 80px 1fr 220px;
    gap: 10px;
    align-items: start;
    padding: 10px;
    border: 1px solid #1e2a52;
    background: #0a0f1e;
    border-radius: 12px;
    cursor: pointer;
  }
  .row:hover {
    border-color: #23305a;
    background: #0d1325;
  }
  .row.selected {
    border-color: #2b62ff;
    background: rgba(43, 98, 255, 0.12);
    box-shadow: 0 0 0 1px rgba(43, 98, 255, 0.3);
  }
  @media (max-width: 800px) {
    .row {
      grid-template-columns: 80px 1fr;
    }
    .time {
      grid-column: 2;
    }
  }
  .tag {
    font-size: 12px;
    border: 1px solid #23305a;
    background: #121a33;
    padding: 6px 10px;
    border-radius: 999px;
    text-align: center;
    opacity: 0.95;
  }
  .tag-quake {
    border-color: rgba(255, 59, 48, 0.5);
    background: rgba(255, 59, 48, 0.15);
  }
  .tag-volcano {
    border-color: rgba(255, 159, 10, 0.55);
    background: rgba(255, 159, 10, 0.14);
  }
  .tag-storm {
    border-color: rgba(10, 132, 255, 0.55);
    background: rgba(10, 132, 255, 0.14);
  }
  .tag-wildfire {
    border-color: rgba(191, 90, 242, 0.55);
    background: rgba(191, 90, 242, 0.14);
  }
  .title {
    font-weight: 750;
  }
  .muted {
    opacity: 0.75;
    font-size: 12px;
  }
  a.inline {
    color: #9bb6ff;
    text-decoration: none;
  }
  a.inline:hover {
    text-decoration: underline;
  }
  .meta {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: center;
    margin-bottom: 12px;
  }
  .pill {
    font-size: 12px;
    opacity: 0.9;
    border: 1px solid #23305a;
    background: #121a33;
    padding: 6px 10px;
    border-radius: 999px;
  }
  .link {
    color: #9bb6ff;
    text-decoration: none;
    padding: 6px 10px;
    border-radius: 10px;
    border: 1px solid #1e2a52;
    background: #0a0f1e;
  }
  .link:hover {
    border-color: #2b62ff;
  }
  .err {
    background: #2a1320;
    border: 1px solid #5a2342;
    padding: 10px 12px;
    border-radius: 12px;
    margin-bottom: 12px;
  }
</style>

