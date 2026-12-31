<!-- In the place of the editor row while nothing is selected, so that it moves
     nothing: what to press, and that no key opens the layer in the picture. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { appsUsing } from '../layers';
  import { runner } from '../runner.svelte';
  import { studio } from '../state.svelte';
  import { isReachable } from '../summary';
  import { ui } from '../ui.svelte';
  import Icon from './Icon.svelte';
  import Rich from './Rich.svelte';

  /** `editing` while the editor row is there. */
  let { editing }: { editing: boolean } = $props();

  /** Nothing the user does here has an effect before a key opens this layer. */
  let unreachable = $derived(
    !!studio.project &&
      ui.view !== 'combos' &&
      !studio.isBase &&
      !appsUsing(studio.project, studio.activeLayer).length &&
      !isReachable(studio.project, studio.activeLayer),
  );
</script>

<!-- Always there, so that a new hint is read out. -->
<div role="status">
  {#if studio.capturing}
    <div class="hint">
      <Icon name="find" class="size-5" />
      <p class="min-w-0 flex-1 basis-80">
        <strong class="font-semibold">{t('find.hint')}</strong>
        {#if runner.active}{t('find.whileRunning')}{/if}
      </p>
      <button class="btn" data-no-capture onclick={() => (studio.capturing = false)}>{t('common.cancel')}</button>
    </div>
  {:else if unreachable && !editing}
    <div class="hint">
      <Icon name="info" class="size-5" />
      <p class="min-w-0 flex-1 basis-80"><Rich key="layers.unreachable" params={{ base: studio.baseLayer }} /></p>
    </div>
  {/if}
</div>

<style>
  .hint {
    display: flex;
    min-height: 3.5rem;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 0.75rem;
    border-radius: 0.875rem;
    background: color-mix(in oklab, var(--key-changed) 24%, var(--panel));
    padding: 0.5rem 0.5rem 0.5rem 1rem;
    font-size: var(--text-sm);
  }
  @media (forced-colors: active) {
    .hint {
      border: 1px solid CanvasText;
    }
  }
</style>
