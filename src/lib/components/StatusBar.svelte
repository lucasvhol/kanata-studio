<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { runner } from '../runner.svelte';
  import { studio } from '../state.svelte';
  import { ui } from '../ui.svelte';
  import { updates } from '../updates.svelte';
  import Icon from './Icon.svelte';
  import LanguageSelect from './LanguageSelect.svelte';
</script>

<footer aria-label={t('status.label')} class="flex min-h-9 shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-5 py-1 text-xs">
  {#if !studio.native}
    <span class="text-muted" title={t('status.previewHint')}>{t('status.preview')}</span>
  {:else if studio.problem}
    <span class="flex min-w-0 items-center gap-1.5 text-err">
      <Icon name="alert" />
      <span class="min-w-0 break-words select-text">
        {t('status.problem', { message: studio.problem.message })}
        {#if studio.problem.line}{t('status.line', { line: studio.problem.line })}{/if}
      </span>
    </span>
  {:else}
    <span class="flex items-center gap-1.5 text-muted"><Icon name="check" class="text-ok" />{t('status.ok')}</span>
  {/if}

  <span class={studio.dirty ? 'font-semibold' : 'text-muted'}>{studio.dirty ? t('status.unsaved') : t('status.saved')}</span>

  <span class="ml-auto flex flex-wrap items-center gap-4">
    {#if updates.available}
      <button class="link font-semibold" onclick={() => (ui.updateOpen = true)}>{t('update.available', { version: updates.available.version })}</button>
    {/if}
    {#if ui.advanced}
      <button class="link" onclick={() => (ui.codeOpen = true)}>{t('code.title')}</button>
      <label class="flex cursor-pointer items-center gap-1.5 text-muted">
        <input type="checkbox" bind:checked={runner.showLogs} />
        {t('status.log')}
      </label>
      <label class="flex cursor-pointer items-center gap-1.5 text-muted">
        <input type="checkbox" bind:checked={studio.showKbd} />
        {t('status.kbd')}
      </label>
    {/if}
    <label class="flex cursor-pointer items-center gap-1.5 text-muted">
      <input
        type="checkbox"
        checked={ui.advanced}
        onchange={(e) => ui.setMode(e.currentTarget.checked ? 'advanced' : 'simple')}
      />
      {t('settings.advanced')}
    </label>
    <LanguageSelect />
  </span>
</footer>
