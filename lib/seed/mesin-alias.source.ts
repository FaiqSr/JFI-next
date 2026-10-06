/**
 * Plant master JOB DESC rows (`cs_mesin_alias`).
 *
 * Hand-curated by the plant: maps a shop-floor job description to a machine
 * group in `cs_kode_lhp`. This file is the SOURCE OF TRUTH for the alias seed —
 * `scripts/gen-lhp-masters.mts` normalises it into `lib/seed/mesin-alias.data.ts`.
 *
 * `jobdesc` is written as the plant spells it (pre-normalisation); the generator
 * applies `normalizeJobdesc` (trim + collapse + UPPERCASE).
 *
 * Rows with an empty `namaMc` are placeholders whose machine has not been decided
 * yet; the resolver ignores them, so those entries fall through to UNMATCHED.
 *
 * A row may share the same normalised `jobdesc` twice within an area when the
 * plant recorded two spellings (e.g. `P PRESS 1` and `P. PRESS 1`); both are kept
 * because they normalise to different keys.
 */
import type { LhpArea } from "../constants";

export interface MesinAliasSourceRow {
  area: LhpArea;
  jobdesc: string;
  namaMc: string;
}

export const MESIN_ALIAS_SOURCE: MesinAliasSourceRow[] = [
  // ── RING_1 ───────────────────────────────────────────────────────────────
  { area: "RING_1", jobdesc: "DEBURING", namaMc: "GERINDA AMPLAS" },
  { area: "RING_1", jobdesc: "LASER CUTTING", namaMc: "PLASMA" },
  { area: "RING_1", jobdesc: "P PRESS 1", namaMc: "PRESS1" },
  { area: "RING_1", jobdesc: "P PRESS 2", namaMc: "PRESS2" },
  { area: "RING_1", jobdesc: "P PRESS 3", namaMc: "PRESS3" },
  { area: "RING_1", jobdesc: "P. PRESS 1", namaMc: "PRESS1" },
  { area: "RING_1", jobdesc: "P. PRESS 2", namaMc: "PRESS2" },
  { area: "RING_1", jobdesc: "P. PRESS 3", namaMc: "PRESS3" },

  // ── RING_2 ───────────────────────────────────────────────────────────────
  { area: "RING_2", jobdesc: "BUBUT 01", namaMc: "TURNING1" },
  { area: "RING_2", jobdesc: "BUBUT 02", namaMc: "TURNING2" },
  { area: "RING_2", jobdesc: "BUBUT 03", namaMc: "TURNING3" },
  { area: "RING_2", jobdesc: "BUBUT 04", namaMc: "TURNING4" },
  { area: "RING_2", jobdesc: "BUBUT 05", namaMc: "TURNING5" },
  { area: "RING_2", jobdesc: "BUBUT 06", namaMc: "TURNING6" },
  { area: "RING_2", jobdesc: "BUBUT 07", namaMc: "TURNING7" },
  { area: "RING_2", jobdesc: "BUBUT 08", namaMc: "TURNING8" },
  { area: "RING_2", jobdesc: "BUBUT 09", namaMc: "TURNING8" },
  { area: "RING_2", jobdesc: "BUBUT 1", namaMc: "TURNING1" },
  { area: "RING_2", jobdesc: "BUBUT 10", namaMc: "TURNING8" },
  { area: "RING_2", jobdesc: "BUBUT 11", namaMc: "TURNING8" },
  { area: "RING_2", jobdesc: "BUBUT 2", namaMc: "TURNING2" },
  { area: "RING_2", jobdesc: "BUBUT 3", namaMc: "TURNING3" },
  { area: "RING_2", jobdesc: "BUBUT 4", namaMc: "TURNING4" },
  { area: "RING_2", jobdesc: "BUBUT 5", namaMc: "TURNING5" },
  { area: "RING_2", jobdesc: "BUBUT 6", namaMc: "TURNING6" },
  { area: "RING_2", jobdesc: "BUBUT 7", namaMc: "TURNING7" },
  { area: "RING_2", jobdesc: "BUBUT 8", namaMc: "TURNING8" },
  { area: "RING_2", jobdesc: "BUBUT 9", namaMc: "TURNING8" },
  { area: "RING_2", jobdesc: "CNC", namaMc: "TURNING8" },
  { area: "RING_2", jobdesc: "LAS PAHAT - ASAH PAHAT", namaMc: "GERINDA" },
  { area: "RING_2", jobdesc: "TURET 01", namaMc: "TURET1" },
  { area: "RING_2", jobdesc: "TURET 02", namaMc: "TURET2" },
  { area: "RING_2", jobdesc: "TURET 03", namaMc: "TURET3" },
  { area: "RING_2", jobdesc: "TURET 04", namaMc: "TURET4" },
  { area: "RING_2", jobdesc: "TURET 05", namaMc: "TURET5" },
  { area: "RING_2", jobdesc: "TURET 1", namaMc: "TURET1" },
  { area: "RING_2", jobdesc: "TURET 2", namaMc: "TURET2" },
  { area: "RING_2", jobdesc: "TURET 3", namaMc: "TURET3" },
  { area: "RING_2", jobdesc: "TURET 4", namaMc: "TURET4" },
  { area: "RING_2", jobdesc: "TURET 5", namaMc: "TURET5" },

  // ── RING_3 ───────────────────────────────────────────────────────────────
  { area: "RING_3", jobdesc: "ANGLING IR", namaMc: "ANGLING VERTICAL" },
  { area: "RING_3", jobdesc: "BENDING (AUTOMATIC)", namaMc: "AUTOMATIC BENDING" },
  { area: "RING_3", jobdesc: "BENDING AUTO", namaMc: "AUTOMATIC BENDING" },
  { area: "RING_3", jobdesc: "BENDING MANUAL", namaMc: "BENDING" },
  { area: "RING_3", jobdesc: "BUBUT", namaMc: "TURNING5" },
  { area: "RING_3", jobdesc: "CAM PROFILE", namaMc: "" },
  { area: "RING_3", jobdesc: "CUT RING", namaMc: "" },
  { area: "RING_3", jobdesc: "CUT STRIP", namaMc: "SHERING STRIP" },
  { area: "RING_3", jobdesc: "CUTTING RING", namaMc: "" },
  { area: "RING_3", jobdesc: "FLATTENING", namaMc: "" },
  { area: "RING_3", jobdesc: "GRINDING", namaMc: "GERINDA" },
  { area: "RING_3", jobdesc: "GRINDING SOLID", namaMc: "GERINDA SOLID" },
  { area: "RING_3", jobdesc: "GRINDING WELDING", namaMc: "GERINDA WELDING" },
  { area: "RING_3", jobdesc: "GROVE OR", namaMc: "GROVE1" },
  { area: "RING_3", jobdesc: "LASER CUTTING", namaMc: "PLASMA" },
  { area: "RING_3", jobdesc: "PAINTING", namaMc: "" },
  { area: "RING_3", jobdesc: "POLISHING", namaMc: "POLESING" },
  { area: "RING_3", jobdesc: "POWDER COATING", namaMc: "" },
  { area: "RING_3", jobdesc: "STRAIGHTENING", namaMc: "PELURUSAN" },
  { area: "RING_3", jobdesc: "WELDING", namaMc: "WELDING" },

  // ── SE ───────────────────────────────────────────────────────────────────
  { area: "SE", jobdesc: "ASSY MACHINE", namaMc: "ASSEMBLING" },
  { area: "SE", jobdesc: "ASSY MANUAL", namaMc: "ASSEMBLING" },
  { area: "SE", jobdesc: "CLEANING", namaMc: "CLEANING" },
  { area: "SE", jobdesc: "CUT HOOP", namaMc: "" },
  { area: "SE", jobdesc: "MARKING", namaMc: "MARKING" },
  { area: "SE", jobdesc: "PACKAGING", namaMc: "PACKING" },
  { area: "SE", jobdesc: "ROLLING", namaMc: "ROLLING" },
  { area: "SE", jobdesc: "SHAPING", namaMc: "" },
  { area: "SE", jobdesc: "WINDING 01", namaMc: "WINDING1" },
  { area: "SE", jobdesc: "WINDING 03", namaMc: "WINDING3" },
  { area: "SE", jobdesc: "WINDING 05", namaMc: "WINDING5" },
  { area: "SE", jobdesc: "WINDING 06", namaMc: "WINDING6" },
  { area: "SE", jobdesc: "WINDING 07", namaMc: "WINDING7" },
  { area: "SE", jobdesc: "WINDING 09", namaMc: "WINDING9" },
  { area: "SE", jobdesc: "WINDING 10", namaMc: "WINDING10" },
  { area: "SE", jobdesc: "WINDING 11", namaMc: "WINDING11" },
  { area: "SE", jobdesc: "WINDING 13", namaMc: "WINDING13" },
];
