<!-- Layout first, then size, drawn in that layout. Choices apply immediately. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { keyboardFor, KEYBOARDS, outline, roundedPath, SIZES, STANDARDS, withKeyboard, type KeyboardLayout } from '../layout';
  import { studio } from '../state.svelte';

  const id = $props.id();

  /** The keys that tell the layouts apart. */
  const TELLING: readonly string[] = ['ret', '102d'];

  let standard = $derived(studio.keyboard.standard);
  let size = $derived(studio.keyboard.size);

  const choose = (kb: KeyboardLayout) =>
    studio.apply({ kind: 'set-layouts', layouts: withKeyboard(studio.project?.layouts ?? [], kb.id) });
</script>

{#snippet picture(kb: KeyboardLayout, width: number, height: number, compare: boolean)}
  <svg viewBox="0 0 {width} {height}" class="w-full" aria-hidden="true">
    {#each kb.keys as k (k.name)}
      {@const cedilla = compare && kb.labels[k.name] === 'Ç'}
      <path
        class={compare && (cedilla || TELLING.includes(k.name)) ? 'fill-accent' : 'fill-border-strong'}
        transform="translate({k.x} {k.y})"
        d={roundedPath(outline(k, { side: 0.06, top: 0.06, bottom: 0.06 }), 0.15)}
      />
      {#if cedilla}
        <text class="fill-accent-fg font-bold" x={k.x + 0.5} y={k.y + 0.74} font-size="0.75" text-anchor="middle">Ç</text>
      {/if}
    {/each}
  </svg>
{/snippet}

{#snippet card(group: string, value: string, title: string, hint: string, kb: KeyboardLayout, pictured?: KeyboardLayout)}
  {@const on = studio.keyboard.id === kb.id}
  <label class="card flex cursor-pointer flex-col gap-2 rounded-xl border-2 p-3 {on ? 'border-accent bg-accent/10' : 'border-border-strong hover:border-accent'}">
    <span class="flex items-start gap-2">
      <input
        type="radio"
        name="{id}-{group}"
        class="mt-1 accent-[var(--accent)]"
        checked={on}
        aria-describedby="{id}-{group}-{value}"
        onchange={() => choose(kb)}
      />
      <span class="text-sm font-semibold">{title}</span>
    </span>
    {#if pictured}
      {@render picture(pictured, 15, 5, true)}
    {:else}
      <!-- Same scale for all, so their sizes can be compared. -->
      {@render picture(kb, KEYBOARDS[0]!.width, 6.5, false)}
    {/if}
    <span id="{id}-{group}-{value}" class="text-xs text-muted">{hint}</span>
  </label>
{/snippet}

<div class="space-y-5">
  <fieldset aria-describedby="{id}-standard-hint">
    <legend class="text-sm font-semibold">{t('keyboard.standard')}</legend>
    <p id="{id}-standard-hint" class="mb-2 text-sm text-muted">{t('keyboard.standardHint')}</p>
    <div class="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-3">
      {#each STANDARDS as s (s)}
        <!-- The smallest picture shows the keys to compare best. -->
        {@render card('standard', s, t(`standard.${s}`), t(`standard.${s}.hint`), keyboardFor(s, size), keyboardFor(s, '60'))}
      {/each}
    </div>
  </fieldset>

  <fieldset aria-describedby="{id}-size-hint">
    <legend class="text-sm font-semibold">{t('keyboard.size')}</legend>
    <p id="{id}-size-hint" class="mb-2 text-sm text-muted">{t('keyboard.sizeHint')}</p>
    <div class="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-3">
      {#each SIZES as s (s)}
        {@render card('size', s, t(`size.${s}`), t(`size.${s}.hint`), keyboardFor(standard, s))}
      {/each}
    </div>
  </fieldset>
</div>

<style>
  .card:has(:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
