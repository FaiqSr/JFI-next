"use client";

import { nowHHMM, normalizeTimeInput } from "@/lib/client/format/time";

interface TimeTrackerProps {
  timeStart: string;
  timeEnd: string;
  onChangeStart: (value: string) => void;
  onChangeEnd: (value: string) => void;
  startError?: string;
  endError?: string;
}

/** START/STOP capture: stage `start` -> START, `stop` -> STOP, `end` -> done. */
export function TimeTracker({
  timeStart,
  timeEnd,
  onChangeStart,
  onChangeEnd,
  startError,
  endError,
}: TimeTrackerProps) {
  const stage = !timeStart ? "start" : !timeEnd ? "stop" : "end";

  return (
    <div className="sm:col-span-2 space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">
            Time Start<span className="ml-0.5 text-red-500">*</span>
          </span>
          <input
            type="text"
            inputMode="numeric"
            placeholder="HH:MM"
            maxLength={5}
            value={timeStart}
            onChange={(e) => onChangeStart(normalizeTimeInput(e.target.value))}
            className={`input-field text-center font-mono ${startError ? "border-red-400 bg-red-50" : ""}`}
          />
          {startError ? <span className="mt-1 block text-xs text-red-500">{startError}</span> : null}
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">
            Time Stop<span className="ml-0.5 text-red-500">*</span>
          </span>
          <input
            type="text"
            inputMode="numeric"
            placeholder="HH:MM"
            maxLength={5}
            value={timeEnd}
            onChange={(e) => onChangeEnd(normalizeTimeInput(e.target.value))}
            className={`input-field text-center font-mono ${endError ? "border-red-400 bg-red-50" : ""}`}
          />
          {endError ? <span className="mt-1 block text-xs text-red-500">{endError}</span> : null}
        </label>
      </div>
      <button
        type="button"
        onClick={() => {
          if (stage === "start") onChangeStart(nowHHMM());
          else if (stage === "stop") onChangeEnd(nowHHMM());
        }}
        disabled={stage === "end"}
        className={`w-full ${stage === "stop" ? "entry-btn-danger" : "entry-btn-primary"} ${
          stage === "end" ? "opacity-60" : ""
        }`}
      >
        {stage === "start" ? "START" : stage === "stop" ? "STOP" : "END"}
      </button>
    </div>
  );
}
