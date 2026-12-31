<!-- Only there while something is not saved. It has a row of its own, so it
     never lies on top of the keyboard or the key settings. -->
<script lang="ts">
  import { saveAndApply } from '../actions';
  import { t } from '../i18n/index.svelte';
  import { studio } from '../state.svelte';
  import { ui } from '../ui.svelte';

  // The row is gone with the last change, and with it the last measurement.
  $effect(() => {
    if (!studio.changes) ui.barHeight = 0;
  });

  let count = $derived(studio.changes === 1 ? t('changes.one') : t('changes.count', { count: studio.changes }));

  async function undo() {
    const button = document.activeElement;
    await studio.undo();
    // Taking back the last change removes the bar, and the focus with it.
    if (!studio.changes && button instanceof HTMLElement) document.querySelector<HTMLElement>('main')?.focus();
  }
</script>

{#if studio.changes}
  <div class="row" bind:offsetHeight={ui.barHeight}>
    <div class="bar" role="group" aria-label={t('changes.label')} data-tour="changes">
      <p class="text-sm font-semibold tabular-nums" role="status">{count}</p>
      <div class="flex gap-2">
        <button class="btn" disabled={!studio.canUndo} title="Ctrl+Z" onclick={undo}>{t('common.undo')}</button>
        <button
          class="btn-primary"
          disabled={!studio.native || !!studio.problem}
          title={studio.native ? 'Ctrl+S' : t('changes.desktopOnly')}
          onclick={saveAndApply}>{t('changes.save')}</button
        >
      </div>
    </div>
  </div>
{/if}

<style>
  .row {
    display: flex;
    flex-shrink: 0;
    justify-content: center;
    padding: 0.5rem 1.5rem 1rem;
  }
  .bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem 1.5rem;
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    background: var(--panel);
    padding: 0.5rem 0.5rem 0.5rem 1rem;
    box-shadow: var(--lift);
    animation: rise 160ms ease-out;
  }
  /* Very low, for example at 200% zoom. */
  @media (max-height: 30rem) {
    .row {
      padding-block: 0 0.25rem;
    }
    .bar {
      padding-block: 0.25rem;
    }
  }
  @keyframes rise {
    from {
      transform: translateY(0.5rem);
      opacity: 0;
    }
  }
</style>
