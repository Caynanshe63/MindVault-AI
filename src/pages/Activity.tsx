import { History } from "lucide-react";
import { useActivity } from "../features/dashboard/dashboard.api";
import { ActivityRow } from "../features/dashboard/ActivityRow";
import { LoadError } from "../components/ui/feedback";
import { EmptyState, LoadMore, PageHeader } from "../components/ui/list";

function Activity() {
  const query = useActivity();
  const items = query.data?.pages.flatMap((p) => p.activity) ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader title="Activity" subtitle="Everything you created, changed, archived or deleted." />

      {query.isPending ? (
        <div className="h-96 animate-pulse rounded-2xl bg-slate-900" />
      ) : query.isError ? (
        <LoadError message={query.error.message} onRetry={() => void query.refetch()} />
      ) : items.length > 0 ? (
        <>
          <div className="divide-y divide-slate-800 rounded-2xl border border-slate-800 bg-slate-900 px-5">
            {items.map((a) => (
              <ActivityRow key={a.id} item={a} />
            ))}
          </div>
          <LoadMore hasMore={!!query.hasNextPage} loading={query.isFetchingNextPage} onLoad={() => void query.fetchNextPage()} />
        </>
      ) : (
        <EmptyState icon={<History size={32} />} title="No activity yet" message="Your actions will appear here as you build your knowledge vault." />
      )}
    </div>
  );
}

export default Activity;
