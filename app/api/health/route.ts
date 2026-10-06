import { withApi, jsonResponse } from "@/lib/api-wrapper";

/** GET /health -> { status: 200, message: "OK" } (combined auth + cs health). */
export const GET = withApi(
  async () => jsonResponse({ status: 200, message: "OK" }, 200),
  { envelope: "auth" },
);
