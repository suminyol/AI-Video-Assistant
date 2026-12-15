"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, RotateCcw, Square } from "lucide-react";
import { api } from "@/lib/api";
import type { ChatMessage } from "@/lib/types";
import { Markdown } from "./Markdown";

const SUGGESTIONS = [
  "What were the main decisions?",
  "Who is responsible for the follow-ups?",
  "Were any deadlines mentioned?",
  "What topics were left unresolved?",
];

export function ChatPanel({ meetingId, initial }: { meetingId: string; initial: ChatMessage[] }) {
  const [messages, setMessages] = useState<ChatMessage[]>(initial);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || streaming) return;
    setInput("");
    setStreaming(true);
    setMessages((m) => [...m, { role: "user", content: question }, { role: "assistant", content: "" }]);

    const controller = new AbortController();
    abortRef.current = controller;
    const setLast = (content: string) =>
      setMessages((m) => [...m.slice(0, -1), { role: "assistant", content }]);

    try {
      await api.ask(meetingId, question, setLast, controller.signal);
    } catch (e) {
      if ((e as Error).name !== "AbortError") setLast(`**Couldn't get an answer.** ${(e as Error).message}`);
    } finally {
      setStreaming(false);
      abortRef.current = null;
      inputRef.current?.focus();
    }
  }

  async function clear() {
    if (!confirm("Clear this conversation?")) return;
    await api.clearChat(meetingId).catch(() => {});
    setMessages([]);
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <div>
          <h2 className="font-display text-lg font-semibold">Ask this meeting</h2>
          <p className="text-[13px] text-faint">Answers come only from the transcript.</p>
        </div>
        {messages.length > 0 && !streaming && (
          <button
            onClick={clear}
            className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] text-muted hover:text-paper"
          >
            <RotateCcw size={13} /> Clear
          </button>
        )}
      </div>

      <div ref={scrollRef} className="flex-1 space-y-5 overflow-y-auto px-5 py-5" aria-live="polite">
        {messages.length === 0 && (
          <div>
            <p className="text-sm text-muted">Try one of these, or ask your own:</p>
            <div className="mt-3 flex flex-col items-start gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="rounded-lg border border-line px-3 py-2 text-left text-sm text-paper hover:border-amber"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="flex justify-end">
              <p className="max-w-[85%] rounded-2xl rounded-br-md bg-raised px-4 py-2.5 text-[14.5px] whitespace-pre-wrap">
                {m.content}
              </p>
            </div>
          ) : (
            <div key={i} className="border-l-2 border-amber/70 pl-4">
              {m.content ? (
                <div className={streaming && i === messages.length - 1 ? "stream-caret" : ""}>
                  <Markdown chat>{m.content}</Markdown>
                </div>
              ) : (
                <p className="text-sm text-faint">Searching the transcript…</p>
              )}
            </div>
          ),
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="border-t border-line p-3"
      >
        <div className="flex items-end gap-2 rounded-xl border border-line bg-ink p-2 focus-within:border-amber">
          <label htmlFor="chat-input" className="sr-only">
            Your question
          </label>
          <textarea
            id="chat-input"
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            placeholder="Ask about anything that was said…"
            className="max-h-32 min-h-[36px] flex-1 resize-none bg-transparent px-2 py-1.5 text-[14.5px] placeholder:text-faint focus:outline-none"
          />
          {streaming ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-raised text-paper"
              aria-label="Stop answering"
            >
              <Square size={14} fill="currentColor" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber text-ink disabled:opacity-30"
              aria-label="Send question"
            >
              <ArrowUp size={18} strokeWidth={2.5} />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
