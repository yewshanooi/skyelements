import type { Content, GenerateContentConfig, GoogleGenAI } from '@google/genai';

type Request = { model: string; contents: Content[]; config: GenerateContentConfig };
type Rpc = (name: string, args: Record<string, unknown>) =>
  PromiseLike<{ data: unknown; error: unknown }>;

export class CapacityError extends Error {}

async function inputTokens(ai: GoogleGenAI, { model, contents, config }: Request) {
  // The Developer API's countTokens accepts contents. Allow separately for
  // instructions, declarations and framing, even on attachment-only turns.
  const overhead = 256 + Buffer.byteLength(JSON.stringify([config.systemInstruction, config.tools]));
  const media = contents.some(c => c.parts?.some(p => p.inlineData || p.fileData));
  if (!media) {
    const bytes = Buffer.byteLength(JSON.stringify(contents));
    if (bytes <= 16000) return overhead + bytes;
  }
  const { totalTokens } = await ai.models.countTokens({ model, contents });
  if (!totalTokens || totalTokens < 0 || !Number.isSafeInteger(totalTokens)) {
    throw new CapacityError('Could not check the input size. Please try again.');
  }
  return overhead + totalTokens;
}

function errorDetails(error: unknown) {
  if (!error || typeof error !== 'object') return {};
  const status = 'status' in error ? error.status : undefined;
  let details: { retryDelay?: string; fieldViolations?: { field?: string }[] }[] = [];
  try {
    const parsed = 'message' in error && JSON.parse(String(error.message))?.error?.details;
    if (Array.isArray(parsed)) details = parsed;
  } catch { /* SDK errors can also contain plain text. */ }
  const delay = details.find(d => d?.retryDelay)?.retryDelay;
  const seconds = typeof delay === 'string' && /^\d+(\.\d+)?s$/.test(delay) ? Number(delay.slice(0, -1)) : 0;
  const invalidFile = status === 400 && details.some(d => Array.isArray(d?.fieldViolations) &&
    d.fieldViolations.some(v => /contents\[\d+\]\.parts\[\d+\]\.inline(_d|D)ata\.data$/.test(v?.field ?? '')));
  return { status, invalidFile, retryMs: Math.ceil(seconds * 1000) };
}

// One instance per user prompt, shared by all its tool rounds.
export function createGeneration(ai: GoogleGenAI, rpc: Rpc, id: string, holdRetry: () => Promise<void>) {
  let waitBudget = 70_000;
  let retried = false;
  let rejectedInput = false;
  let firstCall = true;

  async function dispatch(event: string, tokens: number) {
    for (;;) {
      const { data, error } = await rpc('dispatch_ai_request', {
        p_id: id, p_event: event, p_tokens: tokens,
      });
      const result = data as { allowed?: boolean; reason?: string; wait_ms?: number } | null;
      if (!error && result?.allowed === true) return;
      if (result?.reason === 'oversized') {
        throw new CapacityError('This request exceeds the model’s input limit. Shorten the chat or remove attachments.');
      }
      if (result?.reason === 'global_limit') throw new CapacityError('The shared daily model limit has been reached.');
      if (error || result?.reason !== 'wait' || !Number.isSafeInteger(result.wait_ms) || !result.wait_ms || result.wait_ms < 0) {
        console.error('Could not check Gemini capacity', error);
        throw new CapacityError('Could not check model capacity. Please try again.');
      }
      const delay = result.wait_ms + 25 + Math.floor(Math.random() * 150);
      if (delay > waitBudget) throw new CapacityError('This model is busy. Please try again in a minute.');
      waitBudget -= delay;
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  async function record(event: string, tokens: number | undefined, cooldown = 0) {
    try {
      const { error } = await rpc('record_ai_response', {
        p_event: event, p_tokens: tokens ?? null, p_cooldown_ms: cooldown,
      });
      if (error) throw error;
      return true;
    } catch (error) {
      // The conservative reservation stays in place if reconciliation fails.
      console.error('Failed to reconcile Gemini usage', error);
      return false;
    }
  }

  async function generate(request: Request) {
    const tokens = await inputTokens(ai, request);
    for (;;) {
      const event = crypto.randomUUID();
      await dispatch(event, tokens);
      try {
        const response = await ai.models.generateContent(request);
        await record(event, response.usageMetadata?.promptTokenCount);
        const block = response.promptFeedback?.blockReason;
        if (firstCall && block && ['SAFETY', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'IMAGE_SAFETY'].includes(block)) {
          rejectedInput = true;
        }
        firstCall = false;
        return response;
      } catch (error) {
        const { status, invalidFile, retryMs } = errorDetails(error);
        if (firstCall && invalidFile) rejectedInput = true;
        if (status !== 429 && status !== 503) throw error;
        const cooldown = Math.min(2_147_483_647, Math.max(retryMs ?? 0, status === 429 ? 60_000 : 2_000));
        const recorded = await record(event, undefined, cooldown);
        // Don't spend more of a scarce daily quota on a provider quota denial.
        if (!recorded || status === 429 || retried || cooldown >= waitBudget) throw error;
        retried = true;
        await holdRetry();
      }
    }
  }

  return { generate, get rejectedInput() { return rejectedInput; } };
}
