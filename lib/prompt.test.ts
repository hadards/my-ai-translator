import { describe, it, expect } from 'vitest';
import { buildTranslationPrompt } from './prompt';

describe('buildTranslationPrompt', () => {
  it('builds a prompt instructing translation from English to Hebrew', () => {
    const prompt = buildTranslationPrompt('break a leg', 'en');
    expect(prompt).toContain('English');
    expect(prompt).toContain('Hebrew');
    expect(prompt).toContain('break a leg');
    expect(prompt.toLowerCase()).toContain('idiom');
  });

  it('builds a prompt instructing translation from Hebrew to English', () => {
    const prompt = buildTranslationPrompt('שלום', 'he');
    expect(prompt).toContain('Hebrew');
    expect(prompt).toContain('English');
    expect(prompt).toContain('שלום');
  });
});
