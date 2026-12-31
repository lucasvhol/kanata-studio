<!-- Programs with keys of their own, in the settings. -->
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

<div>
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
  <button class="btn mt-2" onclick={() => (ui.appOpen = -1)}><Icon name="plus" />{t('apps.new')}</button>
</div>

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
