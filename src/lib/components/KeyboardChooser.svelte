<!-- Pictures of all keyboards. Choosing one applies immediately. -->
<script lang="ts">
  import { hasMessage, t } from '../i18n/index.svelte';
  import { KEYBOARDS, outline, roundedPath, withKeyboard, type KeyboardLayout } from '../layout';
  import { studio } from '../state.svelte';

  const id = $props.id();

  const describe = (kb: KeyboardLayout) => {
    const hint = `layout.${kb.id}.hint`;
    return hasMessage(hint) ? t(hint) : '';
  };
  const name = (kb: KeyboardLayout) => {
    const key = `layout.${kb.id}`;
    return hasMessage(key) ? t(key) : kb.name;
  };

  const choose = (kb: KeyboardLayout) =>
    studio.apply({ kind: 'set-layouts', layouts: withKeyboard(studio.project?.layouts ?? [], kb.id) });
</script>

<div role="radiogroup" aria-label={t('keyboard.dialogTitle')} class="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3">
  {#each KEYBOARDS as kb (kb.id)}
    {@const on = studio.keyboard.id === kb.id}
    <label class="card flex cursor-pointer flex-col gap-2 rounded-xl border-2 p-3 {on ? 'border-accent bg-accent/10' : 'border-border-strong hover:border-accent'}">
      <span class="flex items-start gap-2">
        <input
          type="radio"
          name={id}
          class="mt-1 accent-[var(--accent)]"
          checked={on}
          aria-describedby="{id}-{kb.id}"
          onchange={() => choose(kb)}
        />
        <span class="text-sm font-semibold">{name(kb)}</span>
        <span class="ml-auto shrink-0 text-xs text-muted">{t('keyboard.keys', { count: kb.keys.length })}</span>
      </span>
      <!-- Same scale for all, so their sizes can be compared. -->
      <svg viewBox="0 0 {KEYBOARDS[0]!.width} 6.5" class="w-full" aria-hidden="true">
        {#each kb.keys as k (k.name)}
          <path
            class={k.name === 'ret' ? 'fill-accent' : 'fill-border-strong'}
            transform="translate({k.x} {k.y})"
            d={roundedPath(outline(k, { side: 0.06, top: 0.06, bottom: 0.06 }), 0.15)}
          />
        {/each}
      </svg>
      <span id="{id}-{kb.id}" class="text-xs text-muted">{describe(kb)}</span>
    </label>
  {/each}
</div>

<style>
  .card:has(:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
