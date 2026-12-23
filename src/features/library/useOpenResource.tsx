import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { invalidateResources } from "../resources/resource-api";
import { DocumentViewerModal } from "../documents/DocumentModals";
import { NoteLoader } from "./NoteLoader";
import type { LibraryItem, ResourceKind } from "./library.api";

const PATHS = { NOTE: "notes", DOCUMENT: "documents", BOOKMARK: "bookmarks" } as const;

/** Opening any resource: bookmarks open the link, notes open the editor, documents the viewer. */
export function useOpenResource() {
  const [open, setOpen] = useState<{ type: "NOTE" | "DOCUMENT"; id: string } | null>(null);

  const openItem = (item: { type: ResourceKind; id: string; url?: string | null }) => {
    if (item.type === "BOOKMARK" && item.url) window.open(item.url, "_blank", "noopener,noreferrer");
    else if (item.type === "NOTE" || item.type === "DOCUMENT") setOpen({ type: item.type, id: item.id });
  };

  const close = () => setOpen(null);
  const modal =
    open?.type === "NOTE" ? <NoteLoader id={open.id} onClose={close} />
    : open?.type === "DOCUMENT" ? <DocumentViewerModal id={open.id} onClose={close} />
    : null;

  return { openItem, modal };
}


/** Favorite toggle that works for any resource type. */
export function useToggleFavorite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (item: LibraryItem) =>
      api(`/${PATHS[item.type]}/${item.id}`, { method: "PATCH", body: { isFavorite: !item.isFavorite } }),
    onSettled: () => invalidateResources(queryClient),
  });
}
