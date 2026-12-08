"use client";

import { Modal } from "@/components/dashboard/ui/Dialog";
import { SECTION_LABELS, moduleFields } from "@/lib/client/config/module-fields";
import type { ProductionModule, ProductionRecord } from "@/lib/client/types";

/** Read-only record detail grouped into sections. */
export function DetailModal({
  open,
  module,
  record,
  onClose,
}: {
  open: boolean;
  module: ProductionModule;
  record: ProductionRecord | null;
  onClose: () => void;
}) {
  if (!record) return null;
  const fields = moduleFields(module);
  const sections = [...new Set(fields.map((f) => f.section))];
  const createdAt = record.createdAt ? new Date(String(record.createdAt)).toLocaleString("id-ID") : "-";

  return (
    <Modal
      open={open}
      title={`Detail Record: ${module} #${String(record.id ?? "")}`}
      subtitle={`Input pada ${createdAt}`}
      onClose={onClose}
      wide
      footer={
        <button type="button" className="btn btn-primary btn-primary-size" onClick={onClose}>
          Tutup
        </button>
      }
    >
      {sections.map((section) => {
        const sectionFields = fields.filter((f) => f.section === section);
        return (
          <section key={section} className="flex flex-col gap-2.5">
            <p className="eyebrow">{SECTION_LABELS[section]}</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {sectionFields.map((field) => (
                <div
                  key={field.key}
                  className="flex min-w-0 flex-col gap-1 rounded-lg border border-slate-200 bg-white px-4 py-3"
                >
                  <div className="text-xs font-semibold text-slate-500">{field.label}</div>
                  <div className="text-sm font-semibold text-slate-800">
                    {formatValue(record[field.key])}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </Modal>
  );
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "-";
  if (typeof value === "number") return String(value);
  return String(value);
}
