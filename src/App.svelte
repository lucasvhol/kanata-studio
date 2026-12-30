<script lang="ts">
  import { onMount, tick } from 'svelte';

  import { saveAndApply } from './lib/actions';
  import { backend } from './lib/api';
  import ActionPanel from './lib/components/ActionPanel.svelte';
  import AppDialog from './lib/components/AppDialog.svelte';
  import Apps from './lib/components/Apps.svelte';
  import Banner from './lib/components/Banner.svelte';
  import CodeDialog from './lib/components/CodeDialog.svelte';
  import ComboDialog from './lib/components/ComboDialog.svelte';
  import Combos from './lib/components/Combos.svelte';
  import EngineDialog from './lib/components/EngineDialog.svelte';
  import ExploreDialog from './lib/components/ExploreDialog.svelte';
  import HelpDialog from './lib/components/HelpDialog.svelte';
  import KbdPreview from './lib/components/KbdPreview.svelte';
  import KeyboardDialog from './lib/components/KeyboardDialog.svelte';
  import Keyboard from './lib/components/Keyboard.svelte';
  import KeyPickerDialog from './lib/components/KeyPickerDialog.svelte';
  import LanguageSelect from './lib/components/LanguageSelect.svelte';
  import LayerBar from './lib/components/LayerBar.svelte';
  import LogDrawer from './lib/components/LogDrawer.svelte';
  import Mouse from './lib/components/Mouse.svelte';
  import OffKeyboard from './lib/components/OffKeyboard.svelte';
  import RunnerControl from './lib/components/RunnerControl.svelte';
  import SettingsDialog from './lib/components/SettingsDialog.svelte';
  import SetupWizard from './lib/components/SetupWizard.svelte';
  import StatusBar from './lib/components/StatusBar.svelte';
  import Toast from './lib/components/Toast.svelte';
  import Tour from './lib/components/Tour.svelte';
  import UpdateDialog from './lib/components/UpdateDialog.svelte';
  import { hasMessage, i18n, t } from './lib/i18n/index.svelte';
  import { codeToName, keyLabel, mouseButtonToName, wheelToName } from './lib/keys';
  import type { Layout } from './lib/layout';
  import { os } from './lib/platform';
  import { runner } from './lib/runner.svelte';
  import { studio } from './lib/state.svelte';
  import { spokenLabel, summarize, type KeySummary } from './lib/summary';
  import { theme } from './lib/theme.svelte';
  import { ui } from './lib/ui.svelte';
  import { updates } from './lib/updates.svelte';

  theme.apply();

  $effect(() => {
    document.documentElement.lang = i18n.locale;
    void backend.setLanguage(i18n.locale);
  });
  // Everything is sized in rem, so this scales the whole interface.
  $effect(() => {
    document.documentElement.style.fontSize = `${ui.textSize}%`;
  });

  onMount(async () => {
    if (!ui.setupDone) ui.setupOpen = true;
    try {
      await studio.load();
      await runner.init();
      await updates.init();
    } catch (e) {
      ui.fail(e);
    }
  });

  const layoutName = (l: Layout) => {
    if (l.kind === 'keyboard') return t('keyboard.name', { size: t(`size.${l.size}`), standard: t(`standard.${l.standard}`) });
    const key = `layout.${l.id}`;
    return hasMessage(key) ? t(key) : l.name;
  };

  const summary = (key: string): KeySummary =>
    studio.project ? summarize(studio.project, studio.activeLayer, key) : { main: keyLabel(key), phrase: '', kind: 'default' };
  const spoken = (key: string, s: KeySummary) => spokenLabel(key, s, studio.baseLayer);
  const accentFor = (s: KeySummary) => (s.layer ? studio.layerColor(s.layer) : undefined);

  async function select(key: string, byKeyboard = false) {
    studio.toggle(key);
    if (!byKeyboard || !studio.selectedKey) return;
    // Keyboard users go on to the settings; "Done" brings them back here.
    await tick();
    document.getElementById('panel-title')?.focus();
  }

  /** Whether any key in the pictures opens a layer, for the legend. */
  let opensLayers = $derived((studio.project?.layers.length ?? 0) > 1);

  /** True while typing in a form field, where key presses must not be stolen. */
  const typing = (e: Event) =>
    e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement;

  /** Shortcuts of the app itself. True if one was handled. */
  function shortcut(e: KeyboardEvent): boolean {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return false;
    // By character where the letter matters, so AZERTY and others work too.
    const key = e.key.toLowerCase();
    if (key === 's') void saveAndApply();
    else if (key === '+' || key === '=') ui.stepTextSize(1);
    else if (key === '-') ui.stepTextSize(-1);
    else if (key === '0') ui.setTextSize(100);
    else if (typing(e)) return false; // fields have their own undo
    else if (key === 'y' || (key === 'z' && e.shiftKey)) void studio.redo();
    else if (key === 'z') void studio.undo();
    else return false;
    return true;
  }

  function onkeydown(e: KeyboardEvent) {
    if (!studio.capturing && shortcut(e)) {
      e.preventDefault();
      return;
    }
    if (typing(e) && !studio.capturing) return;
    const name = codeToName(e.code);
    if (!name) return;
    if (studio.capturing) e.preventDefault();
    if (e.key === 'Escape' && studio.capturing) {
      studio.capturing = false;
      return;
    }
    studio.press(name);
  }

  function onkeyup(e: KeyboardEvent) {
    const name = codeToName(e.code);
    if (name) studio.release(name);
  }

  function onpointerdown(e: PointerEvent) {
    const name = mouseButtonToName(e.button);
    if (!name) return;
    // Only left-click is ordinary UI interaction; the others are captured.
    if (studio.capturing || e.button !== 0) {
      e.preventDefault();
      studio.press(name);
    } else {
      studio.pressed = new Set(studio.pressed).add(name);
    }
  }

  function onpointerup(e: PointerEvent) {
    const name = mouseButtonToName(e.button);
    if (name) studio.release(name);
    // Stop back/forward buttons from navigating the webview.
    if (e.button === 3 || e.button === 4) e.preventDefault();
  }

  function onwheel(e: WheelEvent) {
    if (!studio.capturing) return;
    e.preventDefault();
    const name = wheelToName(e);
    if (name) studio.flash(name);
  }
