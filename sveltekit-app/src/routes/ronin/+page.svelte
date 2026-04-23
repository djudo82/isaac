<script>
  import { onMount } from 'svelte';

  let protocols = null;
  let entities = null;
  let log = null;
  let error = null;

  $: riftOffline =
    protocols?.error === 'riftwatch_unreachable' ||
    entities?.error === 'riftwatch_unreachable' ||
    log?.error === 'riftwatch_unreachable';
  $: riftOfflineHint = protocols?.hint || entities?.hint || log?.hint;
  $: riftOfflineBase = protocols?.baseUrl || entities?.baseUrl || log?.baseUrl;

  async function load() {
    error = null;
    try {
      const [p, e, l] = await Promise.all([
        fetch('/api/riftwatch/ronin/protocols').then((r) => r.json()),
        fetch('/api/riftwatch/ronin/entities').then((r) => r.json()),
        fetch('/api/riftwatch/ronin/log?tail=350').then((r) => r.json())
      ]);
      protocols = p;
      entities = e;
      log = l;
    } catch (err) {
      error = err?.message ?? String(err);
    }
  }

  async function reloadRonin() {
    await fetch('/api/riftwatch/ronin/reload', { method: 'POST' });
    await load();
  }

  async function applyLatest() {
    await fetch('/api/riftwatch/ronin/applyLatest', { method: 'POST' });
    await load();
  }

  onMount(() => {
    load();
  });
</script>

<h2>Ronin</h2>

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
  <button class="secondary" on:click={reloadRonin}>Reload ronin file</button>
  <button class="secondary" on:click={applyLatest}>Apply latest events</button>
</div>

<div class="grid">
  <section class="card">
    <div class="head">Protocols</div>
    <div class="body">
      {#if protocols?.protocols}
        {#each Object.entries(protocols.protocols) as [name, steps]}
          <div class="proto">
            <div class="pname">{name}</div>
            <ul>
              {#each steps as step}
                <li>{step}</li>
              {/each}
            </ul>
          </div>
        {/each}
      {:else}
        <div class="muted">No protocols loaded yet.</div>
      {/if}
    </div>
  </section>

  <section class="card">
    <div class="head">Entities</div>
    <div class="body">
      {#if entities?.entities}
        {#each Object.entries(entities.entities) as [name, def]}
          <div class="entity">
            <div class="pname">{name}</div>
            <div class="muted">Traits: {Object.keys(def.traits || {}).join(', ')}</div>
          </div>
        {/each}
      {:else}
        <div class="muted">No entities loaded yet.</div>
      {/if}
    </div>
  </section>

  <section class="card" style="grid-column: 1 / -1;">
    <div class="head">Execution log</div>
    <div class="body">
      <pre>{#if log?.lines}{log.lines.join('\n')}{/if}</pre>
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
    margin-bottom: 12px;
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
  pre {
    margin: 0;
    background: #0a0f1e;
    border: 1px solid #1e2a52;
    padding: 10px;
    border-radius: 12px;
    overflow: auto;
    max-height: 420px;
    white-space: pre-wrap;
  }
  .proto,
  .entity {
    padding: 10px 0;
    border-bottom: 1px solid rgba(35, 48, 90, 0.6);
  }
  .proto:last-child,
  .entity:last-child {
    border-bottom: 0;
  }
  .pname {
    font-weight: 750;
    margin-bottom: 6px;
  }
  ul {
    margin: 0;
    padding-left: 18px;
  }
  li {
    margin: 4px 0;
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

