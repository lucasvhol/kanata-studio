<!-- Only there while something is not saved. Its row always is, so it never lies on
     top of anything, and nothing moves when it appears. -->
<script lang="ts">
  import { saveAndApply } from '../actions';
  import { t } from '../i18n/index.svelte';
  import { studio } from '../state.svelte';

  /** Why it cannot be saved now. There is no other way to turn the button off. */
  let reason = $derived(!studio.native ? t('changes.desktopOnly') : studio.problem ? t('changes.problem') : undefined);

  let count = $derived(studio.changes === 1 ? t('changes.one') : t('changes.count', { count: studio.changes }));

  async function undo() {
    const button = document.activeElement;
    await studio.undo();
    // Taking back the last change removes the bar, and the focus with it.
    if (!studio.changes && button instanceof HTMLElement) document.querySelector<HTMLElement>('main')?.focus();
  }
</script>

<div class="row">
  {#if studio.changes}
    <div class="bar" role="group" aria-label={t('changes.label')} data-tour="changes">
      <div role="status">
        <p class="text-sm font-semibold tabular-nums">{count}</p>
        {#if reason}<p id="why-not" class="text-xs text-muted">{reason}</p>{/if}
      </div>
      <div class="flex gap-2">
        <button class="btn" disabled={!studio.canUndo} title="Ctrl+Z" onclick={undo}>{t('common.undo')}</button>
        <button
          class="btn-primary"
          disabled={!!reason}
          title={reason ?? 'Ctrl+S'}
          aria-describedby={reason && 'why-not'}
          onclick={saveAndApply}>{t('changes.save')}</button
        >
      </div>
    </div>
  {/if}
</div>

<style>
  .row {
    display: flex;
    min-height: var(--bar);
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    padding: 0 1.5rem;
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
    .bar {
      padding-block: 0.125rem;
    }
  }
  @keyframes rise {
    from {
      transform: translateY(0.5rem);
      opacity: 0;
    }
  }
</style>
