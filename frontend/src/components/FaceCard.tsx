"use client";

import Link from "next/link";

import FaceCrop from "@/components/FaceCrop";
import PoliticianFields from "@/components/PoliticianFields";
import { asset, type FaceResult } from "@/lib/api";
import { partyColor, STATUS_STYLE } from "@/lib/format";

export function Subtitle({ party, district, chamber }: { party: string | null; district: string | null; chamber: string }) {
  return (
    <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-zinc-500 dark:text-zinc-400">
      <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: partyColor(party) }} />
      {[party, district, chamber].filter(Boolean).join(" · ")}
    </p>
  );
}

export default function FaceCard({
  face,
  posterSrc,
  imageSize,
  active,
  onActivate,
  delay = 0,
}: {
  face: FaceResult;
  posterSrc: string;
  imageSize: { width: number; height: number };
  active: boolean;
  onActivate: (index: number | null) => void;
  delay?: number;
}) {
  const p = face.politician;
  const style = STATUS_STYLE[face.status];
  const others = face.candidates.filter((c) => c.id !== p?.id);
  const accent = p ? partyColor(p.party) : "#d4d4d8";

  return (
    <article
      id={`face-${face.index}`}
      onMouseEnter={() => onActivate(face.index)}
      onMouseLeave={() => onActivate(null)}
      style={{ animationDelay: `${delay}ms` }}
      className={`rise relative flex flex-col overflow-hidden rounded-3xl border bg-white p-6 pt-7 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl dark:bg-zinc-900 ${
        active ? "-translate-y-1 border-zinc-300 shadow-xl dark:border-zinc-600" : "border-zinc-200/80 dark:border-zinc-800"
      }`}
    >
      <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: `linear-gradient(90deg, ${accent}, ${accent}55)` }} aria-hidden />
      <header className="flex items-start gap-3">
        <FaceCrop src={posterSrc} bbox={face.bbox} imageSize={imageSize} size={72} className="shadow-md ring-2 ring-white dark:ring-zinc-800" />
        {p && (
          <>
            <span className="grid h-7 w-7 shrink-0 self-center place-items-center rounded-full bg-zinc-100 text-xs text-zinc-500 dark:bg-zinc-800" aria-hidden>
              →
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={asset(face.matched_photo ?? p.photo)}
              alt={`Reference photo of ${p.name}`}
              className="h-[72px] w-[72px] shrink-0 rounded-xl bg-zinc-100 object-cover object-top shadow-md ring-2 ring-white dark:bg-zinc-800 dark:ring-zinc-800"
            />
          </>
        )}
        <div className="ml-auto flex flex-col items-end gap-1.5">
          <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            FACE {face.index}
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${style.pill}`}
            title="Cosine similarity between this face and the closest reference photo (not a probability)"
          >
            {style.label}
            {face.score !== null && face.status !== "unknown" ? ` · ${face.score.toFixed(2)}` : ""}
          </span>
        </div>
      </header>

      {p ? (
        <>
          <h3 className="mt-5 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">{p.name}</h3>
          <Subtitle party={p.party} district={p.district} chamber={p.legislature_short} />
          {face.status === "possible" && (
            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-200">
              Low-confidence match. Check the other candidates below before relying on this.
            </p>
          )}
          <div className="mt-5 rounded-2xl bg-zinc-50/80 p-4 dark:bg-zinc-800/40">
            <PoliticianFields p={p} compact />
          </div>
        </>
      ) : (
        <div className="mt-4">
          <h3 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">Not recognised</h3>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            This face doesn&apos;t closely match any sitting politician in our database (federal, provincial,
            territorial or big-city council). It may be a candidate, a former politician, an official from a smaller
            municipality or a private person.
          </p>
        </div>
      )}

      <div className="mt-5 space-y-1 border-t border-zinc-100 pt-3 text-sm dark:border-zinc-800">
        {others.length > 0 && (
          <details className="group">
            <summary className="cursor-pointer list-none py-1 font-medium text-zinc-700 marker:hidden dark:text-zinc-300">
              <span className="inline-block transition group-open:rotate-90">▸</span>{" "}
              {p ? "Other possible matches" : "Closest faces in database"}
            </summary>
            <ul className="mt-2 space-y-2">
              {others.map((c) => (
                <li key={c.id}>
                  <Link href={`/politicians/${c.id}`} className="flex items-center gap-3 rounded-lg p-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-800">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={asset(c.photo)} alt="" className="h-9 w-9 rounded-lg bg-zinc-100 object-cover object-top dark:bg-zinc-800" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-zinc-800 dark:text-zinc-200">{c.name}</span>
                      <span className="block truncate text-xs text-zinc-500">{[c.party, c.legislature_short].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className="text-xs tabular-nums text-zinc-500">{c.score.toFixed(2)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
        {face.candidates.length > 1 && (
          <Link
            href={`/compare?ids=${face.candidates.map((c) => c.id).join(",")}`}
            className="inline-block py-1 text-sm font-medium text-zinc-700 hover:underline dark:text-zinc-300"
          >
            ⇄ Compare these candidates side by side
          </Link>
        )}
        {p && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="flex flex-wrap gap-x-3 gap-y-1">
              {p.sources.filter((s) => s.label !== "Represent API (Open North)").slice(0, 2).map((s) => (
                <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="text-emerald-700 underline decoration-emerald-200 underline-offset-2 hover:decoration-emerald-600 dark:text-emerald-400 dark:decoration-emerald-800">
                  {s.label} ↗
                </a>
              ))}
            </span>
            <Link href={`/politicians/${p.id}`} className="font-medium text-zinc-900 hover:underline dark:text-zinc-100">
              Full profile →
            </Link>
          </div>
        )}
      </div>
    </article>
  );
}
