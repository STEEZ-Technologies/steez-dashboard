import type { LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="cb-pane flex min-h-[220px] flex-col items-center justify-center rounded-[22px] px-6 py-12 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
        <Icon className="size-5" />
      </div>
      <p className="text-base font-semibold">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
