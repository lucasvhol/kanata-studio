<!-- The one thing that keeps changes from working, with the way to fix it. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { runner } from '../runner.svelte';
  import { studio } from '../state.svelte';
  import { ui } from '../ui.svelte';
  import Rich from './Rich.svelte';

  let status = $derived(runner.state.status);

  function details() {
    ui.setMode('advanced');
    runner.showLogs = true;
  }
</script>

{#snippet bar(tone: 'err' | 'accent')}
  <span class="grid size-6 shrink-0 place-items-center rounded-full text-sm font-bold text-accent-fg {tone === 'err' ? 'bg-err' : 'bg-accent'}" aria-hidden="true"
    >{tone === 'err' ? '!' : 'i'}</span
  >
{/snippet}

<div role="status">
  {#if studio.capturing}
    {#if runner.active}
      <div class="banner border-accent">{@render bar('accent')}<p class="min-w-0 flex-1">{t('header.findWhileRunning')}</p></div>
    {/if}
  {:else if runner.missing}
    <div class="banner border-accent">
      {@render bar('accent')}
      <p class="min-w-0 flex-1 basis-80"><Rich key="banner.missing" /></p>
      <button class="btn-primary" onclick={() => (ui.engineOpen = true)}>{t('banner.missingAction')}</button>
    </div>
  {:else if status.state === 'failed'}
    <div class="banner border-err">
      {@render bar('err')}
      <p class="min-w-0 flex-1 basis-80">{t(`banner.failed.${status.cause}`)}</p>
      <button class="btn" onclick={details}>{t('banner.details')}</button>
      <button class="btn" onclick={() => (ui.settingsOpen = true)}>{t('header.settings')}</button>
      <button class="btn-primary" disabled={runner.busy} onclick={runner.start}>{t('banner.retry')}</button>
    </div>
  {:else if status.state === 'stopped' && status.reason}
    <div class="banner border-accent">
      {@render bar('accent')}
      <p class="min-w-0 flex-1 basis-80">{t('banner.closed')}</p>
      <button class="btn-primary" disabled={runner.busy} onclick={runner.start}>{t('runner.start')}</button>
    </div>
  {/if}
</div>

<style>
  .banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 0.75rem;
    border-bottom-width: 2px;
    background: var(--panel);
    padding: 0.6rem 1.25rem;
    font-size: var(--text-sm);
  }
</style>
