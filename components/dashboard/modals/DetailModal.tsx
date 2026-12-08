"use client";

import { Modal } from "@/components/dashboard/ui/Dialog";
import { SECTION_LABELS, moduleFields } from "@/lib/client/config/module-fields";
import type { ProductionModule, ProductionRecord } from "@/lib/client/types";

const MODULE_LABEL: Record<ProductionModule, string> = {
  "ring-satu": "Ring 1",
  "ring-dua": "Ring 2",
  "ring-tiga": "Ring 3",
  se: "SE",
  djg: "DJG",
  gnm: "GNM",
};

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
  const createdAt = record.createdAt
    ? new Date(String(record.createdAt)).toLocaleString("id-ID")
    : "-";

  return (
    <Modal
      open={open}
      title={`Detail ${MODULE_LABEL[module]}`}
      onClose={onClose}
      wide
      header={
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-medium text-neutral-900">Detail lembar kerja</h3>
            <span className="stamp-tag">{MODULE_LABEL[module]}</span>
            <span className="font-mono text-xs tabular-nums text-neutral-400">
              #{String(record.id ?? "")}
            </span>
          </div>
          <p className="mt-0.5 font-mono text-xs tabular-nums text-neutral-500">
            Dicatat {createdAt}
          </p>
        </div>
      }
      footer={
        <button type="button" className="btn btn-primary btn-default" onClick={onClose}>
          Tutup
        </button>
      }
    >
      {sections.map((section) => {
        const sectionFields = fields.filter((f) => f.section === section);
        return (
          <section
            key={section}
            className="overflow-hidden rounded-lg border border-neutral-200/80 bg-white"
          >
            <div className="border-b border-neutral-200/80 bg-neutral-50/70 px-4 py-2">
              <h4 className="text-xs font-medium text-neutral-600">{SECTION_LABELS[section]}</h4>
            </div>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 p-4 sm:grid-cols-2">
              {sectionFields.map((field) => {
                const raw = record[field.key];
                const isNumeric = field.kind === "number" || typeof raw === "number";
                return (
                  <div
                    key={field.key}
                    className={`min-w-0 ${field.span === 2 || field.kind === "note" ? "sm:col-span-2" : ""}`}
                  >
                    <dt className="text-xs text-neutral-500">{field.label}</dt>
                    <dd
                      className={`mt-0.5 text-sm text-neutral-900 ${
                        isNumeric ? "font-mono font-medium tabular-nums" : "font-normal"
                      }`}
                    >
                      {formatValue(raw)}
                      {raw !== null && raw !== undefined && raw !== "" && field.unit ? (
                        <span className="ml-1 font-sans text-xs font-normal text-neutral-500">
                          {field.unit}
                        </span>
                      ) : null}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
        );
      })}
    </Modal>
  );
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "-";
  if (typeof value === "number") return value.toLocaleString("id-ID");
  return String(value);
}
