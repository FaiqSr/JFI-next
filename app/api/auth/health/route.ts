import { withApi, jsonResponse } from "@/lib/api-wrapper";

export const GET = withApi(async () => jsonResponse({ status: 200, message: "OK" }, 200), {
  envelope: "auth",
});

export const runtime = "nodejs";
