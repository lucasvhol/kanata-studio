<!-- The two ways to choose a key: press it, or find it in a list. -->
<script lang="ts">
  import { onDestroy } from 'svelte';

  import { t } from '../i18n/index.svelte';
  import { listener, LISTEN_SECONDS, LISTENING } from '../listener.svelte';
  import { picker } from '../picker.svelte';
  import { runner } from '../runner.svelte';
  import type { Action, Mod } from '../types';
  import Icon from './Icon.svelte';

  interface Props {
    /** What it is for. Read out with the buttons, and the title of the list. */
    title: string;
    onpick: (action: Action) => unknown;
    /** Take only a key, without Ctrl, Shift and so on. */
    single?: boolean;
    layers?: boolean;
    value?: Action | undefined;
    /** The obvious next step. */
    strong?: boolean;
    /** Tells who is listening, for whoever wants to show it. */
    id?: string;
  }

  const own = $props.id();
  let { title, onpick, single = false, layers = false, value, strong = false, id = own }: Props = $props();

  let listening = $derived(listener.isFor(id));
  const key = (name: string, mods: Mod[] = []): Action => ({ kind: 'key', name, mods });

  function press() {
    if (listening) listener.stop();
    else listener.start(id, (p) => onpick(key(p.name, single ? [] : p.mods)));
  }

  function list() {
    if (single) picker.showKey(title, (name) => onpick(key(name)));
    else picker.show(title, onpick, { mods: true, layers, value });
  }

  onDestroy(() => {
    if (listening) listener.stop();
  });
</script>

<div role="group" aria-label={title}>
  <div class="flex flex-wrap gap-1.5">
    <!-- One button for both, so that keyboard focus stays where it is. -->
    <button type="button" class={listening ? 'btn-on' : strong ? 'btn-primary' : 'btn'} {...{ [LISTENING]: listening || undefined }} onclick={press}>
      <Icon name={listening ? 'close' : 'key'} />
      {listening ? t('common.cancel') : t('press.start')}
    </button>
    <button type="button" class="btn" onclick={list}><Icon name="list" />{t('press.list')}</button>
  </div>
  <!-- Always present, because screen readers only watch regions that exist. -->
  <div aria-live="polite">
    {#if listening}
      <div class="space-y-1 pt-2.5 text-sm">
        <p class="font-semibold">{t('press.now')}</p>
        <p class="text-xs text-muted">{t('press.hint', { seconds: LISTEN_SECONDS })}</p>
        {#if runner.active}<p class="text-xs text-muted">{t('header.findWhileRunning')}</p>{/if}
      </div>
    {/if}
  </div>
</div>
