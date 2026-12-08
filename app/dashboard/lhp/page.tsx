import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";

export const metadata: Metadata = {
  title: "Laporan LHP",
};

const GROUPS = [
  {
    title: "Laporan",
    items: [
      { href: "/dashboard/lhp/normal", label: "LHP Normal", desc: "Laporan hasil produksi per area" },
      { href: "/dashboard/lhp/oee", label: "Laporan OEE", desc: "Rekap OEE per mesin (bulanan / rentang)" },
    ],
  },
  {
    title: "Efisiensi",
    items: [
      { href: "/dashboard/lhp/efisiensi/machine", label: "Efisiensi Mesin", desc: "Per mesin" },
      { href: "/dashboard/lhp/efisiensi/operator", label: "Efisiensi Operator", desc: "Per operator" },
    ],
  },
  {
    title: "Rekap Efisiensi",
    items: [
      { href: "/dashboard/lhp/rekap/machine", label: "Rekap Mesin", desc: "Satu baris per mesin" },
      { href: "/dashboard/lhp/rekap/operator", label: "Rekap Operator", desc: "Per operator - mesin" },
    ],
  },
];

export default function LhpReportsPage() {
  return (
    <div className="flex flex-col gap-5">
      <div className="min-w-0">
        <p className="eyebrow">Laporan</p>
        <div className="mt-2">
          <ModuleHeader
            icon={ClipboardList}
            title="Laporan LHP"
            description="Pilih jenis laporan yang ingin dibuka."
          />
        </div>
      </div>

      {GROUPS.map((group) => (
        <section key={group.title} className="flex flex-col gap-2.5 animate-rise">
          <p className="eyebrow">{group.title}</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {group.items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="card-panel group flex flex-col p-5 transition-colors duration-150 hover:border-slate-400"
              >
                <span className="text-sm font-extrabold tracking-tight text-slate-900 group-hover:text-slate-700">
                  {item.label}
                </span>
                <span className="mt-1 text-xs text-slate-500">{item.desc}</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
