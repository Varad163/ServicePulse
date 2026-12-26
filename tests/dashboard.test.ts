import { expect, test } from "vitest";
import { rows } from "../src/lib/cleaning";
import { dashboard, summarize } from "../src/lib/analytics";
const query = (q: string) => dashboard(new URLSearchParams(q));
test("keeps canonical rows and excludes only invalid measurements", () => {
  expect(rows).toHaveLength(239);
  expect(rows.filter((r) => r.service === "payments-api")).toHaveLength(30);
  expect(
    rows.find((r) => r.date === "2026-10-19" && r.service === "payments-api")
      ?.requests,
  ).toBe(95398);
  expect(summarize(rows)).toMatchObject({ times: 237, costs: 238 });
});
test("weights failures by traffic", () => {
  expect(
    summarize([
      { ...rows[0], requests: 100, errors: 10 },
      { ...rows[1], requests: 10000, errors: 100 },
    ]).rate,
  ).toBeCloseTo(1.089);
});
test("detects both regressions across full history and suppresses short comparisons", () => {
  const result = query("service=search&from=2026-10-24")!;
  expect(result.expected).toBe(7);
  expect(result.services[0].status).toBe("No alert");
  expect(query("service=search")!.services[0].changes.map((c) => c.key)).toEqual([
    "rate",
    "latency",
  ]);
  expect(query("service=search&from=2026-10-25")!.services[0].status).toBe(
    "Insufficient data",
  );
});
test("does not fabricate traffic on missing days", () => {
  expect(
    query("service=web-gateway&from=2026-10-19&to=2026-10-19")!.total.requests,
  ).toBeNull();
  expect(query("from=2026-10-30&to=2026-10-20")).toBeNull();
});
