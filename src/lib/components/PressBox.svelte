<!--
  Takes the next key, shortcut or mouse button while it has the focus. It never
  traps anyone: Tab leaves it, and so does a click anywhere else.
-->
<script lang="ts">
  import { Chord, type Pressed } from '../chord';
  import { t } from '../i18n/index.svelte';
  import { codeToName, MOD_LABEL, mouseButtonToName } from '../keys';
  import { runner } from '../runner.svelte';
  import type { Mod } from '../types';

  interface Props {
    onpick: (pressed: Pressed) => unknown;
    /** Take the focus when the window opens. */
    first: boolean;
  }

  let { onpick, first }: Props = $props();

  const id = $props.id();
  let box = $state<HTMLElement>();
  let listening = $state(false);
  /** Held right now, shown while the user decides. */
  let mods = $state<Mod[]>([]);
  let chord = new Chord();

  export const focus = () => box?.focus();

  function reset() {
    chord = new Chord();
    mods = [];
  }

  function done(pressed: Pressed | undefined) {
    mods = chord.mods;
    if (!pressed) return;
    reset();
    onpick(pressed);
  }

  function onkey(e: KeyboardEvent) {
    // The way out. Tab itself is in the list.
    if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) return;
    e.preventDefault();
    e.stopPropagation();
    const name = codeToName(e.code);
    // Held down since before, like the Enter that opened the window.
    if (!name || e.repeat) return;
    done(e.type === 'keydown' ? chord.down(name, e.timeStamp) : chord.up(name));
  }

  function onpointerdown(e: PointerEvent) {
    const name = mouseButtonToName(e.button);
    // A left click works the page, here like everywhere else.
    if (e.button === 0 || !name) return;
    e.preventDefault();
    e.stopPropagation();
    swallowClick();
    done(chord.press(name));
  }

  /** What follows a mouse button that was just chosen: menus, scrolling, going back. */
  function swallowClick() {
    const events = new AbortController();
    for (const type of ['mousedown', 'mouseup', 'auxclick', 'contextmenu']) {
      window.addEventListener(
        type,
        (e) => {
          e.preventDefault();
          e.stopImmediatePropagation();
        },
        { capture: true, signal: events.signal },
      );
    }
    setTimeout(() => events.abort(), 600);
  }
</script>

<div>
  <div
    bind:this={box}
    class="box"
    class:listening
    role="textbox"
    aria-readonly="true"
    aria-label={t('press.now')}
    aria-describedby={id}
    tabindex="0"
    data-autofocus={first || undefined}
    onkeydown={onkey}
    onkeyup={onkey}
    {onpointerdown}
    onfocus={() => (listening = true)}
    onblur={() => {
      listening = false;
      reset();
    }}
  >
    {#each mods as m (m)}<span class="cap cap-changed">{MOD_LABEL[m]}</span>{/each}
    <span class="cap cap-empty waiting" aria-hidden="true">…</span>
    <span class="min-w-0 font-semibold">{listening ? t('press.now') : t('press.click')}</span>
  </div>
  <p {id} class="mt-1.5 text-xs text-muted">
    {t('press.hint')}
    {#if runner.active}{t('find.whileRunning')}{/if}
  </p>
</div>

<style>
  .box {
    display: flex;
    min-height: 4.5rem;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    border-radius: 0.5rem;
    background: var(--panel-2);
    padding: 0.5rem 1rem;
    font-size: var(--text-sm);
    cursor: pointer;
  }
  .listening .waiting {
    border-color: var(--ink);
    color: var(--fg);
    animation: wait 1.2s ease-in-out infinite alternate;
  }
  .box:focus {
    outline: 2px solid var(--ink);
    outline-offset: -2px;
  }
  @keyframes wait {
    from {
      opacity: 0.45;
    }
  }
</style>
