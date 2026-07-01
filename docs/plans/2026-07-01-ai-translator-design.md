# AI Translator (English ⇄ Hebrew) — Design

Date: 2026-07-01

## Goal

A publicly accessible web app (no user registration) where a user types text and
gets it translated between English and Hebrew, using free AI models. Translation
must handle idioms/phrases naturally rather than literally.

## Architecture

- **Framework**: Next.js (App Router), deployed on Vercel.
- **Frontend**: single-page client component — textarea input, Translate button,
  result box, copy button, swap button.
- **Backend**: one serverless API route `/api/translate` that:
  1. Detects language via Hebrew Unicode range check (`֐-׿`) — no API
     call needed for detection.
  2. Calls Google Gemini (free tier) with an idiom-aware translation prompt.
  3. On failure (rate limit, error, timeout), automatically falls back to Groq
     (Llama model, OpenAI-compatible API).
- **API keys**: `GEMINI_API_KEY` and `GROQ_API_KEY` stored as Vercel environment
  variables, never exposed client-side. Users still need no registration/login —
  only the developer holds the free-tier keys.

## Translation logic

- Primary provider: Gemini (`gemini-2.0-flash` or similar free-tier model) via
  `@google/generative-ai` SDK.
- Fallback provider: Groq (Llama 3.1/3.3) via OpenAI-compatible API, triggered
  automatically when Gemini call fails.
- Prompt instructs the model to translate naturally and preserve meaning/tone,
  translating idioms/proverbs/figurative expressions to the equivalent
  expression in the target language rather than literally, and to return only
  the translation with no extra commentary.

## UI / UX

- Clean minimal style: centered card (max-width ~600px), light background,
  subtle shadow, rounded corners, single accent color.
- Title: "English ⇄ Hebrew Translator".
- Input textarea: placeholder "Type text in English or Hebrew...". Direction
  (`dir="rtl"`/`"ltr"`) auto-adjusts live based on detected script.
- Translate button: disabled when input is empty or while a request is in
  flight; shows spinner + "Translating..." while loading.
- Output box: read-only, direction auto-adjusts based on the translated
  result's language.
- Copy button: copies output to clipboard, shows brief "Copied!" confirmation.
- Swap button: moves output text into the input box and clears the output, so
  the user can continue iterating.
- Error banner: shown above the button if both providers fail
  ("Translation service is temporarily unavailable, please try again").

## File structure

```
my-ai-translator/
├── app/
│   ├── page.tsx          # main UI (client component)
│   ├── layout.tsx        # root layout, metadata
│   ├── globals.css       # base styles
│   └── api/
│       └── translate/
│           └── route.ts  # POST handler: detect lang → Gemini → fallback Groq
├── lib/
│   └── translate.ts      # provider calls + prompt template + fallback logic
├── .env.local            # GEMINI_API_KEY, GROQ_API_KEY (gitignored)
├── package.json
└── README.md
```

## Error handling

- Both providers fail → inline error banner, no crash.
- Empty input → Translate button disabled client-side.
- Network/timeout errors surfaced as the same generic error banner.

## Testing plan (manual)

- Plain sentence, English → Hebrew.
- Plain sentence, Hebrew → English.
- English idiom (e.g., "break a leg", "it's raining cats and dogs") — verify
  natural (non-literal) translation.
- Hebrew idiom — verify natural (non-literal) translation.
- Empty input — button stays disabled.
- Very long text — still translates, no truncation issues.
- Simulated Gemini failure (e.g., temporarily bad API key) — confirm Groq
  fallback fires and translation still succeeds.
