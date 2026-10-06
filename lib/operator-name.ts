/**
 * Helpers for reading the operator display name from a production entry.
 *
 * The name lives only on `users.full_name` (reached through the `operator_id`
 * relation), so it is never a stored snapshot column. Repositories flatten the
 * included relation into `operator_full_name`; this reads it.
 */

/**
 * The operator display name from the joined relation. Empty when the relation is
 * gone (user deleted -> `operator_id` is NULL), in which case the row is
 * attributed to an unknown operator rather than a stale stored name.
 */
export function resolveJoinedName(joined: unknown): string {
  return typeof joined === "string" ? joined : "";
}
