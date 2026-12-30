<!-- Programs with keys of their own, below the keyboard. Only shown once the
     user turned this on. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { studio } from '../state.svelte';
  import { ui } from '../ui.svelte';
  import ProgramIcon from './ProgramIcon.svelte';

  /** More would push the text away. */
  const MAX_ICONS = 3;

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
    <ul class="mt-3 grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-3">
      {#each apps as a, i (a.name + i)}
        {@const names = a.programs.map((p) => p.name).join(', ')}
        <li>
          <button
            class="flex h-full w-full cursor-pointer items-center gap-3 rounded-xl border-2 border-border-strong p-3 text-left text-sm hover:border-accent"
            onclick={() => (ui.appOpen = i)}
          >
            <span class="flex shrink-0 -space-x-2">
              {#each a.programs.slice(0, MAX_ICONS) as p (p.exe)}<ProgramIcon exe={p.exe} name={p.name} small={a.programs.length > 1} />{/each}
            </span>
            <span class="min-w-0 flex-1">
              <span class="block font-semibold break-words">{a.name}</span>
              {#if names !== a.name}<span class="line-clamp-2 text-xs break-words text-muted">{names}</span>{/if}
              <span class="mt-0.5 block text-xs text-accent">{a.keys.kind === 'off' ? t('apps.isOff') : t('apps.isLayer', { layer: a.keys.layer })}</span>
            </span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</section>
