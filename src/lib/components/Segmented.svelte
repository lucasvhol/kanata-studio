<!-- A few exclusive choices side by side. Native radio buttons underneath. -->
<script lang="ts" generics="T extends string | number">
  interface Props {
    label: string;
    /** Only read the label out, where the place already says what this is. */
    bare?: boolean;
    options: readonly { value: T; label: string }[];
    value: T;
    onchange: (value: T) => void;
  }

  let { label, bare = false, options, value, onchange }: Props = $props();
  const id = $props.id();
</script>

<fieldset>
  <legend class={bare ? 'sr-only' : 'mb-1.5 text-sm font-medium'}>{label}</legend>
  <div class="inline-flex flex-wrap gap-0.5 rounded-lg bg-panel-2 p-1">
    {#each options as o (o.value)}
      <label class="segment relative cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium" class:on={value === o.value}>
        <input class="sr-only" type="radio" name={id} checked={value === o.value} onchange={() => onchange(o.value)} />
        {o.label}
      </label>
    {/each}
  </div>
</fieldset>

<style>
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
