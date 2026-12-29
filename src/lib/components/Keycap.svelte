<script lang="ts">
  import { fitText } from '../captext';
  import { t } from '../i18n/index.svelte';
  import { keyLabel } from '../keys';
  import { outline, roundedPath, type KeyGeom } from '../layout';
  import { showsLegend, type KeySummary } from '../summary';

  interface Props {
    /** Position and size in px. */
    geom: KeyGeom;
    summary: KeySummary;
    /** What screen readers say. */
    spoken: string;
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

  const INSET = 2;
  const DEPTH = 4;
  const LINE = 1.1;

  let name = $derived(geom.name);
  let w = $derived(geom.w);
  let side = $derived(roundedPath(outline(geom, { side: INSET, top: INSET, bottom: INSET }), 7));
  let face = $derived(roundedPath(outline(geom, { side: INSET + 1, top: INSET, bottom: INSET + DEPTH }), 6));

  let changed = $derived(summary.kind !== 'default' && !summary.inherited);
  let legend = $derived(showsLegend(name, summary) ? keyLabel(name) : '');

  /** Room for the main text between the legend above and the hold action below. */
  let room = $derived(w - INSET * 2 - 10);
  let legendText = $derived(fitText(legend, room, 11));
  let sub = $derived(summary.sub ? fitText(summary.sub, room, 13) : null);
  /** On the picture, the position already says that a key is on the number pad. */
  let mainLabel = $derived(legend ? summary.main : summary.main.replace(/^Num (?=.$|Enter$)/, ''));
  let main = $derived(fitText(mainLabel, room, legend || sub ? 16 : 18, sub ? 0 : 13));

  let top = $derived(INSET + (legend ? 13 : 0));
  let bottom = $derived(geom.h - INSET - DEPTH - (sub ? 15 : legend ? 3 : 0));
  /** Baseline of the first main line, so that the lines are centred as a block. */
  let firstLine = $derived((top + bottom) / 2 + main.size * (0.35 - ((main.lines.length - 1) * LINE) / 2));
</script>

{#snippet cap()}
  <path class="side" d={side} />
  <g class="face">
    <path class="top" d={face} />
    {#if accent}
      <rect class="accent-bar" x={INSET + 6} y={geom.h - INSET - DEPTH - 3.5} width={w - INSET * 2 - 12} height="3" rx="1.5" />
    {/if}
    {#if legend}
      <text class="legend" x={INSET + 6} y={INSET + 11.5} font-size={legendText.size}>{legend}{' '}</text>
    {/if}
    <text class="main" font-size={main.size}>
      {#each main.lines as line, i (i)}<tspan x={w / 2} y={firstLine + i * main.size * LINE}>{line}</tspan>{' '}{/each}
    </text>
    {#if sub}
      <text class="sub" x={w / 2} y={geom.h - INSET - DEPTH - 7} font-size={sub.size}>{summary.sub}</text>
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
    style:--accent-key={accent}
  >
    {@render cap()}
  </g>
{/if}

<style>
  .keycap {
    cursor: pointer;
    outline: none;
  }
  .side {
    fill: var(--key-side);
  }
  .top {
    fill: var(--key-top);
    stroke: var(--key-side);
    stroke-width: 1;
    transition: fill 90ms ease;
  }
  .face {
    transition: transform 70ms ease;
  }
  .keycap:hover .top {
    fill: color-mix(in oklch, var(--key-top) 88%, var(--accent));
  }
  /* Changed keys differ in lightness and show their old name in the corner, so
     the cue does not depend on telling hues apart. */
  .keycap.changed .top {
    fill: var(--key-changed);
  }
  .keycap.pressed .face {
    transform: translateY(3px);
  }
  .keycap.pressed .top {
    fill: var(--key-pressed);
  }
  .keycap.selected .side {
    stroke: var(--key-selected);
    stroke-width: 3;
  }
  .keycap:focus-visible .side {
    stroke: var(--key-selected);
    stroke-width: 4;
    stroke-dasharray: 5 3;
  }
  /* Quieter, but still readable text. The dashes carry the meaning. */
  .keycap.inherited .main,
  .keycap.inherited .sub,
  .keycap.fixed .main {
    fill: var(--key-legend);
    font-weight: 400;
  }
  .keycap.inherited .top {
    stroke: var(--key-transparent);
    stroke-dasharray: 3 3;
  }
  .keycap.fixed {
    cursor: not-allowed;
  }
  .keycap.fixed .top {
    fill: var(--key-side);
  }
  .accent-bar {
    fill: var(--accent-key, var(--accent));
  }
  @media (forced-colors: active) {
    .keycap.changed .top {
      stroke: Highlight;
      stroke-width: 3;
    }
  }
  text {
    pointer-events: none;
    font-family: var(--font-sans);
  }
  .legend {
    fill: var(--key-legend);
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
