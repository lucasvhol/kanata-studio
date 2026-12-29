/** New versions of this app. Nothing is downloaded before the user says so. */
import { backend } from './api';
import { t } from './i18n/index.svelte';
import { os } from './platform';
import { runner } from './runner.svelte';
import type { UpdateInfo } from './types';
import { ui } from './ui.svelte';

const DAY = 24 * 60 * 60 * 1000;

class Updates {
  /** Only Windows versions are published. Elsewhere people build it themselves. */
  readonly supported = os === 'windows';
  /** Of the running app. */
  version = $state('');
  available = $state<UpdateInfo | null>(null);
  checking = $state(false);
  /** Percent of the running download. */
  progress = $state<number | null>(null);
  /** Downloaded, so the app closes any moment. */
  installing = $derived(this.progress === 100);

  /** Call after the settings are loaded. */
  async init() {
    if (!this.supported) return;
    this.version = await backend.version();
    if (await backend.wasUpdated()) ui.notify(t('update.done', { version: this.version }));
    await backend.onDownloadProgress((percent) => {
      if (this.progress !== null) this.progress = percent;
    });
    const daily = () => void (runner.settings?.checkUpdates && this.check(true));
    daily();
    setInterval(daily, DAY);
  }

  /** `quiet` only speaks up if there is something new. */
  async check(quiet = false) {
    if (this.checking || this.progress !== null) return;
    this.checking = true;
    try {
      this.available = await backend.checkUpdate();
      if (!this.available) {
        if (!quiet) ui.notify(t('update.none', { version: this.version }));
      } else if (quiet) {
        ui.notify(t('update.available', { version: this.available.version }), {
          label: t('update.show'),
          run: () => (ui.updateOpen = true),
        });
      } else {
        ui.updateOpen = true;
      }
    } catch (e) {
      // Being offline is normal, so the daily check does not complain.
      if (!quiet) ui.fail(e);
    } finally {
      this.checking = false;
    }
  }

  /** The app closes and opens again if this works. */
  async install() {
    if (this.progress !== null) return;
    this.progress = 0;
    try {
      await backend.installUpdate();
    } catch (e) {
      this.progress = null;
      ui.fail(e);
    }
  }

  openPage = () => backend.openReleases().catch((e: unknown) => ui.fail(e));
}

export const updates = new Updates();
