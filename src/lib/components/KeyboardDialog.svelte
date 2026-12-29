<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { ui } from '../ui.svelte';
  import KeyboardChooser from './KeyboardChooser.svelte';
  import Modal from './Modal.svelte';
</script>

<Modal open={ui.keyboardOpen} title={t('keyboard.dialogTitle')} width="w-[58rem]" onclose={() => (ui.keyboardOpen = false)}>
  <p class="mb-4 text-sm text-muted">{t('keyboard.dialogHint')}</p>
  <KeyboardChooser />
  {#snippet footer()}
    <button class="btn-primary ml-auto" onclick={() => (ui.keyboardOpen = false)}>{t('common.done')}</button>
  {/snippet}
</Modal>
