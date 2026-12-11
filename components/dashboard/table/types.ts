"use client";

import type { Option } from "@/lib/client/config/options";
import type { Pagination } from "@/lib/client/types";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  className?: string;
  sortable?: boolean;
}

export interface DataTableFilterParams {
  search: string;
  dateFrom: string;
  dateTo: string;
  jobDesc: string[];
  shift?: number;
  hasReject?: boolean;
  productName: string[];
}

export interface DataTableServerConfig<T> {
  fetcher: (
    params: DataTableFilterParams & {
      page: number;
      pageSize: number;
    },
  ) => Promise<{ data: T[]; pagination: Pagination }>;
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
  withQuickFilter?: boolean;
  withShiftFilter?: boolean;
  withRejectFilter?: boolean;
  productOptions?: Option[];
  syncUrl?: boolean;
  title?: string;
  subtitle?: string;
  eyebrow?: string;
  hideHeader?: boolean;
  searchPlaceholder?: string;
  jobDescOptions?: Option[];
  onTotalChange?: (total: number) => void;
  onRowsChange?: (rows: T[]) => void;
  onExport?: (params: DataTableFilterParams) => Promise<void>;
}
