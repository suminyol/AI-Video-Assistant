import type { Meeting } from "./types";

export function formatDuration(seconds: number | null | undefined) {
  if (!seconds) return null;
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return `${h}h ${m}m`;
  if (m) return `${m} min`;
  return `${s}s`;
}

export function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function sourceLabel(source: string, type: "youtube" | "file") {
  if (type === "file") return source;
  try {
    const u = new URL(source);
    const v = u.searchParams.get("v");
    if (u.hostname.includes("youtu")) return v ? `youtube.com/watch?v=${v}` : `${u.hostname}${u.pathname}`;
    return u.hostname + u.pathname;
  } catch {
    return source;
  }
}

/** Counts the top-level numbered items in an LLM list ("1. ...", "2) ..."). */
export function countItems(md: string | null | undefined) {
  if (!md) return 0;
  if (/^\s*no (action items|key decisions|open questions) found/i.test(md.trim())) return 0;
  const numbered = md.match(/^\s{0,3}\d+[.)]\s/gm)?.length ?? 0;
  if (numbered) return numbered;
  return md.match(/^\s{0,1}[-*]\s/gm)?.length ?? 0;
}

/** Breaks a long run-on transcript into readable paragraphs of a few sentences. */
export function toParagraphs(text: string, sentencesPer = 5) {
  const sentences = text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [text];
  const out: string[] = [];
  for (let i = 0; i < sentences.length; i += sentencesPer) {
    out.push(sentences.slice(i, i + sentencesPer).join("").trim());
  }
  return out.filter(Boolean);
}

export function toMarkdown(m: Meeting) {
  const lines = [
    `# ${m.title ?? "Untitled meeting"}`,
    "",
    `Source: ${m.source}`,
    m.duration_seconds ? `Length: ${formatDuration(m.duration_seconds)}` : "",
    `Language: ${m.language}`,
    "",
    "## Summary",
    m.summary ?? "",
    "",
    "## Action items",
    m.action_items ?? "",
    "",
    "## Key decisions",
    m.key_decisions ?? "",
    "",
    "## Open questions",
    m.open_questions ?? "",
    "",
    "## Transcript",
    m.transcript ?? "",
  ];
  return lines.filter((l, i) => l !== "" || lines[i - 1] !== "").join("\n");
}

export function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "meeting";
}
