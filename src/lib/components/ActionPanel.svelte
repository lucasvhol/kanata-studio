<script lang="ts">
  import { tick } from 'svelte';

  import { t, type MessageKey } from '../i18n/index.svelte';
  import { keyLabel, MOD_LABEL, MOD_ORDER } from '../keys';
    import { os } from '../platform';
  import { studio } from '../state.svelte';
  import { actionPhrase, sentence } from '../summary';
  import { ui, type PanelTab as Tab } from '../ui.svelte';
  import type { Action, Mod } from '../types';
  import { recognise, type RecipeId } from '../recipes';
  import Icon from './Icon.svelte';
  import IdeaList from './IdeaList.svelte';
  import KeyCode from './KeyCode.svelte';
  import MsSlider from './MsSlider.svelte';
  import PressField from './PressField.svelte';
  import Rich from './Rich.svelte';
  import SpecialActions from './SpecialActions.svelte';

  const TABS: readonly Tab[] = ['key', 'tap-hold', 'layer', 'more'];

  const main: Mod = os === 'macos' ? 'meta' : 'ctrl';
  const SHORTCUTS: readonly { label: MessageKey; name: string; mods: Mod[] }[] = [
    { label: 'shortcut.copy', name: 'c', mods: [main] },
    { label: 'shortcut.paste', name: 'v', mods: [main] },
    { label: 'shortcut.cut', name: 'x', mods: [main] },
    { label: 'shortcut.undo', name: 'z', mods: [main] },
    { label: 'shortcut.selectAll', name: 'a', mods: [main] },
    { label: 'shortcut.find', name: 'f', mods: [main] },
    { label: 'shortcut.switchWindow', name: 'tab', mods: [os === 'macos' ? 'meta' : 'alt'] },
    ...(os === 'windows' ? [{ label: 'shortcut.screenshot', name: 's', mods: ['shift', 'meta'] } as const].map((s) => ({ ...s, mods: [...s.mods] })) : []),
  ];

  /** The modifier keys people most often put on a hold. */
  const HOLD_KEYS: readonly { name: string; mod: Mod }[] = [
    { name: 'lctl', mod: 'ctrl' },
    { name: 'lsft', mod: 'shift' },
    { name: 'lalt', mod: 'alt' },
    { name: 'lmet', mod: 'meta' },
  ];

  /** Aliases are shown as what they stand for. */
  let action = $derived.by(() => {
    const a = studio.selectedAction;
    return a?.kind === 'alias' ? (studio.project?.aliases[a.name] ?? a) : a;
  });
  let otherLayers = $derived((studio.project?.layers ?? []).map((l) => l.name).filter((l) => l !== studio.activeLayer));
  let name = $derived(keyLabel(studio.selectedKey ?? ''));

  let tab = $state<Tab>('key');
  let mods = $state<Mod[]>([]);
  /** The special action whose form is open. */
  let special = $state<RecipeId | null>(null);
  /** Tap action chosen before the hold action, so nothing half-done is stored. */
  let tapDraft = $state<Action | null>(null);
  let tabEls = $state<Partial<Record<Tab, HTMLButtonElement>>>({});

  // Follow the selected key and its current action.
  $effect(() => {
    void studio.selectedKey;
    void studio.activeLayer;
    const a = action;
    tapDraft = null;
    mods = a?.kind === 'key' ? [...a.mods] : [];
    special = (a && recognise(a)?.recipe.id) ?? null;
    if (!a || a.kind === 'key') tab = 'key';
    else if (a.kind === 'tap-hold') tab = 'tap-hold';
    else if (a.kind === 'layer-while-held' || a.kind === 'layer-switch') tab = 'layer';
    else tab = 'more';
  });

  // Arriving from the overview, or picking a key after choosing something there.
  $effect(() => {
    if (!studio.selectedKey || !ui.wanted) return;
    tab = ui.wanted.tab;
    special = ui.wanted.recipe ?? null;
    ui.wanted = null;
    void tick().then(() => document.getElementById(`tab-${tab}`)?.focus());
  });

  /** Back to where it was before, with focus on the key that was being changed. */
  function done() {
    const key = studio.selectedKey;
    studio.selectedKey = null;
    if (key) document.querySelector<SVGElement>(`[data-key="${CSS.escape(key)}"]`)?.focus();
  }

  const phrase = (a: Action) => actionPhrase(a, studio.project ?? undefined);
  const keyAction = (k: string, m: Mod[] = []): Action => ({ kind: 'key', name: k, mods: m });

  function toggleMod(m: Mod) {
    mods = mods.includes(m) ? mods.filter((x) => x !== m) : [...mods, m];
    if (action?.kind === 'key') void studio.setAction(keyAction(action.name, mods));
  }

  /** Ctrl and so on can be chosen first, before the key that goes with them. */
  let held = $derived(MOD_ORDER.filter((m) => mods.includes(m)).map((m) => `${MOD_LABEL[m]}+`));

  function setKey(a: Action | undefined) {
    if (!a) return;
    const early = a.kind === 'key' && action?.kind !== 'key' ? mods.filter((m) => !a.mods.includes(m)) : [];
    void studio.setAction(a.kind === 'key' ? { ...a, mods: [...a.mods, ...early] } : a);
  }

  let tapHold = $derived(action?.kind === 'tap-hold' ? action : undefined);
  /** Without a tap action of its own, a tap keeps doing what the key does now. */
  let tap = $derived<Action>(
    tapHold?.tap ?? tapDraft ?? (action && action.kind !== 'transparent' ? action : keyAction(studio.selectedKey ?? 'spc')),
  );

  function setTapHold(patch: Partial<Extract<Action, { kind: 'tap-hold' }>>) {
    const hold = patch.hold ?? tapHold?.hold;
    if (!hold) {
      tapDraft = patch.tap ?? tapDraft;
      return;
    }
    const { tapMs = 200, holdMs = 200 } = tapHold ?? {};
    void studio.setAction({ kind: 'tap-hold', tapMs, holdMs, tap, ...patch, hold });
  }

  /** WAI-ARIA tabs: arrows move between tabs, Home/End jump. */
  function onTabKey(e: KeyboardEvent, i: number) {
    const n = TABS.length;
    const next =
      e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    tab = TABS[next]!;
    tabEls[tab]?.focus();
  }
