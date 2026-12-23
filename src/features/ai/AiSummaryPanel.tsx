import { RefreshCw, Sparkles } from "lucide-react";
import { timeAgo } from "../../lib/format";
import { useAiStatus, useSummarize, useSummary } from "./ai.api";
import { Markdown } from "./Markdown";

/** AI summary of one note or document: shows the saved one, or offers to create it. */
export function AiSummaryPanel({ resourceId }: { resourceId: string }) {
  const status = useAiStatus();
  const configured = status.data?.configured ?? false;
  const summary = useSummary(resourceId, configured);
  const summarize = useSummarize(resourceId);

  if (!configured) return null;

  const saved = summary.data?.summary;
  const remaining = status.data ? status.data.usage.limit - status.data.usage.used : null;

  return (
    <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-medium text-violet-200">
          <Sparkles size={16} /> AI summary
          {summary.data?.summarizedAt && <span className="text-xs font-normal text-slate-500">· {timeAgo(summary.data.summarizedAt)}</span>}
        </p>
        <button
          type="button"
          onClick={() => summarize.mutate()}
          disabled={summarize.isPending || remaining === 0}
          className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 px-3 py-1.5 text-xs font-medium text-violet-200 transition hover:bg-violet-500/20 disabled:opacity-50"
        >
          {saved ? <RefreshCw size={13} className={summarize.isPending ? "animate-spin" : ""} /> : <Sparkles size={13} />}
          {summarize.isPending ? "Summarizing..." : saved ? "Regenerate" : "Summarize"}
        </button>
      </div>

      {summarize.error && <p className="mt-3 text-sm text-red-400">{summarize.error.message}</p>}
      {remaining === 0 && !summarize.error && <p className="mt-3 text-xs text-amber-300">You've used today's AI requests. Try again tomorrow.</p>}

      {summary.isPending ? (
        <div className="mt-3 h-12 animate-pulse rounded-lg bg-slate-800/60" />
      ) : saved ? (
        <div className="mt-3">
          <Markdown text={saved} />
        </div>
      ) : (
        <p className="mt-2 text-xs text-slate-400">Get a short overview and the key points. Uses one AI request.</p>
      )}
    </div>
  );
}
