<!-- Keys pressed together. They work on every layer. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { keyLabel } from '../keys';
  import { studio } from '../state.svelte';
  import { actionPhrase } from '../summary';
  import { ui } from '../ui.svelte';
  import Icon from './Icon.svelte';

  let combos = $derived(studio.project?.combos ?? []);
</script>

<section aria-labelledby="combos-title">
  <h2 id="combos-title" class="sr-only">{t('combos.title')}</h2>
  {#if combos.length}
    <ul class="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-2">
      {#each combos as c, i (c.keys.join())}
        <li>
          <button class="combo" onclick={() => (ui.comboOpen = i)}>
            {#each c.keys as k, n (k)}{#if n}<span class="text-muted">{' + '}</span>{/if}<span class="cap">{keyLabel(k)}</span>{/each}
            <Icon name="to" class="text-muted" />
            <span class="cap cap-changed">{actionPhrase(c.action, studio.project ?? undefined)}</span>
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="max-w-prose py-8 text-sm text-muted">{t('combos.explain')}</p>
  {/if}
</section>

<style>
  .combo {
    display: flex;
    width: 100%;
    height: 100%;
    min-height: 4rem;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    border-radius: 0.5rem;
    background: var(--panel);
    padding: 0.75rem 1rem;
    font-size: var(--text-sm);
    cursor: pointer;
  }
  .combo:hover {
    background: var(--fill-hover);
  }
</style>
