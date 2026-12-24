import type { Content, GenerateContentResponse } from '@google/genai';

export const AI_DAILY_REQUEST_LIMITS = {
  'gemini-3.5-flash-lite': {
    label: 'Gemini 3.5 Flash Lite',
    user: 50,
  },
  'gemini-4-hydrogen': {
    label: 'Gemini 4 Hydrogen',
    user: 5,
  },
  'gemini-helium': {
    label: 'Gemini Helium',
    user: 5,
  },
} as const;

export type AiModelId = keyof typeof AI_DAILY_REQUEST_LIMITS;

export type AiDailyUsage = Partial<Record<AiModelId, {
  userCount: number;
  userLimit: number;
}>>;

export const AI_USAGE_UPDATED_EVENT = 'skye-usage-updated';

export type ThinkingEffort = 'low' | 'medium' | 'high';

export const DEFAULT_THINKING_EFFORT: ThinkingEffort = 'medium';

export const THINKING_EFFORT_PREFERENCE_KEY = 'notes-thinking-effort';

export function isThinkingEffort(value: unknown): value is ThinkingEffort {
  return value === 'low' || value === 'medium' || value === 'high';
}

export type ThinkingOption = {
  value: ThinkingEffort;
  label: string;
};

export type ModelDefinition = {
  id: AiModelId;
  label: string;
  icon: string;
  shortcut: string;
  thinking?: readonly ThinkingEffort[];
};

const GEMINI_THINKING_LEVELS: readonly ThinkingEffort[] = ['low', 'medium', 'high'];

export const MODELS: ModelDefinition[] = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash', icon: '/notes/google.svg', shortcut: 'Lite', thinking: GEMINI_THINKING_LEVELS },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', icon: '/notes/google.svg', shortcut: '', thinking: GEMINI_THINKING_LEVELS },
  { id: 'gemini-helium', label: 'Gemini Helium', icon: '/notes/google.svg', shortcut: '', thinking: GEMINI_THINKING_LEVELS },
];

export const ALLOWED_MODEL_IDS = new Set<string>(MODELS.map(m => m.id));

export function getModelDefinition(model: string): ModelDefinition | undefined {
  return MODELS.find(candidate => candidate.id === model);
}

/** Return only the thinking controls supported by the selected model. */
export function getThinkingOptions(model?: string): ThinkingOption[] {
  const levels = model ? getModelDefinition(model)?.thinking : GEMINI_THINKING_LEVELS;
  if (!levels) return [];

  return levels.map(value => ({
    value,
    label: value[0].toUpperCase() + value.slice(1),
  }));
}

/** Normalize untrusted client input before it reaches the model API. */
export function normalizeThinkingEffort(model: string, effort: unknown): ThinkingEffort {
  const levels = getModelDefinition(model)?.thinking;
  if (!levels || !isThinkingEffort(effort)) return DEFAULT_THINKING_EFFORT;

  return levels.includes(effort) ? effort : DEFAULT_THINKING_EFFORT;
}

// Settings and daily insights share the same Pacific calendar boundary.
const PACIFIC_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

export function getPacificCalendarDate(date = new Date()): string {
  const parts = PACIFIC_DATE_FORMATTER.formatToParts(date)
  const part = (type: string) => parts.find((value) => value.type === type)?.value ?? ""
  return `${part("year")}-${part("month")}-${part("day")}`
}

export function getNextPacificMidnight(from: Date): number {
  const today = getPacificCalendarDate(from)
  let lower = from.getTime()
  let upper = lower + 36 * 60 * 60 * 1000

  while (getPacificCalendarDate(new Date(upper)) === today) {
    upper += 12 * 60 * 60 * 1000
  }

  while (upper - lower > 1) {
    const middle = Math.floor((lower + upper) / 2)
    if (getPacificCalendarDate(new Date(middle)) === today) lower = middle
    else upper = middle
  }

  return upper
}

export type AiRole = 'user' | 'assistant';

export interface AiChat {
  id: string;
  title: string;
  is_pinned: boolean;
  updated_at: string;
}

export interface AiMessageWithAttachments {
  id: string;
  role: AiRole;
  content: string;
  toolResults?: ToolSummary[];
  attachments: {
    fileUrl: string | null;
    fileName: string;
    fileMimeType: string;
  }[];
}

export interface AiChatMessage {
  role: AiRole;
  content: string;
}

export interface AiAttachmentRef {
  storagePath: string;
  mimeType: string;
  fileName: string;
}

export interface AiFileAttachment {
  base64: string;
  mimeType: string;
  fileName: string;
}

