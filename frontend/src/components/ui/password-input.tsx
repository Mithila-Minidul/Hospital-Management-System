"use client";

import { useState } from "react";
import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { Input } from "./input";

type PasswordInputProps = InputHTMLAttributes<HTMLInputElement> & {
  fieldLabel?: string;
};

export function PasswordInput({
  className,
  fieldLabel = "password",
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? "text" : "password"}
        className={cn("h-11 pr-11", className)}
      />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        aria-label={`${visible ? "Hide" : "Show"} ${fieldLabel}`}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-subtle transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
      >
        {visible ? (
          <svg
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
            className="h-[18px] w-[18px]"
          >
            <path
              d="M3 3l14 14M8.2 8.3a2.5 2.5 0 0 0 3.5 3.5M6.3 6.4C4.6 7.5 3.3 9.1 2.7 10c1.1 1.7 3.7 4.5 7.3 4.5 1.3 0 2.5-.4 3.5-1M9.2 5.6c.3-.1.5-.1.8-.1 3.6 0 6.2 2.8 7.3 4.5-.3.5-.8 1.2-1.4 1.8"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          <svg
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
            className="h-[18px] w-[18px]"
          >
            <path
              d="M2.7 10c1.1-1.7 3.7-4.5 7.3-4.5s6.2 2.8 7.3 4.5c-1.1 1.7-3.7 4.5-7.3 4.5S3.8 11.7 2.7 10Z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <circle
              cx="10"
              cy="10"
              r="2.4"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>
        )}
      </button>
    </div>
  );
}
