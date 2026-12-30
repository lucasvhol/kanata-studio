<!-- Off until the user turns it on, because the app never goes online unasked. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { runner } from '../runner.svelte';
  import { updates } from '../updates.svelte';

  const id = $props.id();

  async function toggle(on: boolean) {
    await runner.set({ checkUpdates: on });
    if (on) void updates.check(true);
  }
</script>

<label class="flex cursor-pointer gap-2.5 text-sm">
  <input
    type="checkbox"
    class="mt-0.5 size-4 accent-[var(--accent)]"
    checked={runner.settings?.checkUpdates ?? false}
    disabled={!runner.settings}
    aria-describedby="{id}-hint"
    onchange={(e) => toggle(e.currentTarget.checked)}
  />
  <span
    ><span class="block font-medium">{t('settings.checkUpdates')}</span>
    <span id="{id}-hint" class="block text-xs text-muted">{t('settings.checkUpdatesHint')}</span></span
  >
</label>