</script>

{#snippet toggle(label: string, on: boolean, onclick: () => void, color?: string)}
  <button class={on ? 'btn-on' : 'btn'} aria-pressed={on} {onclick}
    >{#if color}<span class="size-2.5 shrink-0 rounded-full" style:background={color} aria-hidden="true"></span>{/if}{label}</button
  >
{/snippet}

<aside
  id="key-settings"
  class="panel flex flex-col gap-4 bg-panel p-5"
  class:docked={!!studio.selectedKey}
  aria-label={t('panel.label')}
  data-tour="panel"
>
  {#if !studio.selectedKey}
    <div class="overview text-sm">
      <div>
        <h2 class="mb-2 text-lg font-semibold">{t('panel.emptyTitle')}</h2>
        <ol class="list-decimal space-y-1 pl-5 marker:font-semibold">
          <li>{t('panel.step1')}</li>
          <li>{t('panel.step2')}</li>
          <li><Rich key="panel.step3" /></li>
        </ol>
        <p class="mt-2 text-xs text-muted">{t('panel.safe')}</p>
      </div>
      <div>
        <h2 class="mb-1 text-base font-semibold">{t('ideas.title')}</h2>
        <IdeaList notify />
        <button class="btn mt-3 w-full" onclick={() => (ui.exploreOpen = true)}><Icon name="explore" />{t('explore.title')}</button>
      </div>
    </div>
  {:else}
    <div class="space-y-4">
      <header>
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h2 id="panel-title" tabindex="-1" class="text-xl leading-tight font-semibold break-words">
              {name}
              {#if ui.advanced}<code class="ml-1 font-mono text-xs font-normal text-muted">{studio.selectedKey}</code>{/if}
            </h2>
            <p class="mt-0.5 text-xs text-muted"><Rich key="panel.onLayer" params={{ layer: studio.activeLayer }} /></p>
          </div>
          <button class="btn shrink-0" onclick={done}>{t('common.done')}</button>
        </div>
        <div class="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-sm" aria-live="polite">
          <p class="min-w-0">{studio.project ? sentence(studio.selectedKey, action, studio.project, studio.activeLayer) : ''}</p>
          {#if action}
            <button class="link" onclick={() => studio.setAction(null)}>{t('panel.reset')}</button>
          {/if}
        </div>
      </header>

      <div class="jobs grid gap-1.5" role="tablist" aria-label={t('panel.tabs')}>
        {#each TABS as id, i (id)}
          <button
            bind:this={tabEls[id]}
            id="tab-{id}"
            role="tab"
            aria-selected={tab === id}
            aria-controls={tab === id ? `panel-${id}` : undefined}
            tabindex={tab === id ? 0 : -1}
            class="{tab === id ? 'btn-on' : 'btn'} !justify-start"
            onclick={() => (tab = id)}
            onkeydown={(e) => onTabKey(e, i)}><Icon name={id} />{t(`panel.${id}`)}</button
          >
        {/each}
      </div>
    </div>

    <div class="space-y-5">
      <div id="panel-{tab}" role="tabpanel" aria-labelledby="tab-{tab}" class="space-y-5">
        {#if tab !== 'more'}<p class="text-sm text-muted">{t(`panel.${tab}Hint`)}</p>{/if}

        {#if tab === 'key'}
          <PressField
            label={t('panel.acts')}
            title={t('picker.titleKey', { key: name })}
            from={name}
            value={action?.kind === 'key' ? action : undefined}
            empty={held.length ? `${held.join('')}…` : t('panel.nothingChosen')}
            needed={action?.kind !== 'key'}
            onchange={setKey}
          />

          <fieldset>
            <legend class="mb-1.5 text-sm font-medium">{t('panel.shortcuts')}</legend>
            <div class="flex flex-wrap gap-1.5">
              {#each SHORTCUTS as s (s.label)}
                {@const a = keyAction(s.name, s.mods)}
                {@render toggle(t(s.label), action?.kind === 'key' && phrase(action) === phrase(a), () => studio.setAction(a))}
              {/each}
            </div>
          </fieldset>

          <fieldset>
            <legend class="mb-1.5 text-sm font-medium">{t('panel.withMods')}</legend>
            <div class="flex flex-wrap gap-1.5">
              {#each MOD_ORDER as m (m)}{@render toggle(MOD_LABEL[m], mods.includes(m), () => toggleMod(m))}{/each}
            </div>
          </fieldset>
        {:else if tab === 'tap-hold'}
          <PressField
            label={t('panel.whenTapped')}
            title={t('picker.titleTap', { key: name })}
            value={tap}
            plain={tap.kind === 'key' && tap.name === studio.selectedKey && !tap.mods.length}
            onchange={(a) => a && setTapHold({ tap: a })}
          />
          <div class="space-y-3">
            <PressField
              label={t('panel.whenHeld')}
              title={t('picker.titleHold', { key: name })}
              value={tapHold?.hold}
              layers
              needed={!tapHold}
              onchange={(a) => a && setTapHold({ hold: a })}
            />
            <p role="status" class="text-sm font-semibold empty:hidden">{tapDraft && !tapHold ? t('panel.holdNeeded') : ''}</p>
          </div>

          <fieldset>
            <legend class="mb-1.5 text-sm font-medium">{t('panel.holdMods')}</legend>
            <div class="flex flex-wrap gap-1.5">
              {#each HOLD_KEYS as h (h.name)}
                {@render toggle(MOD_LABEL[h.mod], tapHold?.hold.kind === 'key' && tapHold.hold.name === h.name && !tapHold.hold.mods.length, () =>
                  setTapHold({ hold: keyAction(h.name) }),
                )}
              {/each}
            </div>
          </fieldset>
          {#if otherLayers.length}
            <fieldset>
              <legend class="mb-1.5 text-sm font-medium">{t('panel.holdLayers')}</legend>
              <div class="flex flex-wrap gap-1.5">
                {#each otherLayers as l (l)}
                  {@render toggle(
                    l,
                    tapHold?.hold.kind === 'layer-while-held' && tapHold.hold.layer === l,
                    () => setTapHold({ hold: { kind: 'layer-while-held', layer: l } }),
                    studio.layerColor(l),
                  )}
                {/each}
              </div>
            </fieldset>
          {/if}
          {#if tapHold && ui.advanced}
            {#each ['tapMs', 'holdMs'] as const as field (field)}
              <MsSlider
                label={t(`panel.${field}`)}
                hint={t(`panel.${field}Hint`)}
                value={tapHold[field]}
                min={100}
                max={500}
                step={10}
                onchange={(ms) => setTapHold({ [field]: ms })}
              />
            {/each}
          {/if}
        {:else if tab === 'layer'}
          {#if otherLayers.length}
            <ul class="divide-y divide-border">
              {#each otherLayers as l (l)}
                <li class="space-y-2 py-3 first:pt-0">
                  <span class="flex items-center gap-2 text-sm font-semibold" id="layer-{l}"
                    ><span class="size-3 shrink-0 rounded-full" style:background={studio.layerColor(l) ?? 'var(--border-strong)'} aria-hidden="true"></span>{l}</span
                  >
                  <span class="flex flex-wrap gap-1.5" role="group" aria-labelledby="layer-{l}">
                    {@render toggle(t('panel.whileHeld'), action?.kind === 'layer-while-held' && action.layer === l, () =>
                      studio.setAction({ kind: 'layer-while-held', layer: l }),
                    )}
                    {@render toggle(t('panel.switchTo'), action?.kind === 'layer-switch' && action.layer === l, () =>
                      studio.setAction({ kind: 'layer-switch', layer: l }),
                    )}
                  </span>
                </li>
              {/each}
            </ul>
            <p class="text-sm text-muted"><Rich key="panel.layerModes" /></p>
          {:else}
            <p class="text-sm"><Rich key="panel.noLayers" /></p>
          {/if}
        {:else}
          <SpecialActions bind:open={special} />
        {/if}
      </div>

      {#if ui.advanced}
        <KeyCode />
      {:else if tab === 'more' && !special}
        <button class="btn self-start" onclick={() => ui.setMode('advanced')}>{t('panel.advanced')}</button>
      {/if}
    </div>
  {/if}
</aside>

<style>
  .jobs {
    grid-template-columns: repeat(auto-fit, minmax(8.75rem, 1fr));
  }
  /* In a narrow window there is no room at the side. The settings of a key stay
     in view at the bottom, and the keyboard scrolls behind them. */
  .panel {
    flex: none;
    border-radius: 0.875rem 0.875rem 0 0;
  }
  .docked {
    position: sticky;
    bottom: 0;
    z-index: 10;
    max-height: 52cqh;
    overflow-y: auto;
    overscroll-behavior: contain;
    box-shadow: 0 -0.75rem 2rem -1rem rgb(12 16 34 / 0.45);
    animation: open-up 180ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .overview {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(19rem, 1fr));
    gap: 1.5rem 2.5rem;
  }
  @container app (min-width: 52rem) {
    .docked {
      display: grid;
      grid-template-columns: 19rem 1fr;
      align-items: start;
      gap: 1.75rem;
    }
  }
  @container app (min-width: 66rem) {
    .panel {
      position: static;
      display: flex;
      align-items: stretch;
      gap: 1rem;
      width: 23.5rem;
      max-height: none;
      overflow-y: auto;
      border-radius: 0.875rem 0 0 0;
      box-shadow: none;
      animation: open-side 180ms cubic-bezier(0.2, 0.8, 0.2, 1);
    }
  }
  @media (forced-colors: active) {
    .panel {
      border: 1px solid CanvasText;
    }
  }
  @keyframes open-up {
    from {
      transform: translateY(1.5rem);
      opacity: 0;
    }
  }
  @keyframes open-side {
    from {
      transform: translateX(1.5rem);
      opacity: 0;
    }
  }
</style>
