"use client";

interface ActionBarProps {
  onBack: () => void;
  onSave: () => void;
  onClear: () => void;
  saving?: boolean;
}

/** Back / Save / Clear action bar (entry area). */
export function ActionBar({ onBack, onSave, onClear, saving = false }: ActionBarProps) {
  return (
    <div className="mt-6 space-y-3">
      <div className="flex gap-3">
        <button type="button" onClick={onBack} className="entry-btn-primary flex-1">
          Back
        </button>
        <button type="button" onClick={onSave} disabled={saving} className="entry-btn-primary flex-1">
          {saving ? "Saving..." : "Save"}
        </button>
      </div>
      <button type="button" onClick={onClear} className="entry-btn-danger w-full">
        Clear
      </button>
    </div>
  );
}
