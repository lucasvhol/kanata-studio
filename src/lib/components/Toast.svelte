<!-- Short message with an optional next step. Good news leaves on its own. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { ui } from '../ui.svelte';

  /** Only the one in the main window counts down. */
  let { timed = false }: { timed?: boolean } = $props();

  let toast = $derived(ui.toast);
  /** Nobody loses a message they are reading or tabbing to. */
  let held = $state(false);

  $effect(() => {
    if (!timed || !toast || toast.tone === 'error' || held) return;
    const id = setTimeout(() => ui.dismiss(), toast.action ? 15_000 : 7_000);
    return () => clearTimeout(id);
  });

  /** Close it, then do what its button offered, if that was pressed. */
  function close(run?: () => unknown) {
    held = false;
    ui.dismiss();
    void run?.();
  }
</script>

<!-- Always present, because screen readers only watch regions that exist. -->
<div class="pointer-events-none fixed inset-x-0 bottom-14 z-30 flex justify-center px-4" role={toast?.tone === 'error' ? 'alert' : 'status'}>
  {#if toast}
    {#key toast.id}
      <div
        class="toast pointer-events-auto flex max-w-2xl items-center gap-3 rounded-xl border-2 bg-panel py-2.5 pr-2 pl-4 text-sm text-fg shadow-2xl {toast.tone ===
        'error'
          ? 'border-err'
          : 'border-ok'}"
        role="presentation"
        onpointerenter={() => (held = true)}
        onpointerleave={() => (held = false)}
        onfocusin={() => (held = true)}
        onfocusout={() => (held = false)}
      >
        <span class="font-bold {toast.tone === 'error' ? 'text-err' : 'text-ok'}" aria-hidden="true">{toast.tone === 'error' ? '!' : '✓'}</span>
        <span class="min-w-0 break-words select-text">{toast.text}</span>
        {#if toast.action}
          <button class="min-h-8 shrink-0 rounded-lg bg-accent px-3 font-semibold text-accent-fg" onclick={() => close(toast.action?.run)}
            >{toast.action.label}</button
          >
        {/if}
        <button
          class="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-panel-2 hover:text-fg"
          aria-label={t('common.close')}
          onclick={() => close()}><span aria-hidden="true">✕</span></button
        >
      </div>
    {/key}
  {/if}
</div>

<style>
  .toast {
    animation: rise 160ms ease-out;
  }
  @keyframes rise {
    from {
      transform: translateY(8px);
      opacity: 0;
    }
  }
</style>
