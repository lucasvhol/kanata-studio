<!-- What the selected key or mouse button does: one value for each way to press it. -->
<script lang="ts">
  import { tick } from 'svelte';

  import { t } from '../i18n/index.svelte';
  import { countTaps, isOwnKey, readJobs, setJob, writeJobs, type Jobs, type Slot } from '../jobs';
  import { isWheel, keyLabel, tFor } from '../keys';
  import { picker, type Request, type Timing } from '../picker.svelte';
  import { studio } from '../state.svelte';
  import type { Action } from '../types';
  import { ui } from '../ui.svelte';
  import EditorRow from './EditorRow.svelte';
  import ValueButton from './ValueButton.svelte';

  let key = $derived(studio.selectedKey ?? '');
  /** Aliases are shown as what they stand for. */
  const resolve = (a: Action | undefined) => (a?.kind === 'alias' ? (studio.project?.aliases[a.name] ?? a) : a);
  let own = $derived(resolve(studio.selectedAction));
  /** What the key does because it does so on the first layer. */
  let below = $derived(own || studio.isBase ? undefined : resolve(studio.project?.layers[0]?.map[key]));
  let inherited = $derived(!own && !studio.isBase);

  /** Counting taps needs two of them, so nothing half-done is stored. */
  let draft = $state.raw<Jobs | null>(null);
  $effect(() => {
    void [key, studio.activeLayer, own];
    draft = null;
  });
  let jobs = $derived(draft ?? readJobs(own ?? below, key));

  let slots = $derived.by((): Slot[] => {
    if (jobs.code) return ['code'];
    const taps: Slot[] = jobs.counts ? ['tap', 'twice', 'thrice'] : ['tap'];
    // Nobody can hold a wheel: for kanata, every notch is over at once. A hold
    // that is there already is shown, so that it can be removed.
    return jobs.hold || (!jobs.counts && !isWheel(key)) ? [...taps, 'hold'] : taps;
  });
  const label = (slot: Slot) => tFor(key, `panel.${slot === 'tap' && jobs.counts ? 'once' : slot}`);

  async function store(next: Jobs) {
    const action = writeJobs(next, key, studio.isBase);
    if (action === undefined) {
      draft = next;
      return;
    }
    draft = null;
    if (action || own) await studio.setAction(action);
  }

  const button = (slot: Slot) => document.querySelector<HTMLElement>(`[data-slot="${slot}"]`);

  async function count() {
    draft = countTaps(jobs);
    await tick();
    button('twice')?.focus();
  }

  function timing(slot: Slot): Timing[] {
    const time = (field: 'tapMs' | 'holdMs' | 'window', min: number, max: number, step: number, hint?: string): Timing => ({
      label: tFor(key, `picker.${field}`), value: jobs[field], min, max, step, ...(hint ? { hint } : {}),
      onchange: (ms) => store({ ...jobs, [field]: ms }),
    });
    if (slot === 'hold' && own?.kind === 'tap-hold') {
      return [time('tapMs', 100, 500, 10, tFor(key, 'picker.tapMsHint')), time('holdMs', 100, 500, 10, tFor(key, 'picker.holdMsHint'))];
    }
    return (slot === 'twice' || slot === 'thrice') && jobs.twice ? [time('window', 100, 600, 25)] : [];
  }

  async function clear(slot: Slot) {
    await store(setJob(jobs, slot, undefined, key));
    await tick();
    // Its button can be gone now.
    if (!button(slot)) button('tap')?.focus();
  }

  function open(slot: Slot, start: Pick<Request, 'tab' | 'recipe'> = {}) {
    picker.show({
      title: t('picker.title', { name: keyLabel(key), row: label(slot) }),
      key,
      value: jobs[slot],
      layers: slot === 'hold' ? 'hold' : slot === 'tap' || isWheel(key) ? 'switch' : 'either',
      recipes: true,
      oncount: slot === 'tap' && !jobs.counts ? count : undefined,
      timing: () => timing(slot),
      none: jobs[slot] && slot !== 'code' ? { label: t('picker.clear'), run: () => clear(slot) } : undefined,
      onpick: (a) => store(setJob(jobs, slot, a, key)),
      ...start,
    });
  }

  // Chosen in the overview, before or after the key.
  $effect(() => {
    const wanted = ui.wanted;
    if (!wanted) return;
    ui.wanted = null;
    void tick().then(() => {
      const slot = slots.includes(wanted.slot) ? wanted.slot : slots[0]!;
      button(slot)?.focus();
      if (wanted.recipe !== 'taps') open(slot, wanted);
      else if (!jobs.counts) void count();
    });
  });

  /** Back to where it was before, with focus on the key that was being changed. */
  function close() {
    const from = key;
    studio.selectedKey = null;
    document.querySelector<HTMLElement>(`[data-key="${CSS.escape(from)}"]`)?.focus();
  }

  async function reset() {
    await studio.setAction(null);
    // The button is gone now.
    button('tap')?.focus();
  }
</script>

<EditorRow label={t('panel.label')} title={keyLabel(key)} onclose={close} undo={own ? { label: tFor(key, 'panel.reset'), run: reset } : undefined}>
  {#each slots as slot (slot)}
    <div class="value-of">
      <span id="slot-{slot}">{label(slot)}</span>
      <ValueButton
        {slot}
        labelledby="slot-{slot}"
        value={jobs[slot]}
        empty={slot === 'twice' ? t('field.choose') : undefined}
        plain={slot === 'tap' && isOwnKey(jobs.tap, key)}
        inherited={inherited && !draft}
        onclick={() => open(slot)}
      />
    </div>
  {/each}
</EditorRow>
