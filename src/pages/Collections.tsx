import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, FileText, Folder, MoreHorizontal, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { colorStyle } from "../lib/colors";
import { LoadError, StatCard } from "../components/ui/feedback";
import { useDismiss } from "../hooks/useDismiss";
import { useCollections, useDeleteCollection, type Collection } from "../features/collections/collections.api";
import { CollectionFormModal } from "../features/collections/CollectionFormModal";
import { collectionIcons } from "../features/collections/collection-icons";

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "2-digit", year: "numeric" });

type ModalState = { open: false } | { open: true; collection: Collection | null };

function Collections() {
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<ModalState>({ open: false });
  const collectionsQuery = useCollections();
  const deleteCollection = useDeleteCollection();

  const collections = useMemo(() => collectionsQuery.data ?? [], [collectionsQuery.data]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return collections;
    return collections.filter(
      (c) => c.name.toLowerCase().includes(query) || c.description?.toLowerCase().includes(query),
    );
  }, [collections, search]);

  const totalResources = collections.reduce((sum, c) => sum + c.resourceCount, 0);

  const handleDelete = (collection: Collection) => {
    const message =
      collection.resourceCount > 0
        ? `Delete "${collection.name}"? Its ${collection.resourceCount} resource(s) will be kept but no longer belong to a collection.`
        : `Delete "${collection.name}"?`;
    if (window.confirm(message)) deleteCollection.mutate(collection.id);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">Collections</h1>
          <p className="mt-2 text-sm text-slate-400">Organize your knowledge into meaningful groups.</p>
        </div>

        <button
          type="button"
          onClick={() => setModal({ open: true, collection: null })}
          className="flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-500"
        >
          <Plus size={18} />
          New Collection
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard label="Total Collections" value={collectionsQuery.isSuccess ? collections.length : undefined} icon={<Folder className="text-violet-400" size={21} />} />
        <StatCard label="Resources Organized" value={collectionsQuery.isSuccess ? totalResources : undefined} icon={<FileText className="text-blue-400" size={21} />} />
      </div>

      {/* Search */}
      <div className="relative w-full sm:max-w-md">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search collections..."
          aria-label="Search collections"
          className="w-full rounded-xl border border-slate-800 bg-slate-900 py-3 pl-11 pr-4 text-sm text-white outline-none placeholder:text-slate-500 focus:border-violet-500"
        />
      </div>

      {deleteCollection.error && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {deleteCollection.error.message}
        </div>
      )}

      {/* Grid */}
      {collectionsQuery.isPending ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="h-52 animate-pulse rounded-2xl border border-slate-800 bg-slate-900" />
          ))}
        </div>
      ) : collectionsQuery.isError ? (
        <LoadError message={collectionsQuery.error.message} onRetry={() => void collectionsQuery.refetch()} />
      ) : filtered.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((collection) => (
            <CollectionCard
              key={collection.id}
              collection={collection}
              onEdit={() => setModal({ open: true, collection })}
              onDelete={() => handleDelete(collection)}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-700 py-16 text-center">
          <Folder className="mx-auto mb-3 text-slate-500" size={32} />
          <h2 className="font-semibold text-white">{collections.length === 0 ? "No collections yet" : "No collections found"}</h2>
          <p className="mt-2 text-sm text-slate-400">
            {collections.length === 0
              ? "Create a collection to group related notes, documents and links."
              : "Try another search term."}
          </p>
          {collections.length === 0 && (
            <button
              type="button"
              onClick={() => setModal({ open: true, collection: null })}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
            >
              <Plus size={16} />
              Create your first collection
            </button>
          )}
        </div>
      )}

      {modal.open && (
        <CollectionFormModal
          key={modal.collection?.id ?? "new"}
          collection={modal.collection}
          onClose={() => setModal({ open: false })}
        />
      )}
    </div>
  );
}

function CollectionCard({ collection, onEdit, onDelete }: { collection: Collection; onEdit: () => void; onDelete: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useDismiss(menuRef, menuOpen, () => setMenuOpen(false));
  const Icon = collectionIcons[collection.icon] ?? collectionIcons.book;

  return (
    <article className="relative flex flex-col rounded-2xl border border-slate-800 bg-slate-900 p-5 transition hover:border-violet-500/50">
      <div className="mb-5 flex items-start justify-between">
        <div className={`rounded-xl border p-3 ${colorStyle(collection.color)}`}>
          <Icon size={23} />
        </div>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Collection options"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-800 hover:text-white"
          >
            <MoreHorizontal size={20} />
          </button>

          {menuOpen && (
            <div role="menu" className="absolute right-0 top-10 z-20 w-44 rounded-xl border border-slate-700 bg-slate-800 p-2 shadow-xl">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onEdit();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 hover:text-white"
              >
                <Pencil size={15} />
                Rename / Edit
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onDelete();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-400 hover:bg-slate-700"
              >
                <Trash2 size={15} />
                Delete
              </button>
            </div>
          )}
        </div>
      </div>

      <Link to={`/notes?collection=${collection.id}`} className="flex-1 rounded-lg focus-visible:outline-2 focus-visible:outline-violet-500">
        <h2 className="truncate text-lg font-semibold text-white">{collection.name}</h2>
        <p className="mt-2 line-clamp-2 min-h-12 text-sm leading-6 text-slate-400">
          {collection.description || "No description provided."}
        </p>
      </Link>

      <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-4">
        <span className="flex items-center gap-2 text-xs text-slate-400">
          <FileText size={15} />
          {collection.resourceCount} {collection.resourceCount === 1 ? "resource" : "resources"}
        </span>
        <span className="flex items-center gap-2 text-xs text-slate-500">
          <Calendar size={14} />
          {dateFormat.format(new Date(collection.createdAt))}
        </span>
      </div>
    </article>
  );
}

export default Collections;
