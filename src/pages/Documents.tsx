import { useState } from "react";
import { AlertTriangle, Archive, ArchiveRestore, Download, Eye, FileText, Files, Folder, HardDrive, Pencil, Pin, Plus, Star, Trash2 } from "lucide-react";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { LoadError, StatCard } from "../components/ui/feedback";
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
import { TagChips } from "../features/resources/LabelFields";
import { ActiveLabelFilters } from "../features/resources/label-filters";
import { useLabelFilters } from "../features/resources/useLabelFilters";
import type { ResourceFilter, ResourceFlags } from "../features/resources/resource-api";
import { downloadUrl, useDeleteDocument, useDocuments, useUpdateDocument, type DocumentItem } from "../features/documents/documents.api";
import { DocumentViewerModal, EditDocumentModal, UploadDocumentModal } from "../features/documents/DocumentModals";
import { formatBytes, formatDate } from "../lib/format";

const FILTERS: { value: ResourceFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pinned", label: "Pinned" },
  { value: "favorites", label: "Favorites" },
  { value: "archived", label: "Archived" },
];

type ModalState =
  | { kind: "none" }
  | { kind: "upload" }
  | { kind: "edit"; doc: DocumentItem }
  | { kind: "view"; id: string };

function Documents() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ResourceFilter>("all");
  const [modal, setModal] = useState<ModalState>({ kind: "none" });
  const labelFilters = useLabelFilters();
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  const query = useDocuments({ search: debouncedSearch, filter, collectionId: labelFilters.collectionId, tagId: labelFilters.tagId });
  const update = useUpdateDocument();
  const remove = useDeleteDocument();

  const pages = query.data?.pages ?? [];
  const documents = pages.flatMap((p) => p.documents);
  const stats = pages[0]?.stats;
  const filtering = debouncedSearch.length > 0 || filter !== "all" || !!labelFilters.collectionId || !!labelFilters.tagId;
  const storagePct = stats ? Math.min(100, (stats.storageUsedBytes / stats.storageLimitBytes) * 100) : 0;

  const patch = (id: string, p: ResourceFlags) => update.mutate({ id, patch: p });
  const handleDelete = (d: DocumentItem) => {
    if (window.confirm(`Delete "${d.title}"? The file will be removed permanently.`)) remove.mutate(d.id);
  };
  const close = () => setModal({ kind: "none" });

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        title="Documents"
        subtitle="Upload PDFs and text files. Their content becomes searchable."
        action={
          <PrimaryButton onClick={() => setModal({ kind: "upload" })}>
            <Plus size={18} />
            Upload Document
          </PrimaryButton>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Documents" value={stats?.total} icon={<Files className="text-violet-400" size={20} />} />
        <StatCard label="Favorites" value={stats?.favorites} icon={<Star className="text-yellow-400" size={20} />} />
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-400">Storage</p>
            <HardDrive className="text-blue-400" size={20} />
          </div>
          <p className="mt-3 text-lg font-bold text-white">
            {stats ? `${formatBytes(stats.storageUsedBytes)} / ${formatBytes(stats.storageLimitBytes)}` : "—"}
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800" role="progressbar" aria-valuenow={Math.round(storagePct)} aria-valuemin={0} aria-valuemax={100} aria-label="Storage used">
            <div className={`h-full rounded-full ${storagePct > 90 ? "bg-red-500" : "bg-violet-500"}`} style={{ width: `${storagePct}%` }} />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput value={search} onChange={setSearch} placeholder="Search titles and file contents..." />
        <FilterTabs label="Filter documents" options={FILTERS} value={filter} onChange={setFilter} />
      </div>

      <ActiveLabelFilters {...labelFilters} />
      <ErrorBanner message={update.error?.message ?? remove.error?.message} />

      {query.isPending ? (
        <SkeletonGrid height="h-44" />
      ) : query.isError ? (
        <LoadError message={query.error.message} onRetry={() => void query.refetch()} />
      ) : documents.length > 0 ? (
        <>
          <div className={`grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 ${query.isPlaceholderData ? "opacity-60" : ""}`}>
            {documents.map((d) => (
              <DocumentCard
                key={d.id}
                doc={d}
                onView={() => setModal({ kind: "view", id: d.id })}
                onEdit={() => setModal({ kind: "edit", doc: d })}
                onPatch={(p) => patch(d.id, p)}
                onDelete={() => handleDelete(d)}
              />
            ))}
          </div>
          <LoadMore hasMore={!!query.hasNextPage} loading={query.isFetchingNextPage} onLoad={() => void query.fetchNextPage()} />
        </>
      ) : (
        <EmptyState
          icon={<Files size={32} />}
          title={filtering ? "No documents found" : "No documents yet"}
          message={filtering ? "Try another search or filter." : "Upload a PDF or text file. MindVault extracts its text so you can search it."}
          action={
            !filtering && (
              <PrimaryButton onClick={() => setModal({ kind: "upload" })}>
                <Plus size={16} />
                Upload your first document
              </PrimaryButton>
            )
          }
        />
      )}

      {modal.kind === "upload" && (
        <UploadDocumentModal maxFileBytes={stats?.maxFileBytes} defaultCollectionId={labelFilters.collectionId} onClose={close} />
      )}
      {modal.kind === "edit" && <EditDocumentModal key={modal.doc.id} document={modal.doc} onClose={close} />}
      {modal.kind === "view" && <DocumentViewerModal id={modal.id} onClose={close} />}
    </div>
  );
}

