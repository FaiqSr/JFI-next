"use client";

import { useMemo } from "react";
import { useSession } from "../auth/session";
import { allowedAreas, LHP_AREAS } from "../config/areas";
import type { LhpArea } from "../types";

export interface LhpAreaScope {
  unrestricted: boolean;
  lhpAreas: LhpArea[];

  lockedArea: LhpArea | null;

  forbidden: boolean;

  canSeeAll: boolean;
}

export function useLhpAreaScope(): LhpAreaScope {
  const { user } = useSession();

  return useMemo(() => {
    const unrestricted =
      Boolean(user?.permissions?.includes("*")) || user?.role_name === "ADMIN";
    const userAreas = allowedAreas(user);
    const lhpAreas = userAreas.filter((code): code is LhpArea =>
      (LHP_AREAS as readonly string[]).includes(code),
    );
    const lockedArea = !unrestricted && lhpAreas.length === 1 ? lhpAreas[0] : null;
    const forbidden = !unrestricted && lhpAreas.length === 0 && userAreas.length > 0;
    const canSeeAll = unrestricted || lhpAreas.length > 1;

    return { unrestricted, lhpAreas, lockedArea, forbidden, canSeeAll };
  }, [user]);
}
