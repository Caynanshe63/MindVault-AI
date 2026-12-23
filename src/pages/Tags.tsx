import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FileText, Hash, Pencil, Plus, Search, Tags as TagsIcon, Trash2 } from "lucide-react";
import { colorStyle } from "../lib/colors";
import { LoadError, StatCard } from "../components/ui/feedback";
import { useDeleteTag, useTags, type Tag } from "../features/tags/tags.api";
import { TagFormModal } from "../features/tags/TagFormModal";

type ModalState = { open: false } | { open: true; tag: Tag | null };

function Tags() {
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<ModalState>({ open: false });
  const tagsQuery = useTags();
  const deleteTag = useDeleteTag();

  const tags = useMemo(() => tagsQuery.data ?? [], [tagsQuery.data]);

  const filtered = useMemo(() => {
    const query = search.trim().replace(/^#+/, "").toLowerCase();
    return query ? tags.filter((t) => t.name.toLowerCase().includes(query)) : tags;
  }, [tags, search]);

  const taggedUses = tags.reduce((sum, t) => sum + t.resourceCount, 0);

  const handleDelete = (tag: Tag) => {
    const message =
      tag.resourceCount > 0
        ? `Delete #${tag.name}? It will be removed from ${tag.resourceCount} resource(s). The resources themselves are kept.`
        : `Delete #${tag.name}?`;
    if (window.confirm(message)) deleteTag.mutate(tag.id);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">Tags</h1>
          <p className="mt-2 text-sm text-slate-400">Label your resources so related knowledge is easy to find.</p>
        </div>

        <button
          type="button"
          onClick={() => setModal({ open: true, tag: null })}
          className="flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-500"
        >
          <Plus size={18} />
          New Tag
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard label="Total Tags" value={tagsQuery.isSuccess ? tags.length : undefined} icon={<TagsIcon size={21} className="text-violet-400" />} />
        <StatCard label="Tag Uses" value={tagsQuery.isSuccess ? taggedUses : undefined} icon={<FileText size={21} className="text-blue-400" />} />
      </div>

      {/* Search */}
      <div className="relative w-full sm:max-w-md">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search tags..."
          aria-label="Search tags"
          className="w-full rounded-xl border border-slate-800 bg-slate-900 py-3 pl-11 pr-4 text-sm text-white outline-none placeholder:text-slate-500 focus:border-violet-500"
        />
      </div>

      {deleteTag.error && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {deleteTag.error.message}
        </div>
      )}

      {/* Grid */}
      {tagsQuery.isPending ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl border border-slate-800 bg-slate-900" />
          ))}
        </div>
      ) : tagsQuery.isError ? (
        <LoadError message={tagsQuery.error.message} onRetry={() => void tagsQuery.refetch()} />
      ) : filtered.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((tag) => (
            <div
              key={tag.id}
              className="flex items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 transition hover:border-violet-500/50"
            >
              <Link to={`/notes?tag=${tag.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                <div className={`rounded-xl border p-2.5 ${colorStyle(tag.color)}`}>
                  <Hash size={18} />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-semibold text-white">{tag.name}</h2>
                  <p className="mt-1 text-xs text-slate-400">
                    {tag.resourceCount} {tag.resourceCount === 1 ? "resource" : "resources"}
                  </p>
                </div>
              </Link>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModal({ open: true, tag })}
                  aria-label={`Edit tag ${tag.name}`}
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                >
                  <Pencil size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(tag)}
                  aria-label={`Delete tag ${tag.name}`}
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-red-500/10 hover:text-red-400"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-700 py-16 text-center">
          <TagsIcon className="mx-auto mb-3 text-slate-500" size={32} />
          <h2 className="font-semibold text-white">{tags.length === 0 ? "No tags yet" : "No tags found"}</h2>
          <p className="mt-2 text-sm text-slate-400">
            {tags.length === 0 ? "Create tags like #react or #ideas to label your notes." : "Try another search term."}
          </p>
          {tags.length === 0 && (
            <button
              type="button"
              onClick={() => setModal({ open: true, tag: null })}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
            >
              <Plus size={16} />
              Create your first tag
            </button>
          )}
        </div>
      )}

      {modal.open && (
        <TagFormModal key={modal.tag?.id ?? "new"} tag={modal.tag} onClose={() => setModal({ open: false })} />
      )}
    </div>
  );
}

export default Tags;
