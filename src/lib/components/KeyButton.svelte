<!-- A key or mouse button outside the keyboard picture, with what it does now. -->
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
    /** Colour of the layer it opens. */
    accent?: string | undefined;
    onclick: () => void;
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
  {onclick}
>
  <span class={changed ? 'font-medium' : ''}>{keyLabel(name)}</span>
  {#if summary.kind === 'default'}
    <span class="sr-only">{t('mouse.normal')}</span>
  {:else}
    <Icon name="to" class="size-3.5" />
    <span>{summary.phrase}</span>
  {/if}
</button>

<style>
  .key {
    cursor: pointer;
    transition: background-color 90ms ease;
  }
  .key:not(.cap-changed) {
    font-weight: 500;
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
