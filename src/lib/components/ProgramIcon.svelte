<!-- The icon of a program, or its first letter. The name is always beside it. -->
<script lang="ts">
  import { icons } from '../icons.svelte';

  let { exe, name, small = false }: { exe: string; name: string; small?: boolean } = $props();

  let icon = $derived(icons.of(exe));
  let size = $derived(small ? 'size-7' : 'size-10');
</script>

{#if icon}
  <img src={icon} alt="" class="{size} shrink-0 object-contain" />
{:else}
  <span
    class="{size} grid shrink-0 place-items-center rounded-lg border border-border-strong bg-panel-2 font-semibold text-muted {small ? 'text-sm' : 'text-lg'}"
    aria-hidden="true">{[...name][0]?.toUpperCase() ?? '?'}</span
  >
{/if}
