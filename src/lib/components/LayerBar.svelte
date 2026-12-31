<!-- Choose, add, rename, colour and delete layers, above the pictures. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { nextColor, toLayerName } from '../layers';
  import { runner } from '../runner.svelte';
  import { studio } from '../state.svelte';
  import { ui } from '../ui.svelte';
  import Icon from './Icon.svelte';
  import Menu, { type MenuItem } from './Menu.svelte';

  let editing = $state<'none' | 'add' | 'rename'>('none');
  let draft = $state('');
  let bar = $state<HTMLElement>();
  let colour = $state<HTMLInputElement>();

  let layers = $derived(studio.project?.layers ?? []);
  let active = $derived(studio.activeLayer);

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

  let live = $derived(runner.state);
  /** Only worth saying if it is not the layer in the picture. */
  let inUse = $derived(layers.find((l) => l.name === live.activeLayer && l.name !== active)?.name);
  let options = $derived<MenuItem[]>([
    ...(live.tcpConnected && live.layerNames.includes(active) && live.activeLayer !== active
      ? [{ icon: 'layer' as const, label: t('layers.use'), run: () => runner.changeLayer(active) }]
      : []),
    { icon: 'rename', label: t('layers.rename'), run: () => edit('rename') },
    { icon: 'colour', label: t('layers.colour'), run: () => colour?.showPicker() },
    ...(studio.isBase ? [] : [{ icon: 'delete' as const, label: t('layers.delete'), danger: true, run: remove }]),
  ]);

  function focus(node: HTMLInputElement) {
    node.focus();
    node.select();
  }
</script>

<section bind:this={bar} class="space-y-2" aria-label={t('layers.label')}>
  <div class="flex min-w-0 flex-wrap items-center gap-1" data-tour="layers">
    {#each layers as l (l.name)}
      {@const on = active === l.name}
      <div class="tab" class:on style:--layer={l.color}>
        <button class="name" aria-current={on ? 'true' : undefined} onclick={() => (studio.activeLayer = l.name)}>
          {#if l.color}<span class="size-2.5 rounded-full" style:background={l.color} aria-hidden="true"></span>{/if}
          <span class="text" data-text={l.name}>{l.name}</span>
          {#if inUse === l.name}<span class="use">{t('layers.live')}</span>{/if}
        </button>
        {#if on}<Menu label={t('layers.options', { layer: l.name })} items={options} icon="open" button="btn-icon !size-7" align="left" />{/if}
      </div>
    {/each}
    <div class="flex items-center">
      <button class="btn-quiet" aria-expanded={editing === 'add'} onclick={() => (editing === 'add' ? done() : edit('add'))}
        ><Icon name="plus" />{t('layers.new')}</button
      >
      <!-- The same width in every case, so that choosing a layer never adds a second line. -->
      {#if !inUse}<span class="use invisible ml-2" aria-hidden="true">{t('layers.live')}</span>{/if}
    </div>
    <!-- Opened from the options of a layer. -->
    <input
      bind:this={colour}
      type="color"
      class="sr-only"
      tabindex="-1"
      aria-hidden="true"
      value={studio.layerColor(active) ?? '#888888'}
      onchange={(e) => studio.apply({ kind: 'set-layer-color', name: active, color: e.currentTarget.value })}
    />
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

</section>

<style>
  .tab {
    position: relative;
    display: flex;
    align-items: center;
    border-radius: 0.375rem;
    color: var(--muted);
  }
  .name {
    display: flex;
    min-height: 2.25rem;
    align-items: center;
    gap: 0.5rem;
    border-radius: 0.375rem;
    padding-inline: 0.875rem;
    font-size: var(--text-sm);
    font-weight: 500;
    cursor: pointer;
  }
  /* As wide as when it is bold, so the tabs keep their places. */
  .text::after {
    content: attr(data-text) / '';
    display: block;
    height: 0;
    overflow: hidden;
    font-weight: 600;
    visibility: hidden;
  }
  .use {
    font-size: var(--text-xs);
    font-weight: 400;
    white-space: nowrap;
  }
  .tab:not(.on):hover {
    background: var(--fill);
    color: var(--fg);
  }
  .on {
    background: var(--panel);
    padding-right: 0.25rem;
    color: var(--fg);
  }
  .on .name {
    padding-right: 0.25rem;
    font-weight: 600;
  }
  .on::after {
    content: '';
    position: absolute;
    inset: auto 0.875rem 0.1875rem;
    height: 3px;
    border-radius: 2px;
    background: var(--layer, var(--ink));
    pointer-events: none;
  }
</style>
