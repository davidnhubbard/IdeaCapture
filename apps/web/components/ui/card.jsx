import { cn } from "@/lib/utils";

export function Card({ className, ...props }) {
  return (
    <div
      className={cn(
        "rounded-xl border border-[var(--line)] bg-[var(--panel-soft)] p-5 shadow-[0_14px_28px_rgba(38,52,34,0.12)]",
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }) {
  return <div className={cn("mb-3 space-y-1", className)} {...props} />;
}

export function CardTitle({ className, ...props }) {
  return <h2 className={cn("text-xl font-semibold tracking-tight text-[var(--ink)]", className)} {...props} />;
}

export function CardDescription({ className, ...props }) {
  return <p className={cn("text-sm text-[var(--ink-soft)]", className)} {...props} />;
}

export function CardContent({ className, ...props }) {
  return <div className={cn("space-y-3", className)} {...props} />;
}
