<!-- The mouse, drawn large, with a line from every part to what it does. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { keyLabel } from '../keys';
  import type { KeySummary } from '../summary';
  import KeyButton from './KeyButton.svelte';

  interface Props {
    summarize: (key: string) => KeySummary;
    selected: string | null;
    pressed: ReadonlySet<string>;
    onselect: (key: string, byKeyboard: boolean) => void;
  }

  let { summarize, selected, pressed, onselect }: Props = $props();

  /** The whole picture, labels included. Everything below is in its units. */
  const W = 640;
  const H = 420;
  /** Where the 200 × 300 drawing of the mouse goes. */
  const AT = { x: 190, y: 13, scale: 1.3 };
  /** Where the labels end, and where the lines leave the mouse. */
  const EDGE = { left: 158, right: 482 };
  const BEND = { left: 212, right: 428 };

  interface Part {
    name: string;
    side: 'left' | 'right';
    /** Middle of its label. */
    y: number;
    /** The dot at the end of the line, in the drawing. */
    dot: [number, number];
    d: string;
  }

  /** Lines of one side are in the order of their labels, so none of them cross. */
  const PARTS: readonly Part[] = [
    { name: 'mlft', side: 'left', y: 92, dot: [56, 84], d: 'M94 20 C55 20 30 50 30 105 L30 120 L94 120 Z' },
    { name: 'mfwd', side: 'left', y: 200, dot: [30, 160], d: 'M22 140 h12 a4 4 0 0 1 4 4 v32 a4 4 0 0 1 -4 4 h-12 Z' },
    { name: 'mbck', side: 'left', y: 288, dot: [30, 208], d: 'M22 188 h12 a4 4 0 0 1 4 4 v32 a4 4 0 0 1 -4 4 h-12 Z' },
    { name: 'mwu', side: 'right', y: 48, dot: [100, 48], d: 'M91 42 a9 9 0 0 1 18 0 v18 h-18 Z' },
    { name: 'mmid', side: 'right', y: 128, dot: [100, 68], d: 'M91 62 h18 v12 h-18 Z' },
    { name: 'mwd', side: 'right', y: 208, dot: [100, 88], d: 'M91 76 h18 v18 a9 9 0 0 1 -18 0 Z' },
    { name: 'mrgt', side: 'right', y: 288, dot: [148, 108], d: 'M106 20 L106 120 L170 120 L170 105 C170 50 145 20 106 20 Z' },
  ];
  const BODY =
    'M100 14 C50 14 24 48 24 108 L24 210 C24 262 58 292 100 292 C142 292 176 262 176 210 L176 108 C176 48 150 14 100 14 Z';

  /** Pointed at in the list or in the drawing. Both light up. */
  let hot = $state<string | null>(null);

  const place = ([x, y]: [number, number]): [number, number] => [AT.x + x * AT.scale, AT.y + y * AT.scale];
  const line = (p: Part) => {
    const [x, y] = place(p.dot);
    return `M${x} ${y}H${BEND[p.side]}L${EDGE[p.side]} ${p.y}`;
  };
  /** The one that is selected or pointed at is drawn last, on top. */
  let lines = $derived([...PARTS].sort((a, b) => Number(isOn(a.name)) - Number(isOn(b.name))));
  const isOn = (name: string) => selected === name || hot === name;
  /** The wheel, which a click in the middle presses, lies on top of the buttons. */
  const onTop = (p: Part) => Number(/^(mmid|mw.)$/.test(p.name));
  const DRAWN = [...PARTS].sort((a, b) => onTop(a) - onTop(b));
</script>

