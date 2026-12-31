<!-- Tabs above the part of a dialog that they change, which has the id
     `<id>-panel`. Arrow keys move between them, Home and End jump. -->
<script lang="ts" generics="T extends string">
  import Icon, { type IconName } from './Icon.svelte';

  interface Props {
    id: string;
    label: string;
    tabs: readonly { value: T; label: string; icon?: IconName }[];
    value: T;
    /** The tab that takes the focus when the dialog opens. */
    autofocus?: T | undefined;
    /** `clicked` is false when it was reached with the arrow keys, which keep the focus. */
    onchange: (value: T, clicked: boolean) => void;
  }

  let { id, label, tabs, value, autofocus, onchange }: Props = $props();

  let buttons = $state<HTMLButtonElement[]>([]);

  function onkeydown(e: KeyboardEvent, i: number) {
    const n = tabs.length;
    const next =
      e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    onchange(tabs[next]!.value, false);
    buttons[next]?.focus();
  }
</script>

<div class="flex shrink-0 flex-wrap gap-1.5" role="tablist" aria-label={label}>
  {#each tabs as tab, i (tab.value)}
    <button
      type="button"
      bind:this={buttons[i]}
      id="{id}-{tab.value}"
      role="tab"
      aria-selected={value === tab.value}
      aria-controls={value === tab.value ? `${id}-panel` : undefined}
      tabindex={value === tab.value ? 0 : -1}
      class={value === tab.value ? 'btn-on' : 'btn'}
      data-autofocus={autofocus === tab.value || undefined}
      onclick={() => onchange(tab.value, true)}
      onkeydown={(e) => onkeydown(e, i)}>{#if tab.icon}<Icon name={tab.icon} />{/if}{tab.label}</button
    >
  {/each}
</div>
