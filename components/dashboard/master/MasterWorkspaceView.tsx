"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ModuleHeader } from "@/components/dashboard/layout/ModuleHeader";
import { KodeLhpView } from "./KodeLhpView";
import { MesinAliasView } from "./MesinAliasView";

type MasterTab = "kode-lhp" | "mesin-alias";

const TABS: { id: MasterTab; label: string }[] = [
  { id: "kode-lhp", label: "Kode LHP (Effisien)" },
  { id: "mesin-alias", label: "Job Desc (Mesin Alias)" },
];

export function MasterWorkspaceView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tab: MasterTab = searchParams.get("tab") === "mesin-alias" ? "mesin-alias" : "kode-lhp";

  function selectTab(next: MasterTab) {
    router.replace(`/dashboard/master?tab=${next}`, { scroll: false });
  }

  return (
    <div className="animate-rise flex flex-col gap-6">
      <ModuleHeader
        title="Master data"
        description="Referensi kode LHP, standard time, dan padanan nama mesin per area produksi"
      />

      <div>
        <div className="tab-bar" role="tablist" aria-label="Jenis master data">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => selectTab(item.id)}
              className={`tab-item ${tab === item.id ? "tab-item-active" : ""}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "kode-lhp" ? <KodeLhpView embedded /> : <MesinAliasView embedded />}
    </div>
  );
}
