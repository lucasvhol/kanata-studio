<!--
  One key of the picture. Each cue means one thing: blue is a change, the thick
  ring is the selection, the thin outline around it is the focus of the keyboard,
  a key that went down is pressed, a flat one is as on the first layer, and a dot
  opens a layer. Red with a sign is something kanata cannot use.
-->
<script lang="ts">
  import { layoutCap } from '../captext';
  import { t } from '../i18n/index.svelte';
  import { keyLabel, shortLabel } from '../keys';
  import { outline, roundedPath, type KeyGeom } from '../layout';
  import type { KeySummary } from '../summary';
  import { PATHS, SOLID } from './Icon.svelte';

  interface Props {
    /** Position and size in the units of the drawing. */
    geom: KeyGeom;
    summary: KeySummary;
    /** What screen readers say. */
    spoken: string;
    /** One CSS pixel in the same units. */
    pixel: number;
    /** Undefined when keys are plain buttons, not toggles. */
    selected?: boolean | undefined;
    pressed?: boolean;
    /** Roving tabindex: only one key in a keyboard is a Tab stop. */
    tabbable?: boolean;
    /** `byKeyboard` when it was activated with Enter or Space. */
    onselect?: ((name: string, byKeyboard: boolean) => void) | undefined;
    onfocus?: (name: string) => void;
  }

  let { geom, summary, spoken, pixel, selected, pressed = false, tabbable = false, onselect, onfocus }: Props = $props();

  // A key is a face on a body that shows around it, most of all at the bottom,
  // as in the app icon.
  const BODY = { side: 2.5, top: 2.5, bottom: 2.5 };
  const FACE = { side: 5, top: 4.5, bottom: 8 };
  /** The ring touches the key, the outline does not. Both fit between two keys. */
  const RING = { side: 2, top: 2, bottom: 2 };
  const FOCUS = { side: -1.5, top: -1.5, bottom: -1.5 };
  /** Nobody can read smaller text, however small the keyboard gets. */
  let smallest = $derived(11 * pixel);
  /** Text grows with the key, but not beyond the size of titles. */
  const limit = (units: number, largest: number) => Math.max(Math.min(units, largest * pixel), smallest);
  /** Letters are read as signs, words as text. */
  let letter = $derived(limit(18, 22));
  let word = $derived(limit(13.5, 15));
  let small = $derived(limit(11.5, 13));

  let name = $derived(geom.name);
  let changed = $derived(summary.kind !== 'default' && !summary.inherited);
  /** What a tap does now, with the old name in the corner. Otherwise only the name. */
  let replaced = $derived(summary.main !== undefined);

  /** On the picture, the position already says that a key is on the number pad. */
  let label = $derived(keyLabel(name).replace(/^Num (?=.$|Enter$)/, ''));
  let names = $derived([...new Set([label, shortLabel(name).replace(/^Num (?=.$)/, '')])]);
  const isSign = (text: string) => [...text].length === 1;
  let own = $derived({ texts: names, max: isSign(label) ? letter : word, ...(isSign(label) ? {} : { wrap: limit(12.5, 14) }) });

  let on = $derived(
    layoutCap({
      face: { left: FACE.side + 1.5, right: geom.w - FACE.side - 1.5, top: FACE.top, bottom: geom.h - FACE.bottom },
      main: summary.icon
        ? { icon: Math.max(20, smallest) }
        : summary.main !== undefined
          ? { texts: [summary.main, ...(summary.short ? [summary.short] : [])], signs: summary.signs, max: isSign(summary.main) ? limit(17, 21) : word }
          : own,
      name: own,
      old: replaced ? names : undefined,
      sign: summary.problem,
      corner: summary.dot ? 'dot' : summary.corner ? [summary.corner, ...(summary.cornerShort ?? []), '…'] : undefined,
      small,
      smallest,
      pixel,
    }),
  );
</script>

