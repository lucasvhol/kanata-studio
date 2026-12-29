<!-- Changed keys the picture does not show, so no change is ever hidden. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { keyLabel } from '../keys';
  import { studio } from '../state.svelte';
  import type { KeySummary } from '../summary';

  let { summarize }: { summarize: (key: string) => KeySummary } = $props();

  let keys = $derived.by(() => {
    const map = studio.project?.layers.find((l) => l.name === studio.activeLayer)?.map ?? {};
    const off = Object.keys(map).filter((k) => !studio.visibleKeys.has(k));
    // A key found by pressing it stays visible while it is being edited.
    const s = studio.selectedKey;
    return s && !studio.visibleKeys.has(s) && !off.includes(s) ? [...off, s] : off;
  });
</script>

{#if keys.length}
  <section class="rounded-2xl border border-border bg-panel p-4 shadow-sm" aria-labelledby="off-title">
    <h2 id="off-title" class="text-sm font-semibold">{t('keyboard.offTitle')}</h2>
    <p class="mt-0.5 mb-3 text-xs text-muted">{t('keyboard.offHint')}</p>
    <ul class="flex flex-wrap gap-2">
      {#each keys as k (k)}
        <li>
          <button class={studio.selectedKey === k ? 'btn-on' : 'btn'} aria-pressed={studio.selectedKey === k} onclick={() => studio.toggle(k)}>
            {keyLabel(k)} <span aria-hidden="true">→</span> <b>{summarize(k).phrase}</b>
          </button>
        </li>
      {/each}
    </ul>
  </section>
{/if}
