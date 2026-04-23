<!-- RegionMap.svelte -->
<script>
  import { geoMercator, geoPath } from 'd3-geo';
  import regions from '$lib/data/regions.json';
  
  export let activeRegion = 'global';
</script>

<svg>
  {#each regions as region}
    <path 
      d={geoPath()(region.geometry)}
      class={region.id === activeRegion ? 'active' : ''}
      on:click={() => activeRegion = region.id}
    />
  {/each}
</svg>