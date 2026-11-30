export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

export type MatchStatus = "match" | "possible" | "unknown";

export interface PoliticianSummary {
  id: string;
  name: string;
  title: string | null;
  party: string | null;
  district: string | null;
  province: string | null;
  legislature: string;
  legislature_short: string;
  level: "federal" | "provincial" | "territorial";
  photo: string | null;
}

export interface Office {
  type?: string;
  postal?: string;
  tel?: string;
  fax?: string;
}

export interface PoliticianDetail extends PoliticianSummary {
  first_name: string | null;
  last_name: string | null;
  legislature_name: string;
  province_name: string | null;
  role: string | null;
  gender: string | null;
  email: string | null;
  profile_url: string | null;
  personal_url: string | null;
  offices: Office[];
  languages: string[];
  senate: { appointed: string | null; retirement: string | null; nominated_by: string | null } | null;
  date_of_birth: string | null;
  age: number | null;
  birthplace: string | null;
  education: string[];
  occupations: string[];
  description: string | null;
  wikipedia: string | null;
  reference_photos: string[];
  reference_faces: number;
  sources: { label: string; url: string }[];
}

export interface Candidate extends PoliticianSummary {
  score: number;
  status: MatchStatus;
}

export interface FaceResult {
  index: number;
  bbox: [number, number, number, number];
  det_score: number;
  status: MatchStatus;
  politician: PoliticianDetail | null;
  score: number | null;
  matched_photo: string | null;
  candidates: Candidate[];
}

export interface RecognizeResponse {
  image: { width: number; height: number };
  faces: FaceResult[];
  elapsed_ms: number;
}

export interface Meta {
  generated_at: string;
  total: number;
  legislatures: { key: string; name: string; level: string; count: number }[];
  provinces: [string, number][];
  parties: [string, number][];
}

/** Turn a backend-relative path like /photos/x.jpg into an absolute URL. */
export function asset(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  return path.startsWith("http") ? path : `${API_URL}${path}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, init);
  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      if (body?.detail) detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
    } catch {
      /* not JSON */
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export function recognize(file: Blob, filename = "poster.jpg"): Promise<RecognizeResponse> {
  const body = new FormData();
  body.append("file", file, filename);
  return request<RecognizeResponse>("/api/recognize", { method: "POST", body });
}

export function searchPoliticians(params: Record<string, string | number | undefined>) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v !== undefined && v !== "" && qs.set(k, String(v)));
  return request<{ total: number; items: PoliticianSummary[] }>(`/api/politicians?${qs}`);
}

export function getPolitician(id: string, init?: RequestInit) {
  return request<PoliticianDetail>(`/api/politicians/${encodeURIComponent(id)}`, init);
}

export function getMeta(init?: RequestInit) {
  return request<Meta>("/api/meta", init);
}
