<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { runner } from '../runner.svelte';
  import Icon from './Icon.svelte';

  let box = $state<HTMLDivElement>();
  let stick = $state(true);

  const time = (ms: number | null) =>
    ms === null ? '' : new Date(ms).toLocaleTimeString([], { hour12: false });

  const tone = (text: string, stream: string) =>
    stream === 'studio'
      ? 'text-link'
      : /\b(ERROR|error|panicked)\b/.test(text)
        ? 'text-err'
        : /\bWARN/.test(text)
          ? 'font-semibold'
          : '';

  // Keep scrolled to the bottom unless the user scrolled up.
  $effect(() => {
    void runner.logs.length;
    if (stick && box) queueMicrotask(() => box && (box.scrollTop = box.scrollHeight));
  });

  let failure = $derived(runner.state.status.state === 'failed' ? runner.state.status.message : null);
</script>

<section aria-labelledby="log-title" class="flex h-56 shrink-0 flex-col border-t border-border bg-panel">
  <header class="flex items-center gap-3 border-b border-border px-3 py-1.5 text-xs">
    <h2 id="log-title" class="font-semibold">{t('log.title')}</h2>
    <span class="text-muted">{t('log.count', { count: runner.logs.length })}</span>
    <button class="btn-quiet ml-auto" onclick={() => (runner.logs = [])}>{t('log.clear')}</button>
    <button class="btn-icon" aria-label={t('log.close')} title={t('log.close')} onclick={() => (runner.showLogs = false)}><Icon name="close" /></button>
  </header>
  {#if failure}
    <pre class="border-b border-border bg-err/10 px-3 py-2 font-mono text-xs whitespace-pre-wrap text-err select-text">{failure}</pre>
  {/if}
  <!-- Focusable, so it can be scrolled with the keyboard. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    bind:this={box}
    tabindex="0"
    role="log"
    aria-live="off"
    aria-labelledby="log-title"
    class="flex-1 overflow-auto px-3 py-1 font-mono text-xs leading-5 select-text"
    onscroll={() => box && (stick = box.scrollHeight - box.scrollTop - box.clientHeight < 24)}
  >
    {#each runner.logs as line, i (i)}
      <div class="flex gap-3 {tone(line.text, line.stream)}">
        <span class="shrink-0 text-muted">{time(line.tsMs)}</span>
        <span class="whitespace-pre-wrap">{line.text}</span>
      </div>
    {:else}
      <p class="py-4 text-center font-sans text-muted">{t('log.empty')}</p>
    {/each}
  </div>
</section>
