"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Search } from "lucide-react";
import { toParagraphs } from "@/lib/format";

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function TranscriptView({ text }: { text: string }) {
  const [query, setQuery] = useState("");
  const [current, setCurrent] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const paragraphs = useMemo(() => toParagraphs(text), [text]);
  const words = useMemo(() => text.split(/\s+/).filter(Boolean).length, [text]);

  const q = query.trim();
  const regex = useMemo(() => (q.length >= 2 ? new RegExp(`(${escapeRegExp(q)})`, "gi") : null), [q]);

  let hitIndex = 0;
  const rendered = paragraphs.map((p, i) => {
    if (!regex) return <p key={i}>{p}</p>;
    const parts = p.split(regex);
    return (
      <p key={i}>
        {parts.map((part, j) => {
          if (j % 2 === 0) return part;
          const idx = hitIndex++;
          return (
            <mark key={j} data-hit={idx} className={`hit ${idx === current ? "is-current" : ""}`}>
              {part}
            </mark>
          );
        })}
      </p>
    );
  });
  const total = hitIndex;

  useEffect(() => setCurrent(0), [q]);
  useEffect(() => {
    if (!total) return;
    containerRef.current
      ?.querySelector(`[data-hit="${current}"]`)
      ?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [current, total, q]);

  const step = (d: number) => total && setCurrent((c) => (c + d + total) % total);

  return (
    <div>
      <div className="sticky top-0 z-10 -mx-1 flex flex-wrap items-center gap-3 bg-ink/95 px-1 py-3 backdrop-blur">
        <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-line bg-panel px-3 focus-within:border-amber">
          <Search size={15} className="shrink-0 text-faint" />
          <span className="sr-only">Search the transcript</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                step(e.shiftKey ? -1 : 1);
              }
            }}
            placeholder="Search the transcript"
            className="min-w-0 flex-1 bg-transparent text-sm placeholder:text-faint focus:outline-none"
          />
          {regex && (
            <span className="tabular shrink-0 text-[13px] text-muted">
              {total ? `${current + 1} of ${total}` : "No matches"}
            </span>
          )}
        </label>
        {regex && total > 1 && (
          <div className="flex gap-1">
            <button onClick={() => step(-1)} className="rounded-md border border-line p-2 text-muted hover:text-paper" aria-label="Previous match">
              <ChevronUp size={15} />
            </button>
            <button onClick={() => step(1)} className="rounded-md border border-line p-2 text-muted hover:text-paper" aria-label="Next match">
              <ChevronDown size={15} />
            </button>
          </div>
        )}
        <span className="tabular text-[13px] text-faint">{words.toLocaleString()} words</span>
      </div>
      <div ref={containerRef} className="mt-3 max-w-[72ch] space-y-4 leading-[1.75] text-paper/85">
        {rendered}
      </div>
    </div>
  );
}
