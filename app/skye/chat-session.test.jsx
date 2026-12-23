import { expect, test, mock } from "bun:test";
import { ChatSession } from "./chat-session";

function transport() {
  return {
    create: mock(async () => ({ id: "new" })),
    created: mock(() => {}),
    save: mock(async id => ({ id: id + "-message" })),
    reply: mock(async id => ({ id: id + "-reply", text: "reply to " + id })),
  };
}

const send = (session, io) => session.send(io, "gemini-3.5-flash-lite", "medium");

test("switching A → B → A keeps both turns live and accepts replies in reverse order", async () => {
  const a = new ChatSession("A");
  const b = new ChatSession("B");
  const io = transport();
  const first = Promise.withResolvers();
  io.reply.mockImplementationOnce(() => first.promise);
  a.update({ prompt: "first" });
  const pending = send(a, io);
  await Promise.resolve();
  b.update({ prompt: "second" });
  await send(b, io);
  expect(b.snapshot().messages.map(m => m.content)).toEqual(["second", "reply to B"]);
  expect(b.snapshot().status).toBe("idle");
  const read = mock(async () => []);
  await a.load(read);
  expect(read).not.toHaveBeenCalled();
  expect(a.snapshot().status).toBe("sending");
  first.resolve({ id: "first-reply", text: "reply to A" });
  await pending;
  expect(a.snapshot().messages.map(m => m.content)).toEqual(["first", "reply to A"]);
  expect(io.reply.mock.calls.map(args => args.slice(0, 2))).toEqual([["A", "A-message"], ["B", "B-message"]]);
});

test("rapid sends create one chat and do not reset another draft", async () => {
  const a = new ChatSession();
  const b = new ChatSession();
  const io = transport();
  a.update({ prompt: "create" });
  const pending = send(a, io);
  b.update({ prompt: "other draft" });
  await Promise.all([pending, send(a, io)]);
  expect(io.create).toHaveBeenCalledTimes(1);
  expect(io.save).toHaveBeenCalledTimes(1);
  expect(a.snapshot().id).toBe("new");
  expect(b.snapshot().prompt).toBe("other draft");
});

test("failed history blocks sending until retry completes", async () => {
  const chat = new ChatSession("A");
  const io = transport();
  chat.update({ prompt: "draft" });
  await chat.load(async () => { throw new Error(); });
  expect(chat.snapshot().status).toBe("failed");
  await send(chat, io);
  expect(io.save).not.toHaveBeenCalled();
  await chat.load(async () => []);
  expect(chat.snapshot().prompt).toBe("draft");
  expect(chat.snapshot().status).toBe("idle");
});

test("uploads block sending and a failed user save restores the whole draft", async () => {
  const chat = new ChatSession("A");
  const io = transport();
  chat.update({ prompt: "draft", pendingAttachments: [{ state: "uploading" }] });
  await send(chat, io);
  expect(io.save).not.toHaveBeenCalled();
  const file = { state: "done", uploadedPath: "path" };
  chat.update({ pendingAttachments: [file] });
  io.save.mockRejectedValueOnce(new Error());
  await send(chat, io);
  expect(chat.snapshot()).toMatchObject({ prompt: "draft", pendingAttachments: [file], messages: [], status: "idle" });
  expect(io.reply).not.toHaveBeenCalled();
});

test("an unsaved reply stays visible with a warning", async () => {
  const chat = new ChatSession("A");
  const io = transport();
  chat.update({ prompt: "question" });
  io.reply.mockResolvedValueOnce({ id: null, text: "answer" });
  await send(chat, io);
  expect(chat.snapshot().messages.at(-1).content).toBe("answer");
  expect(chat.snapshot().error).toContain("could not be saved");
});

test("clearing during creation prevents a late callback from reviving a chat", async () => {
  const chat = new ChatSession();
  const io = transport();
  chat.update({ prompt: "question" });
  const task = send(chat, io);
  chat.dispose();
  await task;
  expect(io.created).not.toHaveBeenCalled();
  expect(io.save).not.toHaveBeenCalled();
});

test("a lost reply refreshes saved history without rerunning tools", async () => {
  const chat = new ChatSession("A");
  const io = transport();
  chat.update({ prompt: "question" });
  io.reply.mockRejectedValueOnce(new Error("network"));
  await send(chat, io);
  expect(chat.snapshot().needsRefresh).toBe(true);
  expect(chat.snapshot().prompt).toBe("");
  await chat.load(async () => [
    { id: "q", role: "user", content: "question", attachments: [] },
    { id: "a", role: "assistant", content: "saved reply", attachments: [] },
  ]);
  expect(chat.snapshot().messages.at(-1).content).toBe("saved reply");
  expect(chat.snapshot().needsRefresh).toBe(false);
  expect(io.reply).toHaveBeenCalledTimes(1);
});

test("an older history response never replaces another chat's draft or messages", async () => {
  const a = new ChatSession("A");
  const b = new ChatSession("B");
  const history = Promise.withResolvers();
  const loading = a.load(() => history.promise);
  b.update({ prompt: "B draft", pendingAttachments: [{ id: "B file" }] });
  await b.load(async () => [{ id: "b", role: "user", content: "B", attachments: [] }]);
  history.resolve([{ id: "a", role: "user", content: "A", attachments: [] }]);
  await loading;
  expect(a.snapshot().messages[0].content).toBe("A");
  expect(b.snapshot().messages[0].content).toBe("B");
  expect(b.snapshot().prompt).toBe("B draft");
  expect(b.snapshot().pendingAttachments).toEqual([{ id: "B file" }]);
});
