<script lang="ts">
  let { label, percent }: { label: string; percent: number } = $props();
</script>

<div class="space-y-1.5 text-sm">
  <!-- The bar tells screen readers how far it is, so the number need not. -->
  <p>{label} <span aria-hidden="true">{percent}%</span></p>
  <progress class="block w-full" max="100" value={percent} aria-label={label}></progress>
</div>

<style>
  progress {
    height: 0.75rem;
    overflow: hidden;
    appearance: none;
    border: 1px solid var(--border-strong);
    border-radius: 999px;
    background: var(--panel-2);
  }
  progress::-webkit-progress-bar {
    background: var(--panel-2);
  }
  progress::-webkit-progress-value {
    background: var(--accent);
  }
</style>
