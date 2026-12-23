import { Folder, Hash } from "lucide-react";
import { useCollections } from "../collections/collections.api";
import { useTags } from "../tags/tags.api";
import { FilterChip } from "../../components/ui/list";
import type { useLabelFilters } from "./useLabelFilters";


export function ActiveLabelFilters({
  collectionId,
  tagId,
  clear,
}: ReturnType<typeof useLabelFilters>) {
  const collections = useCollections();
  const tags = useTags();
  if (!collectionId && !tagId) return null;

  const collection = collections.data?.find((c) => c.id === collectionId);
  const tag = tags.data?.find((t) => t.id === tagId);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-slate-400">Filtered by:</span>
      {collectionId && (
        <FilterChip icon={<Folder size={14} />} label={collection?.name ?? "Collection"} onClear={() => clear("collection")} />
      )}
      {tagId && <FilterChip icon={<Hash size={14} />} label={tag?.name ?? "Tag"} onClear={() => clear("tag")} />}
    </div>
  );
}
