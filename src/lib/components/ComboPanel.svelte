<!-- The keys of one combo and what they do together. -->
<script lang="ts">
  import { tick } from 'svelte';

  import { t } from '../i18n/index.svelte';
  import { keyLabel } from '../keys';
  import { picker, type Request } from '../picker.svelte';
  import { studio } from '../state.svelte';
  import type { Combo } from '../types';
  import { ui } from '../ui.svelte';
  import Icon from './Icon.svelte';
  import Panel from './Panel.svelte';
  import ValueButton from './ValueButton.svelte';

  type Draft = Pick<Combo, 'keys' | 'timeoutMs'> & Partial<Pick<Combo, 'action'>>;

  let combos = $derived(studio.project?.combos ?? []);
  let index = $derived(ui.comboOpen ?? -1);
  /** A new combo is only stored once it has two keys and something to do. */
  let draft = $state.raw<Draft>({ keys: [], timeoutMs: 50 });
  let combo = $derived<Draft>(combos[index] ?? draft);
  let name = $derived(combo.keys.map(keyLabel).join(' + '));

  // Undo can take the combo away that is open here.
  $effect(() => {
    if (index >= combos.length) ui.comboOpen = null;
  });

  const store = (next: Combo[]) => studio.apply({ kind: 'set-combos', combos: next });

  async function change(patch: Partial<Draft>) {
    const next = { ...combo, ...patch };
    if (index >= 0) await store(combos.map((c, i) => (i === index ? ({ ...c, ...next } as Combo) : c)));
    else if (next.keys.length > 1 && next.action && (await store([...combos, { ...next, action: next.action }]))) {
      ui.comboOpen = combos.length - 1;
      draft = { keys: [], timeoutMs: 50 };
    } else draft = next;
  }

  const button = (what: string) => document.querySelector<HTMLElement>(`[data-slot="${what}"]`);

  /** Choose the key at a place. One after the last is a new key. */
  function openKey(at: number) {
    const now = combo.keys[at];
    const request: Request = {
      title: t('picker.title', { name: name || t('combos.new'), row: t('combos.keys') }),
      single: true,
      value: now ? { kind: 'key', name: now, mods: [] } : undefined,
      onpick: async (a) => {
        if (a.kind !== 'key' || combo.keys.includes(a.name)) return;
        await change({ keys: now ? combo.keys.map((k) => (k === now ? a.name : k)) : [...combo.keys, a.name] });
        await tick();
        // On to what is still missing.
        if (!now) button(combo.keys.length > 1 && !combo.action ? 'result' : 'add')?.focus();
      },
      // Fewer than two keys are no combo.
      none:
        now && (index < 0 || combo.keys.length > 2)
          ? {
              label: t('field.clear', { name: keyLabel(now) }),
              run: async () => {
                await change({ keys: combo.keys.filter((k) => k !== now) });
                await tick();
                button('add')?.focus();
              },
            }
          : undefined,
    };
    picker.show(request);
  }

  function openAction() {
    picker.show({
      title: t('picker.title', { name: name || t('combos.new'), row: t('combos.action') }),
      value: combo.action,
      layers: 'either',
      recipes: true,
      onpick: (action) => change({ action }),
      timing: () => [{ label: t('combos.time'), value: combo.timeoutMs, min: 20, max: 300, step: 5, onchange: (timeoutMs) => change({ timeoutMs }) }],
    });
  }

  function close() {
    const from = index;
    ui.comboOpen = null;
    document.querySelector<HTMLElement>(`[data-combo="${from}"]`)?.focus();
  }

  async function remove() {
    const gone = name;
    if (!(await store(combos.filter((_, i) => i !== index)))) return;
    ui.comboOpen = null;
    document.querySelector<HTMLElement>('[data-combo="-1"]')?.focus();
    ui.notify(t('combos.deleted', { keys: gone }), { label: t('common.undo'), run: () => studio.undo() });
  }
</script>

<Panel label={t('combos.title')} title={name || t('combos.new')} onclose={close}>
  <div class="rows">
    <span id="combo-keys" class="text-sm font-medium">{t('combos.keys')}</span>
    <div class="flex flex-wrap items-center gap-1.5" role="group" aria-labelledby="combo-keys">
      {#each combo.keys as k, i (k)}
        <button type="button" class="cap cursor-pointer" aria-haspopup="dialog" onclick={() => openKey(i)}>{keyLabel(k)}</button>
      {/each}
      <button
        type="button"
        class="cap cap-empty cursor-pointer"
        aria-haspopup="dialog"
        aria-label={t('combos.addKey')}
        title={t('combos.addKey')}
        data-slot="add"
        onclick={() => openKey(combo.keys.length)}><Icon name="plus" /></button
      >
    </div>
    <span id="combo-action" class="text-sm font-medium">{t('combos.action')}</span>
    <ValueButton slot="result" labelledby="combo-action" value={combo.action} empty={t('field.choose')} onclick={openAction} />
  </div>
  {#if index >= 0}
    <button type="button" class="btn self-start" onclick={remove}>{t('combos.delete')}</button>
  {:else}
    <p class="text-xs text-muted">{t('combos.hint')}</p>
  {/if}
</Panel>
