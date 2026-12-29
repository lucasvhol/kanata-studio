<!-- A time in milliseconds. -->
<script lang="ts">
  import { t } from '../i18n/index.svelte';

  interface Props {
    label: string;
    hint?: string;
    value: number;
    min: number;
    max: number;
    step: number;
    onchange: (ms: number) => void;
  }

  let { label, hint, value, min, max, step, onchange }: Props = $props();
  const id = $props.id();
</script>

<label class="block text-sm">
  <span class="flex justify-between gap-3">
    <span class="font-medium">{label}</span><span class="shrink-0 text-muted">{t('panel.ms', { ms: value })}</span>
  </span>
  <input
    type="range"
    {min}
    max={Math.max(max, value)}
    {step}
    {value}
    aria-describedby={hint ? id : undefined}
    aria-valuetext={t('panel.ms', { ms: value })}
    class="w-full accent-[var(--accent)]"
    onchange={(e) => onchange(Number(e.currentTarget.value))}
  />
  {#if hint}<span {id} class="text-xs text-muted">{hint}</span>{/if}
</label>
