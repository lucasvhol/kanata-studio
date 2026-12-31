<!-- Changed keys the picture does not show, so no change is ever hidden. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { isMouseKey } from '../keys';
  import { studio } from '../state.svelte';
  import type { KeySummary } from '../summary';
  import KeyButton from './KeyButton.svelte';

  let { summarize, mouse = false }: { summarize: (key: string) => KeySummary; mouse?: boolean } = $props();

  let keys = $derived.by(() => {
    const map = studio.project?.layers.find((l) => l.name === studio.activeLayer)?.map ?? {};
    const off = Object.keys(map).filter((k) => !studio.visibleKeys.has(k) && isMouseKey(k) === mouse);
    // A key found by pressing it stays visible while it is being edited.
    const s = studio.selectedKey;
    return s && !studio.visibleKeys.has(s) && isMouseKey(s) === mouse && !off.includes(s) ? [...off, s] : off;
  });
</script>

{#if keys.length}
  <section class="pb-6" aria-labelledby="off-title">
    <h2 id="off-title" class="text-base font-semibold">{t('keyboard.offTitle')}</h2>
    <p class="mt-0.5 mb-3 text-sm text-muted">{t('keyboard.offHint')}</p>
    <ul class="flex flex-wrap gap-2">
      {#each keys as k (k)}
        {@const s = summarize(k)}
        <li>
          <KeyButton name={k} summary={s} selected={studio.selectedKey === k} pressed={studio.pressed.has(k)} onclick={() => studio.toggle(k)} />
        </li>
      {/each}
    </ul>
  </section>
{/if}
