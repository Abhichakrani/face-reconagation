"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import FaceCrop from "@/components/FaceCrop";
import PoliticianPicker from "@/components/PoliticianPicker";
import {
  asset,
  compareFaces,
  getHealth,
  getPolitician,
  type CompareResponse,
  type PoliticianDetail,
  type PoliticianSummary,
} from "@/lib/api";
import { formatDate, partyColor, STATUS_STYLE } from "@/lib/format";

const MAX_SIDE_BY_SIDE = 4;
const card = "rounded-3xl border border-zinc-200/80 bg-white/90 p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/80";
const primaryBtn =
  "rounded-full bg-gradient-to-r from-red-600 to-rose-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-600/25 transition hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-50";

function errorText(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return msg === "Failed to fetch" ? "Can't reach the recognition server. Is the backend running?" : msg;
}

/* ------------------------------------------------------------------ shared bits */

function PhotoDrop({ label, file, onFile }: { label: string; file: File | null; onFile: (f: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return setUrl(null);
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  return (
    <button
      type="button"
      onClick={() => input.current?.click()}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const f = e.dataTransfer.files?.[0];
        if (f?.type.startsWith("image/")) onFile(f);
      }}
      className="group relative grid aspect-[4/5] w-full place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-zinc-300 bg-zinc-50/60 text-center transition hover:border-red-400 dark:border-zinc-700 dark:bg-zinc-800/40"
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={label} className="absolute inset-0 h-full w-full object-contain" />
      ) : (
        <span className="px-4 text-sm text-zinc-500">
          <span className="block text-2xl">⬆</span>
          <span className="mt-2 block font-medium text-zinc-700 dark:text-zinc-300">{label}</span>
          Click or drop an image
        </span>
      )}
      {url && (
        <span className="absolute bottom-2 rounded-full bg-black/60 px-3 py-1 text-xs text-white opacity-0 transition group-hover:opacity-100">
          Change photo
        </span>
      )}
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
    </button>
  );
}

