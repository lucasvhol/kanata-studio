<!-- Programs with keys of their own, below the keyboard. Only shown once the
     user turned this on. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { studio } from '../state.svelte';
  import { ui } from '../ui.svelte';

  let apps = $derived(studio.project?.apps ?? []);
</script>

<section class="rounded-2xl border border-border bg-panel p-4 shadow-sm" aria-labelledby="apps-title">
  <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
    <div class="min-w-0 flex-1 basis-80">
      <h2 id="apps-title" class="text-sm font-semibold">{t('apps.title')}</h2>
      <p class="mt-0.5 text-xs text-muted">{t('apps.explain')}</p>
    </div>
    <button class="btn" onclick={() => (ui.appOpen = -1)}><span aria-hidden="true">+</span> {t('apps.new')}</button>
  </div>
  {#if apps.length}
    <ul class="mt-3 flex flex-wrap gap-2">
      {#each apps as a, i (a.name + i)}
        <li>
          <button class="btn text-left" onclick={() => (ui.appOpen = i)}>
            {a.name} <span aria-hidden="true">→</span>
            <b>{a.keys.kind === 'off' ? t('apps.isOff') : t('apps.isLayer', { layer: a.keys.layer })}</b>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</section>
