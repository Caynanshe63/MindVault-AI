import { useState } from "react";
import { Archive, FileText, Pin, Plus, Search, Star } from "lucide-react";
import { StatCard } from "../components/ui/feedback";
import { ActiveLabelFilters } from "../features/resources/label-filters";
import { useLabelFilters } from "../features/resources/useLabelFilters";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { NoteCard } from "../features/notes/NoteCard";
import { NoteFormModal } from "../features/notes/NoteFormModal";
import {
  useDeleteNote,
  useNotes,
  useUpdateNote,
  type Note,
  type NoteFilter,
  type NotePatch,
} from "../features/notes/notes.api";

const FILTERS: { value: NoteFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pinned", label: "Pinned" },
  { value: "favorites", label: "Favorites" },
  { value: "archived", label: "Archived" },
];

type ModalState = { open: false } | { open: true; note: Note | null };

function Notes() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<NoteFilter>("all");
  const [modal, setModal] = useState<ModalState>({ open: false });

  // Collection / tag filters live in the URL so Collections and Tags pages can link here.
  const labelFilters = useLabelFilters();
  const { collectionId, tagId } = labelFilters;

  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const notesQuery = useNotes({ search: debouncedSearch, filter, collectionId, tagId });
  const updateNote = useUpdateNote();
  const deleteNote = useDeleteNote();

  const pages = notesQuery.data?.pages ?? [];
  const notes = pages.flatMap((page) => page.notes);
  const stats = pages[0]?.stats;
  const matching = pages[0]?.pagination.total ?? 0;

  const handlePatch = (id: string, patch: NotePatch) => updateNote.mutate({ id, patch });

  const handleDelete = (note: Note) => {
    if (!window.confirm(`Delete "${note.title}"? This cannot be undone.`)) return;
    deleteNote.mutate(note.id);
  };

  const mutationError = updateNote.error ?? deleteNote.error;

  return (
    <div className="mx-auto max-w-7xl space-y-8">

      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">My Notes</h1>
          <p className="mt-2 text-sm text-slate-400">
            Capture your thoughts, organize your ideas, and build your knowledge.
          </p>
        </div>

        <button
          onClick={() => setModal({ open: true, note: null })}
          type="button"
          className="flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-500"
        >
          <Plus size={18} />
          New Note
        </button>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total Notes" value={stats?.total} icon={<FileText className="text-violet-400" size={20} />} />
        <StatCard label="Pinned Notes" value={stats?.pinned} icon={<Pin className="text-blue-400" size={20} />} />
        <StatCard label="Favorites" value={stats?.favorites} icon={<Star className="text-yellow-400" size={20} />} />
        <StatCard label="Archived" value={stats?.archived} icon={<Archive className="text-slate-400" size={20} />} />
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search your notes..."
              aria-label="Search notes"
              className="w-full rounded-xl border border-slate-800 bg-slate-900 py-3 pl-11 pr-4 text-sm text-white outline-none placeholder:text-slate-500 focus:border-violet-500"
            />
          </div>

          <div role="tablist" aria-label="Filter notes" className="flex flex-wrap gap-1 rounded-xl border border-slate-800 bg-slate-900 p-1">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                role="tab"
                aria-selected={filter === f.value}
                onClick={() => setFilter(f.value)}
                className={`rounded-lg px-3 py-2 text-sm transition ${
                  filter === f.value ? "bg-violet-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {notesQuery.isSuccess && (
          <p className="text-sm text-slate-400">
            {matching} {matching === 1 ? "note" : "notes"} found
          </p>
        )}
      </div>

      <ActiveLabelFilters {...labelFilters} />

      {mutationError && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {mutationError.message}
        </div>
      )}

      {/* Notes Grid */}
      {notesQuery.isPending ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-56 animate-pulse rounded-2xl border border-slate-800 bg-slate-900" />
          ))}
        </div>
      ) : notesQuery.isError ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 py-16 text-center">
          <h2 className="font-semibold text-white">Could not load your notes</h2>
          <p className="mt-2 text-sm text-slate-400">{notesQuery.error.message}</p>
          <button
            type="button"
            onClick={() => void notesQuery.refetch()}
            className="mt-5 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
          >
            Try again
          </button>
        </div>
      ) : notes.length > 0 ? (
        <>
          <div
            className={`grid grid-cols-1 gap-5 transition-opacity md:grid-cols-2 xl:grid-cols-3 ${
              notesQuery.isPlaceholderData ? "opacity-60" : ""
            }`}
          >
            {notes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                onEdit={(n) => setModal({ open: true, note: n })}
                onPatch={handlePatch}
                onDelete={handleDelete}
              />
            ))}
          </div>

          {notesQuery.hasNextPage && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => void notesQuery.fetchNextPage()}
                disabled={notesQuery.isFetchingNextPage}
                className="rounded-xl border border-slate-700 px-5 py-3 text-sm font-medium text-slate-300 transition hover:bg-slate-800 disabled:opacity-60"
              >
                {notesQuery.isFetchingNextPage ? "Loading..." : "Load more"}
              </button>
            </div>
          )}
        </>
      ) : (
        <EmptyState
          searching={debouncedSearch.length > 0 || !!collectionId || !!tagId}
          filter={filter}
          onCreate={() => setModal({ open: true, note: null })}
        />
      )}

      {modal.open && (
        <NoteFormModal
          key={modal.note?.id ?? "new"}
          note={modal.note}
          defaultCollectionId={collectionId}
          onClose={() => setModal({ open: false })}
        />
      )}
    </div>
  );
}

function EmptyState({ searching, filter, onCreate }: { searching: boolean; filter: NoteFilter; onCreate: () => void }) {
  const firstNote = !searching && filter === "all";

  const message = searching
    ? "Try another search term."
    : filter === "archived"
      ? "Notes you archive will appear here."
      : filter === "pinned"
        ? "Pin important notes to keep them at the top."
        : filter === "favorites"
          ? "Star a note to add it to your favorites."
          : "Capture your first idea to start building your knowledge vault.";

  return (
    <div className="rounded-2xl border border-dashed border-slate-700 py-16 text-center">
      <FileText className="mx-auto mb-3 text-slate-500" size={32} />
      <h2 className="font-semibold text-white">{firstNote ? "No notes yet" : "No notes found"}</h2>
      <p className="mt-2 text-sm text-slate-400">{message}</p>
      {firstNote && (
        <button
          type="button"
          onClick={onCreate}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
        >
          <Plus size={16} />
          Create your first note
        </button>
      )}
    </div>
  );
}

export default Notes;
