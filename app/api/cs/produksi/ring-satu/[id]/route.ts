import { withApi, jsonResponse } from "@/lib/api-wrapper";
import { AppError, csError } from "@/lib/http";
import { authenticate, requireAreaRule } from "@/lib/auth/guard";
import { MODULES } from "@/lib/constants";
import { MODULE_SCHEMAS, MODULE_UPDATE_SCHEMAS } from "@/lib/validation/produksi.schema";
import * as repo from "@/lib/produksi/produksi.repo";

const mod = MODULES.ring1;

/** PUT /api/cs/produksi/ring-satu/{id} */
export const PUT = withApi(
  async ({ req, body, params }) => {
    const user = authenticate(req);
    requireAreaRule(user, mod.code, "update");

    const id = Number(params.id);
    if (!Number.isInteger(id) || id <= 0) return csError("Invalid id", 400);

    const parsed = MODULE_UPDATE_SCHEMAS[mod.slug].parse(await body()) as Record<string, unknown>;

    const existing = await repo.findEntryById(mod, id);
    if (!existing) throw new AppError(`${mod.label} record not found`, 404);

    // Identity is never changed: drop the operator column from the update.
    const values = repo.payloadToColumns(parsed, { operatorId: 0 });
    delete values.operator_id;

    /**
     * Re-apply the create schema's cross-field rules (e.g. "Noted Jobdesc is
     * required when Job Description = Tidak Ada Pilihan") to the *merged*
     * record. The update schema is a partial of the base shape, so it validates
     * field types only. Without this step a partial edit could leave a row in a
     * state the create endpoint would have rejected.
     */
    const merged: Record<string, unknown> = { ...repo.toWire(existing) };
    for (const [column, value] of Object.entries(values)) {
      merged[column.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())] = value;
    }
    MODULE_SCHEMAS[mod.slug].parse(merged);

    // `existing` was already loaded above, so the record is known to exist. An
    // update with no writable columns is a legitimate no-op.
    if (Object.keys(values).length === 0) {
      return jsonResponse({ message: `${mod.label} data updated successfully` }, 200);
    }

    const affected = await repo.updateEntry(mod, id, values);
    if (affected === 0) throw new AppError(`${mod.label} record not found`, 404);

    return jsonResponse({ message: `${mod.label} data updated successfully` }, 200);
  },
  { envelope: "cs" },
);

/** DELETE /api/cs/produksi/ring-satu/{id} */
export const DELETE = withApi(
  async ({ req, params }) => {
    const user = authenticate(req);
    requireAreaRule(user, mod.code, "delete");

    const id = Number(params.id);
    if (!Number.isInteger(id) || id <= 0) return csError("Invalid id", 400);

    const existing = await repo.findEntryById(mod, id);
    if (!existing) throw new AppError(`${mod.label} record not found`, 404);

    const affected = await repo.deleteEntry(mod, id);
    if (affected === 0) throw new AppError(`${mod.label} record not found`, 404);

    return jsonResponse({ message: `${mod.label} data deleted successfully` }, 200);
  },
  { envelope: "cs" },
);

export const runtime = "nodejs";
