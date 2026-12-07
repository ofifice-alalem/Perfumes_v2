import React from 'react';
import {
    Layers,
    Search,
    CalendarDays,
    SlidersHorizontal,
    Check,
    AlertTriangle,
    ShoppingBag,
    Trash2,
} from 'lucide-react';
import { FilterDrawer } from '@/components/ui/FilterDrawer';
import { DateFilterInput } from '@/components/ui/DateFilterInput';
import { ModernSelect, ModernMultiSelect } from '@/components/ui/SpatialComponents';
import { cn } from '@/lib/utils';

export interface CategoryOption {
    id: number;
    name: string;
}

export interface PriceTierOption {
    id: number;
    name: string;
}

export interface ProductOption {
    id: number;
    name: string;
    stock: number;
    category_id: number;
}

interface StockStatusFilterDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    activeCount: number;
    categoryId: string;
    setCategoryId: (val: string) => void;
    priceTierId: string;
    setPriceTierId: (val: string) => void;
    lowStockOnly: boolean;
    setLowStockOnly: (val: boolean) => void;
    showSold: boolean;
    setShowSold: (val: boolean) => void;
    showWasted: boolean;
    setShowWasted: (val: boolean) => void;
    dateFrom: string;
    setDateFrom: (val: string) => void;
    dateTo: string;
    setDateTo: (val: string) => void;
    multiSearch: string[];
    setMultiSearch: (val: string[]) => void;
    categories: CategoryOption[];
    priceTiers: PriceTierOption[];
    products: ProductOption[];
    onApply: () => void;
    onReset: () => void;
}

