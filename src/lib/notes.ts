/** Release notes for people: the few Markdown forms used in CHANGELOG.md. */
export interface Note {
  kind: 'heading' | 'item' | 'text';
  /** May contain `**bold**`. */
  text: string;
}

export function parseNotes(markdown: string): Note[] {
  const notes: Note[] = [];
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    // Links are not worth a click here, because the whole page is one click away.
    const text = line.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replaceAll('`', '');
    const heading = /^#+\s+(.*)$/.exec(text);
    const item = /^[-*]\s+(.*)$/.exec(text);
    if (heading) notes.push({ kind: 'heading', text: heading[1]! });
    else if (item) notes.push({ kind: 'item', text: item[1]! });
    else notes.push({ kind: 'text', text });
  }
  return notes;
}
