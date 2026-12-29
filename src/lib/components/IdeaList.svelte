<!-- Popular changes, added with one click and removed with Undo. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { IDEAS, ideaIntent, isIdeaUsed, type Idea } from '../ideas';
  import { studio } from '../state.svelte';
  import { ui } from '../ui.svelte';

  /** Say how to apply it, and offer Undo. */
  let { notify = false, all = false }: { notify?: boolean; all?: boolean } = $props();

  let ideas = $derived(IDEAS.filter((i) => (all || i.basic) && (i.fits?.(studio.visibleKeys) ?? true)));
  const layerName = (i: Idea) => (i.layer ? t(i.layer) : '');

  async function use(idea: Idea) {
    if (!studio.project) return;
    const title = t(`idea.${idea.id}`);
    if (!(await studio.apply(ideaIntent(idea, studio.project, layerName(idea))))) return;
    studio.activeLayer = studio.baseLayer;
    if (notify) ui.notify(t('ideas.applied', { title }), { label: t('common.undo'), run: () => studio.undo() });
  }
</script>

<ul class={all ? 'grid gap-3 md:grid-cols-2' : 'space-y-2'}>
  {#each ideas as idea (idea.id)}
    {@const used = !!studio.project && isIdeaUsed(idea, studio.project, layerName(idea))}
    <!-- The text runs below the button, so it has room for whole sentences. -->
    <li class="grid grid-cols-[1fr_auto] content-start items-center gap-x-3 gap-y-1 rounded-xl border p-3 {used ? 'border-ok' : 'border-border-strong'}">
      <span class="text-sm font-semibold text-balance">{t(`idea.${idea.id}`)}</span>
      {#if used}
        <span class="flex min-h-9 items-center gap-1 text-sm font-semibold text-ok"><span aria-hidden="true">✓</span> {t('ideas.used')}</span>
      {:else}
        <button class="btn" aria-label="{t('ideas.use')}: {t(`idea.${idea.id}`)}" aria-describedby="idea-{idea.id}" onclick={() => use(idea)}
          >{t('ideas.use')}</button
        >
      {/if}
      <span class="col-span-2 text-xs text-muted" id="idea-{idea.id}">{t(`idea.${idea.id}.body`)}</span>
    </li>
  {/each}
</ul>
