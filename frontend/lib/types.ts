export type Status = "queued" | "processing" | "ready" | "failed";
export type Stage = "audio" | "transcribe" | "summary" | "insights" | "index";
export type Language = "english" | "hinglish";

export interface MeetingSummary {
  id: string;
  title: string | null;
  source: string;
  source_type: "youtube" | "file";
  language: Language;
  status: Status;
  stage: Stage | null;
  progress: number;
  created_at: string;
  completed_at: string | null;
  duration_seconds: number | null;
  error: string | null;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  at?: string;
}

export interface Meeting extends MeetingSummary {
  stage_detail: string | null;
  transcript: string | null;
  summary: string | null;
  action_items: string | null;
  key_decisions: string | null;
  open_questions: string | null;
  chat: ChatMessage[];
}

export interface Health {
  ok: boolean;
  groq_key: boolean;
  sarvam_key: boolean;
  whisper_model: string;
}
