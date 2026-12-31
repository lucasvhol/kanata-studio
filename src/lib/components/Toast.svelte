<!-- Short message with an optional next step. Good news leaves on its own. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { studio } from '../state.svelte';
  import { ui } from '../ui.svelte';
  import Icon from './Icon.svelte';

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
<div
  class="pointer-events-none fixed inset-x-0 z-30 flex justify-center px-4"
  style:bottom={timed && studio.changes ? 'var(--bar)' : '1rem'}
  role={toast?.tone === 'error' ? 'alert' : 'status'}
>
  {#if toast}
    {#key toast.id}
      <div
        class="toast pointer-events-auto flex max-w-2xl items-center gap-3 rounded-lg border border-border bg-panel py-2 pr-2 pl-4 text-sm text-fg shadow-(--lift)"
        role="presentation"
        onpointerenter={() => (held = true)}
        onpointerleave={() => (held = false)}
        onfocusin={() => (held = true)}
        onfocusout={() => (held = false)}
      >
        <Icon name={toast.tone === 'error' ? 'alert' : 'check'} class="size-5 {toast.tone === 'error' ? 'text-err' : 'text-ok'}" />
        <span class="min-w-0 break-words select-text">{toast.text}</span>
        {#if toast.action}
          <button class="btn-primary shrink-0" onclick={() => close(toast.action?.run)}
            >{toast.action.label}</button
          >
        {/if}
        <button class="btn-icon" aria-label={t('common.close')} title={t('common.close')} onclick={() => close()}><Icon name="close" /></button>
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
