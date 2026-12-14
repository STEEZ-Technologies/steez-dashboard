"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CorbelSegmented } from "@/components/corbel-dashboard";

export function EnquiryStatusPills({
  items,
  current,
  hrefs,
  label,
}: {
  items: { id: string; label: string }[];
  current: string;
  hrefs: Record<string, string>;
  label: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const value = isPending && pendingId !== null ? pendingId : current;

  const onChange = (id: string) => {
    const href = hrefs[id];
    if (!href || id === current) return;
    setPendingId(id);
    startTransition(() => {
      router.push(href);
    });
  };

  return (
    <div className="cb-noscroll overflow-x-auto py-0.5">
      <div className="w-max">
        <CorbelSegmented
          tabs
          label={label}
          items={items}
          value={value}
          onChange={onChange}
        />
      </div>
    </div>
  );
}
