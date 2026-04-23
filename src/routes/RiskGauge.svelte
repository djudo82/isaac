<!-- RiskGauge.svelte -->
<script>
  export let riskScore;
  
  $: alertLevel = 
    riskScore >= 850 ? '🔴 Red' :
    riskScore >= 500 ? '🟠 Orange' :
    riskScore >= 250 ? '🟡 Yellow' : '🟢 Green';
</script>

<div class="gauge" style={`--risk: ${riskScore/15}`}>
  <span class="level">{alertLevel}</span>
  <div class="needle"></div>
</div>