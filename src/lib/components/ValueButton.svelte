<!-- What a row is set to, drawn as a key. A click opens the picker. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { studio } from '../state.svelte';
  import { valueText } from '../summary';
  import type { Action } from '../types';

  interface Props {
    /** The id of the text that names the row. */
    labelledby: string;
    value: Action | undefined;
    /** Shown while there is no value. */
    empty?: string;
    /** What the key does anyway, so it is not drawn as a change. */
    plain?: boolean;
    /** Comes from the first layer. */
    inherited?: boolean;
    onclick: () => void;
    slot?: string;
  }

  let { labelledby, value, empty = t('panel.nothing'), plain = false, inherited = false, onclick, slot }: Props = $props();

  const id = $props.id();
  let layer = $derived(value && 'layer' in value ? value.layer : undefined);
</script>

<button
  {id}
  type="button"
  class="cap value"
  class:cap-changed={value && !plain && !inherited}
  class:cap-empty={!value || inherited}
  aria-haspopup="dialog"
  aria-labelledby="{labelledby} {id}"
  data-slot={slot}
  {onclick}
>
  {#if layer}<span class="dot" style:background={studio.layerColor(layer) ?? 'var(--border-strong)'} aria-hidden="true"></span>{/if}
  <span class="line-clamp-3 min-w-0 break-words">{value ? valueText(value, studio.project ?? undefined) : empty}</span>
</button>

<style>
  .value {
    width: 100%;
    min-height: 2.75rem;
    cursor: pointer;
    transition: background-color 120ms ease;
  }
  .value:hover {
    background: color-mix(in oklab, var(--key-top) 86%, var(--key-changed));
  }
  .value.cap-changed:hover {
    background: color-mix(in oklab, var(--key-changed) 82%, white);
  }
  .value.cap-empty:hover {
    background: var(--fill);
  }
  .dot {
    width: 0.625rem;
    height: 0.625rem;
    flex-shrink: 0;
    border-radius: 999px;
    box-shadow: 0 0 0 1.5px var(--key-top);
  }
</style>
