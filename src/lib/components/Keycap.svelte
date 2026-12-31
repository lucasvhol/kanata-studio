<script lang="ts">
  import { fitText, textWidth } from '../captext';
  import { t } from '../i18n/index.svelte';
  import { keyLabel } from '../keys';
  import { outline, roundedPath, type KeyGeom } from '../layout';
  import { OPENS_LAYER, showsLegend, type KeySummary } from '../summary';
  import { PATHS, SOLID } from './Icon.svelte';

  interface Props {
    /** Position and size in px. */
    geom: KeyGeom;
    summary: KeySummary;
    /** What screen readers say. */
    spoken: string;
    /** Colour of the layer it opens. */
    accent?: string | undefined;
    /** Undefined when keys are plain buttons, not toggles. */
    selected?: boolean | undefined;
    pressed?: boolean;
    /** Roving tabindex: only one key in a keyboard is a Tab stop. */
    tabbable?: boolean;
    /** `byKeyboard` when it was activated with Enter or Space. */
    onselect?: ((name: string, byKeyboard: boolean) => void) | undefined;
    onfocus?: (name: string) => void;
  }

  let { geom, summary, spoken, accent, selected, pressed = false, tabbable = false, onselect, onfocus }: Props = $props();

  // A key is a face on a body that shows around it, most of all at the bottom,
  // as in the app icon.
  const BODY = { side: 2.5, top: 2.5, bottom: 2.5 };
  const FACE = { side: 5, top: 4.5, bottom: 8 };
  const RING = { side: -0.5, top: -0.5, bottom: -0.5 };
  /** Letters are read as signs, words as text. All words have the same size. */
  const LETTER = 18;
  const WORD = 13.5;
  const LINE = 1.1;

  let name = $derived(geom.name);
  let w = $derived(geom.w);

  let changed = $derived(summary.kind !== 'default' && !summary.inherited);
  let legend = $derived(showsLegend(name, summary) ? keyLabel(name) : '');

  /** Room for the main text between the legend above and the hold action below. */
  let room = $derived(w - FACE.side * 2 - 6);
  let sub = $derived(summary.sub ? fitText(summary.sub, room, 11.5) : null);
  let legendText = $derived(fitText(legend, room, sub ? 10 : 11));
  /** On the picture, the position already says that a key is on the number pad. */
  let mainLabel = $derived(legend ? summary.main : summary.main.replace(/^Num (?=.$|Enter$)/, ''));
  let size = $derived([...mainLabel].length > 1 ? WORD : legend || sub ? 16 : LETTER);
  let main = $derived(fitText(mainLabel, room, size, sub ? 0 : legend ? 11.5 : 12.5));

  let top = $derived(FACE.top + (legend ? (sub ? 9 : 11) : 0));
  let bottom = $derived(geom.h - FACE.bottom - (sub ? 13.5 : legend ? 1 : 0));
  /** Baseline of the first main line, so that the lines are centred as a block. */
  let firstLine = $derived((top + bottom) / 2 + main.size * (0.35 - ((main.lines.length - 1) * LINE) / 2));
</script>

<!-- One centred line. The symbol for a layer is drawn, about as wide as the
     character that the line was measured with. -->
{#snippet line(text: string, y: number, size: number, kind: 'main' | 'sub')}
  {@const opens = text.startsWith(OPENS_LAYER)}
  {@const words = opens ? text.slice(OPENS_LAYER.length).trim() : text}
  {#if opens}
    <g class="symbol {kind}" transform="translate({w / 2 - (words ? textWidth(words) * 0.43 + 0.24 : 0) * size} {y - 0.35 * size}) scale({size / 16})">
      <path d={SOLID.layer} transform="translate(-8 -8)" />
      <path class="lines" d={PATHS.layer} transform="translate(-8 -8)" />
    </g>
  {/if}
  <text class={kind} x={w / 2 + (opens ? 0.56 * size : 0)} {y} font-size={size}>{words}{' '}</text>
{/snippet}

{#snippet cap()}
  <path class="body" d={roundedPath(outline(geom, BODY), 8)} />
  <g class="face">
    <path class="top" d={roundedPath(outline(geom, FACE), 5.5)} />
    {#if legend}
      <text class="legend" x={FACE.side + 4} y={FACE.top + (sub ? 9.5 : 11)} font-size={legendText.size}>{legend}{' '}</text>
    {/if}
    {#each main.lines as text, i (i)}{@render line(text, firstLine + i * main.size * LINE, main.size, 'main')}{/each}
    {#if sub}
      {@render line(summary.sub ?? '', geom.h - FACE.bottom - 4, sub.size, 'sub')}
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
    style:--layer={accent}
  >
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
    fill: var(--layer, var(--key-side));
  }
  .top {
    fill: var(--key-top);
    transition: fill 90ms ease;
  }
  .face {
    transition: transform 70ms ease;
  }
  .keycap:not(.fixed):hover .top {
    fill: color-mix(in oklab, var(--key-top) 86%, var(--key-changed));
  }
  /* Changed keys differ in lightness and show their old name in the corner, so
     the cue does not depend on telling hues apart. */
  .changed .body {
    fill: var(--layer, var(--key-changed-side));
  }
  .changed .top,
  .keycap.changed:hover .top {
    fill: var(--key-changed);
  }
  .changed text,
  .pressed text {
    fill: var(--key-changed-label) !important;
  }
  .changed .symbol,
  .pressed .symbol {
    color: var(--key-changed-label) !important;
  }
  .keycap.changed:hover .top {
    fill: color-mix(in oklab, var(--key-changed) 82%, white);
  }
  .pressed .face {
    transform: translateY(2.5px);
  }
  .keycap.pressed .top {
    fill: var(--key-pressed);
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
  .inherited .main,
  .inherited .sub,
  .fixed .main {
    fill: var(--key-legend);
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
  .symbol {
    pointer-events: none;
    color: var(--key-legend);
  }
  .symbol.main {
    color: var(--key-label);
  }
  .symbol path {
    fill: currentColor;
  }
  .symbol .lines {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  text {
    pointer-events: none;
    font-family: var(--font-sans);
  }
  .legend {
    fill: var(--key-legend);
    font-weight: 500;
  }
  .main {
    fill: var(--key-label);
    font-weight: 600;
    text-anchor: middle;
  }
  .sub {
    fill: var(--key-legend);
    font-weight: 600;
    text-anchor: middle;
  }
</style>
