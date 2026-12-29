import { useRef, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Calendar,
  FileText,
  Folder,
  MoreHorizontal,
  Pencil,
  Pin,
  Star,
  Trash2,
} from "lucide-react";
import type { Note, NotePatch } from "./notes.api";
import { useDismiss } from "../../hooks/useDismiss";
import { TagChips } from "../resources/LabelFields";

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "2-digit", year: "numeric" });

type NoteCardProps = {
  note: Note;
  onEdit: (note: Note) => void;
  onPatch: (id: string, patch: NotePatch) => void;
  onDelete: (note: Note) => void;
};

const menuItemClass =
  "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 hover:text-white";

export function NoteCard({ note, onEdit, onPatch, onDelete }: NoteCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const archived = note.archivedAt !== null;

  useDismiss(menuRef, menuOpen, () => setMenuOpen(false));

  const act = (fn: () => void) => () => {
    setMenuOpen(false);
    fn();
  };

  return (
    <article
      className={`group relative flex flex-col rounded-2xl border border-slate-800 bg-slate-900 p-4 transition hover:border-violet-500/50 sm:p-5 ${
        archived ? "opacity-75" : ""
      }`}
    >
      <div className="mb-3 flex items-start justify-between sm:mb-5">
        <div className="flex min-w-0 items-center gap-2">
          <div className="rounded-lg bg-violet-500/10 p-2 text-violet-400">
            <FileText size={19} />
          </div>
          {note.category && <span className="truncate text-xs text-slate-400">{note.category}</span>}
        </div>

        <div className="-mr-2 -mt-1 flex items-center gap-0.5 text-slate-500">
          {note.isPinned && <Pin size={16} className="text-blue-400" aria-label="Pinned" />}

          <button
            type="button"
            onClick={() => onPatch(note.id, { isFavorite: !note.isFavorite })}
            aria-label={note.isFavorite ? "Remove from favorites" : "Add to favorites"}
            aria-pressed={note.isFavorite}
            className="flex size-9 items-center justify-center rounded-lg transition hover:bg-slate-800"
          >
            <Star size={17} className={note.isFavorite ? "fill-yellow-500 text-yellow-500" : "text-slate-500"} />
          </button>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="Note options"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="flex size-9 items-center justify-center rounded-lg transition hover:bg-slate-800 hover:text-white"
            >
              <MoreHorizontal size={19} />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-9 z-20 w-44 rounded-xl border border-slate-700 bg-slate-800 p-2 shadow-xl"
              >
                <button type="button" role="menuitem" onClick={act(() => onEdit(note))} className={menuItemClass}>
                  <Pencil size={15} />
                  Edit Note
                </button>

                {!archived && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={act(() => onPatch(note.id, { isPinned: !note.isPinned }))}
                    className={menuItemClass}
                  >
                    <Pin size={15} />
                    {note.isPinned ? "Unpin Note" : "Pin Note"}
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={act(() => onPatch(note.id, { archived: !archived }))}
                  className={menuItemClass}
                >
                  {archived ? <ArchiveRestore size={15} /> : <Archive size={15} />}
                  {archived ? "Restore Note" : "Archive Note"}
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={act(() => onDelete(note))}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-400 hover:bg-slate-700"
                >
                  <Trash2 size={15} />
                  Delete Note
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <button type="button" onClick={() => onEdit(note)} className="mb-6 flex-1 text-left">
        <h2 className="mb-3 line-clamp-2 text-lg font-semibold text-white">{note.title}</h2>
        {note.content ? (
          <p className="line-clamp-3 whitespace-pre-line text-sm leading-6 text-slate-400">{note.content}</p>
        ) : (
          <p className="text-sm italic text-slate-600">No content</p>
        )}
      </button>

      {note.tags.length > 0 && (
        <div className="-mt-2 mb-4">
          <TagChips tags={note.tags} />
        </div>
      )}

      <div className="flex items-center justify-between gap-3 border-t border-slate-800 pt-4">
        <span className="flex items-center gap-2 text-xs text-slate-500" title={`Created ${dateFormat.format(new Date(note.createdAt))}`}>
          <Calendar size={14} />
          {dateFormat.format(new Date(note.updatedAt))}
        </span>

        {note.collection && (
          <span className="flex min-w-0 items-center gap-1 text-xs text-slate-400" title="Collection">
            <Folder size={14} className="shrink-0" />
            <span className="truncate">{note.collection.name}</span>
          </span>
        )}
      </div>
    </article>
  );
}