function DocumentCard({
  doc: d,
  onView,
  onEdit,
  onPatch,
  onDelete,
}: {
  doc: DocumentItem;
  onView: () => void;
  onEdit: () => void;
  onPatch: (p: ResourceFlags) => void;
  onDelete: () => void;
}) {
  const archived = d.archivedAt !== null;
  const isPdf = d.mimeType === "application/pdf";

  return (
    <article className={`flex flex-col rounded-2xl border border-slate-800 bg-slate-900 p-4 transition hover:border-violet-500/50 sm:p-5 ${archived ? "opacity-75" : ""}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className={`rounded-lg p-2 ${isPdf ? "bg-rose-500/10 text-rose-400" : "bg-emerald-500/10 text-emerald-400"}`}>
            <FileText size={19} />
          </div>
          <span className="text-xs font-medium uppercase text-slate-400">{isPdf ? "PDF" : d.fileName.split(".").pop()}</span>
          {d.status === "FAILED" && (
            <span title={d.errorMessage ?? "Text extraction failed"} className="flex items-center gap-1 text-xs text-amber-400">
              <AlertTriangle size={13} /> No text
            </span>
          )}
        </div>

        <div className="-mr-2 -mt-1 flex shrink-0 items-center gap-0.5">
          {d.isPinned && <Pin size={16} className="text-blue-400" aria-label="Pinned" />}
          <button
            type="button"
            onClick={() => onPatch({ isFavorite: !d.isFavorite })}
            aria-label={d.isFavorite ? "Remove from favorites" : "Add to favorites"}
            aria-pressed={d.isFavorite}
            className="flex size-9 items-center justify-center rounded-lg transition hover:bg-slate-800"
          >
            <Star size={17} className={d.isFavorite ? "fill-yellow-500 text-yellow-500" : "text-slate-500"} />
          </button>
          <CardMenu
            label="Document options"
            items={[
              { label: "View", icon: <Eye size={15} />, onSelect: onView },
              { label: "Download", icon: <Download size={15} />, onSelect: () => window.location.assign(downloadUrl(d.id)) },
              { label: "Edit details", icon: <Pencil size={15} />, onSelect: onEdit },
              { label: d.isPinned ? "Unpin" : "Pin", icon: <Pin size={15} />, onSelect: () => onPatch({ isPinned: !d.isPinned }), hidden: archived },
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

      <button type="button" onClick={onView} className="mb-3 flex-1 text-left">
        <h2 className="line-clamp-2 text-lg font-semibold text-white">{d.title}</h2>
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-400">{d.description || d.fileName}</p>
      </button>

      <div className="mb-4">
        <TagChips tags={d.tags} />
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-slate-800 pt-4 text-xs text-slate-500">
        <span>
          {formatBytes(d.sizeBytes)}
          {d.pageCount !== null && ` · ${d.pageCount} ${d.pageCount === 1 ? "page" : "pages"}`} · {formatDate(d.createdAt)}
        </span>
        {d.collection && (
          <span className="flex min-w-0 items-center gap-1 text-slate-400">
            <Folder size={14} className="shrink-0" />
            <span className="truncate">{d.collection.name}</span>
          </span>
        )}
      </div>
    </article>
  );
}

export default Documents;
