"use client";

import type { FaceResult } from "@/lib/api";
import { STATUS_STYLE } from "@/lib/format";

export default function PosterOverlay({
  src,
  faces,
  imageSize,
  active,
  onActivate,
}: {
  src: string;
  faces: FaceResult[];
  imageSize: { width: number; height: number };
  active: number | null;
  onActivate: (index: number | null) => void;
}) {
  return (
    <div className="relative mx-auto w-fit max-w-full overflow-hidden rounded-2xl bg-zinc-100 shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="Your uploaded poster" className="block max-h-[70vh] w-auto max-w-full" />
      {faces.map((f) => {
        const [x1, y1, x2, y2] = f.bbox;
        const isActive = active === f.index;
        const name = f.politician?.name ?? "Unknown";
        return (
          <button
            key={f.index}
            type="button"
            onMouseEnter={() => onActivate(f.index)}
            onMouseLeave={() => onActivate(null)}
            onFocus={() => onActivate(f.index)}
            onBlur={() => onActivate(null)}
            onClick={() => document.getElementById(`face-${f.index}`)?.scrollIntoView({ behavior: "smooth", block: "center" })}
            aria-label={`Face ${f.index}: ${name}`}
            className={`absolute rounded-md border-2 transition ${STATUS_STYLE[f.status].box} ${
              isActive ? "z-10 scale-105 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" : ""
            }`}
            style={{
              left: `${(x1 / imageSize.width) * 100}%`,
              top: `${(y1 / imageSize.height) * 100}%`,
              width: `${((x2 - x1) / imageSize.width) * 100}%`,
              height: `${((y2 - y1) / imageSize.height) * 100}%`,
            }}
          >
            <span className="absolute -top-2.5 -left-2.5 grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-[11px] font-semibold text-zinc-900 shadow ring-1 ring-zinc-300">
              {f.index}
            </span>
          </button>
        );
      })}
    </div>
  );
}
