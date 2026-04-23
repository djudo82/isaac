<script>
  import { onMount } from 'svelte';
  import { externalApiCatalog } from '$lib/externalApiCatalog';
  import IconChip from '$lib/components/IconChip.svelte';

  const REGIONS = ['global', 'Japan', 'Cascadia', 'California', 'Philippines', 'Indonesia', 'Alaska', 'New Zealand'];
  let region = 'global';
  let admin = null;
  let error = null;
  let copied = '';
  let learningMode = 'balanced';
  let savingMode = false;
  let savingSafety = false;
  let autoFallbackEnabled = true;

  async function loadAdmin() {
    error = null;
    try {
      admin = await fetch(`/api/isaac/api/admin/${encodeURIComponent(region)}`).then((r) => r.json());
      learningMode = admin?.continuousBacktest?.learningMode ?? admin?.calibration?.learningMode ?? 'balanced';
      autoFallbackEnabled = admin?.calibration?.safety?.autoFallbackEnabled ?? true;
    } catch (e) {
      error = e?.message ?? String(e);
    }
  }

  async function saveLearningMode() {
    error = null;
    savingMode = true;
    try {
      const res = await fetch(`/api/isaac/api/admin/${encodeURIComponent(region)}/learning-mode`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: learningMode })
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.message || payload?.error || 'Failed to save learning mode.');
      }
      await loadAdmin();
    } catch (e) {
      error = e?.message ?? String(e);
    } finally {
      savingMode = false;
    }
  }

  async function saveSafetySwitch() {
    error = null;
    savingSafety = true;
    try {
      const res = await fetch(`/api/isaac/api/admin/${encodeURIComponent(region)}/safety-switch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: autoFallbackEnabled })
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.message || payload?.error || 'Failed to save safety switch.');
      }
      await loadAdmin();
    } catch (e) {
      error = e?.message ?? String(e);
    } finally {
      savingSafety = false;
    }
  }

  async function copyText(value, key) {
    try {
      await navigator.clipboard.writeText(value);
      copied = key;
      setTimeout(() => {
        if (copied === key) copied = '';
      }, 1200);
    } catch (e) {
      error = e?.message ?? String(e);
    }
  }

  function updateCurl(r) {
    return `curl -X POST "https://YOUR-BACKEND/api/update/${encodeURIComponent(r)}" -H "x-api-token: YOUR_TOKEN" -H "Content-Type: application/json"`;
  }

  const setupEnvCmd = 'cd issac-backend && npm run setup-env';

  /** Base64url token (32 bytes), matches style of setup-env.mjs */
  function randomUpdateToken() {
    const a = new Uint8Array(32);
    crypto.getRandomValues(a);
    let s = '';
    for (let i = 0; i < a.length; i += 1) s += String.fromCharCode(a[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  async function generateAndCopyTokenLine() {
    const line = `ISAAC_UPDATE_TOKEN=${randomUpdateToken()}`;
    await copyText(line, 'env-token-line');
  }

  onMount(loadAdmin);
</script>

<h2>🛠️ Admin Tools</h2>
<p class="intro">Operational controls for update auth, schedule presets, and helper commands.</p>

<div class="controls">
  <label>
    Region
    <select bind:value={region} on:change={loadAdmin}>
      {#each REGIONS as r}
        <option value={r}>{r}</option>
      {/each}
    </select>
  </label>
  <button on:click={loadAdmin}>🔄 Refresh Admin State</button>
</div>

{#if error}
  <div class="err">Error: {error}</div>
{/if}

<div class="card">
  <div class="head">⚙️ Environment (.env)</div>
  <div class="body">
    <p class="reason">
      The backend and SvelteKit proxy read <code>ISAAC_UPDATE_TOKEN</code> from disk. Browsers cannot write those files for you. Running
      <code>npm run setup-env</code> in <code>issac-backend</code> creates or merges <code>issac-backend/.env</code> and
      <code>sveltekit-app/.env</code> with a strong token and local API URL. If you use <code>start-isaac-web.bat</code>, that step runs automatically before the servers start.
    </p>
    <div class="copy-row">
      <code>{setupEnvCmd}</code>
      <button type="button" on:click={() => copyText(setupEnvCmd, 'setup-env-cmd')}>{copied === 'setup-env-cmd' ? 'Copied' : 'Copy command'}</button>
    </div>
    <p class="reason">
      Or paste a single line into <code>issac-backend/.env</code> (and the same token into <code>sveltekit-app/.env</code> for the proxy). Generate one here:
    </p>
    <div class="copy-row">
      <code>ISAAC_UPDATE_TOKEN=&lt;click to generate and copy&gt;</code>
      <button type="button" on:click={generateAndCopyTokenLine}>{copied === 'env-token-line' ? 'Copied' : 'Generate + copy line'}</button>
    </div>
    <p class="reason">Optional — NOAA features that need authentication:</p>
    <div class="copy-row">
      <code>NOAA_API_KEY=your_key_here</code>
      <button type="button" on:click={() => copyText('NOAA_API_KEY=your_key_here', 'noaa-placeholder')}>{copied === 'noaa-placeholder' ? 'Copied' : 'Copy line'}</button>
    </div>
  </div>
</div>

{#if admin}
  <div class="chips">
    <IconChip icon="🧪" text={admin.continuousBacktest?.enabled ? 'Backtesting ON' : 'Backtesting OFF'} tone={admin.continuousBacktest?.enabled ? 'success' : 'warning'} />
    <IconChip icon="⚙️" text={`Mode: ${learningMode}`} tone="info" />
    <IconChip icon="🛡️" text={autoFallbackEnabled ? 'Safety fallback ON' : 'Safety fallback OFF'} tone={autoFallbackEnabled ? 'success' : 'danger'} />
  </div>

  <div class="card">
    <div class="head">🔐 Token Validation Status</div>
    <div class="body grid">
      <div><span class="k">Configured:</span> <span class={admin.tokenValidation?.configured ? 'good' : 'bad'}>{admin.tokenValidation?.configured ? 'yes' : 'no'}</span></div>
      <div><span class="k">Default token in use:</span> <span class={admin.tokenValidation?.usingDefaultToken ? 'bad' : 'good'}>{admin.tokenValidation?.usingDefaultToken ? 'yes' : 'no'}</span></div>
      <div><span class="k">Proxy token valid:</span> <span class={admin.tokenValidation?.requestTokenValid ? 'good' : 'bad'}>{admin.tokenValidation?.requestTokenValid ? 'yes' : 'no'}</span></div>
      <div><span class="k">Last update:</span> {admin.lastUpdate ?? 'n/a'}</div>
      <div><span class="k">Cache age:</span> {admin.cacheAgeMinutes ?? 'n/a'} min</div>
      <div><span class="k">Cron default:</span> <code>{admin.schedule?.cron}</code></div>
    </div>
  </div>

  <div class="card">
    <div class="head">🧪 Continuous Backtesting + Calibration</div>
    <div class="body grid">
      <div><span class="k">Enabled:</span> <span class="good">{admin.continuousBacktest?.enabled ? 'yes' : 'no'}</span></div>
      <div><span class="k">Mode:</span> {admin.continuousBacktest?.mode ?? 'n/a'}</div>
      <div class="mode-row">
        <span class="k">Learning aggressiveness:</span>
        <select bind:value={learningMode}>
          <option value="conservative">conservative</option>
          <option value="balanced">balanced</option>
          <option value="aggressive">aggressive</option>
        </select>
        <button on:click={saveLearningMode} disabled={savingMode}>{savingMode ? '💾 Saving...' : '💾 Save mode'}</button>
      </div>
      <div class="mode-row">
        <span class="k">Auto-fallback safety:</span>
        <label class="toggle">
          <input type="checkbox" bind:checked={autoFallbackEnabled} />
          Enable aggressive->balanced fallback on repeated decline
        </label>
        <button on:click={saveSafetySwitch} disabled={savingSafety}>{savingSafety ? '💾 Saving...' : '💾 Save safety'}</button>
      </div>
      <div><span class="k">Resolved runs:</span> {admin.resolvedSamples?.length ?? 0} recent samples shown</div>
      <div><span class="k">Recent mean accuracy:</span> {admin.calibration?.safety?.recentMeanAccuracy ?? 'n/a'}</div>
      <div><span class="k">Decline streak:</span> {admin.calibration?.safety?.consecutiveDeclines ?? 0}</div>
      <div><span class="k">Last auto-fallback:</span> {admin.calibration?.safety?.lastAutoFallbackAt ?? 'none'}</div>
      <div class="reason">{admin.continuousBacktest?.note}</div>
      {#if admin.calibration?.formulas}
        {#each Object.entries(admin.calibration.formulas) as [id, cfg]}
          <div class="preset">
            <div class="name">{id}</div>
            <div>scale: <code>{cfg.scale}</code></div>
            <div>bias: <code>{cfg.bias}</code></div>
            <div>training samples: <code>{cfg.samples ?? 0}</code></div>
            {#if cfg.factorAdjustments}
              <div class="weight-grid">
                {#each Object.entries(cfg.factorAdjustments) as [factor, value]}
                  <span>{factor}: <code>{value}</code></span>
                {/each}
              </div>
            {/if}
          </div>
        {/each}
      {/if}
    </div>
  </div>

  <div class="card">
    <div class="head">📋 Copy Curl Helpers</div>
    <div class="body">
      <div class="copy-row">
        <code>{updateCurl(region)}</code>
        <button on:click={() => copyText(updateCurl(region), `update-${region}`)}>{copied === `update-${region}` ? 'Copied' : 'Copy'}</button>
      </div>
      <div class="copy-row">
        <code>curl "https://YOUR-BACKEND/api/backtest/{encodeURIComponent(region)}"</code>
        <button on:click={() => copyText(`curl "https://YOUR-BACKEND/api/backtest/${encodeURIComponent(region)}"`, `backtest-${region}`)}>{copied === `backtest-${region}` ? 'Copied' : 'Copy'}</button>
      </div>
      {#each admin.schedulerPresets ?? [] as preset}
        <div class="copy-row">
          <code>{updateCurl(preset.region)}</code>
          <button on:click={() => copyText(updateCurl(preset.region), `preset-${preset.region}`)}>{copied === `preset-${preset.region}` ? 'Copied' : 'Copy'}</button>
        </div>
      {/each}
    </div>
  </div>

  <div class="card">
    <div class="head">🗓️ Per-Region Scheduler Presets</div>
    <div class="body">
      {#each admin.schedulerPresets ?? [] as preset}
        <div class="preset">
          <div class="name">{preset.region}</div>
          <div><code>{preset.cron}</code></div>
          <div class="reason">{preset.reason}</div>
        </div>
      {/each}
    </div>
  </div>
{/if}

<div class="card">
  <div class="head">🌐 External API Catalog (from your notes)</div>
  <div class="body">
    {#each externalApiCatalog as api}
      <div class="api">
        <div class="name">{api.name}</div>
        <div class="links">
          <a href={api.docs} target="_blank" rel="noreferrer">Docs</a>
          <a href={api.endpoint} target="_blank" rel="noreferrer">Endpoint</a>
        </div>
        <div class="copy-row">
          <code>{api.curl}</code>
          <button on:click={() => copyText(api.curl, api.id)}>{copied === api.id ? 'Copied' : 'Copy'}</button>
        </div>
        <div class="reason">{api.notes}</div>
      </div>
    {/each}
  </div>
</div>

<style>
  h2 { margin: 0 0 10px 0; }
  .intro { margin: 0 0 12px 0; opacity: 0.9; }
  .controls { display: flex; gap: 10px; align-items: flex-end; flex-wrap: wrap; margin-bottom: 12px; }
  .chips { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
  label { display: grid; gap: 6px; font-size: 12px; opacity: 0.9; }
  select, button { background: #0a0f1e; color: #e7eaf3; border: 1px solid #1e2a52; border-radius: 10px; padding: 8px 10px; }
  button { cursor: pointer; }
  .card { background: #121a33; border: 1px solid #23305a; border-radius: 12px; overflow: hidden; margin-bottom: 12px; }
  .head { padding: 10px 12px; border-bottom: 1px solid #23305a; font-weight: 750; }
  .body { padding: 10px 12px; }
  .grid { display: grid; gap: 8px; }
  .k { opacity: 0.8; margin-right: 6px; }
  .good { color: #30d158; font-weight: 700; }
  .bad { color: #ff3b30; font-weight: 700; }
  .copy-row { display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: start; margin-bottom: 8px; }
  .mode-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .toggle { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; }
  code { background: #0a0f1e; border: 1px solid #1e2a52; border-radius: 8px; padding: 4px 6px; overflow-wrap: anywhere; }
  .preset, .api { border: 1px solid #1e2a52; border-radius: 10px; background: #0a0f1e; padding: 10px; margin-bottom: 8px; }
  .name { font-weight: 700; margin-bottom: 4px; }
  .weight-grid {
    margin-top: 6px;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
    gap: 4px 8px;
    font-size: 12px;
  }
  .reason { opacity: 0.85; font-size: 13px; margin-top: 4px; }
  .links { display: flex; gap: 10px; margin-bottom: 6px; }
  .links a { color: #9bb6ff; text-decoration: none; }
  .links a:hover { text-decoration: underline; }
  .err { background: #2a1320; border: 1px solid #5a2342; padding: 10px 12px; border-radius: 12px; margin-bottom: 12px; }
</style>
