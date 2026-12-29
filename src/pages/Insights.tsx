import { Link } from "react-router-dom";
import { CalendarDays, Flame, Layers, PenLine, TrendingDown, TrendingUp, Minus, Trophy } from "lucide-react";
import { useInsights, type Insights as InsightsData } from "../features/insights/insights.api";
import { ActivityHeatmap, DataTable, GrowthChart, TypeBreakdown, WeekdayBars } from "../features/insights/charts";
import { LoadError } from "../components/ui/feedback";
import { colorStyle } from "../lib/colors";

const nf = new Intl.NumberFormat("en-US");

function Insights() {
  const { data, isPending, isError, error, refetch } = useInsights();

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">Insights</h1>
        <p className="mt-2 text-slate-400">How your knowledge grows, day by day.</p>
      </section>

      {isError && <LoadError message={error.message} onRetry={() => void refetch()} />}
      {isPending && <PageSkeleton />}

      {data && data.totals.items === 0 && data.activeDays === 0 ? (
        <section className="rounded-2xl border border-violet-500/30 bg-violet-500/5 p-8 text-center">
          <Flame className="mx-auto text-orange-400" size={32} />
          <h2 className="mt-3 text-lg font-semibold text-white">Your story starts with the first note</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-400">
            Save a note, a document or a link and this page fills up: your streak, your busiest days and how your vault grows.
          </p>
          <Link to="/notes" className="mt-5 inline-block rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-violet-500">
            Write a note
          </Link>
        </section>
      ) : (
        data && <InsightsBody data={data} />
      )}
    </div>
  );
}

function InsightsBody({ data }: { data: InsightsData }) {
  const { streak, totals } = data;
  const delta = totals.capturedThisWeek - totals.capturedLastWeek;

  return (
    <>
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {/* Streak: the hero number */}
        <div className="relative overflow-hidden rounded-2xl border border-orange-500/30 bg-gradient-to-br from-orange-500/15 via-slate-900 to-slate-900 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-sm font-medium text-orange-300">
            <Flame size={18} /> Current streak
          </div>
          <p className="mt-3 text-3xl font-bold text-white sm:text-4xl">
            {streak.current} <span className="text-lg font-medium text-slate-400">{streak.current === 1 ? "day" : "days"}</span>
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {streak.current === 0
              ? "Save or edit something today to start one."
              : streak.activeToday
                ? "You showed up today. Keep it going!"
                : "Add something today to keep your streak alive."}
          </p>
        </div>
        <Tile icon={<Trophy size={18} />} label="Longest streak" value={`${streak.longest} ${streak.longest === 1 ? "day" : "days"}`} note={`${data.activeDays} active days this year`} />
        <Tile icon={<Layers size={18} />} label="Items in your vault" value={nf.format(totals.items)} note={`${nf.format(totals.notes)} notes · ${nf.format(totals.documents)} docs · ${nf.format(totals.bookmarks)} links`} />
        <Tile
          icon={<CalendarDays size={18} />}
          label="Saved this week"
          value={nf.format(totals.capturedThisWeek)}
          note={
            <span className="flex items-center gap-1">
              {delta > 0 ? <TrendingUp size={13} className="text-emerald-400" /> : delta < 0 ? <TrendingDown size={13} className="text-rose-400" /> : <Minus size={13} />}
              {delta === 0 ? "Same as last week" : `${delta > 0 ? "+" : ""}${delta} vs last week`}
            </span>
          }
        />
      </section>

      <Card title="Activity" subtitle={`${data.activeDays} active ${data.activeDays === 1 ? "day" : "days"} in the last year · creating, editing and asking AI`}>
        <ActivityHeatmap heatmap={data.heatmap} />
      </Card>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card title="Your vault over time" subtitle="Total items at the end of each month" className="xl:col-span-2">
          <GrowthChart growth={data.growth} />
        </Card>
        <div className="space-y-6">
          <Card title="What you save">
            <TypeBreakdown totals={totals} />
          </Card>
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <PenLine size={16} /> Words written in notes
            </div>
            <p className="mt-2 text-3xl font-bold text-white">{nf.format(totals.words)}</p>
            <p className="mt-1 text-xs text-slate-500">
              {totals.words >= 250 ? `About ${Math.max(1, Math.round(totals.words / 250))} book ${Math.round(totals.words / 250) === 1 ? "page" : "pages"}` : "Every note counts"}
            </p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Your weekly rhythm" subtitle="Actions by day of the week over the last year">
          <WeekdayBars weekdays={data.weekdays} />
          <DataTable head={["Day", "Actions"]} rows={["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((d, i) => [d, data.weekdays[i] ?? 0])} />
        </Card>
        <Card title="Top tags" subtitle="Where your attention goes">
          {data.topTags.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Tag your items to see your top topics. <Link to="/tags" className="text-violet-400 hover:text-violet-300">Manage tags</Link>
            </p>
          ) : (
            <ul className="space-y-3">
              {data.topTags.map((t) => (
                <li key={t.id}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className={`rounded-md border px-2 py-0.5 text-xs ${colorStyle(t.color)}`}>#{t.name}</span>
                    <span className="tabular-nums text-slate-300">{t.count}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full rounded-full bg-slate-400" style={{ width: `${(t.count / data.topTags[0]!.count) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>
    </>
  );
}

function Tile({ icon, label, value, note }: { icon: React.ReactNode; label: string; value: string; note: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
      <div className="flex items-start gap-2 text-sm text-slate-400">
        <span className="mt-0.5 shrink-0 text-violet-400">{icon}</span> {label}
      </div>
      <p className="mt-3 text-2xl font-bold text-white sm:text-3xl">{value}</p>
      <div className="mt-1 text-xs text-slate-500">{note}</div>
    </div>
  );
}

function Card({ title, subtitle, className = "", children }: { title: string; subtitle?: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6 ${className}`}>
      <h2 className="text-lg font-semibold text-white">{title}</h2>
      {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-900" />)}
      </div>
      <div className="h-52 animate-pulse rounded-2xl bg-slate-900" />
      <div className="h-72 animate-pulse rounded-2xl bg-slate-900" />
    </div>
  );
}

export default Insights;
