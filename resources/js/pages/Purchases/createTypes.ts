export interface Supplier {
    id: number;
    name: string;
    phone: string;
}

export interface Category {
    id: number;
    name: string;
    unit: string;
}

export interface Product {
    id: number;
    name: string;
    stock: string;
    category?: Category | null;
    qrcode?: string | null;
}

export interface PaymentMethod {
    id: number;
    name: string;
}

export interface CartItem {
    product_id: number;
    product_name: string;
    category_name: string;
    unit: string;
    quantity: string;
    unit_cost: string;
    line_total: number;
}

export interface PaymentEntry {
    payment_method_id: string;
    method_name: string;
    amount: string;
}

export function toAsciiDigits(str: string | number | null | undefined): string {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
        .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
        .trim();
}
