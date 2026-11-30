import type { MatchStatus } from "./api";

const PARTY_COLORS: [RegExp, string][] = [
  [/liberal/i, "#d71920"],
  [/conservative|progressive conservative|\bpc\b|united conservative/i, "#1a4782"],
  [/new democrat|ndp|néo-démocrate/i, "#f37021"],
  [/bloc/i, "#33b2cc"],
  [/green|vert/i, "#3d9b35"],
  [/coalition avenir|caq/i, "#00a3e0"],
  [/québec solidaire/i, "#ff5505"],
  [/parti québécois/i, "#004c9d"],
  [/saskatchewan party/i, "#1e7d3c"],
  [/yukon party/i, "#00387b"],
  [/bc united|conservative party of british columbia/i, "#1a4782"],
];

export function partyColor(party: string | null | undefined): string {
  if (!party) return "#9ca3af";
  return PARTY_COLORS.find(([re]) => re.test(party))?.[1] ?? "#6b7280";
}

export const STATUS_STYLE: Record<MatchStatus, { label: string; pill: string; box: string }> = {
  match: {
    label: "Strong match",
    pill: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:ring-emerald-800",
    box: "border-emerald-400",
  },
  possible: {
    label: "Possible match",
    pill: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:ring-amber-800",
    box: "border-amber-400",
  },
  unknown: {
    label: "Not recognised",
    pill: "bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700",
    box: "border-zinc-300",
  },
};

export function formatDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric" });
}

export function titleCase(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
