import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx-js-style";
import { useNavigate } from "react-router-dom";
import { useToast } from "../../store/toastStore";
import {
    getCustomerAging,
    getOutstandingInvoices,
    exportCustomerAgingToPDF,
    exportOutstandingInvoicesToPDF,
    type AgingCustomer,
    type OutstandingInvoice,
} from "../../api/reportsApi";

type Tab = "summary" | "details";

const CUSTOMER_TYPES = [
    "ALL",
    "RETAIL",
    "WHOLESALE",
    "CORPORATE",
    "VIP",
    "GOVERNMENT",
    "EDUCATIONAL",
];

const BUCKETS = ["ALL", "0-30", "31-60", "61-90", "91-120", "121-150", ">=151"];

export default function CustomerReport() {
    const { showToast } = useToast();
    const navigate = useNavigate();

    const [tab, setTab] = useState<Tab>("summary");
    const [loading, setLoading] = useState(true);
    const [exportingPdf, setExportingPdf] = useState(false);

    // ---------------- Summary state ----------------
    const [customers, setCustomers] = useState<AgingCustomer[]>([]);
    const [summaryTotals, setSummaryTotals] = useState({
        days0to30: 0,
        days31to60: 0,
        days61to90: 0,
        days91to120: 0,
        days121to150: 0,
        days151plus: 0,
        TotalOutstanding: 0,
    });

    // ---------------- Details state ----------------
    const [invoices, setInvoices] = useState<OutstandingInvoice[]>([]);
    const [invoiceTotals, setInvoiceTotals] = useState({
        TotalAmount: 0,
        PaidAmount: 0,
        BalanceAmount: 0,
    });

    console.log("CustomerReport render", { customers, invoices, summaryTotals, invoiceTotals });
    // ---------------- Filters ----------------
    const [search, setSearch] = useState("");
    const [typeFilter, setTypeFilter] = useState("ALL");
    const [bucketFilter, setBucketFilter] = useState("ALL");
    const [routeFilter, setRouteFilter] = useState("ALL");

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const load = async () => {
        try {
            setLoading(true);
            const [aging, outstanding] = await Promise.all([
                getCustomerAging(),
                getOutstandingInvoices(),
            ]);
            setCustomers(aging.customers);
            setSummaryTotals(aging.totals);
            setInvoices(outstanding.rows);
            setInvoiceTotals(outstanding.totals);
        } catch {
            showToast("Failed to load customer report", "error");
        } finally {
            setLoading(false);
        }
    };

    const routeOptions = useMemo(() => {
        const set = new Set<string>();
        customers.forEach((c) => {
            if (c.CustomerRoute) set.add(c.CustomerRoute);
        });
        invoices.forEach((inv) => {
            if (inv.CustomerRoute) set.add(inv.CustomerRoute);
        });
        return Array.from(set).sort();
    }, [customers, invoices]);

    // ---------------- Summary derived ----------------
    const filteredCustomers = useMemo(() => {
        const q = search.toLowerCase().trim();
        return customers.filter((c) => {
            const matchesType =
                typeFilter === "ALL" || c.CustomerType === typeFilter;
            const matchesRoute =
                routeFilter === "ALL" || c.CustomerRoute === routeFilter;
            const matchesSearch =
                !q ||
                c.CustomerName.toLowerCase().includes(q) ||
                c.CustomerPhone.includes(q) ||
                (c.CustomerEmail || "").toLowerCase().includes(q) ||
                (c.CustomerAddress || "").toLowerCase().includes(q) ||
                (c.CustomerRoute || "").toLowerCase().includes(q);
            return matchesType && matchesRoute && matchesSearch;
        });
    }, [customers, search, typeFilter, routeFilter]);

    const filteredSummaryTotals = useMemo(() => {
        const t = {
            days0to30: 0,
            days31to60: 0,
            days61to90: 0,
            days91to120: 0,
            days121to150: 0,
            days151plus: 0,
            TotalOutstanding: 0,
        };
        filteredCustomers.forEach((c) => {
            t.days0to30 += c.days0to30;
            t.days31to60 += c.days31to60;
            t.days61to90 += c.days61to90;
            t.days91to120 += c.days91to120;
            t.days121to150 += c.days121to150;
            t.days151plus += c.days151plus;
            t.TotalOutstanding += c.TotalOutstanding;
        });
        return t;
    }, [filteredCustomers]);

    // ---------------- Details derived ----------------
    const filteredInvoices = useMemo(() => {
        const q = search.toLowerCase().trim();
        const filtered = invoices.filter((inv) => {
            const matchesSearch =
                !q ||
                inv.InvoiceNumber.toLowerCase().includes(q) ||
                inv.CustomerName.toLowerCase().includes(q) ||
                inv.CustomerPhone.includes(q) ||
                (inv.CustomerAddress || "").toLowerCase().includes(q) ||
                (inv.CustomerRoute || "").toLowerCase().includes(q);
            const matchesBucket =
                bucketFilter === "ALL" || inv.Bucket === bucketFilter;
            const matchesRoute =
                routeFilter === "ALL" || inv.CustomerRoute === routeFilter;
            return matchesSearch && matchesBucket && matchesRoute;
        });

        // ✅ Group by customer → then invoice date ascending within each customer
        return filtered.sort((a, b) => {
            const nameCompare = a.CustomerName.localeCompare(b.CustomerName);
            if (nameCompare !== 0) return nameCompare;
            // Within the same customer, oldest invoice first
            return (
                new Date(a.InvoiceDate).getTime() -
                new Date(b.InvoiceDate).getTime()
            );
        });
    }, [invoices, search, bucketFilter, routeFilter]);

    const filteredInvoiceTotals = useMemo(() => {
        const t = { TotalAmount: 0, PaidAmount: 0, BalanceAmount: 0 };
        filteredInvoices.forEach((r) => {
            t.TotalAmount += r.TotalAmount;
            t.PaidAmount += r.PaidAmount;
            t.BalanceAmount += r.BalanceAmount;
        });
        return t;
    }, [filteredInvoices]);

    // ---------------- Excel exports ----------------
    const exportSummary = () => {
        try {
            const rows = filteredCustomers.map((c) => ({
                Customer: c.CustomerName,
                Phone: c.CustomerPhone,
                Address: c.CustomerAddress,
                Route: c.CustomerRoute,
                Type: c.CustomerType,
                "0-30": c.days0to30,
                "31-60": c.days31to60,
                "61-90": c.days61to90,
                "91-120": c.days91to120,
                "121-150": c.days121to150,
                ">=151": c.days151plus,
                Total: c.TotalOutstanding,
                Invoices: c.InvoiceCount,
            }));

            rows.push({
                Customer: "TOTAL",
                Phone: "",
                Address: "",
                Route: "",
                Type: "",
                "0-30": filteredSummaryTotals.days0to30,
                "31-60": filteredSummaryTotals.days31to60,
                "61-90": filteredSummaryTotals.days61to90,
                "91-120": filteredSummaryTotals.days91to120,
                "121-150": filteredSummaryTotals.days121to150,
                ">=151": filteredSummaryTotals.days151plus,
                Total: filteredSummaryTotals.TotalOutstanding,
                Invoices: 0,
            });

            const ws = XLSX.utils.json_to_sheet(rows);
            ws["!cols"] = [
                { wch: 28 }, { wch: 15 }, { wch: 35 }, { wch: 15 }, { wch: 15 },
                { wch: 12 }, { wch: 12 }, { wch: 12 },
                { wch: 12 }, { wch: 12 }, { wch: 12 },
                { wch: 14 }, { wch: 10 },
            ];

            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Aging Summary");

            XLSX.writeFile(
                wb,
                `Customer_Aging_Summary_${new Date().toISOString().split("T")[0]}.xlsx`
            );
            showToast("Exported successfully!", "success");
        } catch {
            showToast("Failed to export", "error");
        }
    };

    const exportDetails = () => {
        try {
            // Group invoices by customer
            const groups = new Map<string, typeof filteredInvoices>();
            filteredInvoices.forEach((inv) => {
                const key = inv.CustomerName || "Walk-in";
                if (!groups.has(key)) groups.set(key, []);
                groups.get(key)!.push(inv);
            });

            const rows: any[] = [];
            // Track which rows need special styling
            const styleMap: { [rowIndex: number]: any } = {};

            let grandTotalAmount = 0;
            let grandTotalPending = 0;

            // ── Styles ──────────────────────────────────────────────
            const headingStyle = {
                font: { bold: true, sz: 11, color: { rgb: "FFFFFF" } },
                fill: { fgColor: { rgb: "0B6E4F" } }, // green header
                alignment: { horizontal: "left", vertical: "center" },
                border: {
                    top: { style: "thin", color: { rgb: "000000" } },
                    bottom: { style: "thin", color: { rgb: "000000" } },
                },
            };

            const subtotalLabelStyle = {
                font: { bold: true, color: { rgb: "000000" } },
                fill: { fgColor: { rgb: "FFF8E1" } }, // soft amber
                alignment: { horizontal: "left" },
            };

            const subtotalValueStyle = {
                font: { bold: true, color: { rgb: "C00000" } }, // ✅ RED
                fill: { fgColor: { rgb: "FFF8E1" } },
                alignment: { horizontal: "right" },
                numFmt: "#,##0.00",
            };

            const grandLabelStyle = {
                font: { bold: true, sz: 12, color: { rgb: "FFFFFF" } },
                fill: { fgColor: { rgb: "14181C" } },
                alignment: { horizontal: "left", vertical: "center" },
            };

            const grandValueStyle = {
                font: { bold: true, sz: 12, color: { rgb: "FFD700" } }, // gold on dark
                fill: { fgColor: { rgb: "14181C" } },
                alignment: { horizontal: "right" },
                numFmt: "#,##0.00",
            };

            // ── Build rows ───────────────────────────────────────────
            groups.forEach((invoices, customerName) => {
                let customerAmount = 0;
                let customerPending = 0;

                // Customer heading row
                const headingIndex = rows.length;
                rows.push({
                    Customer: customerName,
                    Phone: invoices[0]?.CustomerPhone || "",
                    Address: invoices[0]?.CustomerAddress || "",
                    Route: invoices[0]?.CustomerRoute || "",
                    Date: "",
                    Type: "",
                    "Invoice No": "",
                    Amount: "",
                    "Pending Amount": "",
                    Days: "",
                    Bucket: "",
                });
                styleMap[headingIndex] = { type: "heading" };

                // Invoices
                invoices.forEach((r) => {
                    customerAmount += r.TotalAmount;
                    customerPending += r.BalanceAmount;

                    rows.push({
                        Customer: "",
                        Phone: "",
                        Address: "",
                        Route: "",
                        Date: new Date(r.InvoiceDate).toLocaleDateString("en-GB"),
                        Type: r.PaymentMode.toUpperCase(),
                        "Invoice No": r.InvoiceNumber,
                        Amount: r.TotalAmount,
                        "Pending Amount": r.BalanceAmount,
                        Days: r.AgeDays,
                        Bucket: r.Bucket,
                    });
                });

                // ✅ Customer subtotal row
                const subtotalIndex = rows.length;
                rows.push({
                    Customer: `${customerName} TOTAL`,
                    Phone: "",
                    Address: "",
                    Route: "",
                    Date: "",
                    Type: "",
                    "Invoice No": `${invoices.length} invoice${invoices.length === 1 ? "" : "s"
                        }`,
                    Amount: Number(customerAmount.toFixed(2)),
                    "Pending Amount": Number(customerPending.toFixed(2)),
                    Days: "",
                    Bucket: "",
                });
                styleMap[subtotalIndex] = { type: "subtotal" };

                // ✅ Blank spacer row after each customer total
                rows.push({
                    Customer: "",
                    Phone: "",
                    Address: "",
                    Route: "",
                    Date: "",
                    Type: "",
                    "Invoice No": "",
                    Amount: "",
                    "Pending Amount": "",
                    Days: "",
                    Bucket: "",
                });

                grandTotalAmount += customerAmount;
                grandTotalPending += customerPending;
            });

            // Remove trailing spacer before grand total
            if (
                rows.length > 0 &&
                rows[rows.length - 1].Customer === "" &&
                rows[rows.length - 1]["Invoice No"] === ""
            ) {
                rows.pop();
            }

            // Grand total row
            const grandIndex = rows.length;
            rows.push({
                Customer: "GRAND TOTAL",
                Phone: "",
                Address: "",
                Route: "",
                Date: "",
                Type: "",
                "Invoice No": `${filteredInvoices.length} invoices`,
                Amount: Number(grandTotalAmount.toFixed(2)),
                "Pending Amount": Number(grandTotalPending.toFixed(2)),
                Days: "",
                Bucket: "",
            });
            styleMap[grandIndex] = { type: "grand" };

            // ── Create worksheet ─────────────────────────────────────
            const ws = XLSX.utils.json_to_sheet(rows);

            // Column widths
            ws["!cols"] = [
                { wch: 32 }, // Customer
                { wch: 15 }, // Route
                { wch: 15 }, // Phone
                { wch: 35 }, // Address
                { wch: 12 }, // Date
                { wch: 12 }, // Type
                { wch: 20 }, // Invoice No
                { wch: 14 }, // Amount
                { wch: 16 }, // Pending
                { wch: 8 },  // Days
                { wch: 10 }, // Bucket
            ];

            // ── Apply styles ─────────────────────────────────────────
            Object.keys(ws).forEach((cellKey) => {
                if (cellKey.startsWith("!")) return;

                const rowNum = Number(cellKey.replace(/[A-Z]+/g, ""));
                const colLetter = cellKey.replace(/[0-9]+/g, "");
                const rowDataIndex = rowNum - 2;
                const styleType = styleMap[rowDataIndex];
                if (!styleType) return;

                // Determine cell's column key
                const header = [
                    "Customer", "Route", "Phone", "Address", "Date", "Type",
                    "Invoice No", "Amount", "Pending Amount",
                    "Days", "Bucket",
                ];
                const colIndex = colLetter.charCodeAt(0) - 65;
                const colName = header[colIndex];

                const isNumberCell =
                    colName === "Amount" || colName === "Pending Amount";

                if (styleType.type === "heading") {
                    ws[cellKey].s = headingStyle;
                } else if (styleType.type === "subtotal") {
                    ws[cellKey].s = isNumberCell
                        ? subtotalValueStyle
                        : subtotalLabelStyle;
                } else if (styleType.type === "grand") {
                    ws[cellKey].s = isNumberCell
                        ? grandValueStyle
                        : grandLabelStyle;
                }
            });

            // ── Write file ───────────────────────────────────────────
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Outstanding Invoices");

            XLSX.writeFile(
                wb,
                `Outstanding_Invoices_${new Date().toISOString().split("T")[0]
                }.xlsx`
            );
            showToast("Exported successfully!", "success");
        } catch (err) {
            console.error(err);
            showToast("Failed to export", "error");
        }
    };
    const exportPDF = async () => {
        try {
            setExportingPdf(true);
            if (tab === "summary") {
                await exportCustomerAgingToPDF({
                    search: search.trim() || undefined,
                    customerType: typeFilter === "ALL" ? undefined : typeFilter,
                    route: routeFilter === "ALL" ? undefined : routeFilter,
                });
            } else {
                await exportOutstandingInvoicesToPDF({
                    search: search.trim() || undefined,
                    bucket: bucketFilter === "ALL" ? undefined : bucketFilter,
                    route: routeFilter === "ALL" ? undefined : routeFilter,
                });
            }
            showToast("PDF exported successfully!", "success");
        } catch {
            showToast("Failed to export PDF", "error");
        } finally {
            setExportingPdf(false);
        }
    };

    const fmt = (n: number) =>
        n === 0
            ? "—"
            : n.toLocaleString(undefined, { maximumFractionDigits: 2 });

    const daysColor = (days: number) => {
        if (days <= 30) return "text-emerald-700 font-medium";
        if (days <= 60) return "text-lime-700 font-medium";
        if (days <= 90) return "text-amber-700 font-medium";
        if (days <= 120) return "text-orange-700 font-semibold";
        if (days <= 150) return "text-red-700 font-semibold";
        return "text-red-900 font-bold";
    };

    if (loading) {
        return (
            <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                    <div
                        key={i}
                        className="h-12 rounded-xl bg-black/5 animate-pulse"
                    />
                ))}
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* ============ SUMMARY CARDS ============ */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-white border border-black/5 rounded-2xl p-4 shadow-sm">
                    <p className="text-[11px] font-semibold tracking-widest text-[#64719A] uppercase">
                        {tab === "summary" ? "Customers" : "Invoices"}
                    </p>
                    <p className="text-2xl font-bold mt-1 font-mono">
                        {tab === "summary"
                            ? filteredCustomers.length
                            : filteredInvoices.length}
                    </p>
                </div>
                <div className="bg-red-50 border border-red-200 rounded-2xl p-4 shadow-sm">
                    <p className="text-[11px] font-semibold tracking-widest text-[#64719A] uppercase">
                        Total Outstanding
                    </p>
                    <p className="text-2xl font-bold mt-1 font-mono text-red-600">
                        Rs{" "}
                        {(tab === "summary"
                            ? filteredSummaryTotals.TotalOutstanding
                            : filteredInvoiceTotals.BalanceAmount
                        ).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 shadow-sm">
                    <p className="text-[11px] font-semibold tracking-widest text-[#64719A] uppercase">
                        Over 90 Days
                    </p>
                    <p className="text-2xl font-bold mt-1 font-mono text-amber-700">
                        Rs{" "}
                        {tab === "summary"
                            ? (
                                filteredSummaryTotals.days91to120 +
                                filteredSummaryTotals.days121to150 +
                                filteredSummaryTotals.days151plus
                            ).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                            : filteredInvoices
                                .filter((i) => i.AgeDays > 90)
                                .reduce((s, i) => s + i.BalanceAmount, 0)
                                .toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                </div>
                <div className="bg-gradient-to-br from-[#2F5BE8] via-[#3A63F5] to-[#5B7CFF] border border-white/15 rounded-2xl p-4 shadow-sm">
                    <p className="text-[11px] font-semibold tracking-widest text-white/70 uppercase">
                        Critical (≥151)
                    </p>
                    <p className="text-2xl font-bold mt-1 font-mono text-[#F87171]">
                        Rs{" "}
                        {tab === "summary"
                            ? filteredSummaryTotals.days151plus.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                            : filteredInvoices
                                .filter((i) => i.AgeDays > 150)
                                .reduce((s, i) => s + i.BalanceAmount, 0)
                                .toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                </div>
            </div>

            {/* ============ TABS ============ */}
            <div className="flex bg-white border border-black/5 rounded-xl p-1 w-fit shadow-sm">
                <button
                    onClick={() => setTab("summary")}
                    className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer transition ${tab === "summary"
                        ? "bg-[#2F5BE8] text-white"
                        : "text-[#55628A] hover:text-[#33405F]"
                        }`}
                >
                    Summary (Aging)
                </button>
                <button
                    onClick={() => setTab("details")}
                    className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer transition ${tab === "details"
                        ? "bg-[#2F5BE8] text-white"
                        : "text-[#55628A] hover:text-[#33405F]"
                        }`}
                >
                    Details (By Invoice)
                </button>
            </div>

            {/* ============ FILTERS ============ */}
            <div className="bg-white border border-black/5 rounded-2xl p-4 shadow-sm">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                        <label className="text-[11px] font-semibold text-[#55628A] uppercase tracking-widest block mb-1">
                            Search
                        </label>
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Customer, phone, invoice #…"
                            className="w-full border border-black/10 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#2F5BE8]/30 focus:border-[#2F5BE8] transition"
                        />
                    </div>

                                        {tab === "summary" ? (
                        <>
                        <div>
                            <label className="text-[11px] font-semibold text-[#55628A] uppercase tracking-widest block mb-1">
                                Customer Type
                            </label>
                            <select
                                value={typeFilter}
                                onChange={(e) => setTypeFilter(e.target.value)}
                                className="w-full border border-black/10 rounded-xl px-3 py-2 text-sm bg-white outline-none focus:ring-2 focus:ring-[#2F5BE8]/30 focus:border-[#2F5BE8] transition"
                            >
                                {CUSTOMER_TYPES.map((t) => (
                                    <option key={t} value={t}>
                                        {t}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="text-[11px] font-semibold text-[#55628A] uppercase tracking-widest block mb-1">
                                Route
                            </label>
                            <select
                                value={routeFilter}
                                onChange={(e) => setRouteFilter(e.target.value)}
                                className="w-full border border-black/10 rounded-xl px-3 py-2 text-sm bg-white outline-none focus:ring-2 focus:ring-[#2F5BE8]/30 focus:border-[#2F5BE8] transition"
                            >
                                <option value="ALL">ALL</option>
                                {routeOptions.map((r) => (
                                    <option key={r} value={r}>
                                        {r}
                                    </option>
                                ))}
                            </select>
                        </div>
                        </>
                    ) : (
                        <>
                            <div>
                                <label className="text-[11px] font-semibold text-[#55628A] uppercase tracking-widest block mb-1">
                                    Aging Bucket
                                </label>
                                <select
                                    value={bucketFilter}
                                    onChange={(e) =>
                                        setBucketFilter(e.target.value)
                                    }
                                    className="w-full border border-black/10 rounded-xl px-3 py-2 text-sm bg-white outline-none focus:ring-2 focus:ring-[#2F5BE8]/30 focus:border-[#2F5BE8] transition"
                                >
                                    {BUCKETS.map((b) => (
                                        <option key={b} value={b}>
                                            {b}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="text-[11px] font-semibold text-[#55628A] uppercase tracking-widest block mb-1">
                                    Route
                                </label>
                                <select
                                    value={routeFilter}
                                    onChange={(e) => setRouteFilter(e.target.value)}
                                    className="w-full border border-black/10 rounded-xl px-3 py-2 text-sm bg-white outline-none focus:ring-2 focus:ring-[#2F5BE8]/30 focus:border-[#2F5BE8] transition"
                                >
                                    <option value="ALL">ALL</option>
                                    {routeOptions.map((r) => (
                                        <option key={r} value={r}>
                                            {r}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </>
                    )}
                </div>

                <div className="flex gap-2 justify-end mt-3">
                    <button
                        onClick={() => {
                            setSearch("");
                            setTypeFilter("ALL");
                            setBucketFilter("ALL");
                            setRouteFilter("ALL");
                        }}
                        className="px-4 py-2 bg-[#EDF2FF] hover:bg-[#DCE6FF] text-[#33405F] rounded-xl font-medium text-[13px] transition"
                    >
                        Reset
                    </button>
                    <button
                        onClick={exportPDF}
                        disabled={exportingPdf}
                        className="px-4 py-2 bg-white hover:bg-[#EDF2FF] text-[#2F5BE8] border border-[#2F5BE8]/30 rounded-xl font-medium text-[13px] transition shadow-sm flex items-center gap-2 disabled:opacity-50"
                    >
                        <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                            />
                        </svg>
                        {exportingPdf ? "Preparing..." : "Export PDF"}
                    </button>
                    <button
                        onClick={tab === "summary" ? exportSummary : exportDetails}
                        className="px-4 py-2 bg-[#2F5BE8] hover:bg-[#2447C7] text-white rounded-xl font-medium text-[13px] transition shadow-sm flex items-center gap-2"
                    >
                        <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                            />
                        </svg>
                        Export Excel
                    </button>
                </div>
            </div>

            {/* ============ TAB 1: SUMMARY AGING ============ */}
            {tab === "summary" && (
                <div className="bg-white border border-black/5 rounded-2xl shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-[13px] min-w-[900px]">
                            <thead className="bg-gray-50 border-b border-black/5">
                                <tr>
                                    <th className="px-4 py-3 text-left font-semibold text-[11px] uppercase tracking-widest text-[#64719A]">
                                        Customer
                                    </th>
                                    <th className="px-3 py-3 text-left font-semibold text-[11px] uppercase tracking-widest text-[#64719A]">
                                        Route
                                    </th>
                                    <th className="px-3 py-3 text-right font-semibold text-[11px] uppercase tracking-widest text-emerald-700">
                                        0–30
                                    </th>
                                    <th className="px-3 py-3 text-right font-semibold text-[11px] uppercase tracking-widest text-lime-700">
                                        31–60
                                    </th>
                                    <th className="px-3 py-3 text-right font-semibold text-[11px] uppercase tracking-widest text-amber-700">
                                        61–90
                                    </th>
                                    <th className="px-3 py-3 text-right font-semibold text-[11px] uppercase tracking-widest text-orange-700">
                                        91–120
                                    </th>
                                    <th className="px-3 py-3 text-right font-semibold text-[11px] uppercase tracking-widest text-red-700">
                                        121–150
                                    </th>
                                    <th className="px-3 py-3 text-right font-semibold text-[11px] uppercase tracking-widest text-red-900">
                                        ≥151
                                    </th>
                                    <th className="px-4 py-3 text-right font-semibold text-[11px] uppercase tracking-widest text-[#47547A] border-l border-black/5">
                                        Total
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredCustomers.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={9}
                                            className="px-4 py-10 text-center text-[#8A97B8]"
                                        >
                                            No customers with outstanding balances
                                        </td>
                                    </tr>
                                ) : (
                                    filteredCustomers.map((c) => (
                                        <tr
                                            key={c.CustomerId}
                                            onClick={() =>
                                                navigate(
                                                    `/credit-customers/${c.CustomerId}`
                                                )
                                            }
                                            className={`border-b border-black/5 cursor-pointer hover:bg-[#F4F7FF] transition ${c.days151plus > 0
                                                ? "bg-red-50/30"
                                                : ""
                                                }`}
                                        >
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-8 h-8 rounded-full bg-[#EDF2FF] flex items-center justify-center text-[#3A5CEB] font-semibold text-xs shrink-0">
                                                        {c.CustomerName
                                                            .charAt(0)
                                                            .toUpperCase()}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="font-medium text-[13px] truncate">
                                                            {c.CustomerName}
                                                        </p>
                                                        <p className="text-[11px] font-mono text-[#64719A]">
                                                            {c.CustomerPhone}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-3 py-3 text-[12px] text-[#47547A] whitespace-nowrap">
                                                {c.CustomerRoute || "—"}
                                            </td>
                                            <td className={`px-3 py-3 text-right font-mono ${c.days0to30 > 0 ? "text-emerald-700 font-semibold" : "text-black/20"}`}>
                                                {fmt(c.days0to30)}
                                            </td>
                                            <td className={`px-3 py-3 text-right font-mono ${c.days31to60 > 0 ? "text-lime-700 font-semibold" : "text-black/20"}`}>
                                                {fmt(c.days31to60)}
                                            </td>
                                            <td className={`px-3 py-3 text-right font-mono ${c.days61to90 > 0 ? "text-amber-700 font-semibold" : "text-black/20"}`}>
                                                {fmt(c.days61to90)}
                                            </td>
                                            <td className={`px-3 py-3 text-right font-mono ${c.days91to120 > 0 ? "text-orange-700 font-semibold" : "text-black/20"}`}>
                                                {fmt(c.days91to120)}
                                            </td>
                                            <td className={`px-3 py-3 text-right font-mono ${c.days121to150 > 0 ? "text-red-700 font-semibold" : "text-black/20"}`}>
                                                {fmt(c.days121to150)}
                                            </td>
                                            <td className={`px-3 py-3 text-right font-mono ${c.days151plus > 0 ? "text-red-900 font-bold" : "text-black/20"}`}>
                                                {fmt(c.days151plus)}
                                            </td>
                                            <td className="px-4 py-3 text-right font-mono font-bold text-black border-l border-black/5">
                                                Rs {c.TotalOutstanding.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                            {filteredCustomers.length > 0 && (
                                <tfoot className="bg-gray-100 border-t-2 border-black/10">
                                    <tr>
                                        <td className="px-4 py-3 font-bold text-[12px] uppercase tracking-wider text-[#47547A]">
                                            Grand Total
                                        </td>
                                        <td></td>
                                        <td className="px-3 py-3 text-right font-mono font-bold text-emerald-800">
                                            {filteredSummaryTotals.days0to30.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                        <td className="px-3 py-3 text-right font-mono font-bold text-lime-800">
                                            {filteredSummaryTotals.days31to60.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                        <td className="px-3 py-3 text-right font-mono font-bold text-amber-800">
                                            {filteredSummaryTotals.days61to90.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                        <td className="px-3 py-3 text-right font-mono font-bold text-orange-800">
                                            {filteredSummaryTotals.days91to120.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                        <td className="px-3 py-3 text-right font-mono font-bold text-red-800">
                                            {filteredSummaryTotals.days121to150.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                        <td className="px-3 py-3 text-right font-mono font-bold text-red-900">
                                            {filteredSummaryTotals.days151plus.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                        <td className="px-4 py-3 text-right font-mono font-bold text-black border-l border-black/10">
                                            Rs {filteredSummaryTotals.TotalOutstanding.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                    </tr>
                                </tfoot>
                            )}
                        </table>
                    </div>
                </div>
            )}

            {/* ============ TAB 2: DETAILS BY INVOICE ============ */}
            {tab === "details" && (
                <div className="bg-white border border-black/5 rounded-2xl shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-[13px] min-w-[1000px]">
                            <thead className="bg-gray-50 border-b border-black/5">
                                <tr>
                                    <th className="px-4 py-3 text-left font-semibold text-[11px] uppercase tracking-widest text-[#64719A]">
                                        Customer
                                    </th>
                                    <th className="px-3 py-3 text-left font-semibold text-[11px] uppercase tracking-widest text-[#64719A]">
                                        Route
                                    </th>
                                    <th className="px-3 py-3 text-left font-semibold text-[11px] uppercase tracking-widest text-[#64719A]">
                                        Date
                                    </th>
                                    <th className="px-3 py-3 text-center font-semibold text-[11px] uppercase tracking-widest text-[#64719A]">
                                        Type
                                    </th>
                                    <th className="px-3 py-3 text-left font-semibold text-[11px] uppercase tracking-widest text-[#64719A]">
                                        Invoice No
                                    </th>
                                    <th className="px-3 py-3 text-right font-semibold text-[11px] uppercase tracking-widest text-[#64719A]">
                                        Amount
                                    </th>
                                    <th className="px-3 py-3 text-right font-semibold text-[11px] uppercase tracking-widest text-[#64719A]">
                                        Pending
                                    </th>
                                    <th className="px-3 py-3 text-center font-semibold text-[11px] uppercase tracking-widest text-[#64719A]">
                                        Days
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredInvoices.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={8}
                                            className="px-4 py-10 text-center text-[#8A97B8]"
                                        >
                                            No outstanding invoices found
                                        </td>
                                    </tr>
                                ) : (
                                    filteredInvoices.map((r) => (
                                        <tr
                                            key={r.SaleId}
                                            onClick={() =>
                                                navigate(`/sales/${r.SaleId}`)
                                            }
                                            className="border-b border-black/5 cursor-pointer hover:bg-[#F4F7FF] transition"
                                        >
                                            <td className="px-4 py-3">
                                                <p className="font-medium text-[13px] truncate">
                                                    {r.CustomerName}
                                                </p>
                                                {r.CustomerPhone && (
                                                    <p className="text-[11px] font-mono text-[#64719A]">
                                                        {r.CustomerPhone}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-3 py-3 text-[12px] text-[#47547A] whitespace-nowrap">
                                                {r.CustomerRoute || "—"}
                                            </td>
                                            <td className="px-3 py-3 text-[12px] text-[#47547A] whitespace-nowrap">
                                                {new Date(
                                                    r.InvoiceDate
                                                ).toLocaleDateString("en-GB", {
                                                    day: "2-digit",
                                                    month: "short",
                                                    year: "numeric",
                                                })}
                                            </td>
                                            <td className="px-3 py-3 text-center">
                                                <span
                                                    className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${r.PaymentMode === "cash"
                                                        ? "bg-emerald-100 text-emerald-700"
                                                        : r.PaymentMode === "card"
                                                            ? "bg-blue-100 text-blue-700"
                                                            : "bg-purple-100 text-purple-700"
                                                        }`}
                                                >
                                                    {r.PaymentMode}
                                                </span>
                                            </td>
                                            <td className="px-3 py-3 font-mono text-[12px] text-[#3A5CEB] font-medium whitespace-nowrap">
                                                {r.InvoiceNumber}
                                            </td>
                                            <td className="px-3 py-3 text-right font-mono text-[#33405F]">
                                                Rs {r.TotalAmount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </td>
                                            <td className="px-3 py-3 text-right font-mono font-semibold text-red-600">
                                                Rs {r.BalanceAmount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </td>
                                            <td
                                                className={`px-3 py-3 text-center font-mono ${daysColor(
                                                    r.AgeDays
                                                )}`}
                                            >
                                                {r.AgeDays}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                            {filteredInvoices.length > 0 && (
                                <tfoot className="bg-gray-100 border-t-2 border-black/10">
                                    <tr>
                                        <td
                                            colSpan={5}
                                            className="px-4 py-3 font-bold text-[12px] uppercase tracking-wider text-[#47547A]"
                                        >
                                            Grand Total ({filteredInvoices.length} invoices)
                                        </td>
                                        <td className="px-3 py-3 text-right font-mono font-bold text-[#33405F]">
                                            Rs{" "}
                                            {filteredInvoiceTotals.TotalAmount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                        <td className="px-3 py-3 text-right font-mono font-bold text-red-800">
                                            Rs{" "}
                                            {filteredInvoiceTotals.BalanceAmount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                        <td></td>
                                    </tr>
                                </tfoot>
                            )}
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}