import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { csError } from "@/lib/http";
import { authenticate, requireAreaRule, requirePermission } from "@/lib/auth/guard";
import { PERMISSIONS } from "@/lib/constants";
import { MODULE_UPDATE_SCHEMAS } from "@/lib/validation/produksi.schema";
import * as produksiService from "@/lib/produksi/produksi.service";

/** Shared handler factory for `PUT/DELETE /api/cs/produksi/{module}/{id}`. */
export function moduleIdRoutes(slug: string) {
  const mod = produksiService.moduleBySlugOrThrow(slug);

  const PUT = withApi(
    async ({ req, body, params }) => {
      const user = authenticate(req);
      requirePermission(user, PERMISSIONS.PRODUCTION_ENTRY_UPDATE);
      requireAreaRule(user, mod.code, "update");

      const id = Number(params.id);
      if (!Number.isInteger(id) || id <= 0) return csError("Invalid id", 400);

      const schema = MODULE_UPDATE_SCHEMAS[mod.slug];
      const parsed = schema.parse(await body()) as Record<string, unknown>;
      await produksiService.updateEntry(mod, id, parsed, user.username);
      return jsonResponse({ message: `${mod.label} data updated successfully` }, 200);
    },
    { envelope: "cs" },
  );

  const DELETE = withApi(
    async ({ req, params }) => {
      const user = authenticate(req);
      requirePermission(user, PERMISSIONS.PRODUCTION_ENTRY_DELETE);
      requireAreaRule(user, mod.code, "delete");

      const id = Number(params.id);
      if (!Number.isInteger(id) || id <= 0) return csError("Invalid id", 400);

      await produksiService.deleteEntryRecord(mod, id, user.username);
      return jsonResponse({ message: `${mod.label} data deleted successfully` }, 200);
    },
    { envelope: "cs" },
  );

  return { PUT, DELETE, mod };
}
