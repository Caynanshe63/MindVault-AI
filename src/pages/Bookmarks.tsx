import { useState } from "react";
import { Archive, ArchiveRestore, Bookmark as BookmarkIcon, ExternalLink, Folder, Globe, Pencil, Pin, Plus, Star, Trash2 } from "lucide-react";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { StatCard } from "../components/ui/feedback";
import {
  CardMenu,
  EmptyState,
  ErrorBanner,
  FilterTabs,
  LoadMore,
  PageHeader,
  PrimaryButton,
  SearchInput,
  SkeletonGrid,
} from "../components/ui/list";
import { LoadError } from "../components/ui/feedback";
import { TagChips } from "../features/resources/LabelFields";
import { ActiveLabelFilters } from "../features/resources/label-filters";
import { useLabelFilters } from "../features/resources/useLabelFilters";
import type { ResourceFilter, ResourceFlags } from "../features/resources/resource-api";
import { useBookmarks, useDeleteBookmark, useUpdateBookmark, type Bookmark } from "../features/bookmarks/bookmarks.api";
import { BookmarkFormModal } from "../features/bookmarks/BookmarkFormModal";
import { formatDate } from "../lib/format";

const FILTERS: { value: ResourceFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pinned", label: "Pinned" },
  { value: "favorites", label: "Favorites" },
  { value: "archived", label: "Archived" },
];

type ModalState = { open: false } | { open: true; bookmark: Bookmark | null };

function Bookmarks() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ResourceFilter>("all");
  const [modal, setModal] = useState<ModalState>({ open: false });
  const labelFilters = useLabelFilters();
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  const query = useBookmarks({
    search: debouncedSearch,
    filter,
    collectionId: labelFilters.collectionId,
    tagId: labelFilters.tagId,
  });
  const update = useUpdateBookmark();
  const remove = useDeleteBookmark();

  const pages = query.data?.pages ?? [];
  const bookmarks = pages.flatMap((p) => p.bookmarks);
  const stats = pages[0]?.stats;
  const filtering = debouncedSearch.length > 0 || filter !== "all" || !!labelFilters.collectionId || !!labelFilters.tagId;

  const patch = (id: string, p: ResourceFlags) => update.mutate({ id, patch: p });
  const handleDelete = (b: Bookmark) => {
    if (window.confirm(`Delete the bookmark "${b.title}"?`)) remove.mutate(b.id);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        title="Bookmarks"
        subtitle="Links you want to read, watch or revisit, all in one place."
        action={
          <PrimaryButton onClick={() => setModal({ open: true, bookmark: null })}>
            <Plus size={18} />
            Save Link
          </PrimaryButton>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Saved Links" value={stats?.total} icon={<BookmarkIcon className="text-violet-400" size={20} />} />
        <StatCard label="Websites" value={stats?.websites} icon={<Globe className="text-blue-400" size={20} />} />
        <StatCard label="Favorites" value={stats?.favorites} icon={<Star className="text-yellow-400" size={20} />} />
        <StatCard label="Archived" value={stats?.archived} icon={<Archive className="text-slate-400" size={20} />} />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput value={search} onChange={setSearch} placeholder="Search bookmarks..." />
        <FilterTabs label="Filter bookmarks" options={FILTERS} value={filter} onChange={setFilter} />
      </div>

      <ActiveLabelFilters {...labelFilters} />
      <ErrorBanner message={update.error?.message ?? remove.error?.message} />

      {query.isPending ? (
        <SkeletonGrid height="h-44" />
      ) : query.isError ? (
        <LoadError message={query.error.message} onRetry={() => void query.refetch()} />
      ) : bookmarks.length > 0 ? (
        <>
          <div className={`grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 ${query.isPlaceholderData ? "opacity-60" : ""}`}>
            {bookmarks.map((b) => (
              <BookmarkCard
                key={b.id}
                bookmark={b}
                onEdit={() => setModal({ open: true, bookmark: b })}
                onPatch={(p) => patch(b.id, p)}
                onDelete={() => handleDelete(b)}
              />
            ))}
          </div>
          <LoadMore hasMore={!!query.hasNextPage} loading={query.isFetchingNextPage} onLoad={() => void query.fetchNextPage()} />
        </>
      ) : (
        <EmptyState
          icon={<BookmarkIcon size={32} />}
          title={filtering ? "No bookmarks found" : "No bookmarks yet"}
          message={filtering ? "Try another search or filter." : "Save your first link: an article, documentation page or video."}
          action={
            !filtering && (
              <PrimaryButton onClick={() => setModal({ open: true, bookmark: null })}>
                <Plus size={16} />
                Save your first link
              </PrimaryButton>
            )
          }
        />
      )}

      {modal.open && (
        <BookmarkFormModal
          key={modal.bookmark?.id ?? "new"}
          bookmark={modal.bookmark}
          defaultCollectionId={labelFilters.collectionId}
          onClose={() => setModal({ open: false })}
        />
      )}
    </div>
  );
}

