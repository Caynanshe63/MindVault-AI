import { ExternalLink, Folder, Star } from "lucide-react";
import { TagChips } from "../resources/LabelFields";
import { formatBytes, timeAgo } from "../../lib/format";
import type { LibraryItem } from "./library.api";
import { kindMeta } from "./kind-meta";


/** One row in the library / dashboard lists, for any resource type. */
export function ResourceRow({
  item,
  onOpen,
  onToggleFavorite,
  compact = false,
}: {
  item: LibraryItem;
  onOpen: (item: LibraryItem) => void;
  onToggleFavorite?: (item: LibraryItem) => void;
  compact?: boolean;
}) {
  const meta = kindMeta[item.type];
  const Icon = meta.icon;
  const detail =
    item.type === "BOOKMARK" ? item.domain
    : item.type === "DOCUMENT" ? [item.sizeBytes !== undefined && formatBytes(item.sizeBytes), item.pageCount && `${item.pageCount} pages`].filter(Boolean).join(" · ")
    : null;

  return (
    <div className="flex items-start gap-4 rounded-xl px-3 py-3 transition hover:bg-slate-800/60">
      <div className={`mt-0.5 shrink-0 rounded-lg p-2 ${meta.style}`}>
        <Icon size={18} />
      </div>

      <button type="button" onClick={() => onOpen(item)} className="min-w-0 flex-1 text-left">
        <div className="flex items-center gap-2">
          <h3 className="truncate text-sm font-medium text-white">{item.title}</h3>
          {item.type === "BOOKMARK" && <ExternalLink size={13} className="shrink-0 text-slate-500" />}
        </div>
        {!compact && item.snippet && <p className="mt-1 line-clamp-1 text-xs text-slate-400">{item.snippet}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
          <span>{meta.label}</span>
          {detail && <span>{detail}</span>}
          {item.collection && (
            <span className="flex items-center gap-1">
              <Folder size={11} />
              {item.collection.name}
            </span>
          )}
          <span>{timeAgo(item.updatedAt)}</span>
        </div>
        {!compact && item.tags.length > 0 && (
          <div className="mt-2">
            <TagChips tags={item.tags} max={5} />
          </div>
        )}
      </button>

      {onToggleFavorite && (
        <button
          type="button"
          onClick={() => onToggleFavorite(item)}
          aria-label={item.isFavorite ? "Remove from favorites" : "Add to favorites"}
          aria-pressed={item.isFavorite}
          className="-mr-2 -mt-1.5 flex size-9 shrink-0 items-center justify-center rounded-lg transition hover:bg-slate-800"
        >
          <Star size={16} className={item.isFavorite ? "fill-yellow-500 text-yellow-500" : "text-slate-600"} />
        </button>
      )}
    </div>
  );
}
