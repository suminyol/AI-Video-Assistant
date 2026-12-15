"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { FileAudio, Link2, Loader2, Upload, X } from "lucide-react";
import { api } from "@/lib/api";
import type { Language } from "@/lib/types";

const ACCEPT = ".mp3,.wav,.m4a,.aac,.ogg,.flac,.webm,.mp4,.mov,.mkv,.avi,audio/*,video/*";

type Mode = "url" | "file";

export function NewAnalysis() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("url");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [language, setLanguage] = useState<Language>("english");
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const ready = mode === "url" ? url.trim().length > 0 : file !== null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      const m = await api.create({
        language,
        url: mode === "url" ? url.trim() : undefined,
        file: mode === "file" ? file ?? undefined : undefined,
      });
      router.push(`/meetings/${m.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  function pick(f: File | undefined) {
    if (!f) return;
    setFile(f);
    setMode("file");
    setError(null);
  }

  return (
    <form
      onSubmit={submit}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        pick(e.dataTransfer.files?.[0]);
      }}
      className={`rounded-2xl border bg-panel p-4 transition-colors sm:p-5 ${
        dragging ? "border-amber" : "border-line"
      }`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Source" className="flex rounded-lg bg-ink p-1">
          <ModeTab active={mode === "url"} onClick={() => setMode("url")} icon={<Link2 size={15} />}>
            YouTube link
          </ModeTab>
          <ModeTab active={mode === "file"} onClick={() => setMode("file")} icon={<Upload size={15} />}>
            Upload a file
          </ModeTab>
        </div>

        <fieldset className="flex items-center gap-2 text-sm">
          <legend className="sr-only">Spoken language</legend>
          <span className="text-muted">Spoken in</span>
          <div className="flex rounded-lg border border-line p-0.5">
            {(["english", "hinglish"] as const).map((l) => (
              <label
                key={l}
                className={`cursor-pointer rounded-md px-3 py-1 capitalize transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-amber ${
                  language === l ? "bg-raised text-paper" : "text-muted hover:text-paper"
                }`}
                title={l === "english" ? "Transcribed locally with Whisper" : "Transcribed and translated to English with Sarvam AI"}
              >
                <input
                  type="radio"
                  name="language"
                  value={l}
                  checked={language === l}
                  onChange={() => setLanguage(l)}
                  className="sr-only"
                />
                {l}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        {mode === "url" ? (
          <label className="flex-1">
            <span className="sr-only">YouTube link</span>
            <input
              type="url"
              inputMode="url"
              autoComplete="off"
              placeholder="https://www.youtube.com/watch?v=…"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setError(null);
              }}
              className="h-12 w-full rounded-xl border border-line bg-ink px-4 text-[15px] text-paper placeholder:text-faint focus:border-amber focus:outline-none"
            />
          </label>
        ) : file ? (
          <div className="flex h-12 flex-1 items-center gap-3 rounded-xl border border-line bg-ink px-4">
            <FileAudio size={18} className="shrink-0 text-amber" />
            <span className="truncate">{file.name}</span>
            <span className="tabular shrink-0 text-sm text-faint">{(file.size / 1024 / 1024).toFixed(1)} MB</span>
            <button
              type="button"
              onClick={() => setFile(null)}
              className="ml-auto rounded p-1 text-muted hover:text-paper"
              aria-label="Remove file"
            >
              <X size={16} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            className="flex h-12 flex-1 items-center gap-3 rounded-xl border border-dashed border-line bg-ink px-4 text-left text-muted hover:border-muted hover:text-paper"
          >
            <Upload size={17} className="shrink-0" />
            Choose an audio or video file, or drop it here
          </button>
        )}
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => pick(e.target.files?.[0])}
        />

        <button
          type="submit"
          disabled={!ready || busy}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-amber px-6 font-semibold text-ink transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-raised disabled:text-faint"
        >
          {busy && <Loader2 size={17} className="animate-spin" />}
          {busy ? (mode === "file" ? "Uploading…" : "Starting…") : "Analyze recording"}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-rec">
          {error}
        </p>
      )}
    </form>
  );
}

function ModeTab({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`flex items-center gap-2 rounded-md px-3.5 py-1.5 text-sm transition-colors ${
        active ? "bg-raised text-paper" : "text-muted hover:text-paper"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}
