import { getAiMessages, replyToAiMessage } from "@/lib/ai/actions";
import { isValidUuid } from "@/lib/ai/context";
import { ALLOWED_MODEL_IDS, isThinkingEffort } from "@/lib/ai/models";

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("chatId");
  if (!id || !isValidUuid(id)) return new Response(null, { status: 400 });
  try {
    return Response.json(await getAiMessages(id), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Failed to load Skye history", error);
    return new Response(null, { status: 500 });
  }
}

export async function POST(request: Request) {
  // Require a same-origin JSON request for model calls that can run tools.
  const site = request.headers.get("sec-fetch-site");
  const sameOrigin = site ? site === "same-origin" : request.headers.get("origin") === new URL(request.url).origin;
  if (!sameOrigin ||
      request.headers.get("content-type") !== "application/json") {
    return new Response(null, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  if (typeof body?.chatId !== "string" || !isValidUuid(body.chatId) ||
      typeof body.messageId !== "string" || !isValidUuid(body.messageId) ||
      !ALLOWED_MODEL_IDS.has(body.model) || !isThinkingEffort(body.effort)) {
    return new Response(null, { status: 400 });
  }
  try {
    const result = await replyToAiMessage(body.chatId, body.messageId, body.model, body.effort, body.timeZone);
    if (!result) return new Response(null, { status: 409 });
    return Response.json(result);
  } catch (error) {
    console.error("Skye reply failed", error);
    return new Response(null, { status: 500 });
  }
}
