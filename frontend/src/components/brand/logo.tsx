import Link from "next/link";
import { cn } from "@/lib/cn";

type LogoProps = {
  href?: string;
  className?: string;
  inverse?: boolean;
  showHms?: boolean;
  onClick?: () => void;
};

type LogoMarkProps = {
  inverse?: boolean;
  className?: string;
  iconClassName?: string;
};

export function LogoMark({
  inverse = false,
  className,
  iconClassName,
}: LogoMarkProps) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-[7px]",
        inverse ? "bg-white" : "bg-brand-800",
        className,
      )}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={iconClassName}
      >
        <path
          d="M12 4.5v15M4.5 12h15"
          stroke={inverse ? "#0c426b" : "#ffffff"}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export function Logo({
  href = "/",
  className,
  inverse = false,
  showHms = true,
  onClick,
}: LogoProps) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn("inline-flex items-center gap-2.5 rounded-md", className)}
    >
      <LogoMark inverse={inverse} className="h-9 w-9" />


      <span className="flex shrink-0 flex-col justify-center">
        <span
          className={cn(
            "whitespace-nowrap text-[15px] font-bold leading-none tracking-[-0.02em]",
            inverse ? "text-white" : "text-ink",
          )}
        >
          MediCore
        </span>
        {showHms ? (
          <span
            className={cn(
              "mt-1 whitespace-nowrap text-[7.5px] font-semibold uppercase leading-none tracking-[0.16em]",
              inverse ? "text-white/60" : "text-subtle",
            )}
          >
            Hospital Management
          </span>
        ) : null}
      </span>
    </Link>
  );
}
