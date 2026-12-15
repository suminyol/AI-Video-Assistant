"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, API_URL } from "@/lib/api";
import type { Health } from "@/lib/types";

export function LogoMark({ size = 22 }: { size?: number }) {
  const bars = [0.35, 0.75, 1, 0.55, 0.85, 0.4];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {bars.map((h, i) => (
        <rect
          key={i}
          x={1.5 + i * 3.8}
          y={12 - h * 10}
          width={2.4}
          height={h * 20}
          rx={1.2}
          fill={i < 3 ? "var(--color-amber)" : "var(--color-paper)"}
        />
      ))}
    </svg>
  );
}

export function Header() {
  const [health, setHealth] = useState<Health | null | "down">(null);

  useEffect(() => {
    let alive = true;
    const check = () =>
      api
        .health()
        .then((h) => alive && setHealth(h))
        .catch(() => alive && setHealth("down"));
    check();
    const t = setInterval(check, 15000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  return (
    <header className="border-b border-line/70">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5 rounded-md">
          <LogoMark />
          <span className="font-display text-[17px] font-semibold tracking-[-0.01em]">AI Video Assistant</span>
        </Link>
        <BackendPill health={health} />
      </div>
      {health && health !== "down" && !health.groq_key && (
        <div className="border-t border-rec/30 bg-rec/10 px-5 py-2 text-center text-sm text-paper">
          GROQ_API_KEY isn&apos;t set in the backend&apos;s .env file, so summaries and chat won&apos;t work until you add it.
        </div>
      )}
    </header>
  );
}

function BackendPill({ health }: { health: Health | null | "down" }) {
  if (health === null) return <span className="text-sm text-faint">Checking backend…</span>;
  const down = health === "down";
  return (
    <span
      className="flex items-center gap-2 rounded-full border border-line px-3 py-1 max-sm:px-2 max-sm:py-2 text-[13px] text-muted"
      title={down ? `No response from ${API_URL}` : `Whisper model: ${health.whisper_model}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${down ? "bg-rec" : "bg-ok"}`} />
      <span className="max-sm:sr-only">{down ? "Backend offline" : "Backend connected"}</span>
    </span>
  );
}
