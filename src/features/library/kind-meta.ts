import { Bookmark, FileText, Files } from "lucide-react";
import type { ResourceKind } from "./library.api";

export const kindMeta: Record<ResourceKind, { label: string; icon: typeof FileText; style: string }> = {
  NOTE: { label: "Note", icon: FileText, style: "bg-violet-500/10 text-violet-400" },
  DOCUMENT: { label: "Document", icon: Files, style: "bg-rose-500/10 text-rose-400" },
  BOOKMARK: { label: "Bookmark", icon: Bookmark, style: "bg-blue-500/10 text-blue-400" },
};
