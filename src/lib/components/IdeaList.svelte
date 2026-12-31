<!-- Popular changes, added with one click and removed with Undo. -->
<script lang="ts">
  import { i18n, t } from '../i18n/index.svelte';
  import { IDEAS, ideaIntent, isIdeaUsed, replaced, type Idea } from '../ideas';
  import { keyName } from '../keylist';
  import { studio } from '../state.svelte';
  import { ui } from '../ui.svelte';
  import Icon from './Icon.svelte';

  /** Say how to apply it, and offer Undo. */
  let { notify = false, all = false }: { notify?: boolean; all?: boolean } = $props();

  let ideas = $derived(IDEAS.filter((i) => (all || i.basic) && (i.fits?.(studio.visibleKeys) ?? true)));
  const layerName = (i: Idea) => (i.layer ? t(i.layer) : '');

  const list = (keys: string[]) => new Intl.ListFormat(i18n.locale).format(keys.map(keyName));
  /** What the user would lose, in words. */
  function warning(idea: Idea): string {
    const project = studio.project;
    if (!project) return '';
    const { keys, combos } = replaced(idea, project, layerName(idea));
    return [
      ...keys.map((l) => (l.layer === studio.baseLayer ? t('ideas.replaces', { keys: list(l.keys) }) : t('ideas.replacesOn', { keys: list(l.keys), layer: l.layer }))),
      ...combos.map((c) => t('ideas.replacesCombo', { keys: c.keys.map(keyName).join(' + ') })),
    ].join(' ');
  }

  async function use(idea: Idea) {
    if (!studio.project) return;
    const title = t(`idea.${idea.id}`);
    if (!(await studio.apply(ideaIntent(idea, studio.project, layerName(idea))))) return;
    studio.activeLayer = studio.baseLayer;
    if (notify) ui.notify(t('ideas.applied', { title }), { label: t('common.undo'), run: () => studio.undo() });
  }
</script>

<ul class={all ? 'grid gap-x-10 md:grid-cols-2' : ''}>
  {#each ideas as idea (idea.id)}
    {@const used = !!studio.project && isIdeaUsed(idea, studio.project, layerName(idea))}
    {@const lost = used ? '' : warning(idea)}
    <!-- The text runs below the button, so it has room for whole sentences. -->
    <li class="grid grid-cols-[1fr_auto] content-start items-center gap-x-3 border-b border-border py-2.5 last:border-0">
      <span class="text-sm font-semibold text-balance">{t(`idea.${idea.id}`)}</span>
      {#if used}
        <span class="flex min-h-9 items-center gap-1.5 text-sm font-semibold text-ok"><Icon name="check" />{t('ideas.used')}</span>
      {:else}
        <button class="btn" aria-label="{t('ideas.use')}: {t(`idea.${idea.id}`)}" aria-describedby="idea-{idea.id}{lost ? ` idea-${idea.id}-lost` : ''}" onclick={() => use(idea)}
          >{t('ideas.use')}</button
        >
      {/if}
      <span class="col-span-2 text-xs text-muted" id="idea-{idea.id}">{t(`idea.${idea.id}.body`)}</span>
      {#if lost}
        <span class="col-span-2 mt-1 flex gap-1.5 text-xs font-medium" id="idea-{idea.id}-lost"><Icon name="info" class="mt-px" />{lost}</span>
      {/if}
    </li>
  {/each}
</ul>
