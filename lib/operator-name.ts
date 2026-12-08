export function resolveJoinedName(joined: unknown): string {
  return typeof joined === "string" ? joined : "";
}

export function applyOperatorName<T extends Record<string, unknown>>(wire: T): T {
  (wire as Record<string, unknown>).namaOperator = resolveJoinedName(wire.operatorFullName);
  delete (wire as Record<string, unknown>).operatorFullName;
  return wire;
}
