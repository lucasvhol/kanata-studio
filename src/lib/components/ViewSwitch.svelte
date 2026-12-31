<!-- Keyboard, mouse and combos are separate tasks, shown one at a time. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { isMouseKey } from '../keys';
  import { studio } from '../state.svelte';
  import { ui, type View } from '../ui.svelte';
  import Segmented from './Segmented.svelte';

  let buttons = $derived(studio.layouts.find((l) => l.kind === 'mouse')?.buttons ?? []);
  let map = $derived(studio.project?.layers.find((l) => l.name === studio.activeLayer)?.map ?? {});

  let options = $derived([
    { value: 'keyboard' as View, label: t('views.keyboard') },
    ...(buttons.length ? [{ value: 'mouse' as View, label: t('layout.mouse_5btn'), count: Object.keys(map).filter(isMouseKey).length }] : []),
    { value: 'combos' as View, label: t('views.combos'), count: studio.project?.combos.length ?? 0 },
  ]);

  function change(view: View) {
    // What is being edited would be out of sight.
    studio.selectedKey = null;
    ui.comboOpen = null;
    ui.view = view;
  }
</script>

<div data-tour="views"><Segmented bare label={t('views.label')} {options} value={ui.view} onchange={change} /></div>
