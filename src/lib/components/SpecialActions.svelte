<!-- The list of special actions for the selected key, or the form of one. -->
<script lang="ts">
  import { tick } from 'svelte';

  import { t } from '../i18n/index.svelte';
  import { GROUPS, RECIPES, recipe, recognise, type RecipeId } from '../recipes';
  import { studio } from '../state.svelte';
  import Icon from './Icon.svelte';
  import RecipeForm from './RecipeForm.svelte';

  let { open = $bindable() }: { open: RecipeId | null } = $props();

  let title = $state<HTMLElement>();
  let known = $derived(studio.selectedAction && recognise(studio.selectedAction));

  /** The list and the form replace each other, so move focus along. */
  async function show(id: RecipeId | null) {
    const from = open;
    open = id;
    await tick();
    if (id) title?.focus();
    else if (from) document.getElementById(`recipe-${from}`)?.focus();
  }
</script>

{#if open}
  <div class="space-y-3">
    <button class="btn-quiet -ml-3" onclick={() => show(null)}><Icon name="back" />{t('recipe.all')}</button>
    <h3 bind:this={title} tabindex="-1" class="text-base font-semibold outline-none">{t(`recipe.${open}`)}</h3>
    {#key `${studio.activeLayer} ${studio.selectedKey} ${open} ${JSON.stringify(known?.values)}`}
      <RecipeForm recipe={recipe(open)} initial={known?.recipe.id === open ? known.values : undefined} />
    {/key}
  </div>
{:else}
  <p class="text-sm text-muted">{t('panel.moreHint')}</p>
  {#each GROUPS as g (g)}
    <div role="group" aria-labelledby="recipes-{g}">
      <h3 id="recipes-{g}" class="mb-1.5 text-sm font-semibold">{t(`recipe.group.${g}`)}</h3>
      <div class="flex flex-wrap gap-1.5">
        {#each RECIPES.filter((r) => r.group === g) as r (r.id)}
          {@const on = known?.recipe.id === r.id}
          <button id="recipe-{r.id}" class={on ? 'btn-on' : 'btn'} aria-current={on ? 'true' : undefined} onclick={() => show(r.id)}
            >{t(`recipe.${r.id}`)}</button
          >
        {/each}
      </div>
    </div>
  {/each}
{/if}
