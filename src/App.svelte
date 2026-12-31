<script lang="ts">
  import { onMount, tick } from 'svelte';

  import { saveAndApply } from './lib/actions';
  import { backend } from './lib/api';
  import AdvancedDialog from './lib/components/AdvancedDialog.svelte';
  import AppDialog from './lib/components/AppDialog.svelte';
  import ChangesBar from './lib/components/ChangesBar.svelte';
  import ComboEditor from './lib/components/ComboEditor.svelte';
  import Combos from './lib/components/Combos.svelte';
  import EngineDialog from './lib/components/EngineDialog.svelte';
  import ExploreDialog from './lib/components/ExploreDialog.svelte';
  import HelpDialog from './lib/components/HelpDialog.svelte';
  import Hint from './lib/components/Hint.svelte';
  import Icon from './lib/components/Icon.svelte';
  import KanataButton from './lib/components/KanataButton.svelte';
  import KeyboardDialog from './lib/components/KeyboardDialog.svelte';
  import Keyboard from './lib/components/Keyboard.svelte';
  import KeyEditor from './lib/components/KeyEditor.svelte';
  import LayerBar from './lib/components/LayerBar.svelte';
  import Menu, { type MenuItem } from './lib/components/Menu.svelte';
  import Messages from './lib/components/Messages.svelte';
  import Mouse from './lib/components/Mouse.svelte';
  import OffKeyboard from './lib/components/OffKeyboard.svelte';
  import PickerDialog from './lib/components/PickerDialog.svelte';
  import QuitDialog from './lib/components/QuitDialog.svelte';
  import SettingsDialog from './lib/components/SettingsDialog.svelte';
  import SetupWizard from './lib/components/SetupWizard.svelte';
  import Toast from './lib/components/Toast.svelte';
  import Tour from './lib/components/Tour.svelte';
  import UpdateDialog from './lib/components/UpdateDialog.svelte';
  import ViewSwitch from './lib/components/ViewSwitch.svelte';
  import { i18n, t } from './lib/i18n/index.svelte';
  import { codeToName, keyboardName, mouseButtonToName, wheelToName } from './lib/keys';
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
      // Nothing is being written yet, also after the page was loaded again.
      await backend.setUnaddedText(false);
      await backend.onQuitAsked((risk) => (ui.quitAsked = risk));
      await studio.load();
      await runner.init();
      await updates.init();
    } catch (e) {
      ui.fail(e);
    }
  });

  function summary(key: string): KeySummary {
    if (!studio.project) return { phrase: '', kind: 'default' };
    const s = summarize(studio.project, studio.activeLayer, key);
    return studio.hasProblem(key) ? { ...s, problem: true } : s;
  }
  const spoken = (key: string, s: KeySummary) => spokenLabel(key, s, studio.baseLayer);

  async function select(key: string, byKeyboard = false) {
    studio.toggle(key);
    if (byKeyboard && studio.selectedKey) await toEditor();
  }

  async function selectCombo(index: number, byKeyboard: boolean) {
    ui.comboOpen = ui.comboOpen === index ? null : index;
    if (byKeyboard && ui.comboOpen !== null) await toEditor();
  }

  /** Keyboard users go on to the settings. Closing them leads back. */
  async function toEditor() {
    await tick();
    document.getElementById('editor-title')?.focus({ preventScroll: true });
  }

  let editing = $derived(ui.view === 'combos' ? ui.comboOpen !== null : !!studio.selectedKey);

  /** Height of the layers and messages above the picture. */
  let above = $state(0);

  // Everything fits, and nothing moves, except with enlarged text. Then the row
  // may be further down.
  $effect(() => {
    if (!editing && !studio.capturing) return;
    void [studio.selectedKey, ui.comboOpen];
    void tick().then(() => document.querySelector('.editor-space')?.scrollIntoView({ block: 'nearest' }));
  });

  function find() {
    studio.capturing = true;
    ui.announce(t('find.hint'));
  }

  let menu = $derived<MenuItem[]>([
    ...(updates.available
      ? [{ icon: 'reload' as const, label: t('update.available', { version: updates.available.version }), run: () => (ui.updateOpen = true) }]
      : []),
    { icon: 'explore', label: t('explore.title'), run: () => (ui.exploreOpen = true) },
    { icon: 'find', label: t('header.find'), run: find },
    { icon: 'settings', label: t('settings.title'), run: () => (ui.settingsOpen = true) },
    { icon: 'code', label: t('advanced.title'), run: () => (ui.advancedOpen = 'code') },
    { icon: 'help', label: t('help.title'), run: () => (ui.helpOpen = true) },
  ]);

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
    if (studio.capturing) {
      e.preventDefault();
      if (e.repeat) return; // still the key that started this
    }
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
    if (!name || (e.target as Element).closest?.('[data-no-capture]')) return;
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
    ui.view = 'keyboard';
    void tick().then(() => document.querySelector<SVGGElement>('#keyboard [data-key][tabindex="0"]')?.focus());
  }}>{t('app.skip')}</a
