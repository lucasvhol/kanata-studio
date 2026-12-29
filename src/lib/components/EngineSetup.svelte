<!-- Walks through getting kanata, naming the exact files to pick. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { os } from '../platform';
  import { runner } from '../runner.svelte';
  import Rich from './Rich.svelte';

  /** Names in kanata's release: an archive, and the plain build inside it. */
  const FILES = {
    windows: { archive: 'windows-binaries-x64.zip', program: 'kanata_windows_tty_winIOv2_x64.exe' },
    macos: { archive: 'macos-binaries-arm64.zip', program: 'kanata_macos_arm64' },
    linux: { archive: 'linux-binaries-x64.zip', program: 'kanata_linux_x64' },
  } as const;
  const { archive, program } = FILES[os];

  let chosen = $derived(runner.settings?.kanataPath ?? null);
</script>

<div aria-live="polite">
  {#if !runner.kanata}
    <p class="text-sm text-muted">{t('engine.checking')}</p>
  {:else if runner.found}
    <div class="flex flex-wrap items-center gap-3 rounded-xl border-2 border-ok p-3">
      <span class="text-lg font-bold text-ok" aria-hidden="true">✓</span>
      <span class="min-w-0 flex-1">
        <span class="block text-sm font-semibold">{t('engine.ready', { version: runner.kanata.version ?? '' })}</span>
        <span class="block text-xs break-all text-muted select-text">{runner.kanata.path}</span>
      </span>
      <button class="btn" disabled={runner.busy} onclick={() => runner.pick()}>{t('engine.chooseOther')}</button>
    </div>
  {:else}
    <p class="mb-3 text-sm text-muted">{t('engine.what')}</p>
    {#if chosen}
      <p class="mb-3 rounded-lg border-2 border-err p-2.5 text-sm break-all" role="alert">{t('engine.badFile', { path: chosen, file: program })}</p>
    {/if}
    <ol class="space-y-3 text-sm">
      <li class="flex gap-3">
        <span class="step" aria-hidden="true">1</span>
        <span class="min-w-0 flex-1 space-y-2">
          <span class="block break-words"><Rich key="engine.step1" params={{ file: archive }} /></span>
          <button class="btn" onclick={runner.openDownloads}>{t('engine.open')} <span aria-hidden="true">↗</span></button>
        </span>
      </li>
      <li class="flex gap-3">
        <span class="step" aria-hidden="true">2</span>
        <span class="min-w-0 flex-1 self-center"><Rich key={os === 'windows' ? 'engine.step2.windows' : 'engine.step2.other'} /></span>
      </li>
      <li class="flex gap-3">
        <span class="step" aria-hidden="true">3</span>
        <span class="min-w-0 flex-1 space-y-2">
          <span class="block break-words"><Rich key="engine.step3" params={{ file: program }} /></span>
          <button class="btn-primary" disabled={runner.busy} onclick={() => runner.pick()}>{t('engine.choose')}</button>
        </span>
      </li>
    </ol>
    {#if os === 'windows'}<p class="mt-3 text-xs text-muted">{t('engine.arm')}</p>{/if}
  {/if}
</div>

<style>
  .step {
    display: grid;
    flex-shrink: 0;
    width: 1.75rem;
    height: 1.75rem;
    place-items: center;
    border-radius: 999px;
    background: var(--accent);
    color: var(--accent-fg);
    font-weight: 600;
  }
</style>
