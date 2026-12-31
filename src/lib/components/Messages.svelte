<!-- What the user has to know, above the keyboard. Nothing is shown while
     everything is fine. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { keyLabel } from '../keys';
  import { appsUsing } from '../layers';
  import { locate } from '../problem';
  import { runner } from '../runner.svelte';
  import { studio } from '../state.svelte';
  import { isReachable } from '../summary';
  import { ui } from '../ui.svelte';
  import Icon from './Icon.svelte';
  import Rich from './Rich.svelte';

  let status = $derived(runner.state.status);
  let place = $derived(studio.problem && studio.project ? locate(studio.project, studio.kbd, studio.problem) : null);

  /** Text of the link to what has to be changed. */
  let show = $derived.by(() => {
    switch (place?.kind) {
      case 'key':
        return t('problem.show', { name: keyLabel(place.key) });
      case 'layer':
        return t('problem.show', { name: place.layer });
      case 'combo':
        return t('problem.show', { name: (studio.project?.combos[place.index]?.keys ?? []).map(keyLabel).join(' + ') });
      case 'code':
        return t('problem.code');
      default:
        return t('banner.details');
    }
  });

  function go() {
    if (place?.kind === 'key') studio.show(place.layer, place.key);
    else if (place?.kind === 'layer') studio.show(place.layer, null);
    else if (place?.kind === 'combo') {
      studio.selectedKey = null;
      ui.view = 'combos';
      ui.comboOpen = place.index;
    } else ui.advancedOpen = place?.kind === 'code' ? 'code' : 'file';
  }

  /** Nothing the user does here has an effect before a key opens this layer. */
  let unreachable = $derived(
    !!studio.project &&
      !studio.isBase &&
      !appsUsing(studio.project, studio.activeLayer).length &&
      !isReachable(studio.project, studio.activeLayer),
  );
</script>

<!-- Always there, so that a new message is read out. -->
<div role="status" class="space-y-2 *:last:mb-4">
  {#if studio.capturing}
    <div class="banner">
      <Icon name="find" class="size-5" />
      <p class="min-w-0 flex-1 basis-80">
        <strong class="font-semibold">{t('find.hint')}</strong>
        {#if runner.active}{t('find.whileRunning')}{/if}
      </p>
      <button class="btn" data-no-capture onclick={() => (studio.capturing = false)}>{t('common.cancel')}</button>
    </div>
  {:else}
    {#if status.state === 'failed'}
      <div class="banner failed">
        <Icon name="alert" class="size-5 text-err" />
        <p class="min-w-0 flex-1 basis-80">{t(`banner.failed.${status.cause}`)}</p>
        <button class="btn" onclick={() => (ui.advancedOpen = 'log')}>{t('banner.details')}</button>
        <button class="btn" onclick={() => (ui.settingsOpen = true)}>{t('settings.title')}</button>
        <button class="btn-primary" disabled={runner.busy} onclick={runner.start}>{t('banner.retry')}</button>
      </div>
    {:else if status.state === 'stopped' && status.reason}
      <div class="banner">
        <Icon name="info" class="size-5" />
        <p class="min-w-0 flex-1 basis-80">{t('banner.closed')}</p>
        <button class="btn-primary" disabled={runner.busy} onclick={runner.start}>{t('runner.start')}</button>
      </div>
    {/if}
    {#if studio.problem}
      <div class="banner failed">
        <Icon name="alert" class="size-5 text-err" />
        <p class="line-clamp-4 min-w-0 flex-1 basis-80 break-words select-text"
          >{t('status.problem', { message: studio.problem.help ?? studio.problem.message })}</p
        >
        <button class="link min-h-9" onclick={go}>{show}</button>
      </div>
    {/if}
    {#if unreachable}
      <div class="banner">
        <Icon name="info" class="size-5" />
        <p class="min-w-0 flex-1 basis-80"><Rich key="layers.unreachable" params={{ base: studio.baseLayer }} /></p>
      </div>
    {/if}
  {/if}
</div>

<style>
  .banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 0.75rem;
    border-radius: 0.5rem;
    background: color-mix(in oklab, var(--key-changed) 24%, var(--panel));
    padding: 0.5rem 0.625rem 0.5rem 0.875rem;
    font-size: var(--text-sm);
  }
  .failed {
    background: color-mix(in oklab, var(--err) 14%, var(--panel));
  }
  @media (forced-colors: active) {
    .banner {
      border: 1px solid CanvasText;
    }
  }
</style>
