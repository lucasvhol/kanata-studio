<!-- What the selected key, mouse button or combo does: one row below the picture. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  import { t } from '../i18n/index.svelte';
  import Icon from './Icon.svelte';

  interface Props {
    label: string;
    title: string;
    onclose: () => void;
    /** The button that puts it back to normal or deletes it. */
    undo?: { label: string; run: () => unknown } | undefined;
    children: Snippet;
  }

  let { label, title, onclose, undo, children }: Props = $props();
</script>

<aside class="editor" aria-label={label}>
  <h2 id="editor-title" tabindex="-1" class="title" {title}>{title}</h2>
  <div class="values">{@render children()}</div>
  {#if undo}<button type="button" class="btn shrink-0" onclick={undo.run}>{undo.label}</button>{/if}
  <button type="button" class="btn-icon -ml-2" aria-label={t('common.close')} title={t('common.close')} onclick={onclose}><Icon name="close" /></button>
</aside>

<style>
  .editor {
    display: flex;
    min-height: 3.5rem;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 1rem;
    border-radius: 0.875rem;
    background: var(--panel);
    padding: 0.5rem 0.5rem 0.5rem 1rem;
    animation: rise 160ms ease-out;
  }
  .title {
    overflow: hidden;
    min-width: 6rem;
    max-width: 14rem;
    flex-shrink: 0;
    font-size: var(--text-lg);
    line-height: 1.75rem;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .values {
    display: flex;
    min-width: 0;
    flex: 1 1 24rem;
    align-items: center;
    gap: 0.5rem 1rem;
  }
  /* A name on the left, what it is set to on the right. */
  .values :global(.value-of) {
    display: flex;
    min-width: 0;
    align-items: center;
    gap: 0.5rem;
  }
  .values :global(.value-of > :first-child) {
    flex-shrink: 0;
    font-size: var(--text-sm);
    font-weight: 500;
    white-space: nowrap;
  }
  /* Three taps and a hold: every value is as wide as its text needs, if there is room. */
  @container app (max-width: 72rem) {
    .editor:has(:global(.value-of:nth-child(4))) {
      column-gap: 0.5rem;
      padding-left: 0.75rem;

      .title {
        min-width: 0;
      }
      .values {
        column-gap: 0.5rem;
      }
      :global(.value-of) {
        flex: 1 1 auto;
        gap: 0.25rem;
      }
      :global(.value) {
        width: auto;
        /* As wide as Shift. Longer ones give way first. */
        min-width: 3.25rem;
        flex: 1 1 auto;
        padding-inline: 0.25rem;
      }
    }
  }
  /* Enlarged text or a zoomed window: below each other rather than cut off. */
  @container app (max-width: 50rem) {
    .values {
      order: 1;
      flex-basis: 100%;
      flex-wrap: wrap;
    }
    .title {
      max-width: none;
      flex: 1;
    }
  }
  @media (forced-colors: active) {
    .editor {
      border: 1px solid CanvasText;
    }
  }
  @keyframes rise {
    from {
      transform: translateY(0.5rem);
      opacity: 0;
    }
  }
</style>
