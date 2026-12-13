export interface PeriodSummary {
    id: number;
    name: string;
    status: 'open' | 'closed';
    started_at: string;
    closed_at: string | null;
    created_by: number;
    created_by_name?: string;
    snapshot: { id: number } | null;
}

export interface PaginatedData<T> {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    links: { url: string | null; label: string; active: boolean }[];
}

export interface StockEquationRowInput {
    id: number;
    name: string;
    openingQty: number;
    purchasedQty: number;
    custRetQty: number;
    soldQty: number;
    wasteQty: number;
    suppRetQty: number;
    stockQty: number;
    avgPurchaseCost?: number | null;
}

export interface DailyProfitRow {
    id?: number;
    date: string;
    sales: number;
    returns: number;
    net_sales: number;
    profit: number;
}

export interface MonthlyProfitGroup {
    month: string;
    sales?: number;
    returns?: number;
    net_sales: number;
    profit: number;
    days: DailyProfitRow[];
}

export interface ProductProfitItem {
    id: number;
    product_id?: number;
    name: string;
    product_name?: string;
    category?: string;
    category_name?: string;
    unit: string;
    stock: number;
    total_purchased: number | null;
    total_sold: number | null;
    total_wasted: number | null;
    total_return_in: number | null;
    avg_return_in_price: number | null;
    total_return_out: number | null;
    avg_return_out_price: number | null;
    net_sale_qty: number | null;
    avg_purchase_cost: number | null;
    last_purchase_cost?: number | null;
    avg_sale_price: number | null;
    profit: number | null;
}
