import React, { useState, useEffect } from 'react';
import { router } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard, Pagination } from '@/components/ui/SpatialComponents';
import { DashboardDataTable } from '@/components/dashboard';
import { AdminFlashAlert } from '@/components/admin';
import { NumberPadModal } from '@/components/ui/NumberPadModal';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CURRENCY_LABEL, formatQuantity } from '@/lib/formatters';
import {
  Plus,
  X,
  Package,
  Printer,
  SlidersHorizontal,
  RotateCcw,
  Download,
  FileUp,
  RefreshCw,
  AlertTriangle,
  Search,
  Tag,
  Layers,
} from 'lucide-react';
import { Product, ProductsIndexProps, fmt, unitLabels, generateQrCode } from './types';
import { QrModal } from './components/QrModal';
import { ExcelCatalogModal } from './components/ExcelCatalogModal';
import { downloadExport } from '@/lib/exportDownload';
import { ProductFilterDrawer } from './components/ProductFilterDrawer';
import { ProductFormDrawer } from './components/ProductFormDrawer';
import { ProductActionButtons } from './components/ProductActionButtons';

export default function ProductsIndex({
  products,
  catalogNames = [],
  categories,
  tiers,
  missingQrCount = 0,
  flash,
}: ProductsIndexProps) {
  // Form Drawer State
  const [showCreate, setShowCreate] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Initial Filter Parsing from URL
  const parseUrlFilters = () => {
    if (typeof window === 'undefined')
      return { cat: null, tier: null, keywords: [], lowStock: false };
    const params = new URLSearchParams(window.location.search);
    const cat = params.get('filter[category_id]') ? Number(params.get('filter[category_id]')) : null;
    const tier = params.get('filter[price_tier_id]')
      ? Number(params.get('filter[price_tier_id]'))
      : null;
    const lowStock = params.get('filter[low_stock]') === '1';
    const rawSearch = params.get('filter[search]') || '';
    const keywords = rawSearch
      ? rawSearch
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    return { cat, tier, keywords, lowStock };
  };

  const initialFilters = parseUrlFilters();
  const [filterCat, setFilterCat] = useState<number | null>(initialFilters.cat);
  const [filterTier, setFilterTier] = useState<number | null>(initialFilters.tier);
  const [searchKeywords, setSearchKeywords] = useState<string[]>(initialFilters.keywords);
  const [lowStockOnly, setLowStockOnly] = useState<boolean>(initialFilters.lowStock);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  // Modal State
  const [qrProduct, setQrProduct] = useState<Product | null>(null);
  const [bulkPrintOpen, setBulkPrintOpen] = useState(false);
  const [bulkPrintItems, setBulkPrintItems] = useState<Product[]>([]);
  const [loadingBulkPrint, setLoadingBulkPrint] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [generatingAll, setGeneratingAll] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);

  // Number Pad State
  const [padConfig, setPadConfig] = useState<{
    title: string;
    initial: string;
    cb: (val: string) => void;
  } | null>(null);

  // Default Category Memory
  const [defaultCatId, setDefaultCatId] = useState<string>(() => {
    return typeof window !== 'undefined'
      ? localStorage.getItem('default_product_category_id') || ''
      : '';
  });

  const handleSetDefaultCategory = (catId: number) => {
    const idStr = String(catId);
    localStorage.setItem('default_product_category_id', idStr);
    setDefaultCatId(idStr);
  };

  const activeFilterCount =
    (filterCat ? 1 : 0) +
    (filterTier ? 1 : 0) +
    searchKeywords.length +
    (lowStockOnly ? 1 : 0);
  const hasActiveFilter = activeFilterCount > 0;

  // Apply Filters to Server via Inertia Visit
  const applyFiltersToServer = (
    cat: number | null,
    tier: number | null,
    keywords: string[],
    lowStock: boolean
  ) => {
    setFilterCat(cat);
    setFilterTier(tier);
    setSearchKeywords(keywords);
    setLowStockOnly(lowStock);

    const filterObj: Record<string, string | number> = {};
    if (cat) filterObj.category_id = cat;
    if (tier) filterObj.price_tier_id = tier;
    if (lowStock) filterObj.low_stock = 1;
    if (keywords.length > 0) filterObj.search = keywords.join(',');

    router.get('/products', Object.keys(filterObj).length > 0 ? { filter: filterObj } : {}, {
      preserveState: true,
      preserveScroll: true,
    });
  };

  const clearAllFilters = () => {
    setFilterCat(null);
    setFilterTier(null);
    setSearchKeywords([]);
    setLowStockOnly(false);

    router.get(
      '/products',
      {},
      {
        preserveState: true,
        preserveScroll: true,
      }
    );
  };

  const removeSingleKeyword = (kwToRemove: string) => {
    const nextKeywords = searchKeywords.filter((k) => k !== kwToRemove);
    applyFiltersToServer(filterCat, filterTier, nextKeywords, lowStockOnly);
  };

  // Pre-warm printer list in background on page load so QrModal opens instantly
  useEffect(() => {
    fetch('/settings/node-printer/printers')
      .then((r) => r.json())
      .then((res) => {
        if (res.success && Array.isArray(res.printers)) {
          localStorage.setItem('label_printers_cache', JSON.stringify(res.printers));
          if (res.label_configured && !localStorage.getItem('label_printer_name')) {
            localStorage.setItem('label_printer_name', res.label_configured);
          }
        }
      })
      .catch(() => {});
  }, []);

  // Single QR code generation
  const handleGenerate = (p: Product) => {
    const newQr = generateQrCode();
    router.patch(
      `/products/${p.id}/qrcode`,
      { qrcode: newQr },
      { preserveScroll: true, preserveState: true }
    );
  };

  // Bulk QR code generation for missing products
  const handleGenerateAll = () => {
    if (missingQrCount === 0) return;
    setGeneratingAll(true);
    router.post(
      '/products/generate-all-qrcodes',
      {},
      {
        preserveScroll: true,
        preserveState: true,
        onFinish: () => setGeneratingAll(false),
      }
    );
  };

  // Bulk Label Printing: Fetch minimal fields for all matching filter items
  const handleBulkPrint = async () => {
    setLoadingBulkPrint(true);
    setLocalError(null);
    try {
      const query = typeof window !== 'undefined' ? window.location.search : '';
      const res = await fetch(`/products/print-list${query}`);
      const data = await res.json();
      if (data.products && data.products.length > 0) {
        setBulkPrintItems(data.products);
        setBulkPrintOpen(true);
      } else {
        setLocalError('لا توجد منتجات مطابقة لطباعة ملصقاتها حالياً.');
      }
    } catch {
      setLocalError('تعذّر جلب قائمة المنتجات للطباعة الجماعية.');
    } finally {
      setLoadingBulkPrint(false);
    }
  };

  // Excel Export: Respects active filters
  const handleExportExcel = async () => {
    if (exportingExcel) return;
    setExportingExcel(true);
    try {
      const query = typeof window !== 'undefined' ? window.location.search : '';
      await downloadExport(`/products/export/excel${query}`, { format: 'excel' });
    } finally {
      setExportingExcel(false);
    }
  };

  const deleteProduct = (id: number) => {
    router.delete(`/products/${id}`, {
      preserveScroll: true,
      preserveState: true,
    });
  };

  const productItems = products.data || [];
  const startRowIndex = products.from ?? 1;

  const chipCls =
    'flex items-center gap-1.5 px-3 py-1 rounded-badge text-xs font-black border cursor-pointer transition-colors';

  return (
    <AppShell pageTitle="إدارة المنتجات">
      <div className="flex flex-col gap-5 modern:gap-4" dir="rtl">
        {/* Flash & Local Alerts */}
        <AdminFlashAlert flash={flash} />
        {flash?.info && (
          <div className="px-5 py-3.5 modern:px-4 modern:py-2.5 rounded-control bg-primary/15 border border-primary/30 text-primary font-bold text-base modern:text-xs shadow-sm">
            {flash.info}
          </div>
        )}
        {localError && (
          <div className="px-5 py-3.5 modern:px-4 modern:py-2.5 rounded-control bg-warning/15 border border-warning/30 text-warning font-bold text-base modern:text-xs shadow-sm flex items-center justify-between gap-2">
            <span>{localError}</span>
            <button
              type="button"
              onClick={() => setLocalError(null)}
              className="p-1 rounded-badge hover:bg-warning/20 cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Unified Page Header & Action Toolbar */}
        <SpatialCard hideHeader>
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 modern:w-11 modern:h-11 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                <Package className="w-6 h-6 modern:w-5 modern:h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-xl sm:text-2xl modern:text-xl font-black text-foreground">
                    دليل المنتجات والكتالوج
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-badge bg-primary/15 text-primary border border-primary/25 font-number font-black text-xs">
                    {products.total} منتج
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-bold text-muted-foreground mt-0.5">
                  إدارة الأصناف، التسعير، الباركود والطباعة الحرارية، والاستيراد والتصدير
                </p>
              </div>
            </div>

            {/* Unified Action Buttons Bar */}
            <div className="flex items-center flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className={cn(
                  buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                  'cursor-pointer whitespace-nowrap'
                )}
              >
                <FileUp className="w-4 h-4" />
                <span>استيراد Excel</span>
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                disabled={exportingExcel}
                className={cn(
                  buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                  'cursor-pointer whitespace-nowrap disabled:opacity-50'
                )}
              >
                <Download className="w-4 h-4" />
                <span>{exportingExcel ? 'جاري التصدير...' : 'تصدير Excel'}</span>
              </button>

              <button
                type="button"
                onClick={handleBulkPrint}
                disabled={loadingBulkPrint}
                className={cn(
                  buttonVariants({ variant: 'dashboard-soft', size: 'dashboard-sm' }),
                  'cursor-pointer whitespace-nowrap disabled:opacity-50'
                )}
                title={
                  hasActiveFilter
                    ? 'طباعة ملصقات المنتجات المطابقة للبحث الحالي'
                    : 'طباعة ملصقات جميع المنتجات في الكتالوج'
                }
              >
                <Printer className="w-4 h-4" />
                <span>
                  {loadingBulkPrint
                    ? 'جاري التجهيز...'
                    : hasActiveFilter
                      ? 'طباعة المفلتر'
                      : 'طباعة الملصقات'}
                </span>
              </button>

              {missingQrCount > 0 && (
                <button
                  type="button"
                  onClick={handleGenerateAll}
                  disabled={generatingAll}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-warning', size: 'dashboard-sm' }),
                    'cursor-pointer whitespace-nowrap disabled:opacity-50'
                  )}
                >
                  <RefreshCw className={cn('w-4 h-4', generatingAll && 'animate-spin')} />
                  <span>{generatingAll ? 'جاري التوليد...' : `توليد QR (${missingQrCount})`}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className={cn(
                  buttonVariants({ variant: 'dashboard-primary', size: 'dashboard-sm' }),
                  'cursor-pointer whitespace-nowrap'
                )}
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>إضافة منتج</span>
              </button>
            </div>
          </div>
        </SpatialCard>

        {/* Filter Bar & Active Chips */}
        <SpatialCard hideHeader>
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setFilterDrawerOpen(true)}
                  className={cn(
                    buttonVariants({
                      variant: hasActiveFilter ? 'dashboard-soft' : 'dashboard-secondary',
                      size: 'dashboard-sm',
                    }),
                    'cursor-pointer'
                  )}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>بحث وتصفية المنتجات</span>
                  {activeFilterCount > 0 && (
                    <span className="px-2 py-0.5 rounded-badge bg-primary text-primary-foreground font-number text-xs font-black">
                      {activeFilterCount}
                    </span>
                  )}
                </button>

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className={cn(
                      buttonVariants({ variant: 'dashboard-destructive', size: 'dashboard-sm' }),
                      'cursor-pointer'
                    )}
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>إعادة تعيين</span>
                  </button>
                )}
              </div>

              <span className="text-xs sm:text-sm font-bold text-muted-foreground font-number">
                عرض {productItems.length} من أصل {products.total} منتج
              </span>
            </div>

            {hasActiveFilter && (
              <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-borderSubtle">
                {searchKeywords.map((kw) => (
                  <span
                    key={kw}
                    onClick={() => removeSingleKeyword(kw)}
                    className={cn(
                      chipCls,
                      'bg-primary/15 text-primary border-primary/25 hover:bg-destructive/15 hover:text-destructive hover:border-destructive/30'
                    )}
                  >
                    <Search className="w-3 h-3" />
                    <span>{kw}</span>
                    <X className="w-3 h-3" />
                  </span>
                ))}

                {filterCat && (
                  <span
                    onClick={() => applyFiltersToServer(null, null, searchKeywords, lowStockOnly)}
                    className={cn(
                      chipCls,
                      'bg-primary/15 text-primary border-primary/25 hover:bg-destructive/15 hover:text-destructive hover:border-destructive/30'
                    )}
                  >
                    <Tag className="w-3 h-3" />
                    <span>{categories.find((c) => c.id === filterCat)?.name}</span>
                    <X className="w-3 h-3" />
                  </span>
                )}

                {filterTier && (
                  <span
                    onClick={() =>
                      applyFiltersToServer(filterCat, null, searchKeywords, lowStockOnly)
                    }
                    className={cn(
                      chipCls,
                      'bg-success/15 text-success border-success/25 hover:bg-destructive/15 hover:text-destructive hover:border-destructive/30'
                    )}
                  >
                    <Layers className="w-3 h-3" />
                    <span>تير: {tiers.find((t) => t.id === filterTier)?.name}</span>
                    <X className="w-3 h-3" />
                  </span>
                )}

                {lowStockOnly && (
                  <span
                    onClick={() =>
                      applyFiltersToServer(filterCat, filterTier, searchKeywords, false)
                    }
                    className={cn(
                      chipCls,
                      'bg-warning/15 text-warning border-warning/25 hover:bg-destructive/15 hover:text-destructive hover:border-destructive/30'
                    )}
                  >
                    <AlertTriangle className="w-3 h-3" />
                    <span>نواقص المخزون</span>
                    <X className="w-3 h-3" />
                  </span>
                )}
              </div>
            )}
          </div>
        </SpatialCard>

      {/* Desktop Products Table */}
      <div className="hidden lg:block">
        <SpatialCard hideHeader className="p-0 overflow-hidden">
          {productItems.length === 0 ? (
            <div className="py-16 text-center flex flex-col items-center gap-3">
              <div className="w-14 h-14 rounded-card bg-surface-subtle border border-borderSubtle flex items-center justify-center text-muted-foreground">
                <Package className="w-7 h-7" />
              </div>
              <p className="text-base font-black text-muted-foreground">
                {hasActiveFilter
                  ? 'لا توجد منتجات تطابق معايير البحث المحددة'
                  : 'لا توجد منتجات مضافة حتى الآن'}
              </p>
            </div>
          ) : (
            <DashboardDataTable
              minWidthClass="min-w-full"
              headerRow={
                <>
                  <th className="p-3.5 modern:px-3 modern:py-3 text-center w-12">#</th>
                  <th className="p-3.5 modern:px-3 modern:py-3 text-start">المنتج والتصنيف</th>
                  <th className="p-3.5 modern:px-3 modern:py-3 text-center whitespace-nowrap">
                    <span>السعر العادي</span>
                    <span className="mx-1.5 text-muted-foreground/50">|</span>
                    <span className="text-warning">أقل سعر</span>
                  </th>
                  <th className="p-3.5 modern:px-3 modern:py-3 text-center whitespace-nowrap">
                    حجم العبوة
                  </th>
                  <th className="p-3.5 modern:px-3 modern:py-3 text-center whitespace-nowrap">
                    <span>سعر العبوة</span>
                    <span className="mx-1.5 text-muted-foreground/50">|</span>
                    <span className="text-warning">أقل للعبوة</span>
                  </th>
                  <th className="p-3.5 modern:px-3 modern:py-3 text-center whitespace-nowrap">
                    الرصيد
                  </th>
                  <th className="p-3.5 modern:px-3 modern:py-3 text-center">الإجراءات</th>
                </>
              }
            >
              {productItems.map((product, index) => {
                const isLow =
                  parseFloat(product.min_stock) > 0 &&
                  parseFloat(product.stock) <= parseFloat(product.min_stock);
                const rowNum = startRowIndex + index;
                const unitText = product.category
                  ? unitLabels[product.category.unit] || ''
                  : '';

                const splitBoxCls =
                  'inline-flex items-stretch rounded-control overflow-hidden border legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-xs';
                const splitDividerCls =
                  'w-px legacy:bg-black/15 dark:legacy:bg-white/20 modern:bg-borderSubtle self-stretch';

                return (
                  <tr
                    key={product.id}
                    className="hover:bg-primary/5 transition-colors border-b border-borderSubtle last:border-none"
                  >
                    <td className="p-3.5 modern:px-3 modern:py-3.5 text-center font-number font-black text-sm text-muted-foreground">
                      {rowNum}
                    </td>

                    <td className="p-3.5 modern:px-3 modern:py-3.5">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-black text-foreground text-base">
                          {product.name}
                        </span>
                        {product.category && (
                          <span className="text-xs font-bold text-muted-foreground">
                            {product.category.name}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="p-3.5 modern:px-3 modern:py-3.5 text-center whitespace-nowrap">
                      {product.selling_type === 'tier_based' ? (
                        <span className="inline-flex items-center px-3.5 py-1.5 rounded-badge bg-primary/15 text-primary border border-primary/25 font-black text-sm">
                          تير: {product.price_tier?.name ?? 'غير محدد'}
                        </span>
                      ) : product.category?.is_operational ? (
                        <span className="inline-flex items-center px-3 py-1 rounded-badge bg-surface-subtle border border-borderSubtle text-muted-foreground font-black text-sm">
                          تشغيلي
                        </span>
                      ) : (
                        <div className={splitBoxCls}>
                          <span className="px-3 py-1.5 legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] modern:bg-surface-subtle font-number font-black text-base text-foreground flex items-center gap-1">
                            <span>{fmt(product.product_price?.price_per_unit_regular)}</span>
                            <span className="text-[11px] font-bold text-muted-foreground">
                              {CURRENCY_LABEL}
                            </span>
                          </span>
                          <span className={splitDividerCls} />
                          <span className="px-3 py-1.5 bg-warning/10 font-number font-black text-base text-warning flex items-center gap-1">
                            <span>{fmt(product.product_price?.price_per_unit_vip)}</span>
                            <span className="text-[11px] font-bold text-warning/85">
                              {CURRENCY_LABEL}
                            </span>
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="p-3.5 modern:px-3 modern:py-3.5 text-center whitespace-nowrap">
                      {product.original_perfume_detail ? (
                        <span className="font-number font-black text-lg text-foreground tracking-tight">
                          {formatQuantity(product.original_perfume_detail.bottle_volume)}{' '}
                          <span className="text-xs font-bold text-muted-foreground">ملي</span>
                        </span>
                      ) : (
                        <span className="text-base font-bold text-muted-foreground/45">—</span>
                      )}
                    </td>

                    <td className="p-3.5 modern:px-3 modern:py-3.5 text-center whitespace-nowrap">
                      {product.original_perfume_detail ? (
                        <div className={splitBoxCls}>
                          <span className="px-3 py-1.5 legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] modern:bg-surface-subtle font-number font-black text-base text-foreground flex items-center gap-1">
                            <span>{fmt(product.product_price?.full_bottle_regular)}</span>
                            <span className="text-[11px] font-bold text-muted-foreground">
                              {CURRENCY_LABEL}
                            </span>
                          </span>
                          <span className={splitDividerCls} />
                          <span className="px-3 py-1.5 bg-warning/10 font-number font-black text-base text-warning flex items-center gap-1">
                            <span>{fmt(product.product_price?.full_bottle_vip)}</span>
                            <span className="text-[11px] font-bold text-warning/85">
                              {CURRENCY_LABEL}
                            </span>
                          </span>
                        </div>
                      ) : (
                        <span className="text-base font-bold text-muted-foreground/45">—</span>
                      )}
                    </td>

                    <td className="p-3.5 modern:px-3 modern:py-3.5 text-center whitespace-nowrap">
                      <div className="inline-flex flex-col items-center gap-1">
                        <div
                          className={cn(
                            'flex items-center gap-1 font-number text-lg font-black tracking-tight',
                            isLow ? 'text-destructive' : 'text-foreground'
                          )}
                        >
                          {isLow && <AlertTriangle className="w-4 h-4 text-destructive" />}
                          <span>{formatQuantity(product.stock)}</span>
                          <span className="text-xs font-bold text-muted-foreground">
                            {unitText}
                          </span>
                        </div>
                        {isLow && (
                          <span className="px-2 py-0.5 rounded-badge bg-destructive/15 text-destructive border border-destructive/25 text-[11px] font-black">
                            مخزون منخفض
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="p-3.5 modern:px-3 modern:py-3.5 text-center">
                      <ProductActionButtons
                        product={product}
                        onEdit={setEditingProduct}
                        onPrintQr={setQrProduct}
                        onGenerateQr={handleGenerate}
                        onDelete={deleteProduct}
                        layout="table"
                      />
                    </td>
                  </tr>
                );
              })}
            </DashboardDataTable>
          )}
        </SpatialCard>
      </div>

        {/* Mobile / Tablet Product Cards */}
        <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-4">
          {productItems.length === 0 ? (
            <div className="col-span-full">
              <SpatialCard hideHeader>
                <div className="py-12 text-center flex flex-col items-center gap-3">
                  <Package className="w-8 h-8 text-muted-foreground" />
                  <p className="text-base font-bold text-muted-foreground">
                    {hasActiveFilter
                      ? 'لا توجد منتجات تطابق معايير البحث المحددة'
                      : 'لا توجد منتجات مضافة حتى الآن'}
                  </p>
                </div>
              </SpatialCard>
            </div>
          ) : (
            productItems.map((product) => {
              const isLow =
                parseFloat(product.min_stock) > 0 &&
                parseFloat(product.stock) <= parseFloat(product.min_stock);
              const unitText = product.category ? unitLabels[product.category.unit] || '' : '';

              return (
                <SpatialCard key={product.id} hideHeader>
                  <div className="flex flex-col gap-3.5">
                    {/* Top Row: Name + Category + Stock */}
                    <div className="flex items-start justify-between gap-2 pb-3 border-b border-borderSubtle">
                      <div className="min-w-0">
                        <h3 className="text-base font-black text-foreground truncate">
                          {product.name}
                        </h3>
                        {product.category && (
                          <span className="text-sm font-bold text-muted-foreground block mt-0.5">
                            {product.category.name}
                          </span>
                        )}
                      </div>

                      <div className="text-left shrink-0">
                        <div
                          className={cn(
                            'text-base font-number font-black flex items-center justify-end gap-1',
                            isLow ? 'text-destructive' : 'text-foreground'
                          )}
                        >
                          {isLow && <AlertTriangle className="w-3.5 h-3.5" />}
                          <span>{formatQuantity(product.stock)}</span>
                          <span className="text-xs font-bold text-muted-foreground">
                            {unitText}
                          </span>
                        </div>
                        {isLow && (
                          <span className="inline-block mt-0.5 text-[10px] font-black text-destructive">
                            مخزون منخفض
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Pricing Info */}
                    <div className="p-3.5 rounded-control legacy:bg-black/[0.03] dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border border-borderSubtle flex flex-col gap-2.5">
                      {product.selling_type === 'tier_based' ? (
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-bold text-muted-foreground">نوع التسعير:</span>
                          <span className="px-3 py-1 rounded-badge bg-primary/15 text-primary border border-primary/25 font-black text-sm">
                            تير: {product.price_tier?.name ?? 'غير محدد'}
                          </span>
                        </div>
                      ) : product.category?.is_operational ? (
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-bold text-muted-foreground">النوع:</span>
                          <span className="font-black text-foreground">صنف تشغيلي داخلي</span>
                        </div>
                      ) : (
                        <>
                          <div className="grid grid-cols-2 gap-3 font-number">
                            <div className="flex flex-col gap-0.5">
                              <span className="text-xs text-muted-foreground font-bold">
                                السعر العادي
                              </span>
                              <span className="font-black text-foreground text-lg">
                                {fmt(product.product_price?.price_per_unit_regular)}{' '}
                                {CURRENCY_LABEL}
                              </span>
                            </div>
                            <div className="flex flex-col gap-0.5">
                              <span className="text-xs text-warning font-bold">أقل سعر</span>
                              <span className="font-black text-warning text-lg">
                                {fmt(product.product_price?.price_per_unit_vip)} {CURRENCY_LABEL}
                              </span>
                            </div>
                          </div>

                          {product.original_perfume_detail && (
                            <div className="pt-2.5 border-t border-borderSubtle grid grid-cols-3 gap-2 font-number">
                              <div className="flex flex-col gap-0.5">
                                <span className="text-xs text-muted-foreground font-bold">
                                  حجم العبوة
                                </span>
                                <span className="font-black text-foreground text-base">
                                  {formatQuantity(product.original_perfume_detail.bottle_volume)}{' '}
                                  ملي
                                </span>
                              </div>
                              <div className="flex flex-col gap-0.5">
                                <span className="text-xs text-muted-foreground font-bold">
                                  سعر العبوة
                                </span>
                                <span className="font-black text-foreground text-base">
                                  {fmt(product.product_price?.full_bottle_regular)} {CURRENCY_LABEL}
                                </span>
                              </div>
                              <div className="flex flex-col gap-0.5">
                                <span className="text-xs text-warning font-bold">أقل للعبوة</span>
                                <span className="font-black text-warning text-base">
                                  {fmt(product.product_price?.full_bottle_vip)} {CURRENCY_LABEL}
                                </span>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    {/* Unified 3-Button Action Grid */}
                    <ProductActionButtons
                      product={product}
                      onEdit={setEditingProduct}
                      onPrintQr={setQrProduct}
                      onGenerateQr={handleGenerate}
                      onDelete={deleteProduct}
                      layout="card"
                    />
                  </div>
                </SpatialCard>
              );
            })
          )}
        </div>

        {/* Pagination */}
        <Pagination links={products.links} />
      </div>

      {/* Modals & Drawers */}
      <ProductFilterDrawer
        open={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        catalogNames={catalogNames}
        categories={categories}
        tiers={tiers}
        appliedCat={filterCat}
        appliedTier={filterTier}
        appliedKeywords={searchKeywords}
        appliedLowStock={lowStockOnly}
        onApply={applyFiltersToServer}
      />

      <ProductFormDrawer
        show={showCreate || editingProduct !== null}
        editingProduct={editingProduct}
        onClose={() => {
          setShowCreate(false);
          setEditingProduct(null);
        }}
        categories={categories}
        tiers={tiers}
        products={productItems}
        defaultCatId={defaultCatId}
        onSetDefaultCategory={handleSetDefaultCategory}
        openPad={(title, initial, cb) => setPadConfig({ title, initial, cb })}
        isPadOpen={padConfig !== null}
      />

      {(qrProduct || bulkPrintOpen) && (
        <QrModal
          product={qrProduct}
          productsList={bulkPrintOpen ? bulkPrintItems : undefined}
          onClose={() => {
            setQrProduct(null);
            setBulkPrintOpen(false);
          }}
        />
      )}

      <ExcelCatalogModal show={showImportModal} onClose={() => setShowImportModal(false)} />

      <NumberPadModal
        isOpen={padConfig !== null}
        title={padConfig?.title ?? ''}
        initialValue={padConfig?.initial ?? ''}
        allowDecimal={true}
        onClose={() => setPadConfig(null)}
        onConfirm={(val) => {
          if (padConfig) padConfig.cb(val);
          setPadConfig(null);
        }}
      />
    </AppShell>
  );
}
