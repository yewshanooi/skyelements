import type {
  AiAttachmentRef,
  AiChat,
  AiMessageWithAttachments,
  AiToolResult,
  ThinkingEffort,
} from "@/lib/ai/models";
import { pickSpinnerVerb } from "./spinner-verbs";

export type PendingAttachment = {
  id: string;
  file: File;
  fileName: string;
  mimeType: string;
  previewUrl: string | null;
  state: "uploading" | "done" | "error";
  uploadedPath?: string;
  errorMessage?: string;
};

type DisplayAttachment = {
  fileUrl: string | null;
  fileName: string;
  fileMimeType: string;
};

export type DisplayMessage = {
  id: string;
  unsavedFor?: string;
  role: 'user' | 'assistant';
  content: string;
  toolResults?: AiToolResult[];
  attachments: DisplayAttachment[];
};

type ChatState = {
  id: string | null;
  messages: DisplayMessage[];
  prompt: string;
  pendingAttachments: PendingAttachment[];
  error: string | null;
  attachmentError: string | null;
  needsRefresh: boolean;
  spinnerVerb: string;
  status: "idle" | "loading" | "failed" | "sending";
};

type ChatIO = {
  create(title: string, model: string): Promise<AiChat>;
  created(chat: AiChat): void;
  save(id: string, prompt: string, files: AiAttachmentRef[]): Promise<{ id: string }>;
  reply(chatId: string, messageId: string, model: string, effort: ThinkingEffort):
    Promise<{ id: string | null; text: string; toolResults?: AiToolResult[] }>;
};

// The same session owns a turn from optimistic display through persistence,
// even when its draft is assigned a database ID while another chat is open.
export class ChatSession {
  private state: ChatState;
  private listeners = new Set<() => void>();
  private disposed = false;

  constructor(id: string | null = null) {
    this.state = {
      id, messages: [], prompt: "", pendingAttachments: [], error: null,
      attachmentError: null, needsRefresh: false, status: "idle", spinnerVerb: "",
    };
  }

  snapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  update(patch: Partial<ChatState>) {
    if (this.disposed) return;
    this.state = { ...this.state, ...patch };
    this.listeners.forEach(listener => listener());
  }

  dispose() {
    this.disposed = true;
    this.releasePreviews();
    this.state = { ...this.state, messages: [], pendingAttachments: [] };
  }

  releasePreviews() {
    for (const file of this.state.pendingAttachments) {
      if (file.previewUrl) URL.revokeObjectURL(file.previewUrl);
    }
    this.releaseMessagePreviews();
  }

  private releaseMessagePreviews() {
    for (const message of this.state.messages) {
      for (const file of message.attachments) {
        if (file.fileUrl?.startsWith("blob:")) URL.revokeObjectURL(file.fileUrl);
      }
    }
  }

  async load(read: (id: string) => Promise<AiMessageWithAttachments[]>) {
    const { id, status } = this.state;
    if (!id || status === "sending" || status === "loading" || this.disposed) return;
    this.update({ status: "loading", error: null });
    try {
      const rows = await read(id);
      const messages: DisplayMessage[] = rows.map(m => ({
        id: m.id, role: m.role, content: m.content, toolResults: m.tool_calls ?? undefined,
        attachments: m.attachments.map(a => ({
          fileUrl: a.signedFileUrl || a.file_url,
          fileName: a.file_name, fileMimeType: a.file_mime_type,
        })),
      }));
      // A later successful turn must not erase an earlier unsaved answer.
      for (const local of this.state.messages) {
        if (!local.unsavedFor) continue;
        const index = messages.findIndex(m => m.id === local.unsavedFor);
        if (index < 0 || messages[index + 1]?.role === "assistant") continue;
        messages.splice(index + 1, 0, local);
      }
      this.releaseMessagePreviews();
      this.update({ messages, status: "idle", needsRefresh: false });
    } catch {
      this.update({ status: "failed" });
    }
  }

  async send(io: ChatIO, model: string, effort: ThinkingEffort) {
    const { prompt, pendingAttachments: files, messages, status } = this.state;
    const text = prompt.trim();
    if (this.disposed || status !== "idle" || this.state.needsRefresh || (!text && !files.length)) return;
    if (files.some(f => f.state !== "done" || !f.uploadedPath)) {
      this.update({ attachmentError: "Wait for uploads to finish and remove any failed files." });
      return;
    }
    const userMessage: DisplayMessage = {
      id: crypto.randomUUID(), role: "user", content: text,
      attachments: files.map(f => ({ fileUrl: f.previewUrl, fileName: f.fileName, fileMimeType: f.mimeType })),
    };
    this.update({
      status: "sending", messages: [...messages, userMessage],
      spinnerVerb: pickSpinnerVerb(text, messages),
      prompt: "", pendingAttachments: [], error: null, attachmentError: null,
    });
    let saved = false;
    try {
      let id = this.state.id;
      if (!id) {
        const chat = await io.create(text.slice(0, 36) || "New chat", model);
        if (this.disposed) return;
        id = chat.id;
        this.update({ id });
        io.created(chat);
      }
      const message = await io.save(id, text, files.map(f => ({
        storagePath: f.uploadedPath!, fileName: f.fileName, mimeType: f.mimeType,
      })));
      saved = true;
      if (this.disposed) return;
      const persisted = { ...userMessage, id: message.id };
      const reply = await io.reply(id, message.id, model, effort);
      this.update({
        messages: [...messages, persisted, {
          id: reply.id ?? crypto.randomUUID(), role: "assistant", content: reply.text,
          unsavedFor: reply.id ? undefined : message.id,
          toolResults: reply.toolResults, attachments: [],
        }],
      });
    } catch {
      this.update(saved
        ? { error: "Your message was saved, but the reply could not be confirmed. Refresh before resending.", needsRefresh: true }
        : { messages, prompt, pendingAttachments: files, error: "Could not send your message. Your draft was restored." });
    } finally {
      this.update({ status: "idle" });
    }
  }
}
