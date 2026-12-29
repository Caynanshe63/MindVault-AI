import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Archive, Library as LibraryIcon, Star } from "lucide-react";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { LoadError } from "../components/ui/feedback";
import { EmptyState, ErrorBanner, FilterTabs, LoadMore, PageHeader, SearchInput } from "../components/ui/list";
import { useCollections } from "../features/collections/collections.api";
import { useTags } from "../features/tags/tags.api";
import { useLibrary, type LibraryParams } from "../features/library/library.api";
import { ResourceRow } from "../features/library/ResourceItem";
import { useOpenResource, useToggleFavorite } from "../features/library/useOpenResource";

const selectClass =
  "w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-3 text-sm text-slate-300 outline-none focus:border-violet-500 sm:w-auto";

/** The knowledge library. With `favoritesOnly` it doubles as the Favorites page. */
function Library({ favoritesOnly = false }: { favoritesOnly?: boolean }) {
  // ?search= lets the top bar's search box land here.
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [type, setType] = useState<LibraryParams["type"]>("all");
  const [collectionId, setCollectionId] = useState("");
  const [tagId, setTagId] = useState("");
  const [sort, setSort] = useState<LibraryParams["sort"]>("updated");
  const [archived, setArchived] = useState(false);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  const collections = useCollections();
  const tags = useTags();
  const query = useLibrary({ type, search: debouncedSearch, collectionId, tagId, favorites: favoritesOnly, archived, sort });
  const { openItem, modal } = useOpenResource();
  const toggleFavorite = useToggleFavorite();

  const pages = query.data?.pages ?? [];
  const items = pages.flatMap((p) => p.items);
  const counts = pages[0]?.counts;
  const filtering = !!debouncedSearch || type !== "all" || !!collectionId || !!tagId || archived;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title={favoritesOnly ? "Favorites" : "Knowledge Library"}
        subtitle={
          favoritesOnly
            ? "The notes, documents and links you starred."
            : "Every note, document and link you have saved, in one place."
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SearchInput value={search} onChange={setSearch} placeholder="Search everything..." />
        <FilterTabs
          label="Resource type"
          value={type}
          onChange={setType}
          options={[
            { value: "all", label: "All", count: counts?.all },
            { value: "note", label: "Notes", count: counts?.note },
            { value: "document", label: "Documents", count: counts?.document },
            { value: "bookmark", label: "Bookmarks", count: counts?.bookmark },
          ]}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
        <select aria-label="Filter by collection" value={collectionId} onChange={(e) => setCollectionId(e.target.value)} className={selectClass}>
          <option value="">All collections</option>
          {collections.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select aria-label="Filter by tag" value={tagId} onChange={(e) => setTagId(e.target.value)} className={selectClass}>
          <option value="">All tags</option>
          {tags.data?.map((t) => (
            <option key={t.id} value={t.id}>
              #{t.name}
            </option>
          ))}
        </select>
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as LibraryParams["sort"])} className={`${selectClass} col-span-2`}>
          <option value="updated">Recently updated</option>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="title">Title A–Z</option>
        </select>
        <label className="col-span-2 flex cursor-pointer items-center gap-2 text-sm text-slate-400">
          <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} className="accent-violet-500" />
          <Archive size={15} /> Show archived
        </label>
      </div>

      <ErrorBanner message={toggleFavorite.error?.message} />

      {query.isPending ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-900" />
          ))}
        </div>
      ) : query.isError ? (
        <LoadError message={query.error.message} onRetry={() => void query.refetch()} />
      ) : items.length > 0 ? (
        <>
          <div className={`divide-y divide-slate-800/70 rounded-2xl border border-slate-800 bg-slate-900 p-2 ${query.isPlaceholderData ? "opacity-60" : ""}`}>
            {items.map((item) => (
              <ResourceRow key={item.id} item={item} onOpen={openItem} onToggleFavorite={(i) => toggleFavorite.mutate(i)} />
            ))}
          </div>
          <LoadMore hasMore={!!query.hasNextPage} loading={query.isFetchingNextPage} onLoad={() => void query.fetchNextPage()} />
        </>
      ) : (
        <EmptyState
          icon={favoritesOnly ? <Star size={32} /> : <LibraryIcon size={32} />}
          title={filtering ? "Nothing matches" : favoritesOnly ? "No favorites yet" : "Your library is empty"}
          message={
            filtering
              ? "Try a different search or remove some filters."
              : favoritesOnly
                ? "Tap the star on any note, document or bookmark to keep it here."
                : "Create a note, upload a document or save a link to get started."
          }
        />
      )}

      {modal}
    </div>
  );
}

export default Library;
