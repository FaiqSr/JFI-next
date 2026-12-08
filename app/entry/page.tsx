"use client";

import Link from "next/link";
import { useSession } from "@/lib/client/auth/session";
import { EntryLogo } from "@/components/entry/layout/PageHeader";

export interface WorksheetDef {
  variant: "ring-1" | "ring-2" | "ring-3" | "se" | "djg" | "gnm";
  label: string;
  badge: string;
  route: string;
}

export const WORKSHEETS: readonly WorksheetDef[] = [
  { variant: "ring-1", label: "Ring 1", badge: "R1", route: "/entry/ring-1" },
  { variant: "ring-2", label: "Ring 2", badge: "R2", route: "/entry/ring-2" },
  { variant: "ring-3", label: "Ring 3", badge: "R3", route: "/entry/ring-3" },
  { variant: "se", label: "Sealing Element", badge: "SE", route: "/entry/se" },
  { variant: "djg", label: "Double Jacketed Gasket", badge: "DJG", route: "/entry/djg" },
  { variant: "gnm", label: "Gasket Non Metal", badge: "GNM", route: "/entry/gnm" },
];

/**
 * Home screen: one worksheet entry per production area (Ring 1/2/3, Sealing
 * Element, Double Jacketed Gasket, Gasket Non Metal) plus the profile.
 */
export default function EntryLanding() {
  const { user, signOut } = useSession();

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      {user ? (
        <div className="flex w-full items-center justify-between gap-2">
          <span className="truncate rounded-full bg-white px-3 py-1 text-xs font-semibold text-zinc-700 shadow-sm">
            {user.full_name}
          </span>
          <button
            type="button"
            onClick={signOut}
            className="rounded-full bg-zinc-900 px-3 py-1 text-xs font-bold text-white transition hover:bg-zinc-700 active:scale-[0.97]"
          >
            Keluar
          </button>
        </div>
      ) : null}

      <div className="flex flex-1 flex-col items-center justify-center py-6">
        <EntryLogo size={180} />
        <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400">
          JEIL FAJAR INDONESIA
        </p>
        <span className="mt-2 rounded-full bg-white px-5 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-zinc-700 shadow-sm">
          Work Sheet
        </span>

        <div className="my-6 flex w-64 items-center">
          <div className="h-px flex-1 bg-slate-300" />
          <span className="mx-2 h-2 w-2 rounded-full bg-amber-400" />
          <div className="h-px flex-1 bg-slate-300" />
        </div>

        <nav className="flex w-full flex-col gap-3">
          {WORKSHEETS.map((sheet) => (
            <Link
              key={sheet.variant}
              href={sheet.route}
              className="card flex items-center justify-between px-5 py-4 text-base font-bold text-zinc-900 transition hover:shadow-[0_6px_16px_rgba(0,0,0,0.1)] active:scale-[0.98]"
            >
              <span>{sheet.label}</span>
              <span className="rounded-full bg-zinc-900 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                {sheet.badge}
              </span>
            </Link>
          ))}

          <Link
            href="/entry/profile"
            className="card flex items-center justify-between px-5 py-4 text-base font-bold text-zinc-900 transition hover:shadow-[0_6px_16px_rgba(0,0,0,0.1)] active:scale-[0.98]"
          >
            <span>Profil Saya</span>
            <span className="rounded-full bg-zinc-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-zinc-600">
              Akun
            </span>
          </Link>
        </nav>
      </div>
    </div>
  );
}