</script>

<svelte:window
  {onkeydown}
  {onkeyup}
  {onpointerdown}
  {onpointerup}
  onblur={() => (studio.pressed = new Set())}
/>
<svelte:document {onwheel} />

<a
  href="#keyboard"
  class="sr-only z-50 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-fg focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
  onclick={(e) => {
    e.preventDefault();
    document.querySelector<SVGGElement>('#keyboard [data-key][tabindex="0"]')?.focus();
  }}>{t('app.skip')}</a
>

<div class="@container/app flex h-full flex-col">
  <header class="flex min-h-14 shrink-0 flex-wrap items-center gap-2 border-b border-border bg-panel px-4 py-2">
    <div class="mr-2 flex items-center gap-2">
      <span class="grid size-8 place-items-center rounded-lg bg-accent text-sm font-bold text-accent-fg" aria-hidden="true">K</span>
      <h1 class="text-sm font-semibold">Kanata Studio</h1>
    </div>

    <div class="flex gap-1" data-tour="undo">
      <button class="btn" disabled={!studio.canUndo} title={t('header.undo')} onclick={() => studio.undo()}>
        <span aria-hidden="true">↶</span> {t('common.undo')}
      </button>
      <button class="btn" disabled={!studio.canRedo} title={t('header.redo')} aria-label={t('common.redo')} onclick={() => studio.redo()}>
        <span aria-hidden="true">↷</span>
      </button>
    </div>
    <button class="btn" data-tour="explore" title={t('explore.title')} onclick={() => (ui.exploreOpen = true)}
      ><span aria-hidden="true">✦</span> {t('header.explore')}</button
    >

    <div class="ml-auto flex flex-wrap items-center gap-2">
      <div data-tour="runner"><RunnerControl /></div>
      <span class="h-6 w-px bg-border" aria-hidden="true"></span>
      <LanguageSelect />
      <button class="btn" onclick={() => (ui.settingsOpen = true)}><span aria-hidden="true">⚙</span> {t('header.settings')}</button>
      <button class="btn" data-tour="help" onclick={() => (ui.helpOpen = true)}><span aria-hidden="true">?</span> {t('header.help')}</button>
      <button
        data-tour="save"
        class="btn-primary"
        disabled={!studio.native || !!studio.problem}
        title={studio.native ? t('header.saveHint') : t('header.saveDesktopOnly')}
        onclick={saveAndApply}
      >
        {#if studio.dirty}<span class="mr-1 inline-block size-2 rounded-full bg-accent-fg" aria-hidden="true"></span>{/if}
        {t('header.save')}
      </button>
    </div>
  </header>

  <Banner />

  <div class="flex min-h-0 flex-1 flex-col @max-[66rem]/app:overflow-y-auto @min-[66rem]/app:flex-row">
    <main class="flex min-w-0 flex-col gap-4 p-5 @min-[66rem]/app:flex-1 @min-[66rem]/app:overflow-y-auto" aria-label={t('app.main')}>
      <LayerBar />

      {#each studio.layouts as layout (layout.kind)}
        <section
          class="rounded-2xl border border-border bg-panel p-4 shadow-sm"
          aria-labelledby="layout-{layout.kind}"
          data-tour={layout.kind}
          id={layout.kind}
        >
          <div class="mb-3 flex flex-wrap items-center gap-2">
            <h2 id="layout-{layout.kind}" class="text-sm font-semibold">{layoutName(layout)}</h2>
            {#if layout.kind === 'keyboard'}
              <button class="btn-quiet underline" onclick={() => (ui.keyboardOpen = true)}>{t('keyboard.change')}</button>
              <button
                data-tour="capture"
                class="ml-auto {studio.capturing ? 'btn-on animate-pulse' : 'btn'}"
                aria-pressed={studio.capturing}
                onclick={() => {
                  studio.capturing = !studio.capturing;
                  if (studio.capturing) ui.announce(t('header.findHint'));
                }}
                title={t('header.findHint')}
              >
                <span aria-hidden="true">◎</span>
                {studio.capturing ? t('header.finding') : t('header.find')}
              </button>
            {/if}
          </div>
          {#if layout.kind === 'keyboard'}
            <Keyboard
              {layout}
              label={layoutName(layout)}
              summarize={summary}
              {spoken}
              {accentFor}
              selected={studio.selectedKey}
              pressed={studio.pressed}
              onselect={select}
            />
            <ul class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label={t('legend.label')}>
              <li class="flex items-center gap-1.5"><span class="legend-swatch changed"></span>{t('legend.changed')}</li>
              {#if !studio.isBase}
                <li class="flex items-center gap-1.5">
                  <span class="legend-swatch inherited"></span>{t('legend.inherited', { base: studio.baseLayer })}
                </li>
              {/if}
              <li class="flex items-center gap-1.5"><span class="legend-swatch selected"></span>{t('legend.selected')}</li>
              <li class="flex items-center gap-1.5"><span class="legend-swatch pressed"></span>{t('legend.pressed')}</li>
              {#if opensLayers}<li class="flex items-center gap-1.5"><span aria-hidden="true">▸</span>{t('legend.layer')}</li>{/if}
            </ul>
          {:else}
            <div class="max-w-xl">
              <Mouse summarize={summary} {accentFor} selected={studio.selectedKey} pressed={studio.pressed} onselect={select} />
            </div>
          {/if}
        </section>
        {#if layout.kind === 'keyboard'}
          <OffKeyboard summarize={summary} />
          <Combos />
          {#if runner.settings?.perApp && os === 'windows'}<Apps />{/if}
        {/if}
      {/each}

      {#if studio.showKbd && ui.advanced}
        <KbdPreview />
      {/if}
    </main>

    <ActionPanel />
  </div>

  {#if runner.showLogs && ui.advanced}
    <LogDrawer />
  {/if}
  <StatusBar />
</div>

<div class="sr-only" role="status" aria-live="polite">{ui.message}</div>
<Toast timed />

<SettingsDialog />
<UpdateDialog />
<HelpDialog />
<KeyboardDialog />
<EngineDialog />
<ExploreDialog />
<CodeDialog />
<ComboDialog />
<AppDialog />
<KeyPickerDialog />
<SetupWizard />
<Tour />

<style>
  .legend-swatch {
    display: inline-block;
    width: 1.1rem;
    height: 0.8rem;
    border-radius: 3px;
    border: 1px solid var(--key-side);
    background: var(--key-top);
  }
  .legend-swatch.changed {
    background: var(--key-changed);
  }
  .legend-swatch.inherited {
    border: 1.5px dashed var(--key-transparent);
  }
  .legend-swatch.selected {
    border: 2px solid var(--key-selected);
  }
  .legend-swatch.pressed {
    background: var(--key-pressed);
  }
  @media (forced-colors: active) {
    .legend-swatch.changed {
      border: 2px solid Highlight;
    }
    .legend-swatch.selected {
      border-width: 4px;
    }
  }
</style>
