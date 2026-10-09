import { describe, expect, it } from "vitest";
import { GET as healthGet } from "@/app/api/health/route";
import { GET as authHealthGet } from "@/app/api/auth/health/route";
import { makeRequest, jsonOf } from "../helpers/request";

describe("GET /api/health", () => {
  it("returns the combined health payload with the auth envelope", async () => {
    const res = await healthGet(makeRequest("/api/health"));
    expect(res.status).toBe(200);
    const body = await jsonOf<{ status: number; message: string }>(res);
    expect(body).toEqual({ status: 200, message: "OK" });
  });

  it("does not require authentication", async () => {
    const res = await healthGet(makeRequest("/api/health"));
    expect(res.status).not.toBe(401);
  });
});

describe("GET /api/auth/health", () => {
  it("returns OK", async () => {
    const res = await authHealthGet(makeRequest("/api/auth/health"));
    expect(res.status).toBe(200);
    const body = await jsonOf<{ status: number; message: string }>(res);
    expect(body).toHaveProperty("status", 200);
    expect(body).toHaveProperty("message");
  });
});
