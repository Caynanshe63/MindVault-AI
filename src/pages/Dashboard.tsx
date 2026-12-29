import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Bookmark, Clock, FileText, Files, Flame, FolderOpen, HardDrive, Plus, Sparkles, Star, Link2 } from "lucide-react";
import { useCurrentUser } from "../features/auth/auth.api";
import { useDashboard } from "../features/dashboard/dashboard.api";
import { useInsights } from "../features/insights/insights.api";
import { RediscoverCard } from "../features/insights/RediscoverCard";
import { ActivityRow } from "../features/dashboard/ActivityRow";
import { ResourceRow } from "../features/library/ResourceItem";
import { useOpenResource } from "../features/library/useOpenResource";
import { NoteFormModal } from "../features/notes/NoteFormModal";
import { UploadDocumentModal } from "../features/documents/DocumentModals";
import { BookmarkFormModal } from "../features/bookmarks/BookmarkFormModal";
import { collectionIcons } from "../features/collections/collection-icons";
import { LoadError } from "../components/ui/feedback";
import { colorStyle } from "../lib/colors";
import { formatBytes } from "../lib/format";

type QuickModal = "note" | "document" | "bookmark" | null;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function Dashboard() {
  const { data: user } = useCurrentUser();
  const { data, isPending, isError, error, refetch } = useDashboard();
  const { openItem, modal } = useOpenResource();
  const [quick, setQuick] = useState<QuickModal>(null);

  const firstName = user?.name?.split(" ")[0];
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  const stats = [
    { title: "Notes", value: data?.counts.notes, icon: FileText, to: "/notes" },
    { title: "Documents", value: data?.counts.documents, icon: Files, to: "/documents" },
    { title: "Bookmarks", value: data?.counts.bookmarks, icon: Bookmark, to: "/bookmarks" },
    { title: "Collections", value: data?.counts.collections, icon: FolderOpen, to: "/collections" },
  ];

  const empty = data && data.counts.notes + data.counts.documents + data.counts.bookmarks === 0;

  return (
    <div className="space-y-8">
      <section>
        <p className="mb-2 text-sm text-violet-400">
          {today} · {greeting()}
          {firstName ? `, ${firstName}` : ""}!
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-white sm:text-3xl">Your Knowledge Workspace</h1>
          <StreakPill />
        </div>
        <p className="mt-2 text-slate-400">Everything you know, organized in one place.</p>
      </section>

      {!empty && <RediscoverCard />}

      {isError && <LoadError message={error.message} onRetry={() => void refetch()} />}

      {/* Statistics */}
      <section className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
        {stats.map(({ title, value, icon: Icon, to }) => (
          <Link key={title} to={to} className="group rounded-2xl border border-slate-800 bg-slate-900 p-4 transition hover:border-violet-500/50 sm:p-5">
            <div className="flex items-center justify-between">
              <div className="rounded-xl bg-violet-500/10 p-2.5 text-violet-400 sm:p-3">
                <Icon size={20} />
              </div>
              <ArrowUpRight size={18} className="text-slate-500 transition group-hover:text-violet-400" />
            </div>
            <p className="mt-3 text-2xl font-bold text-white sm:mt-5 sm:text-3xl">
              {value ?? <span className="inline-block h-8 w-12 animate-pulse rounded bg-slate-800" />}
            </p>
            <p className="mt-1 text-sm font-medium text-slate-300">{title}</p>
          </Link>
        ))}
      </section>

      {empty && (
        <section className="rounded-2xl border border-violet-500/30 bg-violet-500/5 p-6">
          <h2 className="text-lg font-semibold text-white">Welcome to MindVault 👋</h2>
          <p className="mt-1 text-sm text-slate-400">
            Start by capturing a note, uploading a document or saving a link. Organize them with collections and tags.
          </p>
        </section>
      )}

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Recently updated */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-white">Recently Updated</h2>
              <p className="mt-1 text-sm text-slate-400">Pick up where you left off</p>
            </div>
            <Link to="/library" className="text-sm text-violet-400 hover:text-violet-300">
              View library
            </Link>
          </div>
          {isPending ? (
            <ListSkeleton />
          ) : data && data.recentItems.length > 0 ? (
            <div className="-mx-3">
              {data.recentItems.map((item) => (
                <ResourceRow key={item.id} item={item} onOpen={openItem} compact />
              ))}
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-slate-500">Nothing here yet.</p>
          )}
        </div>

        {/* Quick actions */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-lg font-semibold text-white">Quick Actions</h2>
            <p className="mt-1 text-sm text-slate-400">Capture your knowledge</p>
            <div className="mt-5 space-y-3">
              <button
                type="button"
                onClick={() => setQuick("note")}
                className="flex w-full items-center gap-3 rounded-xl bg-violet-600 p-4 text-sm font-medium text-white transition hover:bg-violet-500"
              >
                <Plus size={19} /> Create New Note
              </button>
              <QuickButton onClick={() => setQuick("document")} icon={<Files size={19} />} label="Upload Document" />
              <QuickButton onClick={() => setQuick("bookmark")} icon={<Link2 size={19} />} label="Save a Link" />
              <Link
                to="/ai-assistant"
                className="flex w-full items-center gap-3 rounded-xl border border-slate-700 p-4 text-sm font-medium text-slate-300 transition hover:bg-slate-800"
              >
                <Sparkles size={19} /> Ask AI Assistant
              </Link>
            </div>
          </div>

          {/* Usage */}
          {data && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
              <h2 className="text-lg font-semibold text-white">Usage</h2>
              <Meter
                icon={<HardDrive size={15} />}
                label="Storage"
                value={`${formatBytes(data.usage.storageUsedBytes)} of ${formatBytes(data.usage.storageLimitBytes)}`}
                pct={(data.usage.storageUsedBytes / data.usage.storageLimitBytes) * 100}
              />
              <Meter
                icon={<Sparkles size={15} />}
                label="AI requests today"
                value={`${data.usage.aiRequestsToday} of ${data.usage.aiRequestsPerDay}`}
                pct={(data.usage.aiRequestsToday / data.usage.aiRequestsPerDay) * 100}
              />
            </div>
          )}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Activity */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6 xl:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-white">Recent Activity</h2>
              <p className="mt-1 text-sm text-slate-400">Your latest knowledge updates</p>
            </div>
            <Link to="/activity" className="flex items-center gap-1.5 text-sm text-violet-400 hover:text-violet-300">
              <Clock size={15} /> All activity
            </Link>
          </div>
          {isPending ? (
            <ListSkeleton />
          ) : data && data.activity.length > 0 ? (
            <div className="divide-y divide-slate-800">
              {data.activity.map((a) => (
                <ActivityRow key={a.id} item={a} />
              ))}
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-slate-500">No activity yet.</p>
          )}
        </div>

        <div className="space-y-6">
          {/* Favorites */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                <Star size={18} className="text-yellow-400" /> Favorites
              </h2>
              <Link to="/favorites" className="text-sm text-violet-400 hover:text-violet-300">
                See all
              </Link>
            </div>
            {data && data.favorites.length > 0 ? (
              <div className="-mx-3">
                {data.favorites.map((item) => (
                  <ResourceRow key={item.id} item={item} onOpen={openItem} compact />
                ))}
              </div>
            ) : (
              <p className="py-4 text-sm text-slate-500">Star important items to see them here.</p>
            )}
          </div>

          {/* Collections */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">Collections</h2>
              <Link to="/collections" className="text-sm text-violet-400 hover:text-violet-300">
                Manage
              </Link>
            </div>
            {data && data.collections.length > 0 ? (
              <div className="space-y-2">
                {data.collections.map((c) => {
                  const Icon = collectionIcons[c.icon] ?? collectionIcons.book;
                  return (
                    <Link key={c.id} to={`/notes?collection=${c.id}`} className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-slate-800/60">
                      <div className={`rounded-lg border p-2 ${colorStyle(c.color)}`}>
                        <Icon size={16} />
                      </div>
                      <span className="flex-1 truncate text-sm text-white">{c.name}</span>
                      <span className="text-xs text-slate-500">{c.resourceCount}</span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No collections yet.</p>
            )}
          </div>
        </div>
      </section>

      {modal}
      {quick === "note" && <NoteFormModal note={null} onClose={() => setQuick(null)} />}
      {quick === "document" && <UploadDocumentModal maxFileBytes={undefined} onClose={() => setQuick(null)} />}
      {quick === "bookmark" && <BookmarkFormModal bookmark={null} onClose={() => setQuick(null)} />}
    </div>
  );
}

/** Today's streak, linking to Insights: a small daily reason to come back. */
function StreakPill() {
  const { data } = useInsights();
  if (!data) return null;
  const { current, activeToday } = data.streak;
  return (
    <Link
      to="/insights"
      className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition ${
        current > 0 ? "border-orange-500/40 bg-orange-500/10 text-orange-200 hover:bg-orange-500/20" : "border-slate-700 text-slate-300 hover:bg-slate-800"
      }`}
      title={current > 0 && !activeToday ? "Add something today to keep your streak" : "See your insights"}
    >
      <Flame size={16} className={current > 0 ? "text-orange-400" : "text-slate-500"} />
      {current > 0 ? `${current}-day streak` : "Start a streak"}
      {current > 0 && !activeToday && <span className="h-2 w-2 rounded-full bg-orange-400" aria-label="Not yet active today" />}
    </Link>
  );
}

function QuickButton({ onClick, icon, label }: { onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl border border-slate-700 p-4 text-sm font-medium text-slate-300 transition hover:bg-slate-800"
    >
      {icon} {label}
    </button>
  );
}

function Meter({ icon, label, value, pct }: { icon: React.ReactNode; label: string; value: string; pct: number }) {
  const clamped = Math.min(100, Math.max(0, pct));
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between text-sm">
        <span className="flex items-center gap-2 text-slate-400">
          {icon} {label}
        </span>
        <span className="text-slate-300">{value}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800" role="progressbar" aria-label={label} aria-valuenow={Math.round(clamped)} aria-valuemin={0} aria-valuemax={100}>
        <div className={`h-full rounded-full ${clamped > 90 ? "bg-red-500" : "bg-violet-500"}`} style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-800/60" />
      ))}
    </div>
  );
}

export default Dashboard;
