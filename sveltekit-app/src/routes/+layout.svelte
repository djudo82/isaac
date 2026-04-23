<script>
  const nav = [
    { href: '/', label: '🏠 Overview' },
    { href: '/guide', label: '❓ Help' },
    { href: '/admin', label: '🛠️ Admin' },
    { href: '/riftwatch', label: '🌐 RiftWatch' },
    { href: '/map', label: '🗺️ Map' },
    { href: '/hazards', label: '⚠️ Hazards' },
    { href: '/news', label: '📰 News' },
    { href: '/ronin', label: '🥷 Ronin' },
    { href: '/isaac', label: '🧠 ISAAC' }
  ];
</script>

<svelte:head>
  <title>RiftWatch Unified</title>
</svelte:head>

<div class="app">
  <header class="top">
    <div class="brand">
      <div class="title">🌍 RiftWatch Unified</div>
      <div class="sub">Threat dashboard + Ronin engine + ISAAC intelligence hub</div>
    </div>
    <nav class="nav">
      {#each nav as item}
        <a class="link" href={item.href}>{item.label}</a>
      {/each}
    </nav>
  </header>

  <main class="main">
    <slot />
  </main>

  <footer class="foot">
    <span>Local UI. Configure ports via environment variables.</span>
  </footer>
</div>

<style>
  :global(html, body) {
    margin: 0;
    height: 100%;
    background: #0b1020;
    color: #e7eaf3;
    font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial;
  }
  a {
    color: inherit;
  }
  .app {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 14px 16px;
    border-bottom: 1px solid #23305a;
    background: linear-gradient(90deg, rgba(18, 26, 51, 0.92), rgba(23, 35, 72, 0.92));
    position: sticky;
    top: 0;
    backdrop-filter: blur(8px);
  }
  .brand .title {
    font-weight: 750;
    letter-spacing: 0.2px;
  }
  .brand .sub {
    opacity: 0.8;
    font-size: 12px;
    margin-top: 2px;
  }
  .nav {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
    justify-content: flex-end;
  }
  .link {
    text-decoration: none;
    padding: 6px 10px;
    border-radius: 10px;
    border: 1px solid transparent;
    background: #0a0f1e;
    border-color: #1e2a52;
    transition: transform 120ms ease, border-color 120ms ease, background 120ms ease;
  }
  .link:hover {
    border-color: #2b62ff;
    background: #111938;
    transform: translateY(-1px);
  }
  .main {
    flex: 1;
    padding: 16px;
    max-width: 1200px;
    width: 100%;
    margin: 0 auto;
    box-sizing: border-box;
  }
  .foot {
    padding: 12px 16px;
    border-top: 1px solid #23305a;
    opacity: 0.75;
    font-size: 12px;
  }
</style>
