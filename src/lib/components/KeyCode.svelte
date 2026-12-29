<!-- The kanata code of the selected key, to read, learn from and change. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { parseAction, renderAction } from '../kbd';
  import { studio } from '../state.svelte';

  let current = $derived(studio.selectedAction ? renderAction(studio.selectedAction) : '');
  let text = $state('');
  $effect(() => {
    text = current;
  });
</script>

<div class="space-y-2 border-t border-border pt-4 text-sm">
  <label class="block">
    <span class="font-medium">{t('panel.custom')}</span>
    <textarea class="field mt-1 h-20 w-full font-mono text-xs" placeholder="(macro a b c)" aria-describedby="code-help" bind:value={text}></textarea>
    <span id="code-help" class="block text-xs text-muted">{t('panel.customHint')}</span>
  </label>
  <button class="btn" disabled={!text.trim() || text.trim() === current} onclick={() => studio.setAction(parseAction(text))}>{t('panel.customUse')}</button>
  {#if studio.problem}
    <p class="rounded-lg border-2 border-err p-2.5 break-words whitespace-pre-line select-text" role="alert"
      >{t('status.problem', { message: studio.problem.help ?? studio.problem.message })}</p
    >
  {/if}
</div>
