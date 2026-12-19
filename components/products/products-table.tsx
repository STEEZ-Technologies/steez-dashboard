"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  MoreHorizontal,
  Pencil,
  Copy,
  Trash2,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Search,
  ImageOff,
  GripVertical,
  BarChart3,
  Eye,
  EyeOff,
  ExternalLink,
} from "lucide-react";
import { toast } from "@/components/liquid-glass/glass-toast";
import { ActionButton } from "@/components/ui/action-button";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { AnimatePresence, motion } from "motion/react";
import { CorbelSegmented, EXPO } from "@/components/corbel-dashboard";
import { Button } from "@/components/ui/button";
import { LinkButton } from "@/components/ui/link-button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  deleteProduct,
  duplicateProduct,
  moveProduct,
  reorderProducts,
  bulkUpdateProducts,
  bulkDeleteProducts,
} from "@/app/(dashboard)/products/actions";
import { useT } from "@/lib/i18n/provider";
import type { Completeness } from "@/lib/completeness";

export type ProductRow = {
  id: string;
  slug: string;
  name: string;
  model: string;
  categoryLabel: string | null;
  featured: boolean;
  published: boolean;
  imageUrl: string | null;
  completeness: Completeness;
};

type SortKey = "name" | "model" | "category" | "status";

type Sort = { key: SortKey | null; dir: "asc" | "desc" };

// Defined at module scope: a component created inside the render body is a new
// type on every render, so React would unmount and remount every header cell.
function SortHead({
  k,
  sort,
  onToggle,
  children,
  className,
}: {
  k: SortKey;
  sort: Sort;
  onToggle: (key: SortKey) => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <TableHead className={className}>
      <button
        onClick={() => onToggle(k)}
        className="inline-flex items-center gap-1 hover:text-foreground"
      >
        {children}
        <ArrowUpDown
          className={`size-3 ${sort.key === k ? "opacity-100 text-foreground" : "opacity-50"}`}
        />
      </button>
    </TableHead>
  );
}