function BookmarkCard({
  bookmark: b,
  onEdit,
  onPatch,
  onDelete,
}: {
  bookmark: Bookmark;
  onEdit: () => void;
  onPatch: (p: ResourceFlags) => void;
  onDelete: () => void;
}) {
  const archived = b.archivedAt !== null;

  return (
    <article className={`flex flex-col rounded-2xl border border-slate-800 bg-slate-900 p-4 transition hover:border-violet-500/50 sm:p-5 ${archived ? "opacity-75" : ""}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-sm font-bold uppercase text-blue-400">
            {b.domain.charAt(0) || <Globe size={18} />}
          </div>
          <span className="truncate text-xs text-slate-400">{b.domain}</span>
        </div>

        <div className="-mr-2 -mt-1 flex shrink-0 items-center gap-0.5">
          {b.isPinned && <Pin size={16} className="text-blue-400" aria-label="Pinned" />}
          <button
            type="button"
            onClick={() => onPatch({ isFavorite: !b.isFavorite })}
            aria-label={b.isFavorite ? "Remove from favorites" : "Add to favorites"}
            aria-pressed={b.isFavorite}
            className="flex size-9 items-center justify-center rounded-lg transition hover:bg-slate-800"
          >
            <Star size={17} className={b.isFavorite ? "fill-yellow-500 text-yellow-500" : "text-slate-500"} />
          </button>
          <CardMenu
            label="Bookmark options"
            items={[
              { label: "Edit", icon: <Pencil size={15} />, onSelect: onEdit },
              { label: b.isPinned ? "Unpin" : "Pin", icon: <Pin size={15} />, onSelect: () => onPatch({ isPinned: !b.isPinned }), hidden: archived },
              {
                label: archived ? "Restore" : "Archive",
                icon: archived ? <ArchiveRestore size={15} /> : <Archive size={15} />,
                onSelect: () => onPatch({ archived: !archived }),
              },
              { label: "Delete", icon: <Trash2 size={15} />, onSelect: onDelete, danger: true },
            ]}
          />
        </div>
      </div>

      {/* rel=noopener noreferrer: the opened page cannot reach back into MindVault */}
      <a href={b.url} target="_blank" rel="noopener noreferrer" className="group mb-3 flex-1">
        <h2 className="flex items-start gap-1.5 text-lg font-semibold text-white group-hover:text-violet-300">
          <span className="line-clamp-2">{b.title}</span>
          <ExternalLink size={15} className="mt-1.5 shrink-0 opacity-0 transition group-hover:opacity-100" />
        </h2>
        <p className={`mt-2 line-clamp-2 text-sm leading-6 text-slate-400 ${b.description ? "break-words" : "break-all"}`}>{b.description || b.url}</p>
      </a>

      <div className="mb-4">
        <TagChips tags={b.tags} />
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-slate-800 pt-4 text-xs text-slate-500">
        <span>Saved {formatDate(b.createdAt)}</span>
        {b.collection && (
          <span className="flex min-w-0 items-center gap-1 text-slate-400">
            <Folder size={14} className="shrink-0" />
            <span className="truncate">{b.collection.name}</span>
          </span>
        )}
      </div>
    </article>
  );
}

export default Bookmarks;
