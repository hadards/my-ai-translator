import type { Lang } from './detectLanguage';

const LANG_NAMES: Record<Lang, string> = {
  en: 'English',
  he: 'Hebrew',
};

export function buildTranslationPrompt(text: string, sourceLang: Lang): string {
  const targetLang: Lang = sourceLang === 'en' ? 'he' : 'en';
  const source = LANG_NAMES[sourceLang];
  const target = LANG_NAMES[targetLang];

  return `Translate the following text from ${source} to ${target}.

Translate naturally, preserving meaning and tone. If the text contains idioms, proverbs, or figurative expressions, translate them to the equivalent idiom or natural expression in ${target} rather than translating literally word-for-word.

Return ONLY the translation, with no explanations, notes, or quotation marks around it.

Text to translate:
${text}`;
}
