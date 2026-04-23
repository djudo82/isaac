<script>
  import { onMount, createEventDispatcher } from 'svelte';
  import { calculateVolcanicFactor } from '../lib/volcano.js';

  const dispatch = createEventDispatcher();

  let SO2 = '';
  let deltaCr = '';
  let Fo_v = '';
  let VEI_hist = '';
  let V = null;
  let useManualV = true;

  // Restore persisted values on load
  onMount(() => {
    SO2 = localStorage.getItem('SO2') || '';
    deltaCr = localStorage.getItem('deltaCr') || '';
    Fo_v = localStorage.getItem('Fo_v') || '';
    VEI_hist = localStorage.getItem('VEI_hist') || '';
  });

  // Autosave inputs
  $: localStorage.setItem('SO2', SO2);
  $: localStorage.setItem('deltaCr', deltaCr);
  $: localStorage.setItem('Fo_v', Fo_v);
  $: localStorage.setItem('VEI_hist', VEI_hist);

  function computeV() {
    const inputs = {
      SO2: parseFloat(SO2) || 0,
      deltaCr: parseFloat(deltaCr) || 0,
      Fo_v: parseFloat(Fo_v) || 0,
      VEI_hist: parseFloat(VEI_hist) || 1
    };

    V = calculateVolcanicFactor(inputs);
    dispatch('submit', { V });
  }
</script>

{#if useManualV}
  <div class="volcano-input">
    <div class="input-field">
      <label class="input-label">🧪 SO₂ (tons/day)</label>
      <input type="number" bind:value={SO2} min="0" step="0.1" placeholder="e.g., 1200" />
    </div>

    <div class="input-field">
      <label class="input-label">🌡 ΔCr (surface °C anomaly)</label>
      <input type="number" bind:value={deltaCr} min="0" step="0.1" placeholder="e.g., 2.3" />
    </div>

    <div class="input-field">
      <label class="input-label">📈 Volcanic Tremor Events</label>
      <input type="number" bind:value={Fo_v} min="0" step="1" placeholder="e.g., 12" />
    </div>

    <div class="input-field">
      <label class="input-label">📚 VEI History (0–8)</label>
      <input type="number" bind:value={VEI_hist} min="0" max="8" step="0.1" placeholder="e.g., 3" />
    </div>

    <button on:click={computeV}>⚡ Calculate Volcanic Factor</button>

    {#if V !== null}
      <div class="v-score">
        🌋 <strong>Calculated V:</strong> {V}
      </div>
    {/if}

    <div class="links">
      <p>📡 <a href="https://firms.modaps.eosdis.nasa.gov/" target="_blank">NASA FIRMS (Thermal Anomalies)</a></p>
      <p>🛰 <a href="https://sentinel.esa.int/web/sentinel/missions/sentinel-5p" target="_blank">Sentinel-5P SO₂ Monitor</a></p>
      <p>🌋 <a href="https://volcano.si.edu/" target="_blank">GVP Global Volcanism Program</a></p>
    </div>
  </div>
{/if}

<style>
  .volcano-input {
    margin-top: 1rem;
    padding: 1rem;
    border: 1px solid #444;
    background: #1b1b1b;
    color: #eee;
    border-radius: 6px;
  }

  .input-field {
    margin-bottom: 0.75rem;
  }

  .input-label {
    font-weight: bold;
    display: block;
    margin-bottom: 0.2rem;
  }

  input[type="number"] {
    width: 100%;
    padding: 0.5rem;
    background: #2a2a2a;
    color: #eee;
    border: 1px solid #555;
    border-radius: 4px;
  }

  button {
    margin-top: 0.5rem;
    padding: 0.6rem 1rem;
    background-color: #ff9800;
    color: #000;
    border: none;
    border-radius: 4px;
    font-weight: bold;
    cursor: pointer;
  }

  .v-score {
    font-size: 1.1rem;
    margin-top: 1rem;
    font-weight: bold;
  }

  .links {
    margin-top: 1.2rem;
    font-size: 0.9rem;
    line-height: 1.4;
  }

  .links a {
    color: #80d4ff;
    text-decoration: underline;
  }
</style>