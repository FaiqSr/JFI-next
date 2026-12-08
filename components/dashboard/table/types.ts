"use client";

import type { Option } from "@/lib/client/config/options";
import type { Pagination } from "@/lib/client/types";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  className?: string;
  /** Setel ke false untuk menonaktifkan pengurutan pada kolom ini. */
  sortable?: boolean;
}

export interface DataTableServerConfig<T> {
  fetcher: (params: {
    search: string;
    dateFrom: string;
    dateTo: string;
    jobDesc: string[];
    page: number;
    pageSize: number;
  }) => Promise<{ data: T[]; pagination: Pagination }>;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  server: DataTableServerConfig<T>;
  rowKey?: (row: T) => string | number;
  onDetail?: (row: T) => void;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
  canEdit?: boolean;
  canDelete?: boolean;
  reloadToken?: number;
  emptyText?: string;
  withDateFilter?: boolean;
  withSearch?: boolean;
  /** Menampilkan tombol preset tanggal cepat ("Hari Ini / 7 Hari / 30 Hari"). */
  withQuickFilter?: boolean;
  title?: string;
  subtitle?: string;
  eyebrow?: string;
  hideHeader?: boolean;
  searchPlaceholder?: string;
  jobDescOptions?: Option[];
  onTotalChange?: (total: number) => void;
  onRowsChange?: (rows: T[]) => void;
  /**
   * Menggantikan ekspor kolom bawaan sehingga pemanggil dapat mengambil seluruh
   * dataset terformat tetap dari server.
   */
  onExport?: (params: {
    search: string;
    dateFrom: string;
    dateTo: string;
    jobDesc: string[];
  }) => Promise<void>;
}
