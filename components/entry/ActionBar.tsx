"use client";

interface ActionBarProps {
  onBack: () => void;
  onSave: () => void;
  onClear: () => void;
  saving?: boolean;
}

/**
 * Sticky Back / Save / Clear action bar. Pinned to the bottom of the viewport
 * so the primary actions stay reachable on long worksheets.
 */
export function ActionBar({ onBack, onSave, onClear, saving = false }: ActionBarProps) {
  return (
    <div className="entry-actionbar">
      <button
        type="button"
        onClick={onBack}
        className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-zinc-800 transition hover:bg-slate-50 active:scale-[0.98]"
      >
        Back
      </button>
      <button
        type="button"
        onClick={onClear}
        className="rounded-xl border border-transparent bg-[#D30000]/10 px-4 py-3 text-sm font-semibold text-[#D30000] transition hover:bg-[#D30000]/15 active:scale-[0.98]"
      >
        Clear
      </button>
      <button
        type="button"
        onClick={onSave}
        disabled={saving}
        className="entry-btn-primary flex-1"
      >
        {saving ? "Saving..." : "Save"}
      </button>
    </div>
  );
}
