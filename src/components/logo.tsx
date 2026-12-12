import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-9", className)} aria-hidden="true">
      <defs>
        <linearGradient id="medicare-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2b6cc4" />
          <stop offset="0.55" stopColor="#2f9fc0" />
          <stop offset="1" stopColor="#35b08a" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#medicare-mark)" />
      <path
        d="M27 14h10a2 2 0 0 1 2 2v9h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9v9a2 2 0 0 1-2 2H27a2 2 0 0 1-2-2v-9h-9a2 2 0 0 1-2-2V27a2 2 0 0 1 2-2h9v-9a2 2 0 0 1 2-2z"
        fill="#fff"
      />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="text-lg font-bold tracking-tight text-foreground">MediCare</span>
    </span>
  );
}
