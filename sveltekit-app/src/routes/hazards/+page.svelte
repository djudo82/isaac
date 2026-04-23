<script>
  import { onMount } from 'svelte';
  import IconChip from '$lib/components/IconChip.svelte';

  const REGIONS = ['global', 'Japan', 'Cascadia', 'California', 'Philippines', 'Indonesia', 'Alaska', 'New Zealand'];
  let region = 'global';
  let data = null;
  let error = null;
  let loading = false;
  let watchThreshold = 65;
  let savingThreshold = false;

  async function load(refresh = false) {
    error = null;
    loading = true;
    try {
      const query = refresh ? '?refresh=1' : '';
      data = await fetch(`/api/isaac/api/hazards/${encodeURIComponent(region)}${query}`).then((r) => r.json());
      watchThreshold = data?.watchlist?.threshold ?? watchThreshold;
    } catch (e) {
      error = e?.message ?? String(e);
    } finally {
      loading = false;
    }
  }

  async function saveWatchThreshold() {
    error = null;
    savingThreshold = true;
    try {
      const res = await fetch(`/api/isaac/api/hazards/${encodeURIComponent(region)}/watchlist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ threshold: Number(watchThreshold) })
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.message || payload?.error || 'Unable to save watch threshold.');
      }
      await load(false);
    } catch (e) {
      error = e?.message ?? String(e);
    } finally {
      savingThreshold = false;
    }
  }

  onMount(() => load());
</script>

<h2>⚠️ Potential Upcoming Hazards</h2>
<p class="intro">
  This outlook ranks likely hazard windows using current ISAAC signals. It estimates where events might concentrate, how severe they might be,
  and when the highest-risk time windows are expected.
</p>

<div class="controls">
  <label>
    Region
    <select bind:value={region} on:change={() => load(false)}>
      {#each REGIONS as r}
        <option value={r}>{r}</option>
      {/each}
    </select>
  </label>
  <button on:click={() => load(true)} disabled={loading}>{loading ? '⏳ Updating...' : '🔄 Refresh Hazard Forecast'}</button>
  <label>
    Watch threshold
    <input type="number" min="0" max="100" step="1" bind:value={watchThreshold} />
  </label>
  <button on:click={saveWatchThreshold} disabled={savingThreshold}>{savingThreshold ? '💾 Saving...' : '💾 Save threshold'}</button>
</div>

{#if error}
  <div class="err">Error: {error}</div>
{/if}

{#if data?.hazards?.length}
  <div class="meta">
    <span>Based on: {data.basedOnTimestamp}</span>
    <span>Generated: {data.generatedAt}</span>
    <span>Horizon: {data.outlookHorizonHours}h</span>
    <span>Watch threshold: {data.watchlist?.threshold ?? 'n/a'}</span>
  </div>

  <div class="chips">
    <IconChip icon="⏱️" text={`${data.outlookHorizonHours}h outlook`} tone="info" />
    <IconChip icon="🎯" text={`Threshold ${data.watchlist?.threshold ?? 'n/a'}`} tone="warning" />
    <IconChip icon="🚨" text={`${data.watchlist?.recentAlerts?.length ?? 0} recent alerts`} tone="danger" />
  </div>

  {#if data.watchlist?.newlyTriggered?.length}
    <div class="alert-box">
      <strong>🚨 New Watchlist Alerts</strong>
      <ul>
        {#each data.watchlist.newlyTriggered as alert}
          <li>{alert.createdAt} — {alert.message} (severity {alert.severityScore}, confidence {alert.confidence}%)</li>
        {/each}
      </ul>
    </div>
  {/if}

  <div class="list">
    {#each data.hazards as hazard}
      <div class="card">
        <div class="head">
          <strong>{hazard.type}</strong>
          <span class="severity severity-{hazard.severity}">{hazard.severity}</span>
        </div>
        <div class="body">
          <div class="row"><span class="k">Where</span><span>{hazard.where}</span></div>
          <div class="row"><span class="k">When</span><span>{hazard.windowStart} to {hazard.windowEnd}</span></div>
          <div class="row"><span class="k">Severity score</span><span>{hazard.severityScore}</span></div>
          <div class="row"><span class="k">Confidence</span><span>{hazard.confidence}%</span></div>
          <div class="row"><span class="k">Probability bucket</span><span>{hazard.probabilityBucket}</span></div>
          <div class="row"><span class="k">Coordinates</span><span>{hazard.location?.center?.lat}, {hazard.location?.center?.lon}</span></div>
          <div class="row"><span class="k">Geo bounds</span><span>N {hazard.location?.bounds?.north}, S {hazard.location?.bounds?.south}, E {hazard.location?.bounds?.east}, W {hazard.location?.bounds?.west}</span></div>
          <div class="row"><span class="k">Probability bands</span>
            <span>
              {#if hazard.probabilityBands}
                {#each hazard.probabilityBands as band, i}
                  {band.threshold}% {band.reached ? 'yes' : 'no'}{i < hazard.probabilityBands.length - 1 ? ' | ' : ''}
                {/each}
              {/if}
            </span>
          </div>
          <p class="reason">{hazard.rationale}</p>
        </div>
      </div>
    {/each}
  </div>

  {#if data.watchlist?.recentAlerts?.length}
    <div class="card">
      <div class="head">📝 Recent Watchlist Alerts</div>
      <div class="body">
        {#each data.watchlist.recentAlerts as alert}
          <div class="row">
            <span class="k">{alert.createdAt}</span>
            <span>{alert.type} in {alert.where} — severity {alert.severityScore}, threshold {alert.threshold}</span>
          </div>
        {/each}
      </div>
    </div>
  {/if}
{:else if data}
  <p class="muted">No hazards generated yet.</p>
{/if}

<style>
  h2 { margin: 0 0 10px 0; }
  .intro { margin: 0 0 12px 0; opacity: 0.92; max-width: 900px; line-height: 1.45; }
  .controls { display: flex; gap: 10px; align-items: flex-end; flex-wrap: wrap; margin-bottom: 12px; }
  label { display: grid; gap: 6px; font-size: 12px; opacity: 0.9; }
  select, button, input { background: #0a0f1e; color: #e7eaf3; border: 1px solid #1e2a52; border-radius: 10px; padding: 8px 10px; }
  button { cursor: pointer; font-weight: 650; }
  button:disabled { opacity: 0.7; cursor: not-allowed; }
  .meta { display: flex; gap: 14px; flex-wrap: wrap; font-size: 12px; opacity: 0.8; margin-bottom: 10px; }
  .chips { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
  .list { display: grid; gap: 10px; }
  .card { background: #121a33; border: 1px solid #23305a; border-radius: 12px; overflow: hidden; }
  .head { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 10px 12px; border-bottom: 1px solid #23305a; }
  .body { padding: 10px 12px; }
  .row { display: grid; grid-template-columns: 110px 1fr; gap: 10px; margin-bottom: 6px; }
  .k { opacity: 0.8; font-size: 12px; }
  .severity { text-transform: uppercase; font-size: 11px; letter-spacing: 0.4px; font-weight: 700; }
  .severity-critical { color: #ff3b30; }
  .severity-high { color: #ff9f0a; }
  .severity-moderate { color: #ffd60a; }
  .severity-low { color: #30d158; }
  .reason { margin: 8px 0 0 0; opacity: 0.9; font-size: 14px; line-height: 1.4; }
  .alert-box {
    border: 1px solid #5a2342;
    background: #2a1320;
    border-radius: 12px;
    padding: 10px 12px;
    margin-bottom: 10px;
  }
  .alert-box ul {
    margin: 8px 0 0 18px;
    padding: 0;
  }
  .muted { opacity: 0.8; }
  .err { background: #2a1320; border: 1px solid #5a2342; padding: 10px 12px; border-radius: 12px; margin-bottom: 12px; }
</style>
