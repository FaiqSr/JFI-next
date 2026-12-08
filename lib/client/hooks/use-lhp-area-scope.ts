"use client";

import { useMemo } from "react";
import { useSession } from "../auth/session";
import { allowedAreas, LHP_AREAS } from "../config/areas";
import type { LhpArea } from "../types";

export interface LhpAreaScope {
  unrestricted: boolean;
  lhpAreas: LhpArea[];
  /** Area tunggal jika user hanya memiliki izin 1 area LHP, selain itu null. */
  lockedArea: LhpArea | null;
  /** True bila user punya izin area non-LHP (mis. DJG/GNM) tetapi tidak punya area LHP sama sekali. */
  forbidden: boolean;
  /** True bila user boleh memilih opsi "Semua Area". */
  canSeeAll: boolean;
}

/** Menghitung hak akses area LHP (Ring 1–3 & SE) untuk laporan Normal, Efisiensi, dan OEE. */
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
