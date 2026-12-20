"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { CorbelSegmented } from "@/components/corbel-dashboard";
import { useT } from "@/lib/i18n/provider";

export function RangeTabs({
  current,
  basePath = "/",
}: {
  current: string;
  basePath?: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const { dict } = useT();
  const ranges = [
    { id: "7", label: dict.analytics.range7 },
    { id: "14", label: dict.analytics.range14 },
    { id: "30", label: dict.analytics.range30 },
    { id: "90", label: dict.analytics.range90 },
  ];

  function set(value: string) {
    const next = new URLSearchParams(params);
    next.set("range", value);
    router.push(`${basePath}?${next.toString()}`);
  }

  return (
    <CorbelSegmented
      tabs
      label="Date range"
      items={ranges}
      value={current}
      onChange={set}
    />
  );
}
