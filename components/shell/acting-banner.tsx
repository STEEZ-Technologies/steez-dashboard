"use client";

import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { exitWorkspace } from "@/app/(dashboard)/admin/actions";
import { useT } from "@/lib/i18n/provider";

/**
 * Shown on every page while a STEEZ operator is inside a client workspace,
 * so edits are never made in a client's catalog by accident.
 */
export function ActingBanner({ tenantName }: { tenantName: string }) {
  const { dict } = useT();
  const [pending, startTransition] = useTransition();

  return (
    <div className="cb-pane mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-[13px] sm:rounded-full sm:pl-4 sm:pr-2.5">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span
          className="relative flex size-2 shrink-0 rounded-full bg-[var(--cb-primary)]"
          aria-hidden="true"
        />
        <p className="min-w-0 truncate text-muted-foreground">
          {dict.admin.actingBanner.replace("{name}", tenantName)}
        </p>
      </div>
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(() => exitWorkspace())}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[var(--cb-glass-2)] px-3.5 text-xs font-semibold text-foreground shadow-[inset_0_0_0_1px_var(--cb-line-2)] transition-colors hover:bg-[var(--cb-glass-3)] disabled:opacity-50"
      >
        <LogOut className="size-3.5" aria-hidden="true" />
        {dict.admin.exitWorkspace}
      </button>
    </div>
  );
}