function ScoreBar({ score, thresholds }: { score: number; thresholds: { match: number; possible: number } }) {
  const pct = (v: number) => `${Math.max(0, Math.min(1, v)) * 100}%`;
  return (
    <div className="mt-4">
      <div className="relative h-3 rounded-full bg-gradient-to-r from-zinc-200 via-amber-200 to-emerald-300 dark:from-zinc-700 dark:via-amber-800 dark:to-emerald-700">
        {[thresholds.possible, thresholds.match].map((t) => (
          <span key={t} className="absolute -top-1 h-5 w-px bg-zinc-500" style={{ left: pct(t) }} title={`threshold ${t}`} />
        ))}
        <span
          className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-zinc-900 shadow dark:border-zinc-900 dark:bg-white"
          style={{ left: pct(score) }}
        />
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-zinc-500">
        <span>0 · different people</span>
        <span>possible ≥ {thresholds.possible.toFixed(2)} · match ≥ {thresholds.match.toFixed(2)}</span>
        <span>1 · identical</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ verify a face */

function VerifyFace({ initial }: { initial: PoliticianSummary | null }) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [mode, setMode] = useState<"politician" | "photo">("politician");
  const [target, setTarget] = useState<PoliticianSummary | null>(initial);
  const [other, setOther] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [res, setRes] = useState<CompareResponse | null>(null);
  const [srcs, setSrcs] = useState<{ a: string; b?: string } | null>(null);
  const [thresholds, setThresholds] = useState({ match: 0.4, possible: 0.3 });

  useEffect(() => setTarget(initial), [initial]);
  useEffect(() => {
    getHealth().then((h) => setThresholds(h.thresholds)).catch(() => {});
  }, []);
  useEffect(() => () => {
    if (srcs) {
      URL.revokeObjectURL(srcs.a);
      if (srcs.b) URL.revokeObjectURL(srcs.b);
    }
  }, [srcs]);

  const ready = photo && (mode === "politician" ? target : other);

  const run = async () => {
    if (!photo) return;
    setBusy(true);
    setError(null);
    setRes(null);
    try {
      const r = await compareFaces(photo, mode === "politician" ? { politicianId: target!.id } : { other: other! });
      setSrcs({ a: URL.createObjectURL(photo), b: mode === "photo" && other ? URL.createObjectURL(other) : undefined });
      setRes(r);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const tab = (m: typeof mode, label: string) => (
    <button
      type="button"
      onClick={() => (setMode(m), setRes(null))}
      className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
        mode === m ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100" : "text-zinc-500"
      }`}
    >
      {label}
    </button>
  );

  const style = res ? STATUS_STYLE[res.status] : null;
  const p = res?.politician;
  const better = res?.best_overall?.find((c) => c.id !== p?.id && c.score > (res?.score ?? 1) && c.status !== "unknown");

  return (
    <section className={card}>
      <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">Verify a face</h2>
      <p className="mt-1 text-sm text-zinc-500">
        Check whether the person in your photo is a specific politician, or whether two photos show the same person.
        The largest face in each photo is used.
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div>
          <p className="mb-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">1 · Your photo</p>
          <PhotoDrop label="Photo to check" file={photo} onFile={(f) => (setPhoto(f), setRes(null))} />
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">2 · Compare with</p>
            <div className="flex gap-1 rounded-full bg-zinc-100 p-1 dark:bg-zinc-900">
              {tab("politician", "A politician")}
              {tab("photo", "Another photo")}
            </div>
          </div>
          {mode === "politician" ? (
            <div className="space-y-3">
              <PoliticianPicker onPick={(x) => (setTarget(x), setRes(null))} />
              {target ? (
                <div className="flex items-center gap-4 rounded-2xl bg-zinc-50 p-4 dark:bg-zinc-800/50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={asset(target.photo)} alt="" className="h-24 w-20 rounded-xl bg-zinc-200 object-cover object-top dark:bg-zinc-700" />
                  <div className="min-w-0">
                    <p className="font-semibold text-zinc-900 dark:text-zinc-100">{target.name}</p>
                    <p className="text-sm text-zinc-500">{[target.title, target.district].filter(Boolean).join(" · ")}</p>
                    <p className="text-sm text-zinc-500">{target.legislature_short}</p>
                  </div>
                  <button type="button" onClick={() => setTarget(null)} className="ml-auto text-sm text-zinc-400 hover:text-zinc-700" aria-label="Clear">
                    ✕
                  </button>
                </div>
              ) : (
                <p className="rounded-2xl bg-zinc-50 p-4 text-sm text-zinc-500 dark:bg-zinc-800/50">
                  Try a name like “Vincent Crisanti” or a riding / ward like “Etobicoke North”.
                </p>
              )}
            </div>
          ) : (
            <PhotoDrop label="Second photo" file={other} onFile={(f) => (setOther(f), setRes(null))} />
          )}
        </div>
      </div>

      <div className="mt-6 flex items-center gap-4">
        <button type="button" onClick={run} disabled={!ready || busy} className={primaryBtn}>
          {busy ? "Comparing…" : "Compare faces"}
        </button>
        {error && <p className="text-sm text-red-700 dark:text-red-300">{error}</p>}
      </div>

      {res && style && srcs && (
        <div className="rise mt-8 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-4">
            <FaceCrop src={srcs.a} bbox={res.a.bbox} imageSize={res.a.image} size={96} className="shadow-md" />
            <span className="text-xl text-zinc-400">⇄</span>
            {res.b && srcs.b ? (
              <FaceCrop src={srcs.b} bbox={res.b.bbox} imageSize={res.b.image} size={96} className="shadow-md" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={asset(res.references?.[0]?.photo ?? p?.photo)} alt="" className="h-24 w-24 rounded-xl bg-zinc-100 object-cover object-top shadow-md dark:bg-zinc-800" />
            )}
            <div className="ml-2">
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${style.pill}`}>
                {res.status === "match" ? "Same person" : res.status === "possible" ? "Possibly the same person" : "Not the same person"}
              </span>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">{res.score.toFixed(2)}</p>
              <p className="text-xs text-zinc-500">similarity{p ? ` with ${p.name}` : ""}</p>
            </div>
          </div>
          <ScoreBar score={res.score} thresholds={thresholds} />

          {(res.a.faces_found > 1 || (res.b?.faces_found ?? 0) > 1) && (
            <p className="mt-4 rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              Several faces were found; the largest one was compared (shown above). Crop the photo if that&apos;s the wrong person.
            </p>
          )}
          {better && (
            <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
              This face looks more like{" "}
              <Link href={`/politicians/${better.id}`} className="font-semibold underline">{better.name}</Link> ({better.score.toFixed(2)},{" "}
              {better.legislature_short}).
            </p>
          )}

          {res.references && res.references.length > 1 && (
            <div className="mt-5">
              <p className="text-xs font-medium tracking-wide text-zinc-500 uppercase">Score per reference photo</p>
              <div className="mt-2 flex flex-wrap gap-3">
                {res.references.map((r) => (
                  <figure key={r.photo} className="text-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={asset(r.photo)} alt="" className="h-16 w-16 rounded-lg bg-zinc-100 object-cover object-top dark:bg-zinc-800" />
                    <figcaption className="mt-1 text-xs tabular-nums text-zinc-500">{r.score.toFixed(2)}</figcaption>
                  </figure>
                ))}
              </div>
            </div>
          )}

          {res.best_overall && (
            <div className="mt-5">
              <p className="text-xs font-medium tracking-wide text-zinc-500 uppercase">Closest people in the whole database</p>
              <ul className="mt-2 grid gap-2 sm:grid-cols-3">
                {res.best_overall.map((c) => (
                  <li key={c.id}>
                    <Link href={`/politicians/${c.id}`} className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-800">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={asset(c.photo)} alt="" className="h-9 w-9 rounded-lg bg-zinc-100 object-cover object-top dark:bg-zinc-800" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-zinc-800 dark:text-zinc-200">{c.name}</span>
                        <span className="block truncate text-xs text-zinc-500">{c.legislature_short}</span>
                      </span>
                      <span className="text-xs tabular-nums text-zinc-500">{c.score.toFixed(2)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ side by side */

type Row = [string, (p: PoliticianDetail) => React.ReactNode];

const ROWS: Row[] = [
  ["Position", (p) => (p.role ? `${p.title} · ${p.role}` : p.title)],
  ["Party", (p) => p.party ?? (p.level === "municipal" ? "Non-partisan" : "Independent")],
  ["Riding / ward", (p) => p.district],
  ["Body", (p) => p.legislature_name],
  ["Level", (p) => p.level.charAt(0).toUpperCase() + p.level.slice(1)],
  ["Province / territory", (p) => p.province_name],
  ["Age", (p) => (p.age !== null ? p.age : null)],
  ["Date of birth", (p) => formatDate(p.date_of_birth)],
  ["Born in", (p) => p.birthplace],
  ["Education", (p) => p.education.join(", ")],
  ["Occupation", (p) => p.occupations.join(", ")],
  ["Languages", (p) => p.languages.join(", ")],
  ["Email", (p) => (p.email ? <a className="underline decoration-zinc-300 underline-offset-2" href={`mailto:${p.email}`}>{p.email}</a> : null)],
  ["Phone", (p) => p.offices.find((o) => o.tel)?.tel],
  ["Reference faces", (p) => p.reference_faces],
];

function SideBySide({ ids, setIds, onVerify }: { ids: string[]; setIds: (ids: string[]) => void; onVerify: (p: PoliticianSummary) => void }) {
  const [people, setPeople] = useState<Record<string, PoliticianDetail>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ids.filter((id) => !people[id]).forEach((id) =>
      getPolitician(id)
        .then((p) => setPeople((old) => ({ ...old, [id]: p })))
        .catch((e) => setError(`${id}: ${errorText(e)}`)),
    );
  }, [ids, people]);

  const shown = ids.map((id) => people[id]).filter(Boolean);
  const empty = (v: React.ReactNode) => v === null || v === undefined || v === "";

  return (
    <section className={card}>
      <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">Compare politicians side by side</h2>
      <p className="mt-1 text-sm text-zinc-500">
        Add up to {MAX_SIDE_BY_SIDE} people — useful for telling apart look-alike candidates from a scan.
      </p>
      <div className="mt-4 max-w-xl">
        {ids.length < MAX_SIDE_BY_SIDE ? (
          <PoliticianPicker exclude={ids} onPick={(p) => setIds([...ids, p.id])} placeholder="Add a politician to compare…" />
        ) : (
          <p className="text-sm text-zinc-500">Maximum of {MAX_SIDE_BY_SIDE} reached — remove someone to add another.</p>
        )}
      </div>
      {error && <p className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}

      {shown.length > 0 && (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[520px] table-fixed border-separate border-spacing-0 text-sm">
            <colgroup>
              <col className="w-36" />
              {shown.map((p) => (
                <col key={p.id} />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th />
                {shown.map((p) => (
                  <th key={p.id} className="px-3 pb-4 text-left align-top font-normal">
                    <div className="relative">
                      <span className="absolute inset-x-0 -top-1 h-1 rounded-full" style={{ background: partyColor(p.party) }} />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={asset(p.photo)} alt="" className="mt-2 aspect-[4/5] w-full max-w-[150px] rounded-xl bg-zinc-100 object-cover object-top dark:bg-zinc-800" />
                      <Link href={`/politicians/${p.id}`} className="mt-2 block font-semibold text-zinc-900 hover:underline dark:text-zinc-50">
                        {p.name}
                      </Link>
                      <div className="mt-1 flex flex-wrap gap-x-3 text-xs">
                        <button type="button" onClick={() => onVerify(p)} className="text-emerald-700 hover:underline dark:text-emerald-400">
                          Verify a photo
                        </button>
                        <button type="button" onClick={() => setIds(ids.filter((x) => x !== p.id))} className="text-zinc-400 hover:text-zinc-700">
                          Remove
                        </button>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map(([label, get]) => {
                const values = shown.map(get);
                const differs = shown.length > 1 && new Set(values.map((v) => (typeof v === "object" ? null : String(v ?? "")))).size > 1;
                return (
                  <tr key={label}>
                    <th className="border-t border-zinc-100 py-2.5 pr-3 text-left align-top text-xs font-medium text-zinc-500 dark:border-zinc-800">{label}</th>
                    {values.map((v, i) => (
                      <td
                        key={shown[i].id}
                        className={`border-t border-zinc-100 px-3 py-2.5 align-top break-words dark:border-zinc-800 ${
                          empty(v) ? "text-zinc-400" : differs ? "font-semibold text-zinc-900 dark:text-zinc-100" : "text-zinc-700 dark:text-zinc-300"
                        }`}
                      >
                        {empty(v) ? "—" : v}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {shown.length > 1 && <p className="mt-3 text-xs text-zinc-400">Values that differ between people are in bold.</p>}
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ page */

export default function Compare() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const ids = (params.get("ids") ?? "").split(",").filter(Boolean).slice(0, MAX_SIDE_BY_SIDE);
  const verifyId = params.get("verify");
  const [verifyTarget, setVerifyTarget] = useState<PoliticianSummary | null>(null);
  const verifyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (verifyId) getPolitician(verifyId).then(setVerifyTarget).catch(() => {});
  }, [verifyId]);

  const setIds = (next: string[]) => {
    const qs = new URLSearchParams(params.toString());
    if (next.length) qs.set("ids", next.join(","));
    else qs.delete("ids");
    router.replace(`${pathname}?${qs}`, { scroll: false });
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Compare</h1>
        <p className="mt-2 text-zinc-600 dark:text-zinc-400">
          Double-check a match by comparing faces directly, or put politicians next to each other.
        </p>
      </div>
      <div ref={verifyRef}>
        <VerifyFace initial={verifyTarget} />
      </div>
      <SideBySide
        ids={ids}
        setIds={setIds}
        onVerify={(p) => {
          setVerifyTarget(p);
          verifyRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
      />
    </div>
  );
}
