import { readdirSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { SIZES, STANDARDS } from '../layout';
import { format, LOCALES, matchLocale, MESSAGES, richParts, type MessageKey } from './index.svelte';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const en = MESSAGES.en;
const keys = Object.keys(en) as MessageKey[];

describe.each(LOCALES.map((l) => l.id))('%s', (locale) => {
  const messages = MESSAGES[locale];

  it('has the same messages as English', () => {
    expect(Object.keys(messages).sort()).toEqual([...keys].sort());
  });

  it('fills in every message, with the same placeholders and closed bold', () => {
    const wrong = keys.filter((k) => {
      const m = messages[k];
      return !m.trim() || placeholders(m).join() !== placeholders(en[k]).join() || m.split('**').length % 2 === 0;
    });
    expect(wrong).toEqual([]);
  });
});

describe('completeness', () => {
  it('every keyboard has a name and a description', () => {
    for (const name of [...STANDARDS.map((s) => `standard.${s}`), ...SIZES.map((s) => `size.${s}`)]) {
      expect(keys).toContain(name);
      expect(keys).toContain(`${name}.hint`);
    }
  });

  it('every message is used', () => {
    const root = new URL('../../', import.meta.url);
    const source = readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.(ts|svelte)$/.test(f) && !/i18n[\\/][\w-]+\.ts$|\.test\.ts$/.test(f))
      .map((f) => readFileSync(new URL(f.replaceAll('\\', '/'), root), 'utf8'))
      .join('\n');
    // Keys built from an id, such as `error.${kind}`, are listed by prefix.
    const dynamic = [...source.matchAll(/`([\w.-]+[.])\$\{[^}]+\}([\w.-]*)`/g)].map((m) => [m[1]!, m[2]!] as const);
    const partial = [...source.matchAll(/`([\w-]+\.)\$\{[^}]+\}Hint`/g)].map((m) => m[1]!);
    const isUsed = (k: string): boolean =>
      source.includes(`'${k}'`) ||
      source.includes(`"${k}"`) ||
      dynamic.some(([a, b]) => k.startsWith(a) && k.endsWith(b)) ||
      partial.some((a) => k.startsWith(a) && k.endsWith('Hint'));
    // `tFor` chooses these in place of the message without the ending.
    const other = (k: string) => k.replace(/\.(mouse|wheel)$/, '');
    expect(keys.filter((k) => !isUsed(k) && !(other(k) !== k && keys.includes(other(k) as MessageKey) && isUsed(other(k))))).toEqual([]);
  });
});

describe('matchLocale', () => {
  it('takes the first supported language', () => {
    expect(matchLocale(['zh-Hans-CN', 'en-US'])).toBe('zh-CN');
    expect(matchLocale(['zh-TW'])).toBe('zh-CN');
    expect(matchLocale(['pt-BR', 'en-US'])).toBe('pt-BR');
    expect(matchLocale(['es-MX', 'en-US'])).toBe('es');
    expect(matchLocale(['fr-FR', 'zh-CN', 'en'])).toBe('zh-CN');
    expect(matchLocale(['fr', 'es', 'pt-BR'])).toBe('es');
  });

  it('serves every variant of a language', () => {
    for (const tag of ['pt', 'pt-BR', 'pt-PT', 'PT-br']) expect(matchLocale([tag])).toBe('pt-BR');
    for (const tag of ['es', 'es-ES', 'es-419', 'es-AR']) expect(matchLocale([tag])).toBe('es');
  });

  it('falls back to English', () => {
    expect(matchLocale(['fr'])).toBe('en');
    expect(matchLocale(['fr-FR', 'de'])).toBe('en');
    expect(matchLocale([])).toBe('en');
  });
});

describe('formatting', () => {
  it('fills placeholders and keeps unknown ones visible', () => {
    expect(format('{a} and {b}', { a: 1 })).toBe('1 and {b}');
  });

  it('never reads markup from user text', () => {
    expect(richParts('**{layer}** is on', { layer: 'a**b' })).toEqual([
      { text: 'a**b', bold: true },
      { text: ' is on', bold: false },
    ]);
  });
});
