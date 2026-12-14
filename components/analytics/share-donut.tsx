"use client";

import { useState } from "react";
import { PieChart } from "@/components/charts/pie-chart";
import { PieSlice } from "@/components/charts/pie-slice";
import { PieCenter } from "@/components/charts/pie-center";
import {
  Legend,
  LegendItem,
  LegendMarker,
  LegendLabel,
  LegendValue,
} from "@/components/charts/legend";

const COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

export function ShareDonut({
  items,
  centerLabel,
  emptyLabel = "No data yet.",
  height = 220,
}: {
  items: { label: string; value: number }[];
  centerLabel: string;
  emptyLabel?: string;
  height?: number;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (items.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-sm text-muted-foreground"
        style={{ height }}
      >
        {emptyLabel}
      </div>
    );
  }

  const slices = items.slice(0, 6).map((item, i) => ({
    label: item.label,
    value: item.value,
    color: COLORS[i % COLORS.length],
  }));

  return (
    <div className="flex flex-col items-center gap-4">
      <PieChart
        data={slices}
        size={height}
        innerRadius={50}
        padAngle={0.03}
        cornerRadius={4}
        hoveredIndex={hoveredIndex}
        onHoverChange={setHoveredIndex}
      >
        {slices.map((s, i) => (
          <PieSlice index={i} key={s.label} color={s.color} />
        ))}
        <PieCenter defaultLabel={centerLabel} />
      </PieChart>

      <Legend
        items={slices}
        hoveredIndex={hoveredIndex}
        onHoverChange={setHoveredIndex}
        className="flex-row flex-wrap justify-center gap-x-4"
      >
        <LegendItem className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <LegendMarker />
          <LegendLabel />
          <LegendValue />
        </LegendItem>
      </Legend>
    </div>
  );
}
