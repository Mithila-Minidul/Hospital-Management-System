"use client";

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/cn";
import { getInitialsFromName } from "@/lib/user";

const SIZES = {
  xs: "h-6 w-6 text-[8px]",
  nav: "h-8 w-8 text-[10px]",
  sm: "h-9 w-9 text-[10px]",
  md: "h-11 w-11 text-[12px]",
  lg: "h-14 w-14 text-[15px]",
  xl: "h-16 w-16 text-[18px]",
  "2xl": "h-24 w-24 text-[26px]",
} as const;

export type AvatarSize = keyof typeof SIZES;

export type AvatarTone = "brand" | "slate" | "navy";

const TONES: Record<AvatarTone, string> = {
  brand: "bg-brand-50 text-brand-800 ring-brand-100",
  slate: "bg-slate-100 text-slate-600 ring-slate-200",
  navy: "bg-navy/90 text-white ring-white/15",
};

export function Avatar({
  name,
  src,
  size = "md",
  tone = "brand",
  className,
}: {
  name: string;
  src?: string | null;
  size?: AvatarSize;
  tone?: AvatarTone;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imageSrc = src && src !== failedSrc ? src : null;

  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold tracking-[-0.02em] ring-1 ring-inset",
        TONES[tone],
        SIZES[size],
        className,
      )}
      aria-hidden="true"
    >
      {imageSrc ? (
        <Image
          key={imageSrc}
          src={imageSrc}
          alt=""
          fill
          sizes="80px"
          unoptimized
          onError={() => setFailedSrc(imageSrc)}
          className="object-cover"
        />
      ) : (
        getInitialsFromName(name)
      )}
    </span>
  );
}