<script>
  import { onMount } from 'svelte';

  let status = null;
  let quakes = null;
  let volcanoes = null;
  let solar = null;
  let error = null;

  $: riftOffline =
    status?.error === 'riftwatch_unreachable' ||
    quakes?.error === 'riftwatch_unreachable' ||
    volcanoes?.error === 'riftwatch_unreachable' ||
    solar?.error === 'riftwatch_unreachable';
  $: riftOfflineHint = status?.hint || quakes?.hint || volcanoes?.hint || solar?.hint;
  $: riftOfflineBase = status?.baseUrl || quakes?.baseUrl || volcanoes?.baseUrl || solar?.baseUrl;

  async function load() {
    error = null;
    try {
      status = await fetch('/api/riftwatch/status').then((r) => r.json());

      const [q, v, s] = await Promise.all([
        fetch('/api/riftwatch/latest/usgs_quakes').then((r) => r.json()),
        fetch('/api/riftwatch/latest/usgs_volcanoes').then((r) => r.json()),
        fetch('/api/riftwatch/latest/noaa_solar').then((r) => r.json())
      ]);
      quakes = q;
      volcanoes = v;
      solar = s;
    } catch (e) {
      error = e?.message ?? String(e);
    }
  }

  async function runOnce() {
    await fetch('/api/riftwatch/ingest/runOnce', { method: 'POST' });
    await load();
  }

  onMount(() => {
    load();
  });
</script>

<h2>RiftWatch</h2>

{#if riftOffline}
  <div class="callout">
    <strong>RiftWatch XL is not running.</strong>
    {#if riftOfflineHint}
      <p class="muted">{riftOfflineHint}</p>
    {/if}
    {#if riftOfflineBase}
      <p class="muted">Configured base: <code>{riftOfflineBase}</code> (override with <code>RIFTWATCH_XL_API_BASE</code> in <code>sveltekit-app/.env</code>).</p>
    {/if}
  </div>
{/if}

{#if error}
  <div class="err">Error: {error}</div>
{/if}

<div class="actions">
  <button on:click={load}>Refresh</button>
  <button class="secondary" on:click={runOnce}>Ingest now</button>
  <a class="link" href="/ronin">View Ronin log</a>
</div>

<div class="meta">
  <span class="pill">{status?.ingestorRunning ? 'Ingestor: running' : 'Ingestor: stopped'}</span>
  <span class="pill">Protocols: {status?.protocols ?? 0}</span>
  <span class="pill">Entities: {status?.entities ?? 0}</span>
</div>

<div class="grid">
  <section class="card">
    <div class="head">Earthquakes (latest)</div>
    <div class="body">
      {#if quakes?.data?.length}
        <ul>
          {#each quakes.data.slice(0, 8) as e}
            <li>
              <b>Mag {e.magnitude}</b>
              <span class="muted"> — {e.location}</span>
            </li>
          {/each}
        </ul>
      {:else}
        <div class="muted">No data yet. Click “Ingest now”.</div>
      {/if}
    </div>
  </section>

  <section class="card">
    <div class="head">Volcanoes (latest)</div>
    <div class="body">
      {#if volcanoes?.data?.length}
        <ul>
          {#each volcanoes.data.slice(0, 8) as e}
            <li>
              <b>{e.name}</b>
              <span class="muted"> — {e.status}</span>
            </li>
          {/each}
        </ul>
      {:else}
        <div class="muted">No data yet. Click “Ingest now”.</div>
      {/if}
    </div>
  </section>

  <section class="card">
    <div class="head">Solar alerts (latest)</div>
    <div class="body">
      {#if solar?.data?.length}
        <ul>
          {#each solar.data.slice(0, 8) as e}
            <li>
              <b>{e.alert_type}</b>
              <span class="muted"> — {e.category} / {e.severity}</span>
            </li>
          {/each}
        </ul>
      {:else}
        <div class="muted">No data yet. Click “Ingest now”.</div>
      {/if}
    </div>
  </section>
</div>

<style>
  h2 {
    margin: 0 0 12px 0;
  }
  .actions {
    display: flex;
    gap: 10px;
    align-items: center;
    flex-wrap: wrap;
    margin-bottom: 10px;
  }
  button {
    background: #2b62ff;
    color: white;
    border: 0;
    padding: 8px 12px;
    border-radius: 10px;
    cursor: pointer;
    font-weight: 650;
  }
  button.secondary {
    background: #2a355d;
  }
  .link {
    color: #9bb6ff;
    text-decoration: none;
    padding: 8px 12px;
    border-radius: 10px;
    border: 1px solid #1e2a52;
    background: #0a0f1e;
  }
  .link:hover {
    border-color: #2b62ff;
  }
  .meta {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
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
  .grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
  }
  @media (min-width: 900px) {
    .grid {
      grid-template-columns: 1fr 1fr;
    }
  }
  .card {
    background: #121a33;
    border: 1px solid #23305a;
    border-radius: 12px;
    overflow: hidden;
  }
  .head {
    padding: 10px 12px;
    border-bottom: 1px solid #23305a;
    font-weight: 750;
  }
  .body {
    padding: 10px 12px;
  }
  .muted {
    opacity: 0.75;
  }
  ul {
    margin: 0;
    padding-left: 18px;
  }
  li {
    margin: 6px 0;
  }
  .err {
    background: #2a1320;
    border: 1px solid #5a2342;
    padding: 10px 12px;
    border-radius: 12px;
    margin-bottom: 12px;
  }
  .callout {
    background: #1a2238;
    border: 1px solid #3d4d7a;
    padding: 12px 14px;
    border-radius: 12px;
    margin-bottom: 12px;
  }
  .callout p {
    margin: 8px 0 0 0;
    font-size: 14px;
    line-height: 1.45;
  }
  .callout code {
    background: #0a0f1e;
    padding: 2px 6px;
    border-radius: 6px;
    font-size: 12px;
  }
</style>

