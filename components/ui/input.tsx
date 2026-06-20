import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "focus-ring h-10 w-full rounded-md border border-white/10 bg-white/6 px-3 text-sm text-slate-100 placeholder:text-slate-500",
        className
      )}
      {...props}
    />
  );
}
