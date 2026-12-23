import { Archive, ArchiveRestore, Pencil, Plus, Sparkles, Star, Trash2, Upload, Eye } from "lucide-react";
import { timeAgo } from "../../lib/format";
import { kindMeta } from "../library/kind-meta";
import { actionLabels, type ActivityItem } from "./dashboard.api";

const actionIcons: Record<ActivityItem["action"], typeof Plus> = {
  CREATED: Plus,
  UPDATED: Pencil,
  DELETED: Trash2,
  ARCHIVED: Archive,
  RESTORED: ArchiveRestore,
  VIEWED: Eye,
  FAVORITED: Star,
  UPLOADED: Upload,
  ASKED_AI: Sparkles,
};

export function ActivityRow({ item }: { item: ActivityItem }) {
  const Icon = actionIcons[item.action];
  const kind = item.resourceType ? kindMeta[item.resourceType].label.toLowerCase() : "item";

  return (
    <div className="flex items-center gap-3 py-3">
      <div className={`rounded-lg p-2 ${item.action === "DELETED" ? "bg-red-500/10 text-red-400" : "bg-slate-800 text-slate-300"}`}>
        <Icon size={15} />
      </div>
      <p className="min-w-0 flex-1 text-sm text-slate-300">
        {actionLabels[item.action]} {item.action === "ASKED_AI" ? "" : `${kind} `}
        <span className={`font-medium ${item.action === "DELETED" ? "text-slate-500 line-through" : "text-white"}`}>{item.title}</span>
      </p>
      <span className="shrink-0 text-xs text-slate-500">{timeAgo(item.createdAt)}</span>
    </div>
  );
}
