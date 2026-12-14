import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHelp } from "@/components/shell/page-help";
import { RiseTitle } from "@/components/corbel-dashboard";

export function PageHeader({
  title,
  description,
  action,
  backHref,
  backLabel = "Back",
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
  backHref?: string;
  backLabel?: string;
}) {
  // flex-wrap + min-w-0 keep the action buttons on the page at narrow widths;
  // without them the action node refuses to shrink and pushes the whole page
  // into horizontal scroll.
  return (
    <div className="mb-6 space-y-3">
      {backHref && (
        <div>
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--cb-glass-2)] px-3.5 py-1.5 text-xs font-semibold text-muted-foreground shadow-[inset_0_0_0_1px_var(--cb-line-2)] transition-colors hover:bg-[var(--cb-glass-3)] hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            {backLabel}
          </Link>
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <RiseTitle text={title} />
            <PageHelp />
          </div>
          {description && (
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          )}
        </div>
        {action}
      </div>
    </div>
  );
}
