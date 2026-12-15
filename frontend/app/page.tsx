"use client";

import { MeetingList } from "@/components/MeetingList";
import { NewAnalysis } from "@/components/NewAnalysis";
import { Waveform } from "@/components/Waveform";

export default function Home() {
  return (
    <>
      <section className="pt-14 sm:pt-20">
        <h1 className="max-w-[15ch] font-display text-[2.6rem] leading-[1.02] font-semibold tracking-[-0.035em] text-balance sm:text-display">
          Turn any video into notes you can question.
        </h1>
        <p className="mt-5 max-w-[58ch] text-[17px] text-muted">
          Paste a YouTube link or drop in a recording. You get a summary, action items with owners, the decisions
          that were made, and a chat that only answers from what was actually said.
        </p>

        <div className="mt-10">
          <Waveform
            seed="ai-video-assistant"
            bars={140}
            height={72}
            progress={0.42}
            intro
            playhead
            className="mb-5 max-sm:[&>.wave-bar:nth-child(odd)]:hidden"
          />
          <NewAnalysis />
        </div>
      </section>

      <MeetingList />
    </>
  );
}
