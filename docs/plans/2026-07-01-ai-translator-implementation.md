# AI Translator (English ⇄ Hebrew) Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build and deploy a no-login Next.js web app that translates text between English and Hebrew using free AI models (Gemini primary, Groq fallback), handling idioms naturally rather than literally.

**Architecture:** Next.js App Router project with a single client page (`app/page.tsx`) calling a serverless API route (`app/api/translate/route.ts`). The route detects source language via Hebrew Unicode range, then calls Gemini; on any failure it falls back to Groq. Both provider calls and the fallback logic live in `lib/translate.ts` so they're unit-testable without spinning up the HTTP layer.

**Tech Stack:** Next.js 14 (App Router, TypeScript), `@google/generative-ai` SDK, Groq's OpenAI-compatible REST API (plain `fetch`, no SDK needed), Vitest for unit tests, deployed on Vercel.

---

## Task 0: Project scaffolding & git init

**Files:**
- Create: entire Next.js scaffold via `create-next-app`
- Create: `.gitignore` (handled by scaffold, verify `.env*.local` is present)
- Create: `.env.local` (gitignored, holds real keys)
- Create: `.env.example` (committed, documents required vars)

**Step 1: Initialize git**

```bash
cd "C:/Coding/my-ai-translator"
git init
```

**Step 2: Scaffold Next.js app in the current directory**

```bash
npx create-next-app@latest . --typescript --eslint --app --no-src-dir --import-alias "@/*" --tailwind
```

When prompted, accept defaults. We use Tailwind since it makes the "clean minimal" styling from the design fast to build.

**Step 3: Verify scaffold runs**

Run: `npm run dev`
Expected: dev server starts on localhost:3000, default Next.js page loads. Stop it with Ctrl+C after confirming.

**Step 4: Install extra deps**

```bash
npm install @google/generative-ai
npm install -D vitest
```

**Step 5: Create `.env.example`**

```
GEMINI_API_KEY=your_gemini_key_here
GROQ_API_KEY=your_groq_key_here
```

**Step 6: Create `.env.local` with real keys**

Create the same two lines in `.env.local` but with your actual Gemini and Groq keys. This file must already be in `.gitignore` from the Next.js scaffold — verify with `git check-ignore .env.local` (should print the filename).

**Step 7: Commit scaffold**

```bash
git add -A
git commit -m "chore: scaffold Next.js app with Tailwind"
```

---

## Task 1: Language detection + prompt builder (pure logic, unit tested)

**Files:**
- Create: `lib/detectLanguage.ts`
- Test: `lib/detectLanguage.test.ts`

**Step 1: Write the failing test**

```typescript
// lib/detectLanguage.test.ts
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
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run lib/detectLanguage.test.ts`
Expected: FAIL with "Cannot find module './detectLanguage'"

**Step 3: Write minimal implementation**

```typescript
// lib/detectLanguage.ts
const HEBREW_RANGE = /[֐-׿]/;

export type Lang = 'en' | 'he';

export function detectLanguage(text: string): Lang {
  return HEBREW_RANGE.test(text) ? 'he' : 'en';
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run lib/detectLanguage.test.ts`
Expected: PASS (4 tests)

**Step 5: Commit**

```bash
git add lib/detectLanguage.ts lib/detectLanguage.test.ts
git commit -m "feat: add Hebrew/English language detection"
```

---

## Task 2: Translation prompt builder

**Files:**
- Create: `lib/prompt.ts`
- Test: `lib/prompt.test.ts`

**Step 1: Write the failing test**

```typescript
// lib/prompt.test.ts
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
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run lib/prompt.test.ts`
Expected: FAIL with "Cannot find module './prompt'"

**Step 3: Write minimal implementation**

```typescript
// lib/prompt.ts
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
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run lib/prompt.test.ts`
Expected: PASS (2 tests)

**Step 5: Commit**

```bash
git add lib/prompt.ts lib/prompt.test.ts
git commit -m "feat: add idiom-aware translation prompt builder"
```

---

## Task 3: Provider calls + fallback logic

**Files:**
- Create: `lib/translate.ts`
- Test: `lib/translate.test.ts`

