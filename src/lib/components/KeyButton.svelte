<!-- A key or mouse button outside the keyboard picture, with the same cues and
     the same places for text as the keys in it. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { keyLabel } from '../keys';
  import type { KeySummary } from '../summary';
  import Icon from './Icon.svelte';

  interface Props {
    name: string;
    summary: KeySummary;
    selected: boolean;
    pressed?: boolean;
    /** `byKeyboard` when it was activated with Enter or Space. */
    onclick: (byKeyboard: boolean) => void;
  }

  let { name, summary, selected, pressed = false, onclick }: Props = $props();

  let normal = $derived(summary.kind === 'default');
</script>

<button
  class="cap key"
  class:cap-changed={!normal && !summary.inherited}
  class:inherited={summary.inherited}
  class:selected
  class:pressed
  data-key={name}
  aria-pressed={selected}
  title={normal ? undefined : summary.phrase}
  onclick={(e) => onclick(e.detail === 0)}
>
  {#if summary.main === undefined}
    <span class="new own">{keyLabel(name)}</span>
  {:else}
    <span class="old">{keyLabel(name)}</span>
    <span class="new">{#if summary.icon}<Icon name={summary.icon} class="mx-auto size-5" /><span class="sr-only">{summary.main}</span>{:else}{summary.main}{/if}</span>
  {/if}
  {#if summary.dot}<span class="dot" style:background={summary.dot}></span>{:else if summary.corner}<span class="corner">{summary.corner}</span>{/if}
  <span class="sr-only">{normal ? t('mouse.normal') : summary.phrase}</span>
</button>

<style>
  .key {
    position: relative;
    display: grid;
    min-width: 6rem;
    min-height: 3.5rem;
    /* The action is in the middle, whatever is in the corner. */
    grid-template-columns: minmax(0, 1fr) minmax(0, auto) minmax(0, 1fr);
    align-content: center;
    align-items: baseline;
    gap: 0 0.25rem;
    padding: 0.125rem 0.5rem;
    line-height: 1.25;
    cursor: pointer;
    transition:
      background-color 90ms ease,
      transform 70ms ease;
  }
  .old {
    overflow: hidden;
    max-width: 100%;
    grid-column: 1 / -1;
    justify-self: start;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--text-xs);
    font-weight: 500;
  }
  .new {
    overflow: hidden;
    max-width: 100%;
    grid-column: 2;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* Nothing above it, so there is room for a second line. */
  .own {
    white-space: normal;
  }
  .corner {
    overflow: hidden;
    grid-column: 3;
    justify-self: end;
    font-size: var(--text-xs);
    font-weight: 500;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .dot {
    width: 0.625rem;
    height: 0.625rem;
    grid-column: 3;
    align-self: center;
    justify-self: end;
    border-radius: 999px;
    box-shadow: 0 0 0 1.5px var(--key-top);
  }
  .key:hover {
    background: color-mix(in oklab, var(--key-top) 91%, var(--ink));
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
    border-bottom-width: 2px;
    transform: translateY(3px);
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
