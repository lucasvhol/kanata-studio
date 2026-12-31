<!-- What one place can be set to: a key, a layer or something special. -->
<script lang="ts">
  import { tick } from 'svelte';

  import { t } from '../i18n/index.svelte';
  import { picker, type Level, type PickTab } from '../picker.svelte';
  import { recognise } from '../recipes';
  import { studio } from '../state.svelte';
  import type { Action } from '../types';
  import Icon from './Icon.svelte';
  import KeyList from './KeyList.svelte';
  import MsSlider from './MsSlider.svelte';
  import PressBox from './PressBox.svelte';
  import Rich from './Rich.svelte';
  import Segmented from './Segmented.svelte';
  import SpecialList from './SpecialList.svelte';

  let { level }: { level: Level } = $props();

  // A level never changes while it is open.
  // svelte-ignore state_referenced_locally
  const { value, single = false } = level;
  const opensLayer = value?.kind === 'layer-while-held' || value?.kind === 'layer-switch';
  /** Code can open a layer in the other way. Then both have to be there. */
  // svelte-ignore state_referenced_locally
  const layers = opensLayer && level.layers && level.layers !== (value.kind === 'layer-switch' ? 'switch' : 'hold') ? 'either' : level.layers;
  const id = $props.id();
  const TABS: readonly PickTab[] = single ? ['key'] : layers ? ['key', 'layer', 'special'] : ['key', 'special'];
  const ICONS = { key: 'key', layer: 'layer', special: 'more' } as const;

  function start(): PickTab {
    if (level.tab) return level.tab;
    if (!value || value.kind === 'key' || (value.kind === 'no-op' && !recognise(value))) return 'key';
    return opensLayer && layers ? 'layer' : value.kind === 'no-op' ? 'key' : 'special';
  }

  const first = start();
  let tab = $state<PickTab>(first);
  let tabEls = $state<Partial<Record<PickTab, HTMLButtonElement>>>({});
  let box = $state<PressBox>();

  let how = $state<'hold' | 'switch'>(layers === 'switch' || (layers === 'either' && value?.kind === 'layer-switch') ? 'switch' : 'hold');
  let others = $derived((studio.project?.layers ?? []).filter((l) => l.name !== studio.activeLayer || (opensLayer && value.layer === l.name)));
  const opens = (layer: string): Action => ({ kind: how === 'hold' ? 'layer-while-held' : 'layer-switch', layer });

  let content = $state<HTMLElement>();
  /** What is set now is in view, also when it is further down in the list. */
  $effect(() => {
    void tab;
    void tick().then(() => {
      const list = content?.querySelector('.list');
      const now = list?.querySelector('[aria-current], [data-now]');
      if (!list || !now) return;
      const [a, b] = [list.getBoundingClientRect(), now.getBoundingClientRect()];
      if (b.top >= a.top && b.bottom <= a.bottom) return;
      list.scrollTop += b.top + b.height / 2 - (a.top + a.height / 2);
    });
  });

  let timing = $derived(level.timing?.() ?? []);

  /** Choosing the tab with a click means to press a key next. */
  async function open(to: PickTab) {
    tab = to;
    await tick();
    if (to === 'key') box?.focus();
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

<div class="level">
  {#if TABS.length > 1}
    <div class="flex shrink-0 flex-wrap gap-1.5" role="tablist" aria-label={t('picker.tabs')}>
      {#each TABS as x, i (x)}
        <button
          type="button"
          bind:this={tabEls[x]}
          id="{id}-{x}"
          role="tab"
          aria-selected={tab === x}
          aria-controls={tab === x ? `${id}-panel` : undefined}
          tabindex={tab === x ? 0 : -1}
          class={tab === x ? 'btn-on' : 'btn'}
          data-autofocus={(x === first && x !== 'key') || undefined}
          onclick={() => open(x)}
          onkeydown={(e) => onTabKey(e, i)}><Icon name={ICONS[x]} />{t(`picker.${x}`)}</button
        >
      {/each}
    </div>
  {/if}

  <div bind:this={content} id="{id}-panel" class="content" role={TABS.length > 1 ? 'tabpanel' : undefined} aria-labelledby={TABS.length > 1 ? `${id}-${tab}` : undefined}>
    {#if tab === 'key'}
      <PressBox bind:this={box} first={first === 'key'} onpick={(p) => picker.pick({ kind: 'key', name: p.name, mods: single ? [] : p.mods })} />
      <KeyList {value} {single} onpick={(a) => picker.pick(a)} />
    {:else if tab === 'layer'}
      <div class="list space-y-4">
        {#if others.length}
          {#if layers === 'either'}
            <Segmented
              bare
              label={t('picker.how')}
              options={[
                { value: 'hold' as const, label: t('picker.whileHeld') },
                { value: 'switch' as const, label: t('picker.switchTo') },
              ]}
              value={how}
              onchange={(v) => (how = v)}
            />
          {/if}
          <p class="text-sm text-muted">{t(`picker.layerHint.${how}`)}</p>
          <div class="flex flex-wrap gap-1.5">
            {#each others as l (l.name)}
              {@const a = opens(l.name)}
              {@const on = value?.kind === a.kind && 'layer' in value && value.layer === l.name}
              <button type="button" class={on ? 'btn-on' : 'btn'} aria-current={on ? 'true' : undefined} onclick={() => picker.pick(a)}
                ><span class="size-2.5 shrink-0 rounded-full" style:background={l.color ?? 'var(--border-strong)'} aria-hidden="true"></span>{l.name}</button
              >
            {/each}
          </div>
        {:else}
          <p class="text-sm"><Rich key="picker.noLayers" /></p>
        {/if}
      </div>
    {:else}
      <SpecialList {level} />
    {/if}
  </div>

  {#if timing.length || level.none}
    <div class="foot">
      {#if timing.length}
        <details class="min-w-0 flex-1 text-sm">
          <summary class="min-h-9 w-fit cursor-pointer py-2 font-medium">{t('picker.timing')}</summary>
          <div class="grid gap-4 pt-1 sm:grid-cols-2">
            {#each timing as time (time.label)}<MsSlider {...time} />{/each}
          </div>
        </details>
      {/if}
      {#if level.none}
        <button type="button" class="btn ml-auto" onclick={() => picker.leaveEmpty()}>{level.none.label}</button>
      {/if}
    </div>
  {/if}
</div>

<style>
  /* The tabs, the box and the search stay where they are. Only the list moves. */
  .level,
  .content {
    display: flex;
    min-height: 0;
    flex: 1;
    flex-direction: column;
    gap: 1rem;
  }
  .content :global(.list) {
    min-height: 0;
    flex: 1;
    overflow-y: auto;
    overscroll-behavior: contain;
    /* Room for the focus outline, which would be cut off at the edge. */
    margin: -0.25rem -0.5rem;
    padding: 0.25rem 0.5rem;
  }
  .foot {
    display: flex;
    flex-shrink: 0;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 0.5rem;
    border-top: 1px solid var(--border);
    padding-top: 1rem;
  }
  /* Too low for that, for example at 200% zoom: everything scrolls together. */
  @media (max-height: 30rem) {
    .level,
    .content,
    .content :global(.list) {
      flex: none;
      overflow: visible;
    }
  }
</style>
