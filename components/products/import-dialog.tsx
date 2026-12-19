"use client";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { toast } from "@/components/liquid-glass/glass-toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { parseCsvToObjects } from "@/lib/csv";
import {
  importProductsCsv,
  type ImportRow,
  type ImportSummary,
} from "@/app/(dashboard)/products/import/actions";
import { useT } from "@/lib/i18n/provider";

/** Pass `open`/`onOpenChange` to drive it from elsewhere (the Products "More"
 *  menu); it then draws no trigger button of its own. */
export function ImportDialog({
  importLabel,
  open: openProp,
  onOpenChange,
}: {
  importLabel: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [openState, setOpenState] = useState(false);
  const controlled = openProp !== undefined;
  const open = controlled ? openProp : openState;
  const setOpen = (o: boolean) => (controlled ? onOpenChange?.(o) : setOpenState(o));
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { dict, locale } = useT();

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setSummary(null);
    const text = await file.text();
    const parsed = parseCsvToObjects(text) as unknown as ImportRow[];
    setRows(parsed);
  }

  async function handleImport() {
    if (!rows) throw new Error("NO_ROWS");
    const result = await importProductsCsv(rows);
    setSummary(result);
    if (result.errors.length === 0) {
      toast.success(
        dict.import.resultSummary
          .replace("{created}", String(result.created))
          .replace("{updated}", String(result.updated)),
      );
    }
  }

  function reset() {
    setRows(null);
    setFileName("");
    setSummary(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      {!controlled && (
        <DialogTrigger render={<Button variant="outline" size="sm" />}>
          <Upload /> {importLabel}
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{importLabel}</DialogTitle>
          <DialogDescription>
            {dict.import.description}
          </DialogDescription>
        </DialogHeader>

        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          onChange={handleFile}
          className="block w-full text-sm"
        />

        {rows && !summary && (
          <p className="text-sm text-muted-foreground">
            {dict.import.rowsReady
              .replace("{file}", fileName)
              .replace("{count}", String(rows.length))}
          </p>
        )}

        {summary && (
          <div className="rounded-md border p-3 text-sm">
            <p>
              {dict.import.resultSummary
                .replace("{created}", String(summary.created))
                .replace("{updated}", String(summary.updated))}
              {summary.errors.length > 0 &&
                dict.import.resultSkipped.replace("{count}", String(summary.errors.length))}
            </p>
            {summary.errors.length > 0 && (
              <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs text-destructive">
                {summary.errors.map((e, i) => (
                  <li key={i}>
                    {dict.import.rowError
                      .replace("{row}", String(e.row))
                      .replace("{reason}", e.reason)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            {dict.import.close}
          </Button>
          <ActionButton
            variant="primary"
            size="sm"
            icon={<Upload />}
            pendingLabel={dict.import.importing}
            successLabel={locale === "zh" ? "已导入" : "Imported"}
            resetKey={fileName}
            disabled={!rows || !!summary}
            onAction={handleImport}
          >
            {dict.import.import}
          </ActionButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
