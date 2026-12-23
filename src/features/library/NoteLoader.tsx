import { NoteFormModal } from "../notes/NoteFormModal";
import { useNote } from "./library.api";

/** Fetches the full note (library items only carry a snippet), then opens the editor. */
export function NoteLoader({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: note } = useNote(id);
  return note ? <NoteFormModal note={note} onClose={onClose} /> : null;
}