This is the core fallback logic: try Gemini, on any thrown error try Groq, on both failing throw a final error. We test this by injecting fake provider functions (dependency injection) rather than hitting real APIs.

**Step 1: Write the failing test**

```typescript
// lib/translate.test.ts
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
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run lib/translate.test.ts`
Expected: FAIL with "Cannot find module './translate'"

**Step 3: Write minimal implementation**

```typescript
// lib/translate.ts
import { GoogleGenerativeAI } from '@google/generative-ai';

type ProviderFn = (prompt: string) => Promise<string>;

export async function callGemini(prompt: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set');

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
  const result = await model.generateContent(prompt);
  const text = result.response.text().trim();
  if (!text) throw new Error('Gemini returned empty response');
  return text;
}

export async function callGroq(prompt: string): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error('GROQ_API_KEY is not set');

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
    }),
  });

  if (!res.ok) throw new Error(`Groq request failed: ${res.status}`);

  const data = await res.json();
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('Groq returned empty response');
  return text;
}

export async function translateWithFallback(
  prompt: string,
  providers: { gemini: ProviderFn; groq: ProviderFn } = { gemini: callGemini, groq: callGroq }
): Promise<string> {
  try {
    return await providers.gemini(prompt);
  } catch (geminiError) {
    try {
      return await providers.groq(prompt);
    } catch (groqError) {
      throw new Error('Translation service is temporarily unavailable, please try again');
    }
  }
}
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run lib/translate.test.ts`
Expected: PASS (3 tests)

**Step 5: Commit**

```bash
git add lib/translate.ts lib/translate.test.ts
git commit -m "feat: add Gemini/Groq translation with automatic fallback"
```

---

## Task 4: API route

**Files:**
- Create: `app/api/translate/route.ts`

**Step 1: Implement the route**

```typescript
// app/api/translate/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { detectLanguage } from '@/lib/detectLanguage';
import { buildTranslationPrompt } from '@/lib/prompt';
import { translateWithFallback } from '@/lib/translate';

export async function POST(req: NextRequest) {
  let body: { text?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const text = body.text?.trim();
  if (!text) {
    return NextResponse.json({ error: 'Text is required' }, { status: 400 });
  }

  const sourceLang = detectLanguage(text);
  const targetLang = sourceLang === 'en' ? 'he' : 'en';
  const prompt = buildTranslationPrompt(text, sourceLang);

  try {
    const translation = await translateWithFallback(prompt);
    return NextResponse.json({ translation, sourceLang, targetLang });
  } catch (err) {
    return NextResponse.json(
      { error: 'Translation service is temporarily unavailable, please try again' },
      { status: 502 }
    );
  }
}
```

**Step 2: Manual smoke test**

Run: `npm run dev`, then in another terminal:

```bash
curl -X POST http://localhost:3000/api/translate -H "Content-Type: application/json" -d "{\"text\":\"break a leg\"}"
```

Expected: JSON response with a natural Hebrew idiom translation (not a literal word-for-word one), `sourceLang: "en"`, `targetLang: "he"`.

**Step 3: Commit**

```bash
git add app/api/translate/route.ts
git commit -m "feat: add /api/translate route with language detection and fallback"
```

---

## Task 5: Frontend page

**Files:**
- Modify: `app/page.tsx` (replace scaffold default content)
- Modify: `app/globals.css` (minor tweaks if needed, Tailwind already scaffolded)
- Modify: `app/layout.tsx` (update `<title>`/metadata)

**Step 1: Update metadata in `app/layout.tsx`**

Update the `metadata` export's `title` to `"English ⇄ Hebrew Translator"` and `description` to `"Free instant translation between English and Hebrew, powered by AI."`. Keep the rest of the scaffolded layout structure as-is.

**Step 2: Replace `app/page.tsx`**

