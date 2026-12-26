"use client";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  TriangleAlert,
  Server,
  Wallet,
  ChartNoAxesCombined,
  CircleCheck,
  Search,
} from "lucide-react";
import {
  AreaChart,
  Area,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card } from "@/components/ui/card";
import type { Dashboard } from "@/lib/analytics";

const card = "gap-0 bg-white border-slate-200 shadow-xs p-5";
const control =
  "flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm";
const labels = {
  requests: "Requests",
  rate: "Error rate",
  latency: "Latency",
  cost: "Cost",
};
type Metric = keyof typeof labels;
function format(v: number | null, k: Metric = "requests") {
  if (v === null) return "—";
  if (k === "cost")
    return v.toLocaleString("en-US", { style: "currency", currency: "USD" });
  if (k === "rate") return v.toFixed(2) + "%";
  return v.toLocaleString("en-US") + (k === "latency" ? " ms" : "");
}
export default function Page() {
  const [data, setData] = useState<Dashboard>();
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [metric, setMetric] = useState<Metric>("requests");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/dashboard?" + query, { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const result = await r.json();
        if (!controller.signal.aborted) setData(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Could not load metrics.");
      });
    return () => controller.abort();
  }, [query]);
  if (error)
    return (
      <main className="p-10">
        {error} <button onClick={() => location.reload()}>Retry</button>
      </main>
    );
  if (!data)
    return <main className="p-10 animate-pulse">Loading operations…</main>;
  const {
    total: t,
    services,
    from,
    to,
    min,
    max,
    service,
    trends,
    expected,
  } = data;
  const alerts = services.filter((s) => s.changes.length);
  const filtered = services.filter((s) =>
    s.name.includes(search.trim().toLowerCase()),
  );
  function update(service: string, from: string, to: string) {
    const next = new URLSearchParams({ service, from, to }).toString();
    if (next !== query) {
      setData(undefined);
      setQuery(next);
      setSearch("");
    }
  }
  const baseline = Math.min(7, trends.length - 3);
  return (
    <>
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-[1240px] mx-auto flex items-center gap-2 px-5 py-4">
          <Activity
            className="bg-indigo-600 text-white rounded-lg p-1.5"
            size={34}
          />
          <strong className="text-xl tracking-tight">ServicePulse</strong>
          <span className="ml-auto text-xs text-slate-500">
            Data through {max}
          </span>
        </div>
      </header>
      <main className="max-w-[1240px] mx-auto p-3 sm:p-5 md:py-8 grid gap-5 grid-cols-1">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl sm:text-3xl tracking-tight font-bold">
            Operations overview
          </h1>
          <div className="filters grid grid-cols-[1.2fr_1fr] md:flex md:flex-wrap gap-2">
            <label className={control}>
              <Server size={16} />
              <select
                aria-label="Service"
                value={service}
                onChange={(e) => update(e.target.value, from, to)}
              >
                <option value="">All services</option>
                {data.names.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <select
              aria-label="Period"
              className={control}
              value={
                to === max && [7, 14, 30].includes(trends.length)
                  ? trends.length
                  : ""
              }
              onChange={(e) =>
                update(
                  service,
                  new Date(
                    Date.parse(max) - (Number(e.target.value) - 1) * 86400000,
                  )
                    .toISOString()
                    .slice(0, 10),
                  max,
                )
              }
            >
              <option disabled value="">
                Custom
              </option>
              {[7, 14, 30].map((n) => (
                <option key={n} value={n}>
                  Last {n} days
                </option>
              ))}
            </select>
            <div className={control}>
              <input
                aria-label="From"
                type="date"
                min={min}
                max={to}
                value={from}
                onChange={(e) => {
                  if (e.target.value && e.target.validity.valid)
                    update(service, e.target.value, to);
                }}
              />{" "}
              –{" "}
              <input
                aria-label="To"
                type="date"
                min={from}
                max={max}
                value={to}
                onChange={(e) => {
                  if (e.target.value && e.target.validity.valid)
                    update(service, from, e.target.value);
                }}
              />
            </div>
            {(service || from !== min || to !== max) && (
              <button
                className="text-indigo-700 px-2"
                onClick={() => update("", min, max)}
              >
                Reset
              </button>
            )}
          </div>
        </div>
        {!t.count ? (
          <p>No observations for this selection.</p>
        ) : (
          <>
            {alerts.map((s) => (
              <section
                key={s.name}
                className="flex flex-wrap gap-3 items-center border rounded-xl bg-orange-50 border-orange-200 p-4 text-orange-950"
              >
                <TriangleAlert className="text-orange-700" />
                <div>
                  <strong>
                    {s.status} · {s.name} needs attention
                  </strong>
                  <p className="mt-1 text-sm">
                    {s.changes
                      .map(
                        (c) =>
                          labels[c.key] +
                          " " +
                          format(c.a, c.key) +
                          " → " +
                          format(c.b, c.key),
                      )
                      .join("   ·   ")}{" "}
                    {s.changes.some((c) => c.key === "latency") &&
                      "(median daily P95)"}
                  </p>
                  <p className="text-xs mt-1">
                    Last 3 days vs preceding {baseline} · baseline → recent
                  </p>
                </div>
                <button
                  className="ml-auto flex gap-2 items-center font-semibold text-sm"
                  onClick={() => {
                    setMetric(s.changes[0].key);
                    update(s.name, from, to);
                  }}
                >
                  View {labels[s.changes[0].key].toLowerCase()}{" "}
                  <ArrowRight size={16} />
                </button>
              </section>
            ))}
            {!alerts.length && (
              <div className={control}>
                <CircleCheck size={17} />
                {trends.length < 7
                  ? "Select at least 7 days to assess deterioration."
                  : "No alerts for metrics with complete comparison windows."}
              </div>
            )}
            <div className="grid sm:grid-cols-3 gap-4">
              {(["requests", "rate", "cost"] as const).map((k, i) => {
                const Icon = [ChartNoAxesCombined, Activity, Wallet][i];
                return (
                  <Card key={k} className={card}>
                    <div className="flex items-center justify-between text-slate-600 font-medium">
                      {["Total requests", "Error rate", "Operating cost"][i]}
                      <Icon
                        size={32}
                        className={
                          [
                            "bg-indigo-50 text-indigo-600 rounded-lg p-1.5",
                            "bg-rose-50 text-rose-600 rounded-lg p-1.5",
                            "bg-teal-50 text-teal-700 rounded-lg p-1.5",
                          ][i]
                        }
                      />
                    </div>
                    <strong className="text-2xl lg:text-3xl tracking-tight my-2">
                      {format(t[k], k)}
                    </strong>
                    <span className="text-xs text-slate-500">
                      {
                        [
                          format(
                            Math.round(
                              t.requests! /
                                trends.filter((d) => d.count).length,
                            ),
                          ) + " / observed day",
                          format(t.errors) + " failed requests",
                          t.costs +
                            " of " +
                            expected +
                            " service-days reported",
                        ][i]
                      }
                    </span>
                  </Card>
                );
              })}
            </div>
            <Card className={card}>
              <div className="flex flex-wrap justify-between items-center gap-3">
                <h2>Performance trends</h2>
                <div className="grid grid-cols-2 w-full min-[440px]:w-auto min-[440px]:flex rounded-lg p-1 bg-slate-100">
                  {(Object.keys(labels) as Metric[]).map((k) => (
                    <button
                      key={k}
                      onClick={() => setMetric(k)}
                      className={
                        "text-xs px-2 sm:px-4 py-2 rounded-md " +
                        (metric === k
                          ? "bg-white shadow-sm text-indigo-700 font-semibold"
                          : "text-slate-600")
                      }
                    >
                      {labels[k]}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-xs text-slate-500 mt-2 mb-5">
                {metric === "latency"
                  ? "Median of reported service P95 values per day (ms)"
                  : labels[metric] + " by day · reported observations only"}
              </p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trends} margin={{ right: 15, top: 6 }}>
                    <defs>
                      <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                        <stop stopColor="#6366f1" stopOpacity={0.22} />
                        <stop
                          offset="100%"
                          stopColor="#6366f1"
                          stopOpacity={0.01}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      vertical={false}
                      strokeDasharray="4 4"
                      stroke="#e2e8f0"
                    />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(s) => "Oct " + s.slice(-2)}
                      axisLine={false}
                      tickLine={false}
                      fontSize={12}
                      minTickGap={24}
                      tickMargin={10}
                    />
                    <YAxis
                      width={55}
                      axisLine={false}
                      tickLine={false}
                      fontSize={12}
                      tickFormatter={(v) =>
                        metric === "rate"
                          ? v + "%"
                          : Intl.NumberFormat("en", {
                              notation: "compact",
                              maximumFractionDigits: 2,
                            }).format(v)
                      }
                    />
                    <Tooltip
                      formatter={(v) => [
                        format(Number(v), metric),
                        labels[metric],
                      ]}
                    />
                    <Area
                      type="linear"
                      dataKey={metric}
                      stroke="#5145db"
                      strokeWidth={2.5}
                      fill="url(#fill)"
                      dot={trends.length < 10}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card className={card + " p-0 overflow-hidden"}>
              <div className="flex flex-wrap items-center justify-between gap-3 p-5">
                <h2>Service performance</h2>
                <label className={control}>
                  <Search size={15} />
                  <input
                    aria-label="Search table"
                    value={search}
                    placeholder="Search services"
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full tabular-nums">
                  <thead>
                    <tr>
                      {[
                        "Service",
                        "Trend status",
                        "Requests",
                        "Error rate",
                        "Median daily P95",
                        "Cost",
                        "Days",
                      ].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((s) => (
                      <tr key={s.name}>
                        <td>
                          <button
                            className="font-semibold text-indigo-700"
                            onClick={() => update(s.name, from, to)}
                          >
                            {s.name}
                          </button>
                        </td>
                        <td>
                          <span
                            className={
                              "rounded-full px-2 py-1 text-xs " +
                              (s.status === "No alert"
                                ? "bg-emerald-50 text-emerald-800"
                                : s.changes.length
                                  ? "bg-orange-100 text-orange-900"
                                  : "bg-slate-100")
                            }
                          >
                            {s.status}
                          </span>
                        </td>
                        <td data-label="Requests">{format(s.requests)}</td>
                        <td data-label="Error rate">
                          {format(s.rate, "rate")}
                        </td>
                        <td data-label="Median daily P95">
                          {format(s.latency, "latency")}
                        </td>
                        <td data-label="Cost">{format(s.cost, "cost")}</td>
                        <td data-label="Days">
                          {s.count}/{trends.length}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!filtered.length && <p className="p-5">No matching services</p>}
            </Card>
          </>
        )}
        <footer className="text-slate-600 text-xs leading-6">
          Coverage · {t.count}/{expected} service-days · {t.times}/{expected}{" "}
          latency readings · {t.costs}/{expected} costs. Missing values are
          excluded. Partial status means latency history is incomplete.
        </footer>
      </main>
    </>
  );
}
