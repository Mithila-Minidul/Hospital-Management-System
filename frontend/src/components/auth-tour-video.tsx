"use client";

import { useEffect, useRef, useState } from "react";

const CHAPTERS = [
  { at: 0, label: "Welcome" },
  { at: 2.9, label: "Reception & lobby" },
  { at: 8.3, label: "Inside the hospital" },
  { at: 11.8, label: "Consultation & care" },
  { at: 18.8, label: "Diagnostics & pharmacy" },
  { at: 25.2, label: "See you inside" },
] as const;

function chapterFor(time: number) {
  let index = 0;
  for (let i = 0; i < CHAPTERS.length; i += 1) {
    if (time >= CHAPTERS[i].at) index = i;
  }
  return index;
}

export function AuthTourVideo({
  eyebrow,
  title,
  body,
}: {
  eyebrow: string;
  title: string;
  body: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const [playing, setPlaying] = useState(false);
  const [chapterIndex, setChapterIndex] = useState(0);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    void video.play().catch(() => setPlaying(false));
  }, []);

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      void video.play().catch(() => setPlaying(false));
      return;
    }

    video.pause();
  };

  const syncProgress = () => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0) {
      return;
    }

    if (progressRef.current) {
      progressRef.current.style.transform = `scaleX(${Math.min(
        1,
        video.currentTime / video.duration,
      )})`;
    }

    const nextChapter = chapterFor(video.currentTime);
    setChapterIndex((current) =>
      current === nextChapter ? current : nextChapter,
    );
  };

  const chapter = CHAPTERS[chapterIndex];

  return (
    <>
      <video
        ref={videoRef}
        src="/videos/hospital-tour.mp4"
        poster="/images/hospital-tour-poster.jpg"
        muted
        loop
        playsInline
        preload="auto"
        disablePictureInPicture
        aria-label="Hospital tour video: a guided look at the hospital building, reception, corridors, consultation rooms, diagnostics, pharmacy and care team"
        className="absolute inset-0 h-full w-full object-cover"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={syncProgress}
        onSeeked={syncProgress}
      />

      <div
        className="pointer-events-none absolute inset-0 bg-navy-deep/30"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-navy-deep/90 via-navy-deep/15 to-navy-deep/95"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-navy-deep/60 via-navy-deep/10 to-transparent"
        aria-hidden="true"
      />

      <div className="scroll-slim relative flex h-full flex-col justify-between gap-8 overflow-y-auto p-10 xl:p-12">
        <div className="flex items-center justify-between gap-4">
          <p className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/65">
            <span
              className="live-dot h-1.5 w-1.5 rounded-full bg-brand-300"
              aria-hidden="true"
            />
            MediCore Hospital
          </p>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-white/85 backdrop-blur-sm">
            Hospital tour
          </span>
        </div>

        <div className="enter-fade max-w-[440px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-300 [text-shadow:0_1px_12px_rgba(2,12,27,0.6)]">
            {eyebrow}
          </p>
          <h2 className="mt-4 text-[34px] font-semibold leading-[1.14] tracking-[-0.03em] text-white [text-shadow:0_2px_24px_rgba(2,12,27,0.55)] xl:text-[38px]">
            {title}
          </h2>
          <p className="mt-4 text-[14px] leading-7 text-white/80 [text-shadow:0_1px_16px_rgba(2,12,27,0.65)]">
            {body}
          </p>

          <div className="mt-7 max-w-[320px]">
            <div className="flex items-baseline justify-between gap-3">
              <span className="shrink-0 text-[9px] font-semibold uppercase tracking-[0.16em] text-brand-300">
                Now touring · {String(chapterIndex + 1).padStart(2, "0")}/
                {String(CHAPTERS.length).padStart(2, "0")}
              </span>
              <span className="truncate text-[10px] font-medium uppercase tracking-[0.12em] text-white/70">
                {chapter.label}
              </span>
            </div>
            <div className="mt-2 h-[3px] overflow-hidden rounded-full bg-white/15">
              <span
                ref={progressRef}
                className="block h-full w-full origin-left scale-x-0 rounded-full bg-brand-300 transition-transform duration-300 ease-linear"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[10px] uppercase tracking-[0.12em] text-white/55">
            Open 24 hours · 7 days a week
          </p>

          <button
            type="button"
            onClick={togglePlayback}
            aria-label={
              playing ? "Pause hospital tour" : "Play hospital tour"
            }
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/20 bg-navy-deep/50 px-3.5 py-2 text-[11px] font-semibold text-white backdrop-blur-md transition-colors hover:bg-navy-deep/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2 focus-visible:ring-offset-navy-deep"
          >
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
              className="h-3 w-3"
            >
              {playing ? (
                <>
                  <rect x="5.5" y="4.5" width="3.2" height="11" rx="1" />
                  <rect x="11.3" y="4.5" width="3.2" height="11" rx="1" />
                </>
              ) : (
                <path d="M7 4.6v10.8a.6.6 0 0 0 .9.5l8.4-5.4a.6.6 0 0 0 0-1L7.9 4.1a.6.6 0 0 0-.9.5Z" />
              )}
            </svg>
            {playing ? "Pause tour" : "Play tour"}
          </button>
        </div>
      </div>
    </>
  );
}
