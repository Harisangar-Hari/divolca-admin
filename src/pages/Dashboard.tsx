//src/pages/Dashboard.tsx
import { useEffect, useState } from "react";
import {
  getDashboardStats,
  getSalesTrend,
  getTopProducts,
  getLowStockProducts,
} from "../api/dashboardApi";
import type { DashboardStats } from "../types/dashboard";

import {
  Boxes,
  ShoppingCart,
  Receipt,
  AlertTriangle,
} from "lucide-react";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

export default function Dashboard() {
  const [data, setData] = useState<DashboardStats | null>(null);
  const [trend, setTrend] = useState<any[]>([]);
  const [topProducts, setTopProducts] = useState<any[]>([]);
  const [lowStock, setLowStock] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [productFrom, setProductFrom] = useState("");
  const [productTo, setProductTo] = useState("");
  const [productsLoading, setProductsLoading] = useState(false);

  useEffect(() => {
    loadData();
    loadTrend();
    loadTopProducts();
    loadLowStock();
  }, []);

  const loadData = async () => {
    const res = await getDashboardStats();
    setData(res);
    setLoading(false);
  };

  const loadTrend = async () => {
    const res = await getSalesTrend();
    setTrend(res);
  };

  const loadTopProducts = async (startDate?: string, endDate?: string) => {
    setProductsLoading(true);
    try {
      const res = await getTopProducts(startDate, endDate);
      setTopProducts(res);
    } finally {
      setProductsLoading(false);
    }
  };

  const applyProductFilter = () => {
    if (productFrom && productTo && productFrom > productTo) {
      alert("From date must be before or equal to To date");
      return;
    }
    loadTopProducts(productFrom || undefined, productTo || undefined);
  };

  const resetProductFilter = () => {
    setProductFrom("");
    setProductTo("");
    loadTopProducts();
  };

  const loadLowStock = async () => {
    const res = await getLowStockProducts();
    setLowStock(res); // ✅ IMPORTANT FIX
    console.log("Low stock products:", res); // Log the low stock products to verify
  };

  const totalQty = topProducts.reduce(
    (sum, p) => sum + Number(p.quantity || 0),
    0
  );
  const totalRevenue = topProducts.reduce(
    (sum, p) => sum + Number(p.revenue || 0),
    0
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[#E4EBFF] p-4 md:p-6 font-sans">
        <div className="max-w-6xl mx-auto space-y-4">
          <div className="h-8 w-56 rounded-lg bg-black/5 animate-pulse" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-24 rounded-2xl bg-black/5 animate-pulse" />
            ))}
          </div>
          <div className="h-72 rounded-2xl bg-black/5 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-[#E4EBFF] p-4 md:p-6 font-sans flex items-center justify-center">
        <p className="text-[#64719A] text-sm">Failed to load dashboard</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#E4EBFF] p-4 md:p-6 font-sans text-[#0F1B33]">
      <div className="max-w-6xl mx-auto space-y-5">

        {/* HEADER */}
        <h1 className="text-2xl font-bold">
          Dashboard Analytics
        </h1>

        {/* KPI CARDS */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card icon={<Boxes size={18} />} title="Products" value={data.totalProducts} tone="indigo" />
          <Card icon={<ShoppingCart size={18} />} title="Categories" value={data.totalCategories} tone="neutral" />
          <Card icon={<Receipt size={18} />} title="Today sales" value={`Rs ${data.todaySales}`} tone="green" />
          <Card icon={<AlertTriangle size={18} />} title="Low stock" value={lowStock.length} tone="red" />
        </div>

        {/* SECOND ROW */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card icon={<Receipt size={18} />} title="Total revenue" value={`Rs ${data.totalRevenue ?? 0}`} tone="green" />
          <Card icon={<ShoppingCart size={18} />} title="Today orders" value={data.todayOrders ?? 0} tone="indigo" />
          <Card icon={<AlertTriangle size={18} />} title="Out of stock" value={data.outOfStockItems ?? 0} tone="red" />
        </div>

        {/* CHART */}
        <div className="bg-white p-4 md:p-5 rounded-2xl shadow-sm border border-black/5">
          <h2 className="text-[11px] font-semibold tracking-widest text-[#64719A] uppercase mb-4">
            Sales trend (weekly)
          </h2>

          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={trend}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(20,24,28,0.06)" />
              <XAxis dataKey="day" stroke="rgba(20,24,28,0.35)" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
              <YAxis stroke="rgba(20,24,28,0.35)" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid rgba(20,24,28,0.08)",
                  boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
                  fontSize: 13,
                }}
              />
              <Line
                type="monotone"
                dataKey="sales"
                stroke="#2F5BE8"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "#2F5BE8" }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* PRODUCT-WISE SALES */}
        <div className="bg-white p-4 md:p-5 rounded-2xl shadow-sm border border-black/5">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 mb-4">
            <div>
              <h2 className="text-[11px] font-semibold tracking-widest text-[#64719A] uppercase">
                Product-wise sales
              </h2>
              {!productsLoading && topProducts.length > 0 && (
                <p className="text-xs text-[#64719A] mt-1">
                  {topProducts.length} products | {totalQty} items | Rs{" "}
                  {totalRevenue.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label className="text-xs font-semibold text-gray-600 block mb-1">
                  From date
                </label>
                <input
                  type="date"
                  value={productFrom}
                  onChange={(e) => setProductFrom(e.target.value)}
                  className="border border-gray-300 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#2F5BE8]/30 focus:border-[#2F5BE8] transition"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 block mb-1">
                  To date
                </label>
                <input
                  type="date"
                  value={productTo}
                  onChange={(e) => setProductTo(e.target.value)}
                  className="border border-gray-300 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#2F5BE8]/30 focus:border-[#2F5BE8] transition"
                />
              </div>
              <button
                onClick={applyProductFilter}
                disabled={productsLoading}
                className="bg-[#2F5BE8] hover:bg-[#2447C7] text-white px-4 py-2 rounded-xl font-medium text-sm transition disabled:opacity-50"
              >
                Apply
              </button>
              <button
                onClick={resetProductFilter}
                disabled={productsLoading}
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-xl font-medium text-sm transition disabled:opacity-50"
              >
                Reset
              </button>
            </div>
          </div>

          {productsLoading ? (
            <div className="space-y-2 py-2">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-9 rounded-lg bg-black/5 animate-pulse" />
              ))}
            </div>
          ) : topProducts.length === 0 ? (
            <div className="py-8 text-center text-[#8A97B8] text-sm">
              {productFrom || productTo
                ? "No sales data for this date range"
                : "No sales data yet"}
            </div>
          ) : (
            <div className="max-h-96 overflow-y-auto divide-y divide-dashed divide-black/10">
              {topProducts.map((p, i) => (
                <div key={p.id || i} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 h-6 flex items-center justify-center rounded-full bg-[#EDF2FF] text-[11px] font-mono font-semibold text-[#55628A] shrink-0">
                      {i + 1}
                    </span>
                    <span className="text-[14px] truncate">{p.name}</span>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <span className="font-mono text-[13px] text-[#64719A]">
                      {p.quantity} sold
                    </span>
                    <span className="font-mono font-semibold text-[13px] text-[#2F5BE8]">
                      Rs{" "}
                      {Number(p.revenue).toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* LOW STOCK */}
        <div className="bg-white p-4 md:p-5 rounded-2xl shadow-sm border border-black/5">
          <h2 className="text-[11px] font-semibold tracking-widest text-red-600 uppercase mb-2 flex items-center gap-1.5">
            <AlertTriangle size={13} />
            Low stock products
          </h2>

          {lowStock.length === 0 ? (
            <div className="py-8 text-center text-[#8A97B8] text-sm">
              Nothing running low right now
            </div>
          ) : (
            <div className="divide-y divide-dashed divide-black/10">
              {lowStock.map((p) => (
                <div key={p.id} className="flex justify-between items-center py-2.5">
                  <span className="text-[14px]">{p.Name}</span>
                  <span className="text-red-600 font-mono font-semibold text-[13px]">
                    {p.StockQty} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

/* ================= CARD ================= */
const TONES: Record<string, { bg: string; text: string }> = {
  neutral: { bg: "bg-black/5", text: "text-[#47547A]" },
  green: { bg: "bg-[#2F5BE8]/10", text: "text-[#2F5BE8]" },
  red: { bg: "bg-red-50", text: "text-red-600" },
  indigo: { bg: "bg-[#3A5CEB]/10", text: "text-[#3A5CEB]" },
};

function Card({
  icon,
  title,
  value,
  tone = "neutral",
}: {
  icon: React.ReactNode;
  title: string;
  value: string | number;
  tone?: "neutral" | "green" | "red" | "indigo";
}) {
  const t = TONES[tone] ?? TONES.neutral;

  return (
    <div className="bg-white p-4 rounded-2xl shadow-sm border border-black/5">
      <div className={`w-8 h-8 flex items-center justify-center rounded-lg ${t.bg} ${t.text}`}>
        {icon}
      </div>

      <p className="text-[11px] font-semibold tracking-widest text-[#64719A] uppercase mt-3">
        {title}
      </p>

      <p className="text-2xl font-mono font-bold mt-1">
        {value}
      </p>
    </div>
  );
}
