import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { History, Loader2, MessageSquarePlus, Search, Send, Sparkles, Trash2, X } from "lucide-react";
import { FilterTabs } from "../components/ui/list";
import { useCollections } from "../features/collections/collections.api";
import { useOpenResource } from "../features/library/useOpenResource";
import { MessageBubble, ThinkingBubble } from "../features/ai/ChatMessage";
import { SemanticSearch } from "../features/ai/SemanticSearch";
import {
  useAiStatus,
  useConversation,
  useConversations,
  useDeleteConversation,
  useSendMessage,
  useStartIndexing,
  type AiStatus,
} from "../features/ai/ai.api";
import { timeAgo } from "../lib/format";

const SUGGESTIONS = [
  "What have I saved about React?",
  "Summarize my notes on project planning",
  "Which documents mention deadlines?",
];

function NotConfigured() {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-violet-500/30 bg-gradient-to-b from-violet-500/10 to-slate-900 p-8 text-center sm:p-10">
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-600 text-white">
        <Sparkles size={28} />
      </div>
      <h1 className="text-2xl font-bold text-white">AI isn't switched on yet</h1>
      <p className="mx-auto mt-3 max-w-lg text-sm text-slate-400">
        The assistant needs an AI provider key on the server. Add <code className="text-violet-300">GEMINI_API_KEY</code> to{" "}
        <code className="text-violet-300">server/.env</code> and restart the API. Everything you save meanwhile will be ready to search.
      </p>
      <Link to="/notes" className="mt-6 inline-block rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:border-violet-500/50">
        Keep adding notes
      </Link>
    </div>
  );
}

function UsagePill({ status }: { status: AiStatus }) {
  const { used, limit } = status.usage;
  const low = limit - used <= Math.max(2, limit * 0.1);
  return (
    <span className={`rounded-full border px-3 py-1 text-xs ${low ? "border-amber-500/40 text-amber-300" : "border-slate-700 text-slate-400"}`}>
      {used} / {limit} AI requests today
    </span>
  );
}

