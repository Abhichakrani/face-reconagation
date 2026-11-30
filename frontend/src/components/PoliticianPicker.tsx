"use client";

import { useEffect, useRef, useState } from "react";

import { asset, searchPoliticians, type PoliticianSummary } from "@/lib/api";
import { partyColor } from "@/lib/format";

/** Type-ahead search over the whole database (name, riding/ward, party, legislature or council). */
export default function PoliticianPicker({
  onPick,
  exclude = [],
  placeholder = "Search a politician by name, riding, ward or party…",
}: {
  onPick: (p: PoliticianSummary) => void;
  exclude?: string[];
  placeholder?: string;
}) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<PoliticianSummary[]>([]);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!q.trim()) {
      setItems([]);
      return;
    }
    let cancelled = false;
    const t = setTimeout(() => {
      searchPoliticians({ q, limit: 8 })
        .then((r) => !cancelled && (setItems(r.items.filter((p) => !exclude.includes(p.id))), setHi(0)))
        .catch(() => !cancelled && setItems([]));
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, exclude.join(",")]);

  useEffect(() => {
    const close = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const pick = (p: PoliticianSummary) => {
    onPick(p);
    setQ("");
    setItems([]);
    setOpen(false);
  };

  return (
    <div ref={box} className="relative">
      <input
        value={q}
        onChange={(e) => (setQ(e.target.value), setOpen(true))}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setHi((h) => Math.min(h + 1, items.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setHi((h) => Math.max(h - 1, 0));
          } else if (e.key === "Enter" && items[hi]) {
            e.preventDefault();
            pick(items[hi]);
          } else if (e.key === "Escape") setOpen(false);
        }}
        placeholder={placeholder}
        aria-label="Search politicians"
        className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
      />
      {open && items.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-80 w-full overflow-auto rounded-xl border border-zinc-200 bg-white p-1 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
          {items.map((p, i) => (
            <li key={p.id}>
              <button
                type="button"
                onMouseEnter={() => setHi(i)}
                onClick={() => pick(p)}
                className={`flex w-full items-center gap-3 rounded-lg p-1.5 text-left ${i === hi ? "bg-zinc-100 dark:bg-zinc-800" : ""}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={asset(p.photo)} alt="" className="h-9 w-9 shrink-0 rounded-lg bg-zinc-100 object-cover object-top dark:bg-zinc-800" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">{p.name}</span>
                  <span className="flex items-center gap-1.5 truncate text-xs text-zinc-500">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: partyColor(p.party) }} />
                    <span className="truncate">{[p.title, p.district, p.legislature_short].filter(Boolean).join(" · ")}</span>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
