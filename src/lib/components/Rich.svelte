<!-- A message with **bold** parts. Never renders HTML from the text. Short bold
     parts are names of buttons and keys, so they stay on one line. -->
<script lang="ts">
  import { i18n, MESSAGES, richParts, type MessageKey, type Params } from '../i18n/index.svelte';

  let { key, params }: { key: MessageKey; params?: Params } = $props();
  let parts = $derived(richParts(MESSAGES[i18n.locale][key], params));
</script>

{#each parts as p, i (i)}{#if p.bold}<b class="font-semibold text-fg {p.text.length <= 32 ? 'whitespace-nowrap' : ''}">{p.text}</b>{:else}{p.text}{/if}{/each}