export interface AiToolResult {
  toolName: string;
  output: unknown;
  card?: {
    type: 'notes_list' | 'note_created' | 'sale_created';
    title: string;
    data: unknown;
  };
}

type ModelReply = Pick<GenerateContentResponse, "text" | "candidates" | "promptFeedback">;

export function hasUsableResponse(response: ModelReply) {
  const reason = response.candidates?.[0]?.finishReason;
  return !response.promptFeedback?.blockReason &&
    (!reason || reason === 'STOP' || reason === 'MAX_TOKENS');
}
type RunTool = (name: string, args: Record<string, unknown>) => Promise<AiToolResult>;

export function toolFailed(result: AiToolResult) {
  const output = result.output;
  return !!output && typeof output === "object" &&
    ("error" in output || ("success" in output && output.success === false));
}

export type ToolSummary = Pick<AiToolResult, 'toolName' | 'card'> & { failed: boolean };

// Keep raw tool output in the server-side conversation. Only cards and
// status markers are rendered in a reply or a restored chat.
export function summarizeTools(results?: AiToolResult[] | null): ToolSummary[] | undefined {
  if (!Array.isArray(results) || !results.length) return;
  return results.map(result => {
    const { card } = result;
    const data = card?.type === 'notes_list' && Array.isArray(card.data)
      ? card.data.slice(0, 5).map(note => ({ id: note.id, title: note.title, updated_at: note.updated_at }))
      : undefined;
    return {
      toolName: result.toolName || ('name' in result && typeof result.name === 'string' ? result.name : ''),
      failed: toolFailed(result),
      card: card && { type: card.type, title: card.title, data },
    };
  });
}

function incomplete(reason: string, toolResults: AiToolResult[]) {
  const confirmations = toolResults.flatMap(({ output }) =>
    output && typeof output === "object" && "success" in output && output.success === true &&
    "message" in output && typeof output.message === "string" ? [output.message] : []
  );
  const text = confirmations.length
    ? `${confirmations.join("\n\n")}\n\n${reason}\n\nCheck the completed actions above before repeating the request.`
    : reason;
  return { text, toolResults, success: false };
}

export async function runToolTurn(
  contents: Content[],
  generate: () => Promise<ModelReply>,
  reserve: (phase: 'initial' | 'followup') => Promise<void>,
  execute: RunTool,
  explainError: (error: unknown) => string,
) {
  const results: AiToolResult[] = [];
  const callsById = new Map<string, AiToolResult>();
  const completedWrites = new Map<string, AiToolResult>();
  try {
    await reserve('initial');
    for (let round = 0; ; round++) {
      const response = await generate();
      if (!hasUsableResponse(response)) {
        return incomplete("Skye couldn't complete this response.", results);
      }
      const parts = response.candidates?.[0]?.content?.parts ?? [];
      const calls = parts.flatMap(({ functionCall: call }) =>
        call?.name ? [{ ...call, name: call.name }] : []
      );
      if (!calls.length) {
        const text = response.text?.trim();
        return text ? { text, toolResults: results, success: !results.some(toolFailed) }
          : incomplete("Skye received no final answer from the model.", results);
      }
      // Keep every executed tool within the persisted tool_calls limit.
      if (round >= 5 || results.length + calls.length > 20) {
        return incomplete("Skye reached the tool limit. Some steps are unfinished.", results);
      }
      // A follow-up must be affordable before any writes occur. Execute in
      // order so a sale can use an option created earlier in the same batch.
      await reserve('followup');
      const responses = [];
      const batchWrites = new Map<string, AiToolResult>();
      for (const call of calls) {
        const args = call.args ?? {};
        const id = call.id && JSON.stringify([call.name, call.id]);
        // Some model responses omit IDs. Only reuse successful identical
        // writes from earlier rounds, never reads or failed attempts.
        const write = call.name.startsWith("ai_create_") || call.name === "ai_update_note";
        const key = write && !id ? JSON.stringify([call.name, Object.keys(args).sort().map(k => [k, args[k]])]) : null;
        let result = id ? callsById.get(id) : key ? completedWrites.get(key) : undefined;
        if (!result) {
          result = await execute(call.name, args);
          if (id) callsById.set(id, result);
          if (key && !toolFailed(result)) batchWrites.set(key, result);
          results.push(result);
        }
        responses.push({
          functionResponse: {
            ...(call.id ? { id: call.id } : {}),
            name: call.name,
            response: result.output,
          },
        });
      }
      batchWrites.forEach((value, key) => completedWrites.set(key, value));
      contents.push({ role: "model", parts }, { role: "user", parts: responses } as Content);
    }
  } catch (error) {
    return incomplete(explainError(error), results);
  }
}
