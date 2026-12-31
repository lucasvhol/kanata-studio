<!-- The one thing that keeps changes from working, with the way to fix it. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { runner } from '../runner.svelte';
  import { studio } from '../state.svelte';
  import { ui } from '../ui.svelte';
  import Icon from './Icon.svelte';
  import Rich from './Rich.svelte';

  let status = $derived(runner.state.status);

  /** The key that is pressed next must not be the click on this button. */
  const cancel = () => (studio.capturing = false);
</script>

<div role="status">
  {#if studio.capturing}
    <div class="banner">
      <Icon name="find" class="size-5" />
      <p class="min-w-0 flex-1 basis-80">
        <strong class="font-semibold">{t('find.hint')}</strong>
        {#if runner.active}{t('find.whileRunning')}{/if}
      </p>
      <button class="btn" data-no-capture onclick={cancel}>{t('common.cancel')}</button>
    </div>
  {:else if runner.missing}
    <div class="banner">
      <Icon name="info" class="size-5" />
      <p class="min-w-0 flex-1 basis-80"><Rich key="banner.missing" /></p>
      <button class="btn-primary" onclick={() => (ui.engineOpen = true)}>{t('banner.missingAction')}</button>
    </div>
  {:else if status.state === 'failed'}
    <div class="banner failed">
      <Icon name="alert" class="size-5 text-err" />
      <p class="min-w-0 flex-1 basis-80">{t(`banner.failed.${status.cause}`)}</p>
      <button class="btn" onclick={() => (ui.advancedOpen = 'log')}>{t('banner.details')}</button>
      <button class="btn" onclick={() => (ui.settingsOpen = true)}>{t('settings.title')}</button>
      <button class="btn-primary" disabled={runner.busy} onclick={runner.start}>{t('banner.retry')}</button>
    </div>
  {:else if status.state === 'stopped' && status.reason}
    <div class="banner">
      <Icon name="info" class="size-5" />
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
    margin: 0 1.25rem 0.75rem;
    border-radius: 0.5rem;
    background: color-mix(in oklab, var(--key-changed) 24%, var(--panel));
    padding: 0.5rem 0.625rem 0.5rem 0.875rem;
    font-size: var(--text-sm);
  }
  .failed {
    background: color-mix(in oklab, var(--err) 14%, var(--panel));
  }
  @media (forced-colors: active) {
    .banner {
      border: 1px solid CanvasText;
    }
  }
</style>
