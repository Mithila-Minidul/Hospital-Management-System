import { Avatar, type AvatarSize } from "@/components/ui/avatar";

export function PatientAvatar({
  name,
  src,
  size = "md",
  className,
}: {
  name: string;
  src?: string | null;
  size?: Extract<AvatarSize, "xs" | "sm" | "md" | "lg" | "xl">;
  className?: string;
}) {
  return <Avatar name={name} src={src} size={size} className={className} />;
}