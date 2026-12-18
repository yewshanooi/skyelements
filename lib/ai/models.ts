export const AI_DAILY_REQUEST_LIMITS = {
  'gemini-3.5-flash-lite': {
    label: 'Gemini 3.5 Flash Lite',
    user: 50,
  },
  'gemini-3.8-flash': {
    label: 'Gemini 3.8 Flash',
    user: 5,
  },
  'gemini-4-hydrogen': {
    label: 'Gemini 4 Hydrogen',
    user: 5,
  },
} as const;

export type AiModelId = keyof typeof AI_DAILY_REQUEST_LIMITS;

export type AiDailyUsage = Partial<Record<AiModelId, {
  userCount: number;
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
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash', icon: '/notes/google.svg', shortcut: '', thinking: GEMINI_THINKING_LEVELS },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', icon: '/notes/google.svg', shortcut: '', thinking: GEMINI_THINKING_LEVELS },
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
