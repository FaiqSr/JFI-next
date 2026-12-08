"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { LhpNormalView } from "./normal/LhpNormalView";
import { OeeView } from "./oee/OeeView";
import { LhpEfficiencyView } from "./efficiency/LhpEfficiencyView";

type LhpTab = "normal" | "oee" | "efisiensi";
type EffEntity = "machine" | "operator";
type EffMode = "harian" | "rekap";

const TABS: { id: LhpTab; label: string }[] = [
  { id: "normal", label: "LHP Normal" },
  { id: "oee", label: "Laporan OEE" },
  { id: "efisiensi", label: "Efisiensi" },
];

export function LhpWorkspaceView() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const rawTab = searchParams.get("tab");
  const tab: LhpTab = rawTab === "oee" || rawTab === "efisiensi" ? rawTab : "normal";
  const entity: EffEntity = searchParams.get("entity") === "operator" ? "operator" : "machine";
  const mode: EffMode = searchParams.get("mode") === "rekap" ? "rekap" : "harian";

  function updateQuery(next: { tab?: LhpTab; entity?: EffEntity; mode?: EffMode }) {
    const params = new URLSearchParams();
    const targetTab = next.tab ?? tab;
    params.set("tab", targetTab);
    if (targetTab === "efisiensi") {
      params.set("entity", next.entity ?? entity);
      params.set("mode", next.mode ?? mode);
    }
    router.replace(`/dashboard/lhp?${params.toString()}`, { scroll: false });
  }

  return (
    <div className="animate-rise flex flex-col gap-6">
      <ModuleHeader
        title="Laporan LHP"
        description="Laporan hasil produksi, OEE per mesin, dan efisiensi harian maupun rekap bulanan"
      />

      <div>
        <div className="tab-bar" role="tablist" aria-label="Jenis laporan LHP">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => updateQuery({ tab: item.id })}
              className={`tab-item ${tab === item.id ? "tab-item-active" : ""}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "normal" ? <LhpNormalView embedded /> : null}
      {tab === "oee" ? <OeeView embedded /> : null}
      {tab === "efisiensi" ? (
        <LhpEfficiencyView
          key={`${entity}-${mode}`}
          entity={entity}
          recap={mode === "rekap"}
          embedded
          onEntityChange={(next) => updateQuery({ entity: next })}
          onRecapChange={(nextRecap) => updateQuery({ mode: nextRecap ? "rekap" : "harian" })}
        />
      ) : null}
    </div>
  );
}
