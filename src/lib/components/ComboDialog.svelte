<!-- Add, change or delete one combo. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { t } from '../i18n/index.svelte';
  import { keyLabel } from '../keys';
  import { picker } from '../picker.svelte';
  import { studio } from '../state.svelte';
  import type { Action, Combo } from '../types';
  import { ui } from '../ui.svelte';
  import ActionField from './ActionField.svelte';
  import Modal from './Modal.svelte';
  import MsSlider from './MsSlider.svelte';

  let keys = $state<string[]>([]);
  let action = $state<Action | undefined>();
  let timeoutMs = $state(50);

  let index = $derived(ui.comboOpen ?? -1);
  let combos = $derived(studio.project?.combos ?? []);
  let layers = $derived((studio.project?.layers.length ?? 0) > 1);

  // Start from the stored combo each time the window opens.
  $effect(() => {
    if (ui.comboOpen === null) return;
    const c = untrack(() => combos[index]);
    keys = [...(c?.keys ?? [])];
    action = c?.action;
    timeoutMs = c?.timeoutMs ?? 50;
  });

  const close = () => (ui.comboOpen = null);
  const store = (next: Combo[]) => studio.apply({ kind: 'set-combos', combos: next });

  async function save() {
    if (keys.length < 2 || !action) return;
    const combo = { keys: [...keys], action, timeoutMs };
    if (await store(index < 0 ? [...combos, combo] : combos.map((c, i) => (i === index ? combo : c)))) close();
  }

  async function remove() {
    const names = combos[index]!.keys.map(keyLabel).join(' + ');
    if (!(await store(combos.filter((_, i) => i !== index)))) return;
    close();
    ui.notify(t('combos.deleted', { keys: names }), { label: t('common.undo'), run: () => studio.undo() });
  }

  const addKey = () =>
    picker.showKey(t('combos.pickKey'), (k) => {
      if (!keys.includes(k)) keys = [...keys, k];
    });
</script>

<Modal open={ui.comboOpen !== null} title={index < 0 ? t('combos.new') : t('combos.changeTitle')} width="w-[36rem]" onclose={close}>
  <div class="space-y-5 text-sm">
    <fieldset>
      <legend class="mb-1.5 font-medium">{t('combos.keys')}</legend>
      <div class="flex flex-wrap items-center gap-2">
        {#each keys as k, i (k)}
          {#if i}<span class="font-semibold text-muted" aria-hidden="true">+</span>{/if}
          <span class="flex items-center rounded-lg border-2 border-border-strong pl-3 text-base font-semibold">
            {keyLabel(k)}
            <button
              class="grid size-9 place-items-center rounded-lg text-muted hover:text-fg"
              aria-label={t('field.clear', { name: keyLabel(k) })}
              onclick={() => (keys = keys.filter((x) => x !== k))}><span aria-hidden="true">✕</span></button
            >
          </span>
        {/each}
        <button class={keys.length < 2 ? 'btn-primary' : 'btn'} onclick={addKey}><span aria-hidden="true">+</span> {t('combos.addKey')}</button>
      </div>
      <p class="mt-2 text-xs text-muted">{t('combos.hint')}</p>
    </fieldset>

    <ActionField label={t('combos.result')} title={t('combos.pickResult')} value={action} {layers} onchange={(a) => (action = a)} />

    {#if ui.advanced}
      <MsSlider label={t('combos.time')} value={timeoutMs} min={20} max={300} step={5} onchange={(ms) => (timeoutMs = ms)} />
    {/if}
  </div>
  {#snippet footer()}
    {#if index >= 0}<button class="btn-quiet hover:!text-err" onclick={remove}>{t('combos.delete')}</button>{/if}
    <button class="btn ml-auto" onclick={close}>{t('common.cancel')}</button>
    <button class="btn-primary" disabled={keys.length < 2 || !action} onclick={save}>{t('combos.save')}</button>
  {/snippet}
</Modal>
