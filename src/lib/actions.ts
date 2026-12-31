/** User actions that involve both the editor and kanata. */
import { backend } from './api';
import { t } from './i18n/index.svelte';
import { runner } from './runner.svelte';
import { studio } from './state.svelte';
import { ui } from './ui.svelte';

/** Save, make kanata use it, and say what still stands between the two. */
export async function saveAndApply() {
  if (!studio.native || studio.problem) return;
  try {
    const { snapshot, reload } = await backend.save();
    studio.accept(snapshot);
    if (reload.kind === 'reloaded') ui.notify(t('saved.applied'));
    else if (reload.kind === 'needs-restart') ui.notify(t('saved.needsRestart'));
    else if (reload.kind === 'failed') ui.fail(t('saved.notApplied', { message: reload.message }));
    else if (runner.missing) {
      ui.notify(t('saved.missing'), { label: t('banner.missingAction'), run: () => (ui.engineOpen = true) });
    } else if (runner.active) ui.fail(t('saved.notApplied', { message: t('error.not-connected') }));
    else ui.notify(t('saved.notRunning'), { label: t('runner.start'), run: runner.start });
  } catch (e) {
    ui.fail(e);
  }
}

export async function resetAll() {
  await studio.reset();
  ui.notify(t('help.resetDone'), { label: t('common.undo'), run: () => studio.undo() });
}