export function StockStatusFilterDrawer({
    isOpen,
    onClose,
    activeCount,
    categoryId,
    setCategoryId,
    priceTierId,
    setPriceTierId,
    lowStockOnly,
    setLowStockOnly,
    showSold,
    setShowSold,
    showWasted,
    setShowWasted,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    multiSearch,
    setMultiSearch,
    categories,
    priceTiers,
    products,
    onApply,
    onReset,
}: StockStatusFilterDrawerProps) {
    const cardCls =
        'p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 modern:bg-surface-subtle modern:border modern:border-borderSubtle flex flex-col gap-3.5 text-start';

    const headerCls =
        'text-base font-black flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3';

    const selectedCategory = categoryId
        ? categories.find((c) => String(c.id) === categoryId)
        : undefined;

    const selectedCategoryLabel = selectedCategory?.name ?? 'الكل';

    // تظهر شرائح التسعير (التيرات والأسعار) فقط عند اختيار تصنيف «عطور زيتية»
    const isOilCategory = Boolean(
        selectedCategory && selectedCategory.name.includes('عطور زيتية')
    );

    const handleCategorySelect = (val: string) => {
        if (val === 'الكل') {
            setCategoryId('');
            setPriceTierId('');
            return;
        }
        const found = categories.find((c) => c.name === val);
        setCategoryId(found ? String(found.id) : '');
        if (!found || !found.name.includes('عطور زيتية')) {
            setPriceTierId('');
        }
    };

    return (
        <FilterDrawer
            title="خيارات تصفية المخزون الحالي"
            subtitle="تحديد التصنيفات، المنتجات، الفترات، وأعمدة الجرد"
            isOpen={isOpen}
            activeCount={activeCount}
            onClose={onClose}
            applyFilter={() => {
                onApply();
                onClose();
            }}
            resetFilter={() => {
                onReset();
                onClose();
            }}
            hasFilter={activeCount > 0}
        >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* التصنيف ونوع التسعير (للعطور الزيتية فقط) */}
                <div className={cardCls}>
                    <h4 className={headerCls}>
                        <span className="w-7 h-7 rounded-control bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/25">
                            <Layers className="w-4 h-4" />
                        </span>
                        <span className="text-foreground">
                            {isOilCategory ? 'التصنيف ونوع التسعير' : 'التصنيف'}
                        </span>
                    </h4>

                    <ModernSelect
                        compact
                        label="التصنيف"
                        placeholder="الكل"
                        options={[{ label: 'الكل' }, ...categories.map((c) => ({ label: c.name }))]}
                        defaultValue={selectedCategoryLabel}
                        onSelect={handleCategorySelect}
                    />

                    {isOilCategory && (
                        <div className="flex flex-col gap-1.5">
                            <span className="text-sm font-bold text-foreground">
                                نوع التسعير (التيرات والأسعار)
                            </span>
                            <div className="flex flex-wrap gap-2">
                                {[{ value: '', label: 'الكل' }, ...priceTiers.map((t) => ({ value: String(t.id), label: t.name }))].map(
                                    (opt) => {
                                        const active = priceTierId === opt.value;
                                        return (
                                            <button
                                                key={opt.value || 'all'}
                                                type="button"
                                                onClick={() => setPriceTierId(opt.value)}
                                                className={cn(
                                                    'flex-1 min-w-[90px] h-11 px-3 rounded-control font-black text-sm border transition-all cursor-pointer flex items-center justify-center gap-1.5',
                                                    active
                                                        ? 'bg-primary border-primary text-primary-foreground shadow-sm'
                                                        : 'bg-card border-borderSubtle text-foreground hover:border-primary/40 hover:bg-primary/5'
                                                )}
                                            >
                                                {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                                                <span>{opt.label}</span>
                                            </button>
                                        );
                                    }
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* البحث المتعدد بالمنتجات */}
                <div className={cardCls}>
                    <h4 className={headerCls}>
                        <span className="w-7 h-7 rounded-control bg-info/15 text-info flex items-center justify-center shrink-0 border border-info/25">
                            <Search className="w-4 h-4" />
                        </span>
                        <span className="text-foreground">البحث بالمنتجات</span>
                    </h4>

                    <ModernMultiSelect
                        compact
                        allowFreeText={true}
                        label="المنتجات أو البحث بالاسم"
                        placeholder="الكل (اختر منتجات أو اكتب للبحث...)"
                        options={products.map((p) => ({ label: p.name, value: String(p.id) }))}
                        values={multiSearch}
                        onSelect={setMultiSearch}
                    />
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

                {/* خيارات العرض والتنبيهات */}
                <div className={cardCls}>
                    <h4 className={headerCls}>
                        <span className="w-7 h-7 rounded-control bg-success/15 text-success flex items-center justify-center shrink-0 border border-success/25">
                            <SlidersHorizontal className="w-4 h-4" />
                        </span>
                        <span className="text-foreground">خيارات العرض والتنبيهات</span>
                    </h4>

                    <div className="flex flex-col gap-2.5">
                        <button
                            type="button"
                            onClick={() => setLowStockOnly(!lowStockOnly)}
                            className={cn(
                                'w-full min-h-[42px] px-3.5 py-2 rounded-control border text-sm font-black transition-all cursor-pointer flex items-center justify-between gap-2',
                                lowStockOnly
                                    ? 'bg-warning/15 border-warning text-warning dark:text-warning shadow-sm'
                                    : 'bg-card border-borderSubtle text-foreground hover:border-warning/40 hover:bg-warning/5'
                            )}
                        >
                            <span className="flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4 shrink-0" />
                                <span>عرض النواقص والأصناف النافدة فقط</span>
                            </span>
                            {lowStockOnly && <Check className="w-4 h-4 shrink-0" />}
                        </button>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <button
                                type="button"
                                onClick={() => setShowSold(!showSold)}
                                className={cn(
                                    'min-h-[42px] px-3 py-2 rounded-control border text-xs font-black transition-all cursor-pointer flex items-center justify-between gap-1.5',
                                    showSold
                                        ? 'bg-primary border-primary text-primary-foreground shadow-sm'
                                        : 'bg-card border-borderSubtle text-foreground hover:border-primary/40 hover:bg-primary/5'
                                )}
                            >
                                <span className="flex items-center gap-1.5">
                                    <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                                    <span>عرض الكمية المباعة</span>
                                </span>
                                {showSold && <Check className="w-3.5 h-3.5 shrink-0" />}
                            </button>

                            <button
                                type="button"
                                onClick={() => setShowWasted(!showWasted)}
                                className={cn(
                                    'min-h-[42px] px-3 py-2 rounded-control border text-xs font-black transition-all cursor-pointer flex items-center justify-between gap-1.5',
                                    showWasted
                                        ? 'bg-destructive border-destructive text-destructive-foreground shadow-sm'
                                        : 'bg-card border-borderSubtle text-foreground hover:border-destructive/40 hover:bg-destructive/5'
                                )}
                            >
                                <span className="flex items-center gap-1.5">
                                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>عرض كمية التوالف</span>
                                </span>
                                {showWasted && <Check className="w-3.5 h-3.5 shrink-0" />}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </FilterDrawer>
    );
}
