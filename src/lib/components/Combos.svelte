<!-- Keys pressed together. They work on every layer. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { keyLabel } from '../keys';
  import { studio } from '../state.svelte';
  import { actionPhrase } from '../summary';
  import { ui } from '../ui.svelte';
  import Icon from './Icon.svelte';

  let { onselect }: { onselect: (index: number, byKeyboard: boolean) => void } = $props();

  let combos = $derived(studio.project?.combos ?? []);
</script>

<section class="combos" aria-labelledby="combos-title">
  <h2 id="combos-title" class="sr-only">{t('combos.title')}</h2>
  {#if combos.length}
    <ul class="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-2">
      {#each combos as c, i (i)}
        <li>
          <button class="combo" aria-pressed={ui.comboOpen === i} data-combo={i} onclick={(e) => onselect(i, e.detail === 0)}>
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
  /* Many combos scroll in here, so the row for the selected one stays in view. */
  .combos {
    max-height: max(12rem, var(--room));
    overflow-y: auto;
  }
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
  /* Inside, where the edge of the scrolling area does not cut it off. */
  .combo:focus-visible {
    outline-offset: -2px;
  }
  .combo:hover {
    background: var(--fill-hover);
  }
  .combo[aria-pressed='true'] {
    outline: 2px solid var(--key-selected);
    outline-offset: -2px;
  }
</style>
