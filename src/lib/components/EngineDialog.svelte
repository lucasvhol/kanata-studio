<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { runner } from '../runner.svelte';
  import { ui } from '../ui.svelte';
  import EngineSetup from './EngineSetup.svelte';
  import Modal from './Modal.svelte';

  const close = () => (ui.engineOpen = false);
</script>

{#snippet start()}
  <button
    class="btn-primary ml-auto"
    onclick={() => {
      close();
      void runner.start();
    }}>{t('runner.start')}</button
  >
{/snippet}

<Modal open={ui.engineOpen} title={t('engine.title')} onclose={close} footer={runner.found && !runner.active ? start : undefined}>
  <EngineSetup />
</Modal>
