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
  import Icon from './Icon.svelte';
  import MsSlider from './MsSlider.svelte';
  import Rich from './Rich.svelte';
  import Segmented from './Segmented.svelte';
  import ValueButton from './ValueButton.svelte';

  interface Props {
    recipe: Recipe;
    /** What is set now, if it was made with this form. */
    initial: Values | undefined;
    value: Action | undefined;
    onuse: (action: Action) => unknown;
  }

  let { recipe, initial, value, onuse }: Props = $props();
  const id = $props.id();

  // The parent creates a new form for every recipe.
  // svelte-ignore state_referenced_locally
  let values = $state<Values>({ ...recipe.defaults, ...initial });
  let code = $derived(recipe.build($state.snapshot(values) as Values));
  let used = $derived(!!value && renderAction(value) === code);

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
    if (code) void onuse(parseAction(code));
  }

  /** Ask for a key. The form stays as it is meanwhile. */
  const choose = (title: string, now: Action | undefined, onpick: (a: Action) => void, more: { layers?: boolean | undefined; clear?: () => void } = {}) =>
    picker.show({
      title: t('picker.title', { name: t(`recipe.${recipe.id}`), row: title }),
      value: now,
      onpick,
      ...(more.layers ? { layers: 'either' as const } : {}),
      ...(now && more.clear ? { none: { label: t('panel.nothing'), run: more.clear } } : {}),
    });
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
      {@const now = v as Action | undefined}
      <div class="grid grid-cols-2 items-center gap-3">
        <span id="{id}-{f.id}" class="text-sm font-medium">{label(f)}</span>
        <ValueButton
          labelledby="{id}-{f.id}"
          value={now}
          empty={t(f.optional ? 'panel.nothing' : 'field.choose')}
          onclick={() => choose(label(f), now, (a) => set(f.id, a), { layers: f.layers, ...(f.optional ? { clear: () => set(f.id, undefined) } : {}) })}
        />
      </div>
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
        <ol class="mb-2.5 space-y-1 empty:hidden">
          {#each steps as s, i (i)}
            <li class="flex items-center gap-2">
              <span class="w-5 text-right text-muted tabular-nums">{i + 1}.</span>
              <span class="cap cap-changed break-words">{phrase(s)}</span>
              <button
                type="button"
                class="btn-icon"
                aria-label={t('field.clear', { name: `${i + 1}. ${phrase(s)}` })}
                onclick={() => set(f.id, steps.filter((_, n) => n !== i))}><Icon name="close" /></button
              >
            </li>
          {/each}
        </ol>
        <button type="button" class="btn" onclick={() => choose(t('field.addStep'), undefined, (a) => set(f.id, [...steps, a]))}
          ><Icon name="plus" />{t('field.addStep')}</button
        >
      </fieldset>
    {/if}
  {/each}

  {#if used}
    <p class="flex items-center gap-1.5 text-sm font-semibold text-ok"><Icon name="check" />{t('ideas.used')}</p>
  {:else}
    <div class="flex flex-wrap items-center gap-3">
      <button class="btn-primary" disabled={!code}>{t('ideas.use')}</button>
      {#if !code}<span class="text-sm text-muted">{t('recipe.incomplete')}</span>{/if}
    </div>
  {/if}
</form>