{#snippet cap()}
  <path class="body" d={roundedPath(outline(geom, BODY), 8)} />
  <g class="face">
    <path class="top" d={roundedPath(outline(geom, FACE), 5.5)} />
    {#if on.old}<text class="old" x={on.old.x} y={on.old.y} font-size={on.old.size}>{on.old.text}{' '}</text>{/if}
    {#if on.icon && summary.icon}
      <g class="icon" transform="translate({on.icon.x - on.icon.size / 2} {on.icon.y - on.icon.size / 2}) scale({on.icon.size / 16})">
        <path d={SOLID[summary.icon]} />
        <path class="lines" d={PATHS[summary.icon]} />
      </g>
    {/if}
    {#each on.main as { text, size, x, y }, i (i)}<text class="main" {x} {y} font-size={size}>{text}{' '}</text>{/each}
    {#if on.sign}<path class="sign" d={SOLID.problem} transform="translate({on.sign.x - on.sign.r} {on.sign.y - on.sign.r}) scale({on.sign.r / 8})" />{/if}
    {#if on.dot}
      <circle class="dot" cx={on.dot.x} cy={on.dot.y} r={on.dot.r} style:fill={summary.dot} />
    {:else if on.corner}
      <text class="corner" x={on.corner.x} y={on.corner.y} font-size={on.corner.size}>{on.corner.text}{' '}</text>
    {/if}
  </g>
{/snippet}

{#if geom.fixed}
  <g class="keycap fixed" transform="translate({geom.x} {geom.y})" role="img" aria-label="{keyLabel(name)}. {t('keyboard.fixed')}">
    <title>{t('keyboard.fixed')}</title>
    {@render cap()}
  </g>
{:else}
  <g
    class="keycap"
    class:pressed
    class:selected
    class:inherited={summary.inherited}
    class:changed
    class:problem={summary.problem}
    transform="translate({geom.x} {geom.y})"
    role="button"
    tabindex={tabbable ? 0 : -1}
    data-key={name}
    aria-label={spoken}
    aria-pressed={selected}
    onfocus={() => onfocus?.(name)}
    onclick={() => onselect?.(name, false)}
    onkeydown={(e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onselect?.(name, true);
      }
    }}
  >
    {#if summary.problem}<title>{spoken}</title>{:else if changed || summary.inherited}<title>{t('picker.title', { name: keyLabel(name), row: summary.phrase })}</title>{:else if on.main.map((m) => m.text).join(' ') !== keyLabel(name)}<title>{keyLabel(name)}</title>{/if}
    {@render cap()}
    <path class="ring" d={roundedPath(outline(geom, RING), 8.5)} />
    <path class="focus" d={roundedPath(outline(geom, FOCUS), 11.5)} />
  </g>
{/if}

<style>
  .keycap {
    cursor: pointer;
    outline: none;
  }
  .body {
    fill: var(--key-side);
  }
  .top {
    fill: var(--key-top);
    transition: fill 90ms ease;
  }
  .face {
    transition: transform 70ms ease;
  }
  .keycap:not(.fixed):hover .top {
    fill: color-mix(in oklab, var(--key-top) 91%, var(--ink));
  }
  /* Changed keys also differ in lightness, so the cue does not depend on telling
     hues apart. */
  .changed .body {
    fill: var(--key-changed-side);
  }
  .changed .top,
  .keycap.changed:hover .top {
    fill: var(--key-changed);
  }
  .changed :is(text, .icon) {
    fill: var(--key-changed-label) !important;
    color: var(--key-changed-label) !important;
  }
  .keycap.changed:hover .top {
    fill: color-mix(in oklab, var(--key-changed) 82%, white);
  }
  .problem .body {
    fill: color-mix(in oklab, var(--err) 72%, black);
  }
  .problem .top,
  .keycap.problem:hover .top {
    fill: var(--err);
  }
  .problem :is(text, .icon, .sign) {
    fill: var(--err-fg) !important;
    color: var(--err-fg) !important;
  }
  .sign {
    pointer-events: none;
  }
  .keycap.problem:hover .top {
    fill: color-mix(in oklab, var(--err) 88%, var(--err-fg));
  }
  .pressed .face {
    transform: translateY(4px);
  }
  .ring,
  .focus {
    display: none;
    fill: none;
    stroke: var(--key-selected);
    pointer-events: none;
  }
  .ring {
    stroke-width: 3;
  }
  .focus {
    stroke-width: 1.5;
  }
  .selected .ring,
  .keycap:focus-visible .focus {
    display: inline;
  }
  /* Quieter, but still readable text. The whole key is one flat face. */
  .inherited .body {
    fill: var(--key-faded);
    transition:
      fill 90ms ease,
      transform 70ms ease;
  }
  .inherited.pressed .body {
    transform: translateY(4px);
  }
  .inherited:hover .body {
    fill: color-mix(in oklab, var(--key-faded) 91%, var(--ink));
  }
  .inherited .top,
  .keycap.inherited:hover .top {
    fill: transparent;
  }
  .inherited .dot {
    stroke: var(--key-faded);
  }
  .inherited :is(text, .icon),
  .fixed .main {
    fill: var(--key-legend);
    color: var(--key-legend);
    font-weight: 450;
  }
  .fixed {
    cursor: not-allowed;
  }
  .fixed .top {
    fill: transparent;
  }
  @media (forced-colors: active) {
    .keycap .top {
      stroke: var(--key-side);
    }
    .body {
      fill: Canvas;
      stroke: var(--key-side);
    }
    .changed :is(.body, .top) {
      stroke: Highlight;
    }
    .changed .body {
      fill: Highlight;
    }
    .inherited :is(.body, .top) {
      stroke: none;
    }
  }
  .icon {
    pointer-events: none;
    color: var(--key-label);
  }
  .icon path {
    fill: currentColor;
  }
  .icon .lines {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  /* The line around it keeps every colour apart from the blue of the key. */
  .dot {
    stroke: var(--key-top);
    stroke-width: 1.75;
    pointer-events: none;
  }
  text {
    pointer-events: none;
    fill: var(--key-legend);
    font-family: var(--font-sans);
    font-weight: 500;
  }
  .main {
    fill: var(--key-label);
    font-weight: 600;
    text-anchor: middle;
  }
  .corner {
    text-anchor: end;
  }
</style>
