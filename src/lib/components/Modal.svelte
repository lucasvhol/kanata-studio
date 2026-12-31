<!--
  Native modal dialog: the browser keeps focus inside, closes it on Escape and
  returns focus afterwards. Give the element to focus first `data-autofocus`;
  otherwise the title is focused, so screen readers start at the top.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  import { t } from '../i18n/index.svelte';
  import Icon from './Icon.svelte';
  import Toast from './Toast.svelte';

  interface Props {
    open: boolean;
    title: string;
    /** X and Escape. The dialog stays if `open` does, for example to ask first. */
    onclose: () => void;
    /** Tailwind width class. */
    width?: string;
    /** Tailwind height class, for contents that change. As high as the contents if left out. */
    height?: string;
    /** Leave a second step. Escape does the same then. */
    onback?: (() => void) | undefined;
    /** Beside the title. */
    header?: Snippet;
    /** For buttons that apply something, and ways to other windows. */
    footer?: Snippet | undefined;
    children: Snippet;
  }

  let {
    open,
    title,
    onclose,
    width = 'w-[36rem]',
    height = '',
    onback,
    header,
    footer,
    children,
  }: Props = $props();

  const id = $props.id();
  let dialog = $state<HTMLDialogElement>();

  function show() {
    dialog?.showModal();
    (dialog?.querySelector<HTMLElement>('[data-autofocus]') ?? dialog?.querySelector('h2'))?.focus();
  }

  const leave = () => (onback ?? onclose)();

  function closed() {
    // This event can come late, when the dialog is already open again.
    if (dialog?.open) return;
    if (!open) return onclose();
    // The browser does this on a second Escape, whatever the page wants. Open
    // again first: what comes next, such as a question, has to be in front.
    show();
    leave();
  }

  $effect(() => {
    if (!dialog) return;
    if (open && !dialog.open) show();
    else if (!open && dialog.open) dialog.close();
  });
</script>

<dialog
  bind:this={dialog}
  aria-labelledby={id}
  class="m-auto max-h-[94vh] max-w-[96vw] rounded-xl border border-border bg-panel p-0 text-fg shadow-(--lift) backdrop:bg-[rgb(12_16_34/0.5)] {width}"
  onclose={closed}
  oncancel={(e) => {
    // If not, it closes anyway, and `closed` is next.
    if (!e.cancelable) return;
    e.preventDefault();
    leave();
  }}
>
  {#if open}
    <!-- 2px less than the dialog, for its border: otherwise it scrolls as well. -->
    <div class="flex max-h-[calc(94vh-2px)] flex-col {height}">
      <header class="flex flex-wrap items-center gap-3 px-6 pt-5 pb-3">
        {#if onback}
          <button class="btn-icon -ml-2" aria-label={t('common.back')} title={t('common.back')} onclick={onback}><Icon name="back" /></button>
        {/if}
        <h2 {id} tabindex="-1" class="min-w-0 flex-1 text-lg font-semibold outline-none">{title}</h2>
        {@render header?.()}
        <button class="btn-icon -mr-2" aria-label={t('common.close')} title={t('common.close')} onclick={onclose}><Icon name="close" /></button>
      </header>
      <div class="min-h-0 flex-1 overflow-y-auto px-6 pt-1 pb-5">{@render children()}</div>
      {#if footer}
        <footer class="flex flex-wrap items-center gap-2 bg-panel-2 px-6 py-4">{@render footer()}</footer>
      {/if}
    </div>
    <!-- The page behind is inert, so its messages have to show up in here. -->
    <Toast />
  {/if}
</dialog>
