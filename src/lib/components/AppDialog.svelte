<!-- Choose programs and what the keyboard does in them. -->
<script lang="ts">
  import { untrack } from 'svelte';

  import { saveAndApply } from '../actions';
  import { backend } from '../api';
  import { t } from '../i18n/index.svelte';
  import { icons } from '../icons.svelte';
  import { appsUsing, freeLayerName, nextColor, removeApp } from '../layers';
  import { runner } from '../runner.svelte';
  import { studio } from '../state.svelte';
  import type { AppProfile, AppProgram, Intent, OpenProgram } from '../types';
  import { ui } from '../ui.svelte';
  import Modal from './Modal.svelte';
  import ProgramIcon from './ProgramIcon.svelte';

  /** Choice in the list of layers that makes a new one. */
  const NEW = '';

  let name = $state('');
  let chosen = $state<AppProgram[]>([]);
  /** `null` until the user decides. Until then it depends on the programs. */
  let choice = $state<'layer' | 'off' | null>(null);
  let layer = $state(NEW);
  let combos = $state(true);
  /** What can be ticked. `null` while looking. */
  let found = $state<OpenProgram[] | null>(null);
  let search = $state('');

  let index = $derived(ui.appOpen ?? -1);
  let apps = $derived(studio.project?.apps ?? []);
  let layers = $derived((studio.project?.layers ?? []).slice(1));
  let game = $derived(chosen.some((p) => p.game));
  let what = $derived(choice ?? (game ? 'off' : 'layer'));
  let shownName = $derived(name.trim() || (chosen[0]?.name ?? ''));

  const same = (a: { exe: string }, b: { exe: string }) => a.exe.toLowerCase() === b.exe.toLowerCase();
  /** Programs already in the entry stay in the list, even if they are closed. */
  let list = $derived([
    ...chosen.filter((c) => !found?.some((f) => same(f, c))).map((c) => ({ ...c, title: '', icon: null })),
    ...(found ?? []),
  ]);
  let shown = $derived.by(() => {
    const text = search.trim().toLowerCase();
    return list.filter((p) => [p.name, p.title, p.exe].some((x) => x.toLowerCase().includes(text)));
  });
  /** Games first, because they are what most people look for. */
  let groups = $derived(
    [
      { title: t('apps.games'), programs: shown.filter((p) => p.game) },
      { title: t('apps.others'), programs: shown.filter((p) => !p.game) },
    ].filter((g) => g.programs.length),
  );
  const elsewhere = (p: { exe: string }) => apps.find((a, i) => i !== index && a.programs.some((x) => same(x, p)));

  async function look() {
    found = null;
    try {
      found = await backend.openPrograms();
      icons.learn(found);
    } catch (e) {
      found = [];
      ui.fail(e);
    }
  }

  // Start from the stored entry each time the window opens.
  $effect(() => {
    if (ui.appOpen === null) return;
    untrack(() => {
      const a = apps[index];
      name = a?.name ?? '';
      chosen = [...(a?.programs ?? [])];
      choice = a?.keys.kind ?? null;
      layer = a?.keys.kind === 'layer' ? a.keys.layer : NEW;
      combos = a?.keys.kind === 'layer' ? a.keys.combos : true;
      search = '';
      void look();
    });
  });

  const close = () => (ui.appOpen = null);

  function toggle(p: OpenProgram, on: boolean) {
    chosen = on ? [...chosen, { exe: p.exe, name: p.name, game: p.game }] : chosen.filter((c) => !same(c, p));
  }

  async function pick() {
    try {
      const p = await backend.pickProgram();
      if (!p || chosen.some((c) => same(c, p))) return;
      icons.learn([p]);
      search = '';
      const other = elsewhere(p);
      if (other) ui.notify(t('apps.usedIn', { name: other.name }));
      else toggle(p, true);
    } catch (e) {
      ui.fail(e);
    }
  }

  async function save() {
    const project = studio.project;
    if (!project || !chosen.length) return;
    const intents: Intent[] = [];
    let target = layer;
    if (what === 'layer' && target === NEW) {
      target = freeLayerName(project, shownName);
      intents.push({ kind: 'add-layer', name: target, color: nextColor(project) });
    }
    const app: AppProfile = {
      name: shownName,
      programs: chosen,
      keys: what === 'off' ? { kind: 'off' } : { kind: 'layer', layer: target, combos },
    };
    intents.push({ kind: 'set-apps', apps: index < 0 ? [...apps, app] : apps.map((a, i) => (i === index ? app : a)) });
    if (!(await studio.apply({ kind: 'batch', intents }))) return;
    icons.keep(studio.project?.apps ?? []);
    close();
    if (!runner.settings?.perApp) await runner.set({ perApp: true });
    if (what === 'layer') {
      studio.activeLayer = target;
      ui.notify(t('apps.nowKeys', { name: app.name }));
    } else ui.notify(t('apps.nowSave'), { label: t('header.save'), run: saveAndApply });
  }

  async function remove() {
    const project = studio.project;
    const app = apps[index];
    if (!project || !app || !(await studio.apply(removeApp(project, index)))) return;
    close();
    ui.notify(t('apps.deleted', { name: app.name }), { label: t('common.undo'), run: () => studio.undo() });
  }
