"use client";

import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const FONT = "Plus Jakarta Sans";
const AXIS = "#64748B";
const LABEL = "#475569";

/** Doughnut of record counts per module (reference slate ramp, 12px legend). */
export function ModuleDistributionChart({
  title,
  labels,
  values,
}: {
  title: string;
  labels: string[];
  values: number[];
}) {
  const hasData = values.some((v) => v > 0);

  return (
    <div className="h-[300px] w-full">
      <Doughnut
        data={{
          labels,
          datasets: [
            {
              data: values,
              backgroundColor: ["#0F172A", "#334155", "#64748B", "#94A3B8", "#CBD5E1", "#E2E8F0"],
              borderColor: "#FFFFFF",
              borderWidth: 2,
            },
          ],
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          cutout: "68%",
          plugins: {
            legend: {
              position: "bottom",
              labels: { boxWidth: 12, padding: 14, font: { family: FONT, size: 11, weight: 600 }, color: LABEL },
            },
            tooltip: {
              backgroundColor: "#0F172A",
              titleFont: { family: FONT, size: 12, weight: 700 },
              bodyFont: { family: FONT, size: 12 },
              padding: 10,
              cornerRadius: 6,
            },
          },
        }}
        aria-label={`${title}${hasData ? "" : " (belum ada data)"}`}
      />
    </div>
  );
}

/** Horizontal bar chart for the non-productive breakdown (A–F). */
export function NonProductiveBreakdownChart({
  title,
  labels,
  values,
}: {
  title: string;
  labels: string[];
  values: number[];
}) {
  return (
    <div className="h-[300px] w-full">
      <Bar
        data={{
          labels,
          datasets: [
            {
              label: "Durasi (Menit)",
              data: values,
              backgroundColor: "#1E293B",
              borderRadius: 4,
            },
          ],
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          indexAxis: "y",
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: "#0F172A",
              titleFont: { family: FONT, size: 12, weight: 700 },
              bodyFont: { family: FONT, size: 12 },
              padding: 10,
              cornerRadius: 6,
              callbacks: { label: (ctx) => ` ${ctx.raw} Menit` },
            },
          },
          scales: {
            x: {
              grid: { color: "#F1F5F9" },
              ticks: { font: { family: FONT, size: 10 }, color: AXIS },
            },
            y: {
              grid: { display: false },
              ticks: { font: { family: FONT, size: 11, weight: 600 }, color: "#334155" },
            },
          },
        }}
        aria-label={title}
      />
    </div>
  );
}

/** Grouped bar chart comparing jobs vs finish-good per operator. */
export function TopOperatorsChart({
  title,
  operators,
}: {
  title: string;
  operators: { name: string; totalJobs: number; totalFg: number }[];
}) {
  const top = operators.slice(0, 7);

  return (
    <div className="h-[300px] w-full">
      <Bar
        data={{
          labels: top.map((o) => o.name || "Tanpa Nama"),
          datasets: [
            {
              label: "Total Lembar Kerja (Jobs)",
              data: top.map((o) => o.totalJobs),
              backgroundColor: "#0F172A",
              borderRadius: 4,
            },
            {
              label: "Total Finish Good (FG)",
              data: top.map((o) => o.totalFg),
              backgroundColor: "#94A3B8",
              borderRadius: 4,
            },
          ],
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "top",
              labels: { boxWidth: 12, font: { family: FONT, size: 11, weight: 600 }, color: LABEL },
            },
            tooltip: {
              backgroundColor: "#0F172A",
              titleFont: { family: FONT, size: 12, weight: 700 },
              bodyFont: { family: FONT, size: 12 },
              padding: 10,
              cornerRadius: 6,
            },
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { font: { family: FONT, size: 10, weight: 600 }, color: LABEL },
            },
            y: {
              grid: { color: "#F1F5F9" },
              ticks: { font: { family: FONT, size: 10 }, color: AXIS },
            },
          },
        }}
        aria-label={title}
      />
    </div>
  );
}

/**
 * Horizontal bar chart of operator efficiency (%), sorted best-first. The value
 * is the leaderboard's efficiency score — the same figure the LHP report shows.
 */
export function TopEfficiencyChart({
  title,
  operators,
}: {
  title: string;
  operators: {
    name: string;
    efficiency: number | null;
    quantity: number;
    workDays: number;
  }[];
}) {
  const top = operators.slice(0, 7);

  return (
    <div className="h-[300px] w-full">
      <Bar
        data={{
          labels: top.map((o) => o.name || "Tanpa Nama"),
          datasets: [
            {
              label: "Efisiensi (%)",
              data: top.map((o) => o.efficiency ?? 0),
              backgroundColor: top.map((_, i) => (i === 0 ? "#0F172A" : "#64748B")),
              borderRadius: 4,
            },
          ],
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          indexAxis: "y",
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: "#0F172A",
              titleFont: { family: FONT, size: 12, weight: 700 },
              bodyFont: { family: FONT, size: 12 },
              padding: 10,
              cornerRadius: 6,
              callbacks: {
                label: (ctx) => {
                  const o = top[ctx.dataIndex];
                  const eff = o.efficiency === null ? "-" : `${o.efficiency.toFixed(3)}%`;
                  return ` Efisiensi ${eff} · ${o.quantity.toLocaleString("id-ID")} pcs · ${o.workDays} hari`;
                },
              },
            },
          },
          scales: {
            x: {
              beginAtZero: true,
              grid: { color: "#F1F5F9" },
              ticks: {
                font: { family: FONT, size: 10 },
                color: AXIS,
                callback: (value) => `${value}%`,
              },
            },
            y: {
              grid: { display: false },
              ticks: {
                font: { family: FONT, size: 11, weight: 600 },
                color: "#334155",
                callback: (_value, index) => {
                  const name = top[index as number]?.name ?? "";
                  return name.length > 18 ? `${name.slice(0, 17)}…` : name;
                },
              },
            },
          },
        }}
        aria-label={title}
      />
    </div>
  );
}
