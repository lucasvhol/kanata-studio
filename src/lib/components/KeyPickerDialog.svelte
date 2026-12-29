<script lang="ts">
  import { i18n, MESSAGES, t } from '../i18n/index.svelte';
  import { parseAction } from '../kbd';
  import { codeToName, keyLabel, MOD_LABEL, MOD_ORDER, mouseButtonToName, wheelToName } from '../keys';
  import { DEFAULT_KEYBOARD, EXTRA_KEYS, LAYOUTS, type KeyboardLayout } from '../layout';
  import { picker } from '../picker.svelte';
  import { studio } from '../state.svelte';
  import type { Mod } from '../types';
  import { ui } from '../ui.svelte';
  import Keyboard from './Keyboard.svelte';
  import Modal from './Modal.svelte';

  let query = $state('');
  let listening = $state(false);
  let mods = $state<Mod[]>([]);
  let code = $state('');
  let layers = $derived(picker.options.layers ? (studio.project?.layers ?? []).filter((l) => l.name !== studio.activeLayer) : []);

  const pick = (name: string) => picker.pick({ kind: 'key', name, mods: [...mods] });

  // Not the user's own keyboard, because small ones lack keys worth sending,
  // but one with the same Enter key and the same names on the keys.
  let board = $derived(LAYOUTS.get(studio.visibleKeys.has('102d') ? 'iso_tkl' : DEFAULT_KEYBOARD) as KeyboardLayout);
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
      listening = false;
      const v = picker.options.value;
      mods = v?.kind === 'key' ? [...v.mods] : [];
    }
  });

  function onkeydown(e: KeyboardEvent) {
    if (!listening) return;
    const name = codeToName(e.code);
    if (!name) return;
    e.preventDefault();
    e.stopPropagation();
    pick(name);
  }

  function onpointerdown(e: PointerEvent) {
    if (!listening || e.button === 0) return;
    const name = mouseButtonToName(e.button);
    if (!name) return;
    e.preventDefault();
    pick(name);
  }

  function onwheel(e: WheelEvent) {
    const name = listening && wheelToName(e);
    if (name) pick(name);
  }
</script>

{#snippet chip(k: string)}
  <button class="btn" onclick={() => pick(k)}>{keyLabel(k)}</button>
{/snippet}

<Modal
  open={picker.open}
  title={picker.title}
  width="w-[74rem]"
  onclose={() => picker.close()}
  onkeydowncapture={onkeydown}
  onpointerdowncapture={onpointerdown}
  oncontextmenu={(e) => listening && e.preventDefault()}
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
    <button class={listening ? 'btn-on animate-pulse' : 'btn'} aria-pressed={listening} onclick={() => (listening = !listening)}>
      {listening ? t('picker.pressing') : t('picker.press')}
    </button>
  {/snippet}

  <div class="flex flex-col gap-5" {onwheel}>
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

    <Keyboard layout={board} label={picker.title} onselect={pick} />

    <div class="grid gap-4 md:grid-cols-2">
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
