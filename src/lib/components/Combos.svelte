<!-- Keys pressed together, below the keyboard. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { keyLabel } from '../keys';
  import { studio } from '../state.svelte';
  import { actionPhrase } from '../summary';
  import { ui } from '../ui.svelte';

  let combos = $derived(studio.project?.combos ?? []);
</script>

<section class="rounded-2xl border border-border bg-panel p-4 shadow-sm" aria-labelledby="combos-title" data-tour="combos">
  <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
    <div class="min-w-0 flex-1 basis-80">
      <h2 id="combos-title" class="text-sm font-semibold">{t('combos.title')}</h2>
      <p class="mt-0.5 text-xs text-muted">{t('combos.explain')}</p>
    </div>
    <button class="btn" onclick={() => (ui.comboOpen = -1)}><span aria-hidden="true">+</span> {t('combos.new')}</button>
  </div>
  {#if combos.length}
    <ul class="mt-3 flex flex-wrap gap-2">
      {#each combos as c, i (c.keys.join())}
        <li>
          <button class="btn" onclick={() => (ui.comboOpen = i)}>
            {c.keys.map(keyLabel).join(' + ')} <span aria-hidden="true">→</span> <b>{actionPhrase(c.action, studio.project ?? undefined)}</b>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</section>
