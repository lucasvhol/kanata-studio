<!-- Choose, add, rename, colour and delete layers, above the keyboard. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  import { t } from '../i18n/index.svelte';
  import { appsUsing, nextColor, toLayerName } from '../layers';
  import { runner } from '../runner.svelte';
  import { studio } from '../state.svelte';
  import { isReachable } from '../summary';
  import { ui } from '../ui.svelte';
  import Icon from './Icon.svelte';
  import Rich from './Rich.svelte';

  /** Buttons at the end of the row. */
  let { tools }: { tools?: Snippet } = $props();

  let editing = $state<'none' | 'add' | 'rename'>('none');
  let draft = $state('');
  let bar = $state<HTMLElement>();

  let layers = $derived(studio.project?.layers ?? []);
  let active = $derived(studio.activeLayer);
  let apps = $derived(studio.project ? appsUsing(studio.project, active) : []);
  let unreachable = $derived(!studio.isBase && !!studio.project && !isReachable(studio.project, active));

  function edit(what: 'add' | 'rename') {
    draft = what === 'rename' ? active : '';
    editing = what;
  }

  /** The form disappears, so put focus back on the current layer. */
  function done() {
    editing = 'none';
    queueMicrotask(() => bar?.querySelector<HTMLElement>('[aria-current]')?.focus());
  }

  async function submit() {
    const name = toLayerName(draft);
    if (!name) return;
    if (editing === 'add') {
      if (!(await studio.apply({ kind: 'add-layer', name, color: nextColor(studio.project) }))) return;
      studio.activeLayer = name;
    } else if (name !== active) {
      const from = active;
      if (!(await studio.apply({ kind: 'rename-layer', from, to: name }))) return;
      studio.activeLayer = name;
    }
    done();
  }

  async function remove() {
    const layer = active;
    if (!(await studio.apply({ kind: 'remove-layer', name: layer }))) return;
    ui.notify(t('layers.deleted', { layer }), { label: t('common.undo'), run: () => studio.undo() });
    done();
  }

  function focus(node: HTMLInputElement) {
    node.focus();
    node.select();
  }
</script>

<section bind:this={bar} class="space-y-2" aria-label={t('layers.label')}>
  <div class="flex items-start gap-3">
    <div class="flex min-w-0 flex-1 flex-wrap items-center gap-1" data-tour="layers">
      {#each layers as l (l.name)}
        {@const on = active === l.name}
        <button
          class="tab"
          class:on
          style:--layer={l.color}
          aria-current={on ? 'true' : undefined}
          onclick={() => (studio.activeLayer = l.name)}
        >
          {#if l.color}<span class="size-2.5 rounded-full" style:background={l.color} aria-hidden="true"></span>{/if}
          {l.name}
          {#if runner.state.activeLayer === l.name}
            <span class="flex items-center gap-1 text-xs font-semibold text-ok"
              ><span class="size-1.5 rounded-full bg-ok" aria-hidden="true"></span>{t('layers.live')}</span
            >
          {/if}
        </button>
      {/each}
      <button class="btn-quiet" aria-expanded={editing === 'add'} onclick={() => (editing === 'add' ? done() : edit('add'))}
        ><Icon name="plus" />{t('layers.new')}</button
      >
    </div>
    {#if tools}<div class="flex shrink-0 items-center gap-1.5">{@render tools()}</div>{/if}
  </div>

  {#if editing !== 'none'}
    {#key editing}
      <form
        class="flex flex-wrap items-end gap-2 rounded-lg bg-panel p-3"
        onsubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label class="text-sm">
          <span class="mb-1 block font-medium">{editing === 'add' ? t('layers.newName') : t('layers.renameLabel', { layer: active })}</span>
          <input
            class="field w-64"
            placeholder={editing === 'add' ? t('layers.newPlaceholder') : ''}
            bind:value={draft}
            use:focus
            onkeydown={(e) => {
              if (e.key === 'Escape') done();
            }}
          />
        </label>
        <button class="btn-primary" disabled={!draft.trim()}>{editing === 'add' ? t('layers.add') : t('common.save')}</button>
        <button type="button" class="btn" onclick={done}>{t('common.cancel')}</button>
      </form>
    {/key}
  {/if}

  <div class="flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-1">
    <p class="min-w-0 flex-1 basis-80 text-sm text-muted">
      {#if studio.isBase}
        <Rich key="layers.explainBase" params={{ layer: active }} />
      {:else if apps.length}
        <Rich key="layers.explainApp" params={{ layer: active, apps: apps.map((a) => a.name).join(', '), base: studio.baseLayer }} />
      {:else if unreachable}
        <Rich key="layers.unreachable" params={{ base: studio.baseLayer }} />
      {:else}
        <Rich key="layers.explainOther" params={{ layer: active, base: studio.baseLayer }} />
      {/if}
    </p>
    {#if !studio.isBase || ui.advanced}
      {@const color = studio.layerColor(active)}
      <div class="flex flex-wrap items-center gap-0.5">
        {#if runner.state.tcpConnected && runner.state.layerNames.includes(active) && runner.state.activeLayer !== active}
          <button class="btn-quiet" onclick={() => runner.changeLayer(active)}>{t('layers.use')}</button>
        {/if}
        <button class="btn-quiet" onclick={() => edit('rename')}><Icon name="rename" />{t('layers.rename')}</button>
        <label class="btn-quiet colour">
          <span class="size-3.5 rounded-full" style:background={color ?? 'var(--border-strong)'}></span>
          {t('layers.colour')}
          <input
            type="color"
            class="sr-only"
            aria-label={t('layers.colourOf', { layer: active })}
            value={color ?? '#888888'}
            onchange={(e) => studio.apply({ kind: 'set-layer-color', name: active, color: e.currentTarget.value })}
          />
        </label>
        {#if !studio.isBase}
          <button class="btn-quiet hover:text-err" onclick={remove}><Icon name="delete" />{t('layers.delete')}</button>
        {/if}
      </div>
    {/if}
  </div>
</section>

<style>
  .tab {
    position: relative;
    display: flex;
    min-height: 2.25rem;
    align-items: center;
    gap: 0.5rem;
    border-radius: 0.375rem;
    padding-inline: 0.875rem;
    font-size: var(--text-sm);
    font-weight: 500;
    color: var(--muted);
    cursor: pointer;
  }
  .tab:hover {
    background: var(--fill);
    color: var(--fg);
  }
  .on,
  .on:hover {
    background: var(--panel);
    color: var(--fg);
    font-weight: 600;
  }
  .on::after {
    content: '';
    position: absolute;
    inset: auto 0.875rem 0.1875rem;
    height: 3px;
    border-radius: 2px;
    background: var(--layer, var(--ink));
  }
  .colour:has(:focus-visible) {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
  }
</style>
