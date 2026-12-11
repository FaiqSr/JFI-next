"use client";

import { useState } from "react";
import { Download, RefreshCw, Search, X } from "lucide-react";
import type { Option } from "@/lib/client/config/options";
import type { DateQuickPreset } from "@/lib/client/format/date";
import { FilterDrawer, MobileFilterTrigger } from "@/components/dashboard/filters/FilterDrawer";
import { SearchableSelectFilter } from "@/components/dashboard/filters/SearchableSelectFilter";

const QUICK_PRESETS: { id: DateQuickPreset; label: string }[] = [
  { id: "today", label: "Hari ini" },
  { id: "7d", label: "7 hari" },
  { id: "30d", label: "30 hari" },
];

const SHIFT_CHOICES: { value: number | undefined; label: string }[] = [
  { value: undefined, label: "Semua" },
  { value: 1, label: "Shift 1" },
  { value: 2, label: "Shift 2" },
];

export function TableToolbar({
  withQuickFilter,
  withDateFilter,
  withSearch,
  withShiftFilter,
  withRejectFilter,
  searchPlaceholder,
  searchInput,
  onSearchChange,
  onClearSearch,
  dateFrom,
  dateTo,
  invalidDateRange,
  onDateRangeChange,
  activePreset,
  onApplyPreset,
  jobDescOptions,
  jobDesc,
  onJobDescChange,
  productOptions,
  productName,
  onProductNameChange,
  shift,
  onShiftChange,
  hasReject,
  onHasRejectChange,
  activeFilterCount,
  onResetAll,
  exporting,
  onExport,
}: {
  withQuickFilter: boolean;
  withDateFilter: boolean;
  withSearch: boolean;
  withShiftFilter: boolean;
  withRejectFilter: boolean;
  searchPlaceholder: string;
  searchInput: string;
  onSearchChange: (value: string) => void;
  onClearSearch: () => void;
  dateFrom: string;
  dateTo: string;
  invalidDateRange: boolean;
  onDateRangeChange: (from: string, to: string) => void;
  activePreset: DateQuickPreset | null;
  onApplyPreset: (preset: DateQuickPreset) => void;
  jobDescOptions?: Option[];
  jobDesc: string[];
  onJobDescChange: (next: string[]) => void;
  productOptions?: Option[];
  productName: string[];
  onProductNameChange: (next: string[]) => void;
  shift?: number;
  onShiftChange: (next: number | undefined) => void;
  hasReject: boolean;
  onHasRejectChange: (next: boolean) => void;
  activeFilterCount: number;
  onResetAll: () => void;
  exporting: boolean;
  onExport: () => void;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const hasRangeFilter = Boolean(dateFrom || dateTo);
  const hasSecondaryFilters = Boolean(
    withQuickFilter ||
      withDateFilter ||
      withShiftFilter ||
      withRejectFilter ||
      (jobDescOptions && jobDescOptions.length > 0) ||
      (productOptions && productOptions.length > 0),
  );

  const secondaryFilterCount = activeFilterCount - (searchInput.trim() ? 1 : 0);

  function renderSecondaryControls(isMobileDrawer: boolean) {
    return (
      <>
        {withQuickFilter ? (
          <div className={isMobileDrawer ? "field" : ""}>
            {isMobileDrawer ? <span className="field-label">Periode cepat</span> : null}
            <div className="tab-bar" role="group" aria-label="Filter cepat periode">
              {QUICK_PRESETS.map((item) => {
                const isActive = activePreset === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onApplyPreset(item.id)}
                    className={`tab-item h-7 px-2.5 text-xs ${isActive ? "tab-item-active" : ""}`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {withDateFilter ? (
          <div className={isMobileDrawer ? "field" : ""}>
            {isMobileDrawer ? <span className="field-label">Rentang tanggal</span> : null}
            <div
              className={`control w-full sm:w-auto ${
                invalidDateRange ? "border-red-400 focus-within:border-red-600" : ""
              }`}
            >
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => onDateRangeChange(e.target.value, dateTo)}
                className="control-input text-xs tabular-nums"
                aria-label="Tanggal mulai"
              />
              <span className="control-label">s/d</span>
              <input
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(e) => onDateRangeChange(dateFrom, e.target.value)}
                className="control-input text-xs tabular-nums"
                aria-label="Tanggal selesai"
              />
              {hasRangeFilter ? (
                <button
                  type="button"
                  onClick={() => onDateRangeChange("", "")}
                  className="shrink-0 rounded p-0.5 text-neutral-400 transition-colors hover:bg-neutral-200 hover:text-neutral-700"
                  aria-label="Hapus rentang tanggal"
                >
                  <X size={13} strokeWidth={1.75} />
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {jobDescOptions && jobDescOptions.length > 0 ? (
          <div className={isMobileDrawer ? "field" : ""}>
            {isMobileDrawer ? <span className="field-label">Job Description</span> : null}
            <SearchableSelectFilter
              label="Job Desc"
              multiple
              options={jobDescOptions}
              selected={jobDesc}
              onChange={onJobDescChange}
              searchPlaceholder="Cari job desc..."
              fullWidth={isMobileDrawer}
            />
          </div>
        ) : null}

        {productOptions && productOptions.length > 0 ? (
          <div className={isMobileDrawer ? "field" : ""}>
            {isMobileDrawer ? <span className="field-label">Produk</span> : null}
            <SearchableSelectFilter
              label="Produk"
              multiple
              options={productOptions}
              selected={productName}
              onChange={onProductNameChange}
              searchPlaceholder="Cari produk..."
              fullWidth={isMobileDrawer}
            />
          </div>
        ) : null}

        {withShiftFilter ? (
          <div className={isMobileDrawer ? "field" : ""}>
            {isMobileDrawer ? <span className="field-label">Shift</span> : null}
            <div className="tab-bar" role="group" aria-label="Filter shift">
              {SHIFT_CHOICES.map((item) => {
                const isActive = shift === item.value;
                return (
                  <button
                    key={item.label}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onShiftChange(item.value)}
                    className={`tab-item h-7 px-2.5 text-xs ${isActive ? "tab-item-active" : ""}`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {withRejectFilter ? (
          <div className={isMobileDrawer ? "field" : ""}>
            {isMobileDrawer ? <span className="field-label">Kualitas</span> : null}
            <button
              type="button"
              aria-pressed={hasReject}
              onClick={() => onHasRejectChange(!hasReject)}
              className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 ${
                hasReject
                  ? "border-red-300 bg-red-50 text-red-700 hover:bg-red-100"
                  : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50"
              }`}
            >
              <span
                className={`size-1.5 rounded-full ${hasReject ? "bg-red-600" : "bg-neutral-300"}`}
                aria-hidden="true"
              />
              Ada reject
            </button>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <div className="border-b border-neutral-200/80 bg-neutral-50/70 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2.5">
        {withSearch ? (
          <div className="control min-w-44 flex-1 lg:max-w-64">
            <Search size={14} strokeWidth={1.5} className="shrink-0 text-neutral-400" />
            <input
              type="text"
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              value={searchInput}
              onChange={(e) => onSearchChange(e.target.value)}
              className="control-input"
            />
            {searchInput ? (
              <button
                type="button"
                onClick={onClearSearch}
                className="shrink-0 rounded p-0.5 text-neutral-400 transition-colors hover:bg-neutral-200 hover:text-neutral-700"
                aria-label="Bersihkan pencarian"
              >
                <X size={13} strokeWidth={1.75} />
              </button>
            ) : null}
          </div>
        ) : null}

        {hasSecondaryFilters ? (
          <div className="hidden flex-wrap items-center gap-2.5 lg:flex">
            {renderSecondaryControls(false)}
          </div>
        ) : null}

        <div className="flex items-center gap-2 lg:ml-auto">
          {hasSecondaryFilters ? (
            <MobileFilterTrigger
              activeCount={Math.max(0, secondaryFilterCount)}
              onOpen={() => setDrawerOpen(true)}
            />
          ) : null}

          <button
            type="button"
            className="btn btn-secondary btn-default"
            onClick={onExport}
            disabled={exporting || invalidDateRange}
          >
            {exporting ? (
              <RefreshCw size={14} strokeWidth={1.5} className="animate-spin" />
            ) : (
              <Download size={14} strokeWidth={1.5} />
            )}
            <span className="hidden sm:inline">{exporting ? "Menyiapkan..." : "Export Excel"}</span>
          </button>
        </div>
      </div>

      {invalidDateRange ? (
        <p role="alert" className="mt-2 text-xs text-red-600">
          Tanggal mulai harus sebelum atau sama dengan tanggal selesai.
        </p>
      ) : null}

      <FilterDrawer
        open={drawerOpen}
        title="Filter data produksi"
        activeCount={activeFilterCount}
        onClose={() => setDrawerOpen(false)}
        onReset={onResetAll}
      >
        {renderSecondaryControls(true)}
      </FilterDrawer>
    </div>
  );
}
