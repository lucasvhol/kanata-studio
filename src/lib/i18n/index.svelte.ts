/**
 * Translations. `en.ts` is the source of truth: every other language is typed
 * against it, so a missing or misspelt key fails `npm run check`.
 */
import { en } from './en';
import { es } from './es';
import { ptBR } from './pt-BR';
import { zhCN } from './zh-CN';

export type MessageKey = keyof typeof en;
export type Messages = Readonly<Record<MessageKey, string>>;
export type Locale = 'en' | 'es' | 'pt-BR' | 'zh-CN';
export type LocaleChoice = Locale | 'system';
export type Params = Readonly<Record<string, string | number>>;

export const MESSAGES: Readonly<Record<Locale, Messages>> = { en, es, 'pt-BR': ptBR, 'zh-CN': zhCN };

/** Named in their own language, so people can find theirs. */
export const LOCALES: readonly { id: Locale; name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'es', name: 'Español' },
  { id: 'pt-BR', name: 'Português (Brasil)' },
  { id: 'zh-CN', name: '简体中文' },
];

/** Best supported locale for a list of BCP 47 tags such as `navigator.languages`. */
export function matchLocale(tags: readonly string[]): Locale {
  for (const tag of tags) {
    const lang = tag.toLowerCase().split('-')[0];
    // A close variant serves readers better than English: Simplified for
    // Traditional Chinese, Brazilian for European Portuguese.
    if (lang === 'zh') return 'zh-CN';
    if (lang === 'pt') return 'pt-BR';
    if (lang === 'es') return 'es';
    if (lang === 'en') return 'en';
  }
  return 'en';
}

const KEY = 'ks-lang';

function stored(): LocaleChoice {
  try {
    const v = localStorage.getItem(KEY);
    if (LOCALES.some((l) => l.id === v)) return v as Locale;
  } catch {
    /* storage can be unavailable */
  }
  return 'system';
}

const systemLocale = matchLocale(typeof navigator === 'undefined' ? [] : (navigator.languages ?? []));

class I18n {
  choice = $state<LocaleChoice>(stored());
  locale = $derived<Locale>(this.choice === 'system' ? systemLocale : this.choice);

  set(choice: LocaleChoice) {
    this.choice = choice;
    try {
      if (choice === 'system') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, choice);
    } catch {
      /* ignore */
    }
  }
}

export const i18n = new I18n();

/** Fill `{name}` placeholders. Unknown ones stay visible, so mistakes show. */
export function format(text: string, params: Params = {}): string {
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => String(params[name] ?? whole));
}

/** Translate. Reactive when called from a component or `$derived`. */
export function t(key: MessageKey, params?: Params): string {
  return format(MESSAGES[i18n.locale][key], params);
}

export function hasMessage(key: string): key is MessageKey {
  return Object.hasOwn(en, key);
}

/** Splits `**bold**` markup. Parameters are filled in afterwards, as plain text. */
export function richParts(text: string, params?: Params): { text: string; bold: boolean }[] {
  return text
    .split('**')
    .map((part, i) => ({ text: format(part, params), bold: i % 2 === 1 }))
    .filter((p) => p.text);
}
