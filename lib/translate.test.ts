import { describe, it, expect, vi } from 'vitest';
import { translateWithFallback } from './translate';

describe('translateWithFallback', () => {
  it('returns Gemini result when Gemini succeeds', async () => {
    const gemini = vi.fn().mockResolvedValue('hello');
    const groq = vi.fn();
    const result = await translateWithFallback('prompt', { gemini, groq });
    expect(result).toBe('hello');
    expect(groq).not.toHaveBeenCalled();
  });

  it('falls back to Groq when Gemini throws', async () => {
    const gemini = vi.fn().mockRejectedValue(new Error('rate limited'));
    const groq = vi.fn().mockResolvedValue('hello from groq');
    const result = await translateWithFallback('prompt', { gemini, groq });
    expect(result).toBe('hello from groq');
    expect(gemini).toHaveBeenCalled();
    expect(groq).toHaveBeenCalled();
  });

  it('throws when both Gemini and Groq fail', async () => {
    const gemini = vi.fn().mockRejectedValue(new Error('gemini down'));
    const groq = vi.fn().mockRejectedValue(new Error('groq down'));
    await expect(
      translateWithFallback('prompt', { gemini, groq })
    ).rejects.toThrow('Translation service is temporarily unavailable');
  });
});
