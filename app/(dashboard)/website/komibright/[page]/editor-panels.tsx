"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CorbelSegmented, EXPO } from "@/components/corbel-dashboard";

export function KomibrightEditorPanels({
  content,
  preview,
  zh,
}: {
  content: ReactNode;
  preview: ReactNode;
  zh: boolean;
}) {
  const [view, setView] = useState<"content" | "preview">("content");
  return (
    <div className="space-y-4">
      <CorbelSegmented<"content" | "preview">
        tabs
        label={zh ? "网站编辑模式" : "Website editing mode"}
        value={view}
        onChange={setView}
        items={[
          { id: "content", label: zh ? "新闻与资源内容" : "Content" },
          { id: "preview", label: zh ? "实时页面" : "Live page" },
        ]}
      />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={view}
          role="tabpanel"
          initial={{ opacity: 0, y: 14, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, transition: { duration: 0.16 } }}
          transition={{ duration: 0.45, ease: EXPO }}
          className="min-w-0"
        >
          {view === "content" ? content : preview}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
