<!-- Asks when quitting from the tray would lose something. -->
<script lang="ts">
  import { backend } from '../api';
  import { t } from '../i18n/index.svelte';
  import { ui } from '../ui.svelte';
  import Modal from './Modal.svelte';

  let risk = $derived(ui.quitAsked);

  function stay() {
    // The text it asked about can be behind another part of that window.
    if (risk?.text && ui.advancedOpen) ui.advancedOpen = 'code';
    ui.quitAsked = null;
  }

  async function quit() {
    try {
      await backend.quit();
    } catch (e) {
      ui.quitAsked = null;
      ui.fail(e);
    }
  }
</script>

<Modal open={risk !== null} title={t('quit.title')} width="w-[28rem]" onclose={stay}>
  <div class="space-y-2 text-sm">
    {#if risk?.text}<p>{t('code.discardBody')}</p>{/if}
    {#if risk?.changes}<p>{t('quit.changes')}</p>{/if}
  </div>
  <div class="mt-5 flex flex-wrap justify-end gap-2">
    <button class="btn" onclick={quit}>{t('quit.anyway')}</button>
    <button class="btn" data-autofocus onclick={stay}>{t('code.keepEditing')}</button>
  </div>
</Modal>
