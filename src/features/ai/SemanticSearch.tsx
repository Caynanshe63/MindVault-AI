import { useState } from "react";
import { Search } from "lucide-react";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { kindMeta } from "../library/kind-meta";
import { useSemanticSearch, type SemanticResult } from "./ai.api";

/** Finds saved items by meaning rather than exact words ("how do I deploy" finds "kubectl rollout"). */
export function SemanticSearch({ onOpen }: { onOpen: (result: SemanticResult) => void }) {
  const [query, setQuery] = useState("");
  const debounced = useDebouncedValue(query.trim(), 500);
  const search = useSemanticSearch(debounced, true);
  const results = search.data ?? [];

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Describe what you're looking for..."
          aria-label="Search by meaning"
          className="w-full rounded-xl border border-slate-800 bg-slate-900 py-3 pl-11 pr-4 text-sm text-white outline-none placeholder:text-slate-500 focus:border-violet-500"
        />
      </div>

      {search.error && <p className="text-sm text-red-400">{search.error.message}</p>}

      {debounced.length < 2 ? (
        <p className="py-10 text-center text-sm text-slate-500">Search finds items by meaning, even when they use different words.</p>
      ) : search.isPending ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-slate-900" />
          ))}
        </div>
      ) : results.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">Nothing in your knowledge matches that yet.</p>
      ) : (
        <ul className={`space-y-2 ${search.isFetching ? "opacity-60" : ""}`}>
          {results.map((r) => {
            const meta = kindMeta[r.resourceType];
            const Icon = meta.icon;
            return (
              <li key={r.resourceId}>
                <button
                  type="button"
                  onClick={() => onOpen(r)}
                  className="flex w-full items-start gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 text-left transition hover:border-violet-500/50"
                >
                  <span className={`rounded-lg p-2 ${meta.style}`}>
                    <Icon size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-white">{r.title}</span>
                      {r.pageNumber !== null && <span className="shrink-0 text-xs text-slate-500">p. {r.pageNumber}</span>}
                    </span>
                    <span className="mt-1 line-clamp-2 block text-xs leading-5 text-slate-400">{r.snippet}</span>
                  </span>
                  <span className="shrink-0 text-xs text-slate-500">{Math.round(r.score * 100)}%</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
