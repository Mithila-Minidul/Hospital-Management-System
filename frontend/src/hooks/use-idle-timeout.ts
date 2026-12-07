"use client";

import { useEffect, useRef, useState } from "react";

export const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const WARNING_BEFORE_MS = 2 * 60 * 1000;

const ACTIVITY_EVENTS = [
  "mousedown",
  "mousemove",
  "keydown",
  "scroll",
  "touchstart",
] as const;

type UseIdleTimeoutOptions = {
  enabled: boolean;
  onTimeout: () => void;
};

export function useIdleTimeout({ enabled, onTimeout }: UseIdleTimeoutOptions) {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const lastActivityRef = useRef(0);
  const timeoutRef = useRef(onTimeout);
  const firedRef = useRef(false);
  const warningRef = useRef(false);

  useEffect(() => {
    timeoutRef.current = onTimeout;
  }, [onTimeout]);

  useEffect(() => {
    if (!enabled) return;

    firedRef.current = false;
    warningRef.current = false;
    lastActivityRef.current = Date.now();

    const markActive = () => {
      // While the warning is shown, only the explicit button may extend the session.
      if (firedRef.current || warningRef.current) return;

      lastActivityRef.current = Date.now();
    };

    const check = () => {
      if (firedRef.current) return;

      const elapsed = Date.now() - lastActivityRef.current;

      if (elapsed >= IDLE_TIMEOUT_MS) {
        firedRef.current = true;
        warningRef.current = false;
        setSecondsLeft(null);
        timeoutRef.current();
        return;
      }

      const warningThreshold = IDLE_TIMEOUT_MS - WARNING_BEFORE_MS;

      if (elapsed >= warningThreshold) {
        warningRef.current = true;
        setSecondsLeft(Math.ceil((IDLE_TIMEOUT_MS - elapsed) / 1000));
        return;
      }

      warningRef.current = false;
      setSecondsLeft(null);
    };

    for (const event of ACTIVITY_EVENTS) {
      window.addEventListener(event, markActive, { passive: true });
    }
    document.addEventListener("visibilitychange", check);

    check();
    const timer = window.setInterval(check, 1000);

    return () => {
      for (const event of ACTIVITY_EVENTS) {
        window.removeEventListener(event, markActive);
      }
      document.removeEventListener("visibilitychange", check);
      window.clearInterval(timer);
    };
  }, [enabled]);

  function stayLoggedIn() {
    warningRef.current = false;
    lastActivityRef.current = Date.now();
    setSecondsLeft(null);
  }

  return { secondsLeft, stayLoggedIn };
}