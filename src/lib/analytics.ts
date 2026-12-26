import { dates, names, rows, type Row } from "./cleaning";
export function summarize(data: Row[]) {
  const requests = data.reduce((n, r) => n + r.requests, 0);
  const errors = data.reduce((n, r) => n + r.errors, 0);
  const costs = data.flatMap((r) => (r.cost_usd === null ? [] : [r.cost_usd]));
  const times = data
    .flatMap((r) => (r.p95_ms === null ? [] : [r.p95_ms]))
    .sort((a, b) => a - b);
  const mid = Math.floor(times.length / 2);
  return {
    requests: data.length ? requests : null,
    errors,
    rate: requests ? (100 * errors) / requests : null,
    cost: costs.length
      ? costs.reduce((n, c) => n + Math.round(c * 100), 0) / 100
      : null,
    latency: times.length
      ? (times[mid] + times[times.length - 1 - mid]) / 2
      : null,
    costs: costs.length,
    times: times.length,
    count: data.length,
  };
}
export function assess(data: Row[], days: string[]) {
  const window = days.slice(-10);
  const before = summarize(
    data.filter((r) => window.slice(0, -3).includes(r.date)),
  );
  const recent = summarize(
    data.filter((r) => window.slice(-3).includes(r.date)),
  );
  const changes = [];
  const complete =
    window.length >= 7 &&
    before.count === window.length - 3 &&
    recent.count === 3;
  if (complete) {
    for (const key of ["rate", "latency"] as const) {
      const a = before[key],
        b = recent[key];
      if (key === "latency" && before.times + recent.times !== window.length)
        continue;
      if (
        a !== null &&
        b !== null &&
        b >= 1.5 * a &&
        b - a >= (key === "rate" ? 0.25 : 100)
      )
        changes.push({ key, a, b, critical: b >= 2 * a });
    }
  }
  const status = changes.some((c) => c.critical)
    ? "Critical"
    : changes.length
      ? "Warning"
      : !complete
        ? "Insufficient data"
        : before.times + recent.times !== window.length
          ? "Partial"
          : "No alert";
  return { status, changes };
}
export function dashboard(params: URLSearchParams) {
  const from = params.get("from") ?? dates[0],
    to = params.get("to") ?? dates[dates.length - 1],
    service = params.get("service") ?? "";
  if (
    !dates.includes(from) ||
    !dates.includes(to) ||
    from > to ||
    (service && !names.includes(service))
  )
    return null;
  const days = dates.filter((d) => d >= from && d <= to);
  const selected = service ? [service] : names;
  const data = rows.filter(
    (r) => selected.includes(r.service) && days.includes(r.date),
  );
  const services = selected
    .map((name) => {
      const group = data.filter((r) => r.service === name);
      return { name, ...summarize(group), ...assess(group, days) };
    })
    .sort(
      (a, b) =>
        ["Critical", "Warning"]
          .map((s) => Number(b.status === s) - Number(a.status === s))
          .find(Boolean) || (b.rate ?? -1) - (a.rate ?? -1),
    );
  return {
    names,
    min: dates[0],
    max: dates[dates.length - 1],
    from,
    to,
    service,
    expected: days.length * selected.length,
    total: summarize(data),
    services,
    trends: days.map((date) => ({
      date,
      ...summarize(data.filter((r) => r.date === date)),
    })),
  };
}
export type Dashboard = NonNullable<ReturnType<typeof dashboard>>;
