/** Names and colours for new layers. */
import { isReachable } from './summary';
import type { Intent, Project } from './types';

// Okabe-Ito: distinguishable with the common forms of colour blindness.
// Layer names are always shown as text too, so colour is never the only cue.
const PALETTE = ['#0072B2', '#E69F00', '#009E73', '#CC79A7', '#D55E00', '#56B4E9', '#F0E442'];

export const nextColor = (project: Project | null): string =>
  PALETTE[((project?.layers.length ?? 1) - 1) % PALETTE.length]!;

/** Kanata separates words by spaces, so a layer name cannot contain any. */
export const toLayerName = (text: string) => text.trim().replace(/\s+/g, '-');

/** A free layer name made from any text, such as the name of a program. */
export function freeLayerName(project: Project, text: string): string {
  const base = toLayerName(text.replace(/[^\p{L}\p{N}\s_-]+/gu, ' ')).toLowerCase() || 'app';
  const taken = (name: string) => project.layers.some((l) => l.name === name);
  let name = base;
  for (let i = 2; taken(name); i++) name = `${base}-${i}`;
  return name;
}

/** Entries for programs that use this layer. */
export const appsUsing = (project: Project, layer: string) =>
  project.apps.filter((a) => a.keys.kind === 'layer' && a.keys.layer === layer);

/** Removes an entry, and its layer if nothing else opens that. */
export function removeApp(project: Project, index: number): Intent {
  const { keys } = project.apps[index]!;
  const rest = project.apps.filter((_, i) => i !== index);
  const intents: Intent[] = [{ kind: 'set-apps', apps: rest }];
  if (keys.kind === 'layer' && !isReachable({ ...project, apps: rest }, keys.layer)) {
    intents.push({ kind: 'remove-layer', name: keys.layer });
  }
  return { kind: 'batch', intents };
}
