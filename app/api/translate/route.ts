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

  const rawText = body.text;
  const text = typeof rawText === 'string' ? rawText.trim() : '';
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
    console.error('[api/translate] Translation failed:', err);
    return NextResponse.json(
      { error: 'Translation service is temporarily unavailable, please try again' },
      { status: 502 }
    );
  }
}
