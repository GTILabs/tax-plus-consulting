import "server-only";

import type { Field, Option, SelectField } from "./fields";
import { readPublished } from "./repo";

type Source = NonNullable<SelectField["optionsFrom"]>;

async function optionsFor(source: Source): Promise<Option[]> {
  if (source === "team") {
    const team = await readPublished("team");
    return [
      { value: "", label: "Tim TaxPlus Consulting (tanpa nama)" },
      ...team.map((p) => ({ value: p.name, label: `${p.name} (${p.role})` })),
    ];
  }
  if (source === "articleCategories") {
    const categories = await readPublished("articleCategories");
    return [{ value: "", label: "Pilih kategori" }, ...categories.map((c) => ({ value: c.name, label: c.name }))];
  }
  const services = await readPublished("services");
  return [{ value: "", label: "Tidak ada" }, ...services.map((s) => ({ value: s.slug, label: s.name }))];
}

/**
 * Fills selects whose options come from another collection, for the admin form.
 * A saved value that is no longer among them (say, a team member who left) stays
 * selectable, so opening and saving an entry never changes it silently.
 */
export async function withLiveOptions<F extends readonly Field[]>(fields: F, data?: Record<string, unknown>): Promise<F> {
  const sources = [...new Set(fields.flatMap((f) => (f.type === "select" && f.optionsFrom ? [f.optionsFrom] : [])))];
  if (sources.length === 0) return fields;
  const loaded = new Map(await Promise.all(sources.map(async (s) => [s, await optionsFor(s)] as const)));
  return fields.map((f) => {
    if (f.type !== "select" || !f.optionsFrom) return f;
    const options = loaded.get(f.optionsFrom) ?? [];
    const current = String(data?.[f.name] ?? "");
    const missing = current && !options.some((o) => o.value === current);
    return { ...f, options: missing ? [...options, { value: current, label: `${current} (sudah tidak ada)` }] : options };
  }) as unknown as F;
}
