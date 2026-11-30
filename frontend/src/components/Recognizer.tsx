"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import FaceCard from "@/components/FaceCard";
import PosterOverlay from "@/components/PosterOverlay";
import { asset, recognize, searchPoliticians, type RecognizeResponse } from "@/lib/api";

type Phase = "idle" | "working" | "done" | "error";

const ACCEPT = "image/jpeg,image/png,image/webp";

/** Builds a fake "town hall" poster from 3 random official portraits so visitors can try the app instantly. */
async function makeDemoPoster(): Promise<Blob> {
  const offset = Math.floor(Math.random() * 300);
  const { items } = await searchPoliticians({ legislature: "hoc", limit: 60, offset });
  const picks = items.filter((p) => p.photo).sort(() => Math.random() - 0.5).slice(0, 3);
  const imgs = await Promise.all(
    picks.map(
      (p) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = asset(p.photo)!;
        }),
    ),
  );
  const W = 1200, H = 760;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#7f1d1d");
  g.addColorStop(1, "#1e3a8a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 64px system-ui, sans-serif";
  ctx.fillText("TOWN HALL · TONIGHT", 60, 110);
  ctx.font = "28px system-ui, sans-serif";
  ctx.fillText("Community centre · 7 PM · All welcome", 60, 160);
  imgs.forEach((img, i) => {
    const w = 300, h = (img.height / img.width) * w;
    ctx.save();
    ctx.translate(90 + i * 370 + w / 2, 230 + h / 2 + (i % 2) * 30);
    ctx.rotate(((i - 1) * 4 * Math.PI) / 180); // slight tilt, like a real collage
    ctx.filter = `saturate(${1.2 + i * 0.2}) contrast(1.1)`;
    ctx.fillStyle = "#fff";
    ctx.fillRect(-w / 2 - 8, -h / 2 - 8, w + 16, h + 16);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  });
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not build demo poster"))), "image/jpeg", 0.9),
  );
}

export default function Recognizer() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [result, setResult] = useState<RecognizeResponse | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const run = useCallback(async (blob: Blob, name?: string) => {
    if (!blob.type.startsWith("image/")) {
      setError("Please choose an image file (JPEG, PNG or WebP).");
      setPhase("error");
      return;
    }
    setSrc((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(blob);
    });
    setResult(null);
    setError(null);
    setPhase("working");
    try {
      const res = await recognize(blob, name);
      setResult(res);
      setPhase("done");
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg === "Failed to fetch" ? "Can't reach the recognition server. Is the backend running?" : msg);
      setPhase("error");
    }
  }, []);

  // Paste an image from the clipboard anywhere on the page
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith("image/"));
      const file = item?.getAsFile();
      if (file) run(file, "pasted.png");
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [run]);

  const demo = async () => {
    setPhase("working");
    setError(null);
    try {
      await run(await makeDemoPoster(), "demo.jpg");
    } catch (e) {
      setError(e instanceof Error && e.message !== "Failed to fetch" ? e.message : "Can't reach the recognition server. Is the backend running?");
      setPhase("error");
    }
  };

  const recognised = result?.faces.filter((f) => f.status !== "unknown").length ?? 0;

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) run(f, f.name);
        }}
        className={`dot-grid relative overflow-hidden rounded-[2rem] border-2 border-dashed p-8 text-center shadow-xl shadow-zinc-900/5 transition sm:p-14 ${
          dragging
            ? "scale-[1.01] border-red-400 bg-red-50/80 dark:bg-red-950/40"
            : "border-zinc-300/80 bg-white/80 backdrop-blur dark:border-zinc-700 dark:bg-zinc-900/70"
        }`}
      >
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-red-500 to-rose-700 text-white shadow-lg shadow-red-500/30">
          <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 16V4m0 0l-4 4m4-4l4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
          </svg>
        </div>
        <p className="mt-5 text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          {dragging ? "Release to scan" : "Drop a poster here"}
        </p>
        <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
          or paste with <kbd className="rounded-md border border-zinc-300 bg-zinc-50 px-1.5 py-0.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-800">Ctrl</kbd>{" "}
          + <kbd className="rounded-md border border-zinc-300 bg-zinc-50 px-1.5 py-0.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-800">V</kbd> · JPEG, PNG or WebP up to 12 MB
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={phase === "working"}
            className="rounded-full bg-gradient-to-r from-red-600 to-rose-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-red-600/25 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-red-600/30 disabled:translate-y-0 disabled:opacity-50"
          >
            Choose image
          </button>
          <button
            type="button"
            onClick={demo}
            disabled={phase === "working"}
            className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-zinc-800 shadow-sm ring-1 ring-zinc-200 transition hover:-translate-y-0.5 hover:shadow-md disabled:translate-y-0 disabled:opacity-50 dark:bg-zinc-800 dark:text-zinc-100 dark:ring-zinc-700"
          >
            ✨ Try a demo poster
          </button>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) run(f, f.name);
            e.target.value = "";
          }}
        />
        <p className="mt-8 inline-flex items-center gap-1.5 text-xs text-zinc-400">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
            <rect x="5" y="11" width="14" height="9" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          Images are processed in memory and never stored
        </p>
      </div>

      {phase === "working" && (
        <div className="mt-12 flex flex-col items-center gap-4" role="status">
          {src && (
            <div className="relative overflow-hidden rounded-2xl shadow-2xl ring-1 ring-zinc-200 dark:ring-zinc-800">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="Scanning your image" className="block max-h-[50vh] w-auto opacity-80" />
              <div className="scan-line" />
            </div>
          )}
          <p className="flex items-center gap-2.5 text-sm font-medium text-zinc-600 dark:text-zinc-400">
            <span className="h-2 w-2 animate-ping rounded-full bg-red-500" />
            Detecting faces and searching 1,200+ legislators…
          </p>
        </div>
      )}

      {phase === "error" && error && (
        <div className="mt-8 rounded-2xl bg-red-50 p-4 text-sm text-red-800 ring-1 ring-red-200 dark:bg-red-950 dark:text-red-200 dark:ring-red-900" role="alert">
          {error}
        </div>
      )}

      {phase === "done" && result && src && (
        <section ref={resultsRef} className="rise mt-16 scroll-mt-24">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Results</h2>
            <div className="flex flex-wrap gap-2 text-sm">
              {[
                [`${result.faces.length}`, result.faces.length === 1 ? "face found" : "faces found"],
                [`${recognised}`, "recognised"],
                [`${result.elapsed_ms} ms`, "processing"],
              ].map(([v, l]) => (
                <span key={l} className="rounded-full bg-white px-3.5 py-1.5 shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-50">{v}</span>{" "}
                  <span className="text-zinc-500">{l}</span>
                </span>
              ))}
            </div>
          </div>
          <PosterOverlay src={src} faces={result.faces} imageSize={result.image} active={active} onActivate={setActive} />
          {result.faces.length === 0 ? (
            <p className="mt-8 text-center text-zinc-500">
              No faces detected. Try a sharper image, or one where faces are larger than about 30 pixels.
            </p>
          ) : (
            <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {result.faces.map((f) => (
                <FaceCard
                  delay={f.index * 70}
                  key={f.index}
                  face={f}
                  posterSrc={src}
                  imageSize={result.image}
                  active={active === f.index}
                  onActivate={setActive}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
