import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { LibraryItem } from "../library/library.api";

export type Insights = {
  timeZone: string;
  today: string;
  heatmap: { start: string; end: string; days: { day: string; count: number }[] };
  streak: { current: number; longest: number; activeToday: boolean };
  activeDays: number;
  totals: {
    notes: number;
    documents: number;
    bookmarks: number;
    items: number;
    words: number;
    capturedThisWeek: number;
    capturedLastWeek: number;
  };
  growth: { month: string; notes: number; documents: number; bookmarks: number }[];
  /** Monday first. */
  weekdays: number[];
  topTags: { id: string; name: string; color: string; count: number }[];
};

export type Rediscover = {
  item: LibraryItem | null;
  related: (LibraryItem & { reason: "similar" | "shared" })[];
  total: number;
};

/** Days and streaks are counted on the user's own clock. */
const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function useInsights() {
  return useQuery({
    queryKey: ["insights"],
    queryFn: () => api<Insights>(`/insights?tz=${encodeURIComponent(timeZone())}`),
  });
}

export function useRediscover(shuffle: number) {
  return useQuery({
    queryKey: ["rediscover", shuffle],
    queryFn: () => api<Rediscover>(`/insights/rediscover?tz=${encodeURIComponent(timeZone())}&shuffle=${shuffle}`),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });
}

/** One color per resource type, validated together for color-vision deficiency on the dark surface. */
export const TYPE_SERIES = [
  { key: "notes", label: "Notes", color: "#8b5cf6" },
  { key: "documents", label: "Documents", color: "#f43f5e" },
  { key: "bookmarks", label: "Bookmarks", color: "#0ea5e9" },
] as const;
