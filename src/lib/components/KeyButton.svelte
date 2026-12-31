<!-- A key or mouse button outside the keyboard picture, with the same cues and
     the same places for text as the keys in it. -->
<script lang="ts">
  import { fitLine, textWidth } from '../captext';
  import { t } from '../i18n/index.svelte';
  import { keyLabel, shortLabel } from '../keys';
  import type { KeySummary } from '../summary';
  import { ui } from '../ui.svelte';
  import Icon from './Icon.svelte';

  interface Props {
    name: string;
    summary: KeySummary;
    selected: boolean;
    pressed?: boolean;
    /** `byKeyboard` when it was activated with Enter or Space. */
    onclick: (byKeyboard: boolean) => void;
  }

  let { name, summary, selected, pressed = false, onclick }: Props = $props();

  let normal = $derived(summary.kind === 'default');
  let phrase = $derived(summary.problem ? t('problem.here', { action: summary.phrase }) : summary.phrase);

  let button = $state<HTMLElement>();
  let width = $state(0);
  /** The space for text, and the size of the texts, in pixels. */
  let { room, size, small } = $derived.by(() => {
    void [ui.textSize, width];
    if (!button || !width) return { room: Infinity, size: 14, small: 13 };
    const { fontSize, paddingLeft, paddingRight } = getComputedStyle(button);
    const size = parseFloat(fontSize);
    return { room: width - parseFloat(paddingLeft) - parseFloat(paddingRight), size, small: (size * 13) / 14 };
  });
  /** The first form that fits. A name may have a second line, so none of it is cut off. */
  const fit = (texts: string[], size: number, room: number) => {
    const { text } = fitLine(texts, room, size, size);
    return texts.includes(text) ? text : texts.at(-1)!;
  };
  let full = $derived(keyLabel(name));
  let names = $derived([full, shortLabel(name)]);
  let main = $derived(fit([summary.main ?? '', summary.short ?? summary.main ?? ''], size, room));
  let cramped = $derived(
    !!summary.problem && ((!summary.icon && textWidth(main) * size > room) || (!summary.dot && textWidth(summary.corner ?? '') * small > room)),
  );
  let alone = $derived(summary.main === undefined || cramped);
  /** Beside the sign, there is less room for the name. */
  let shown = $derived(fit(names, alone ? size : small, summary.problem ? room - (alone ? 2 : 1) * size : room));
</script>

<!-- The name in a shorter form is for the eyes only. -->
{#snippet label(text: string, whole: string)}{#if text === whole}{text}{:else}<span aria-hidden="true">{text}</span><span class="sr-only">{whole}</span>{/if}{/snippet}

<button
  class="cap key"
  class:cap-changed={!normal && !summary.inherited}
  class:cap-problem={summary.problem}
  class:cap-faded={summary.inherited}
  class:selected
  class:pressed
  data-key={name}
  aria-pressed={selected}
  title={normal ? (shown === full ? undefined : full) : t('picker.title', { name: full, row: phrase })}
  onclick={(e) => onclick(e.detail === 0)}
  bind:this={button}
  bind:clientWidth={width}
>
  {#if alone}
    <span class="new own">{@render label(shown, full)}</span>
  {:else}
    <span class="old">{@render label(shown, full)}</span>
    <span class="new">{#if summary.icon}<Icon name={summary.icon} class="mx-auto -my-0.5 block size-5" /><span class="sr-only">{summary.main}</span>{:else}{@render label(main, summary.main ?? '')}{/if}</span>
  {/if}
  {#if summary.problem}<span class="sign"><Icon name="problem" class="size-3.5" /></span>{/if}
  {#if cramped}{:else if summary.dot}<span class="dot" style:background={summary.dot}></span>{:else if summary.corner}<span class="corner">{summary.corner}</span>{/if}
  <span class="sr-only">{normal ? t('mouse.normal') : phrase}</span>
</button>

<style>
  .key {
    position: relative;
    display: grid;
    min-width: 6rem;
    min-height: 3.5rem;
    /* The action is in the middle, whatever is in the corners. */
    grid-template: minmax(0, 1fr) auto minmax(0, 1fr) / minmax(0, 1fr);
    gap: 0;
    padding: 0 0.5rem;
    line-height: 1.2;
    cursor: pointer;
    transition:
      background-color 90ms ease,
      transform 70ms ease;
  }
  .old {
    overflow: hidden;
    max-width: 100%;
    grid-row: 1;
    justify-self: start;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--text-xs);
    font-weight: 500;
  }
  .new {
    overflow: hidden;
    max-width: 100%;
    grid-row: 2;
    justify-self: center;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* Nothing above it, so there is room for a second line. */
  .own {
    white-space: normal;
  }
  .corner {
    overflow: hidden;
    max-width: 100%;
    grid-row: 3;
    align-self: end;
    justify-self: end;
    font-size: var(--text-xs);
    font-weight: 500;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .dot {
    width: 0.625rem;
    height: 0.625rem;
    grid-row: 3;
    align-self: end;
    justify-self: end;
    margin-bottom: 0.125rem;
    border-radius: 999px;
    box-shadow: 0 0 0 1.5px var(--key-top);
  }
  /* In the free corner, where the texts leave room for it. */
  .sign {
    position: absolute;
    top: 0.125rem;
    right: 0.25rem;
  }
  .cap-problem .old {
    max-width: calc(100% - 0.75rem);
  }
  .cap-problem .own {
    padding-inline: 0.75rem;
  }
  .key:hover {
    background: color-mix(in oklab, var(--key-top) 91%, var(--ink));
  }
  .cap-changed:hover {
    background: color-mix(in oklab, var(--key-changed) 82%, white);
  }
  .cap-problem:hover {
    background: color-mix(in oklab, var(--err) 88%, var(--err-fg));
  }
  .cap-faded:hover {
    background: var(--fill-hover);
  }
  .cap-faded .dot {
    box-shadow: none;
  }
  .key.pressed {
    border-bottom-width: 2px;
    transform: translateY(3px);
  }
  /* The ring touches the key. The focus is a thin outline around both. */
  .key {
    outline: none;
  }
  .key.selected {
    outline: 3px solid var(--key-selected);
    outline-offset: 0;
  }
  .key:focus-visible::after {
    position: absolute;
    inset: -2px -2px -5px;
    border-radius: 0.5rem;
    outline: 1.5px solid var(--key-selected);
    outline-offset: 5px;
    content: '';
    pointer-events: none;
  }
</style>
