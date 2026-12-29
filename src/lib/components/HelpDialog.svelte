<script lang="ts">
  import { resetAll } from '../actions';
  import { t } from '../i18n/index.svelte';
  import { ui } from '../ui.svelte';
  import Modal from './Modal.svelte';
  import Rich from './Rich.svelte';

  const close = () => (ui.helpOpen = false);

  const WORDS = [
    ['help.word.kanata', 'help.word.kanataBody'],
    ['help.word.layer', 'help.word.layerBody'],
    ['help.word.tapHold', 'help.word.tapHoldBody'],
    ['help.word.combo', 'help.word.comboBody'],
  ] as const;

  let shortcuts = $derived([
    { keys: ['Ctrl+S'], does: t('help.key.save') },
    { keys: ['Ctrl+Z', 'Ctrl+Y'], does: `${t('common.undo')}, ${t('common.redo')}` },
    { keys: [t('help.key.arrows')], does: t('help.key.move') },
    { keys: ['Enter'], does: t('help.key.select') },
    { keys: ['Ctrl++', 'Ctrl+-', 'Ctrl+0'], does: t('help.key.textSize') },
  ]);
</script>

<Modal open={ui.helpOpen} title={t('help.title')} width="w-[48rem]" onclose={close}>
  <div class="space-y-6 text-sm leading-relaxed">
    <section class="rounded-xl border-2 border-accent p-4">
      <h3 class="mb-1 text-base font-semibold">{t('help.stuckTitle')}</h3>
      <p><Rich key="help.stuckStop" /></p>
      <p class="mt-1"><Rich key="help.stuckUndo" /></p>
      <button
        class="btn mt-3"
        onclick={() => {
          close();
          void resetAll();
        }}>{t('help.reset')}</button
      >
    </section>

    <section>
      <h3 class="mb-2 text-base font-semibold">{t('help.wordsTitle')}</h3>
      <dl class="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2">
        {#each WORDS as [word, body] (word)}
          <dt class="font-semibold">{t(word)}</dt>
          <dd class="text-muted">{t(body)}</dd>
        {/each}
      </dl>
    </section>

    <section>
      <h3 class="mb-2 text-base font-semibold">{t('help.keysTitle')}</h3>
      <dl class="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2">
        {#each shortcuts as s (s.does)}
          <dt class="flex flex-wrap gap-1.5">
            {#each s.keys as k (k)}<kbd class="rounded-md border border-border-strong bg-panel-2 px-1.5 font-sans">{k}</kbd>{/each}
          </dt>
          <dd class="text-muted">{s.does}</dd>
        {/each}
      </dl>
    </section>
  </div>
  {#snippet footer()}
    <button
      class="btn"
      onclick={() => {
        close();
        ui.exploreOpen = true;
      }}>{t('explore.title')}</button
    >
    <button
      class="btn"
      onclick={() => {
        close();
        ui.setupOpen = true;
      }}>{t('help.setup')}</button
    >
    <button
      class="btn"
      onclick={() => {
        close();
        ui.tourOpen = true;
      }}>{t('help.tour')}</button
    >
    <button class="btn-primary ml-auto" onclick={close}>{t('common.close')}</button>
  {/snippet}
</Modal>