</script>

{#snippet step(number: number, title: string)}
  <span class="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-sm font-semibold text-accent-fg" aria-hidden="true">{number}</span>
  <span class="text-base font-semibold">{title}</span>
{/snippet}

{#snippet option(value: 'layer' | 'off', title: string, body: string)}
  <label
    class="card flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3 {what === value
      ? 'border-accent bg-[var(--key-changed)]'
      : 'border-border-strong hover:border-accent'}"
  >
    <svg viewBox="0 0 24 24" class="size-8 shrink-0 text-accent" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
      {#if value === 'layer'}
        <rect x="2" y="6" width="20" height="12" rx="2.5" />
        <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M6.5 14h11" />
      {:else}
        <path d="M12 3v9M7 6.3a8 8 0 1 0 10 0" />
      {/if}
    </svg>
    <span class="min-w-0 flex-1"
      ><span class="block font-semibold">{title}</span><span class="mt-0.5 block text-xs text-muted">{body}</span></span
    >
    <input
      type="radio"
      name="app-keys"
      class="mt-0.5 size-4 shrink-0 accent-[var(--accent)]"
      checked={what === value}
      onchange={() => (choice = value)}
    />
  </label>
{/snippet}

{#snippet tile(p: OpenProgram)}
  {@const other = elsewhere(p)}
  {@const on = chosen.some((c) => same(c, p))}
  {@const about = other ? t('apps.usedIn', { name: other.name }) : p.title !== p.name ? p.title : ''}
  <label
    title={[p.title, p.exe].filter(Boolean).join(' · ')}
    class="card flex min-h-16 items-center gap-3 rounded-xl border-2 px-3 py-2 {other
      ? 'border-border bg-panel text-muted'
      : on
        ? 'cursor-pointer border-accent bg-[var(--key-changed)]'
        : 'cursor-pointer border-border-strong bg-panel hover:border-accent'}"
  >
    <ProgramIcon exe={p.exe} name={p.name} />
    <span class="min-w-0 flex-1">
      <span class="line-clamp-2 leading-snug font-semibold break-words">{p.name}</span>
      {#if about}<span class="block truncate text-xs text-muted">{about}</span>{/if}
    </span>
    <input
      type="checkbox"
      class="size-4 shrink-0 accent-[var(--accent)]"
      checked={on}
      disabled={!!other}
      onchange={(e) => toggle(p, e.currentTarget.checked)}
    />
  </label>
{/snippet}

<Modal open={ui.appOpen !== null} title={index < 0 ? t('apps.new') : t('apps.changeTitle')} width="w-[54rem]" onclose={close}>
  <div class="space-y-5 text-sm">
    <fieldset>
      <legend class="mb-2 flex items-center gap-2.5">{@render step(1, t('apps.programs'))}</legend>
      <div class="mb-3 flex flex-wrap items-center gap-2">
        <input
          type="search"
          class="field min-w-48 flex-1"
          placeholder={t('apps.search')}
          aria-label={t('apps.search')}
          bind:value={search}
        />
        <button class="btn" disabled={found === null} onclick={look}><span aria-hidden="true">⟳</span> {t('apps.lookAgain')}</button>
        <button class="btn" onclick={pick}><span aria-hidden="true">+</span> {t('apps.pickFile')}</button>
      </div>
      <!-- Scrolls on its own, so the next steps stay in view. -->
      <div class="max-h-56 space-y-3 overflow-y-auto rounded-xl bg-panel-2 p-3 [scrollbar-width:thin]" aria-busy={found === null}>
        {#each groups as g (g.title)}
          <section aria-label={g.title}>
            {#if groups.length > 1}<h3 class="mb-2 text-xs font-semibold text-muted">{g.title}</h3>{/if}
            <div class="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-2">
              {#each g.programs as p (p.exe.toLowerCase())}{@render tile(p)}{/each}
            </div>
          </section>
        {:else}
          <p class="p-3 text-center text-muted">
            {found === null ? t('apps.looking') : search.trim() ? t('apps.noMatch', { text: search.trim() }) : t('apps.noneOpen')}
          </p>
        {/each}
      </div>
      <p class="mt-2 min-h-5 text-muted" aria-live="polite">
        {#if chosen.length}{t('apps.chosen')} <b class="font-semibold text-fg">{chosen.map((c) => c.name).join(', ')}</b>{:else}{t('apps.programsHint')}{/if}
      </p>
    </fieldset>

    <fieldset>
      <legend class="mb-2 flex items-center gap-2.5">{@render step(2, t('apps.what'))}</legend>
      <div class="grid grid-cols-[repeat(auto-fit,minmax(16rem,1fr))] gap-3">
        {@render option('layer', t('apps.other'), t('apps.otherHint'))}
        {@render option('off', t('apps.off'), t('apps.offHint'))}
      </div>
      <div aria-live="polite">
        {#if what === 'layer' && game}
          <p class="mt-3 flex gap-2.5 border-l-4 border-accent py-1 pl-3">
            <span class="font-bold text-accent" aria-hidden="true">!</span>
            <span><b class="font-semibold">{t('apps.gameTitle')}</b> {t('apps.gameBody')}</span>
          </p>
        {:else if what === 'off' && runner.settings && runner.settings.mode !== 'child-process'}
          <p class="mt-3 border-l-4 border-accent py-1 pl-3">{t('apps.offNeedsApp', { setting: t('settings.how') })}</p>
        {/if}
      </div>
      {#if what === 'layer' && studio.project?.combos.length}
        <label class="mt-3 flex cursor-pointer items-center gap-2.5">
          <input type="checkbox" class="size-4 accent-[var(--accent)]" bind:checked={combos} />
          {t('apps.combos')}
        </label>
      {/if}
      {#if what === 'layer' && ui.advanced && layers.length}
        <label class="mt-3 flex flex-wrap items-center gap-2.5">
          <span class="font-medium">{t('apps.layer')}</span>
          <select class="field" bind:value={layer}>
            <option value={NEW}>{t('apps.newLayer')}</option>
            {#each layers as l (l.name)}<option value={l.name}>{l.name}</option>{/each}
          </select>
        </label>
      {/if}
    </fieldset>

    <label class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <span class="flex items-center gap-2.5">{@render step(3, t('apps.name'))}</span>
      <input class="field min-w-56 flex-1" placeholder={chosen[0]?.name ?? t('apps.namePlaceholder')} maxlength="60" bind:value={name} />
    </label>
  </div>
  {#snippet footer()}
    {#if index >= 0}<button class="btn-quiet hover:!text-err" onclick={remove}>{t('apps.delete')}</button>{/if}
    <button class="btn ml-auto" onclick={close}>{t('common.cancel')}</button>
    <button class="btn-primary" disabled={!chosen.length} onclick={save}>{t('common.save')}</button>
  {/snippet}
</Modal>

<style>
  .card:has(:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
