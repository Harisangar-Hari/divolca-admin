//src/api/purchaseApi.ts
import { api } from "./axios";

export interface Purchase {
    id: string;
    invoiceNumber: string;
    purchaseNumber?: string;
    purchaseDate: string;
    grandTotal: number;
    supplierId: string;
    status: number;
    balanceAmount: number;
    paidAmount: number;

    supplier: {
        id: string;
        name: string;
        phone: string;
        email?: string;
        address?: string;
    };

    itemsCount: number;

    // Product names + barcodes + SKUs for search
    items?: {
        productId: string;
        productName: string;
        productBarcode: string;
        productSku: string;
    }[];
}


// Status in DB stays 0 after payments. Derive it from the amounts.
// 3 = cancelled, 2 = fully paid, 1 = partial, 0 = pending
const getPurchaseStatus = (p: any): number => {
    if (Number(p.Status) === 3) return 3;

    const balance = Number(p.BalanceAmount ?? 0);
    const paid = Number(p.PaidAmount ?? 0);

    if (balance <= 0) return 2;
    if (paid > 0) return 1;
    return 0;
};

export const getPurchases = async (): Promise<Purchase[]> => {

    const res = await api.get("/purchases");

    return res.data.map((p: any) => ({
        id: p.Id,

        invoiceNumber: p.InvoiceNumber,

        purchaseDate: p.PurchaseDate,

        purchaseNumber: p.PurchaseNumber,

        grandTotal: Number(p.GrandTotal ?? 0),

        supplierId: p.SupplierId,
        status: getPurchaseStatus(p),

        balanceAmount: Number(p.BalanceAmount ?? 0),

        paidAmount: Number(p.PaidAmount ?? 0),


        supplier: p.Suppliers
            ? {
                id: p.Suppliers.Id,
                name: p.Suppliers.Name,
                phone: p.Suppliers.Phone,
                email: p.Suppliers.Email,
                address: p.Suppliers.Address
            }
            : null,


        // Product names + barcodes + SKUs for search
        items: (p.PurchaseItems || []).map((it: any) => ({
            productId: it.ProductId,
            productName: it.Products?.Name || "",
            productBarcode: it.Products?.Barcode || "",
            productSku: it.Products?.SKU || ""
        })),

        itemsCount: p._count?.PurchaseItems ?? 0
    }));

};

export const getPurchaseById = async (id: string) => {

    const res = await api.get(`/purchases/${id}`);

    const p = res.data;


    return {

        id: p.Id,

        invoiceNumber: p.InvoiceNumber,

        purchaseDate: p.PurchaseDate,

        supplierId: p.SupplierId ?? p.supplier?.Id,
        grandTotal: Number(p.GrandTotal ?? 0),

        paidAmount: Number(p.PaidAmount ?? 0),

        balanceAmount: Number(p.BalanceAmount ?? 0),

        status: getPurchaseStatus(p),

        supplier: p.supplier
            ? {
                id: p.supplier.Id,
                name: p.supplier.Name,
                phone: p.supplier.Phone,
                email: p.supplier.Email,
                address: p.supplier.Address
            }
            : null,



        items: (p.items ?? []).map((item: any) => ({

            productId: item.ProductId,

            productName: item.productName,

            quantity: item.Quantity,

            costPrice: Number(item.CostPrice ?? 0),

            lineTotal: Number(item.lineTotal ?? 0)

        }))

    };

};

export const cancelPurchase = async (id: string, reason?: string) => {
    const res = await api.delete(`/purchases/cancel/${id}`, {
        data: { reason },
    });
    return res.data;
};

// ✅ Cancel purchase by invoice number
export const cancelPurchaseByInvoice = async (invoiceNumber: string, reason?: string) => {
    const res = await api.delete(`/purchases/cancel/invoice/${invoiceNumber}`, {
        data: { reason },
    });
    return res.data;
};