import { useMemo } from "react";

function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Speech-like amplitudes: phrases of loud syllables separated by short pauses. */
export function useWaveShape(seed: string, count: number) {
  return useMemo(() => {
    const rand = rng(hash(seed));
    const out: number[] = [];
    let phrase = 0;
    let phraseLen = 6 + Math.floor(rand() * 14);
    let loudness = 0.5 + rand() * 0.5;
    for (let i = 0; i < count; i++) {
      if (phrase >= phraseLen) {
        // a short pause between phrases
        const gap = 1 + Math.floor(rand() * 3);
        for (let g = 0; g < gap && i < count; g++, i++) out.push(0.08 + rand() * 0.08);
        phrase = 0;
        phraseLen = 6 + Math.floor(rand() * 14);
        loudness = 0.45 + rand() * 0.55;
        if (i >= count) break;
      }
      const env = Math.sin((phrase / phraseLen) * Math.PI) * 0.6 + 0.4;
      out.push(Math.min(1, Math.max(0.1, env * loudness * (0.55 + rand() * 0.6))));
      phrase++;
    }
    return out.slice(0, count);
  }, [seed, count]);
}

interface Props {
  seed: string;
  bars?: number;
  height?: number;
  /** 0..1 — bars before this point are amber, after are dim. */
  progress?: number;
  /** Grow the bars in once on mount. */
  intro?: boolean;
  /** Pulse the bar at the progress head (used while processing). */
  live?: boolean;
  /** Draw a thin playhead line at the progress point. */
  playhead?: boolean;
  className?: string;
  label?: string;
}

export function Waveform({
  seed,
  bars = 96,
  height = 56,
  progress = 1,
  intro,
  live,
  playhead,
  className = "",
  label,
}: Props) {
  const shape = useWaveShape(seed, bars);
  const head = Math.min(bars - 1, Math.floor(progress * bars));

  return (
    <div
      className={`relative flex items-center gap-[2px] ${intro ? "wave-intro" : ""} ${live ? "wave-live" : ""} ${className}`}
      style={{ height }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {shape.map((amp, i) => {
        const played = i < progress * bars;
        return (
          <span
            key={i}
            className={`wave-bar block flex-1 rounded-full ${i === head && live ? "is-head" : ""}`}
            style={{
              height: `${Math.round(amp * 100)}%`,
              minWidth: 2,
              background: played ? "var(--color-amber)" : "var(--color-line)",
              opacity: played ? 0.6 + amp * 0.4 : 1,
              animationDelay: intro ? `${Math.round((i / bars) * 650)}ms` : undefined,
            }}
          />
        );
      })}
      {playhead && progress > 0 && progress < 1 && (
        <span
          className="pointer-events-none absolute top-[-6px] bottom-[-6px] w-px bg-paper"
          style={{ left: `${progress * 100}%` }}
        />
      )}
    </div>
  );
}
