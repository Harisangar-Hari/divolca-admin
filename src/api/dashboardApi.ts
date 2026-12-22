//src/api/dashboardApi.ts
import { api } from "./axios";
import type { DashboardStats } from "../types/dashboard";

export const getDashboardStats = async (): Promise<DashboardStats> => {
  const res = await api.get("/dashboard/stats");
  return res.data;
};

export const getSalesTrend = async () => {
  const res = await api.get("/dashboard/sales-trend");
  return res.data;
};

// TOP PRODUCTS (PRODUCT-WISE SALES)
export const getTopProducts = async (startDate?: string, endDate?: string) => {
  const res = await api.get("/dashboard/top-products", {
    params: {
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
    },
  });
  return res.data;
};
export const getLowStockProducts = async () => {
  const res = await api.get("/dashboard/low-stock-products");
  return res.data;
};
