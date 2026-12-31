<!-- What kanata is doing, and the one thing to do about it: set it up, start it
     or stop it. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { runner } from '../runner.svelte';
  import { ui } from '../ui.svelte';

  let status = $derived(runner.state.status);

  let label = $derived.by(() => {
    if (runner.missing) return t('banner.missingAction');
    if (status.state === 'starting' || status.state === 'restarting') return t('runner.starting');
    return status.state === 'running' ? t('runner.on') : t('runner.off');
  });

  /** The same with everything the short word leaves out. */
  let detail = $derived.by(() => {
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

  let action = $derived(runner.active ? t('runner.stop') : t('runner.start'));
</script>

<div class="flex" data-tour="runner">
  {#if runner.missing}
    <button class="btn-primary" onclick={() => (ui.engineOpen = true)}>{label}</button>
  {:else}
    <!-- Starts with the visible word, so it can be spoken to press the button. -->
    <button class="btn min-w-20" disabled={runner.busy} aria-label="{label}. {action}" title={action} onclick={runner.toggle}>
      <span class="dot" class:on={status.state === 'running'} class:wait={status.state === 'starting' || status.state === 'restarting'} aria-hidden="true"
      ></span>{label}
    </button>
  {/if}
  <span class="sr-only" role="status">kanata: {detail}</span>
</div>

<style>
  /* Empty while it is off, so the colour is not the only difference. */
  .dot {
    width: 0.625rem;
    height: 0.625rem;
    flex-shrink: 0;
    border: 1.5px solid var(--muted);
    border-radius: 999px;
  }
  .on {
    border-color: var(--ok);
    background: var(--ok);
  }
  .wait {
    border-color: var(--ink);
    animation: wait 1.2s ease-in-out infinite alternate;
  }
  @keyframes wait {
    to {
      opacity: 0.25;
    }
  }
  @media (forced-colors: active) {
    .on {
      forced-color-adjust: none;
    }
  }
</style>
