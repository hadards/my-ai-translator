'use client';

import { useState, useMemo } from 'react';
import { detectLanguage } from '@/lib/detectLanguage';

function directionFor(text: string): 'rtl' | 'ltr' {
  return detectLanguage(text) === 'he' ? 'rtl' : 'ltr';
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
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setError('Could not copy to clipboard, please copy manually.');
    }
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
          disabled={loading}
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
