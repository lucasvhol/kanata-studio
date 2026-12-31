<!-- The frame of the settings of a key or combo, beside the picture it is in. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  import { t } from '../i18n/index.svelte';
  import Icon from './Icon.svelte';

  let { label, title, onclose, children }: { label: string; title: string; onclose: () => void; children: Snippet } = $props();
</script>

<aside class="panel" aria-label={label} data-tour="panel">
  <header class="flex items-start justify-between gap-2">
    <h2 id="panel-title" tabindex="-1" class="min-w-0 py-1 text-lg leading-7 font-semibold break-words">{title}</h2>
    <button type="button" class="btn-icon -mr-2" aria-label={t('common.close')} title={t('common.close')} onclick={onclose}><Icon name="close" /></button>
  </header>
  {@render children()}
</aside>

<style>
  /* In a narrow window there is no room at the side. The settings of a key stay
     in view at the bottom, and the keyboard scrolls behind them. */
  .panel {
    position: sticky;
    z-index: 10;
    bottom: 0;
    display: flex;
    max-height: 45vh;
    flex: none;
    flex-direction: column;
    gap: 0.5rem;
    overflow-y: auto;
    overscroll-behavior: contain;
    border-radius: 0.875rem 0.875rem 0 0;
    background: var(--panel);
    padding: 0 1rem 1rem;
    box-shadow: 0 -0.75rem 2rem -1rem rgb(12 16 34 / 0.45);
    animation: open-up 180ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  @container app (min-width: 79.5rem) {
    .panel {
      /* Below the top bar when the page scrolls. */
      top: 3.25rem;
      bottom: auto;
      width: 18rem;
      max-height: calc(100vh - 9rem);
      gap: 1rem;
      border-radius: 0.875rem;
      box-shadow: none;
      animation-name: open-side;
    }
  }
  /* A name on the left, what it is set to on the right. */
  .panel :global(.rows) {
    display: grid;
    grid-template-columns: minmax(4.5rem, auto) minmax(0, 1fr);
    align-items: center;
    gap: 0.5rem;
  }
  @media (forced-colors: active) {
    .panel {
      border: 1px solid CanvasText;
    }
  }
  @keyframes open-up {
    from {
      transform: translateY(1.5rem);
      opacity: 0;
    }
  }
  @keyframes open-side {
    from {
      transform: translateX(1.5rem);
      opacity: 0;
    }
  }
</style>
