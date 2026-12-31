<!-- Every key to choose from, with a search. Shortcuts can be typed there too. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { findKeys, findShortcuts, keyGroups, keyName, readShortcut, SHORTCUTS } from '../keylist';
  import { studio } from '../state.svelte';
  import { actionPhrase } from '../summary';
  import type { Action, Mod } from '../types';

  interface Props {
    value: Action | undefined;
    /** Only keys, without shortcuts. */
    single: boolean;
    onpick: (action: Action) => unknown;
  }

  let { value, single, onpick }: Props = $props();

  let query = $state('');
  let groups = $derived(keyGroups(studio.keyboard.standard));
  let all = $derived(groups.flatMap((g) => g.keys));

  const key = (name: string, mods: readonly Mod[] = []): Action => ({ kind: 'key', name, mods: [...mods] });
  const isNow = (a: Action) =>
    value?.kind === 'key' && a.kind === 'key' && value.name === a.name && [...value.mods].sort().join() === [...a.mods].sort().join();

  /** What is set now, if it is not in the list: most shortcuts, for example. It comes first where it belongs. */
  let extra = $derived.by(() => {
    if (value?.kind !== 'key') return null;
    const listed = value.mods.length ? SHORTCUTS.some((s) => isNow(key(s.name, s.mods))) : all.includes(value.name);
    return listed ? null : { action: value, group: value.mods.length ? 'shortcuts' : 'common' };
  });

  let found = $derived.by(() => {
    const typed = single ? [] : readShortcut(all, query).map((s) => ({ label: actionPhrase(key(s.name, s.mods)), action: key(s.name, s.mods) }));
    const keys = findKeys(all, query).map((k) => ({ label: keyName(k), action: key(k) }));
    const shortcuts = single ? [] : findShortcuts(query).map((s) => ({ label: t(s.label), action: key(s.name, s.mods) }));
    return [...typed, ...keys, ...shortcuts].slice(0, 30);
  });
</script>

{#snippet chip(label: string, a: Action, detail = '')}
  {@const now = isNow(a)}
  <button type="button" class={now ? 'btn-on' : 'btn'} aria-current={now ? 'true' : undefined} onclick={() => onpick(a)}
    >{label}{#if detail}<span class={now ? 'font-normal' : 'font-normal text-muted'}>{detail}</span>{/if}</button
  >
{/snippet}

<input
  class="field w-full shrink-0"
  type="search"
  placeholder={t('picker.searchExample')}
  aria-label={t('picker.search')}
  bind:value={query}
  onkeydown={(e) => {
    if (e.key !== 'Enter' || !found[0]) return;
    // Or it also clicks the button that has the focus next, which opens the window again.
    e.preventDefault();
    onpick(found[0].action);
  }}
/>
<div class="list space-y-4">
  <div role="status" class="empty:hidden">
    {#if found.length}
      <h3 class="sr-only">{t('picker.matches')}</h3>
      <div class="flex flex-wrap gap-1.5">{#each found as f, i (i)}{@render chip(f.label, f.action)}{/each}</div>
    {:else if query.trim()}
      <p class="text-sm text-muted">{t('picker.noMatch', { query: query.trim() })}</p>
    {/if}
  </div>
  {#if !query.trim()}
    {#each groups as g, i (g.group)}
      <section>
        <h3 class="mb-1.5 text-sm font-semibold">{t(`picker.group.${g.group}`)}</h3>
        <div class="flex flex-wrap gap-1.5">{#if extra?.group === g.group}{@render chip(actionPhrase(extra.action), extra.action)}{/if}{#each g.keys as k (k)}{@render chip(keyName(k), key(k))}{/each}</div>
      </section>
      {#if !i && !single}
        <section>
          <h3 class="mb-1.5 text-sm font-semibold">{t('picker.group.shortcuts')}</h3>
          <div class="flex flex-wrap gap-1.5">
            {#if extra?.group === 'shortcuts'}{@render chip(actionPhrase(extra.action), extra.action)}{/if}
            {#each SHORTCUTS as s (s.label)}{@render chip(t(s.label), key(s.name, s.mods), actionPhrase(key(s.name, s.mods)))}{/each}
          </div>
        </section>
      {/if}
    {/each}
  {/if}
</div>
