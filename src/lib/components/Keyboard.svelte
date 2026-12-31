<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { keyLabel } from '../keys';
  import type { KeyboardLayout, KeyGeom } from '../layout';
  import type { KeySummary } from '../summary';
  import Keycap from './Keycap.svelte';

  interface Props {
    layout: KeyboardLayout;
    /** Name read out for the whole keyboard. */
    label: string;
    summarize?: (key: string) => KeySummary;
    /** What screen readers say for a key. */
    spoken?: (key: string, s: KeySummary) => string;
    /** Leave out when a click picks a key instead of selecting it. */
    selected?: string | null;
    pressed?: ReadonlySet<string>;
    onselect?: (key: string, byKeyboard: boolean) => void;
  }

  let {
    layout,
    label,
    summarize = () => ({ phrase: '', kind: 'default' }),
    spoken = keyLabel,
    selected,
    pressed = new Set(),
    onselect,
  }: Props = $props();

  /** Pixels per layout unit in the drawing. It scales to the space it gets. */
  const UNIT = 54;
  let shown = $state(0);
  let tall = $state(0);
  /** The same for the height. In a low window, the keys are lower than they are wide. */
  let rise = $derived(shown && tall ? (UNIT * tall * layout.width) / (shown * layout.height) : UNIT);
  const box = (k: Pick<KeyGeom, 'x' | 'y' | 'w' | 'h'>) => ({ x: k.x * UNIT, y: k.y * rise, w: k.w * UNIT, h: k.h * rise });
  const px = (k: KeyGeom): KeyGeom => ({ ...k, ...box(k), ...(k.extra ? { extra: box(k.extra) } : {}) });

  /** In the smallest window. It only gets narrower when everything is magnified, and the text with it. */
  const NARROWEST = 896;
  /** One CSS pixel in the units of the drawing, for text that has to stay readable. */
  let pixel = $derived(shown ? (layout.width * UNIT) / Math.max(shown, NARROWEST) : 1);

  let keys = $derived(layout.keys.filter((k) => !k.fixed));
  let svg = $state<SVGSVGElement>();
  /** The key that receives Tab focus (roving tabindex). */
  let current = $state<string | null>(null);
  let tabStop = $derived(
    [current, selected].find((c) => keys.some((k) => k.name === c)) ?? keys[0]?.name,
  );

  const DIRS: Record<string, [number, number]> = {
    ArrowRight: [1, 0],
    ArrowLeft: [-1, 0],
    ArrowDown: [0, 1],
    ArrowUp: [0, -1],
  };

  /** Nearest key in a direction, by key centres. */
  function neighbour(from: string, [dx, dy]: [number, number]): string | undefined {
    const k = keys.find((x) => x.name === from);
    if (!k) return undefined;
    const cx = k.x + k.w / 2;
    const cy = k.y + k.h / 2;
    let best: { name: string; score: number } | undefined;
    for (const o of keys) {
      if (o === k) continue;
      const ox = o.x + o.w / 2 - cx;
      const oy = o.y + o.h / 2 - cy;
      const along = ox * dx + oy * dy;
      if (along <= 0.01) continue;
      const across = Math.abs(dx !== 0 ? oy : ox);
      const score = along + across * 3;
      if (!best || score < best.score) best = { name: o.name, score };
    }
    return best?.name;
  }

  function onkeydown(e: KeyboardEvent) {
    const dir = DIRS[e.key];
    const from = (e.target as Element | null)?.closest('[data-key]')?.getAttribute('data-key');
    if (!from) return;
    let next: string | undefined;
    if (dir) next = neighbour(from, dir);
    else if (e.key === 'Home') next = keys[0]?.name;
    else if (e.key === 'End') next = keys.at(-1)?.name;
    else return;
    e.preventDefault();
    if (!next) return;
    current = next;
    svg?.querySelector<SVGGElement>(`[data-key="${CSS.escape(next)}"]`)?.focus();
  }
</script>

<div class="case">
  <div class="h-full" bind:clientWidth={shown} bind:clientHeight={tall}>
    <svg
      bind:this={svg}
      {onkeydown}
      viewBox="0 0 {layout.width * UNIT} {layout.height * rise}"
      class="block size-full overflow-visible"
      role="toolbar"
      tabindex="-1"
      aria-label={t('keyboard.instructions', { name: label })}
    >
      {#each layout.keys as k (k.name)}
        {@const s = summarize(k.name)}
        <Keycap
          geom={px(k)}
          summary={s}
          spoken={spoken(k.name, s)}
          {pixel}
          selected={selected === undefined ? undefined : selected === k.name}
          pressed={pressed.has(k.name)}
          tabbable={tabStop === k.name}
          onfocus={(n) => (current = n)}
          {onselect}
        />
      {/each}
    </svg>
  </div>
</div>

<style>
  .case {
    --pad: 0.5rem;
    /* With keys as high as they are wide. */
    --full: calc((100cqw - 2 * var(--pad)) / var(--ratio));
    /* Lower keys would have no room for two lines of text. */
    --lowest: calc(var(--rows) * 42px);
    height: calc(max(min(var(--room) - 2 * var(--pad), var(--full)), min(var(--lowest), var(--full))) + 2 * var(--pad));
    border-radius: 0.875rem;
    background: var(--case);
    padding: var(--pad);
  }
  @media (forced-colors: active) {
    .case {
      border: 1px solid CanvasText;
    }
  }
</style>
