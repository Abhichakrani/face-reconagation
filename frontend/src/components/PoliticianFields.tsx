import type { PoliticianDetail } from "@/lib/api";
import { formatDate } from "@/lib/format";

export function Field({ label, value }: { label: string; value: React.ReactNode }) {
  const empty = value === null || value === undefined || value === "" || (Array.isArray(value) && !value.length);
  return (
    <div className="min-w-0">
      <dt className="text-xs text-zinc-500 dark:text-zinc-400">{label}</dt>
      <dd
        className={`mt-0.5 text-sm break-words ${
          empty ? "text-zinc-400 dark:text-zinc-500" : "font-semibold text-zinc-900 dark:text-zinc-100"
        }`}
      >
        {empty ? "Not available" : value}
      </dd>
    </div>
  );
}

function list(items: string[], max = 2) {
  if (!items.length) return null;
  const shown = items.slice(0, max).join(", ");
  return items.length > max ? `${shown} +${items.length - max}` : shown;
}

/** The 2-column fact grid shown on face cards and profile pages. */
export default function PoliticianFields({ p, compact = false }: { p: PoliticianDetail; compact?: boolean }) {
  const max = compact ? 2 : 10;
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
      <Field label="Position" value={p.role ? `${p.title} · ${p.role}` : p.title} />
      <Field label={p.title === "Senator" ? "Represents" : "Province / territory"} value={p.province_name} />
      {p.level === "municipal" && <Field label="Council" value={p.legislature_name} />}
      {p.level === "municipal" && <Field label="Ward" value={p.district} />}
      {p.senate ? (
        <>
          <Field label="Appointed" value={formatDate(p.senate.appointed)} />
          <Field label="Mandatory retirement" value={formatDate(p.senate.retirement)} />
          <Field label="Nominated by" value={p.senate.nominated_by} />
        </>
      ) : null}
      <Field label="Age" value={p.age !== null ? `${p.age}` : null} />
      <Field label="Born in" value={p.birthplace} />
      <Field label="Education" value={list(p.education, max)} />
      <Field label="Occupation" value={list(p.occupations, max)} />
      <Field label="Preferred language" value={p.languages.join(", ")} />
      {!compact && (
        <Field
          label="Email"
          value={p.email ? <a className="underline decoration-zinc-300 underline-offset-2" href={`mailto:${p.email}`}>{p.email}</a> : null}
        />
      )}
    </dl>
  );
}
