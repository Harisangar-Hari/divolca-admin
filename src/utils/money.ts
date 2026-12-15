// Money text for the screens. Always 2 decimals, never a long float.
export const money = (value: unknown): string => {
    // Accept numbers, plain strings, and comma-formatted strings ("12,500.00").
    // Without stripping the comma, Number() gives NaN and the screen shows 0.00.
    const raw = typeof value === "string" ? value.replace(/,/g, "") : value;
    const n = Number(raw ?? 0);
    if (!Number.isFinite(n)) return "0.00";
    return n.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
};
