<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { runner } from '../runner.svelte';
  import { studio } from '../state.svelte';
  import { ui } from '../ui.svelte';
  import { updates } from '../updates.svelte';
</script>

<footer aria-label={t('status.label')} class="flex min-h-10 shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t border-border bg-panel px-4 py-1.5 text-xs">
  {#if !studio.native}
    <span class="rounded bg-panel-2 px-1.5 py-0.5 text-muted" title={t('status.previewHint')}>{t('status.preview')}</span>
  {:else if studio.problem}
    <span class="flex min-w-0 items-center gap-1.5 text-err">
      <span class="size-2 shrink-0 rounded-full bg-err" aria-hidden="true"></span>
      <span class="min-w-0 break-words select-text">
        {t('status.problem', { message: studio.problem.message })}
        {#if studio.problem.line}{t('status.line', { line: studio.problem.line })}{/if}
      </span>
    </span>
  {:else}
    <span class="flex items-center gap-1.5 text-ok"><span class="size-2 rounded-full bg-ok" aria-hidden="true"></span>{t('status.ok')}</span>
  {/if}

  <span class={studio.dirty ? 'font-semibold text-accent' : 'text-muted'}>{studio.dirty ? t('status.unsaved') : t('status.saved')}</span>

  <span class="ml-auto flex flex-wrap items-center gap-4">
    {#if updates.available}
      <button class="font-semibold text-accent underline" onclick={() => (ui.updateOpen = true)}>{t('update.available', { version: updates.available.version })}</button>
    {/if}
    {#if ui.advanced}
      <button class="text-accent underline" onclick={() => (ui.codeOpen = true)}>{t('code.title')}</button>
      <label class="flex cursor-pointer items-center gap-1.5 text-muted">
        <input type="checkbox" class="accent-[var(--accent)]" bind:checked={runner.showLogs} />
        {t('status.log')}
      </label>
      <label class="flex cursor-pointer items-center gap-1.5 text-muted">
        <input type="checkbox" class="accent-[var(--accent)]" bind:checked={studio.showKbd} />
        {t('status.kbd')}
      </label>
    {/if}
    <label class="flex cursor-pointer items-center gap-1.5 text-muted">
      <input
        type="checkbox"
        class="accent-[var(--accent)]"
        checked={ui.advanced}
        onchange={(e) => ui.setMode(e.currentTarget.checked ? 'advanced' : 'simple')}
      />
      {t('settings.advanced')}
    </label>
  </span>
</footer>
