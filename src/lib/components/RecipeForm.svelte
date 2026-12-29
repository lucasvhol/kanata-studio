<!-- The form of one special action. Nothing changes until "Use this". -->
<script lang="ts">
  import { t, type MessageKey } from '../i18n/index.svelte';
  import { MOD_LABEL, MOD_ORDER } from '../keys';
  import { parseAction, renderAction } from '../kbd';
  import { picker } from '../picker.svelte';
  import type { Field, Recipe, Value, Values } from '../recipes';
  import { studio } from '../state.svelte';
  import { actionPhrase } from '../summary';
  import type { Action, Mod } from '../types';
  import { ui } from '../ui.svelte';
  import ActionField from './ActionField.svelte';
  import MsSlider from './MsSlider.svelte';
  import Rich from './Rich.svelte';
  import Segmented from './Segmented.svelte';

  /** `initial` is what the key does now, if it was made with this form. */
  let { recipe, initial }: { recipe: Recipe; initial: Values | undefined } = $props();

  // The parent creates a new form for every key, recipe and stored action.
  // svelte-ignore state_referenced_locally
  let values = $state<Values>({ ...recipe.defaults, ...initial });
  let code = $derived(recipe.build($state.snapshot(values) as Values));
  let used = $derived(!!studio.selectedAction && renderAction(studio.selectedAction) === code);

  const MOD_KEY: Record<Mod, string> = { ctrl: 'lctl', shift: 'lsft', alt: 'lalt', altgr: 'ralt', meta: 'lmet' };
  let layers = $derived((studio.project?.layers ?? []).map((l) => l.name).filter((l) => l !== studio.activeLayer));

  const set = (id: string, v: Value) => (values = { ...values, [id]: v });
  const label = (f: Field) => t(`field.${f.id}` as MessageKey);
  function choiceLabel(group: string, option: string): string {
    if (group === 'direction') return t(`direction.${option}` as MessageKey);
    if (group === 'speed') return t(`speed.${option}` as MessageKey);
    return MOD_LABEL[option as Mod] ?? option; // recording numbers stay as they are
  }
  const phrase = (a: Action) => actionPhrase(a, studio.project ?? undefined);
  const isKey = (v: Value, name: string) => typeof v === 'object' && !Array.isArray(v) && v.kind === 'key' && v.name === name;
  const isLayer = (v: Value, layer: string) =>
    typeof v === 'object' && !Array.isArray(v) && v.kind === 'layer-while-held' && v.layer === layer;

  function use() {
    if (code) void studio.setAction(parseAction(code));
  }
</script>

{#snippet toggle(text: string, on: boolean, onclick: () => void)}
  <button type="button" class={on ? 'btn-on' : 'btn'} aria-pressed={on} {onclick}>{text}</button>
{/snippet}

<form
  class="space-y-5"
  onsubmit={(e) => {
    e.preventDefault();
    use();
  }}
>
  <div class="space-y-2 text-sm">
    <p><Rich key={`recipe.${recipe.id}.body`} /></p>
    <p class="text-muted">{t('recipe.example', { example: t(`recipe.${recipe.id}.example`) })}</p>
  </div>

  {#each recipe.fields as f (f.id)}
    {@const v = values[f.id]}
    {#if f.kind === 'text'}
      <label class="block text-sm">
        <span class="mb-1 block font-medium">{label(f)}</span>
        <textarea class="field h-20 w-full" maxlength="300" value={String(v)} oninput={(e) => set(f.id, e.currentTarget.value)}></textarea>
      </label>
    {:else if f.kind === 'ms'}
      <MsSlider label={label(f)} value={Number(v)} min={f.min} max={f.max} step={f.step} onchange={(ms) => set(f.id, ms)} />
    {:else if f.kind === 'choice'}
      <Segmented
        label={label(f)}
        options={f.options.map((o) => ({ value: o, label: choiceLabel(f.group, o) }))}
        value={String(v)}
        onchange={(o) => set(f.id, o)}
      />
    {:else if f.kind === 'action'}
      <ActionField label={label(f)} value={v as Action | undefined} layers={f.layers} optional={f.optional} onchange={(a) => set(f.id, a)} />
    {:else if f.kind === 'hold'}
      <fieldset>
        <legend class="mb-1.5 text-sm font-medium">{label(f)}</legend>
        <div class="flex flex-wrap gap-1.5">
          {#each MOD_ORDER as m (m)}
            {@render toggle(MOD_LABEL[m], isKey(v, MOD_KEY[m]), () => set(f.id, { kind: 'key', name: MOD_KEY[m], mods: [] }))}
          {/each}
          {#each layers as l (l)}
            {@render toggle(t('action.layerHeld', { layer: l }), isLayer(v, l), () => set(f.id, { kind: 'layer-while-held', layer: l }))}
          {/each}
        </div>
      </fieldset>
    {:else}
      {@const steps = v as Action[]}
      <fieldset class="text-sm">
        <legend class="mb-1.5 font-medium">{label(f)}</legend>
        <ol class="mb-2 space-y-1.5 empty:hidden">
          {#each steps as s, i (i)}
            <li class="flex items-center gap-2 rounded-lg border border-border-strong py-0.5 pr-0.5 pl-3">
              <span class="text-muted">{i + 1}.</span>
              <span class="min-w-0 flex-1 font-semibold break-words">{phrase(s)}</span>
              <button
                type="button"
                class="grid size-8 place-items-center rounded-lg text-muted hover:bg-panel-2 hover:text-fg"
                aria-label={t('field.clear', { name: `${i + 1}. ${phrase(s)}` })}
                onclick={() => set(f.id, steps.filter((_, n) => n !== i))}><span aria-hidden="true">✕</span></button
              >
            </li>
          {/each}
        </ol>
        <button type="button" class="btn" onclick={() => picker.show(label(f), (a) => set(f.id, [...steps, a]), { mods: true })}
          ><span aria-hidden="true">+</span> {t('field.addStep')}</button
        >
      </fieldset>
    {/if}
  {/each}

  <!-- Once in use, the code is shown below the form anyway. -->
  {#if ui.advanced && code && !used}
    <p class="text-xs text-muted">
      {t('recipe.code')}
      <code class="mt-1 block max-h-24 overflow-y-auto rounded-lg bg-panel-2 p-2 font-mono break-words text-fg select-text">{code}</code>
    </p>
  {/if}

  {#if used}
    <p class="text-sm font-semibold text-ok"><span aria-hidden="true">✓</span> {t('ideas.used')}</p>
  {:else}
    <div class="flex flex-wrap items-center gap-3">
      <button class="btn-primary" disabled={!code}>{t('ideas.use')}</button>
      {#if !code}<span class="text-sm text-muted">{t('recipe.incomplete')}</span>{/if}
    </div>
  {/if}
</form>
