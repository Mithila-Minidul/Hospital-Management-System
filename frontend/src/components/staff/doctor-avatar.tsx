import { cn } from "@/lib/cn";
import { getInitialsFromName } from "@/lib/user";

const sizes = {
  xs: "h-6 w-6 text-[8px]",
  sm: "h-9 w-9 text-[10px]",
  md: "h-11 w-11 text-[12px]",
  lg: "h-14 w-14 text-[15px]",
  xl: "h-16 w-16 text-[18px]",
} as const;

export function DoctorAvatar({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: keyof typeof sizes;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-brand-50 font-semibold tracking-[-0.02em] text-brand-800 ring-1 ring-inset ring-brand-100",
        sizes[size],
        className,
      )}
      aria-hidden="true"
    >
      {getInitialsFromName(name)}
    </span>
  );
}
