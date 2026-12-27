import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { TYPE_SERIES, type Insights } from "./insights.api";

// Chart tokens: dark surface, recessive grid, text in text inks (never the series color).
const GRID = "#1e293b";
const SURFACE = "#0f172a";
const TEXT_MUTED = "#64748b";
/** Sequential violet, near-zero receding into the surface. */
const HEAT = ["#1e293b", "#4c1d95", "#6d28d9", "#8b5cf6", "#c4b5fd"];
const ACCENT = "#8b5cf6";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const fmtDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const fmtMonth = (month: string, long = false) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", { month: long ? "long" : "short", year: long ? "numeric" : undefined, timeZone: "UTC" });

function addDays(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Floating tooltip positioned inside a relative container. */
function Tooltip({ x, y, children, width }: { x: number; y: number; width: number; children: ReactNode }) {
  const left = Math.min(Math.max(x, 70), Math.max(70, width - 70));
  return (
    <div
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 shadow-xl"
      style={{ left, top: y - 8 }}
      role="status"
    >
      {children}
    </div>
  );
}

export function DataTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="mt-3 text-xs text-slate-400">
      <summary className="cursor-pointer select-none text-slate-500 hover:text-slate-300">View as table</summary>
      <div className="mt-2 max-h-56 overflow-auto rounded-lg border border-slate-800">
        <table className="w-full text-left">
          <thead className="sticky top-0 bg-slate-900 text-slate-300">
            <tr>{head.map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-slate-800">
                {r.map((c, j) => <td key={j} className="px-3 py-1.5 tabular-nums">{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

// ───────────────────────── Activity heatmap ─────────────────────────

const MIN_CELL = 11;
const MAX_CELL = 17;
const GAP = 3;

export function ActivityHeatmap({ heatmap }: { heatmap: Insights["heatmap"] }) {
  const [hover, setHover] = useState<{ day: string; count: number; x: number; y: number; width: number } | null>(null);
  const [scrollRef, available] = useWidth<HTMLDivElement>();

  const { weeks, monthLabels, max } = useMemo(() => {
    const counts = new Map(heatmap.days.map((d) => [d.day, d.count]));
    // First column starts on the Monday on or before the window start.
    const startDow = (new Date(`${heatmap.start}T00:00:00Z`).getUTCDay() + 6) % 7;
    let cursor = addDays(heatmap.start, -startDow);
    const weeks: { day: string; count: number; inRange: boolean }[][] = [];
    const monthLabels: { col: number; label: string }[] = [];
    let lastMonth = "";
    while (cursor <= heatmap.end) {
      const week = [];
      for (let i = 0; i < 7; i++) {
        week.push({ day: cursor, count: counts.get(cursor) ?? 0, inRange: cursor >= heatmap.start && cursor <= heatmap.end });
        cursor = addDays(cursor, 1);
      }
      const month = week[0]!.day.slice(0, 7);
      if (month !== lastMonth) {
        if (weeks.length === 0 || weeks.length - (monthLabels.at(-1)?.col ?? -3) >= 3) monthLabels.push({ col: weeks.length, label: fmtMonth(month) });
        lastMonth = month;
      }
      weeks.push(week);
    }
    return { weeks, monthLabels, max: Math.max(0, ...heatmap.days.map((d) => d.count)) };
  }, [heatmap]);

  // Start scrolled to today on narrow screens.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [weeks.length, scrollRef, available]);

  const level = (count: number) => {
    if (count === 0 || max === 0) return 0;
    const r = count / max;
    return r <= 0.25 ? 1 : r <= 0.5 ? 2 : r <= 0.75 ? 3 : 4;
  };

  const LEFT = 30;
  const TOP = 18;
  // Cells grow to fill wide cards; narrow screens scroll instead.
  const CELL = Math.max(MIN_CELL, Math.min(MAX_CELL, Math.floor((available - LEFT) / weeks.length - GAP)));
  const width = LEFT + weeks.length * (CELL + GAP);
  const height = TOP + 7 * (CELL + GAP);

  return (
    <div className="relative">
      <div ref={scrollRef} className="overflow-x-auto pb-2">
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`Activity over the last year: ${heatmap.days.length} active days`}
          onMouseLeave={() => setHover(null)}
        >
          {monthLabels.map((m) => (
            <text key={m.col} x={LEFT + m.col * (CELL + GAP)} y={11} fill={TEXT_MUTED} fontSize={10}>
              {m.label}
            </text>
          ))}
          {[0, 2, 4].map((row) => (
            <text key={row} x={0} y={TOP + row * (CELL + GAP) + CELL - 2} fill={TEXT_MUTED} fontSize={10}>
              {WEEKDAYS[row]}
            </text>
          ))}
          {weeks.map((week, col) =>
            week.map((cell, row) =>
              cell.inRange ? (
                <rect
                  key={cell.day}
                  x={LEFT + col * (CELL + GAP)}
                  y={TOP + row * (CELL + GAP)}
                  width={CELL}
                  height={CELL}
                  rx={2.5}
                  fill={HEAT[level(cell.count)]}
                  stroke={hover?.day === cell.day ? "#e2e8f0" : "none"}
                  strokeWidth={1.5}
                  onMouseEnter={(e) => {
                    // Viewport rects already account for horizontal scrolling.
                    const box = (e.currentTarget.ownerSVGElement!.parentElement as HTMLElement).getBoundingClientRect();
                    const r = e.currentTarget.getBoundingClientRect();
                    setHover({ day: cell.day, count: cell.count, x: r.left - box.left + CELL / 2, y: r.top - box.top, width: box.width });
                  }}
                >
                  <title>{`${cell.count} ${cell.count === 1 ? "action" : "actions"} on ${fmtDay(cell.day)}`}</title>
                </rect>
              ) : null,
            ),
          )}
        </svg>
      </div>
      {hover && (
        <Tooltip x={hover.x} y={hover.y} width={hover.width}>
          <span className="font-semibold text-white">{hover.count === 0 ? "No activity" : `${hover.count} ${hover.count === 1 ? "action" : "actions"}`}</span>
          <span className="text-slate-400"> · {fmtDay(hover.day)}</span>
        </Tooltip>
      )}
      <div className="mt-2 flex items-center justify-end gap-1.5 text-[11px] text-slate-500">
        Less
        {HEAT.map((c) => <span key={c} className="h-3 w-3 rounded-[3px]" style={{ background: c }} />)}
        More
      </div>
    </div>
  );
}

// ───────────────────────── Growth (stacked area) ─────────────────────────

export function GrowthChart({ growth }: { growth: Insights["growth"] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const H = 220;
  const M = { top: 12, right: 12, bottom: 26, left: 36 };
  const w = Math.max(0, width - M.left - M.right);
  const h = H - M.top - M.bottom;

  const totals = growth.map((g) => g.notes + g.documents + g.bookmarks);
  const maxTotal = Math.max(1, ...totals);
  const step = maxTotal <= 4 ? 1 : Math.ceil(maxTotal / 4 / 5) * 5 || 1;
  const yMax = Math.ceil(maxTotal / step) * step;
  const ticks = Array.from({ length: yMax / step + 1 }, (_, i) => i * step);

  const x = (i: number) => (growth.length <= 1 ? w / 2 : (i / (growth.length - 1)) * w);
  const y = (v: number) => h - (v / yMax) * h;

  // Stack bottom → top in series order.
  const layers = TYPE_SERIES.map((s, si) => {
    const lower = growth.map((g) => TYPE_SERIES.slice(0, si).reduce((sum, p) => sum + g[p.key], 0));
    const upper = growth.map((g, i) => lower[i]! + g[s.key]);
    const top = upper.map((v, i) => `${x(i)},${y(v)}`);
    const bottom = lower.map((v, i) => `${x(i)},${y(v)}`).reverse();
    return { ...s, area: `M${top.join("L")}L${bottom.join("L")}Z`, line: `M${top.join("L")}` };
  });

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const rel = (e.clientX - box.left) / box.width;
    setHover(Math.round(rel * (growth.length - 1)));
  };

  const hv = hover !== null ? growth[hover] : null;

  return (
    <div>
      <Legend />
      <div ref={ref} className="relative mt-3">
        {width > 0 && (
          <svg width={width} height={H} role="img" aria-label="Total saved items per month, stacked by type">
            <g transform={`translate(${M.left},${M.top})`}>
              {ticks.map((t) => (
                <g key={t}>
                  <line x1={0} x2={w} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
                  <text x={-8} y={y(t) + 3} textAnchor="end" fill={TEXT_MUTED} fontSize={10}>{t}</text>
                </g>
              ))}
              {layers.map((l) => <path key={l.key} d={l.area} fill={l.color} fillOpacity={0.85} />)}
              {/* 2px surface seam between stacked fills */}
              {layers.map((l) => <path key={`${l.key}-seam`} d={l.line} fill="none" stroke={SURFACE} strokeWidth={2} />)}
              {growth.map((g, i) =>
                i % (width < 480 ? 3 : 2) === (growth.length - 1) % (width < 480 ? 3 : 2) ? (
                  <text key={g.month} x={x(i)} y={h + 18} textAnchor="middle" fill={TEXT_MUTED} fontSize={10}>{fmtMonth(g.month)}</text>
                ) : null,
              )}
              {hover !== null && (
                <>
                  <line x1={x(hover)} x2={x(hover)} y1={0} y2={h} stroke="#94a3b8" strokeWidth={1} strokeDasharray="3 3" />
                  {layers.map((l, si) => {
                    const g = growth[hover]!;
                    const v = TYPE_SERIES.slice(0, si + 1).reduce((sum, p) => sum + g[p.key], 0);
                    return g[l.key] > 0 ? <circle key={l.key} cx={x(hover)} cy={y(v)} r={4.5} fill={l.color} stroke={SURFACE} strokeWidth={2} /> : null;
                  })}
                </>
              )}
              <rect width={w} height={h} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
            </g>
          </svg>
        )}
        {hv && hover !== null && (
          <Tooltip x={M.left + x(hover)} y={M.top + 4} width={width}>
            <p className="mb-1 font-semibold text-white">{fmtMonth(hv.month, true)}</p>
            {[...TYPE_SERIES].reverse().map((s) => (
              <p key={s.key} className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
                <span className="text-slate-400">{s.label}</span>
                <span className="ml-auto pl-4 tabular-nums text-white">{hv[s.key]}</span>
              </p>
            ))}
            <p className="mt-1 flex border-t border-slate-800 pt-1 text-slate-400">
              Total <span className="ml-auto tabular-nums text-white">{hv.notes + hv.documents + hv.bookmarks}</span>
            </p>
          </Tooltip>
        )}
      </div>
      <DataTable
        head={["Month", "Notes", "Documents", "Bookmarks", "Total"]}
        rows={growth.map((g) => [fmtMonth(g.month, true), g.notes, g.documents, g.bookmarks, g.notes + g.documents + g.bookmarks])}
      />
    </div>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-4 text-xs text-slate-400">
      {TYPE_SERIES.map((s) => (
        <span key={s.key} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
          {s.label}
        </span>
      ))}
    </div>
  );
}

// ───────────────────────── Weekday rhythm ─────────────────────────

export function WeekdayBars({ weekdays }: { weekdays: number[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...weekdays);
  const best = weekdays.some((v) => v > 0) ? weekdays.indexOf(Math.max(...weekdays)) : -1;
  return (
    <div>
      <div className="flex h-36 items-end gap-2" role="img" aria-label="Actions by day of the week">
        {weekdays.map((v, i) => (
          <div
            key={WEEKDAYS[i]}
            className="relative flex h-full flex-1 flex-col items-center justify-end"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            {hover === i && (
              <div className="pointer-events-none absolute -top-1 z-10 -translate-y-full whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white shadow-xl">
                {v} {v === 1 ? "action" : "actions"}
              </div>
            )}
            <div
              className="w-full max-w-10 rounded-t transition-opacity"
              style={{ height: `${Math.max(v > 0 ? 4 : 2, (v / max) * 100)}%`, background: v > 0 ? ACCENT : GRID, opacity: hover === null || hover === i ? 1 : 0.55 }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 border-t border-slate-800 pt-2">
        {WEEKDAYS.map((d, i) => (
          <span key={d} className={`flex-1 text-center text-[11px] ${i === best ? "font-semibold text-white" : "text-slate-500"}`}>{d}</span>
        ))}
      </div>
    </div>
  );
}

// ───────────────────────── Type breakdown ─────────────────────────

export function TypeBreakdown({ totals }: { totals: Insights["totals"] }) {
  const total = totals.items;
  return (
    <div>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-slate-800" role="img" aria-label="Items by type">
        {total > 0 &&
          TYPE_SERIES.map((s) =>
            totals[s.key] > 0 ? <div key={s.key} style={{ width: `${(totals[s.key] / total) * 100}%`, background: s.color }} title={`${s.label}: ${totals[s.key]}`} /> : null,
          )}
      </div>
      <ul className="mt-4 space-y-2.5">
        {TYPE_SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-2.5 text-sm">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
            <span className="text-slate-300">{s.label}</span>
            <span className="ml-auto tabular-nums text-white">{totals[s.key]}</span>
            <span className="w-11 text-right text-xs tabular-nums text-slate-500">
              {total > 0 ? `${Math.round((totals[s.key] / total) * 100)}%` : "–"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
