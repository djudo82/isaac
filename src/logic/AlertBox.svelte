{#if typeof data?.V === 'number' && data.V > 0}
  <div class="volcanic-risk" role="region" aria-label="Volcanic Risk Advisory">
    🌋 <strong>Volcanic Risk Index:</strong> {data.V}
    {#if data.V >= 120}
      <p class="danger">🔴 Major eruption risk. Evacuate 10km zone.</p>
    {:else if data.V >= 80}
      <p class="warning">🟠 Magma ascent likely. Monitor closely.</p>
    {:else if data.V >= 50}
      <p class="notice">🟡 Elevated activity. Check updates daily.</p>
    {:else}
      <p class="calm">🟢 Normal volcanic conditions.</p>
    {/if}
  </div>
{/if}

<style>
  .volcanic-risk {
    margin-top: 1rem;
    padding: 1rem;
    border-left: 5px solid orange;
    background-color: #1e1e1e;
    color: #eee;
    font-size: 0.95rem;
    border-radius: 6px;
  }

  .volcanic-risk .danger {
    color: #f44336;
    font-weight: bold;
  }

  .volcanic-risk .warning {
    color: #ff9800;
  }

  .volcanic-risk .notice {
    color: #ffc107;
  }

  .volcanic-risk .calm {
    color: #4caf50;
  }
</style>