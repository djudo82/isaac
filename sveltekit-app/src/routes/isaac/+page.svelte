<script>
  import { onMount } from 'svelte';

  const REGIONS = [
    'global',
    'Japan',
    'Cascadia',
    'California',
    'Philippines',
    'Indonesia',
    'Alaska',
    'New Zealand'
  ];

  let region = 'global';
  let data = null;
  let error = null;
  let loading = false;
  let updating = false;
  let autoRefresh = false;
  let refreshHandle = null;
  let admin = null;

  async function load(forceRefresh = false) {
    error = null;
    loading = true;
    try {
      const refreshFlag = forceRefresh ? '?refresh=1' : '';
      data = await fetch(`/api/isaac/api/latest/${encodeURIComponent(region)}${refreshFlag}`).then((r) => r.json());
      await loadAdmin();
    } catch (e) {
      error = e?.message ?? String(e);
    } finally {
      loading = false;
    }
  }

  async function updateDataInfo() {
    error = null;
    updating = true;
    try {
      data = await fetch(`/api/isaac/api/update/${encodeURIComponent(region)}`, { method: 'POST' }).then((r) => r.json());
      await loadAdmin();
    } catch (e) {
      error = e?.message ?? String(e);
    } finally {
      updating = false;
    }
  }

  async function loadAdmin() {
    admin = await fetch(`/api/isaac/api/admin/${encodeURIComponent(region)}`).then((r) => r.json());
  }

  onMount(() => {
    load();
    return () => {
      if (refreshHandle) clearInterval(refreshHandle);
    };
  });

  $: if (autoRefresh) {
    if (!refreshHandle) {
      refreshHandle = setInterval(() => load(true), 120000);
    }
  } else if (refreshHandle) {
    clearInterval(refreshHandle);
    refreshHandle = null;
  }

  /** Display-only summary: no raw/normalized to avoid code or formula strings */
  function getSummary(data) {
    if (!data) return null;
    return {
      region: data.region,
      timestamp: data.timestamp,
      riskScore: data.riskScore,
      alertLevel: data.alertLevel,
      topDrivers: Array.isArray(data.topDrivers) ? data.topDrivers : []
    };
  }
</script>

<h2>🧠 ISAAC Command Center</h2>

<p class="intro">
  ISAAC is a geophysical risk dashboard that combines seismic, volcanic, and space-weather signals into regional risk guidance.
  Choose a region, refresh data, and compare multiple formula models to see which one is currently most reliable.
</p>

