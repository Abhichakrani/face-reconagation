import CoverageStats from "@/components/CoverageStats";
import Recognizer from "@/components/Recognizer";

const STEPS = [
  {
    title: "Upload any image",
    body: "Campaign posters, flyers, screenshots or news photos — even with many faces.",
    icon: "M4 16l4-4a3 3 0 0 1 4 0l5 5M14 14l1-1a3 3 0 0 1 4 0l1 1M14 8h.01M6 20h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2z",
  },
  {
    title: "Every face is found",
    body: "A neural detector locates each face, then turns it into a 512-number fingerprint.",
    icon: "M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M9 10h.01M15 10h.01M9.5 15a3.5 3.5 0 0 0 5 0",
  },
  {
    title: "Matched & explained",
    body: "Compared with 1,200+ legislators. You get party, riding, background and sources.",
    icon: "M9 12l2 2 4-4M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z",
  },
];

export default function Home() {
  return (
    <>
      <section className="rise mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-white/70 px-3 py-1 text-xs font-medium text-red-700 shadow-sm backdrop-blur dark:border-red-900 dark:bg-zinc-900/70 dark:text-red-300">
          <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
          MPs · Senators · Provincial &amp; territorial legislators
        </span>
        <h1 className="mt-6 text-5xl font-semibold tracking-tight text-zinc-900 sm:text-6xl dark:text-zinc-50">
          Who&apos;s on this{" "}
          <span className="bg-gradient-to-r from-red-600 via-rose-500 to-orange-500 bg-clip-text text-transparent">poster?</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-zinc-600 dark:text-zinc-400">
          Drop in a political poster or photo. PolitiScan finds every face and tells you which Canadian legislator it
          is — in under a second.
        </p>
      </section>

      <div className="rise mx-auto mt-12 max-w-6xl" style={{ animationDelay: "120ms" }}>
        <Recognizer />
      </div>

      <section className="mx-auto mt-24 max-w-5xl">
        <div className="grid gap-5 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <div
              key={s.title}
              className="rise group rounded-3xl border border-zinc-200/80 bg-white/80 p-6 shadow-sm backdrop-blur transition hover:-translate-y-1 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900/70"
              style={{ animationDelay: `${200 + i * 80}ms` }}
            >
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-red-50 to-orange-50 text-red-600 ring-1 ring-red-100 dark:from-red-950 dark:to-orange-950 dark:text-red-400 dark:ring-red-900">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d={s.icon} />
                  </svg>
                </span>
                <span className="text-xs font-semibold tracking-widest text-zinc-400">STEP {i + 1}</span>
              </div>
              <h3 className="mt-4 font-semibold text-zinc-900 dark:text-zinc-50">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      <CoverageStats />
    </>
  );
}
