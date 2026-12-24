import { expect, test } from 'bun:test';
import { AI_DAILY_REQUEST_LIMITS, runToolTurn } from './models.ts';

test('five parallel Flash Lite turns reserve personal usage once each and shared usage per call', async () => {
  const turns = await Promise.all(Array.from({ length: 5 }, async () => {
    const phases = [];
    let calls = 0;
    const reply = await runToolTurn(
      [],
      async () => ++calls <= 5
        ? { candidates: [{ content: { parts: [{ functionCall: { name: 'read' } }] } }] }
        : { text: 'done' },
      async phase => { phases.push(phase); },
      async toolName => ({ toolName, output: {} }),
      error => { throw error; },
    );
    expect(reply.text).toBe('done');
    expect(reply.success).toBe(true);
    expect(phases).toEqual(['initial', ...Array(5).fill('followup')]);
    return phases;
  }));
  const personal = turns.flat().filter(phase => phase === 'initial').length;
  expect(personal / AI_DAILY_REQUEST_LIMITS['gemini-3.5-flash-lite'].user).toBe(0.1);
  expect(turns.flat()).toHaveLength(30);
});

test('errors, blocked and empty responses do not count as successful answers', async () => {
  const tool = { candidates: [{ content: { parts: [{ functionCall: { name: 'read' } }] } }] };
  for (const responses of [
    [new Error('429')],
    [{ text: '  ' }],
    [{ promptFeedback: { blockReason: 'SAFETY' }, text: 'blocked' }],
    [{ candidates: [{ finishReason: 'SAFETY' }], text: 'partial' }],
    [tool, new Error('503')],
    [tool, { text: 'The tool failed' }],
    Array(6).fill(tool),
  ]) {
    const result = await runToolTurn([], async () => {
      const next = responses.shift();
      if (next instanceof Error) throw next;
      return next;
    }, async () => {}, async toolName => ({ toolName, output: { error: 'failed' } }), () => 'error');
    expect(result.success).toBe(false);
  }
});
