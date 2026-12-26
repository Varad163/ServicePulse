import { dashboard } from "../../../lib/analytics";
export function GET(request: Request) {
  const result = dashboard(new URL(request.url).searchParams);
  return result
    ? Response.json(result)
    : Response.json(
        {
          error:
            "Choose a known service and an ordered range within the dataset.",
        },
        { status: 400 },
      );
}
