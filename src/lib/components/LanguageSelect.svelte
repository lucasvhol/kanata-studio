<!-- Always in view, so people who cannot read the current language still find it. -->
<script lang="ts">
  import { i18n, LOCALES, t, type Locale } from '../i18n/index.svelte';
  import Icon from './Icon.svelte';
</script>

<label class="language flex cursor-pointer items-center gap-1.5 rounded-md text-muted hover:text-fg" title={t('header.language')}>
  <Icon name="globe" class="size-3.5" />
  <select
    class="cursor-pointer bg-transparent py-1 text-xs outline-none [field-sizing:content]"
    aria-label={t('header.language')}
    value={i18n.locale}
    onchange={(e) => i18n.set(e.currentTarget.value as Locale)}
  >
    {#each LOCALES as l (l.id)}
      <option value={l.id} lang={l.id} class="bg-panel text-fg">{l.name}</option>
    {/each}
  </select>
</label>

<style>
  .language:has(:focus-visible) {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
  }
</style>
