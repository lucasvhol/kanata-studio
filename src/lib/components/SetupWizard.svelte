<!-- First start: language, keyboard, kanata, a first change. All optional. -->
<script lang="ts">
  import { tick } from 'svelte';

  import { i18n, LOCALES, t, type MessageKey } from '../i18n/index.svelte';
  import { runner } from '../runner.svelte';
  import { TEXT_SIZES, ui } from '../ui.svelte';
  import { updates } from '../updates.svelte';
  import EngineSetup from './EngineSetup.svelte';
  import IdeaList from './IdeaList.svelte';
  import KeyboardChooser from './KeyboardChooser.svelte';
  import Modal from './Modal.svelte';
  import Rich from './Rich.svelte';
  import Segmented from './Segmented.svelte';
  import UpdateToggle from './UpdateToggle.svelte';

  const STEPS: readonly { id: 'welcome' | 'keyboard' | 'engine' | 'ideas' | 'ready'; title: MessageKey }[] = [
    { id: 'welcome', title: 'setup.title' },
    { id: 'keyboard', title: 'keyboard.dialogTitle' },
    { id: 'engine', title: 'setup.engineTitle' },
    { id: 'ideas', title: 'setup.ideasTitle' },
    { id: 'ready', title: 'setup.readyTitle' },
  ];

  let index = $state(0);
  let body = $state<HTMLElement>();
  let step = $derived(STEPS[index]!);
  let last = $derived(index === STEPS.length - 1);

  $effect(() => {
    if (ui.setupOpen) index = 0;
  });

  async function go(to: number) {
    index = to;
    await tick();
    // Start reading at the new step's title, and at its top.
    const dialog = body?.closest('dialog');
    dialog?.querySelector('h2')?.focus();
    body?.parentElement?.scrollTo({ top: 0 });
  }

  function finish(tour: boolean) {
    ui.finishSetup();
    if (tour) ui.tourOpen = true;
  }

  function skip() {
    if (!ui.setupOpen) return; // already closed by a button
    ui.finishSetup();
    ui.notify(t('setup.skipped'));
  }
</script>

<Modal open={ui.setupOpen} title={t(step.title)} width="w-[50rem]" onclose={skip}>
  {#snippet header()}
    <span class="text-sm text-muted">{t('setup.progress', { step: index + 1, total: STEPS.length })}</span>
  {/snippet}

  <div bind:this={body} class="min-h-72">
    {#if step.id === 'welcome'}
      <p class="mb-6 text-base leading-relaxed">{t('setup.intro')}</p>
      <div class="space-y-5">
        <Segmented
          label={t('setup.languageLegend')}
          options={LOCALES.map((l) => ({ value: l.id, label: l.name }))}
          value={i18n.locale}
          onchange={(l) => i18n.set(l)}
        />
        <Segmented
          label={t('setup.textSize')}
          options={TEXT_SIZES.map((s) => ({ value: s, label: `${s} %` }))}
          value={ui.textSize}
          onchange={(s) => ui.setTextSize(s)}
        />
      </div>
    {:else if step.id === 'keyboard'}
      <p class="mb-4 text-sm text-muted">{t('keyboard.dialogHint')}</p>
      <KeyboardChooser />
    {:else if step.id === 'engine'}
      <EngineSetup />
      {#if !runner.found}<p class="mt-4 text-sm text-muted">{t('setup.engineLater')}</p>{/if}
    {:else if step.id === 'ideas'}
      <p class="mb-4 text-sm text-muted">{t('setup.ideasBody')}</p>
      <IdeaList />
    {:else}
      <ul class="space-y-4 text-base leading-relaxed">
        <li class="flex gap-3"><span class="font-bold text-ok" aria-hidden="true">✓</span><span><Rich key="setup.readySave" /></span></li>
        <li class="flex gap-3"><span class="font-bold text-ok" aria-hidden="true">↶</span><span><Rich key="setup.readyUndo" /></span></li>
        <li class="flex gap-3 rounded-xl border-2 border-accent p-3">
          <span class="font-bold text-accent" aria-hidden="true">!</span><span><Rich key="setup.readyStop" /></span>
        </li>
        <li class="flex gap-3"><span class="font-bold text-accent" aria-hidden="true">✦</span><span><Rich key="setup.readyExplore" /></span></li>
      </ul>
      {#if updates.supported}<div class="mt-6 border-t border-border pt-4"><UpdateToggle /></div>{/if}
    {/if}
  </div>

  {#snippet footer()}
    {#if !last}<button class="btn-quiet underline" onclick={skip}>{t('setup.skip')}</button>{/if}
    <span class="ml-auto"></span>
    {#if index > 0}<button class="btn" onclick={() => go(index - 1)}>{t('common.back')}</button>{/if}
    {#if last}
      <button class="btn" onclick={() => finish(true)}>{t('setup.tour')}</button>
      <button class="btn-primary" onclick={() => finish(false)}>{t('setup.finish')}</button>
    {:else}
      <button class="btn-primary" onclick={() => go(index + 1)}>{t('common.next')}</button>
    {/if}
  {/snippet}
</Modal>
