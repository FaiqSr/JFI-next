export type ProductionModule =
  | "ring-satu"
  | "ring-dua"
  | "ring-tiga"
  | "djg"
  | "se"
  | "gnm";

export interface ProductionRecord extends Record<string, unknown> {
  id: number;
  namaOperator?: string;
  operatorId?: number | null;
  createdAt?: string;
}

export interface DashboardStats {
  totalRecords: number;
  totalFinishGood: number;
  totalNonProductiveMinutes: number;
  moduleCounts: Record<string, number>;
  nonProductiveBreakdown: {
    gantiOrderA: number;
    repairB: number;
    materialTungguC: number;
    operatorD: number;
    maintenanceE: number;
    checkingF: number;
  };
  topOperators: { name: string; operatorId: number | null; totalJobs: number; totalFg: number }[];
  topEfficiency: {
    name: string;
    operatorId: number | null;
    efficiency: number | null;
    productivity: number | null;
    timeEfficiency: number | null;
    workMinutes: number;
    productionMinutes: number;
    quantity: number;
    reject: number;
    totalStop: number;
    workDays: number;
  }[];
  recentActivities: {
    id: number;
    module: string;
    soNo: string | null;
    namaOperator: string;
    operatorId: number | null;
    productName: string | null;
    finishGood: number;
    timeStart: string | null;
    timeEnd: string | null;
    createdAt: string | null;
  }[];
}
