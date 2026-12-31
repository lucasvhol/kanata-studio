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
  let code = $state<OwnCode>();
  /** Asks before text is lost that is only in this window. */
  let asking = $state(false);

  function close() {
    asking = false;
    ui.advancedOpen = null;
  }

  function leave() {
    if (!code?.isEdited()) return close();
    // The text it asks about is what is behind.
    ui.advancedOpen = 'code';
    asking = true;
  }
  const VIEWS: readonly AdvancedView[] = ['code', 'file', 'log'];
</script>

<Modal open={view !== null} title={t('advanced.title')} width="w-[56rem]" onclose={leave}>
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
  <div hidden={view !== 'code'}><OwnCode bind:this={code} onadded={close} /></div>
  {#if view === 'file'}<GeneratedFile />{:else if view === 'log'}<KanataLog />{/if}
</Modal>

<Modal open={asking} title={t('code.discardTitle')} width="w-[28rem]" onclose={() => (asking = false)}>
  <p class="text-sm">{t('code.discardBody')}</p>
  <div class="mt-5 flex flex-wrap justify-end gap-2">
    <button class="btn" onclick={close}>{t('code.discard')}</button>
    <button class="btn" data-autofocus onclick={() => (asking = false)}>{t('code.keepEditing')}</button>
  </div>
</Modal>
