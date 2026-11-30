"use client";

import { useEffect, useState } from "react";
import { ResourceCard, type ResourceCardData } from "./ResourceCard";

const FILTERS = [
  { label: "Semua", hash: "" },
  { label: "Formulir", hash: "formulir" },
  { label: "Kertas kerja", hash: "kertas-kerja" },
] as const;

type Filter = (typeof FILTERS)[number];

const fromHash = () => FILTERS.find((f) => f.hash && `#${f.hash}` === window.location.hash) ?? FILTERS[0];

/** Filter chips (Semua / Formulir / Kertas kerja) over the file cards; #formulir and #kertas-kerja links open filtered. */
export function ResourceBrowser({ resources }: { resources: ResourceCardData[] }) {
  const [filter, setFilter] = useState<Filter>(FILTERS[0]);

  useEffect(() => {
    const sync = () => setFilter(fromHash());
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  function pick(f: Filter) {
    setFilter(f);
    history.replaceState(null, "", f.hash ? `#${f.hash}` : window.location.pathname);
  }

  const shown = filter.hash ? resources.filter((r) => r.kind === filter.label) : resources;
  return (
    <>
      <div className="chips c" role="group" aria-label="Saring tipe file" style={{ marginTop: 0 }}>
        {FILTERS.map((f) => (
          <button key={f.label} type="button" className={f === filter ? "chip on" : "chip"} aria-pressed={f === filter} onClick={() => pick(f)}>
            {f.label}
          </button>
        ))}
      </div>
      <div className="res-grid">
        {shown.map((r) => (
          <ResourceCard key={r.slug} r={r} />
        ))}
      </div>
    </>
  );
}
