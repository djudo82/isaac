<script>
  import { onMount } from 'svelte';
  import IconChip from '$lib/components/IconChip.svelte';

  let status = null;
  let riftStatus = null;
  let error = null;

  async function load() {
    error = null;
    try {
      const [isaacRes, riftRes] = await Promise.all([
        fetch('/api/isaac/api/status').then((r) => r.json()),
        fetch('/api/riftwatch/status').then((r) => r.json())
      ]);
      status = isaacRes;
      riftStatus = riftRes;
    } catch (e) {
      error = e?.message ?? String(e);
    }
  }

  onMount(() => {
    load();
  });
</script>

<h2>✨ Overview</h2>
<p class="intro">Welcome to your live hazard intelligence workspace. Use the sections below to monitor status, update feeds, and explore forecasts.</p>

{#if error}
  <div class="err">Error: {error}</div>
{/if}

<div class="grid">
  <div class="card">
    <div class="head">🧠 ISAAC backend</div>
    <div class="body">
      <div class="kv">
        <div class="k">status</div>
        <div class="v">{status?.ok ? 'OK' : 'unknown'}</div>
      </div>
      <div class="kv">
        <div class="k">endpoint</div>
        <div class="v"><a href="/isaac">Open ISAAC section</a></div>
      </div>
    </div>
  </div>

  <div class="card">
    <div class="head">🌐 RiftWatch XL API</div>
    <div class="body">
      <div class="kv">
        <div class="k">status</div>
        <div class="v">{riftStatus?.ok === false ? 'offline' : riftStatus?.ok ? 'OK' : 'unknown'}</div>
      </div>
      {#if riftStatus?.error === 'riftwatch_unreachable' && riftStatus?.hint}
        <p class="rift-hint">{riftStatus.hint}</p>
      {/if}
      <div class="kv">
        <div class="k">ronin</div>
        <div class="v">{riftStatus?.protocols ?? 0} protocols / {riftStatus?.entities ?? 0} entities</div>
      </div>
      <div class="kv">
        <div class="k">endpoint</div>
        <div class="v"><a href="/riftwatch">Open RiftWatch section</a></div>
      </div>
    </div>
  </div>
</div>

<div style="margin-top: 14px">
  <button on:click={load}>🔄 Refresh</button>
</div>

<div class="chips">
  <IconChip icon="🧠" text={`ISAAC: ${status?.ok ? 'online' : 'checking'}`} tone={status?.ok ? 'success' : 'info'} />
  <IconChip
    icon="🌐"
    text={`RiftWatch: ${riftStatus?.ok === false ? 'offline' : riftStatus?.ok ? 'online' : 'checking'}`}
    tone={riftStatus?.ok === false ? 'warning' : riftStatus?.ok ? 'success' : 'info'}
  />
  <IconChip icon="⚡" text="Live status indicators" tone="info" />
</div>

<style>
  h2 {
    margin: 0 0 12px 0;
  }
  .intro {
    margin: 0 0 12px 0;
    opacity: 0.9;
    line-height: 1.4;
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
  .err {
    background: #2a1320;
    border: 1px solid #5a2342;
    padding: 10px 12px;
    border-radius: 12px;
    margin-bottom: 12px;
  }
  .chips {
    margin-top: 12px;
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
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
  .kv {
    display: grid;
    grid-template-columns: 120px 1fr;
    gap: 10px;
    padding: 6px 0;
  }
  .k {
    opacity: 0.75;
  }
  .v a {
    color: #9bb6ff;
    text-decoration: none;
  }
  .v a:hover {
    text-decoration: underline;
  }
  .rift-hint {
    margin: 0 0 8px 0;
    font-size: 13px;
    line-height: 1.45;
    opacity: 0.88;
  }
</style>