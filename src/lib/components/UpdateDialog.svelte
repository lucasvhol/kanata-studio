<!-- What is new, and one button to get it. -->
<script lang="ts">
  import { richParts, t } from '../i18n/index.svelte';
  import { parseNotes } from '../notes';
  import { ui } from '../ui.svelte';
  import { updates } from '../updates.svelte';
  import Modal from './Modal.svelte';
  import ProgressBar from './ProgressBar.svelte';

  let notes = $derived(parseNotes(updates.available?.notes ?? ''));
  let busy = $derived(updates.progress !== null);
  const close = () => (ui.updateOpen = false);
</script>

{#snippet rich(text: string)}
  {#each richParts(text) as p, i (i)}{#if p.bold}<b class="font-semibold">{p.text}</b>{:else}{p.text}{/if}{/each}
{/snippet}

<Modal open={ui.updateOpen} title={t('update.available', { version: updates.available?.version ?? '' })} width="w-[36rem]" onclose={close}>
  <div class="space-y-4 text-sm">
    <!-- Release notes are only written in English. -->
    <div class="space-y-2 rounded-xl border border-border-strong p-4 select-text" lang="en">
      {#each notes as n, i (i)}
        {#if n.kind === 'heading'}
          <h3 class="pt-1 font-semibold">{n.text}</h3>
        {:else if n.kind === 'item'}
          <p class="flex gap-2"><span aria-hidden="true">•</span><span>{@render rich(n.text)}</span></p>
        {:else}
          <p>{@render rich(n.text)}</p>
        {/if}
      {/each}
    </div>
    <p class="text-muted">{t('update.about')}</p>
    <div aria-live="polite">
      {#if updates.installing}
        <p>{t('update.installing')}</p>
      {:else if updates.progress !== null}
        <ProgressBar label={t('update.downloading')} percent={updates.progress} />
      {/if}
    </div>
  </div>
  {#snippet footer()}
    <button class="btn-quiet underline" onclick={updates.openPage}>{t('update.page')} <span aria-hidden="true">↗</span></button>
    <button class="btn ml-auto" onclick={close}>{busy ? t('common.close') : t('update.later')}</button>
    <button class="btn-primary" disabled={busy} onclick={() => updates.install()}>{t('update.install')}</button>
  {/snippet}
</Modal>
