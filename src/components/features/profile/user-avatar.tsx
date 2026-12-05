import Image from "next/image";
import { cn } from "cn";

interface UserAvatarProps {
  src?: string | null;
  displayName: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeClasses = {
  sm: "size-8 text-xs",
  md: "size-11 text-sm",
  lg: "size-20 text-xl",
};

const sizePixels = {
  sm: 32,
  md: 44,
  lg: 80,
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RB";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

/** Dark-mode user avatar with Cloudinary image rendering and initials fallback. */
export function UserAvatar({
  src,
  displayName,
  size = "md",
  className,
}: UserAvatarProps) {
  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-orange-500/30 bg-gradient-to-br from-zinc-800 to-zinc-950 font-heading font-bold text-orange-300",
        sizeClasses[size],
        className
      )}
    >
      {src ? (
        <Image
          src={src}
          alt={`${displayName}'s avatar`}
          width={sizePixels[size]}
          height={sizePixels[size]}
          className="size-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{getInitials(displayName)}</span>
      )}
    </div>
  );
}
