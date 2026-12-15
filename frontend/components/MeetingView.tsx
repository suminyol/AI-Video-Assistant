"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Check, Copy, Download, FileAudio, Trash2, MonitorPlay } from "lucide-react";
import { api } from "@/lib/api";
import { countItems, formatDuration, slugify, sourceLabel, toMarkdown } from "@/lib/format";
import type { Meeting } from "@/lib/types";
import { ChatPanel } from "./ChatPanel";
import { Markdown } from "./Markdown";
import { TranscriptView } from "./TranscriptView";
import { Waveform } from "./Waveform";

type TabKey = "summary" | "action_items" | "key_decisions" | "open_questions" | "transcript";

export function MeetingView({ meeting }: { meeting: Meeting }) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("summary");
  const [copied, setCopied] = useState(false);

  const tabs: { key: TabKey; label: string; count?: number }[] = [
    { key: "summary", label: "Summary" },
    { key: "action_items", label: "Action items", count: countItems(meeting.action_items) },
    { key: "key_decisions", label: "Decisions", count: countItems(meeting.key_decisions) },
    { key: "open_questions", label: "Open questions", count: countItems(meeting.open_questions) },
    { key: "transcript", label: "Transcript" },
  ];

  const body = meeting[tab] ?? "";

  async function copy() {
    await navigator.clipboard.writeText(body);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  function download() {
    const blob = new Blob([toMarkdown(meeting)], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${slugify(meeting.title ?? "meeting")}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function remove() {
    if (!confirm("Delete this meeting? Its notes and chat history will be removed.")) return;
    try {
      await api.remove(meeting.id);
      router.push("/");
    } catch (e) {
      alert((e as Error).message);
    }
  }

  const meta = [
    formatDuration(meeting.duration_seconds),
    meeting.language === "hinglish" ? "Hinglish, translated" : "English",
    meeting.completed_at &&
      `Processed ${new Date(meeting.completed_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`,
  ].filter(Boolean) as string[];

  return (
    <div className="pt-8">
      <Link href="/" className="inline-flex items-center gap-1.5 rounded text-sm text-muted hover:text-paper">
        <ArrowLeft size={15} /> All meetings
      </Link>

      <header className="mt-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="max-w-[22ch] font-display text-[2rem] leading-[1.08] font-semibold tracking-[-0.03em] text-balance sm:text-[2.6rem]">
            {meeting.title ?? "Untitled meeting"}
          </h1>
          <div className="flex gap-2">
            <button
              onClick={download}
              className="flex items-center gap-2 rounded-lg border border-line px-3.5 py-2 text-sm hover:border-muted"
            >
              <Download size={15} /> Download notes
            </button>
            <button
              onClick={remove}
              className="rounded-lg border border-line p-2.5 text-muted hover:border-rec hover:text-rec"
              aria-label="Delete meeting"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted">
          {meeting.source_type === "youtube" ? (
            <a href={meeting.source} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-1.5 hover:text-paper">
              <MonitorPlay size={15} className="shrink-0" />
              <span className="truncate">{sourceLabel(meeting.source, "youtube")}</span>
            </a>
          ) : (
            <span className="flex min-w-0 items-center gap-1.5">
              <FileAudio size={15} className="shrink-0" />
              <span className="truncate">{meeting.source}</span>
            </span>
          )}
          {meta.map((m) => (
            <span key={m} className="tabular">
              {m}
            </span>
          ))}
        </div>

        <Waveform seed={meeting.id} bars={160} height={36} className="mt-7 max-sm:[&>.wave-bar:nth-child(odd)]:hidden" />
      </header>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <section>
          <div className="flex items-center justify-between gap-4 border-b border-line">
            <div role="tablist" aria-label="Meeting notes" className="-mb-px flex gap-1 overflow-x-auto">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  role="tab"
                  id={`tab-${t.key}`}
                  aria-selected={tab === t.key}
                  aria-controls="tab-panel"
                  onClick={() => setTab(t.key)}
                  className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm transition-colors ${
                    tab === t.key ? "border-amber text-paper" : "border-transparent text-muted hover:text-paper"
                  }`}
                >
                  {t.label}
                  {t.count !== undefined && t.count > 0 && (
                    <span
                      className={`tabular rounded-full px-1.5 text-[12px] ${
                        tab === t.key ? "bg-amber text-ink" : "bg-raised text-muted"
                      }`}
                    >
                      {t.count}
                    </span>
                  )}
                </button>
              ))}
            </div>
            {tab !== "transcript" && body && (
              <button
                onClick={copy}
                className="hidden shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-[13px] text-muted hover:text-paper sm:flex"
              >
                {copied ? <Check size={14} className="text-ok" /> : <Copy size={14} />}
                {copied ? "Copied" : "Copy"}
              </button>
            )}
          </div>

          <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="pt-6">
            {tab === "transcript" ? (
              <TranscriptView text={meeting.transcript ?? ""} />
            ) : body ? (
              <Markdown>{body}</Markdown>
            ) : (
              <p className="text-muted">Nothing came back for this section.</p>
            )}
          </div>
        </section>

        <aside className="h-[70vh] overflow-hidden rounded-2xl border border-line bg-panel lg:sticky lg:top-6 lg:h-[calc(100dvh-3rem)]">
          <ChatPanel meetingId={meeting.id} initial={meeting.chat ?? []} />
        </aside>
      </div>
    </div>
  );
}
