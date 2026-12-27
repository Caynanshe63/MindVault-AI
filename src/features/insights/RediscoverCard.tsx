import { useState } from "react";
import { ArrowRight, History, Link2, Shuffle, Sparkles } from "lucide-react";
import { useRediscover } from "./insights.api";
import { kindMeta } from "../library/kind-meta";
import { useOpenResource } from "../library/useOpenResource";
import type { LibraryItem } from "../library/library.api";
import { colorStyle } from "../../lib/colors";

function savedAgo(createdAt: string) {
  const days = Math.floor((Date.now() - new Date(createdAt).getTime()) / 86_400_000);
  if (days < 1) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  if (days < 365) return `${Math.round(days / 30)} months ago`;
  const years = Math.round(days / 365);
  return years === 1 ? "a year ago" : `${years} years ago`;
}

/** A forgotten item from the user's vault, plus what it connects to. Changes every day. */
export function RediscoverCard() {
  const [shuffle, setShuffle] = useState(0);
  const { data, isPending, isFetching } = useRediscover(shuffle);
  const { openItem, modal } = useOpenResource();

  if (isPending) return <div className="h-44 animate-pulse rounded-2xl bg-slate-900" />;
  if (!data?.item) return null;

  const item = data.item;
  const meta = kindMeta[item.type];
  const Icon = meta.icon;

  return (
    <section className="relative overflow-hidden rounded-2xl border border-violet-500/30 bg-gradient-to-br from-violet-600/20 via-slate-900 to-slate-900 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-medium text-violet-300">
          <History size={17} /> Rediscover
          <span className="font-normal text-slate-400">· from your vault, {savedAgo(item.createdAt)}</span>
        </div>
        {data.total > 1 && (
          <button
            type="button"
            onClick={() => setShuffle((s) => s + 1)}
            disabled={isFetching}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 transition hover:bg-slate-800 disabled:opacity-60"
          >
            <Shuffle size={14} className={isFetching ? "animate-spin" : ""} /> Show another
          </button>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <div className="flex items-start gap-3">
            <div className={`mt-0.5 shrink-0 rounded-lg p-2 ${meta.style}`}>
              <Icon size={20} />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-white sm:text-xl">{item.title}</h2>
              {item.snippet && <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-slate-300">{item.snippet}</p>}
              {item.tags.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {item.tags.slice(0, 4).map((t) => (
                    <span key={t.id} className={`rounded-md border px-2 py-0.5 text-[11px] ${colorStyle(t.color)}`}>#{t.name}</span>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => openItem(item)}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-violet-500"
              >
                {item.type === "BOOKMARK" ? "Open link" : "Read it again"} <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>

        {data.related.length > 0 && (
          <div className="lg:col-span-2 lg:border-l lg:border-slate-800 lg:pl-6">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Connected in your vault</p>
            <ul className="space-y-1">
              {data.related.map((r) => (
                <RelatedRow key={r.id} item={r} reason={r.reason} onOpen={openItem} />
              ))}
            </ul>
          </div>
        )}
      </div>
      {modal}
    </section>
  );
}

function RelatedRow({ item, reason, onOpen }: { item: LibraryItem; reason: "similar" | "shared"; onOpen: (i: LibraryItem) => void }) {
  const meta = kindMeta[item.type];
  const Icon = meta.icon;
  return (
    <li>
      <button type="button" onClick={() => onOpen(item)} className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-slate-800/60">
        <span className={`shrink-0 rounded-lg p-1.5 ${meta.style}`}>
          <Icon size={15} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm text-white">{item.title}</span>
          <span className="flex items-center gap-1 text-[11px] text-slate-500">
            {reason === "similar" ? <><Sparkles size={11} /> Similar topic</> : <><Link2 size={11} /> Same tag or collection</>}
          </span>
        </span>
      </button>
    </li>
  );
}
