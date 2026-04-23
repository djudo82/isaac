<h2>Guide</h2>

<div class="card">
  <div class="head">What is this app?</div>
  <div class="body">
    <p>
      This is a unified web UI that stitches together three systems:
    </p>
    <ul>
      <li><b>RiftWatch XL</b>: ingests USGS/NOAA feeds and produces “latest” snapshots.</li>
      <li><b>Ronin</b>: rule/protocol engine driven by <code>riftwatch xl/ronin_engine.ronin</code>.</li>
      <li><b>ISAAC</b>: risk scoring API (regions like <code>global</code>, <code>japan</code>, etc.).</li>
    </ul>
  </div>
</div>

<div class="card">
  <div class="head">Quick start</div>
  <div class="body">
    <ol>
      <li>Go to <a href="/riftwatch">RiftWatch</a> and click <b>Ingest now</b>.</li>
      <li>Go to <a href="/map">Map</a> to see event pins (quakes + volcanoes with coordinates).</li>
      <li>Go to <a href="/ronin">Ronin</a> to see protocols, entities, and the execution log.</li>
      <li>Go to <a href="/isaac">ISAAC</a>, pick a region, click <b>Fetch latest</b>.</li>
      <li>Go to <a href="/news">News</a> for hazard/weather feeds.</li>
    </ol>
  </div>
</div>

<div class="card">
  <div class="head">Where the data comes from</div>
  <div class="body">
    <ul>
      <li><b>RiftWatch XL latest snapshots</b>: <code>riftwatch xl/ingested_data/*_latest.json</code></li>
      <li><b>Ronin-compatible events</b>: <code>riftwatch xl/ingested_data/*_ronin_latest.json</code></li>
      <li><b>Rules + protocols</b>: <code>riftwatch xl/ronin_engine.ronin</code></li>
    </ul>
  </div>
</div>

<style>
  h2 {
    margin: 0 0 12px 0;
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
    line-height: 1.45;
  }
  a {
    color: #9bb6ff;
    text-decoration: none;
  }
  a:hover {
    text-decoration: underline;
  }
  code {
    background: #0a0f1e;
    border: 1px solid #1e2a52;
    padding: 1px 6px;
    border-radius: 8px;
  }
</style>