<div class="controls">
  <label>
    Region
    <select bind:value={region} on:change={load}>
      {#each REGIONS as r}
        <option value={r}>{r}</option>
      {/each}
    </select>
  </label>
  <button on:click={() => load(true)} disabled={loading}>{loading ? '⏳ Loading...' : '📡 Fetch latest'}</button>
  <button class="accent" on:click={updateDataInfo} disabled={updating}>{updating ? '🔄 Updating...' : '🚀 Update Data Info'}</button>
  <label class="toggle">
    <input type="checkbox" bind:checked={autoRefresh} />
    Auto refresh every 2 minutes
  </label>
</div>

{#if error}
  <div class="err">Error: {error}</div>
{/if}

<div class="card">
  <div class="head">📊 Latest Snapshot</div>
  <div class="body">
    {#if data}
      {#if data.error}
        <p class="muted">Error: {data.error}</p>
      {:else}
        {@const summary = getSummary(data)}
        {#if summary}
          <div class="summary">
            <div class="row"><span class="label">Region</span><span>{summary.region}</span></div>
            <div class="row"><span class="label">Timestamp</span><span>{summary.timestamp}</span></div>
            <div class="row"><span class="label">Risk score</span><span class="score">{summary.riskScore}</span></div>
            <div class="row"><span class="label">Alert level</span><span class="level level-{summary.alertLevel}">{summary.alertLevel}</span></div>
            <div class="row"><span class="label">Recommended model</span><span>{data.recommendedFormula ?? 'v6_1_default'}</span></div>
            {#if summary.topDrivers?.length}
              <div class="drivers">
                <span class="label">Top drivers</span>
                <ul>
                  {#each summary.topDrivers as d}
                    <li>{d.factor}: {d.value} (contribution {d.contribution})</li>
                  {/each}
                </ul>
              </div>
            {/if}
          </div>
        {/if}

        {#if data.formulaOutputs?.length}
          <div class="formula-grid">
            {#each data.formulaOutputs as formula}
              <div class="formula-card">
                <div class="formula-name">{formula.label}</div>
                <div class="formula-row"><span>Score</span><strong>{formula.riskScore}</strong></div>
                <div class="formula-row"><span>Alert</span><span class="level level-{formula.alertLevel}">{formula.alertLevel}</span></div>
                <div class="formula-row"><span>Est. accuracy</span><strong>{formula.estimatedAccuracy}%</strong></div>
              </div>
            {/each}
          </div>
        {/if}
      {/if}
    {:else}
      <p class="muted">No data. Select a region and click “Fetch latest”.</p>
    {/if}
    <div class="explainer">
      <h3>How to read this</h3>
      <p><strong>Risk score</strong> — A single number that reflects the current level of geophysical risk for the selected region. Higher values indicate higher assessed risk. The score is updated when you fetch latest.</p>
      <p><strong>Alert level</strong> — A simple, color-coded summary of the risk score:</p>
      <ul class="levels">
        <li><span class="level level-green">Green</span> — Low; conditions are within normal range.</li>
        <li><span class="level level-yellow">Yellow</span> — Moderate; some factors are elevated.</li>
        <li><span class="level level-orange">Orange</span> — Elevated; increased attention warranted.</li>
        <li><span class="level level-red">Red</span> — High; multiple factors contributing to elevated risk.</li>
      </ul>
      <p><strong>Top drivers</strong> — The main contributors to the current score, in order of impact. Each shows how much that factor added and its share of the total. Use this to see what is driving the level for the region.</p>
      <p><strong>Formula comparison</strong> — ISAAC now runs multiple model variants (default, seismic-focused, and space-weather-focused) and shows an estimated relative accuracy score based on model consensus.</p>
      <details>
        <summary>Help ?</summary>
        <p>Click <strong>Update Data Info</strong> to force a fresh pull from live inputs and refresh the cached region snapshot.</p>
        <p>Enable auto-refresh for a lightweight local simulation of scheduled backend updates.</p>
        <p>For hosted deployment (Render or similar), call <code>/api/update/:region</code> on a schedule using a cron job.</p>
      </details>
    </div>
  </div>
</div>

<div class="card admin-card">
  <div class="head">Admin: Schedule + Last Update</div>
  <div class="body">
    {#if admin}
      <div class="summary">
        <div class="row"><span class="label">Region</span><span>{admin.region}</span></div>
        <div class="row"><span class="label">Cron schedule</span><span><code>{admin.schedule?.cron ?? 'n/a'}</code></span></div>
        <div class="row"><span class="label">Last update</span><span>{admin.lastUpdate ?? 'No updates yet'}</span></div>
        <div class="row"><span class="label">Cache age (min)</span><span>{admin.cacheAgeMinutes ?? 'n/a'}</span></div>
        <div class="row"><span class="label">Update endpoint</span><span><code>{admin.schedule?.endpointTemplate ?? '/api/update/:region'}</code></span></div>
      </div>

      <h3 class="mini-title">🏆 Formula Accuracy Leaderboard (History)</h3>
      {#if admin.formulaLeaderboard?.length}
        <div class="leaderboard">
          {#each admin.formulaLeaderboard as item}
            <div class="leaderboard-row">
              <div class="leader-name">{item.label}</div>
              <div>Accuracy: <strong>{item.meanAccuracy}%</strong></div>
              <div>MAE: <strong>{item.meanAbsoluteError}</strong></div>
              <div>Samples: <strong>{item.observations}</strong></div>
            </div>
          {/each}
        </div>
      {:else}
        <p class="muted">No resolved history yet. Run at least 2 update cycles to compute real accuracy.</p>
      {/if}
    {:else}
      <p class="muted">Admin status unavailable.</p>
    {/if}
  </div>
</div>

<style>
  h2 {
    margin: 0 0 12px 0;
  }
  .controls {
    display: flex;
    gap: 10px;
    align-items: flex-end;
    flex-wrap: wrap;
    margin-bottom: 12px;
  }
  .intro {
    margin: 0 0 12px 0;
    opacity: 0.95;
    line-height: 1.45;
    max-width: 900px;
  }
  label {
    display: grid;
    gap: 6px;
    font-size: 12px;
    opacity: 0.9;
  }
  select {
    background: #0a0f1e;
    border: 1px solid #1e2a52;
    color: #e7eaf3;
    padding: 8px 10px;
    border-radius: 10px;
    min-width: 200px;
    cursor: pointer;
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
  button:disabled {
    opacity: 0.65;
    cursor: not-allowed;
  }
  .accent {
    background: #14a06f;
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
  }
  .card {
    background: #121a33;
    border: 1px solid #23305a;
    border-radius: 12px;
    overflow: hidden;
  }
  .admin-card {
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
  .summary {
    display: grid;
    gap: 8px;
    margin-bottom: 12px;
  }
  .summary .row {
    display: grid;
    grid-template-columns: 120px 1fr;
    gap: 10px;
    align-items: center;
  }
  .summary .label {
    font-size: 12px;
    opacity: 0.85;
  }
  .summary .score {
    font-weight: 700;
    font-size: 1.1em;
  }
  .level-green { color: #30d158; }
  .level-yellow { color: #ffd60a; }
  .level-orange { color: #ff9f0a; }
  .level-red { color: #ff3b30; }
  .drivers {
    margin-top: 8px;
  }
  .drivers .label { display: block; margin-bottom: 4px; font-size: 12px; opacity: 0.85; }
  .drivers ul { margin: 0; padding-left: 20px; }
  .explainer {
    margin-top: 16px;
    padding-top: 16px;
    border-top: 1px solid #1e2a52;
    font-size: 14px;
    line-height: 1.5;
    opacity: 0.95;
  }
  .explainer h3 {
    margin: 0 0 10px 0;
    font-size: 1em;
    font-weight: 700;
  }
  .explainer p {
    margin: 0 0 10px 0;
  }
  .explainer p:last-of-type {
    margin-bottom: 0;
  }
  .explainer .levels {
    margin: 6px 0 10px 0;
    padding-left: 20px;
  }
  .explainer .levels li {
    margin-bottom: 4px;
  }
  .explainer .level {
    font-weight: 600;
    margin-right: 4px;
  }
  .formula-grid {
    margin-top: 14px;
    display: grid;
    gap: 10px;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  }
  .formula-card {
    border: 1px solid #1e2a52;
    border-radius: 10px;
    background: #0a0f1e;
    padding: 10px;
  }
  .formula-name {
    font-weight: 700;
    margin-bottom: 8px;
  }
  .formula-row {
    display: flex;
    justify-content: space-between;
    font-size: 14px;
    margin: 4px 0;
  }
  .mini-title {
    margin: 14px 0 8px 0;
    font-size: 14px;
  }
  .leaderboard {
    display: grid;
    gap: 8px;
  }
  .leaderboard-row {
    border: 1px solid #1e2a52;
    border-radius: 10px;
    background: #0a0f1e;
    padding: 8px 10px;
    display: grid;
    grid-template-columns: 1.5fr 1fr 1fr 1fr;
    gap: 8px;
    align-items: center;
    font-size: 13px;
  }
  .leader-name {
    font-weight: 700;
  }
  .muted { opacity: 0.8; font-size: 14px; }
  details {
    margin-top: 10px;
    border-top: 1px dashed #2c3e73;
    padding-top: 10px;
  }
  summary {
    cursor: pointer;
    font-weight: 650;
  }
  .err {
    background: #2a1320;
    border: 1px solid #5a2342;
    padding: 10px 12px;
    border-radius: 12px;
    margin-bottom: 12px;
  }
</style>

