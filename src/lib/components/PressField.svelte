<!-- A slot for what something should do: shown as a key, chosen by pressing one. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { MOD_LABEL } from '../keys';
  import { listener } from '../listener.svelte';
  import { studio } from '../state.svelte';
  import { actionPhrase } from '../summary';
  import type { Action } from '../types';
  import Icon from './Icon.svelte';
  import PressButtons from './PressButtons.svelte';

  interface Props {
    label: string;
    value: Action | undefined;
    /** Undefined when an optional slot is emptied. */
    onchange: (action: Action | undefined) => void;
    /** Title of the list. The label if left out. */
    title?: string;
    /** The key that is changed, to show both side by side. */
    from?: string;
    /** Shown while there is no value. */
    empty?: string;
    layers?: boolean;
    optional?: boolean;
    /** The value is what the key does anyway, so it is not drawn as a change. */
    plain?: boolean;
    /** Draws attention to the slot to fill in next. */
    needed?: boolean;
  }

  let { label, value, onchange, title = label, from, empty = t('field.choose'), layers = false, optional = false, plain = false, needed = false }: Props = $props();

  const id = $props.id();
  let listening = $derived(listener.isFor(id));
</script>

<div class="space-y-3 rounded-lg bg-panel-2 p-3">
  <!-- A row like in the system settings, name left and value right. With the key
       in front of its value, the two need a line of their own. -->
  <div class={from ? 'space-y-1.5' : 'flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5'}>
    <p class="text-sm font-medium">{label}</p>
    <div class="flex min-w-0 flex-wrap items-center gap-2" class:text-base={!!from}>
      {#if from}
        <span class="cap">{from}</span>
        <Icon name="to" class="text-muted" />
      {/if}
      {#if listening}
        {#each listener.mods as m (m)}<span class="cap cap-changed">{MOD_LABEL[m]}</span>{/each}
        <span class="cap cap-empty waiting" aria-hidden="true">…</span>
      {:else if value}
        <span class="cap break-words" class:cap-changed={!plain}>{actionPhrase(value, studio.project ?? undefined)}</span>
        {#if optional}
          <button type="button" class="btn-icon" aria-label={t('field.clear', { name: label })} onclick={() => onchange(undefined)}
            ><Icon name="close" /></button
          >
        {/if}
      {:else}
        <span class="cap cap-empty">{empty}</span>
      {/if}
    </div>
  </div>
  <PressButtons {id} {title} {layers} {value} strong={needed} onpick={onchange} />
</div>

<style>
  .waiting {
    border-color: var(--ink);
    color: var(--fg);
    animation: wait 1.2s ease-in-out infinite alternate;
  }
  @keyframes wait {
    from {
      opacity: 0.45;
    }
  }
</style>
