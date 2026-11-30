import type { Metadata } from "next";

export const metadata: Metadata = { title: "How it works" };

const STEPS = [
  {
    title: "1 · Collect",
    body: "A Python pipeline pulls every sitting legislator from 15 legislatures — the House of Commons, the Senate and all 13 provincial and territorial assemblies — plus the mayors and councillors of 22 large cities, with their official portraits.",
  },
  {
    title: "2 · Enrich",
    body: "Each person is matched to Wikidata by name within their legislature, adding birth date, birthplace, education, occupation and extra Wikimedia Commons photos.",
  },
  {
    title: "3 · Index",
    body: "Every reference photo goes through a face detector (SCRFD) and a face recognition network (ArcFace, ResNet-50) that turns each face into a 512-number embedding.",
  },
  {
    title: "4 · Match",
    body: "When you upload a poster, every face is detected, aligned and embedded the same way, then compared to all reference embeddings with cosine similarity.",
  },
];

const SOURCES = [
  ["Open North Represent API", "MPs, 11 provincial/territorial legislatures and 22 city councils: names, ridings/wards, parties, photos, contact details", "https://represent.opennorth.ca"],
  ["Senate of Canada", "Senators, affiliations, appointment and retirement dates", "https://sencanada.ca/en/senators/"],
  ["NL House of Assembly", "Newfoundland and Labrador members (official list)", "https://www.assembly.nl.ca/Members/members.aspx"],
  ["Legislative Assembly of Nunavut", "Nunavut MLAs (consensus government, no parties)", "https://www.assembly.nu.ca/members/mla"],
  ["Wikidata / Wikimedia Commons", "Birth date, birthplace, education, occupation, extra photos", "https://www.wikidata.org"],
];

export default function About() {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">How it works</h1>
      <p className="mt-3 text-lg text-zinc-600 dark:text-zinc-400">
        PolitiScan is a portfolio project that identifies Canadian legislators in posters and photos using open data and
        open-source face recognition.
      </p>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {STEPS.map((s) => (
          <div key={s.title} className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="font-semibold text-zinc-900 dark:text-zinc-50">{s.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{s.body}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-12 text-xl font-semibold text-zinc-900 dark:text-zinc-50">Reading the results</h2>
      <ul className="mt-4 space-y-3 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
        <li>
          <span className="font-semibold text-emerald-700 dark:text-emerald-400">Strong match</span> — the face is very
          similar to a reference photo. The number shown is the cosine similarity (roughly −1 to 1), not a probability.
        </li>
        <li>
          <span className="font-semibold text-amber-700 dark:text-amber-400">Possible match</span> — similar, but not
          similar enough to be confident. Compare the other candidates listed on the card.
        </li>
        <li>
          <span className="font-semibold text-zinc-600 dark:text-zinc-400">Not recognised</span> — no politician in the
          database is close enough. The system deliberately says “unknown” instead of guessing.
        </li>
      </ul>

      <h2 className="mt-12 text-xl font-semibold text-zinc-900 dark:text-zinc-50">Limitations</h2>
      <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
        <li>Most backbenchers have a single official portrait, so heavily edited, stylised or low-resolution faces may be missed.</li>
        <li>Sitting federal, provincial and territorial legislators plus 22 big-city councils are covered — not candidates, former politicians or smaller municipalities. Some city websites block photo downloads, so a few councils are listed but can&apos;t be face-matched.</li>
        <li>To double-check a result, use <a className="underline" href="/compare">Compare</a> to score a photo directly against one person&apos;s reference photos.</li>
        <li>Profile details come from public sources and may be incomplete or out of date. Always verify with the linked sources.</li>
        <li>Face recognition can be wrong. Never use these results as the sole basis for any decision about a person.</li>
      </ul>

      <h2 className="mt-12 text-xl font-semibold text-zinc-900 dark:text-zinc-50">Privacy</h2>
      <p className="mt-4 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
        Uploaded images are processed in memory and discarded immediately — they are never written to disk or logged.
        Faces are only compared against public office holders; the system cannot identify private individuals.
      </p>

      <h2 className="mt-12 text-xl font-semibold text-zinc-900 dark:text-zinc-50">Data sources</h2>
      <div className="mt-4 overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-left text-sm">
          <tbody>
            {SOURCES.map(([name, what, url]) => (
              <tr key={name} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800">
                <td className="p-3 align-top font-medium">
                  <a href={url} target="_blank" rel="noreferrer" className="underline decoration-zinc-300 underline-offset-2">
                    {name}
                  </a>
                </td>
                <td className="p-3 text-zinc-600 dark:text-zinc-400">{what}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-12 text-xl font-semibold text-zinc-900 dark:text-zinc-50">Licences</h2>
      <p className="mt-4 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
        Face models are InsightFace&apos;s pretrained <code>buffalo_l</code> package, released for non-commercial research
        use only. Official portraits remain the property of their respective legislatures; Wikimedia images are used
        under their Commons licences. This site is not affiliated with any government or legislature.
      </p>
    </div>
  );
}
