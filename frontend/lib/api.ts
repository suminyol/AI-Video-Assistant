import type { Health, Language, Meeting, MeetingSummary } from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { cache: "no-store", ...init });
  } catch {
    throw new ApiError(`Can't reach the backend at ${API_URL}. Is api.py running?`, 0);
  }
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body?.detail === "string") detail = body.detail;
    } catch {
      /* body wasn't JSON */
    }
    throw new ApiError(detail, res.status);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<Health>("/api/health"),
  list: () => request<MeetingSummary[]>("/api/meetings"),
  get: (id: string) => request<Meeting>(`/api/meetings/${id}`),
  remove: (id: string) => request<void>(`/api/meetings/${id}`, { method: "DELETE" }),
  clearChat: (id: string) => request<void>(`/api/meetings/${id}/chat`, { method: "DELETE" }),

  create: (input: { language: Language; url?: string; file?: File }) => {
    const form = new FormData();
    form.append("language", input.language);
    if (input.url) form.append("url", input.url);
    if (input.file) form.append("file", input.file);
    return request<MeetingSummary>("/api/meetings", { method: "POST", body: form });
  },

  /** Streams the answer token by token. Calls onToken with the full text so far. */
  async ask(id: string, question: string, onToken: (textSoFar: string) => void, signal?: AbortSignal) {
    let res: Response;
    try {
      res = await fetch(`${API_URL}/api/meetings/${id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
        signal,
      });
    } catch (e) {
      if ((e as Error).name === "AbortError") throw e;
      throw new ApiError(`Can't reach the backend at ${API_URL}.`, 0);
    }
    if (!res.ok || !res.body) {
      let detail = `Request failed (${res.status})`;
      try {
        detail = (await res.json()).detail ?? detail;
      } catch {}
      throw new ApiError(detail, res.status);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let text = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
      onToken(text);
    }
    return text;
  },
};
