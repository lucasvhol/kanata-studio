<!-- The user's own kanata code and options, for what the app has no buttons for. -->
<script lang="ts">
  import { onDestroy } from 'svelte';

  import { backend } from '../api';
  import { EXAMPLES } from '../examples';
  import { t } from '../i18n/index.svelte';
  import { studio } from '../state.svelte';
  import type { Problem } from '../types';
  import { ui } from '../ui.svelte';
  import Icon from './Icon.svelte';

  let { onadded }: { onadded: () => void } = $props();

  // Read once. Trying code out changes the project, which must not replace what
  // is being written.
  let extra = $state(studio.project?.extra ?? '');
  const lines = (list: [string, string][] = []) => list.map((o) => o.join(' ').trim()).join('\n');
  let options = $state(lines(studio.project?.defcfg));
  const tidy = (text: string) => text.split('\n').map((l) => l.trim().replace(/\s+/, ' ')).filter(Boolean).join('\n');
  let edited = $derived(extra.trimEnd() !== (studio.project?.extra ?? '').trimEnd() || tidy(options) !== tidy(lines(studio.project?.defcfg)));
  /** There is text that is only here. */
  export const isEdited = () => edited;
  // The window can be hidden in the tray, where quitting has to ask as well.
  const tell = (there: boolean) => void backend.setUnaddedText(there).catch(ui.fail.bind(ui));
  $effect(() => tell(edited));
  onDestroy(() => tell(false));
  // Opened from a message about this code, it says the same here.
  let problem = $state(studio.problem && studio.problemAt?.kind === 'code' ? explain(studio.problem) : '');

  function explain(found: Problem): string {
    const line = ownLine(found.line);
    return [line ? t('code.line', { line }) : '', found.help ?? found.message].join(' ').trim();
  }

  /** Line within the own code, if that is where kanata found the problem. */
  function ownLine(line: number | null | undefined): number | undefined {
    const at = studio.kbd.lastIndexOf(extra.trim());
    if (!line || !extra.trim() || at < 0) return undefined;
    const breaks = (s: string) => s.split('\n').length - 1;
    const own = line - breaks(studio.kbd.slice(0, at));
    // Empty lines at the top are not in the file, but people count them.
    return own > 0 ? own + breaks(extra.slice(0, extra.length - extra.trimStart().length)) : undefined;
  }

  /** Both become one change that is not saved yet, if kanata accepts them. */
  async function add() {
    const wasFine = !studio.problem;
    const parsed = options
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith(';;'))
      .map((l): [string, string] => [l.split(/\s/, 1)[0]!, l.replace(/^\S+\s*/, '')]);
    const done = await studio.apply({
      kind: 'batch',
      intents: [
        { kind: 'set-extra', text: extra.trimEnd() },
        { kind: 'set-options', options: parsed },
      ],
    });
    if (!done) return;
    const found = studio.problem;
    if (!found) {
      onadded();
      ui.notify(t('code.added'));
      return;
    }
    problem = explain(found);
    // Never leave a working setup broken: the code stays here until it is right.
    if (wasFine) await studio.undo();
  }
</script>

<div class="space-y-5 text-sm">
  <p class="text-muted">
    {t('code.intro')}
    <button class="link" onclick={() => backend.openKanataGuide().catch(ui.fail.bind(ui))}>{t('code.guide')}</button>
  </p>
  <fieldset>
    <legend class="mb-1.5 font-medium">{t('code.examples')}</legend>
    <div class="flex flex-wrap gap-1.5">
      {#each EXAMPLES as e (e.id)}
        <button class="btn" onclick={() => (extra = [extra.trimEnd(), e.code].filter(Boolean).join('\n\n'))}
          ><Icon name="plus" />{t(`code.example.${e.id}`)}</button
        >
      {/each}
    </div>
  </fieldset>
  <div>
    <label class="block">
      <span class="mb-1 block font-medium">{t('code.extra')}</span>
      <textarea class="field h-56 w-full font-mono leading-relaxed" spellcheck="false" data-autofocus bind:value={extra}></textarea>
    </label>
    <div role="alert">
      {#if problem}
        <p class="mt-2 rounded-md bg-err/12 p-3 break-words whitespace-pre-line select-text">{t('status.problem', { message: problem })}</p>
      {/if}
    </div>
  </div>
  <label class="block">
    <span class="font-medium">{t('code.options')}</span>
    <span class="mb-1 block text-xs text-muted">{t('code.optionsHint')}</span>
    <textarea class="field h-24 w-full font-mono leading-relaxed" spellcheck="false" bind:value={options}></textarea>
  </label>
  <button class="btn-primary ml-auto flex" disabled={!edited} onclick={add}>{t('code.add')}</button>
</div>
