"use client";

import { Download, FileCode2, FileSpreadsheet, FileText } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function ExportMenu({
  range,
  label,
  zh = false,
  demo = false,
}: {
  range: string;
  label: string;
  zh?: boolean;
  demo?: boolean;
}) {
  const demoParam = demo ? "&demo=1" : "";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--cb-glass-2)] px-4 text-[13px] font-semibold text-foreground shadow-[inset_0_0_0_1px_var(--cb-line-2)] backdrop-blur-md transition-colors hover:bg-[var(--cb-glass-3)]"
          />
        }
      >
        <Download className="size-4 text-muted-foreground" aria-hidden="true" />
        <span>{label}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 rounded-2xl p-1.5">
        <DropdownMenuLabel className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {zh ? `导出报告（近 ${range} 天）` : `Export (${range} days)`}
        </DropdownMenuLabel>
        <DropdownMenuItem
          render={
            <a
              href={`/api/export?range=${range}&format=report${demoParam}`}
              target="_blank"
              rel="noopener noreferrer"
            />
          }
          className="cursor-pointer rounded-xl px-2.5 py-2"
        >
          <FileText className="size-4 text-primary" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-semibold">
              {zh ? "可视化报告 (PDF / 打印)" : "Visual report (PDF / Print)"}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {zh ? "带图表与品牌配色的汇报版" : "Branded layout with charts"}
            </div>
          </div>
        </DropdownMenuItem>
        <DropdownMenuItem
          render={<a href={`/api/export?range=${range}&format=html${demoParam}`} />}
          className="cursor-pointer rounded-xl px-2.5 py-2"
        >
          <FileCode2 className="size-4 text-muted-foreground" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-medium">
              {zh ? "下载离线报告 (.html)" : "Standalone report (.html)"}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {zh ? "可直接邮件分享或离线打开" : "Self-contained file to share"}
            </div>
          </div>
        </DropdownMenuItem>
        <DropdownMenuSeparator className="my-1" />
        <DropdownMenuItem
          render={<a href={`/api/export?range=${range}&format=csv${demoParam}`} />}
          className="cursor-pointer rounded-xl px-2.5 py-2"
        >
          <FileSpreadsheet className="size-4 text-muted-foreground" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-medium">
              {zh ? "原始事件数据 (.csv)" : "Raw event data (.csv)"}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {zh ? "适合 Excel / 数据分析" : "Spreadsheet rows for Excel"}
            </div>
          </div>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
