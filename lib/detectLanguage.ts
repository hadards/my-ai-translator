const HEBREW_RANGE = /[֐-׿]/;

export type Lang = 'en' | 'he';

export function detectLanguage(text: string): Lang {
  return HEBREW_RANGE.test(text) ? 'he' : 'en';
}
