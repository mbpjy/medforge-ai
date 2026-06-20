import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

type BadgeTone = "cyan" | "green" | "amber" | "red" | "slate";

const tones: Record<BadgeTone, string> = {
  cyan: "border-secondary/30 bg-secondary/12 text-secondary",
  green: "border-primary/30 bg-primary/12 text-primary",
  amber: "border-accent/30 bg-accent/12 text-accent",
  red: "border-danger/30 bg-danger/12 text-danger",
  slate: "border-white/15 bg-white/8 text-slate-300"
};

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({ className, tone = "slate", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-1 text-xs font-medium",
        tones[tone],
        className
      )}
      {...props}
    />
  );
}
