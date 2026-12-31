<script lang="ts">
  import { i18n, MESSAGES, t } from '../i18n/index.svelte';
  import { parseAction } from '../kbd';
  import { keyLabel, MOD_LABEL, MOD_ORDER } from '../keys';
  import { EXTRA_KEYS, keyboardFor } from '../layout';
  import { listener, LISTENING } from '../listener.svelte';
  import { picker } from '../picker.svelte';
  import { studio } from '../state.svelte';
  import type { Mod } from '../types';
  import { ui } from '../ui.svelte';
  import Icon from './Icon.svelte';
  import Keyboard from './Keyboard.svelte';
  import Modal from './Modal.svelte';

  let query = $state('');
  const id = $props.id();
  let listening = $derived(listener.isFor(id));
  let mods = $state<Mod[]>([]);
  let code = $state('');
  let layers = $derived(picker.options.layers ? (studio.project?.layers ?? []).filter((l) => l.name !== studio.activeLayer) : []);

  const pick = (name: string) => picker.pick({ kind: 'key', name, mods: [...mods] });

  // Not the user's own keyboard, because small ones lack keys worth sending,
  // but one with the same Enter key and the same names on the keys.
  let board = $derived(keyboardFor(studio.keyboard.standard, 'tkl'));
  let all = $derived([...new Set([...board.keys.map((k) => k.name), ...EXTRA_KEYS.flatMap((g) => g.keys)])]);

  /** The kanata name, the label, and the English label, which many people know. */
  const searchText = (k: string) =>
    [k, keyLabel(k), i18n.locale === 'en' ? '' : ((MESSAGES.en as Record<string, string>)[`key.${k}`] ?? '')].join('\n').toLowerCase();

  let matches = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const exact = (k: string) => (k === q || keyLabel(k).toLowerCase() === q ? 0 : 1);
    return all.filter((k) => searchText(k).includes(q))
      .sort((a, b) => exact(a) - exact(b))
      .slice(0, 24);
  });

  $effect(() => {
    if (picker.open) {
      query = '';
      code = '';
      const v = picker.options.value;
      mods = v?.kind === 'key' ? [...v.mods] : [];
    }
  });

  function press() {
    if (listening) listener.stop();
    else
      listener.start(id, (p) =>
        picker.pick({ kind: 'key', name: p.name, mods: MOD_ORDER.filter((m) => mods.includes(m) || p.mods.includes(m)) }),
      );
  }

  function close() {
    if (listening) listener.stop();
    picker.close();
  }
</script>

{#snippet chip(k: string)}
  <button class="btn" onclick={() => pick(k)}>{keyLabel(k)}</button>
{/snippet}

<Modal
  open={picker.open}
  title={picker.title}
  width="w-[74rem]"
  onclose={close}
>
  {#snippet header()}
    <input
      class="field w-72"
      placeholder={t('picker.searchExample')}
      aria-label={t('picker.search')}
      data-autofocus
      bind:value={query}
      onkeydown={(e) => {
        if (e.key === 'Enter' && matches[0]) pick(matches[0]);
      }}
    />
    <button class={listening ? 'btn-on' : 'btn'} aria-pressed={listening} {...{ [LISTENING]: listening || undefined }} onclick={press}>
      <Icon name="key" />{listening ? t('picker.pressing') : t('picker.press')}
    </button>
  {/snippet}

  <div class="flex flex-col gap-5">
    <div role="status">
      {#if matches.length}
        <h3 class="mb-1.5 text-sm font-semibold">{t('picker.matches')}</h3>
        <div class="flex flex-wrap gap-1.5">{#each matches as k (k)}{@render chip(k)}{/each}</div>
      {:else if query.trim()}
        <p class="text-sm text-muted">{t('picker.noMatch', { query: query.trim() })}</p>
      {/if}
    </div>

    {#if picker.options.mods}
      <fieldset class="flex flex-wrap items-center gap-1.5">
        <legend class="float-left mr-2 text-sm font-medium">{t('panel.withMods')}</legend>
        {#each MOD_ORDER as m (m)}
          {@const on = mods.includes(m)}
          <button class={on ? 'btn-on' : 'btn'} aria-pressed={on} onclick={() => (mods = on ? mods.filter((x) => x !== m) : [...mods, m])}
            >{MOD_LABEL[m]}</button
          >
        {/each}
      </fieldset>
    {/if}

    <Keyboard layout={board} label={picker.title} onselect={pick} largest={3.5} />

    <div class="grid gap-x-10 gap-y-5 md:grid-cols-2">
      {#if layers.length}
        <section>
          <h3 class="mb-1.5 text-sm font-semibold">{t('picker.layers')}</h3>
          <div class="flex flex-wrap gap-1.5">
            {#each layers as l (l.name)}
              <button class="btn" onclick={() => picker.pick({ kind: 'layer-while-held', layer: l.name })}>{l.name}</button>
            {/each}
          </div>
        </section>
      {/if}
      {#if picker.options.mods && ui.advanced}
        <form
          onsubmit={(e) => {
            e.preventDefault();
            if (code.trim()) picker.pick(parseAction(code));
          }}
        >
          <label for="picker-code" class="mb-1.5 block text-sm font-semibold">{t('picker.code')}</label>
          <div class="flex gap-1.5">
            <input id="picker-code" class="field min-w-0 flex-1 font-mono" placeholder="(macro a b c)" spellcheck="false" bind:value={code} />
            <button class="btn" disabled={!code.trim()}>{t('panel.customUse')}</button>
          </div>
        </form>
      {/if}
      {#each EXTRA_KEYS as g (g.group)}
        <section>
          <h3 class="mb-1.5 text-sm font-semibold">{t(`picker.group.${g.group}`)}</h3>
          <div class="flex flex-wrap gap-1.5">{#each g.keys as k (k)}{@render chip(k)}{/each}</div>
        </section>
      {/each}
    </div>
  </div>
</Modal>
