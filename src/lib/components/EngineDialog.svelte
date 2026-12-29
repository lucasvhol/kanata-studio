<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { runner } from '../runner.svelte';
  import { ui } from '../ui.svelte';
  import EngineSetup from './EngineSetup.svelte';
  import Modal from './Modal.svelte';

  const close = () => (ui.engineOpen = false);
</script>

<Modal open={ui.engineOpen} title={t('engine.title')} onclose={close}>
  <EngineSetup />
  {#snippet footer()}
    {#if runner.found && !runner.active}
      <button class="btn ml-auto" onclick={close}>{t('common.close')}</button>
      <button
        class="btn-primary"
        onclick={() => {
          close();
          void runner.start();
        }}>{t('runner.start')}</button
      >
    {:else}
      <button class="btn ml-auto" onclick={close}>{t('common.close')}</button>
    {/if}
  {/snippet}
</Modal>
