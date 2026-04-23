<script>
  import { onMount } from 'svelte';

  let data = null;
  let error = null;

  async function load() {
    error = null;
    try {
      data = await fetch('/api/news').then((r) => r.json());
    } catch (e) {
      error = e?.message ?? String(e);
    }
  }

  onMount(() => load());
</script>

<h2>News</h2>

<div class="meta">
  <span class="pill">Curated feeds for geo/weather hazards</span>
  <button on:click={load}>Refresh</button>
</div>

{#if error}
  <div class="err">Error: {error}</div>
{/if}

{#if data?.feeds}
  {#each data.feeds as f}
    <div class="card">
      <div class="head">{f.feed.name}</div>
      <div class="body">
        {#if f.error}
          <div class="muted">Feed error: {f.error}</div>
        {/if}
        {#if f.items?.length}
          <ul>
            {#each f.items.slice(0, 15) as item}
              <li>
                {#if item.link}
                  <a href={item.link} target="_blank" rel="noreferrer">{item.title}</a>
                {:else}
                  <b>{item.title}</b>
                {/if}
                {#if item.updated}<div class="muted">{item.updated}</div>{/if}
                {#if item.summary}<div class="summary">{item.summary}</div>{/if}
                {#if item.details && item.details !== item.summary}
                  <details class="details">
                    <summary>Show details</summary>
                    <div class="detailText">{item.details}</div>
                  </details>
                {/if}
              </li>
            {/each}
          </ul>
        {:else}
          <div class="muted">No items.</div>
        {/if}
      </div>
    </div>
  {/each}
{/if}

<style>
  h2 {
    margin: 0 0 12px 0;
  }
  .meta {
    display: flex;
    gap: 10px;
    align-items: center;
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
  button {
    background: #2b62ff;
    color: white;
    border: 0;
    padding: 8px 12px;
    border-radius: 10px;
    cursor: pointer;
    font-weight: 650;
  }
  .card {
    background: #121a33;
    border: 1px solid #23305a;
    border-radius: 12px;
    overflow: hidden;
    margin-bottom: 12px;
  }
  .head {
    padding: 10px 12px;
    border-bottom: 1px solid #23305a;
    font-weight: 750;
  }
  .body {
    padding: 10px 12px;
  }
  ul {
    margin: 0;
    padding-left: 18px;
  }
  li {
    margin: 10px 0;
  }
  a {
    color: #9bb6ff;
    text-decoration: none;
  }
  a:hover {
    text-decoration: underline;
  }
  .muted {
    opacity: 0.75;
    font-size: 12px;
    margin-top: 2px;
  }
  .summary {
    opacity: 0.9;
    font-size: 13px;
    margin-top: 6px;
    white-space: pre-wrap;
  }
  .details {
    margin-top: 8px;
    border: 1px solid #1e2a52;
    background: #0a0f1e;
    border-radius: 12px;
    padding: 8px 10px;
  }
  .details summary {
    cursor: pointer;
    opacity: 0.85;
    font-size: 12px;
  }
  .detailText {
    margin-top: 8px;
    opacity: 0.9;
    font-size: 12px;
    white-space: pre-wrap;
  }
  .err {
    background: #2a1320;
    border: 1px solid #5a2342;
    padding: 10px 12px;
    border-radius: 12px;
    margin-bottom: 12px;
  }
</style>

