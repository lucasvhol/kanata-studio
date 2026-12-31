<!-- Changes to add with one click, then everything keys can do, from first steps
     to power tools. Each of those leads to the place where it is set up. -->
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

  const START: Partial<Record<Item, Wanted>> = {
    'explore.key': { slot: 'tap', tab: 'key' },
    'explore.shortcut': { slot: 'tap', tab: 'key' },
    'explore.tapHold': { slot: 'hold', tab: 'key' },
    'explore.layer': { slot: 'hold', tab: 'layer' },
  };

  const close = () => (ui.exploreOpen = false);

  function start(item: Item) {
    close();
    if (item === 'explore.combo') {
      studio.selectedKey = null;
      ui.view = 'combos';
      ui.comboOpen = -1;
    } else if (item === 'explore.app') ui.appOpen = -1;
    else if (item === 'explore.code') ui.advancedOpen = 'code';
    else {
      ui.wanted = START[item] ?? { slot: 'tap', tab: 'special', recipe: item.slice('recipe.'.length) as RecipeId };
      // The key settings follow at once if a key is selected already.
      if (!studio.selectedKey) ui.notify(t('explore.pickKey', { title: t(item) }));
    }
  }
</script>

<Modal open={ui.exploreOpen} title={t('explore.ready')} width="w-[68rem]" onclose={close}>
  <p class="mb-2 text-sm text-muted">{t('explore.readyBody')}</p>
  <IdeaList notify all />
  <h3 class="mt-10 text-lg font-semibold">{t('explore.title')}</h3>
  <p class="mb-6 text-sm text-muted">{t('explore.intro')}</p>
  <div class="space-y-9">
    {#each LEVELS as level (level.id)}
      <section aria-labelledby="explore-{level.id}">
        <h4 id="explore-{level.id}" class="font-semibold">{t(`explore.${level.id}`)}</h4>
        <p class="text-sm text-muted">{t(`explore.${level.id}Body`)}</p>
        <ul class="mt-2 grid grid-cols-[repeat(auto-fill,minmax(24rem,1fr))] gap-x-10">
          {#each level.items as item (item)}
            <li class="flex items-start gap-4 border-b border-border py-3.5 text-sm">
              <div class="min-w-0 flex-1">
                <h5 class="font-semibold">{t(item)}</h5>
                <p class="mt-0.5"><Rich key={`${item}.body`} /></p>
                <p class="mt-0.5 text-xs text-muted">{t('recipe.example', { example: t(`${item}.example`) })}</p>
              </div>
              <button class="btn shrink-0" aria-label="{t('explore.try')}: {t(item)}" onclick={() => start(item)}>{t('explore.try')}</button>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  </div>
</Modal>
