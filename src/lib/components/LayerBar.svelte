<!-- Choose, add, rename, colour and delete layers, above the keyboard. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { runner } from '../runner.svelte';
  import { studio } from '../state.svelte';
  import { isReachable } from '../summary';
  import { ui } from '../ui.svelte';
  import Rich from './Rich.svelte';

  // Okabe-Ito: distinguishable with the common forms of colour blindness.
  // Layer names are always shown as text too, so colour is never the only cue.
  const PALETTE = ['#0072B2', '#E69F00', '#009E73', '#CC79A7', '#D55E00', '#56B4E9', '#F0E442'];

  let editing = $state<'none' | 'add' | 'rename'>('none');
  let draft = $state('');
  let bar = $state<HTMLElement>();

  let layers = $derived(studio.project?.layers ?? []);
  let active = $derived(studio.activeLayer);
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
    // Kanata separates words by spaces, so a layer name cannot contain any.
    const name = draft.trim().replace(/\s+/g, '-');
    if (!name) return;
    if (editing === 'add') {
      const color = PALETTE[(layers.length - 1) % PALETTE.length] ?? null;
      if (!(await studio.apply({ kind: 'add-layer', name, color }))) return;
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

<section bind:this={bar} class="space-y-2" aria-label={t('layers.label')} data-tour="layers">
  <div class="flex flex-wrap items-center gap-1.5">
    {#each layers as l (l.name)}
      {@const on = active === l.name}
      <button
        class="tab flex min-h-9 items-center gap-2 rounded-lg border-2 px-3 text-sm font-medium {on
          ? 'bg-panel text-fg'
          : 'border-transparent text-muted hover:bg-panel hover:text-fg'}"
        style:border-color={on ? (l.color ?? 'var(--accent)') : undefined}
        aria-current={on ? 'true' : undefined}
        onclick={() => (studio.activeLayer = l.name)}
      >
        {#if l.color}<span class="size-3 rounded-full border border-border-strong" style:background={l.color} aria-hidden="true"></span>{/if}
        {l.name}
        {#if runner.state.activeLayer === l.name}
          <span class="rounded bg-ok px-1.5 text-xs font-semibold text-accent-fg">{t('layers.live')}</span>
        {/if}
      </button>
    {/each}
    <button class="btn" aria-expanded={editing === 'add'} onclick={() => (editing === 'add' ? done() : edit('add'))}
      ><span aria-hidden="true">+</span> {t('layers.new')}</button
    >
  </div>

  {#if editing !== 'none'}
    {#key editing}
      <form
        class="flex flex-wrap items-end gap-2 rounded-xl border border-border-strong bg-panel p-3"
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

  <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
    <p class="min-w-0 flex-1 basis-80 text-sm text-muted">
      {#if studio.isBase}
        <Rich key="layers.explainBase" params={{ layer: active }} />
      {:else if unreachable}
        <Rich key="layers.unreachable" params={{ base: studio.baseLayer }} />
      {:else}
        <Rich key="layers.explainOther" params={{ layer: active, base: studio.baseLayer }} />
      {/if}
    </p>
    {#if !studio.isBase || ui.advanced}
      {@const color = studio.layerColor(active)}
      <div class="flex flex-wrap items-center gap-1.5">
        {#if runner.state.tcpConnected && runner.state.layerNames.includes(active) && runner.state.activeLayer !== active}
          <button class="btn-quiet" onclick={() => runner.changeLayer(active)}>{t('layers.use')}</button>
        {/if}
        <button class="btn-quiet" onclick={() => edit('rename')}>{t('layers.rename')}</button>
        <label class="btn-quiet colour flex cursor-pointer items-center gap-1.5">
          <span class="size-3.5 rounded-full border border-border-strong" style:background={color ?? 'var(--muted)'}></span>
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
          <button class="btn-quiet hover:!text-err" onclick={remove}>{t('layers.delete')}</button>
        {/if}
      </div>
    {/if}
  </div>
</section>

<style>
  .colour:has(:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
