<script>
  export let icon = '';
  export let text = '';
  export let tone = 'default';
</script>

<span class={`chip tone-${tone}`}>
  {#if icon}<span class="icon" aria-hidden="true">{icon}</span>{/if}
  <span class="text">{text}</span>
</span>

<style>
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    border: 1px solid #1e2a52;
    border-radius: 999px;
    padding: 4px 9px;
    font-size: 12px;
    line-height: 1;
    background: #0a0f1e;
    color: #d7def6;
    white-space: nowrap;
  }
  .icon {
    font-size: 13px;
  }
  .tone-default {
    border-color: #1e2a52;
    background: #0a0f1e;
  }
  .tone-info {
    border-color: rgba(43, 98, 255, 0.45);
    background: rgba(43, 98, 255, 0.14);
  }
  .tone-success {
    border-color: rgba(48, 209, 88, 0.45);
    background: rgba(48, 209, 88, 0.14);
  }
  .tone-warning {
    border-color: rgba(255, 159, 10, 0.45);
    background: rgba(255, 159, 10, 0.14);
  }
  .tone-danger {
    border-color: rgba(255, 59, 48, 0.45);
    background: rgba(255, 59, 48, 0.14);
  }
</style>
