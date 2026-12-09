import type { HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium",
  {
    variants: {
      variant: {
        error: "border-red-500/40 bg-red-500/10 text-red-400",
        warning: "border-amber-400/40 bg-amber-400/10 text-amber-300",
        success: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
        info: "border-sky-400/40 bg-sky-400/10 text-sky-300",
        neutral: "border-zinc-700 bg-zinc-800/60 text-zinc-300",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
