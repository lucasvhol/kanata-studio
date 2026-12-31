<!-- For people who know kanata: their own code, what the app wrote for them, and
     what kanata says about it. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { runner } from '../runner.svelte';
  import { ui, type AdvancedView } from '../ui.svelte';
  import GeneratedFile from './GeneratedFile.svelte';
  import Icon from './Icon.svelte';
  import KanataLog from './KanataLog.svelte';
  import Modal from './Modal.svelte';
  import OwnCode from './OwnCode.svelte';
  import Segmented from './Segmented.svelte';

  let view = $derived(ui.advancedOpen);
  const close = () => (ui.advancedOpen = null);
  const VIEWS: readonly AdvancedView[] = ['code', 'file', 'log'];
</script>

<Modal open={view !== null} title={t('advanced.title')} width="w-[56rem]" onclose={close}>
  <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
    <Segmented
      bare
      label={t('advanced.title')}
      options={VIEWS.map((v) => ({ value: v, label: t(`advanced.${v}`) }))}
      value={view ?? 'code'}
      onchange={(v) => (ui.advancedOpen = v)}
    />
    <button class="btn" disabled={!runner.active || runner.busy} onclick={runner.restart}><Icon name="reload" />{t('advanced.restart')}</button>
  </div>
  <!-- Only hidden, so nothing written is lost by looking at the others. -->
  <div hidden={view !== 'code'}><OwnCode onclose={close} /></div>
  {#if view === 'file'}<GeneratedFile />{:else if view === 'log'}<KanataLog />{/if}
</Modal>
