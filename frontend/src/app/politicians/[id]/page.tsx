import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Subtitle } from "@/components/FaceCard";
import PoliticianFields from "@/components/PoliticianFields";
import { asset, getPolitician, type PoliticianDetail } from "@/lib/api";
import { titleCase } from "@/lib/format";

type Props = { params: Promise<{ id: string }> };

async function load(id: string): Promise<PoliticianDetail | null> {
  try {
    return await getPolitician(id, { next: { revalidate: 3600 } });
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("404")) return null;
    if (e instanceof Error && e.message.includes("not found")) return null;
    throw e;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).id).catch(() => null);
  return { title: p ? `${p.name} (${p.legislature_short})` : "Politician" };
}

export default async function PoliticianPage({ params }: Props) {
  const p = await load((await params).id);
  if (!p) notFound();

  return (
    <article>
      <Link href="/politicians" className="text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
        ← Directory
      </Link>
      <div className="mt-6 grid gap-8 md:grid-cols-[260px_1fr]">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={asset(p.photo)}
            alt={`Official photo of ${p.name}`}
            className="aspect-[4/5] w-full max-w-[260px] rounded-2xl bg-zinc-100 object-cover object-top dark:bg-zinc-800"
          />
          {p.reference_photos.length > 1 && (
            <div className="mt-3">
              <p className="text-xs text-zinc-500">Reference photos used for matching</p>
              <div className="mt-2 flex gap-2">
                {p.reference_photos.map((src) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={src} src={asset(src)} alt="" className="h-14 w-14 rounded-lg bg-zinc-100 object-cover object-top dark:bg-zinc-800" />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="min-w-0">
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">{p.name}</h1>
          <Subtitle party={p.party} district={p.district} chamber={p.legislature_name} />
          {p.description && <p className="mt-3 text-zinc-600 dark:text-zinc-400">{titleCase(p.description)}</p>}
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            <Link href={`/compare?verify=${p.id}`} className="rounded-full bg-zinc-900 px-4 py-2 font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900">
              Verify a photo of {p.first_name || p.name}
            </Link>
            <Link href={`/compare?ids=${p.id}`} className="rounded-full px-4 py-2 font-medium ring-1 ring-zinc-300 hover:bg-zinc-50 dark:ring-zinc-700 dark:hover:bg-zinc-800">
              Compare with others
            </Link>
          </div>

          <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <PoliticianFields p={p} />
          </div>

          {p.offices.length > 0 && (
            <section className="mt-8">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Offices</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {p.offices.map((o, i) => (
                  <div key={i} className="rounded-2xl border border-zinc-200 bg-white p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900">
                    <p className="text-xs font-medium tracking-wide text-zinc-500 uppercase">{o.type ?? "Office"}</p>
                    {o.postal && <p className="mt-1 whitespace-pre-line text-zinc-800 dark:text-zinc-200">{o.postal}</p>}
                    {o.tel && <p className="mt-2 text-zinc-600 dark:text-zinc-400">Tel. {o.tel}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="mt-8">
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Sources</h2>
            <ul className="mt-3 flex flex-wrap gap-2 text-sm">
              {[...p.sources, ...(p.wikipedia ? [{ label: "Wikipedia", url: p.wikipedia }] : []),
                ...(p.personal_url ? [{ label: "Personal website", url: p.personal_url }] : [])].map((s) => (
                <li key={s.url + s.label}>
                  <a href={s.url} target="_blank" rel="noreferrer" className="inline-block rounded-full px-3 py-1.5 ring-1 ring-zinc-200 hover:bg-zinc-50 dark:ring-zinc-700 dark:hover:bg-zinc-800">
                    {s.label} ↗
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </article>
  );
}
