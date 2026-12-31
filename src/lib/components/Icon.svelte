<!-- All symbols of the interface, drawn with one line. The text beside them says
     what they mean, so screen readers skip them. -->
<script lang="ts" module>
  const ROUND = 'M14 8a6 6 0 1 1-12 0a6 6 0 1 1 12 0';

  export const PATHS = {
    undo: 'M6 3 3 6l3 3M3 6h6.5a3.5 3.5 0 0 1 0 7H7',
    redo: 'm10 3 3 3-3 3M13 6H6.5a3.5 3.5 0 0 0 0 7H9',
    reload: 'M13 8a5 5 0 1 1-1.6-3.7M13 2.5v3h-3',
    settings:
      'M6.7 3.4 6.9 1.7h2.2l.2 1.7 1 .5 1.4-1.1 1.5 1.5-1.1 1.4.5 1 1.7.2v2.2l-1.7.2-.5 1 1.1 1.4-1.5 1.5-1.4-1.1-1 .5-.2 1.7H6.9l-.2-1.7-1-.5-1.4 1.1-1.5-1.5 1.1-1.4-.5-1-1.7-.2V6.9l1.7-.2.5-1-1.1-1.4 1.5-1.5 1.4 1.1zM10 8a2 2 0 1 1-4 0a2 2 0 1 1 4 0',
    help: `${ROUND}M6.2 6.3a1.9 1.9 0 1 1 2.7 1.8c-.6.3-.9.7-.9 1.2M8 11.5v.1`,
    alert: `${ROUND}M8 4.8v3.7M8 11.1v.1`,
    problem: '',
    info: `${ROUND}M8 7.4v3.7M8 4.8v.1`,
    explore: `${ROUND}M10.6 5.4 9.1 9.1l-3.7 1.5 1.5-3.7z`,
    dots: 'M3 8h.01M8 8h.01M13 8h.01',
    open: 'm4 6.2 4 4 4-4',
    plus: 'M8 3v10M3 8h10',
    close: 'm4 4 8 8M12 4l-8 8',
    check: 'm3 8.5 3.2 3.2L13 5',
    to: 'M3 8h10M9 4l4 4-4 4',
    back: 'M13 8H3M7 4 3 8l4 4',
    external: 'M6.5 3.5h-3v9h9v-3M9 3h4v4M13 3 7.5 8.5',
    code: 'M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5',
    find: 'M11.5 7a4.5 4.5 0 1 1-9 0a4.5 4.5 0 1 1 9 0M10.3 10.3l3.2 3.2',
    start: 'M5 3.2v9.6L12.5 8z',
    stop: 'M4.5 4.5h7v7h-7z',
    list: 'M6 4h7.5M6 8h7.5M6 12h7.5M3 4v.1M3 8v.1M3 12v.1',
    rename: 'M10.5 3 13 5.5 6 12.5l-3 .5.5-3z',
    colour: 'M8 2.2c2.4 2.9 3.9 5 3.9 7.2a3.9 3.9 0 0 1-7.8 0c0-2.2 1.5-4.3 3.9-7.2z',
    delete: 'M3 4.5h10M6.5 4.5v-2h3v2M4.5 4.5l.6 9h5.8l.6-9',
    keyboard: 'M3 4h10a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 13 12H3a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 3 4zM4.5 6.8v.1M8 6.8v.1M11.5 6.8v.1M5 9.4h6',
    power: 'M8 2v5.5M4.8 4a5.3 5.3 0 1 0 6.4 0',
    // Printed on media keys
    mute: 'M2.5 6.2h2.3L8 3.4v9.2L4.8 9.8H2.5zM10.6 6.3l3.4 3.4M14 6.3l-3.4 3.4',
    'volume-down': 'M4 6.2h2.3l3.2-2.8v9.2L6.3 9.8H4zM11.8 6.3a2.6 2.6 0 0 1 0 3.4',
    'volume-up': 'M2 6.2h2.3l3.2-2.8v9.2L4.3 9.8H2zM9.8 6.3a2.6 2.6 0 0 1 0 3.4M11.9 4.4a5.3 5.3 0 0 1 0 7.2',
    'play-pause': 'M2 3.6v8.8L8.8 8zM11 4v8M14 4v8',
    previous: 'M13 3.6v8.8L6.2 8zM3.4 4v8',
    next: 'M3 3.6v8.8L9.8 8zM12.6 4v8',
    // What a key can do
    key: 'M4 2.5h8A1.5 1.5 0 0 1 13.5 4v8a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 12V4A1.5 1.5 0 0 1 4 2.5zM2.6 10.7h10.8',
    'tap-hold': 'M8 2v6M5.5 5.6 8 8.1l2.5-2.5M2.5 10v1.5A1.5 1.5 0 0 0 4 13h8a1.5 1.5 0 0 0 1.5-1.5V10',
    layer: 'm8 2.4 5.5 2.8L8 8 2.5 5.2zM2.5 8.1 8 10.9l5.5-2.8M2.5 11 8 13.8l5.5-2.8',
    more: 'M9 1.8 3.5 9H8l-1 5.2L12.5 7H8z',
  } as const;

  /** Filled parts, on top of the lines. */
  export const SOLID: Partial<Record<keyof typeof PATHS, string>> = {
    // The sign is a hole in it, so it has the colour of what is below.
    problem: 'M8 1a7 7 0 1 1 0 14A7 7 0 1 1 8 1zM7 4v5h2V4zM7 10.4v2h2v-2z',
    layer: 'm8 2.4 5.5 2.8L8 8 2.5 5.2z',
    dots: [3, 8, 13].map((x) => `M${x + 1.1} 8a1.1 1.1 0 1 1-2.2 0a1.1 1.1 0 1 1 2.2 0`).join(''),
    start: PATHS.start,
    mute: 'M2.5 6.2h2.3L8 3.4v9.2L4.8 9.8H2.5z',
    'volume-down': 'M4 6.2h2.3l3.2-2.8v9.2L6.3 9.8H4z',
    'volume-up': 'M2 6.2h2.3l3.2-2.8v9.2L4.3 9.8H2z',
    'play-pause': 'M2 3.6v8.8L8.8 8z',
    previous: 'M13 3.6v8.8L6.2 8z',
    next: 'M3 3.6v8.8L9.8 8z',
    stop: PATHS.stop,
  };

  export type IconName = keyof typeof PATHS;
</script>

<script lang="ts">
  let { name, class: extra = '' }: { name: IconName; class?: string } = $props();
</script>

<svg viewBox="0 0 16 16" class="size-4 shrink-0 {extra}" aria-hidden="true">
  {#if SOLID[name]}<path d={SOLID[name]} fill="currentColor" />{/if}
  <path d={PATHS[name]} fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
</svg>
