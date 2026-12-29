<!-- Gets kanata with one click, or walks through doing it by hand. -->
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
  let root = $state<HTMLElement>();

  async function download() {
    await runner.getKanata();
    // The button that was pressed is gone, so keyboard users go on from here.
    if (document.activeElement === document.body) root?.focus();
  }
</script>

{#snippet progress(percent: number)}
  <div class="space-y-1.5 text-sm">
    <!-- The bar tells screen readers how far it is, so the number need not. -->
    <p>{t('engine.downloading')} <span aria-hidden="true">{percent}%</span></p>
    <progress class="block w-full" max="100" value={percent} aria-label={t('engine.downloading')}></progress>
  </div>
{/snippet}

<div bind:this={root} tabindex="-1" class="outline-none" aria-live="polite">
  {#if !runner.kanata}
    <p class="text-sm text-muted">{t('engine.checking')}</p>
  {:else if runner.found}
    <div class="flex flex-wrap items-center gap-3 rounded-xl border-2 border-ok p-3">
      <span class="text-lg font-bold text-ok" aria-hidden="true">✓</span>
      <span class="min-w-0 flex-1">
        <span class="block text-sm font-semibold">{t('engine.ready', { version: runner.kanata.version ?? '' })}</span>
        <span class="block text-xs break-all text-muted select-text">{runner.kanata.path}</span>
      </span>
      <button class="btn" disabled={runner.busy || runner.download !== null} onclick={() => runner.getKanata()}>{t('engine.getNewest')}</button>
      <button class="btn" disabled={runner.busy || runner.download !== null} onclick={() => runner.pick()}>{t('engine.chooseOther')}</button>
      {#if runner.download !== null}<div class="w-full">{@render progress(runner.download)}</div>{/if}
    </div>
  {:else}
    <p class="mb-3 text-sm text-muted">{t('engine.what')}</p>
    {#if chosen}
      <p class="mb-3 rounded-lg border-2 border-err p-2.5 text-sm break-all" role="alert">{t('engine.badFile', { path: chosen, file: program })}</p>
    {/if}
    <div class="space-y-3 rounded-xl border-2 border-accent p-4">
      <p class="text-sm">{t('engine.downloadWhat')}</p>
      {#if runner.download !== null}
        {@render progress(runner.download)}
      {:else}
        <button class="btn-primary" disabled={runner.busy || !runner.folder} onclick={download}>{t('engine.download')}</button>
      {/if}
      <p class="flex flex-wrap items-center gap-x-2 text-xs text-muted">
        <span>{t('engine.folder')}</span>
        <span class="break-all text-fg select-text">{runner.folder}</span>
        <button class="btn-quiet px-0 underline" disabled={runner.busy || runner.download !== null} onclick={() => runner.pickFolder()}>{t('engine.changeFolder')}</button>
      </p>
    </div>
    <div class="mt-4 flex flex-wrap items-center gap-3 text-sm">
      <span>{t('engine.have')}</span>
      <button class="btn" disabled={runner.busy || runner.download !== null} onclick={() => runner.pick()}>{t('engine.choose')}</button>
    </div>
    <details class="mt-4">
      <summary class="cursor-pointer text-sm font-medium">{t('engine.manual')}</summary>
      <ol class="mt-3 space-y-3 text-sm">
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
            <button class="btn" disabled={runner.busy} onclick={() => runner.pick()}>{t('engine.choose')}</button>
          </span>
        </li>
      </ol>
      {#if os === 'windows'}<p class="mt-3 text-xs text-muted">{t('engine.arm')}</p>{/if}
    </details>
  {/if}
</div>

<style>
  progress {
    height: 0.75rem;
    overflow: hidden;
    appearance: none;
    border: 1px solid var(--border-strong);
    border-radius: 999px;
    background: var(--panel-2);
  }
  progress::-webkit-progress-bar {
    background: var(--panel-2);
  }
  progress::-webkit-progress-value {
    background: var(--accent);
  }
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
