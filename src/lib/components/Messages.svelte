<!-- What the user has to know, above the keyboard. Nothing is shown while
     everything is fine. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { runner } from '../runner.svelte';
  import { studio } from '../state.svelte';
  import { ui } from '../ui.svelte';
  import Icon from './Icon.svelte';
  import Problem from './Problem.svelte';

  let status = $derived(runner.state.status);
</script>

<!-- Always there, so that a new message is read out. -->
<div role="status" class="space-y-2 *:last:mb-4">
  {#if status.state === 'failed'}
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
  {#if studio.problem}
    <div class="banner failed"><Problem /></div>
  {/if}
</div>

<style>
  .banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 0.75rem;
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
