<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { runner } from '../runner.svelte';
  import { ui } from '../ui.svelte';
  import Icon from './Icon.svelte';

  let status = $derived(runner.state.status);

  let label = $derived.by(() => {
    switch (status.state) {
      case 'stopped':
        return runner.frontApp?.paused ? t('runner.offIn', { name: runner.frontApp.name }) : t('runner.stopped');
      case 'starting':
        return runner.state.mode === 'external' ? t('runner.waiting') : t('runner.starting');
      case 'running':
        return runner.state.tcpConnected ? t('runner.running') : t('runner.connecting');
      case 'restarting':
        return t('runner.restarting');
      case 'failed':
        return t('runner.failed');
    }
  });

  let tone = $derived(
    status.state === 'running' && runner.state.tcpConnected
      ? 'bg-ok'
      : status.state === 'failed'
        ? 'bg-err'
        : status.state === 'stopped'
          ? 'bg-muted'
          : 'bg-accent animate-pulse',
  );
</script>

<div class="flex flex-wrap items-center gap-x-1">
  <div class="flex min-h-9 items-center gap-2 px-1.5 text-sm" role="status">
    <span class="size-2.5 shrink-0 rounded-full {tone}" aria-hidden="true"></span>
    <span><span class="font-medium">kanata</span> <span class="text-muted">{label}</span></span>
    {#if ui.advanced && runner.state.activeLayer}
      <span class="text-xs text-muted">{t('runner.onLayer', { layer: runner.state.activeLayer })}</span>
    {/if}
  </div>

  <button
    class="btn"
    disabled={runner.busy}
    aria-label={runner.active ? t('runner.stop') : t('runner.start')}
    title={runner.active ? t('runner.stop') : t('runner.start')}
    onclick={() => (runner.missing ? (ui.engineOpen = true) : runner.toggle())}
  >
    <Icon name={runner.active ? 'stop' : 'start'} class={runner.active ? '' : 'text-ok'} />
    {runner.active ? t('runner.stopShort') : t('runner.startShort')}
  </button>

  {#if ui.advanced}
    <button
      class="btn-icon"
      disabled={!runner.state.tcpConnected || runner.busy}
      title={t('runner.reload')}
      aria-label={t('runner.reload')}
      onclick={runner.reload}><Icon name="reload" /></button
    >
  {/if}
</div>
