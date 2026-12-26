# ServicePulse

A morning operations dashboard for eight services, covering October 1–30, 2026. Review deterioration alerts first, then open a service to inspect daily traffic, errors, latency and cost. The table prioritizes alerts and supports local text search. The service and inclusive date controls filter the entire dashboard. Presets end on the last dataset date.

## Run locally

Use Node.js 22.22 and npm (npm 11 recommended). No credentials or external services are required.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Run the following from the project root to verify changes.

```sh
npm test
npm run lint
npm run typecheck
npm run build
```

Vitest covers the supplied data anomalies, weighted error rate, comparison windows, missing observations and reversed ranges.

## Architecture

Next.js App Router with TypeScript. The client in `src/app/page.tsx` uses Tailwind CSS, the shadcn/ui Card, Lucide React and Recharts. The route in `src/app/api/dashboard/route.ts` calls `src/lib/analytics.ts` over the in-memory rows prepared by `src/lib/cleaning.ts`.

`GET /api/dashboard?service=search&from=2026-10-24&to=2026-10-30` returns available names and bounds, active filters, expected service-days, totals, daily trends and service summaries with alert changes. All parameters are optional. Omit them for the full snapshot. Unknown services, dates outside the snapshot and reversed ranges return HTTP 400. A valid selection with no records returns HTTP 200 with zero coverage.

## Source and cleaning

The [source JSON](https://hiring.id8devhub.com/datasets/service-usage.json) is preserved in `data/service-usage.json`. Each service has a single region. All dates are valid and every calendar day appears. Counts are integers with errors between zero and requests.

- Keep one copy of the identical October 12 payments-api row.
- Compare lowercase names and prefer the canonical lowercase record for the October 19 payments-api conflict. Exclude the conflicting Payments-API row. Its traffic resembles web-gateway, which is missing that day, but ownership is unconfirmed. Leave that gap open.
- Keep the null daily P95 for media-resize on October 5 and auth-api on October 15. Treat the October 9 search cost of −$130.28 as unknown because the source gives no credit policy. Exclude only those individual measurements.
- Preserve the sustained search deterioration. Unusual values alone are insufficient grounds to discard observations.

This leaves 239 of 240 service-days from 241 rows, with 237 latency and 238 cost observations. Coverage uses selected dates times selected services. Partial totals can understate traffic or spend. No imputation is applied.

## Calculations and limitations

Requests are summed. Error rate is 100 times total errors divided by total requests. Spend sums valid costs in integer cents. Daily average traffic divides by days with any observations. Latency is the median of reported daily P95s in each group. A global P95 would require request-level data or suitable histograms.

For each service, compare the last three selected days with the preceding four to seven days, using at most ten days in total. Shorter than seven days or missing service-days yield insufficient data. Missing latency skips that comparison while preserving eligible error alerts.

A warning requires at least 1.5 times baseline and an increase of at least 0.25 percentage points for errors or 100 ms for latency. At twice baseline the same absolute floors apply for critical alerts. These are heuristics. A short baseline can already include deterioration, as happens for search in the last seven days. No alert implies no threshold crossing, not guaranteed health.

The importer assumes this fixed snapshot and one observation per service-day. A future improvement would add service-specific reliability targets to catch sustained poor performance even when the baseline is elevated.
