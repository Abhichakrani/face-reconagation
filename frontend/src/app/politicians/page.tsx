"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { asset, getMeta, searchPoliticians, type Meta, type PoliticianSummary } from "@/lib/api";
import { partyColor } from "@/lib/format";

const PAGE = 48;

export default function Directory() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [legislature, setLegislature] = useState("");
  const [province, setProvince] = useState("");
  const [party, setParty] = useState("");
  const [items, setItems] = useState<PoliticianSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMeta().then(setMeta).catch(() => setError("Can't reach the backend API."));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    searchPoliticians({ q: debounced, legislature, province, party, limit: PAGE, offset: 0 })
      .then((r) => {
        if (cancelled) return;
        setItems(r.items);
        setTotal(r.total);
        setError(null);
      })
      .catch(() => !cancelled && setError("Can't reach the backend API."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [debounced, legislature, province, party]);

  const loadMore = async () => {
    setLoading(true);
    try {
      const r = await searchPoliticians({ q: debounced, legislature, province, party, limit: PAGE, offset: items.length });
      setItems((old) => [...old, ...r.items]);
    } finally {
      setLoading(false);
    }
  };

  const select = "rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Directory</h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        Every sitting politician in the face database{meta ? ` — ${meta.total.toLocaleString()} people across ${meta.legislatures.length} legislatures and city councils` : ""}.
      </p>

      <div className="mt-6 flex flex-wrap gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, riding, ward, party…"
          aria-label="Search"
          className={`${select} min-w-0 flex-1 basis-64`}
        />
        <select value={legislature} onChange={(e) => setLegislature(e.target.value)} className={select} aria-label="Legislature">
          <option value="">All legislatures &amp; councils</option>
          {(["federal", "provincial", "territorial", "municipal"] as const).map((level) => (
            <optgroup key={level} label={level === "municipal" ? "City councils" : `${level[0].toUpperCase()}${level.slice(1)}`}>
              {meta?.legislatures.filter((l) => l.level === level).map((l) => (
                <option key={l.key} value={l.key}>{l.name} ({l.count})</option>
              ))}
            </optgroup>
          ))}
        </select>
        <select value={province} onChange={(e) => setProvince(e.target.value)} className={select} aria-label="Province">
          <option value="">All provinces</option>
          {meta?.provinces.map(([p, n]) => (
            <option key={p} value={p}>{p} ({n})</option>
          ))}
        </select>
        <select value={party} onChange={(e) => setParty(e.target.value)} className={`${select} max-w-56`} aria-label="Party">
          <option value="">All parties</option>
          {meta?.parties.map(([p, n]) => (
            <option key={p} value={p}>{p} ({n})</option>
          ))}
        </select>
      </div>

      {error && <p className="mt-6 rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">{error}</p>}

      <p className="mt-6 text-sm text-zinc-500">{loading && !items.length ? "Loading…" : `${total.toLocaleString()} results`}</p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((p) => (
          <li key={p.id}>
            <Link
              href={`/politicians/${p.id}`}
              className="flex items-center gap-3 rounded-2xl border border-zinc-200/80 bg-white/90 p-3 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-red-200 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900/80 dark:hover:border-red-900"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={asset(p.photo)} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-xl bg-zinc-100 object-cover object-top dark:bg-zinc-800" />
              <span className="min-w-0">
                <span className="block truncate font-medium text-zinc-900 dark:text-zinc-100">{p.name}</span>
                <span className="flex items-center gap-1.5 truncate text-xs text-zinc-500">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: partyColor(p.party) }} />
                  <span className="truncate">{p.party ?? (p.level === "municipal" ? p.title : "Independent")}</span>
                </span>
                <span className="block truncate text-xs text-zinc-500">{[p.district, p.legislature_short].filter(Boolean).join(" · ")}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {items.length < total && (
        <div className="mt-8 text-center">
          <button onClick={loadMore} disabled={loading} className="rounded-full px-5 py-2.5 text-sm font-medium ring-1 ring-zinc-300 hover:bg-zinc-50 disabled:opacity-50 dark:ring-zinc-700 dark:hover:bg-zinc-800">
            {loading ? "Loading…" : "Load more"}
          </button>
        </div>
      )}
    </div>
  );
}
