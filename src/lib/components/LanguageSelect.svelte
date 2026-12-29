<!-- In the header, so people who cannot read the current language still find it. -->
<script lang="ts">
  import { i18n, LOCALES, t, type Locale } from '../i18n/index.svelte';
</script>

<label class="btn flex items-center gap-1.5 !py-0 !pr-1.5" title={t('header.language')}>
  <svg viewBox="0 0 16 16" class="size-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true">
    <circle cx="8" cy="8" r="6.5" />
    <ellipse cx="8" cy="8" rx="2.8" ry="6.5" />
    <path d="M1.8 6h12.4M1.8 10h12.4" />
  </svg>
  <select
    class="cursor-pointer bg-transparent py-1.5 text-sm outline-none [field-sizing:content]"
    aria-label={t('header.language')}
    value={i18n.locale}
    onchange={(e) => i18n.set(e.currentTarget.value as Locale)}
  >
    {#each LOCALES as l (l.id)}
      <option value={l.id} lang={l.id} class="bg-panel text-fg">{l.name}</option>
    {/each}
  </select>
</label>
