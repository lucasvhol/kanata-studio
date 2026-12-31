<!-- Every setting applies as soon as it is changed. -->
<script lang="ts">
  import { i18n, LOCALES, t, type LocaleChoice } from '../i18n/index.svelte';
  import { keyboardName } from '../keys';
  import { os } from '../platform';
  import { runner } from '../runner.svelte';
  import { studio } from '../state.svelte';
  import { theme, type ThemeChoice } from '../theme.svelte';
  import { TEXT_SIZES, ui } from '../ui.svelte';
  import { updates } from '../updates.svelte';
  import type { RunnerMode } from '../types';
  import EngineSetup from './EngineSetup.svelte';
  import Modal from './Modal.svelte';
  import Segmented from './Segmented.svelte';
  import UpdateToggle from './UpdateToggle.svelte';

  const THEMES: readonly ThemeChoice[] = ['light', 'dark', 'system'];
  const MODES: readonly RunnerMode[] =
    os === 'linux' ? ['child-process', 'systemd-user', 'external'] : ['child-process', 'external'];
  const TOGGLES = ['startOnLaunch', 'launchAtLogin', 'closeToTray', 'followActiveLayer'] as const;

  let badPort = $state(false);

  function setPort(input: HTMLInputElement) {
    const port = Number(input.value);
    badPort = !Number.isInteger(port) || port < 1024 || port > 65535;
    if (!badPort) void runner.set({ port });
  }
</script>

<Modal open={ui.settingsOpen} title={t('settings.title')} width="w-[40rem]" onclose={() => (ui.settingsOpen = false)}>
  <div class="space-y-7">
    <section class="space-y-4">
      <h3 class="heading">{t('settings.appearance')}</h3>
      <Segmented
        label={t('settings.language')}
        options={[{ value: 'system' as LocaleChoice, label: t('settings.languageSystem') }, ...LOCALES.map((l) => ({ value: l.id, label: l.name }))]}
        value={i18n.choice}
        onchange={(c) => i18n.set(c)}
      />
      <div>
        <h4 class="text-sm font-medium">{t('settings.keyboard')}</h4>
        <p class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          {keyboardName(studio.keyboard)}
          <button class="btn" onclick={() => (ui.keyboardOpen = true)}>{t('keyboard.change')}</button>
        </p>
      </div>
      <Segmented
        label={t('settings.theme')}
        options={THEMES.map((v) => ({ value: v, label: t(`settings.theme.${v}`) }))}
        value={theme.choice}
        onchange={(c) => theme.set(c)}
      />
      <Segmented
        label={t('settings.textSize')}
        options={TEXT_SIZES.map((s) => ({ value: s, label: `${s} %` }))}
        value={ui.textSize}
        onchange={(s) => ui.setTextSize(s)}
      />
      <label class="flex cursor-pointer gap-2.5 text-sm">
        <input
          type="checkbox"
          class="mt-0.5 size-4"
          checked={ui.advanced}
          aria-describedby="advanced-hint"
          onchange={(e) => ui.setMode(e.currentTarget.checked ? 'advanced' : 'simple')}
        />
        <span
          ><span class="block font-medium">{t('settings.advanced')}</span>
          <span id="advanced-hint" class="block text-xs text-muted">{t('settings.advancedHint')}</span></span
        >
      </label>
    </section>

    {#if runner.settings}
      {@const s = runner.settings}
      <section class="space-y-3">
        <h3 class="heading">{t('settings.engine')}</h3>
        <EngineSetup />
      </section>

      <section class="space-y-2.5">
        <h3 class="heading">{t('settings.behaviour')}</h3>
        {#each TOGGLES as key (key)}
          <label class="flex cursor-pointer items-center gap-2.5 text-sm">
            <input
              type="checkbox"
              class="size-4"
              checked={s[key]}
              onchange={(e) => runner.set({ [key]: e.currentTarget.checked })}
            />
            {t(`settings.${key}`)}
          </label>
        {/each}
      </section>

      {#if os === 'windows'}
        <section class="space-y-3">
          <h3 class="heading">{t('apps.title')}</h3>
          <label class="flex cursor-pointer gap-2.5 text-sm">
            <input
              type="checkbox"
              class="mt-0.5 size-4"
              checked={runner.settings?.perApp ?? false}
              disabled={!runner.settings}
              aria-describedby="per-app-hint"
              onchange={(e) => runner.set({ perApp: e.currentTarget.checked })}
            />
            <span
              ><span class="block font-medium">{t('settings.perApp')}</span>
              <span id="per-app-hint" class="block text-xs text-muted">{t('settings.perAppHint')}</span></span
            >
          </label>
        </section>
      {/if}

      {#if updates.supported}
        <section class="space-y-3">
          <h3 class="heading">{t('settings.updates')}</h3>
          <div class="flex flex-wrap items-center gap-3 text-sm">
            <span>{t('update.version', { version: updates.version })}</span>
            <button class="btn" disabled={updates.checking || updates.progress !== null} onclick={() => updates.check()}
              >{updates.checking ? t('update.checking') : t('update.check')}</button
            >
          </div>
          <UpdateToggle />
        </section>
      {/if}

      {#if ui.advanced}
        <section class="space-y-3">
          <h3 class="heading" id="mode-title">{t('settings.how')}</h3>
          <div class="space-y-2" role="radiogroup" aria-labelledby="mode-title">
            {#each MODES as m (m)}
              <label class="choice">
                <input
                  type="radio"
                  name="runner-mode"
                  class="mt-1"
                  checked={s.mode === m}
                  aria-describedby="mode-{m}"
                  onchange={() => runner.set({ mode: m })}
                />
                <span>
                  <span class="block text-sm font-medium">{t(`settings.mode.${m}`)}</span>
                  <span id="mode-{m}" class="block text-xs text-muted">{t(`settings.mode.${m}Hint`)}</span>
                </span>
              </label>
            {/each}
          </div>
          <div class="grid grid-cols-[9rem_1fr] gap-3 text-sm">
            <label>
              <span class="mb-1 block font-medium">{t('settings.port')}</span>
              <input
                type="number"
                min="1024"
                max="65535"
                class="field w-full font-mono"
                value={s.port}
                aria-invalid={badPort}
                aria-describedby={badPort ? 'port-error' : undefined}
                onchange={(e) => setPort(e.currentTarget)}
              />
            </label>
            <label>
              <span class="mb-1 block font-medium">{t('settings.args')}</span>
              <input
                class="field w-full font-mono"
                placeholder="--debug"
                value={s.extraArgs.join(' ')}
                onchange={(e) => runner.set({ extraArgs: e.currentTarget.value.split(/\s+/).filter(Boolean) })}
              />
            </label>
          </div>
          {#if badPort}<p id="port-error" class="text-sm text-err" role="alert">{t('settings.portError')}</p>{/if}
        </section>
      {/if}
    {/if}
  </div>
  {#snippet footer()}
    <button class="btn-primary ml-auto" onclick={() => (ui.settingsOpen = false)}>{t('common.done')}</button>
  {/snippet}
</Modal>

<style>
  .heading {
    font-size: var(--text-base);
    font-weight: 600;
  }
</style>
