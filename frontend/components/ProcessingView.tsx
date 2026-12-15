"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, Check } from "lucide-react";
import { sourceLabel } from "@/lib/format";
import type { Meeting, Stage } from "@/lib/types";
import { Waveform } from "./Waveform";

const STAGES: { key: Stage; label: string }[] = [
  { key: "audio", label: "Prepare the audio" },
  { key: "transcribe", label: "Transcribe speech" },
  { key: "summary", label: "Write the title and summary" },
  { key: "insights", label: "Pull out actions, decisions and questions" },
  { key: "index", label: "Index the transcript for chat" },
];

function useElapsed(since: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function ProcessingView({ meeting }: { meeting: Meeting }) {
  const failed = meeting.status === "failed";
  const queued = meeting.status === "queued";
  const elapsed = useElapsed(meeting.created_at);
  const currentIndex = meeting.stage ? STAGES.findIndex((s) => s.key === meeting.stage) : queued ? -1 : 0;

  return (
    <div className="mx-auto max-w-3xl pt-14">
      <p className="flex items-center gap-2 text-sm text-muted">
        {failed ? (
          <span className="text-rec">Stopped</span>
        ) : (
          <>
            <span className="rec-dot h-2 w-2 rounded-full bg-rec" />
            <span className="text-paper">{queued ? "Queued" : "Processing"}</span>
            <span className="tabular text-faint">{elapsed}</span>
          </>
        )}
      </p>
      <h1 className="mt-3 font-display text-3xl leading-tight font-semibold tracking-[-0.025em] text-balance sm:text-4xl">
        {meeting.title ?? (failed ? "This recording couldn't be processed" : "Listening to your recording")}
      </h1>
      <p className="mt-2 truncate text-muted">{sourceLabel(meeting.source, meeting.source_type)}</p>

      <Waveform
        seed={meeting.id}
        bars={110}
        height={88}
        progress={Math.max(0.01, meeting.progress)}
        live={!failed}
        playhead={!failed}
        className="mt-10 max-sm:[&>.wave-bar:nth-child(odd)]:hidden"
        label={`${Math.round(meeting.progress * 100)}% done`}
      />
      <div className="mt-3 flex justify-between text-sm text-faint">
        <span>{meeting.stage_detail ?? (failed ? "" : "Starting up")}</span>
        <span className="tabular">{Math.round(meeting.progress * 100)}%</span>
      </div>

      {failed ? (
        <div role="alert" className="mt-10 rounded-xl border border-rec/40 bg-rec/10 p-5">
          <p className="flex items-center gap-2 font-medium text-paper">
            <AlertTriangle size={17} className="text-rec" /> What went wrong
          </p>
          <p className="mt-2 font-mono text-sm break-words text-muted">{meeting.error}</p>
          <p className="mt-4 text-sm text-muted">
            Check the terminal running <code className="text-paper">api.py</code> for the full traceback. Common causes:
            FFmpeg not on PATH, a private or age-restricted video, or a missing API key in <code className="text-paper">.env</code>.
          </p>
          <Link href="/" className="mt-5 inline-block rounded-lg bg-paper px-4 py-2 text-sm font-semibold text-ink">
            Try another recording
          </Link>
        </div>
      ) : (
        <ol className="mt-10 space-y-1">
          {STAGES.map((s, i) => {
            const done = i < currentIndex;
            const current = i === currentIndex;
            return (
              <li
                key={s.key}
                className={`flex items-center gap-4 rounded-lg px-3 py-2.5 ${current ? "bg-panel" : ""}`}
                aria-current={current ? "step" : undefined}
              >
                <span
                  className={`tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[13px] ${
                    done
                      ? "border-amber bg-amber text-ink"
                      : current
                        ? "border-amber text-amber"
                        : "border-line text-faint"
                  }`}
                >
                  {done ? <Check size={14} strokeWidth={3} /> : i + 1}
                </span>
                <span className={done ? "text-muted" : current ? "text-paper" : "text-faint"}>{s.label}</span>
              </li>
            );
          })}
        </ol>
      )}

      {!failed && meeting.transcript && (
        <section className="mt-12 border-t border-line pt-6">
          <h2 className="text-sm text-muted">Transcript so far</h2>
          <p className="mt-3 line-clamp-6 max-w-[72ch] text-paper/80">{meeting.transcript}</p>
        </section>
      )}

      {!failed && (
        <p className="mt-10 text-sm text-faint">
          Long recordings take a while, especially with Whisper on CPU. You can leave this page; it keeps going in the
          background and shows up under Your meetings.
        </p>
      )}
    </div>
  );
}
