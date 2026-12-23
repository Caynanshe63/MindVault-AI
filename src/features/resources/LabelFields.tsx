import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { useCollections } from "../collections/collections.api";
import { useTags } from "../tags/tags.api";
import { colorStyle } from "../../lib/colors";
import { fieldInputClass } from "../../components/ui/Modal";

/** Collection dropdown; "" means no collection. */
export function CollectionSelect({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  const collections = useCollections();
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={fieldInputClass}>
      <option value="">No collection</option>
      {collections.data?.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
}

/** Toggleable tag chips. */
export function TagPicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const tags = useTags();

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-medium text-slate-300">Tags</p>
        <Link to="/tags" className="text-xs text-violet-400 hover:text-violet-300">
          Manage tags
        </Link>
      </div>
      {tags.data && tags.data.length > 0 ? (
        <div role="group" aria-label="Tags" className="flex max-h-32 flex-wrap gap-2 overflow-y-auto">
          {tags.data.map((tag) => {
            const selected = value.includes(tag.id);
            return (
              <button
                key={tag.id}
                type="button"
                aria-pressed={selected}
                onClick={() => onChange(selected ? value.filter((id) => id !== tag.id) : [...value, tag.id])}
                className={`flex items-center gap-1 rounded-full border px-3 py-1 text-xs transition ${
                  selected ? colorStyle(tag.color) : "border-slate-700 text-slate-400 hover:text-white"
                }`}
              >
                {selected && <Check size={12} />}#{tag.name}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-slate-500">
          {tags.isPending ? "Loading tags..." : "No tags yet. Create some on the Tags page."}
        </p>
      )}
    </div>
  );
}

/** Small read-only tag chips for cards. */
export function TagChips({ tags, max = 4 }: { tags: { id: string; name: string; color: string }[]; max?: number }) {
  if (tags.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.slice(0, max).map((tag) => (
        <span key={tag.id} className={`rounded-full border px-2 py-0.5 text-[11px] ${colorStyle(tag.color)}`}>
          #{tag.name}
        </span>
      ))}
      {tags.length > max && <span className="px-1 text-[11px] text-slate-500">+{tags.length - max}</span>}
    </div>
  );
}
