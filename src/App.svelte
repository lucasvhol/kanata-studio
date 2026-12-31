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
  import Icon from './lib/components/Icon.svelte';
  import KbdPreview from './lib/components/KbdPreview.svelte';
  import KeyboardDialog from './lib/components/KeyboardDialog.svelte';
  import Keyboard from './lib/components/Keyboard.svelte';
  import KeyPickerDialog from './lib/components/KeyPickerDialog.svelte';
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
  import icon from '../src-tauri/icons/64x64.png';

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

  let board = $derived(studio.layouts.find((l) => l.kind === 'keyboard'));
  let mouse = $derived(studio.layouts.find((l) => l.kind === 'mouse'));

  /** Hidden, it still opens for the key that was clicked, until "Done". */
  let sidebar = $derived(ui.sidebar || !!studio.selectedKey || ui.tourOpen);

  function toggleSidebar() {
    const open = !sidebar;
    if (!open) studio.selectedKey = null;
    ui.setSidebar(open);
  }

  // The settings may open over the key or make the keyboard smaller.
  $effect(() => {
    const key = studio.selectedKey;
    if (!key) return;
    void tick().then(() => document.querySelector(`main [data-key="${CSS.escape(key)}"]`)?.scrollIntoView({ block: 'nearest' }));
  });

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
  <!-- Work on the left, kanata in the middle, and only what is rarely needed at
       the edge of the window. -->
  <header class="topbar">
    <div class="flex items-center gap-1">
      <div class="brand flex items-center gap-2.5">
        <img src={icon} alt="" class="size-7" />
        <h1 class="word text-sm font-semibold whitespace-nowrap">Kanata Studio</h1>
      </div>
      <div class="flex" data-tour="undo">
        <button class="btn-icon" disabled={!studio.canUndo} title={t('header.undo')} aria-label={t('common.undo')} onclick={() => studio.undo()}
          ><Icon name="undo" /></button
        >
        <button class="btn-icon" disabled={!studio.canRedo} title={t('header.redo')} aria-label={t('common.redo')} onclick={() => studio.redo()}
          ><Icon name="redo" /></button
        >
      </div>
      <!-- Only stands out while there is something to save. -->
      <button
        data-tour="save"
        class="{studio.dirty ? 'btn-primary' : 'btn'} ml-1 whitespace-nowrap"
        disabled={!studio.native || !!studio.problem}
        title={studio.native ? t('header.saveHint') : t('header.saveDesktopOnly')}
        onclick={saveAndApply}>{t('header.save')}</button
      >
    </div>

    <div data-tour="runner"><RunnerControl /></div>

    <div class="flex items-center justify-end">
      <button class="btn-quiet" data-tour="explore" title={t('explore.title')} onclick={() => (ui.exploreOpen = true)}
        ><Icon name="explore" /><span class="word">{t('header.explore')}</span></button
      >
      <button class="btn-icon" title={t('header.settings')} aria-label={t('header.settings')} onclick={() => (ui.settingsOpen = true)}
        ><Icon name="settings" class="size-4.5" /></button
      >
      <button class="btn-icon" data-tour="help" title={t('header.help')} aria-label={t('header.help')} onclick={() => (ui.helpOpen = true)}
        ><Icon name="help" class="size-4.5" /></button
      >
    </div>
  </header>

  <Banner />

  <div class="workspace" class:editing={!!studio.selectedKey}>
    <main class="@container/main min-w-0 px-5 pt-1 pb-6" aria-label={t('app.main')}>
      <div class="mx-auto flex flex-col gap-3" style:max-width="{Math.max(60, studio.keyboard.width * 3.75)}rem">
        <LayerBar>
          {#snippet tools()}
            <button
              data-tour="capture"
              class={studio.capturing ? 'btn-on' : 'btn'}
              aria-pressed={studio.capturing}
              onclick={() => {
                studio.capturing = !studio.capturing;
                if (studio.capturing) ui.announce(t('header.findHint'));
              }}
              title={t('header.findHint')}
            >
              <Icon name="find" />
              {studio.capturing ? t('header.finding') : t('header.find')}
            </button>
            <button
              class="btn"
              aria-expanded={sidebar}
              aria-controls={sidebar ? 'key-settings' : undefined}
              title={sidebar ? t('panel.hide') : t('panel.show')}
              onclick={toggleSidebar}
              ><Icon name={sidebar ? 'sidebar-open' : 'sidebar'} /><span class="side-word">{sidebar ? t('panel.hide') : t('panel.show')}</span></button
            >
          {/snippet}
        </LayerBar>

        {#if board?.kind === 'keyboard'}
          {@const name = layoutName(board)}
          <section class="space-y-2" aria-labelledby="layout-keyboard" id="keyboard">
            <h2 id="layout-keyboard" class="sr-only">{name}</h2>
            <div data-tour="keyboard">
              <Keyboard
                layout={board}
                label={name}
                summarize={summary}
                {spoken}
                {accentFor}
                selected={studio.selectedKey}
                pressed={studio.pressed}
                onselect={select}
              />
            </div>
            <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-xs text-muted">
              <ul class="flex flex-wrap gap-x-4 gap-y-1" aria-label={t('legend.label')}>
                <li class="flex items-center gap-1.5"><span class="swatch changed"></span>{t('legend.changed')}</li>
                {#if !studio.isBase}
                  <li class="flex items-center gap-1.5">
                    <span class="swatch inherited"></span>{t('legend.inherited', { base: studio.baseLayer })}
                  </li>
                {/if}
                <li class="flex items-center gap-1.5"><span class="swatch selected"></span>{t('legend.selected')}</li>
                <li class="flex items-center gap-1.5"><span class="swatch pressed"></span>{t('legend.pressed')}</li>
                {#if opensLayers}<li class="flex items-center gap-1.5"><Icon name="layer" class="size-3.5" />{t('legend.layer')}</li>{/if}
              </ul>
              <p class="flex flex-wrap items-center gap-x-2">
                <span aria-hidden="true">{name}</span>
                <button class="link min-h-6" onclick={() => (ui.keyboardOpen = true)}>{t('keyboard.change')}</button>
              </p>
            </div>
          </section>
        {/if}

        <div class="mt-3 grid gap-x-12 gap-y-7 @min-[46rem]/main:grid-cols-2">
          {#if mouse}
            <section aria-labelledby="layout-mouse" data-tour="mouse" id="mouse">
              <h2 id="layout-mouse" class="mb-1 flex min-h-9 items-center text-base font-semibold">{layoutName(mouse)}</h2>
              <Mouse summarize={summary} {accentFor} selected={studio.selectedKey} pressed={studio.pressed} onselect={select} />
            </section>
          {/if}
          <div class="space-y-7">
            <OffKeyboard summarize={summary} />
            {#if board}
              <Combos />
              {#if runner.settings?.perApp && os === 'windows'}<Apps />{/if}
            {/if}
          </div>
        </div>

        {#if studio.showKbd && ui.advanced}
          <KbdPreview />
        {/if}
      </div>
    </main>

    {#if sidebar}<ActionPanel />{/if}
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
  .topbar {
    display: flex;
    min-height: 3.25rem;
    flex-shrink: 0;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.25rem 0.5rem;
    padding: 0.375rem 1.25rem;
  }
  .brand {
    margin-right: 0.75rem;
  }
  @container app (min-width: 56rem) {
    .topbar {
      display: grid;
      grid-template-columns: minmax(max-content, 1fr) auto minmax(max-content, 1fr);
    }
  }

  /* Narrow: one column that scrolls, with the key settings at the bottom. */
  .workspace {
    display: flex;
    min-height: 0;
    flex: 1;
    flex-direction: column;
    overflow-y: auto;
  }
  .workspace main {
    flex: 1 0 auto;
  }
  .editing {
    scroll-padding-bottom: 54cqh;
  }
  @container app (min-width: 66rem) {
    .workspace {
      flex-direction: row;
      overflow: hidden;
    }
    .workspace main {
      flex: 1 1 0;
      overflow-y: auto;
    }
  }
  /* The symbols stay when there is no room for the words, which are then only
     read out and shown as a hint. */
  @container app (max-width: 48rem) {
    .brand {
      margin-right: 0;
    }
    .word {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  @container main (max-width: 48rem) {
    .side-word {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }

  .swatch {
    display: inline-block;
    width: 1.125rem;
    height: 0.9375rem;
    border: 1.5px solid var(--key-side);
    border-bottom-width: 3px;
    border-radius: 4px;
    background: var(--key-top);
  }
  .changed {
    border-color: var(--key-changed-side);
    background: var(--key-changed);
  }
  .inherited {
    border: 1.5px dashed var(--key-transparent);
    background: none;
  }
  .selected {
    outline: 2px solid var(--key-selected);
    outline-offset: 1px;
    margin-inline: 3px;
  }
  /* Pushed down, so its body no longer shows below. */
  .pressed {
    height: 0.75rem;
    border: 0;
    transform: translateY(1.5px);
    background: var(--key-pressed);
  }
  @media (forced-colors: active) {
    .changed {
      border: 2px solid Highlight;
    }
  }
</style>
