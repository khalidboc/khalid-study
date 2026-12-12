import { cn } from "@/lib/cn";

export function Logo({ className, showWordmark = true }: { className?: string; showWordmark?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg viewBox="0 0 32 32" className="size-8" role="img" aria-label="StudyBloom">
        <rect width="32" height="32" rx="9" fill="var(--primary)" />
        <g fill="var(--on-primary)">
          <ellipse cx="16" cy="12.5" rx="3.3" ry="6.2" />
          <ellipse cx="16" cy="12.5" rx="3.3" ry="6.2" opacity="0.72" transform="rotate(-52 16 20)" />
          <ellipse cx="16" cy="12.5" rx="3.3" ry="6.2" opacity="0.72" transform="rotate(52 16 20)" />
        </g>
        <path d="M16 19.5v6" stroke="var(--on-primary)" strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
      {showWordmark && <span className="text-lg font-semibold tracking-tight text-text">StudyBloom</span>}
    </span>
  );
}
