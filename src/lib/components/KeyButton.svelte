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
    <span class="new">{#if summary.icon}<Icon name={summary.icon} class="mx-auto -my-0.5 block size-5" /><span class="sr-only">{summary.main}</span>{:else}{summary.main}{/if}</span>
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
    /* The action is in the middle, whatever is in the corners. */
    grid-template: minmax(0, 1fr) auto minmax(0, 1fr) / minmax(0, 1fr);
    gap: 0;
    padding: 0 0.5rem;
    line-height: 1.2;
    cursor: pointer;
    transition:
      background-color 90ms ease,
      transform 70ms ease;
  }
  .old {
    overflow: hidden;
    max-width: 100%;
    grid-row: 1;
    justify-self: start;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--text-xs);
    font-weight: 500;
  }
  .new {
    overflow: hidden;
    max-width: 100%;
    grid-row: 2;
    justify-self: center;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* Nothing above it, so there is room for a second line. */
  .own {
    white-space: normal;
  }
  .corner {
    overflow: hidden;
    max-width: 100%;
    grid-row: 3;
    align-self: end;
    justify-self: end;
    font-size: var(--text-xs);
    font-weight: 500;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .dot {
    width: 0.625rem;
    height: 0.625rem;
    grid-row: 3;
    align-self: end;
    justify-self: end;
    margin-bottom: 0.125rem;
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
