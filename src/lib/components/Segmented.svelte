<!-- A few exclusive choices side by side. Native radio buttons underneath. -->
<script lang="ts" generics="T extends string | number">
  import { t } from '../i18n/index.svelte';

  interface Props {
    label: string;
    /** Only read the label out, where the place already says what this is. */
    bare?: boolean;
    /** `count` is how much was changed there. */
    options: readonly { value: T; label: string; count?: number }[];
    value: T;
    onchange: (value: T) => void;
  }

  let { label, bare = false, options, value, onchange }: Props = $props();
  const id = $props.id();
</script>

<fieldset>
  <legend class={bare ? 'sr-only' : 'mb-1.5 text-sm font-medium'}>{label}</legend>
  <div class="track inline-flex flex-wrap gap-0.5 rounded-lg p-1" class:small={bare}>
    {#each options as o (o.value)}
      <label data-value={o.value} class="segment relative cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium" class:on={value === o.value}>
        <input class="sr-only" type="radio" name={id} checked={value === o.value} onchange={() => onchange(o.value)} />
        {o.label}{#if o.count}<span class="count" aria-hidden="true">{o.count}</span><span class="sr-only">, {t('views.changed', { count: o.count })}</span>{/if}
      </label>
    {/each}
  </div>
</fieldset>

<style>
  .track {
    background: var(--fill);
  }
  /* As high as the buttons beside it. */
  .small {
    padding: 0.125rem;
  }
  .small .segment {
    padding-block: 0.375rem;
    line-height: 1.25rem;
  }
  .count {
    display: inline-block;
    min-width: 1.125rem;
    margin-left: 0.375rem;
    border-radius: 999px;
    background: var(--key-changed);
    padding-inline: 0.3125rem;
    color: var(--key-changed-label);
    font-size: var(--text-xs);
    line-height: 1.125rem;
    text-align: center;
  }
  .segment {
    color: var(--fg);
  }
  .segment:not(.on):hover {
    background: var(--fill);
  }
  .segment.on {
    background: var(--ink);
    color: var(--ink-fg);
  }
  .segment:has(:focus-visible) {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
  }
  @media (forced-colors: active) {
    .segment.on {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
  }
</style>