export function ProductsTable({
  products,
  categories,
  siteUrl,
}: {
  products: ProductRow[];
  categories: { label: string }[];
  siteUrl: string | null;
}) {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  // sort.key === null => manual (drag-reorderable) order
  const [sort, setSort] = useState<Sort>({ key: null, dir: "asc" });
  const [pending, startTransition] = useTransition();
  const [toDelete, setToDelete] = useState<ProductRow | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const { dict, locale } = useT();
  const t = dict.products;

  // Local ordering so drag-reorder feels instant; re-sync when server data
  // changes. Adjusted during render rather than in an effect, so the table
  // never paints one frame of stale order.
  const [order, setOrder] = useState<ProductRow[]>(products);
  const [syncedFrom, setSyncedFrom] = useState(products);
  if (syncedFrom !== products) {
    setSyncedFrom(products);
    setOrder(products);
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const reorderable =
    sort.key === null && q === "" && category === "all" && status === "all";

  const rows = useMemo(() => {
    let out = order.filter((p) => {
      if (q && !`${p.name} ${p.model}`.toLowerCase().includes(q.toLowerCase()))
        return false;
      if (category !== "all" && p.categoryLabel !== category) return false;
      if (status === "published" && !p.published) return false;
      if (status === "draft" && p.published) return false;
      if (status === "featured" && !p.featured) return false;
      if (status === "incomplete" && p.completeness.missing.length === 0) return false;
      return true;
    });
    if (sort.key !== null) {
      const key = sort.key;
      out = [...out].sort((a, b) => {
        const dir = sort.dir === "asc" ? 1 : -1;
        const val = (p: ProductRow) =>
          key === "category"
            ? (p.categoryLabel ?? "")
            : key === "status"
              ? `${p.published ? 1 : 0}${p.featured ? 1 : 0}`
              : p[key];
        return String(val(a)).localeCompare(String(val(b))) * dir;
      });
    }
    return out;
  }, [order, q, category, status, sort]);

  // `items` maps value -> label so the trigger shows the label; without it
  // <SelectValue> renders the raw value ("all", a category id, …).
  const categoryItems = useMemo(
    () => ({
      all: t.allCategories,
      ...Object.fromEntries(categories.map((c) => [c.label, c.label])),
    }),
    [categories, t.allCategories],
  );
  const statusPills = useMemo(
    () => [
      { id: "all", label: t.allStatus },
      { id: "published", label: t.published },
      { id: "draft", label: t.draft },
      { id: "featured", label: t.featured },
      { id: "incomplete", label: t.incomplete },
    ],
    [t.allStatus, t.published, t.draft, t.featured, t.incomplete],
  );

  function toggleSort(key: SortKey) {
    setSort((s) =>
      s.key === key
        ? s.dir === "asc"
          ? { key, dir: "desc" }
          : { key: null, dir: "asc" } // third click returns to manual order
        : { key, dir: "asc" },
    );
  }

  function runAction(fn: () => Promise<void>, message: string) {
    startTransition(async () => {
      await fn();
      toast.success(message);
    });
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = order.findIndex((p) => p.id === active.id);
    const newIndex = order.findIndex((p) => p.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    const next = arrayMove(order, oldIndex, newIndex);
    setOrder(next);
    startTransition(async () => {
      await reorderProducts(next.map((p) => p.id));
      toast.success(dict.products.toastOrderSaved);
    });
  }

  // ---- selection helpers ----
  const allVisibleSelected =
    rows.length > 0 && rows.every((p) => selected.has(p.id));
  function toggleAll() {
    setSelected((prev) => {
      if (rows.every((p) => prev.has(p.id))) {
        const next = new Set(prev);
        rows.forEach((p) => next.delete(p.id));
        return next;
      }
      const next = new Set(prev);
      rows.forEach((p) => next.add(p.id));
      return next;
    });
  }
  function toggleOne(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  const selectedIds = useMemo(() => [...selected], [selected]);

  async function bulkSet(patch: { published?: boolean }, message: string) {
    const ids = selectedIds;
    await bulkUpdateProducts(ids, patch);
    toast.success(message);
    window.setTimeout(() => setSelected(new Set()), 900);
  }

  return (
    <div>
      <div className="mb-5 flex flex-col gap-4">
        <div className="cb-noscroll overflow-x-auto py-0.5">
          <div className="w-max">
            <CorbelSegmented
              tabs
              label={t.colStatus}
              items={statusPills}
              value={status}
              onChange={setStatus}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative w-full sm:max-w-[320px] sm:flex-1">
            <span className="sr-only">{t.searchPlaceholder}</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              placeholder={t.searchPlaceholder}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="h-9 w-full rounded-full bg-[var(--cb-glass-2)] pl-9 pr-3.5 text-sm shadow-[inset_0_0_0_1px_var(--cb-line-2)] backdrop-blur-md placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          <Select
            value={category}
            onValueChange={(v) => setCategory(v ?? "all")}
            items={categoryItems}
          >
            <SelectTrigger className="h-9 flex-1 rounded-full border-0 bg-[var(--cb-glass-2)] px-4 shadow-[inset_0_0_0_1px_var(--cb-line-2)] backdrop-blur-md sm:w-[190px] sm:flex-none">
              <SelectValue placeholder={t.colCategory} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t.allCategories}</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.label} value={c.label}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Bulk action bar */}
      <AnimatePresence>
        {selectedIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.99, transition: { duration: 0.16 } }}
            transition={{ duration: 0.3, ease: EXPO }}
            className="cb-pane mb-3 flex flex-wrap items-center gap-2 rounded-2xl px-4 py-2.5"
          >
            <span className="text-sm font-semibold">
              {selectedIds.length} {t.selected}
            </span>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <ActionButton
                variant="primary"
                size="sm"
                icon={<Eye />}
                pendingLabel={locale === "zh" ? "发布中…" : "Publishing…"}
                successLabel={locale === "zh" ? "已发布" : "Published"}
                resetAfter={1800}
                onAction={() => bulkSet({ published: true }, dict.actions.publish)}
              >
                {dict.actions.publish}
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                icon={<EyeOff />}
                pendingLabel={locale === "zh" ? "更新中…" : "Updating…"}
                successLabel={locale === "zh" ? "已取消发布" : "Unpublished"}
                resetAfter={1800}
                onAction={() => bulkSet({ published: false }, dict.actions.unpublish)}
              >
                {dict.actions.unpublish}
              </ActionButton>
              <Button
                variant="destructive"
                size="sm"
                className="rounded-full"
                disabled={pending}
                onClick={() => setBulkDeleteOpen(true)}
              >
                <Trash2 className="size-4" /> {dict.actions.delete}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="rounded-full"
                onClick={() => setSelected(new Set())}
              >
                {dict.actions.clear}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {!reorderable && (
        <p className="mb-2 text-xs text-muted-foreground">
          {t.reorderHint}
        </p>
      )}

      <div className="cb-pane overflow-hidden">
        <DndContext
          id="products-dnd"
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="hidden sm:table-cell w-[36px]">
                  <Checkbox
                    checked={allVisibleSelected}
                    onCheckedChange={toggleAll}
                    aria-label="Select all"
                  />
                </TableHead>
                <TableHead className="hidden sm:table-cell w-[28px]"></TableHead>
                <TableHead className="w-[52px]"></TableHead>
                <SortHead k="name" sort={sort} onToggle={toggleSort}>
                  {t.colProduct}
                </SortHead>
                <SortHead k="model" sort={sort} onToggle={toggleSort} className="hidden sm:table-cell">
                  {t.colModel}
                </SortHead>
                <SortHead k="category" sort={sort} onToggle={toggleSort} className="hidden sm:table-cell">
                  {t.colCategory}
                </SortHead>
                <SortHead k="status" sort={sort} onToggle={toggleSort} className="hidden sm:table-cell">
                  {t.colStatus}
                </SortHead>
                <TableHead className="w-[52px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="h-24 text-center text-muted-foreground"
                  >
                    {t.noMatch}
                  </TableCell>
                </TableRow>
              ) : (
                <SortableContext
                  items={rows.map((r) => r.id)}
                  strategy={verticalListSortingStrategy}
                >
                  {rows.map((p) => (
                    <ProductTableRow
                      key={p.id}
                      p={p}
                      pending={pending}
                      reorderable={reorderable}
                      selected={selected.has(p.id)}
                      onToggle={() => toggleOne(p.id)}
                      onDuplicate={() =>
                        runAction(() => duplicateProduct(p.id), dict.products.toastDuplicated)
                      }
                      onMoveUp={() =>
                        runAction(() => moveProduct(p.id, "up"), dict.products.toastMovedUp)
                      }
                      onMoveDown={() =>
                        runAction(() => moveProduct(p.id, "down"), dict.products.toastMovedDown)
                      }
                      onDelete={() => setToDelete(p)}
                      siteUrl={siteUrl}
                    />
                  ))}
                </SortableContext>
              )}
            </TableBody>
          </Table>
        </DndContext>
      </div>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.deleteTitle} “{toDelete?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>{t.deleteDesc}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{dict.actions.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const target = toDelete;
                setToDelete(null);
                if (target)
                  runAction(() => deleteProduct(target.id), dict.products.toastDeleted);
              }}
            >
              {dict.actions.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t.deleteTitle} {selectedIds.length} {t.colProduct.toLowerCase()}
              {selectedIds.length === 1 ? "" : "s"}?
            </AlertDialogTitle>
            <AlertDialogDescription>{t.bulkDeleteDesc}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{dict.actions.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const ids = selectedIds;
                setBulkDeleteOpen(false);
                startTransition(async () => {
                  await bulkDeleteProducts(ids);
                  setSelected(new Set());
                  toast.success(dict.products.toastBulkDeleted);
                });
              }}
            >
              {dict.actions.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** "4/6" when a product has gaps; nothing when it's complete. The title
 *  lists what's missing; the edit page shows the same list with links. */
function CompletenessChip({ c }: { c: Completeness }) {
  const { dict } = useT();
  if (c.missing.length === 0) return null;
  const gaps = c.missing.map((m) => dict.products.gaps[m.key]).join(", ");
  return (
    <span
      className="inline-flex items-center rounded-full bg-[var(--cb-well)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-muted-foreground"
      title={`${dict.products.missing}: ${gaps}`}
    >
      {c.done}/{c.total}
    </span>
  );
}

function ProductTableRow({
  p,
  pending,
  reorderable,
  selected,
  onToggle,
  onDuplicate,
  onMoveUp,
  onMoveDown,
  onDelete,
  siteUrl,
}: {
  p: ProductRow;
  pending: boolean;
  reorderable: boolean;
  selected: boolean;
  onToggle: () => void;
  onDuplicate: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
  siteUrl: string | null;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: p.id, disabled: !reorderable });
  const { dict } = useT();

  return (
    <TableRow
      ref={setNodeRef}
      data-pending={pending || undefined}
      data-state={selected ? "selected" : undefined}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : undefined,
      }}
    >
      {/* On a phone the row collapses to thumbnail · name · actions: selection
          and drag need a pointer, and reordering stays in the row menu. */}
      <TableCell className="hidden sm:table-cell">
        <Checkbox
          checked={selected}
          onCheckedChange={onToggle}
          aria-label={`Select ${p.name}`}
        />
      </TableCell>
      <TableCell className="hidden sm:table-cell">
        <button
          type="button"
          className={`flex size-6 items-center justify-center text-muted-foreground ${
            reorderable ? "cursor-grab active:cursor-grabbing" : "cursor-not-allowed opacity-30"
          }`}
          aria-label="Drag to reorder"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-4" />
        </button>
      </TableCell>
      <TableCell>
        <div className="flex size-10 items-center justify-center overflow-hidden rounded-xl bg-[var(--cb-well)]">
          {p.imageUrl ? (
            <Image
              src={p.imageUrl}
              alt=""
              width={40}
              height={40}
              className="size-10 object-cover"
              unoptimized
            />
          ) : (
            <ImageOff className="size-4 text-muted-foreground" />
          )}
        </div>
      </TableCell>
      <TableCell className="whitespace-normal font-medium">
        <Link href={`/products/${p.id}/edit`} className="font-semibold hover:underline">
          {p.name}
        </Link>
        {/* Model and status, which have their own columns from sm up. */}
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-normal text-muted-foreground sm:hidden">
          <span>{p.model}</span>
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
            <span
              className="size-2 rounded-full"
              style={{ background: p.published ? "var(--cb-up)" : "var(--cb-faint)" }}
              aria-hidden="true"
            />
            {p.published ? dict.products.published : dict.products.draft}
          </span>
          {p.featured && (
            <span className="rounded-full bg-[var(--cb-primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--cb-primary-ink)]">
              {dict.products.featured}
            </span>
          )}
          <CompletenessChip c={p.completeness} />
        </div>
      </TableCell>
      <TableCell className="hidden sm:table-cell text-muted-foreground">{p.model}</TableCell>
      <TableCell className="hidden sm:table-cell text-muted-foreground">
        {p.categoryLabel ?? "—"}
      </TableCell>
      <TableCell className="hidden sm:table-cell">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12.5px] font-medium">
            <span
              className="size-2 rounded-full"
              style={{ background: p.published ? "var(--cb-up)" : "var(--cb-faint)" }}
              aria-hidden="true"
            />
            {p.published ? dict.products.published : dict.products.draft}
          </span>
          {p.featured && (
            <span className="rounded-full bg-[var(--cb-primary-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--cb-primary-ink)]">
              {dict.products.featured}
            </span>
          )}
          <CompletenessChip c={p.completeness} />
        </div>
      </TableCell>
      <TableCell>
        <div className="flex items-center justify-end gap-1">
          <LinkButton
            variant="ghost"
            size="icon-sm"
            aria-label={dict.actions.edit}
            title={dict.actions.edit}
            href={`/products/${p.id}/edit`}
          >
            <Pencil className="size-4" />
          </LinkButton>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="icon-sm" aria-label="Actions" />}
            >
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
            <DropdownMenuItem
              render={<Link href={`/products/${p.id}/analytics`} />}
            >
              <BarChart3 className="size-4" /> {dict.actions.analytics}
            </DropdownMenuItem>
            {siteUrl ? (
              <DropdownMenuItem
                render={
                  <a
                    href={`${siteUrl}/products/${p.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
              >
                <ExternalLink className="size-4" /> {dict.actions.preview}
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem disabled title="Set the live website address in Settings first">
                <ExternalLink className="size-4" /> {dict.actions.preview}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={onDuplicate}>
              <Copy className="size-4" /> {dict.actions.duplicate}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onMoveUp}>
              <ArrowUp className="size-4" /> {dict.actions.moveUp}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onMoveDown}>
              <ArrowDown className="size-4" /> {dict.actions.moveDown}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={onDelete}>
              <Trash2 className="size-4" /> {dict.actions.delete}
            </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </TableCell>
    </TableRow>
  );
}
