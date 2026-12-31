<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { keyLabel } from '../keys';
  import type { KeySummary } from '../summary';
  import KeyButton from './KeyButton.svelte';

  interface Props {
    summarize?: (key: string) => KeySummary;
    accentFor?: (s: KeySummary) => string | undefined;
    selected?: string | null;
    pressed?: ReadonlySet<string>;
    onselect?: (key: string) => void;
  }

  let {
    summarize = (k) => ({ main: keyLabel(k), phrase: '', kind: 'default' }),
    accentFor = () => undefined,
    selected = null,
    pressed = new Set(),
    onselect,
  }: Props = $props();

  /** Clickable zones on a stylised mouse, in a 200×300 box. */
  const ZONES: { name: string; d: string }[] = [
    { name: 'mlft', d: 'M100 20 C55 20 30 50 30 105 L30 120 L94 120 L94 20 Z' },
    { name: 'mrgt', d: 'M106 20 L106 120 L170 120 L170 105 C170 50 145 20 106 20 Z' },
    { name: 'mwu', d: 'M91 42 a9 9 0 0 1 18 0 v18 h-18 Z' },
    { name: 'mmid', d: 'M91 62 h18 v12 h-18 Z' },
    { name: 'mwd', d: 'M91 76 h18 v18 a9 9 0 0 1 -18 0 Z' },
    { name: 'mfwd', d: 'M22 140 h12 a4 4 0 0 1 4 4 v32 a4 4 0 0 1 -4 4 h-12 Z' },
    { name: 'mbck', d: 'M22 188 h12 a4 4 0 0 1 4 4 v32 a4 4 0 0 1 -4 4 h-12 Z' },
  ];

  const BODY =
    'M100 14 C50 14 24 48 24 108 L24 210 C24 262 58 292 100 292 C142 292 176 262 176 210 L176 108 C176 48 150 14 100 14 Z';

  const ORDER = ['mlft', 'mrgt', 'mmid', 'mwu', 'mwd', 'mbck', 'mfwd'];
</script>

<div class="flex items-start gap-5">
  <svg viewBox="20 10 160 286" class="w-20 shrink-0" aria-hidden="true">
    <path class="body" d={BODY} />
    {#each ZONES as z (z.name)}
      {@const s = summarize(z.name)}
      <path
        class="zone"
        class:pressed={pressed.has(z.name)}
        class:selected={selected === z.name}
        class:changed={s.kind !== 'default' && !s.inherited}
        d={z.d}
        role="presentation"
        onclick={() => onselect?.(z.name)}
      >
        <title>{keyLabel(z.name)}</title>
      </path>
    {/each}
  </svg>

  <ul class="flex flex-1 flex-wrap gap-2" aria-label={t('mouse.buttons')}>
    {#each ORDER as name (name)}
      {@const s = summarize(name)}
      <li>
        <KeyButton {name} summary={s} accent={accentFor(s)} selected={selected === name} pressed={pressed.has(name)} onclick={() => onselect?.(name)} />
      </li>
    {/each}
  </ul>
</div>

<style>
  .body {
    fill: var(--case);
  }
  .zone {
    fill: var(--key-top);
    stroke: var(--case);
    stroke-width: 3;
    cursor: pointer;
    outline: none;
    transition: fill 90ms ease;
  }
  .zone:hover {
    fill: color-mix(in oklab, var(--key-top) 80%, var(--key-changed));
  }
  .zone.changed {
    fill: var(--key-changed);
  }
  .zone.pressed {
    fill: var(--key-pressed);
  }
  .zone.selected {
    stroke: var(--key-selected);
    stroke-width: 5;
  }
  @media (forced-colors: active) {
    .body,
    .zone {
      stroke: CanvasText;
    }
    .zone.changed {
      stroke: Highlight;
      stroke-width: 5;
    }
  }
</style>
