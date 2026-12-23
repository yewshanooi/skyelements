import type { Content, GenerateContentResponse } from "@google/genai";
import type { AiToolResult } from "./types";

type ModelReply = Pick<GenerateContentResponse, "text" | "candidates">;
type RunTool = (name: string, args: Record<string, unknown>) => Promise<AiToolResult>;

export function toolFailed(result: AiToolResult) {
  const output = result.output;
  return !!output && typeof output === "object" &&
    ("error" in output || ("success" in output && output.success === false));
}

function incomplete(reason: string, toolResults: AiToolResult[]) {
  const confirmations = toolResults.flatMap(({ output }) =>
    output && typeof output === "object" && "success" in output && output.success === true &&
    "message" in output && typeof output.message === "string" ? [output.message] : []
  );
  const text = confirmations.length
    ? `${confirmations.join("\n\n")}\n\n${reason}\n\nCheck the completed actions above before repeating the request.`
    : reason;
  return { text, toolResults };
}

export async function runToolTurn(
  contents: Content[],
  generate: () => Promise<ModelReply>,
  reserve: () => Promise<void>,
  execute: RunTool,
  explainError: (error: unknown) => string,
) {
  const results: AiToolResult[] = [];
  const callsById = new Map<string, AiToolResult>();
  const completedWrites = new Map<string, AiToolResult>();
  try {
    await reserve();
    for (let round = 0; ; round++) {
      const response = await generate();
      const parts = response.candidates?.[0]?.content?.parts ?? [];
      const calls = parts.flatMap(({ functionCall: call }) =>
        call?.name ? [{ ...call, name: call.name }] : []
      );
      if (!calls.length) {
        const text = response.text?.trim();
        return text ? { text, toolResults: results }
          : incomplete("Skye received no final answer from the model.", results);
      }
      // Keep every executed tool within the persisted tool_calls limit.
      if (round >= 5 || results.length + calls.length > 20) {
        return incomplete("Skye reached the tool limit. Some steps are unfinished.", results);
      }
      // A follow-up must be affordable before any writes occur. Execute in
      // order so a sale can use an option created earlier in the same batch.
      await reserve();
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
