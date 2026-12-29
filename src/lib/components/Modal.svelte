<!--
  Native modal dialog: the browser keeps focus inside, closes it on Escape and
  returns focus afterwards. Give the element to focus first `data-autofocus`;
  otherwise the title is focused, so screen readers start at the top.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  import { t } from '../i18n/index.svelte';
  import Toast from './Toast.svelte';

  interface Props {
    open: boolean;
    title: string;
    onclose: () => void;
    /** Tailwind width class. */
    width?: string;
    /** Beside the title. */
    header?: Snippet;
    footer?: Snippet;
    children: Snippet;
    onkeydowncapture?: (e: KeyboardEvent) => void;
    onpointerdowncapture?: (e: PointerEvent) => void;
    oncontextmenu?: (e: MouseEvent) => void;
  }

  let {
    open,
    title,
    onclose,
    width = 'w-[36rem]',
    header,
    footer,
    children,
    onkeydowncapture,
    onpointerdowncapture,
    oncontextmenu,
  }: Props = $props();

  const id = $props.id();
  let dialog = $state<HTMLDialogElement>();

  $effect(() => {
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      (dialog.querySelector<HTMLElement>('[data-autofocus]') ?? dialog.querySelector('h2'))?.focus();
    } else if (!open && dialog.open) dialog.close();
  });
</script>

<dialog
  bind:this={dialog}
  aria-labelledby={id}
  class="m-auto max-h-[94vh] max-w-[96vw] rounded-2xl border border-border bg-panel p-0 text-fg shadow-2xl backdrop:bg-black/50 {width}"
  {onclose}
  {onkeydowncapture}
  {onpointerdowncapture}
  {oncontextmenu}
>
  {#if open}
    <!-- 2px less than the dialog, for its border: otherwise it scrolls as well. -->
    <div class="flex max-h-[calc(94vh-2px)] flex-col">
      <header class="flex flex-wrap items-center gap-3 px-6 pt-5 pb-3">
        <h2 {id} tabindex="-1" class="min-w-0 flex-1 text-lg font-semibold outline-none">{title}</h2>
        {@render header?.()}
        <button class="grid size-9 place-items-center rounded-lg text-muted hover:bg-panel-2 hover:text-fg" aria-label={t('common.close')} onclick={onclose}
          ><span aria-hidden="true">✕</span></button
        >
      </header>
      <div class="min-h-0 flex-1 overflow-y-auto px-6 pt-1 pb-5">{@render children()}</div>
      {#if footer}
        <footer class="flex flex-wrap items-center gap-2 border-t border-border px-6 py-4">{@render footer()}</footer>
      {/if}
    </div>
    <!-- The page behind is inert, so its messages have to show up in here. -->
    <Toast />
  {/if}
</dialog>
