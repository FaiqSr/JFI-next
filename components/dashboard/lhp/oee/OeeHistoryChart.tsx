"use client";

import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ActiveElement,
  type ChartEvent,
} from "chart.js";
import { Line } from "react-chartjs-2";
import type { OeeHistoryPoint } from "@/lib/client/types";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler);

const FONT_SANS = "IBM Plex Sans";
const FONT_MONO = "IBM Plex Mono";
const AXIS = "#737373";
const GRID = "#f4f4f5";

export function OeeHistoryChart({
  year,
  areaLabel,
  search,
  points,
  target,
  activeMonth,
  loading,
  onSelectMonth,
}: {
  year: string;
  areaLabel: string;
  search: string;
  points: OeeHistoryPoint[];
  target: number;
  activeMonth: string | null;
  loading: boolean;
  onSelectMonth: (month: string) => void;
}) {
  const labels = points.map((p) => p.label);
  const values = points.map((p) => Number(p.oee.toFixed(2)));
  const maxVal = Math.max(...values, target || 0, 100);
  const yMax = Math.ceil(maxVal / 10) * 10;

  return (
    <section className="card-panel p-5" aria-busy={loading}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-medium text-neutral-900">
            Tren OEE sepanjang {year}
          </h2>
          <span className="stamp-tag">{areaLabel}</span>
          {search.trim() ? (
            <span className="stamp-tag">Mesin: {search.trim()}</span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2 rounded-full bg-neutral-900" />
            OEE (%)
          </span>
          {target > 0 ? (
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <span className="inline-block w-4 border-t border-dashed border-neutral-400" />
              Target {target}%
            </span>
          ) : null}
          <span className="hidden text-neutral-400 sm:inline">
            Klik bulan untuk membuka rincian
          </span>
        </div>
      </div>

      {loading && points.length === 0 ? (
        <div className="flex h-[260px] items-center justify-center text-sm text-neutral-400">
          Memuat tren OEE {year}...
        </div>
      ) : (
        <div className={`h-[260px] w-full transition-opacity duration-150 ${loading ? "opacity-50" : ""}`}>
          <Line
            data={{
              labels,
              datasets: [
                {
                  label: "OEE",
                  data: values,
                  borderColor: "#171717",
                  borderWidth: 2,
                  backgroundColor: "rgba(23, 23, 23, 0.04)",
                  fill: true,
                  tension: 0.25,
                  pointRadius: points.map((p) =>
                    p.month === activeMonth ? 6 : p.sourceCount > 0 ? 3.5 : 2.5,
                  ),
                  pointHoverRadius: 6.5,
                  pointBackgroundColor: points.map((p) =>
                    p.month === activeMonth ? "#171717" : "#ffffff",
                  ),
                  pointBorderColor: points.map((p) =>
                    p.month === activeMonth || p.sourceCount > 0 ? "#171717" : "#a3a3a3",
                  ),
                  pointBorderWidth: points.map((p) => (p.month === activeMonth ? 2 : 1.75)),
                },
                ...(target > 0
                  ? [
                      {
                        label: `Target (${target}%)`,
                        data: labels.map(() => target),
                        borderColor: "#a3a3a3",
                        borderWidth: 1.25,
                        borderDash: [5, 5],
                        pointRadius: 0,
                        pointHoverRadius: 0,
                        pointHitRadius: 0,
                        fill: false,
                      },
                    ]
                  : []),
              ],
            }}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              interaction: {
                mode: "index",
                intersect: false,
              },
              onClick: (_event: ChartEvent, elements: ActiveElement[]) => {
                const hit = elements.find((el) => el.datasetIndex === 0) ?? elements[0];
                if (!hit) return;
                const point = points[hit.index];
                if (point) onSelectMonth(point.month);
              },
              onHover: (event: ChartEvent, elements: ActiveElement[]) => {
                const canvas = event.native?.target as HTMLCanvasElement | null;
                if (canvas) {
                  canvas.style.cursor = elements.length > 0 ? "pointer" : "default";
                }
              },
              plugins: {
                legend: { display: false },
                tooltip: {
                  backgroundColor: "#171717",
                  titleFont: { family: FONT_SANS, size: 12, weight: 500 },
                  bodyFont: { family: FONT_MONO, size: 11 },
                  padding: 10,
                  cornerRadius: 8,
                  filter: (item) => item.datasetIndex === 0,
                  callbacks: {
                    title: (items) => {
                      const idx = items[0]?.dataIndex;
                      const pt = idx !== undefined ? points[idx] : undefined;
                      return pt ? `${pt.label} ${year}` : "";
                    },
                    label: (ctx) => {
                      const pt = points[ctx.dataIndex];
                      if (!pt) return "";
                      if (pt.sourceCount === 0) return " OEE: 0,0% (belum ada data)";
                      return ` OEE: ${pt.oee.toFixed(1)}%`;
                    },
                    afterLabel: (ctx) => {
                      const pt = points[ctx.dataIndex];
                      if (!pt || pt.sourceCount === 0) return "";
                      return [
                        ` Availability: ${pt.availability.toFixed(1)}%`,
                        ` Performance:  ${pt.performance.toFixed(1)}%`,
                        ` Quality:      ${pt.quality.toFixed(1)}%`,
                        ` Sumber: ${pt.sourceCount.toLocaleString("id-ID")} baris`,
                      ];
                    },
                  },
                },
              },
              scales: {
                x: {
                  border: { display: false },
                  grid: { display: false },
                  ticks: {
                    font: { family: FONT_SANS, size: 12 },
                    color: (ctx) => {
                      const pt = points[ctx.index];
                      return pt && pt.month === activeMonth ? "#171717" : AXIS;
                    },
                  },
                },
                y: {
                  beginAtZero: true,
                  suggestedMax: yMax,
                  border: { display: false },
                  grid: { color: GRID },
                  ticks: {
                    font: { family: FONT_MONO, size: 11 },
                    color: AXIS,
                    callback: (value) => `${value}%`,
                  },
                },
              },
            }}
            aria-label={`Grafik tren OEE sepanjang ${year}`}
          />
        </div>
      )}
    </section>
  );
}
