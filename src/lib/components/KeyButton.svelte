<!-- A key or mouse button outside the keyboard picture. Like the keys in it, a
     changed one has its own name in the corner and what it does now below. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { keyLabel } from '../keys';
  import type { KeySummary } from '../summary';

  interface Props {
    name: string;
    summary: KeySummary;
    selected: boolean;
    pressed?: boolean;
    /** Colour of the layer it opens. */
    accent?: string | undefined;
    /** `byKeyboard` when it was activated with Enter or Space. */
    onclick: (byKeyboard: boolean) => void;
  }

  let { name, summary, selected, pressed = false, accent, onclick }: Props = $props();

  let changed = $derived(summary.kind !== 'default' && !summary.inherited);
</script>

<button
  class="cap key"
  class:cap-changed={changed}
  class:inherited={summary.inherited}
  class:selected
  class:pressed
  style:border-color={changed ? accent : undefined}
  data-key={name}
  aria-pressed={selected}
  onclick={(e) => onclick(e.detail === 0)}
>
  {#if summary.kind === 'default'}
    <span>{keyLabel(name)}</span><span class="sr-only">{t('mouse.normal')}</span>
  {:else}
    <span class="old">{keyLabel(name)}</span><span class="new">{summary.phrase}</span>
  {/if}
</button>

<style>
  .key {
    position: relative;
    display: flex;
    min-width: 6rem;
    min-height: 3.25rem;
    flex-direction: column;
    gap: 0;
    padding: 0.125rem 0.5rem;
    line-height: 1.2;
    cursor: pointer;
    transition: background-color 90ms ease;
  }
  .old {
    align-self: flex-start;
    font-size: var(--text-xs);
    font-weight: 500;
  }
  .new {
    display: -webkit-box;
    overflow: hidden;
    line-clamp: 2;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }
  .key:hover {
    background: color-mix(in oklab, var(--key-top) 86%, var(--key-changed));
  }
  .cap-changed:hover {
    background: color-mix(in oklab, var(--key-changed) 82%, white);
  }
  .inherited {
    border-style: dashed;
    border-width: 1.5px;
    border-color: var(--key-transparent);
    background: none;
    color: var(--key-legend);
  }
  .key.pressed {
    background: var(--key-pressed);
    color: var(--key-changed-label);
  }
  .key.selected {
    outline: 2px solid var(--key-selected);
    outline-offset: 2px;
  }
  .key:focus-visible {
    outline: 2px dashed var(--key-selected);
    outline-offset: 2px;
  }
</style>