<div class="mouse" style:--ratio={W / H}>
  <svg viewBox="0 0 {W} {H}" class="absolute inset-0 size-full" aria-hidden="true">
    <g transform="translate({AT.x} {AT.y}) scale({AT.scale})">
      <path class="body" d={BODY} />
      {#each DRAWN as p (p.name)}
        {@const s = summarize(p.name)}
        <path
          class="part"
          class:pressed={pressed.has(p.name)}
          class:selected={selected === p.name}
          class:changed={s.kind !== 'default' && !s.inherited}
          class:faded={s.inherited}
          class:problem={s.problem}
          class:hot={hot === p.name}
          d={p.d}
          role="presentation"
          onclick={() => onselect(p.name, false)}
          onpointerenter={() => (hot = p.name)}
          onpointerleave={() => (hot = null)}
        >
          <title>{keyLabel(p.name)}</title>
        </path>
      {/each}
    </g>
    {#each lines as p (p.name)}
      {@const [x, y] = place(p.dot)}
      <g class="lead" class:on={isOn(p.name)}>
        <path d={line(p)} />
        <circle cx={x} cy={y} r="3.5" />
      </g>
    {/each}
  </svg>

  <ul aria-label={t('mouse.buttons')}>
    {#each PARTS as p (p.name)}
      {@const s = summarize(p.name)}
      <li
        class={p.side}
        style:top="{(p.y / H) * 100}%"
        style:--edge="{((p.side === 'left' ? W - EDGE.left : EDGE.right) / W) * 100}%"
        onpointerenter={() => (hot = p.name)}
        onpointerleave={() => (hot = null)}
      >
        <KeyButton
          name={p.name}
          summary={s}
          selected={selected === p.name}
          pressed={pressed.has(p.name)}
          onclick={(byKeyboard) => onselect(p.name, byKeyboard)}
        />
      </li>
    {/each}
  </ul>
</div>

<style>
  .mouse {
    position: relative;
    width: 100%;
    /* In a low window it leaves room for what is around it. */
    max-width: min(52rem, max(27rem, var(--room) * var(--ratio)));
    margin-inline: auto;
    aspect-ratio: var(--ratio);
    container: mouse / inline-size;
  }
  li {
    position: absolute;
    display: flex;
    width: 24.5cqw;
    transform: translateY(-50%);
  }
  li :global(.key) {
    width: 100%;
  }
  /* For the longest name in any language. */
  @container mouse (max-width: 30rem) {
    li :global(.key) {
      padding-inline: 0.25rem;
    }
  }
  .left {
    right: var(--edge);
    justify-content: flex-end;
  }
  .right {
    left: var(--edge);
  }
  .body {
    fill: var(--case);
  }
  .part {
    fill: var(--key-top);
    stroke: var(--case);
    stroke-width: 3;
    cursor: pointer;
    transition:
      fill 90ms ease,
      transform 70ms ease;
  }
  .part.faded {
    fill: var(--key-faded);
  }
  .part.hot {
    fill: color-mix(in oklab, var(--key-top) 86%, var(--ink));
  }
  .part.changed {
    fill: var(--key-changed);
  }
  .part.changed.hot {
    fill: color-mix(in oklab, var(--key-changed) 82%, white);
  }
  .part.problem {
    fill: var(--err);
  }
  .part.problem.hot {
    fill: color-mix(in oklab, var(--err) 88%, var(--err-fg));
  }
  .part.pressed {
    transform: translateY(3px);
  }
  .part.selected {
    stroke: var(--key-selected);
  }
  .lead {
    pointer-events: none;
  }
  .lead path {
    fill: none;
    stroke: var(--key-transparent);
    stroke-width: 1.25;
    stroke-linejoin: round;
  }
  .lead circle {
    fill: var(--key-label);
    stroke: var(--key-top);
    stroke-width: 1.5;
  }
  .lead.on path {
    stroke: var(--key-selected);
    stroke-width: 2;
  }
  @media (forced-colors: active) {
    .body,
    .part {
      stroke: CanvasText;
    }
    .part.changed {
      fill: Highlight;
    }
    .part.faded {
      stroke-width: 1;
    }
    .part.selected {
      stroke-width: 6;
    }
  }
</style>
