<!-- A button that opens a short list of actions. Arrow keys, Home, End, Escape
     and first letters work as in the menus of the system. -->
<script lang="ts" module>
  import type { IconName } from './Icon.svelte';

  export interface MenuItem {
    label: string;
    icon?: IconName;
    danger?: boolean;
    run: () => unknown;
  }
</script>

<script lang="ts">
  import { tick } from 'svelte';

  import Icon from './Icon.svelte';

  interface Props {
    label: string;
    items: readonly MenuItem[];
    /** On the button that opens it. */
    icon?: IconName;
    /** Class of that button. */
    button?: string;
    /** The edge of the button that the list lines up with. */
    align?: 'left' | 'right';
  }

  let { label, items, icon = 'dots', button = 'btn-icon', align = 'right' }: Props = $props();

  const id = $props.id();
  let open = $state(false);
  let root = $state<HTMLElement>();
  let trigger = $state<HTMLButtonElement>();
  let list = $state<HTMLElement>();

  const entries = () => [...(list?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];

  async function show(at: 0 | -1 = 0) {
    open = true;
    await tick();
    entries().at(at)?.focus();
  }

  function hide() {
    open = false;
    trigger?.focus();
  }

  /** Focus goes back first, so a dialog that opens returns it to the button. */
  function choose(item: MenuItem) {
    hide();
    void item.run();
  }

  function onkeydown(e: KeyboardEvent) {
    const all = entries();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = (i: number) => all.at(i % all.length)?.focus();
    if (e.key === 'ArrowDown') to(at + 1);
    else if (e.key === 'ArrowUp') to(at - 1);
    else if (e.key === 'Home') to(0);
    else if (e.key === 'End') to(-1);
    else if (e.key === 'Escape') hide();
    else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey) {
      const letter = e.key.toLowerCase();
      const rest = [...all.slice(at + 1), ...all.slice(0, at + 1)];
      rest.find((el) => el.textContent?.trim().toLowerCase().startsWith(letter))?.focus();
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }
</script>

<svelte:window
  onpointerdowncapture={(e) => {
    if (open && !root?.contains(e.target as Node)) open = false;
  }}
/>

<div
  bind:this={root}
  class="relative"
  onfocusout={(e) => {
    if (e.relatedTarget && !root?.contains(e.relatedTarget as Node)) open = false;
  }}
>
  <button
    bind:this={trigger}
    class={button}
    aria-haspopup="menu"
    aria-expanded={open}
    aria-controls={open ? id : undefined}
    aria-label={label}
    title={label}
    onclick={() => (open ? hide() : show())}
    onkeydown={(e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      void show(e.key === 'ArrowUp' ? -1 : 0);
    }}><Icon name={icon} /></button
  >
  {#if open}
    <div bind:this={list} {id} role="menu" tabindex="-1" aria-label={label} class="menu" class:left={align === 'left'} {onkeydown}>
      {#each items as item (item.label)}
        <button role="menuitem" tabindex="-1" class="item" class:danger={item.danger} onclick={() => choose(item)}>
          {#if item.icon}<Icon name={item.icon} class="text-muted" />{/if}{item.label}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .menu {
    position: absolute;
    top: calc(100% + 0.5rem);
    right: 0;
    z-index: 30;
    display: flex;
    width: max-content;
    max-width: min(22rem, 90vw);
    flex-direction: column;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--panel);
    padding: 0.25rem;
    box-shadow: var(--lift);
  }
  .left {
    right: auto;
    left: 0;
  }
  .item {
    display: flex;
    min-height: 2.25rem;
    align-items: center;
    gap: 0.625rem;
    border-radius: 0.375rem;
    padding: 0.375rem 0.75rem;
    text-align: left;
    font-size: var(--text-sm);
    cursor: pointer;
  }
  .item:is(:hover, :focus) {
    background: var(--fill);
  }
  .item:focus-visible {
    outline-offset: -2px;
  }
  .danger:is(:hover, :focus) {
    color: var(--err);
  }
</style>
