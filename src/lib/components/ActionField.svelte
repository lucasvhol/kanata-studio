<!-- A slot for what something should do. Opens the key picker. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { picker } from '../picker.svelte';
  import { studio } from '../state.svelte';
  import { actionPhrase } from '../summary';
  import type { Action } from '../types';

  interface Props {
    label: string;
    value: Action | undefined;
    /** Undefined when an optional slot is emptied. */
    onchange: (action: Action | undefined) => void;
    /** Title of the picker. The label if left out. */
    title?: string;
    layers?: boolean;
    optional?: boolean;
    /** Draws attention to the slot to fill in next. */
    needed?: boolean;
  }

  let { label, value, onchange, title = label, layers = false, optional = false, needed = false }: Props = $props();
</script>

<div class="relative">
  <button
    type="button"
    class="flex h-full w-full cursor-pointer flex-col items-start rounded-xl border-2 p-3 text-left hover:border-accent {needed
      ? 'border-accent'
      : 'border-border-strong'}"
    onclick={() => picker.show(title, onchange, { mods: true, layers, value })}
  >
    <span class="text-xs text-muted">{label}</span>
    <span class="text-base font-semibold break-words {value ? '' : 'text-muted'}"
      >{value ? actionPhrase(value, studio.project ?? undefined) : t('field.choose')}</span
    >
    <span class="mt-auto pt-1 text-sm text-accent underline">{value ? t('common.change') : t('panel.chooseKey')}</span>
  </button>
  {#if optional && value}
    <button
      type="button"
      class="absolute top-1.5 right-1.5 grid size-8 place-items-center rounded-lg text-muted hover:bg-panel-2 hover:text-fg"
      aria-label={t('field.clear', { name: label })}
      onclick={() => onchange(undefined)}><span aria-hidden="true">✕</span></button
    >
  {/if}
</div>
