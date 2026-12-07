import { cn } from "@/lib/cn";

export function Card({ className, ...props }: React.ComponentProps<"section">) {
  return <section className={cn("rounded-2xl border border-border bg-surface p-5 shadow-card", className)} {...props} />;
}

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-6 text-center">
      <div className="grid size-11 place-items-center rounded-2xl bg-primary-soft text-primary" aria-hidden="true">
        {icon}
      </div>
      <p className="font-medium text-text">{title}</p>
      {children && <p className="max-w-xs text-sm text-muted">{children}</p>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