>

{#snippet editor()}
  <!-- Its space is always there, so that selecting something moves nothing. -->
  <div class="editor-space">
    {#if !studio.capturing}
      {#if studio.selectedKey}<KeyEditor />{:else if ui.comboOpen !== null}<ComboEditor />{/if}
    {/if}
    <Hint {editing} />
  </div>
{/snippet}

<div class="@container/app flex h-full flex-col">
  <!-- Everything is in one scrolling area, so all of it has the same edges. -->
  <div
    class="scroller"
    style:--ratio={studio.keyboard.width / studio.keyboard.height}
    style:--rows={studio.keyboard.height}
    style:--above={above ? `${above}px` : undefined}
  >
    <header class="topbar">
      <div class="frame flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <img src={icon} alt="" class="size-7" />
          <h1 class="text-sm font-semibold whitespace-nowrap">Kanata Studio</h1>
        </div>
        <div class="flex items-center gap-2">
          <KanataButton />
          <div data-tour="more"><Menu label={t('header.more')} items={menu} button="btn size-9 !p-0" /></div>
        </div>
      </div>
    </header>

    <main class="frame outline-none" tabindex="-1" aria-label={t('app.main')}>
      <div class="flow-root" bind:offsetHeight={above}>
        <div class="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          {#if ui.view === 'combos'}
            <button class="btn" data-combo="-1" onclick={(e) => selectCombo(-1, e.detail === 0)}><Icon name="plus" />{t('combos.new')}</button>
          {:else}
            <div class="min-w-0 flex-1 basis-96"><LayerBar /></div>
          {/if}
          <ViewSwitch />
        </div>
        <Messages />
      </div>

      {#if ui.view === 'keyboard'}
        {@const name = keyboardName(studio.keyboard)}
        <section aria-labelledby="layout-keyboard" id="keyboard">
          <h2 id="layout-keyboard" class="sr-only">{name}</h2>
          <div class="picture" data-tour="keyboard">
            <Keyboard
              layout={studio.keyboard}
              label={name}
              summarize={summary}
              {spoken}
              selected={studio.selectedKey}
              pressed={studio.pressed}
              onselect={select}
            />
          </div>
          {@render editor()}
          <OffKeyboard summarize={summary} />
        </section>
      {:else if ui.view === 'mouse'}
        <section aria-labelledby="layout-mouse" id="mouse">
          <h2 id="layout-mouse" class="sr-only">{t('layout.mouse_5btn')}</h2>
          <div class="picture"><Mouse summarize={summary} selected={studio.selectedKey} pressed={studio.pressed} onselect={select} /></div>
          {@render editor()}
          <OffKeyboard summarize={summary} mouse />
        </section>
      {:else}
        <div class="picture"><Combos onselect={selectCombo} /></div>
        {@render editor()}
        {#if ui.comboOpen === -1}<p class="max-w-prose pb-4 text-xs text-muted">{t('combos.hint')}</p>{/if}
      {/if}
    </main>
  </div>

  <ChangesBar />
</div>

<div class="sr-only" role="status" aria-live="polite">{ui.message}</div>
<Toast timed />

<SettingsDialog />
<UpdateDialog />
<HelpDialog />
<KeyboardDialog />
<EngineDialog />
<ExploreDialog />
<AdvancedDialog />
<AppDialog />
<PickerDialog />
<SetupWizard />
<Tour />
<QuitDialog />

<style>
  .scroller {
    --edge: 1.5rem;
    /* What is around the picture: the top bar, the layers and messages, and the
       spaces that are kept for the editor row and for the bar with unsaved
       changes. The picture gets the rest, whatever is selected or unsaved. */
    --top: 3.25rem;
    --editor: 4.5rem;
    --room: calc(100vh - var(--top) - var(--above, 3.25rem) - var(--editor) - var(--bar));
    /* As wide as the window. If it is low, the keys get lower first, down to two
       thirds of their width. After that, everything gets narrower. */
    --frame: min(90rem, max(60rem, var(--room) * var(--ratio) * 1.5));
    min-height: 0;
    flex: 1;
    overflow-y: auto;
    /* A scrollbar must not make the picture narrower when it appears. */
    scrollbar-gutter: stable both-edges;
  }
  .frame {
    /* Measured from the window, because a scrollbar takes some of the area. */
    width: min(100cqw - 2 * var(--edge), var(--frame));
    margin-inline: auto;
  }
  .topbar {
    padding-block: 0.5rem;
  }
  .picture {
    container: picture / inline-size;
  }
  .editor-space {
    min-height: var(--editor);
    padding-block: 0.5rem;
  }
  @container app (max-width: 40rem) {
    .scroller {
      --edge: 1rem;
    }
  }
</style>
