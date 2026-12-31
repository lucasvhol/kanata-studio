<!-- A part that is out of the way until somebody wants it. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  import Icon from './Icon.svelte';

  interface Props {
    title: string;
    /** Of the title. */
    id?: string;
    /** `heading` for a title as large as the others around it. */
    size?: 'text-sm' | 'heading';
    class?: string;
    children: Snippet;
  }

  let { title, id, size = 'text-sm', class: extra = '', children }: Props = $props();
</script>

<details class="group {extra}">
  <summary class="flex min-h-9 w-fit cursor-pointer list-none items-center gap-1 {size === 'heading' ? 'text-base font-semibold' : 'text-sm font-medium'}"
    ><span {id}>{title}</span><Icon name="open" class="group-open:rotate-180" /></summary
  >
  {@render children()}
</details>

<style>
  /* Its triangle, in browsers that ignore `list-style` here. */
  summary::-webkit-details-marker {
    display: none;
  }
</style>
