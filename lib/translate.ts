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
      throw new Error('Translation service is temporarily unavailable, please try again', {
        cause: { geminiError, groqError },
      });
    }
  }
}
