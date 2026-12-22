import { z } from 'zod';
import { env } from '../config/env.js';
import { query } from '../config/db.js';
import { ok } from '../utils/response.js';
import { rowToApi } from '../utils/caseConvert.js';

const schema = z.object({
  prompt: z.string().min(1).max(2000),
  messages: z.array(z.object({ role: z.string(), content: z.string() })).optional().default([]),
  context: z.object({}).passthrough().optional().default({}),
});

async function fetchVerifiedFares(prompt) {
  try {
    const rows = await query("SELECT * FROM fares WHERE status='PUBLISHED' AND verification_status='VERIFIED' AND deleted_at IS NULL LIMIT 20");
    return rows.map(rowToApi);
  } catch {
    return [];
  }
}

export async function chat(req, res, next) {
  try {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, error: 'Validation failed', details: parsed.error.flatten() });
    const { prompt, messages, context } = parsed.data;

    const fares = await fetchVerifiedFares(prompt);

    if (!env.ai.apiKey) {
      // No provider configured: return a safe, non-hallucinated reply
      return ok(res, {
        reply: 'AI provider is not configured on the server. Please set AI_API_KEY in backend/.env. I can still help with verified fares from the database.',
        sources: [],
        verifiedFares: fares.slice(0, 5),
      });
    }

    const systemPrompt = `You are TRANSPRICE AI, a transport pricing assistant for Rwanda. You must only use verified data provided. Never invent official fares, routes, or government announcements. If no verified data exists, say so. Verified fares available: ${JSON.stringify(fares.slice(0, 10))}.`;

    const openaiMessages = [
      { role: 'system', content: systemPrompt },
      ...messages.slice(-10).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })),
      { role: 'user', content: prompt },
    ];

    const response = await fetch(`${env.ai.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.ai.apiKey}`,
      },
      body: JSON.stringify({ model: env.ai.model, messages: openaiMessages, temperature: 0.3, max_tokens: 600 }),
    });

    if (!response.ok) {
      const text = await response.text();
      return res.status(502).json({ success: false, error: 'AI provider error', details: text.slice(0, 200) });
    }
    const data = await response.json();
    const reply = data?.choices?.[0]?.message?.content || 'No response from the assistant.';
    return ok(res, { reply, text: reply, message: reply, sources: [] });
  } catch (e) { next(e); }
}