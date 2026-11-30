"use client";

import { useEffect, useState } from "react";

import { getMeta, type Meta } from "@/lib/api";
import { formatDate } from "@/lib/format";

export default function CoverageStats() {
  const [meta, setMeta] = useState<Meta | null>(null);
  useEffect(() => {
    getMeta().then(setMeta).catch(() => setMeta(null));
  }, []);
  if (!meta) return null;

  const count = (level: string) =>
    meta.legislatures.filter((l) => l.level === level).reduce((n, l) => n + l.count, 0);
  const stats = [
    ["Politicians", meta.total.toLocaleString()],
    ["Federal", count("federal").toLocaleString()],
    ["Provincial", count("provincial").toLocaleString()],
    ["Territorial", count("territorial").toLocaleString()],
    ["Municipal", count("municipal").toLocaleString()],
  ];

  return (
    <div className="mx-auto mt-16 max-w-5xl">
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {stats.map(([label, value], i) => (
          <div
            key={label}
            className={`rounded-3xl p-6 text-center ring-1 ${
              i === 0
                ? "bg-gradient-to-br from-red-600 to-rose-700 text-white shadow-lg shadow-red-600/25 ring-red-700"
                : "bg-white/80 ring-zinc-200 backdrop-blur dark:bg-zinc-900/70 dark:ring-zinc-800"
            }`}
          >
            <dd className={`text-4xl font-semibold tracking-tight tabular-nums ${i === 0 ? "" : "text-zinc-900 dark:text-zinc-50"}`}>{value}</dd>
            <dt className={`mt-1 text-sm ${i === 0 ? "text-red-100" : "text-zinc-500"}`}>{label}</dt>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-center text-xs text-zinc-400">Data updated {formatDate(meta.generated_at)}</p>
    </div>
  );
}
