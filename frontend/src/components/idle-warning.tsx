"use client";

import { AppIcon } from "./app-icon";
import { Button } from "./ui/button";

function formatCountdown(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function IdleWarning({
  secondsLeft,
  onStay,
  onSignOut,
}: {
  secondsLeft: number;
  onStay: () => void;
  onSignOut: () => void;
}) {
  return (
    <div
      role="alertdialog"
      aria-modal="false"
      aria-labelledby="session-warning-title"
      aria-describedby="session-warning-body"
      className="fixed inset-x-4 bottom-4 z-[60] rounded-xl border border-warning/25 bg-surface p-4 shadow-overlay sm:bottom-6 sm:left-auto sm:right-6 sm:w-[384px]"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-warning-soft text-warning">
          <AppIcon name="alert" className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p
            id="session-warning-title"
            className="text-[13.5px] font-semibold tracking-[-0.01em] text-ink"
          >
            Session ending soon
          </p>
          <p
            id="session-warning-body"
            className="mt-1 text-[12px] leading-5 text-muted"
          >
            For your security, you will be signed out in{" "}
            <span className="font-semibold tabular-nums text-ink">
              {formatCountdown(secondsLeft)}
            </span>
            . Only “Stay signed in” will extend this session.
          </p>
        </div>
      </div>

      <div className="mt-3.5 grid grid-cols-2 gap-2">
        <Button autoFocus onClick={onStay} className="h-9">
          Stay signed in
        </Button>
        <Button
          variant="secondary"
          onClick={onSignOut}
          className="h-9"
        >
          Sign out
        </Button>
      </div>
    </div>
  );
}
