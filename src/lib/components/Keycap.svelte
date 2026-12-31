<!--
  One key of the picture. Each cue means one thing: blue is a change, the outline
  is the selection, a key that went down is pressed, and a dot opens a layer.
-->
<script lang="ts">
  import { fitLine, fitText, textWidth } from '../captext';
  import { t } from '../i18n/index.svelte';
  import { keyLabel } from '../keys';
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
  const RING = { side: -0.5, top: -0.5, bottom: -0.5 };
  /** Nobody can read smaller text, however small the keyboard gets. */
  let smallest = $derived(11 * pixel);
  /** Text grows with the key, but not beyond the size of titles. */
  const limit = (units: number, largest: number) => Math.max(Math.min(units, largest * pixel), smallest);
  /** Letters are read as signs, words as text. */
  let letter = $derived(limit(18, 22));
  let word = $derived(limit(13.5, 15));
  let small = $derived(limit(11.5, 13));
  const LINE = 1.1;
  const DOT = 4.5;
  /** From the baseline up to the middle of capitals. */
  const MIDDLE = 0.35;

  let name = $derived(geom.name);
  let changed = $derived(summary.kind !== 'default' && !summary.inherited);
  /** What a tap does now, with the old name in the corner. Otherwise only the name. */
  let replaced = $derived(summary.main !== undefined);

  let left = $derived(FACE.side + 1.5);
  let right = $derived(geom.w - FACE.side - 1.5);
  let low = $derived(geom.h - FACE.bottom);

  let old = $derived(replaced ? fitLine([keyLabel(name)], right - left + 1, small, smallest) : null);

  /** Bottom right. If there is no room for the words beside the action, a sign says that there is more. */
  let corner = $derived.by(() => {
    if (summary.dot || !summary.corner) return null;
    const room = right - left;
    const beside = replaced ? Math.min(textWidth(summary.main ?? ''), textWidth(summary.short ?? summary.main ?? '')) * smallest + 4 : 0;
    const width = textWidth(summary.corner) * small;
    return width <= room - beside ? { text: summary.corner, width } : { text: '…', width: small * 0.75 };
  });
  let taken = $derived(summary.dot ? DOT * 2 + 3 : corner ? corner.width + 4 : 0);

  /** The new action, on one line below the old name. */
  let action = $derived.by(() => {
    if (summary.main === undefined) return null;
    const room = right - left - taken;
    const sign = [...summary.main].length === 1;
    const { text, size } = fitLine([summary.main, ...(summary.short ? [summary.short] : [])], room, sign ? limit(17, 21) : word, smallest);
    const width = summary.icon ? 20 : textWidth(text) * size;
    // In the middle of the key, or as near as what is in the corner allows.
    const x = Math.max(left + width / 2, Math.min(geom.w / 2, right - taken - width / 2));
    return { text, size, x, y: (FACE.top + small + low) / 2 + 0.5 };
  });

  /** On the picture, the position already says that a key is on the number pad. */
  let label = $derived(keyLabel(name).replace(/^Num (?=.$|Enter$)/, ''));
  let own = $derived(
    replaced
      ? null
      : [...label].length === 1
        ? { lines: [label], size: letter }
        : corner || summary.dot
          ? (({ text, size }) => ({ lines: [text], size }))(fitLine([label], right - left + 2, word, smallest))
          : fitText(label, right - left + 2, word, smallest, limit(12.5, 14)),
  );
  let cornerY = $derived(action ? action.y + MIDDLE * small : low - 2);
</script>

{#snippet cap()}
  <path class="body" d={roundedPath(outline(geom, BODY), 8)} />
  <g class="face">
    <path class="top" d={roundedPath(outline(geom, FACE), 5.5)} />
    {#if old}<text class="old" x={left} y={FACE.top + 1.5 + old.size * 0.74} font-size={old.size}>{old.text}{' '}</text>{/if}
    {#if action && summary.icon}
      <g class="icon" transform="translate({action.x - 10} {action.y - 10}) scale(1.25)">
        <path d={SOLID[summary.icon]} />
        <path class="lines" d={PATHS[summary.icon]} />
      </g>
    {:else if action}
      <text class="main" x={action.x} y={action.y + MIDDLE * action.size} font-size={action.size}>{action.text}{' '}</text>
    {/if}
    {#if own}
      {#each own.lines as text, i (i)}
        <text
          class="main"
          x={geom.w / 2}
          y={(FACE.top + low) / 2 + own.size * (MIDDLE + (i - (own.lines.length - 1) / 2) * LINE)}
          font-size={own.size}>{text}{' '}</text
        >
      {/each}
    {/if}
    {#if summary.dot}
      <circle class="dot" cx={right - DOT - 1} cy={low - DOT - 2.5} r={DOT} style:fill={summary.dot} />
    {:else if corner}
      <text class="corner" x={right} y={cornerY} font-size={small}>{corner.text}{' '}</text>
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
    {#if changed || summary.inherited}<title>{t('picker.title', { name: keyLabel(name), row: summary.phrase })}</title>{/if}
    {@render cap()}
    <path class="ring" d={roundedPath(outline(geom, RING), 10)} />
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
  .pressed .face {
    transform: translateY(4px);
  }
  .ring {
    display: none;
    fill: none;
    stroke: var(--key-selected);
    stroke-width: 2.75;
    pointer-events: none;
  }
  .selected .ring {
    display: inline;
  }
  .keycap:focus-visible .ring {
    display: inline;
    stroke-width: 3;
    stroke-dasharray: 5 3;
  }
  /* Quieter, but still readable text. The dashes carry the meaning. */
  .inherited .body {
    fill: none;
    stroke: var(--key-transparent);
    stroke-width: 1.25;
    stroke-dasharray: 3 3;
  }
  .inherited .top {
    fill: transparent;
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
    .changed .top {
      stroke: Highlight;
      stroke-width: 2;
    }
    .body {
      fill: Canvas;
      stroke: var(--key-side);
    }
    .changed .body {
      stroke: Highlight;
      stroke-width: 3;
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
