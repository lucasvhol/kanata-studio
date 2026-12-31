<!-- What has to be changed so that kanata can use the keys, with a way there. -->
<script lang="ts">
  import { i18n, MESSAGES, richParts, t, type MessageKey, type Params } from '../i18n/index.svelte';
  import { isMouseKey, keyLabel } from '../keys';
  import { legends } from '../legends.svelte';
  import { studio } from '../state.svelte';
  import { ui } from '../ui.svelte';
  import Icon from './Icon.svelte';

  let details = $state(false);

  /** The sentence. Its bold part is the link. */
  let [key, params] = $derived.by((): [MessageKey, Params?] => {
    const at = studio.problemAt;
    switch (at?.kind) {
      case 'key': {
        const params = { name: keyLabel(at.key), layer: at.layer };
        // Left click, Wheel up and ISO key are names that need no "key" after them.
        const bare = isMouseKey(at.key) || (['102d', 'ro'].includes(at.key) && !legends.printed[at.key]);
        if ((studio.project?.layers.length ?? 1) > 1) return [bare ? 'problem.bareOn' : 'problem.keyOn', params];
        return [bare ? 'problem.bare' : 'problem.key', params];
      }
      case 'layer':
        return ['problem.layer', { name: at.layer }];
      case 'combo':
        return ['problem.combo', { name: (studio.project?.combos[at.index]?.keys ?? []).map(keyLabel).join(' + ') }];
      case 'code':
        return ['problem.code'];
      default:
        return ['problem.file'];
    }
  });
  let parts = $derived(richParts(MESSAGES[i18n.locale][key], params));

  function go() {
    const at = studio.problemAt;
    if (at?.kind === 'key') studio.show(at.layer, at.key);
    else if (at?.kind === 'layer') studio.show(at.layer, null);
    else if (at?.kind === 'combo') {
      studio.selectedKey = null;
      ui.view = 'combos';
      ui.comboOpen = at.index;
    } else ui.advancedOpen = at?.kind === 'code' ? 'code' : 'file';
  }
</script>

<Icon name="alert" class="size-5 text-err" />
<p class="min-w-0 flex-1 basis-80 break-words"
  >{#each parts as p, i (i)}{#if p.bold}<button class="link to" onclick={go}>{p.text}</button>{:else}{p.text}{/if}{/each}</p
>
<button class="flex min-h-9 cursor-pointer items-center gap-1 font-medium" aria-expanded={details} onclick={() => (details = !details)}>
  {t('problem.details')}<Icon name="open" class={details ? 'rotate-180' : ''} />
</button>
{#if details && studio.problem}
  <p class="max-h-40 basis-full overflow-y-auto pb-1 font-mono text-xs break-words whitespace-pre-line select-text"
    >{[studio.problem.message, studio.problem.help].filter(Boolean).join('\n')}</p
  >
{/if}

<style>
  /* The link is one line of text high, so there is more to hit than what is seen. */
  .to {
    margin: -0.5rem;
    padding: 0.5rem;
    text-align: start;
  }
</style>
