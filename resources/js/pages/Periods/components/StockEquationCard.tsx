import { SpatialCard } from '@/components/ui/SpatialComponents';
import { CURRENCY_LABEL, formatMoney, formatQuantity } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { AlertTriangle, Boxes, CheckCircle2 } from 'lucide-react';
import type { StockEquationRowInput } from '../types';

interface StockEquationCardProps {
    rows: StockEquationRowInput[];
    mismatchWarningText: string;
    balancedText: string;
    stockValueLabel?: string;
}

/**
 * Shared stock-balance verification card used in both Rollover preview and historical Snapshots.
 */
export function StockEquationCard({
    rows,
    mismatchWarningText,
    balancedText,
    stockValueLabel = 'إجمالي قيمة المخزون الحالي (بسعر التكلفة)',
}: StockEquationCardProps) {
    const computedRows = rows.map((row) => {
        const left = row.openingQty + row.purchasedQty + row.custRetQty;
        const right = row.soldQty + row.wasteQty + row.suppRetQty + row.stockQty;
        const diff = Math.round((right - left) * 10000) / 10000;
        const isBalanced = Math.abs(diff) <= 0.0001;
        const hasCost = row.avgPurchaseCost !== null && row.avgPurchaseCost !== undefined;
        const balanceValue = hasCost
            ? Math.max(0, row.stockQty) * Number(row.avgPurchaseCost)
            : null;
        return { ...row, diff: isBalanced ? 0 : diff, isBalanced, balanceValue };
    });

    const totalStockValue = computedRows.reduce(
        (sum, row) => sum + (row.balanceValue ?? 0),
        0
    );
    const allBalanced = computedRows.every((r) => r.isBalanced);

    return (
        <SpatialCard
            title="معادلة التحقق من توازن المخزون"
            icon={
                allBalanced ? (
                    <CheckCircle2 className="w-5 h-5 text-success" />
                ) : (
                    <AlertTriangle className="w-5 h-5 text-warning" />
                )
            }
        >
            <div className="flex flex-col gap-4">
                {/* Total Stock Capital Banner */}
                <div className="p-4 sm:p-5 rounded-control bg-surface-subtle border legacy:border-2 border-borderSubtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-col gap-1">
                        <span className="text-xs font-bold text-muted-foreground flex items-center gap-1.5">
                            <Boxes className="w-4 h-4 text-primary shrink-0" />
                            <span>{stockValueLabel}</span>
                        </span>
                        <div className="flex items-baseline gap-2">
                            <span className="text-2xl sm:text-3xl font-black text-foreground font-number">
                                {formatMoney(totalStockValue)}
                            </span>
                            <span className="text-xs sm:text-sm font-bold text-muted-foreground">
                                {CURRENCY_LABEL}
                            </span>
                        </div>
                    </div>

                    <span className="inline-flex items-center px-3 py-1 rounded-badge bg-primary/10 border border-primary/25 text-primary text-xs font-black shrink-0 font-number w-fit">
                        {formatQuantity(computedRows.length)} صنف
                    </span>
                </div>

                {/* Equation Formula Legend */}
                <div className="p-3.5 rounded-control bg-surface-subtle border border-borderSubtle text-xs sm:text-sm font-black text-foreground flex items-center flex-wrap gap-2">
                    <span className="text-muted-foreground">مخزون البداية</span>
                    <span className="text-primary">+ المشتريات</span>
                    <span className="text-info">+ مرتجع العملاء</span>
                    <span className="text-base text-foreground px-1">=</span>
                    <span className="text-success">المباع</span>
                    <span className="text-destructive-text">+ التالف</span>
                    <span className="text-warning">+ مرتجع الموردين</span>
                    <span className="text-foreground">+ المخزون النهائي</span>
                </div>

                {/* Balance Status Banner */}
                {allBalanced ? (
                    <div className="p-3.5 rounded-control bg-success/12 border legacy:border-2 border-success/30 flex items-center gap-2.5 text-sm font-black text-success">
                        <CheckCircle2 className="w-5 h-5 shrink-0" />
                        <span>{balancedText}</span>
                    </div>
                ) : (
                    <div className="p-3.5 rounded-control bg-warning/12 border legacy:border-2 border-warning/35 flex items-center gap-2.5 text-sm font-black text-warning">
                        <AlertTriangle className="w-5 h-5 shrink-0" />
                        <span>{mismatchWarningText}</span>
                    </div>
                )}

                {computedRows.length === 0 ? (
                    <div className="py-10 text-center text-sm font-bold text-muted-foreground">
                        لا توجد أصناف مسجلة لعرض معادلة المخزون
                    </div>
                ) : (
                    <div className="overflow-x-auto rounded-control border border-borderSubtle">
                        <table className="w-full text-right border-collapse min-w-[980px]">
                            <thead>
                                <tr className="bg-surface-subtle border-b border-borderSubtle text-xs font-black text-muted-foreground">
                                    <th className="p-3.5">المنتج</th>
                                    <th className="p-3.5 whitespace-nowrap">مخزون البداية</th>
                                    <th className="p-3.5 text-primary whitespace-nowrap">
                                        المشتريات
                                    </th>
                                    <th className="p-3.5 text-info whitespace-nowrap">
                                        مرتجع عملاء
                                    </th>
                                    <th className="p-3.5 text-success whitespace-nowrap">المباع</th>
                                    <th className="p-3.5 text-destructive-text whitespace-nowrap">
                                        التالف
                                    </th>
                                    <th className="p-3.5 text-warning whitespace-nowrap">
                                        مرتجع موردين
                                    </th>
                                    <th className="p-3.5 whitespace-nowrap">المخزون النهائي</th>
                                    <th className="p-3.5 text-primary whitespace-nowrap">
                                        قيمة الرصيد
                                    </th>
                                    <th className="p-3.5 text-center whitespace-nowrap">الفرق</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-borderSubtle text-sm font-bold">
                                {computedRows.map((row) => (
                                    <tr
                                        key={row.id}
                                        className={cn(
                                            'transition-colors',
                                            !row.isBalanced
                                                ? 'bg-warning/10'
                                                : 'hover:bg-primary/[0.04]'
                                        )}
                                    >
                                        <td className="p-3.5 font-black text-foreground">
                                            {row.name}
                                        </td>
                                        <td className="p-3.5 text-muted-foreground font-number">
                                            {formatQuantity(row.openingQty)}
                                        </td>
                                        <td className="p-3.5 text-primary font-number">
                                            {formatQuantity(row.purchasedQty)}
                                        </td>
                                        <td className="p-3.5 text-info font-number">
                                            {formatQuantity(row.custRetQty)}
                                        </td>
                                        <td className="p-3.5 text-success font-number">
                                            {formatQuantity(row.soldQty)}
                                        </td>
                                        <td className="p-3.5 text-destructive-text font-number">
                                            {formatQuantity(row.wasteQty)}
                                        </td>
                                        <td className="p-3.5 text-warning font-number">
                                            {formatQuantity(row.suppRetQty)}
                                        </td>
                                        <td className="p-3.5 font-black text-foreground font-number">
                                            {formatQuantity(row.stockQty)}
                                        </td>
                                        <td className="p-3.5 font-black text-primary font-number whitespace-nowrap">
                                            {row.balanceValue !== null
                                                ? `${formatMoney(row.balanceValue)} ${CURRENCY_LABEL}`
                                                : '—'}
                                        </td>
                                        <td className="p-3.5 text-center whitespace-nowrap">
                                            {row.isBalanced ? (
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-badge bg-success/15 text-success border border-success/30 text-xs font-black">
                                                    مطابق
                                                </span>
                                            ) : (
                                                <span
                                                    className="inline-flex items-center px-2.5 py-0.5 rounded-badge bg-warning/15 text-warning border border-warning/35 text-xs font-black font-number"
                                                    dir="ltr"
                                                >
                                                    {row.diff > 0
                                                        ? `+${formatQuantity(row.diff)}`
                                                        : formatQuantity(row.diff)}
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr className="bg-surface-subtle border-t-2 border-borderSubtle text-sm font-black">
                                    <td colSpan={8} className="p-3.5 text-foreground">
                                        إجمالي قيمة المخزون (بسعر التكلفة)
                                    </td>
                                    <td className="p-3.5 text-primary font-number whitespace-nowrap">
                                        {formatMoney(totalStockValue)} {CURRENCY_LABEL}
                                    </td>
                                    <td />
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                )}
            </div>
        </SpatialCard>
    );
}
