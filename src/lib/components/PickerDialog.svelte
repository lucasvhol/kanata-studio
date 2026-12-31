<!-- The window in which everything is chosen. See `picker.svelte.ts`. -->
<script lang="ts">
  import { tick } from 'svelte';

  import { picker } from '../picker.svelte';
  import Modal from './Modal.svelte';
  import PickLevel from './PickLevel.svelte';

  let last = $derived(picker.levels.at(-1));
  let nested = $derived(picker.levels.length > 1);

  // The window focuses the first one by itself.
  $effect(() => {
    if (!nested || !last) return;
    const { id } = last;
    void tick().then(() => document.querySelector<HTMLElement>(`[data-level="${id}"] [data-autofocus]`)?.focus());
  });
</script>

<Modal
  open={!!last}
  title={last?.title ?? ''}
  width="w-[40rem]"
  height="h-[42rem]"
  onclose={() => picker.close()}
  onback={nested ? () => picker.back() : undefined}
>
  {#each picker.levels as level (level.id)}
    <div class="flex h-full min-h-0 flex-col" hidden={level !== last} data-level={level.id}><PickLevel {level} /></div>
  {/each}
</Modal>
