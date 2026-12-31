<!-- The user's own kanata code and options, for what the app has no buttons for. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { backend } from '../api';
  import { EXAMPLES } from '../examples';
  import { t } from '../i18n/index.svelte';
  import { studio } from '../state.svelte';
  import { ui } from '../ui.svelte';
  import Icon from './Icon.svelte';
  import Modal from './Modal.svelte';

  let extra = $state('');
  let options = $state('');
  let problem = $state('');

  // Filled in when the dialog opens, and only then. Trying code out changes the
  // project, which must not replace what is being written.
  $effect(() => {
    if (!ui.codeOpen) return;
    untrack(() => {
      extra = studio.project?.extra ?? '';
      options = (studio.project?.defcfg ?? []).map((o) => o.join(' ')).join('\n');
      problem = '';
    });
  });

  const close = () => (ui.codeOpen = false);

  /** Line within the own code, if that is where kanata found the problem. */
  function ownLine(line: number | null | undefined): number | undefined {
    const at = studio.kbd.lastIndexOf(extra.trim());
    if (!line || !extra.trim() || at < 0) return undefined;
    const breaks = (s: string) => s.split('\n').length - 1;
    const own = line - breaks(studio.kbd.slice(0, at));
    // Empty lines at the top are not in the file, but people count them.
    return own > 0 ? own + breaks(extra.slice(0, extra.length - extra.trimStart().length)) : undefined;
  }

  async function use() {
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
      close();
      ui.notify(t('code.ok'));
      return;
    }
    const line = ownLine(found.line);
    problem = [line ? t('code.line', { line }) : '', found.help ?? found.message].join(' ').trim();
    // Never leave a working setup broken: the code stays here until it is right.
    if (wasFine) await studio.undo();
  }
</script>

<Modal open={ui.codeOpen} title={t('code.title')} width="w-[52rem]" onclose={close}>
  {#snippet header()}
    <button class="btn" onclick={() => backend.openKanataGuide().catch(ui.fail.bind(ui))}
      >{t('code.guide')}<Icon name="external" /></button
    >
  {/snippet}
  <div class="space-y-5 text-sm">
    <p class="text-muted">{t('code.intro')}</p>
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
  </div>
  {#snippet footer()}
    <button class="btn ml-auto" onclick={close}>{t('common.cancel')}</button>
    <button class="btn-primary" onclick={use}>{t('code.use')}</button>
  {/snippet}
</Modal>
