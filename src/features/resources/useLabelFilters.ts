import { useSearchParams } from "react-router-dom";

/** `?collection=` / `?tag=` URL filters, so Collections and Tags pages can deep-link into any list. */
export function useLabelFilters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const collectionId = searchParams.get("collection");
  const tagId = searchParams.get("tag");

  const clear = (key: "collection" | "tag") =>
    setSearchParams((params) => {
      params.delete(key);
      return params;
    });

  return { collectionId, tagId, clear };
}
