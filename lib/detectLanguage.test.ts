import { describe, it, expect } from 'vitest';
import { detectLanguage } from './detectLanguage';

describe('detectLanguage', () => {
  it('detects Hebrew when text contains Hebrew unicode characters', () => {
    expect(detectLanguage('שלום עולם')).toBe('he');
  });

  it('detects English when text contains no Hebrew characters', () => {
    expect(detectLanguage('Hello world')).toBe('en');
  });

  it('detects Hebrew when text is mixed but contains any Hebrew chars', () => {
    expect(detectLanguage('Hello שלום')).toBe('he');
  });

  it('defaults to English for numbers/punctuation only', () => {
    expect(detectLanguage('12345 !!!')).toBe('en');
  });
});
