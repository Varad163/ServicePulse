import raw from "../../data/service-usage.json";
type Raw = (typeof raw)[number];
export type Row = Omit<Raw, "cost_usd"> & { cost_usd: number | null };

export function clean(records: Raw[]) {
  const seen = new Set<string>();
  const rows: Row[] = [];
  for (const r of records) {
    const key = r.service.toLowerCase() + "|" + r.date;
    // Prefer the canonical spelling when two observations disagree.
    if (
      r.service !== r.service.toLowerCase() &&
      records.some(
        (x) => x.date === r.date && x.service === r.service.toLowerCase(),
      )
    )
      continue;
    if (seen.has(key)) continue;
    seen.add(key);
    if (
      !Number.isInteger(r.requests) ||
      !Number.isInteger(r.errors) ||
      r.errors < 0 ||
      r.errors > r.requests
    )
      throw Error("Invalid counts");
    rows.push({
      ...r,
      service: r.service.toLowerCase(),
      cost_usd: r.cost_usd < 0 ? null : r.cost_usd,
    });
  }
  return rows;
}
export const rows = clean(raw);
export const dates = [...new Set(rows.map((r) => r.date))].sort();
export const names = [...new Set(rows.map((r) => r.service))].sort();
