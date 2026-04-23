<script>
  import RiskGauge from '$lib/RiskGauge.svelte';
  import RegionMap from '$lib/RegionMap.svelte';
  import AlertFeed from '$lib/AlertFeed.svelte';

  export let data;
</script>

<main>
  <h1>ISAAC Geo-Risk Monitor</h1>
  
  <RiskGauge riskScore={data.currentRisk} />
  
  <RegionMap regions={data.regions} />
  
  <AlertFeed alerts={data.recentAlerts} />
</main>