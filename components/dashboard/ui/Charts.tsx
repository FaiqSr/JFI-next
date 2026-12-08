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

const FONT_SANS = "IBM Plex Sans";
const FONT_MONO = "IBM Plex Mono";
const AXIS = "#737373";
const LABEL = "#525252";
const GRID = "#f4f4f5";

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
              backgroundColor: ["#171717", "#404040", "#737373", "#a3a3a3", "#d4d4d8", "#e5e5e5"],
              borderColor: "#ffffff",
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
              labels: { boxWidth: 10, padding: 14, font: { family: FONT_SANS, size: 12, weight: 500 }, color: LABEL },
            },
            tooltip: {
              backgroundColor: "#171717",
              titleFont: { family: FONT_SANS, size: 12, weight: 500 },
              bodyFont: { family: FONT_MONO, size: 12 },
              padding: 10,
              cornerRadius: 8,
            },
          },
        }}
        aria-label={`${title}${hasData ? "" : " (belum ada data)"}`}
      />
    </div>
  );
}

export function NonProductiveBreakdownChart({
  title,
  labels,
  values,
}: {
  title: string;
  labels: string[];
  values: number[];
}) {
  const maxVal = Math.max(...values, 0);

  return (
    <div className="h-[300px] w-full">
      <Bar
        data={{
          labels,
          datasets: [
            {
              label: "Durasi (menit)",
              data: values,
              backgroundColor: values.map((v) => (v > 0 && v === maxVal ? "#171717" : "#a3a3a3")),
              borderRadius: 4,
              barThickness: 22,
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
              backgroundColor: "#171717",
              titleFont: { family: FONT_SANS, size: 12, weight: 500 },
              bodyFont: { family: FONT_MONO, size: 12 },
              padding: 10,
              cornerRadius: 8,
              callbacks: { label: (ctx) => ` ${Number(ctx.raw).toLocaleString("id-ID")} menit` },
            },
          },
          scales: {
            x: {
              border: { display: false },
              grid: { color: GRID },
              ticks: { font: { family: FONT_MONO, size: 11 }, color: AXIS },
            },
            y: {
              border: { display: false },
              grid: { display: false },
              ticks: { font: { family: FONT_SANS, size: 12, weight: 400 }, color: "#404040" },
            },
          },
        }}
        aria-label={title}
      />
    </div>
  );
}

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
              label: "Total lembar kerja",
              data: top.map((o) => o.totalJobs),
              backgroundColor: "#171717",
              borderRadius: 4,
            },
            {
              label: "Total finish good",
              data: top.map((o) => o.totalFg),
              backgroundColor: "#a3a3a3",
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
              labels: { boxWidth: 10, font: { family: FONT_SANS, size: 12, weight: 500 }, color: LABEL },
            },
            tooltip: {
              backgroundColor: "#171717",
              titleFont: { family: FONT_SANS, size: 12, weight: 500 },
              bodyFont: { family: FONT_MONO, size: 12 },
              padding: 10,
              cornerRadius: 8,
            },
          },
          scales: {
            x: {
              border: { display: false },
              grid: { display: false },
              ticks: { font: { family: FONT_SANS, size: 11 }, color: LABEL },
            },
            y: {
              border: { display: false },
              grid: { color: GRID },
              ticks: { font: { family: FONT_MONO, size: 11 }, color: AXIS },
            },
          },
        }}
        aria-label={title}
      />
    </div>
  );
}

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
              backgroundColor: top.map((_, i) => (i === 0 ? "#171717" : "#a3a3a3")),
              borderRadius: 4,
              barThickness: 20,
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
              backgroundColor: "#171717",
              titleFont: { family: FONT_SANS, size: 12, weight: 500 },
              bodyFont: { family: FONT_MONO, size: 12 },
              padding: 10,
              cornerRadius: 8,
              callbacks: {
                label: (ctx) => {
                  const o = top[ctx.dataIndex];
                  const eff = o.efficiency === null ? "-" : `${o.efficiency.toFixed(1)}%`;
                  return ` ${eff} · ${o.quantity.toLocaleString("id-ID")} pcs · ${o.workDays} hari`;
                },
              },
            },
          },
          scales: {
            x: {
              beginAtZero: true,
              border: { display: false },
              grid: { color: GRID },
              ticks: {
                font: { family: FONT_MONO, size: 11 },
                color: AXIS,
                callback: (value) => `${value}%`,
              },
            },
            y: {
              border: { display: false },
              grid: { display: false },
              ticks: {
                font: { family: FONT_SANS, size: 12 },
                color: "#404040",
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
