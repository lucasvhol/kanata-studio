<!-- The special actions and the form of the one that was chosen, or code. -->
<script lang="ts">
  import { tick } from 'svelte';

  import { t } from '../i18n/index.svelte';
  import { parseAction, renderAction } from '../kbd';
  import { tFor } from '../keys';
  import { picker, type Level } from '../picker.svelte';
  import { GROUPS, RECIPES, recipe, recognise, type RecipeId } from '../recipes';
  import Icon from './Icon.svelte';
  import RecipeForm from './RecipeForm.svelte';

  let { level }: { level: Level } = $props();

  // A level never changes while it is open.
  // svelte-ignore state_referenced_locally
  const { value, recipes = false, oncount } = level;
  const known = recipes && value ? recognise(value) : undefined;
  /** Counting taps turns into values in the editor row, and "off" is the button for nothing. */
  const listed = RECIPES.filter((r) => r.id !== 'off' && (r.id !== 'taps' || oncount));

  // svelte-ignore state_referenced_locally
  let open = $state<RecipeId | null>(level.recipe ?? (known && listed.includes(known.recipe) ? known.recipe.id : null));
  let title = $state<HTMLElement>();
  const code = value && value.kind !== 'no-op' ? renderAction(value) : '';
  let text = $state(code);
  /** Nothing else in the window can show what is set. */
  const onlyCode = !!code && !(known && listed.includes(known.recipe)) && value?.kind !== 'key' && !(value && 'layer' in value);

  /** The list and the form replace each other, so move focus along. */
  async function show(id: RecipeId | null) {
    if (id === 'taps') {
      picker.back();
      oncount?.();
      return;
    }
    const from = open;
    open = id;
    await tick();
    if (id) title?.focus();
    else if (from) document.getElementById(`recipe-${from}`)?.focus();
  }
</script>

<div class="list space-y-5">
  {#if open}
    <div class="space-y-3">
      <button type="button" class="btn-quiet -ml-3" onclick={() => show(null)}><Icon name="back" />{t('recipe.all')}</button>
      <h3 bind:this={title} tabindex="-1" class="text-base font-semibold outline-none">{t(`recipe.${open}`)}</h3>
      {#key open}
        <RecipeForm recipe={recipe(open)} initial={known?.recipe.id === open ? known.values : undefined} {value} onuse={(a) => picker.pick(a)} />
      {/key}
    </div>
  {:else}
    {#if recipes}
      {#each GROUPS as g (g)}
        <div role="group" aria-labelledby="recipes-{g}">
          <h3 id="recipes-{g}" class="mb-1.5 text-sm font-semibold">{t(`recipe.group.${g}`)}</h3>
          <div class="flex flex-wrap gap-1.5">
            {#each listed.filter((r) => r.group === g) as r (r.id)}
              {@const on = known?.recipe.id === r.id}
              <button type="button" id="recipe-{r.id}" class={on ? 'btn-on' : 'btn'} aria-current={on ? 'true' : undefined} onclick={() => show(r.id)}
                >{tFor(level.key ?? '', `recipe.${r.id}`)}</button
              >
            {/each}
          </div>
        </div>
      {/each}
    {/if}
    <form
      class="space-y-2 text-sm"
      onsubmit={(e) => {
        e.preventDefault();
        if (text.trim()) picker.pick(parseAction(text));
      }}
    >
      <label class="block">
        <span class="font-semibold">{t('picker.code')}</span>
        <textarea class="field mt-1.5 h-20 w-full font-mono text-xs" placeholder="(macro a b c)" spellcheck="false" aria-describedby="code-help" data-now={onlyCode || undefined} bind:value={text}
        ></textarea>
        <span id="code-help" class="block text-xs text-muted">{t('picker.codeHint')}</span>
      </label>
      <button class="btn" disabled={!text.trim() || text.trim() === code}>{t('picker.useCode')}</button>
    </form>
  {/if}
</div>