function AiAssistant() {
  const status = useAiStatus();
  const [tab, setTab] = useState<"chat" | "search">("chat");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [collectionId, setCollectionId] = useState("");

  const conversations = useConversations();
  const conversation = useConversation(activeId);
  const collections = useCollections();
  const send = useSendMessage();
  const remove = useDeleteConversation();
  const indexing = useStartIndexing();
  const { openItem, modal } = useOpenResource();

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messages = activeId ? (conversation.data?.messages ?? []) : [];

  // Items saved before AI was switched on get embedded once, automatically.
  const index = status.data?.index;
  const needsIndex = !!status.data?.configured && !!index && index.indexed < index.total;
  const startIndex = indexing.mutate;
  const indexStarted = indexing.isPending || indexing.isSuccess || indexing.isError;
  useEffect(() => {
    if (needsIndex && !indexStarted) startIndex();
  }, [needsIndex, indexStarted, startIndex]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, pending]);

  if (status.isPending) return <div className="h-96 animate-pulse rounded-2xl bg-slate-900" />;
  if (status.data && !status.data.configured) return <NotConfigured />;

  const limitReached = status.data ? status.data.usage.used >= status.data.usage.limit : false;

  const submit = (text: string) => {
    const message = text.trim();
    if (!message || send.isPending) return;
    setPending(message);
    setDraft("");
    send.mutate(
      { message, conversationId: activeId, collectionId: collectionId || null },
      {
        onSuccess: (data) => setActiveId(data.conversation.id),
        onError: () => setDraft(message), // give the question back so it can be retried
        onSettled: () => {
          setPending(null);
          inputRef.current?.focus();
        },
      },
    );
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit(draft);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit(draft);
    }
  };

  const newChat = () => {
    setActiveId(null);
    setHistoryOpen(false);
    send.reset();
    inputRef.current?.focus();
  };

  const history = (
    <div className="flex h-full flex-col">
      <button
        type="button"
        onClick={newChat}
        className="mb-3 flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500"
      >
        <MessageSquarePlus size={16} /> New chat
      </button>
      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
        {conversations.data?.length === 0 && <p className="px-2 py-4 text-center text-xs text-slate-500">No conversations yet.</p>}
        {conversations.data?.map((c) => (
          <div key={c.id} className={`group flex items-center rounded-lg ${c.id === activeId ? "bg-slate-800" : "hover:bg-slate-800/60"}`}>
            <button
              type="button"
              onClick={() => {
                setActiveId(c.id);
                setHistoryOpen(false);
                send.reset();
              }}
              className="min-w-0 flex-1 px-3 py-2 text-left"
            >
              <span className="block truncate text-sm text-slate-200">{c.title}</span>
              <span className="text-xs text-slate-500">{timeAgo(c.updatedAt)}</span>
            </button>
            <button
              type="button"
              aria-label={`Delete ${c.title}`}
              onClick={() => {
                if (!window.confirm(`Delete "${c.title}"?`)) return;
                remove.mutate(c.id, { onSuccess: () => c.id === activeId && setActiveId(null) });
              }}
              className="mr-1 rounded-md p-1.5 text-slate-500 hover:bg-slate-700 hover:text-red-400 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">AI Assistant</h1>
          <p className="mt-1 text-sm text-slate-400">Answers from your own notes, documents and links, with sources.</p>
        </div>
        {status.data && <UsagePill status={status.data} />}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          label="Assistant mode"
          value={tab}
          onChange={setTab}
          options={[
            { value: "chat", label: "Ask" },
            { value: "search", label: "Search by meaning" },
          ]}
        />
        {needsIndex && index && (
          <p className="flex items-center gap-2 text-xs text-slate-400">
            <Loader2 size={14} className="animate-spin text-violet-400" />
            Preparing your knowledge for AI: {index.indexed} of {index.total} items
          </p>
        )}
      </div>

      {tab === "search" ? (
        <SemanticSearch onOpen={(r) => openItem({ type: r.resourceType, id: r.resourceId, url: r.url })} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
          {/* Conversation history: a column on desktop, a slide-over panel on smaller screens */}
          <aside className="hidden h-[calc(100dvh-15rem)] rounded-2xl border border-slate-800 bg-slate-900 p-3 lg:block">{history}</aside>
          {historyOpen && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <div className="absolute inset-0 bg-black/60" onClick={() => setHistoryOpen(false)} aria-hidden="true" />
              <div className="absolute inset-y-0 right-0 flex w-80 max-w-[85vw] flex-col border-l border-slate-800 bg-slate-950 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-semibold text-white">Conversations</p>
                  <button type="button" onClick={() => setHistoryOpen(false)} aria-label="Close" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800">
                    <X size={18} />
                  </button>
                </div>
                {history}
              </div>
            </div>
          )}

          <section className="flex h-[calc(100dvh-15rem)] min-h-[420px] flex-col rounded-2xl border border-slate-800 bg-slate-900/50">
            <div className="flex items-center gap-2 border-b border-slate-800 px-4 py-3">
              <p className="min-w-0 flex-1 truncate text-sm font-medium text-slate-200">
                {activeId ? (conversation.data?.title ?? "Loading...") : "New conversation"}
              </p>
              <button
                type="button"
                onClick={() => setHistoryOpen(true)}
                className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-slate-400 hover:bg-slate-800 lg:hidden"
              >
                <History size={15} /> History
              </button>
              {activeId && (
                <button type="button" onClick={newChat} className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-slate-400 hover:bg-slate-800">
                  <MessageSquarePlus size={15} /> New
                </button>
              )}
            </div>

            <div ref={scrollRef} className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 py-5">
              {activeId && conversation.isPending ? (
                <div className="space-y-3">
                  <div className="ml-auto h-10 w-1/2 animate-pulse rounded-2xl bg-slate-800" />
                  <div className="h-24 w-3/4 animate-pulse rounded-2xl bg-slate-800" />
                </div>
              ) : messages.length === 0 && !pending ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-600/20 text-violet-300">
                    <Sparkles size={24} />
                  </div>
                  <p className="font-medium text-white">Ask anything about what you've saved</p>
                  <p className="mt-1 max-w-sm text-sm text-slate-400">Answers cite the notes, documents and pages they come from.</p>
                  <div className="mt-6 flex flex-wrap justify-center gap-2">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => submit(s)}
                        disabled={limitReached}
                        className="rounded-full border border-slate-700 px-3 py-1.5 text-xs text-slate-300 transition hover:border-violet-500/50 hover:text-white disabled:opacity-50"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  {messages.map((m) => (
                    <MessageBubble
                      key={m.id}
                      message={m}
                      onOpenSource={(s) => openItem({ type: s.resourceType, id: s.resourceId, url: s.url })}
                    />
                  ))}
                  {pending && (
                    <>
                      <MessageBubble message={{ id: "pending", role: "USER", content: pending, sources: [], createdAt: "" }} onOpenSource={() => {}} />
                      <ThinkingBubble />
                    </>
                  )}
                </>
              )}
            </div>

            <form onSubmit={onSubmit} className="space-y-2 border-t border-slate-800 p-3 sm:p-4">
              {send.error && <p className="text-sm text-red-400">{send.error.message}</p>}
              {limitReached && !send.error && (
                <p className="text-sm text-amber-300">You've used all of today's AI requests. They reset at midnight.</p>
              )}
              <div className="flex items-end gap-2 rounded-xl border border-slate-800 bg-slate-950 p-2 focus-within:border-violet-500">
                <textarea
                  ref={inputRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={onKeyDown}
                  rows={1}
                  maxLength={4000}
                  placeholder="Ask about your knowledge..."
                  aria-label="Your question"
                  className="max-h-40 min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 text-sm text-white outline-none [field-sizing:content] placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || send.isPending || limitReached}
                  aria-label="Send"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-white transition hover:bg-violet-500 disabled:opacity-40"
                >
                  {send.isPending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <label className="flex items-center gap-2">
                  <Search size={13} />
                  <select
                    value={collectionId}
                    onChange={(e) => setCollectionId(e.target.value)}
                    aria-label="Search scope"
                    className="max-w-48 rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-xs text-slate-300 outline-none focus:border-violet-500"
                  >
                    <option value="">All knowledge</option>
                    {collections.data?.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <span className="hidden sm:inline">Enter to send · Shift+Enter for a new line</span>
              </div>
            </form>
          </section>
        </div>
      )}

      {modal}
    </div>
  );
}

export default AiAssistant;
