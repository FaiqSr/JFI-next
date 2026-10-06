import { withApi, jsonResponse } from "@/lib/api-wrapper";

/** GET /api/auth/health -> { status: 200, message: "OK" } */
export const GET = withApi(async () => jsonResponse({ status: 200, message: "OK" }, 200), {
  envelope: "auth",
});

export const runtime = "nodejs";
