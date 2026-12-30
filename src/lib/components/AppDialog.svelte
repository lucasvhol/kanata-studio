<!-- Choose programs and what the keyboard does in them. -->
<script lang="ts">
  import { untrack } from 'svelte';

  import { saveAndApply } from '../actions';
  import { backend } from '../api';
  import { t } from '../i18n/index.svelte';
  import { appsUsing, freeLayerName, nextColor, removeApp } from '../layers';
  import { runner } from '../runner.svelte';
  import { studio } from '../state.svelte';
  import type { AppProfile, AppProgram, Intent, OpenProgram } from '../types';
  import { ui } from '../ui.svelte';
  import Modal from './Modal.svelte';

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

  let index = $derived(ui.appOpen ?? -1);
  let apps = $derived(studio.project?.apps ?? []);
  let layers = $derived((studio.project?.layers ?? []).slice(1));
  let game = $derived(chosen.some((p) => p.game));
  let what = $derived(choice ?? (game ? 'off' : 'layer'));
  let shownName = $derived(name.trim() || (chosen[0]?.name ?? ''));

  const same = (a: { exe: string }, b: { exe: string }) => a.exe.toLowerCase() === b.exe.toLowerCase();
  /** Programs already in the entry stay in the list, even if they are closed. */
  let list = $derived([
    ...chosen.filter((c) => !found?.some((f) => same(f, c))).map((c) => ({ ...c, title: '' })),
    ...(found ?? []),
  ]);
  const elsewhere = (p: { exe: string }) => apps.find((a, i) => i !== index && a.programs.some((x) => same(x, p)));

  async function look() {
    found = null;
    try {
      found = await backend.openPrograms();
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

{#snippet option(value: 'layer' | 'off', title: string, body: string)}
  <label class="flex cursor-pointer gap-3 rounded-xl border-2 p-3 {what === value ? 'border-accent' : 'border-border-strong'}">
    <input
      type="radio"
      name="app-keys"
      class="mt-1 size-4 accent-[var(--accent)]"
      checked={what === value}
      onchange={() => (choice = value)}
    />
    <span><span class="block font-medium">{title}</span><span class="block text-xs text-muted">{body}</span></span>
  </label>
{/snippet}

<Modal open={ui.appOpen !== null} title={index < 0 ? t('apps.new') : t('apps.changeTitle')} width="w-[40rem]" onclose={close}>
  <div class="space-y-5 text-sm">
    <fieldset>
      <legend class="font-medium">{t('apps.programs')}</legend>
      <p class="mt-0.5 mb-2 text-xs text-muted">{t('apps.programsHint')}</p>
      <!-- Scrolls on its own, so the choices below stay in view. -->
      <div class="max-h-44 overflow-y-auto rounded-xl border border-border-strong p-1" aria-busy={found === null}>
        {#each list as p (p.exe.toLowerCase())}
          {@const other = elsewhere(p)}
          <label class="flex items-start gap-3 rounded-lg px-2 py-1.5 {other ? 'text-muted' : 'cursor-pointer hover:bg-panel-2'}">
            <input
              type="checkbox"
              class="mt-0.5 size-4 shrink-0 accent-[var(--accent)]"
              checked={chosen.some((c) => same(c, p))}
              disabled={!!other}
              onchange={(e) => toggle(p, e.currentTarget.checked)}
            />
            <span class="min-w-0">
              <span class="block break-words">{p.name}</span>
              <span class="block text-xs break-words text-muted">
                {other ? t('apps.usedIn', { name: other.name }) : p.title && p.title !== p.name ? `${p.title} · ${p.exe}` : p.exe}
              </span>
            </span>
          </label>
        {:else}
          <p class="p-2 text-muted">{found ? t('apps.noneOpen') : t('apps.looking')}</p>
        {/each}
      </div>
      <div class="mt-2 flex flex-wrap gap-2">
        <button class="btn" disabled={found === null} onclick={look}>{t('apps.lookAgain')}</button>
        <button class="btn" onclick={pick}>{t('apps.pickFile')}</button>
      </div>
    </fieldset>

    <label class="block">
      <span class="mb-1 block font-medium">{t('apps.name')}</span>
      <input class="field w-full max-w-sm" placeholder={chosen[0]?.name ?? t('apps.namePlaceholder')} maxlength="60" bind:value={name} />
    </label>

    <fieldset class="space-y-2">
      <legend class="mb-1.5 font-medium">{t('apps.what')}</legend>
      {@render option('layer', t('apps.other'), t('apps.otherHint'))}
      <!-- Right below the choice it is about, so it cannot be missed. -->
      <div aria-live="polite">
        {#if what === 'layer' && game}
          <p class="ml-4 flex gap-2.5 border-l-4 border-accent py-1 pl-3"><span class="font-bold text-accent" aria-hidden="true">!</span><span><b class="font-semibold">{t('apps.gameTitle')}</b> {t('apps.gameBody')}</span></p>
        {/if}
      </div>
      {@render option('off', t('apps.off'), t('apps.offHint'))}
      {#if what === 'off' && runner.settings && runner.settings.mode !== 'child-process'}
        <p class="ml-4 border-l-4 border-accent py-1 pl-3">{t('apps.offNeedsApp', { setting: t('settings.how') })}</p>
      {/if}
    </fieldset>

    {#if what === 'layer'}
      {#if ui.advanced && layers.length}
        <label class="block">
          <span class="mb-1 block font-medium">{t('apps.layer')}</span>
          <select class="field" bind:value={layer}>
            <option value={NEW}>{t('apps.newLayer')}</option>
            {#each layers as l (l.name)}<option value={l.name}>{l.name}</option>{/each}
          </select>
        </label>
      {/if}
      {#if studio.project?.combos.length}
        <label class="flex cursor-pointer items-center gap-2.5">
          <input type="checkbox" class="size-4 accent-[var(--accent)]" bind:checked={combos} />
          {t('apps.combos')}
        </label>
      {/if}
    {/if}
  </div>
  {#snippet footer()}
    {#if index >= 0}<button class="btn-quiet hover:!text-err" onclick={remove}>{t('apps.delete')}</button>{/if}
    <button class="btn ml-auto" onclick={close}>{t('common.cancel')}</button>
    <button class="btn-primary" disabled={!chosen.length} onclick={save}>{t('common.save')}</button>
  {/snippet}
</Modal>
