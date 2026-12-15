"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Meeting } from "@/lib/types";
import { MeetingView } from "@/components/MeetingView";
import { ProcessingView } from "@/components/ProcessingView";

export default function MeetingPage() {
  const { id } = useParams<{ id: string }>();
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  const running = meeting?.status === "queued" || meeting?.status === "processing";

  useEffect(() => {
    let alive = true;
    api
      .get(id)
      .then((m) => alive && setMeeting(m))
      .catch((e) => alive && setError(e));
    return () => {
      alive = false;
    };
  }, [id]);

  // Poll while the pipeline runs.
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      api.get(id).then(setMeeting).catch(() => {});
    }, 1500);
    return () => clearInterval(t);
  }, [id, running]);

  if (error) {
    return (
      <div className="mx-auto max-w-xl pt-24 text-center">
        <h1 className="font-display text-2xl font-semibold">
          {error.status === 404 ? "This meeting doesn't exist" : "Couldn't load this meeting"}
        </h1>
        <p className="mt-3 text-muted">
          {error.status === 404 ? "It may have been deleted." : error.message}
        </p>
        <Link href="/" className="mt-6 inline-block rounded-lg bg-amber px-4 py-2 font-semibold text-ink">
          Back to all meetings
        </Link>
      </div>
    );
  }

  if (!meeting) {
    return (
      <div className="pt-14" aria-busy>
        <div className="h-10 w-2/3 animate-pulse rounded-lg bg-panel" />
        <div className="mt-4 h-5 w-1/3 animate-pulse rounded bg-panel" />
        <div className="mt-10 h-64 animate-pulse rounded-2xl bg-panel/60" />
      </div>
    );
  }

  if (meeting.status !== "ready") return <ProcessingView meeting={meeting} />;
  return <MeetingView meeting={meeting} />;
}
