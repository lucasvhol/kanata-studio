<!-- Programs with keys of their own, below the keyboard. Only shown once the
     user turned this on. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { studio } from '../state.svelte';
  import { ui } from '../ui.svelte';
  import Icon from './Icon.svelte';
  import ProgramIcon from './ProgramIcon.svelte';

  /** More would push the text away. */
  const MAX_ICONS = 3;

  let apps = $derived(studio.project?.apps ?? []);
</script>

<section aria-labelledby="apps-title">
  <div class="flex min-h-9 flex-wrap items-center justify-between gap-x-4">
    <h2 id="apps-title" class="text-base font-semibold">{t('apps.title')}</h2>
    <button class="btn" onclick={() => (ui.appOpen = -1)}><Icon name="plus" />{t('apps.new')}</button>
  </div>
  <p class="mt-0.5 max-w-prose text-sm text-muted">{t('apps.explain')}</p>
  {#if apps.length}
    <ul class="mt-2 -ml-2">
      {#each apps as a, i (a.name + i)}
        {@const names = a.programs.map((p) => p.name).join(', ')}
        <li>
          <button class="app" onclick={() => (ui.appOpen = i)}>
            <span class="flex shrink-0 -space-x-2">
              {#each a.programs.slice(0, MAX_ICONS) as p (p.exe)}<ProgramIcon exe={p.exe} name={p.name} small={a.programs.length > 1} />{/each}
            </span>
            <span class="min-w-0 flex-1">
              <span class="block font-semibold break-words">{a.name}</span>
              {#if names !== a.name}<span class="line-clamp-2 text-xs break-words text-muted">{names}</span>{/if}
            </span>
            <span class="text-right text-xs text-muted">{a.keys.kind === 'off' ? t('apps.isOff') : t('apps.isLayer', { layer: a.keys.layer })}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .app {
    display: flex;
    width: 100%;
    align-items: center;
    gap: 0.75rem;
    border-radius: 0.375rem;
    padding: 0.5rem;
    font-size: var(--text-sm);
    text-align: left;
    cursor: pointer;
  }
  .app:hover {
    background: var(--fill);
  }
</style>
