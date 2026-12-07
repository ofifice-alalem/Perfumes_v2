import React, { useState } from 'react';
import { Package, CalendarDays, Layers, Check } from 'lucide-react';
import { FilterDrawer } from '@/components/ui/FilterDrawer';
import { DateFilterInput } from '@/components/ui/DateFilterInput';
import { ModernSelect } from '@/components/ui/SpatialComponents';
import { formatQuantity, formatQuantityUnitLabel } from '@/lib/formatters';
import { cn } from '@/lib/utils';

export interface MovementCategory {
    id: number;
    name: string;
    unit: string;
}

export interface MovementProductOption {
    id: number;
    name: string;
    stock: string | number;
    category: MovementCategory;
    qrcode?: string | null;
}

export const MOVEMENT_TYPE_OPTIONS = [
    { value: '', label: 'جميع الحركات' },
    { value: 'purchase', label: 'مشتريات' },
    { value: 'sale', label: 'مبيعات' },
    { value: 'return_in', label: 'مرتجعات عملاء' },
    { value: 'return_out', label: 'مرتجعات موردين' },
    { value: 'waste', label: 'تالف' },
] as const;

interface ProductMovementFilterDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    activeCount: number;
    products: MovementProductOption[];
    productId: string;
    setProductId: (v: string) => void;
    type: string;
    setType: (v: string) => void;
    dateFrom: string;
    setDateFrom: (v: string) => void;
    dateTo: string;
    setDateTo: (v: string) => void;
    onSearch: () => void;
    onReset: () => void;
}

export function ProductMovementFilterDrawer({
    isOpen,
    onClose,
    activeCount,
    products,
    productId,
    setProductId,
    type,
    setType,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    onSearch,
    onReset,
}: ProductMovementFilterDrawerProps) {
    const [showProductWarning, setShowProductWarning] = useState(false);

    const cardCls =
        'p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 modern:bg-surface-subtle modern:border modern:border-borderSubtle flex flex-col gap-3.5 text-start';

    const headerCls =
        'text-base font-black flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3';

    const formatProductLabel = (p: MovementProductOption) => {
        const unitLabel = formatQuantityUnitLabel(p.stock, p.category?.unit);
        return `${p.name} (${formatQuantity(p.stock)}${unitLabel ? ` ${unitLabel}` : ''})`;
    };

    const selectedProduct = products.find((p) => String(p.id) === productId);
    const selectedProductLabel = selectedProduct ? formatProductLabel(selectedProduct) : '';

    return (
        <FilterDrawer
            title="خيارات تصفية حركة المنتج"
            subtitle="حدد الصنف، نوع الحركة، والفترة الزمنية بدقة"
            isOpen={isOpen}
            activeCount={activeCount}
            onClose={() => {
                setShowProductWarning(false);
                onClose();
            }}
            applyFilter={() => {
                if (!productId) {
                    setShowProductWarning(true);
                    return;
                }
                setShowProductWarning(false);
                onSearch();
                onClose();
            }}
            resetFilter={() => {
                setShowProductWarning(false);
                onReset();
                onClose();
            }}
            hasFilter={activeCount > 0}
        >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* اختيار الصنف ونوع الحركة */}
                <div className={cardCls}>
                    <h4 className={headerCls}>
                        <span className="w-7 h-7 rounded-control bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/25">
                            <Package className="w-4 h-4" />
                        </span>
                        <span className="text-foreground">الصنف ونوع الحركة</span>
                    </h4>

                    <ModernSelect
                        compact
                        label="الصنف المطلوب *"
                        placeholder="اختر الصنف أو امسح الباركود..."
                        options={products.map((p) => ({
                            label: formatProductLabel(p),
                            searchKey: p.qrcode ?? undefined,
                        }))}
                        defaultValue={selectedProductLabel}
                        onSelect={(val) => {
                            const found = products.find((pr) => formatProductLabel(pr) === val);
                            setProductId(found ? String(found.id) : '');
                            if (found) setShowProductWarning(false);
                        }}
                    />

                    {showProductWarning && !productId && (
                        <p className="text-xs font-black text-destructive">
                            يرجى اختيار الصنف أولاً لعرض سجل حركاته.
                        </p>
                    )}

                    <div className="flex flex-col gap-1.5">
                        <span className="text-sm font-bold text-foreground flex items-center gap-1.5">
                            <Layers className="w-3.5 h-3.5 text-muted-foreground" />
                            <span>نوع الحركة</span>
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {MOVEMENT_TYPE_OPTIONS.map((t) => {
                                const active = type === t.value;
                                return (
                                    <button
                                        key={t.value || 'all'}
                                        type="button"
                                        onClick={() => setType(t.value)}
                                        className={cn(
                                            'h-11 px-2.5 rounded-control font-black text-xs sm:text-sm border transition-all cursor-pointer flex items-center justify-center gap-1.5',
                                            active
                                                ? 'bg-primary border-primary text-primary-foreground shadow-sm'
                                                : 'bg-card border-borderSubtle text-foreground hover:border-primary/40 hover:bg-primary/5'
                                        )}
                                    >
                                        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                                        <span>{t.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* نطاق التواريخ */}
                <div className={cardCls}>
                    <h4 className={headerCls}>
                        <span className="w-7 h-7 rounded-control bg-warning/15 text-warning flex items-center justify-center shrink-0 border border-warning/25">
                            <CalendarDays className="w-4 h-4" />
                        </span>
                        <span className="text-foreground">نطاق التواريخ</span>
                    </h4>

                    <div className="flex flex-col gap-3.5">
                        <DateFilterInput
                            compact
                            label="من تاريخ"
                            value={dateFrom}
                            onChange={setDateFrom}
                        />
                        <DateFilterInput
                            compact
                            label="إلى تاريخ"
                            value={dateTo}
                            onChange={setDateTo}
                        />
                    </div>
                </div>
            </div>
        </FilterDrawer>
    );
}
