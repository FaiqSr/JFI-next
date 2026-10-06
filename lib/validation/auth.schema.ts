import { z } from "zod";

/** Auth DTOs — ported 1:1 from auth-backend `lib/validation`. */

export const loginSchema = z.object({
  username: z.string().trim().min(1, "username is required"),
  password: z.string().min(1, "password is required"),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, "refreshToken is required"),
});

export const updateProfileSchema = z
  .object({
    full_name: z.string().trim().min(1).max(150).optional(),
    password: z.string().min(8).max(100).optional(),
  })
  .refine((v) => v.full_name !== undefined || v.password !== undefined, {
    message: "At least one field is required",
  });

export const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "username must be at least 3 characters")
    .max(50)
    .regex(/^[a-zA-Z0-9_]+$/, "username may only contain letters, numbers and underscores"),
  password: z.string().min(8, "password must be at least 8 characters").max(100),
  full_name: z.string().trim().min(1, "full_name is required").max(150),
  role_id: z.coerce.number().int().positive("role_id must be a positive integer"),
});

export const updateUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(50)
    .regex(/^[a-zA-Z0-9_]+$/)
    .optional(),
  full_name: z.string().trim().min(1).max(150).optional(),
  password: z.string().min(8).max(100).optional(),
  role_id: z.coerce.number().int().positive().optional(),
});

export const listUsersQuerySchema = z.object({
  user_id: z.string().optional(),
  search: z.string().trim().max(100).optional(),
  page: z.string().optional(),
  pageSize: z.string().optional(),
});

export const directoryQuerySchema = z.object({
  role_name: z
    .string()
    .trim()
    .min(1)
    .max(50)
    .regex(/^[A-Za-z0-9_]+$/)
    .transform((v) => v.toUpperCase())
    .optional(),
  page: z.string().optional(),
  pageSize: z.string().optional(),
});

export const setUserOverridesSchema = z.object({
  overrides: z.array(
    z.object({
      code: z.string().trim().min(1).max(100),
      effect: z.enum(["ALLOW", "DENY"]),
    }),
  ),
});

export const listRolesQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: z.string().optional(),
  pageSize: z.string().optional(),
});

export const createRoleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "name is required")
    .max(50)
    .regex(/^[A-Za-z0-9_]+$/, "name may only contain letters, numbers and underscores")
    .transform((v) => v.toUpperCase()),
  description: z.string().trim().max(255).nullable().optional(),
});

export const updateRoleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(50)
    .regex(/^[A-Za-z0-9_]+$/)
    .transform((v) => v.toUpperCase())
    .optional(),
  description: z.string().trim().max(255).nullable().optional(),
});

export const setRolePermissionsSchema = z.object({
  permissions: z.array(z.string().trim().min(1).max(100)),
});

/** Numeric id from query (`id`) with fallback to body. */
export function extractIdFromRequest(
  searchParams: URLSearchParams,
  body: unknown,
): number | null {
  const fromQuery = searchParams.get("id");
  if (fromQuery) {
    const n = Number(fromQuery);
    return Number.isInteger(n) && n > 0 ? n : null;
  }
  if (body && typeof body === "object" && "id" in body) {
    const n = Number((body as { id: unknown }).id);
    return Number.isInteger(n) && n > 0 ? n : null;
  }
  return null;
}

/** Numeric `user_id` from query only (legacy behaviour). */
export function extractUserIdFromRequest(searchParams: URLSearchParams): number | null {
  const raw = searchParams.get("user_id");
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}
