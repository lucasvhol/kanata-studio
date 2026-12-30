<!-- Everything keys can do, from first steps to power tools. Each card leads to
     the place where it is set up. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { os } from '../platform';
  import type { RecipeId } from '../recipes';
  import { studio } from '../state.svelte';
  import { ui, type Wanted } from '../ui.svelte';
  import IdeaList from './IdeaList.svelte';
  import Modal from './Modal.svelte';
  import Rich from './Rich.svelte';

  type Place = 'key' | 'shortcut' | 'tapHold' | 'layer' | 'combo' | 'app' | 'code';
  type Item = `explore.${Place}` | `recipe.${RecipeId}`;

  const LEVELS: readonly { id: 'level1' | 'level2' | 'level3'; items: readonly Item[] }[] = [
    { id: 'level1', items: ['explore.key', 'explore.shortcut', 'recipe.off'] },
    {
      id: 'level2',
      items: [
        'explore.tapHold', 'explore.layer', 'explore.combo', 'recipe.taps', 'recipe.withMod', 'recipe.sticky',
        'recipe.capsWord', 'recipe.both', 'recipe.again',
      ],
    },
    {
      id: 'level3',
      items: [
        'recipe.text', 'recipe.sequence', 'recipe.repeat', 'recipe.record', 'recipe.play', 'recipe.pointer',
        'recipe.scroll', ...(os === 'windows' ? (['explore.app'] as const) : []), 'explore.code',
      ],
    },
  ];

  const TABS = { 'explore.key': 'key', 'explore.shortcut': 'key', 'explore.tapHold': 'tap-hold', 'explore.layer': 'layer' } as const;

  const close = () => (ui.exploreOpen = false);

  function start(item: Item) {
    close();
    if (item === 'explore.combo') ui.comboOpen = -1;
    else if (item === 'explore.app') ui.appOpen = -1;
    else if (item === 'explore.code') ui.codeOpen = true;
    else {
      const wanted: Wanted =
        item in TABS ? { tab: TABS[item as keyof typeof TABS] } : { tab: 'more', recipe: item.slice('recipe.'.length) as RecipeId };
      ui.wanted = wanted;
      // The key settings follow at once if a key is selected already.
      if (!studio.selectedKey) ui.notify(t('explore.pickKey', { title: t(item) }));
    }
  }
</script>

<Modal open={ui.exploreOpen} title={t('explore.title')} width="w-[68rem]" onclose={close}>
  <p class="mb-5 text-sm text-muted">{t('explore.intro')}</p>
  <div class="space-y-7">
    {#each LEVELS as level, i (level.id)}
      <section aria-labelledby="explore-{level.id}">
        <div class="mb-3 flex items-center gap-3">
          <span class="grid size-8 shrink-0 place-items-center rounded-full bg-accent font-semibold text-accent-fg" aria-hidden="true">{i + 1}</span>
          <div>
            <h3 id="explore-{level.id}" class="text-base font-semibold">{t(`explore.${level.id}`)}</h3>
            <p class="text-sm text-muted">{t(`explore.${level.id}Body`)}</p>
          </div>
        </div>
        <ul class="grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] gap-3">
          {#each level.items as item (item)}
            <li class="flex flex-col gap-1.5 rounded-xl border border-border-strong p-4 text-sm">
              <h4 class="font-semibold">{t(item)}</h4>
              <p><Rich key={`${item}.body`} /></p>
              <p class="text-xs text-muted">{t('recipe.example', { example: t(`${item}.example`) })}</p>
              <button class="btn mt-auto self-start" aria-label="{t('explore.try')}: {t(item)}" onclick={() => start(item)}>{t('explore.try')}</button>
            </li>
          {/each}
        </ul>
      </section>
    {/each}

    <section aria-labelledby="explore-ready">
      <h3 id="explore-ready" class="text-base font-semibold">{t('explore.ready')}</h3>
      <p class="mb-3 text-sm text-muted">{t('explore.readyBody')}</p>
      <IdeaList notify all />
    </section>
  </div>
</Modal>
