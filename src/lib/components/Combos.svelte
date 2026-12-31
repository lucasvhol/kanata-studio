<!-- Keys pressed together, below the keyboard. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { keyLabel } from '../keys';
  import { studio } from '../state.svelte';
  import { actionPhrase } from '../summary';
  import { ui } from '../ui.svelte';
  import Icon from './Icon.svelte';

  let combos = $derived(studio.project?.combos ?? []);
</script>

<section aria-labelledby="combos-title" data-tour="combos">
  <div class="flex min-h-9 flex-wrap items-center justify-between gap-x-4">
    <h2 id="combos-title" class="text-base font-semibold">{t('combos.title')}</h2>
    <button class="btn" onclick={() => (ui.comboOpen = -1)}><Icon name="plus" />{t('combos.new')}</button>
  </div>
  <p class="mt-0.5 max-w-prose text-sm text-muted">{t('combos.explain')}</p>
  {#if combos.length}
    <ul class="mt-3 -ml-2 flex flex-wrap gap-1">
      {#each combos as c, i (c.keys.join())}
        <li>
          <button class="btn-quiet !px-2" onclick={() => (ui.comboOpen = i)}>
            {#each c.keys as k, n (k)}{#if n}<span class="text-muted">{' + '}</span>{/if}<span class="cap">{keyLabel(k)}</span>{/each}
            <Icon name="to" class="text-muted" />
            <span class="cap cap-changed">{actionPhrase(c.action, studio.project ?? undefined)}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</section>
