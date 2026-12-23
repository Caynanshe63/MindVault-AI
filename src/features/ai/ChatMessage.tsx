import { useState } from "react";
import { BrainCircuit, ExternalLink } from "lucide-react";
import { kindMeta } from "../library/kind-meta";
import { Markdown } from "./Markdown";
import type { AiSource, ChatMessage } from "./ai.api";

type OpenSource = (source: AiSource) => void;

function SourceCard({ source, highlighted, onOpen }: { source: AiSource; highlighted: boolean; onOpen: OpenSource }) {
  const meta = kindMeta[source.resourceType];
  const Icon = meta.icon;
  return (
    <button
      type="button"
      id={`source-${source.chunkId}`}
      onClick={() => onOpen(source)}
      className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition hover:border-violet-500/50 ${
        highlighted ? "border-violet-500 bg-violet-500/10" : "border-slate-800 bg-slate-950/60"
      }`}
    >
      <span className="mt-0.5 flex h-5 min-w-5 items-center justify-center rounded-md bg-violet-500/20 px-1 text-[11px] font-semibold text-violet-200">
        {source.index}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-sm font-medium text-white">
          <span className={`rounded p-1 ${meta.style}`}>
            <Icon size={12} />
          </span>
          <span className="truncate">{source.title}</span>
          {source.pageNumber !== null && <span className="shrink-0 text-xs text-slate-500">p. {source.pageNumber}</span>}
          {source.resourceType === "BOOKMARK" && <ExternalLink size={12} className="shrink-0 text-slate-500" />}
        </span>
        <span className="mt-1 line-clamp-2 block text-xs leading-5 text-slate-400">{source.snippet}</span>
      </span>
    </button>
  );
}

export function MessageBubble({ message, onOpenSource }: { message: ChatMessage; onOpenSource: OpenSource }) {
  const [highlight, setHighlight] = useState<number | null>(null);

  if (message.role === "USER") {
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-violet-600 px-4 py-2.5 text-sm leading-6 text-white">
          {message.content}
        </p>
      </div>
    );
  }

  const citable = new Set(message.sources.map((s) => s.index));
  const cite = (n: number) => {
    setHighlight(n);
    const source = message.sources.find((s) => s.index === n);
    if (source) document.getElementById(`source-${source.chunkId}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  return (
    <div className="flex gap-3">
      <div className="mt-1 hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-white sm:flex">
        <BrainCircuit size={16} />
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        <div className="rounded-2xl rounded-tl-md border border-slate-800 bg-slate-900 px-4 py-3">
          <Markdown text={message.content} onCite={cite} citable={citable} />
        </div>
        {message.sources.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Sources</p>
            <div className="grid gap-2 md:grid-cols-2">
              {message.sources.map((source) => (
                <SourceCard key={source.chunkId} source={source} highlighted={highlight === source.index} onOpen={onOpenSource} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function ThinkingBubble() {
  return (
    <div className="flex gap-3">
      <div className="mt-1 hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-white sm:flex">
        <BrainCircuit size={16} />
      </div>
      <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-md border border-slate-800 bg-slate-900 px-4 py-4" aria-label="Thinking">
        {[0, 150, 300].map((delay) => (
          <span key={delay} className="h-2 w-2 animate-bounce rounded-full bg-violet-400" style={{ animationDelay: `${delay}ms` }} />
        ))}
      </div>
    </div>
  );
}
