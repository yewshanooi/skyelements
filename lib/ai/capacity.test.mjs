import { expect, test } from 'bun:test';
import { createGeneration } from './capacity.ts';

const request = {
  model: 'gemini-3.5-flash-lite',
  contents: [{ role: 'user', parts: [{ text: 'Hello' }] }],
  config: { systemInstruction: 'Answer briefly.' },
};

function setup(replies, admissions = []) {
  const events = [];
  const generation = createGeneration({
    models: {
      countTokens: async () => { events.push(['count']); return { totalTokens: 42000 }; },
      generateContent: async () => {
        events.push(['send']);
        const reply = replies.shift();
        if (reply instanceof Error) throw reply;
        return reply;
      },
    },
  }, async (name, args) => {
    events.push([name, args]);
    return { data: name === 'dispatch_ai_request' ? admissions.shift() ?? { allowed: true } : null };
  }, 'turn', async () => { events.push(['hold']); });
  return { events, generation };
}

const ok = { text: 'Hi', usageMetadata: { promptTokenCount: 12 } };
const failure = (status, details = []) => Object.assign(new Error(JSON.stringify({ error: { details } })), { status });

test('waits before sending, then reconciles the same reservation with actual tokens', async () => {
  const { events, generation } = setup([ok], [{ reason: 'wait', wait_ms: 1 }]);
  await generation.generate(request);
  expect(events.map(([name]) => name)).toEqual(['dispatch_ai_request', 'dispatch_ai_request', 'send', 'record_ai_response']);
  expect(events[3][1].p_event).toBe(events[0][1].p_event);
  expect(events[3][1].p_tokens).toBe(12);
});

test('attachment token count includes overhead and oversized prompts are never sent', async () => {
  const { events, generation } = setup([], [{ reason: 'oversized' }]);
  await expect(generation.generate({ ...request, contents: [{ parts: [{ inlineData: {} }] }] })).rejects.toThrow('input limit');
  expect(events[0][0]).toBe('count');
  expect(events[1][1].p_tokens).toBeGreaterThan(42000);
  expect(events).toHaveLength(2);
});

test('503 permits only one retry with its own daily and minute reservations', async () => {
  const { generation, events } = setup([failure(503), failure(503)]);
  await expect(generation.generate(request)).rejects.toHaveProperty('status', 503);
  expect(events.map(([name]) => name)).toEqual([
    'dispatch_ai_request', 'send', 'record_ai_response', 'hold',
    'dispatch_ai_request', 'send', 'record_ai_response',
  ]);
  expect(events[0][1].p_event).not.toBe(events[4][1].p_event);
  expect(generation.rejectedInput).toBe(false);
});

test('429 shares the provider cooldown and does not retry', async () => {
  const { generation, events } = setup([failure(429, [{ retryDelay: '85s' }])]);
  await expect(generation.generate(request)).rejects.toHaveProperty('status', 429);
  expect(events[2][1].p_cooldown_ms).toBe(85000);
  expect(events).toHaveLength(3);
  expect(generation.rejectedInput).toBe(false);
});

test('a long cooldown does not dispatch or consume a personal request', async () => {
  const { generation, events } = setup([], [{ reason: 'wait', wait_ms: 90000 }]);
  await expect(generation.generate(request)).rejects.toThrow('busy');
  expect(events.map(([name]) => name)).toEqual(['dispatch_ai_request']);
  expect(generation.rejectedInput).toBe(false);
});

test('distinguishes blocked user input from service, configuration and follow-up failures', async () => {
  const blocked = { promptFeedback: { blockReason: 'SAFETY' } };
  const initial = setup([blocked]).generation;
  await initial.generate(request);
  expect(initial.rejectedInput).toBe(true);
  const followup = setup([ok, blocked]).generation;
  await followup.generate(request);
  await followup.generate(request);
  expect(followup.rejectedInput).toBe(false);
  for (const [error, charge] of [
    [failure(400), false], [failure(500), false],
    [failure(400, [{ fieldViolations: [{ field: 'contents[0].parts[1].inline_data.data' }] }]), true],
  ]) {
    const { generation } = setup([error]);
    await expect(generation.generate(request)).rejects.toBe(error);
    expect(generation.rejectedInput).toBe(charge);
  }
});