```tsx
'use client';

import { useState, useMemo } from 'react';

type Lang = 'en' | 'he';

const HEBREW_RANGE = /[֐-׿]/;

function directionFor(text: string): 'rtl' | 'ltr' {
  return HEBREW_RANGE.test(text) ? 'rtl' : 'ltr';
}

export default function Home() {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const inputDir = useMemo(() => directionFor(input), [input]);
  const outputDir = useMemo(() => directionFor(output), [output]);

  async function handleTranslate() {
    if (!input.trim() || loading) return;
    setLoading(true);
    setError('');
    setOutput('');

    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: input }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Translation failed, please try again.');
        return;
      }

      setOutput(data.translation);
    } catch {
      setError('Network error, please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function handleSwap() {
    if (!output) return;
    setInput(output);
    setOutput('');
    setError('');
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-10">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-md p-6 sm:p-8 space-y-5">
        <h1 className="text-2xl font-semibold text-gray-800 text-center">
          English ⇄ Hebrew Translator
        </h1>

        <textarea
          className="w-full min-h-[120px] rounded-lg border border-gray-300 p-3 text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
          placeholder="Type text in English or Hebrew..."
          dir={inputDir}
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />

        <button
          onClick={handleTranslate}
          disabled={!input.trim() || loading}
          className="w-full rounded-lg bg-blue-600 text-white font-medium py-2.5 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-blue-700 transition"
        >
          {loading ? 'Translating…' : 'Translate'}
        </button>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm p-3">
            {error}
          </div>
        )}

        {output && (
          <div className="space-y-2">
            <div
              dir={outputDir}
              className="w-full min-h-[80px] rounded-lg border border-gray-200 bg-gray-50 p-3 text-gray-800"
            >
              {output}
            </div>
            <div className="flex gap-2 justify-end text-sm">
              <button
                onClick={handleSwap}
                className="px-3 py-1.5 rounded-md border border-gray-300 text-gray-600 hover:bg-gray-100 transition"
              >
                ↕ Swap
              </button>
              <button
                onClick={handleCopy}
                className="px-3 py-1.5 rounded-md border border-gray-300 text-gray-600 hover:bg-gray-100 transition"
              >
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
```

**Step 3: Manual verification**

Run: `npm run dev`, open `http://localhost:3000` in a browser.

Check:
- Type an English idiom, click Translate, verify Hebrew output appears right-aligned (RTL) and is a natural (not literal) translation.
- Type a Hebrew sentence, verify input box becomes RTL as you type, output is LTR English.
- Click Copy, verify "Copied!" appears and clipboard has the text.
- Click Swap, verify output moves into input and output clears.
- Submit empty input — Translate button should be disabled.
- Temporarily rename `GEMINI_API_KEY` in `.env.local` to simulate failure, restart dev server, translate — verify Groq fallback still produces a result. Restore the key afterward.

**Step 4: Commit**

```bash
git add app/page.tsx app/layout.tsx
git commit -m "feat: build translator UI with RTL/LTR auto-direction, copy and swap"
```

---

## Task 6: Deploy to Vercel

**Step 1: Push to GitHub**

Create a new GitHub repo (via `gh repo create` or the web UI) and push:

```bash
git branch -M main
git remote add origin <your-repo-url>
git push -u origin main
```

(Confirm with the user before pushing, per standard practice.)

**Step 2: Import into Vercel**

Via Vercel dashboard: "Add New Project" → import the GitHub repo → it auto-detects Next.js.

**Step 3: Add environment variables in Vercel**

In the Vercel project settings → Environment Variables, add:
- `GEMINI_API_KEY`
- `GROQ_API_KEY`

Apply to Production, Preview, and Development environments.

**Step 4: Deploy**

Trigger deploy (automatic on push, or click "Deploy" in dashboard). Once live, open the Vercel URL and repeat the manual verification checks from Task 5, Step 3 against the deployed site.

**Step 5: Commit any final tweaks**

If anything needed fixing after live testing, commit those fixes normally.

---

## Notes

- No database, no auth, no user accounts — matches "no registration required."
- Free-tier limits: Gemini free tier and Groq free tier both have rate limits; the fallback covers transient rate-limiting on Gemini specifically. If both are exhausted, users see the friendly error banner.
- YAGNI: no translation history, no multi-language support beyond en/he, no streaming responses — all deliberately excluded per the design doc.
