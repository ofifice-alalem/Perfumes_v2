import { useState, useEffect, useMemo } from 'react';
import { router, Link } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { ModernSelect } from '@/components/ui/SpatialComponents';
import { NumberPadModal } from '@/components/ui/NumberPadModal';
import { buttonVariants } from '@/components/ui/button';
import { formatQuantity, formatQuantityUnitLabel } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
  Plus,
  Trash2,
  Check,
  X,
  Package,
  ShoppingCart,
  ChevronRight,
  FileText,
  ChevronUp,
  AlertCircle,
} from 'lucide-react';

interface Category {
  id: number;
  name: string;
  unit: string;
}
interface Product {
  id: number;
  name: string;
  stock: string;
  category: Category | null;
  qrcode?: string | null;
}

interface Props {
  products: Product[];
  flash?: { success?: string; error?: string };
  errors?: Record<string, string>;
}

interface CartItem {
  product_id: number;
  product_name: string;
  category_name: string;
  unit: string;
  stock: number;
  quantity: string;
  notes: string;
}

export default function ConsumptionLogsCreate({ products = [], flash, errors }: Props) {
  const [notes, setNotes] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [processing, setProcessing] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'selector' | 'cart'>('selector');

  const [selProduct, setSelProduct] = useState('');
  const [selQty, setSelQty] = useState('');
  const [selItemNotes, setSelItemNotes] = useState('');
  const [productKey, setProductKey] = useState(0);

  const [showPad, setShowPad] = useState(false);
  const [padTitle, setPadTitle] = useState('');
  const [padInitial, setPadInitial] = useState('');
  const [padMax, setPadMax] = useState<number | undefined>(undefined);
  const [padCallback, setPadCallback] = useState<((v: string) => void) | null>(null);

  const backUrl = (() => {
    try {
      const saved = sessionStorage.getItem('consumption_log_show_return_url');
      if (
        saved &&
        saved.startsWith('/') &&
        !/^\/consumption-logs\/(\d+|create)$/.test(saved.split('?')[0])
      ) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return '/consumption-logs';
  })();

  // Barcode Scanner Listener (ignored while typing inside inputs/textareas)
  useEffect(() => {
    let buffer = '';
    let lastTime = Date.now();

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      const now = Date.now();
      if (now - lastTime > 100) buffer = '';
      lastTime = now;

      if (e.key === 'Enter' && buffer.length > 2) {
        const scanned = buffer.trim().toLowerCase();
        const matched = products.find(
          (p) => p.qrcode && p.qrcode.toLowerCase() === scanned
        );
        if (matched) {
          e.preventDefault();
          setValidationError(null);
          setSelProduct(String(matched.id));
          setSelQty(Number(matched.stock) >= 1 ? '1' : '');
          setSelItemNotes('');
          setProductKey((k) => k + 1);
        }
        buffer = '';
      } else if (e.key.length === 1) {
        buffer += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [products]);

  function openPad(title: string, initial: string, cb: (v: string) => void, max?: number) {
    setPadTitle(title);
    setPadInitial(initial);
    setPadMax(max);
    setPadCallback(() => cb);
    setShowPad(true);
  }

  const productOptions = useMemo(() => {
    return products.map((p) => {
      const stockFormatted = formatQuantity(p.stock);
      const unitLabel = formatQuantityUnitLabel(p.stock, p.category?.unit);
      return {
        label: p.name,
        badge: p.category?.name ?? undefined,
        meta: `مخزون: ${stockFormatted}${unitLabel ? ` ${unitLabel}` : ''}`,
        searchKey: p.qrcode ?? undefined,
      };
    });
  }, [products]);

  const queuedByProduct = useMemo(() => {
    const map = new Map<number, number>();
    for (const item of cart) {
      map.set(item.product_id, (map.get(item.product_id) ?? 0) + (parseInt(item.quantity, 10) || 0));
    }
    return map;
  }, [cart]);

  const selectedProduct = products.find((p) => String(p.id) === selProduct) ?? null;
  const totalProductStock = selectedProduct
    ? Math.floor(Math.max(0, Number(selectedProduct.stock) || 0))
    : 0;
  const alreadyQueuedQty = selectedProduct ? (queuedByProduct.get(selectedProduct.id) ?? 0) : 0;
  const remainingStock = Math.max(0, totalProductStock - alreadyQueuedQty);
  const parsedQty = parseInt(selQty, 10) || 0;
  const canAdd = Boolean(
    selectedProduct &&
    Number.isInteger(parsedQty) &&
    parsedQty >= 1 &&
    parsedQty <= remainingStock
  );

  function resetSelection() {
    setSelProduct('');
    setSelQty('');
    setSelItemNotes('');
    setProductKey((k) => k + 1);
  }

  function handleQtyChange(val: string) {
    setValidationError(null);
    const digitsOnly = val.replace(/[^\d]/g, '');
    if (!digitsOnly) {
      setSelQty('');
      return;
    }
    let num = parseInt(digitsOnly, 10);
    if (isNaN(num) || num <= 0) {
      setSelQty('');
      return;
    }
    if (selectedProduct && num > remainingStock) {
      num = remainingStock;
    }
    setSelQty(String(num));
  }

  function addToCart() {
    setValidationError(null);
    if (!selectedProduct) {
      setValidationError('الرجاء اختيار المادة التشغيلية أولاً');
      return;
    }

    const qty = Number(selQty);
    if (!Number.isInteger(qty) || qty < 1) {
      setValidationError('الرجاء إدخال كمية صحيحة بدون كسور (1 على الأقل)');
      return;
    }

    if (qty > remainingStock) {
      setValidationError(
        `الكمية المطلوبة (${formatQuantity(qty)}) تتجاوز المتاح في المخزون (${formatQuantity(remainingStock)})`
      );
      return;
    }

    setCart((prev) => {
      const existingIdx = prev.findIndex((i) => i.product_id === selectedProduct.id);
      if (existingIdx !== -1) {
        const updated = [...prev];
        const newQty = Math.min(
          totalProductStock,
          (parseInt(updated[existingIdx].quantity, 10) || 0) + qty
        );
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: String(newQty),
          notes: selItemNotes.trim() || updated[existingIdx].notes,
        };
        return updated;
      }
      return [
        ...prev,
        {
          product_id: selectedProduct.id,
          product_name: selectedProduct.name,
          category_name: selectedProduct.category?.name ?? '—',
          unit: selectedProduct.category?.unit ?? '',
          stock: totalProductStock,
          quantity: String(qty),
          notes: selItemNotes.trim(),
        },
      ];
    });

    resetSelection();
  }

  function updateCartItemQty(productId: number, newVal: string, maxStock: number) {
    const parsed = parseInt(newVal.replace(/[^\d]/g, ''), 10);
    if (isNaN(parsed) || parsed < 1) return;
    const clamped = Math.min(Math.floor(maxStock), parsed);
    if (clamped < 1) return;
    setCart((prev) =>
      prev.map((item) =>
        item.product_id === productId ? { ...item, quantity: String(clamped) } : item
      )
    );
  }

  function removeFromCart(productId: number) {
    setValidationError(null);
    setCart((prev) => prev.filter((item) => item.product_id !== productId));
  }

  function clearForm() {
    setCart([]);
    setNotes('');
    setValidationError(null);
    resetSelection();
  }

  function submit() {
    if (processing) return;
    setValidationError(null);

    if (cart.length === 0) {
      setValidationError('يجب إضافة مادة تشغيلية واحدة على الأقل قبل التأكيد');
      return;
    }

    setProcessing(true);
    router.post(
      '/consumption-logs',
      {
        notes: notes.trim() || null,
        items: cart.map((i) => ({
          product_id: i.product_id,
          quantity: i.quantity,
          notes: i.notes || null,
        })),
      },
      {
        preserveScroll: true,
        onError: (errs) => {
          const firstErr = Object.values(errs)[0];
          setValidationError(
            typeof firstErr === 'string'
              ? firstErr
              : 'تعذر تسجيل الاستهلاك، يرجى مراجعة البيانات'
          );
        },
        onFinish: () => setProcessing(false),
      }
    );
  }

  const firstPageError = errors ? Object.values(errors)[0] : undefined;
  const activeError = validationError || flash?.error || firstPageError;
  const selectedUnitLabel = selectedProduct
    ? formatQuantityUnitLabel(remainingStock, selectedProduct.category?.unit)
    : '';

  return (
    <>
      <AppShell pageTitle="تسجيل استهلاك جديد">
        {/* ══ Desktop POS Split Layout (matching Invoices/Create.tsx) ══ */}
        <div className="hidden lg:flex flex-row gap-0 -m-3 lg:-mx-6 lg:-mb-4 lg:mt-0 h-[calc(100dvh-95px)] overflow-hidden dir-rtl">
          {/* ══ RIGHT/MAIN PANEL: Product Selector + Bottom Action Bar ══ */}
          <div className="flex-1 flex flex-col overflow-hidden border-l border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 bg-transparent">
            {/* Top Bar */}
            <div className="flex items-center justify-between px-4 sm:px-5 py-2.5 sm:py-3 border-b border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 shrink-0">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <Link
                  href={backUrl}
                  className="flex items-center gap-1 text-muted-foreground hover:text-primary transition-all font-bold text-xs sm:text-sm shrink-0"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span>سجل الاستهلاك</span>
                </Link>
                <span className="text-borderSubtle">/</span>
                <span className="font-black text-foreground text-xs sm:text-sm truncate">
                  تسجيل استهلاك جديد
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-number font-black bg-primary/10 text-primary px-2.5 py-1 rounded-badge border border-primary/20">
                  {products.length} مادة متاحة
                </span>
                {activeError && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-destructive bg-destructive/10 px-2.5 py-1 rounded-badge border border-destructive/25 max-w-[300px] truncate">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{activeError}</span>
                  </span>
                )}
              </div>
            </div>

            {/* General Notes Bar */}
            <div className="flex items-center gap-3 px-4 sm:px-5 py-2.5 sm:py-3 border-b border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 bg-transparent shrink-0">
              <div className="w-9 h-9 rounded-control bg-primary/12 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="ملاحظات عامة على عملية الاستهلاك (اختياري)..."
                className="spatial-input flex-1 h-11 rounded-control px-4 text-sm font-bold text-foreground"
              />
            </div>

            {/* Product Selector Workspace */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4">
              <div className="flex items-center gap-2 mb-3">
                <Package className="w-4 h-4 text-primary" />
                <span className="text-xs font-black text-muted-foreground">
                  إضافة مادة تشغيلية للقائمة
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch w-full">
                <div className="flex-1 min-w-0">
                  <ModernSelect
                    compact
                    key={productKey}
                    label=""
                    placeholder="اختر المادة التشغيلية أو امسح الباركود / QR..."
                    options={productOptions}
                    defaultValue={selectedProduct?.name ?? ''}
                    onSelect={(val) => {
                      setValidationError(null);
                      const p = products.find((pr) => pr.name === val);
                      setSelProduct(p ? String(p.id) : '');
                      setSelQty(p && Number(p.stock) >= 1 ? '1' : '');
                      setSelItemNotes('');
                    }}
                  />
                </div>
                {selectedProduct && (
                  <button
                    type="button"
                    onClick={resetSelection}
                    title="إلغاء الاختيار وتفريغ الحقول"
                    className="h-12 px-4 rounded-control modern:rounded-none border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-black text-sm flex items-center justify-center gap-1.5 shrink-0 cursor-pointer active:scale-95 transition-all"
                  >
                    <X className="w-4 h-4" />
                    <span>إلغاء</span>
                  </button>
                )}
              </div>

              {selectedProduct && (
                <div className="flex flex-col gap-4 w-full p-4 rounded-card bg-surface-subtle border border-borderSubtle mt-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end">
                    <div className="flex flex-col gap-2">
                      <label className="text-xs font-black text-muted-foreground">
                        الكمية المستهلكة {selectedUnitLabel ? `(${selectedUnitLabel})` : ''}
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          openPad(
                            `الكمية المستهلكة${selectedUnitLabel ? ` (${selectedUnitLabel})` : ''}`,
                            selQty,
                            handleQtyChange,
                            remainingStock
                          )
                        }
                        className="spatial-input h-16 rounded-control px-5 text-2xl font-number font-black text-center cursor-pointer hover:border-primary/50 transition-all border active:scale-[0.99] shadow-sm text-foreground"
                      >
                        {selQty || '0'}
                      </button>
                    </div>

                    <div className="flex flex-col gap-2">
                      <label className="text-xs font-black text-muted-foreground">
                        {alreadyQueuedQty > 0
                          ? 'المخزون المتبقي بعد المضاف'
                          : 'المخزون المتاح'}
                      </label>
                      <div
                        className={cn(
                          'h-16 rounded-control px-5 border font-bold text-sm flex items-center justify-between',
                          parsedQty > remainingStock
                            ? 'bg-destructive/12 border-destructive/30 text-destructive'
                            : 'bg-success/12 border-success/30 text-success'
                        )}
                      >
                        <span className="text-xs font-black">الرصيد المتاح</span>
                        <span className="font-number font-black text-xl">
                          {formatQuantity(remainingStock)}
                          {selectedUnitLabel ? ` ${selectedUnitLabel}` : ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-black text-muted-foreground">
                      ملاحظات الصنف (اختياري)
                    </label>
                    <input
                      type="text"
                      value={selItemNotes}
                      onChange={(e) => setSelItemNotes(e.target.value)}
                      placeholder="ملاحظة عن استخدام المادة..."
                      className="spatial-input h-12 rounded-control px-4 text-sm font-bold"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={addToCart}
                    disabled={!canAdd}
                    className="spatial-button w-full flex items-center justify-center gap-2.5 px-8 h-16 rounded-card text-xl font-black disabled:opacity-40 active:scale-[0.99] shadow-lg cursor-pointer"
                  >
                    <Plus className="w-6 h-6" />
                    <span>إضافة للقائمة</span>
                  </button>
                </div>
              )}
            </div>

            {/* Bottom Submit Action Bar (matching Invoices/Create.tsx) */}
            <div className="px-3 sm:px-5 pt-2.5 sm:pt-3 pb-2 sm:pb-2.5 border-t border-borderSubtle shrink-0 flex items-stretch gap-2 sm:gap-3 bg-card/50">
              <div className="flex flex-col gap-2 shrink-0">
                <Link
                  href={backUrl}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
                    'h-14 sm:h-16 w-36 sm:w-44 justify-center rounded-card'
                  )}
                >
                  <X className="w-5 h-5" />
                  <span>إلغاء</span>
                </Link>
                <button
                  type="button"
                  onClick={clearForm}
                  disabled={cart.length === 0}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-destructive', size: 'dashboard' }),
                    'h-14 sm:h-16 w-36 sm:w-44 justify-center rounded-card disabled:opacity-40 disabled:pointer-events-none'
                  )}
                >
                  <Trash2 className="w-5 h-5" />
                  <span>مسح</span>
                </button>
              </div>

              <button
                type="button"
                onClick={submit}
                disabled={cart.length === 0 || processing}
                className="spatial-button flex-1 flex items-center justify-between px-6 sm:px-10 rounded-card text-xl sm:text-[24px] font-black shadow-xl disabled:opacity-40 hover:scale-[1.005] active:scale-[0.99] transition-all cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <Check className="w-8 h-8 sm:w-9 sm:h-9" />
                  <span>{processing ? 'جاري الحفظ...' : 'تأكيد تسجيل الاستهلاك'}</span>
                </div>
                <div className="flex items-center gap-3.5">
                  <span className="text-xs sm:text-sm font-number font-black bg-white/20 dark:bg-black/20 px-3.5 py-2 rounded-badge">
                    {cart.length} مواد
                  </span>
                  <ChevronUp className="w-7 h-7" />
                </div>
              </button>
            </div>
          </div>

          {/* ══ LEFT/CART PANEL (matching Invoices/Create.tsx) ══ */}
          <div className="w-full lg:w-[540px] flex flex-col overflow-hidden bg-transparent shrink-0">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 shrink-0">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-primary" />
                <span className="font-black text-foreground text-sm">
                  عناصر الاستهلاك
                  {cart.length > 0 && (
                    <span className="mr-2 text-xs font-number font-black text-primary bg-primary/12 px-2 py-0.5 rounded-badge border border-primary/20">
                      {cart.length}
                    </span>
                  )}
                </span>
              </div>
              <span className="text-xs font-bold text-muted-foreground">المواد التشغيلية</span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3.5">
              {cart.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-3 text-muted-foreground/50 py-12">
                  <Package className="w-12 h-12" />
                  <span className="font-black text-sm text-muted-foreground">القائمة فارغة</span>
                  <span className="text-xs font-bold text-muted-foreground">
                    أضف مادة تشغيلية من اليمين لبدء السجل
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  <div className="grid grid-cols-[2fr_130px_76px] gap-2.5 px-4 py-2.5 text-xs font-black text-muted-foreground bg-muted rounded-control border border-borderSubtle">
                    <span>المادة</span>
                    <span className="text-center">الكمية</span>
                    <span className="text-center">حذف</span>
                  </div>

                  {cart.map((item) => {
                    const unitLabel = formatQuantityUnitLabel(item.quantity, item.unit);
                    return (
                      <div
                        key={item.product_id}
                        className="grid grid-cols-[2fr_130px_76px] gap-2.5 px-4 py-3 rounded-card bg-card border border-borderSubtle hover:border-primary/40 transition-all shadow-sm items-center"
                      >
                        <div className="min-w-0 flex flex-col">
                          <span className="font-black text-foreground text-sm truncate">
                            {item.product_name}
                          </span>
                          <span className="text-xs font-bold text-muted-foreground truncate">
                            {item.category_name}
                          </span>
                          {item.notes && (
                            <span className="text-[11px] font-bold text-primary truncate mt-0.5">
                              {item.notes}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-center">
                          <button
                            type="button"
                            onClick={() =>
                              openPad(
                                `تعديل كمية: ${item.product_name}`,
                                item.quantity,
                                (newVal) => updateCartItemQty(item.product_id, newVal, item.stock),
                                item.stock
                              )
                            }
                            className="w-full h-12 rounded-control bg-surface-subtle border border-borderSubtle hover:border-primary/50 font-number font-black text-sm text-foreground flex items-center justify-center gap-1 transition-all cursor-pointer active:scale-95"
                            title="اضغط لتعديل الكمية"
                          >
                            <span>{formatQuantity(item.quantity)}</span>
                            {unitLabel && (
                              <span className="text-xs font-bold text-muted-foreground">
                                {unitLabel}
                              </span>
                            )}
                          </button>
                        </div>

                        <div className="flex items-center justify-center">
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.product_id)}
                            className="w-10 h-10 inline-flex items-center justify-center rounded-control modern:rounded-none border border-rose-500/35 dark:border-rose-400/50 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 bg-rose-500/5 dark:bg-rose-500/10 shrink-0 cursor-pointer active:scale-95"
                            title="حذف من القائمة"
                            aria-label="حذف من القائمة"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ══ Mobile POS Layout ══ */}
        <div className="flex flex-col gap-3.5 pb-28 lg:hidden dir-rtl">
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-white/90 dark:bg-white/[0.04] border border-slate-300/75 dark:border-white/[0.12] modern:rounded-none modern:bg-transparent dark:modern:bg-transparent modern:border-black/15 dark:modern:border-white/15">
            <Link
              href={backUrl}
              className="text-xs font-bold text-primary flex items-center gap-1"
            >
              <ChevronRight className="w-4 h-4" />
              <span>رجوع</span>
            </Link>
            <h1 className="text-sm font-black text-foreground">تسجيل استهلاك جديد</h1>
            <span className="text-[11px] font-number font-black bg-primary/12 text-primary px-2 py-0.5 rounded-badge modern:rounded-none">
              {cart.length} مواد
            </span>
          </div>

          {activeError && (
            <div className="px-3.5 py-2.5 rounded-xl modern:rounded-none bg-destructive/15 border border-destructive/30 text-destructive font-bold text-xs">
              {activeError}
            </div>
          )}

          {/* Clean Segmented Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl modern:rounded-none bg-black/[0.03] dark:bg-white/[0.04] modern:bg-transparent border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15">
            <button
              type="button"
              onClick={() => setMobileTab('selector')}
              className={cn(
                'h-9 rounded-lg modern:rounded-none text-xs font-bold transition-colors cursor-pointer',
                mobileTab === 'selector'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              اختيار المواد
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('cart')}
              className={cn(
                'h-9 rounded-lg modern:rounded-none text-xs font-bold font-number transition-colors cursor-pointer flex items-center justify-center gap-1.5',
                mobileTab === 'cart'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <span>القائمة</span>
              {cart.length > 0 && (
                <span
                  className={cn(
                    'px-1.5 py-0.5 rounded-full modern:rounded-none text-[10px] font-black leading-none',
                    mobileTab === 'cart'
                      ? 'bg-white/25 text-primary-foreground'
                      : 'bg-primary text-primary-foreground'
                  )}
                >
                  {cart.length}
                </span>
              )}
            </button>
          </div>

          {mobileTab === 'selector' ? (
            <div className="flex flex-col gap-3 p-3.5 rounded-2xl bg-white/90 dark:bg-white/[0.04] border border-slate-300/75 dark:border-white/[0.12] modern:rounded-none modern:bg-transparent dark:modern:bg-transparent modern:border-black/15 dark:modern:border-white/15">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-muted-foreground">
                    المادة التشغيلية
                  </label>
                  {selectedProduct && (
                    <button
                      type="button"
                      onClick={resetSelection}
                      className="text-[11px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-0.5"
                    >
                      <X className="w-3 h-3" /> إلغاء
                    </button>
                  )}
                </div>
                <ModernSelect
                  compact
                  key={productKey}
                  label=""
                  placeholder="اختر المادة التشغيلية..."
                  options={productOptions}
                  defaultValue={selectedProduct?.name ?? ''}
                  onSelect={(val) => {
                    setValidationError(null);
                    const p = products.find((pr) => pr.name === val);
                    setSelProduct(p ? String(p.id) : '');
                    setSelQty(p && Number(p.stock) >= 1 ? '1' : '');
                  }}
                />
              </div>

              {selectedProduct && (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                        الكمية {selectedUnitLabel ? `(${selectedUnitLabel})` : ''}
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          openPad(
                            `الكمية${selectedUnitLabel ? ` (${selectedUnitLabel})` : ''}`,
                            selQty,
                            handleQtyChange,
                            remainingStock
                          )
                        }
                        className="spatial-input h-11 w-full rounded-xl modern:rounded-none text-lg font-number font-black text-center text-foreground"
                      >
                        {selQty || '0'}
                      </button>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                        المتاح في المخزون
                      </label>
                      <div className="h-11 rounded-xl modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 bg-black/[0.03] dark:bg-white/[0.04] modern:bg-transparent flex items-center justify-center font-number font-black text-base text-emerald-600 dark:text-emerald-400">
                        {formatQuantity(remainingStock)}
                        {selectedUnitLabel && (
                          <span className="text-[11px] font-bold text-muted-foreground mr-1">
                            {selectedUnitLabel}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                      ملاحظات الصنف (اختياري)
                    </label>
                    <input
                      type="text"
                      value={selItemNotes}
                      onChange={(e) => setSelItemNotes(e.target.value)}
                      placeholder="ملاحظة عن الاستخدام..."
                      className="spatial-input h-10 w-full rounded-xl modern:rounded-none px-3 text-xs font-bold"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={addToCart}
                    disabled={!canAdd}
                    className="spatial-button h-11 rounded-xl modern:rounded-none font-black text-sm flex items-center justify-center gap-1.5 disabled:opacity-40 active:scale-95"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة للقائمة</span>
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {cart.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white/90 dark:bg-white/[0.04] border border-slate-300/75 dark:border-white/[0.12] modern:rounded-none modern:bg-transparent dark:modern:bg-transparent modern:border-black/15 dark:modern:border-white/15 text-center text-muted-foreground font-bold text-xs">
                  القائمة فارغة
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {cart.map((item) => {
                    const unitLabel = formatQuantityUnitLabel(item.quantity, item.unit);
                    return (
                      <div
                        key={item.product_id}
                        className="rounded-2xl bg-white/90 dark:bg-white/[0.04] border border-slate-300/75 dark:border-white/[0.12] modern:rounded-none modern:bg-transparent dark:modern:bg-transparent modern:border-black/15 dark:modern:border-white/15 overflow-hidden flex flex-col"
                      >
                        <div className="px-3.5 py-3 flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="font-black text-foreground text-sm truncate">
                              {item.product_name}
                            </div>
                            <div className="text-[11px] font-bold text-muted-foreground mt-0.5">
                              {item.category_name}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.product_id)}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-lg modern:rounded-none border border-rose-500/35 dark:border-rose-400/50 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 bg-rose-500/5 dark:bg-rose-500/10 shrink-0 cursor-pointer active:scale-95"
                            title="حذف من القائمة"
                            aria-label="حذف من القائمة"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="px-3.5 py-2 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 flex items-center justify-between gap-2 text-xs">
                          <span className="text-muted-foreground font-bold truncate">
                            {item.notes || 'بدون ملاحظة'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              openPad(
                                item.product_name,
                                item.quantity,
                                (newVal) => updateCartItemQty(item.product_id, newVal, item.stock),
                                item.stock
                              )
                            }
                            className="px-2.5 py-1 rounded-md modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 font-number font-black text-foreground shrink-0"
                          >
                            {formatQuantity(item.quantity)} {unitLabel}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                  ملاحظات عامة (اختياري)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="ملاحظات عامة على عملية الاستهلاك..."
                  className="spatial-input h-10 w-full rounded-xl modern:rounded-none px-3 text-xs font-bold"
                />
              </div>

              <button
                type="button"
                onClick={submit}
                disabled={cart.length === 0 || processing}
                className="spatial-button h-11 rounded-xl modern:rounded-none font-black text-sm flex items-center justify-center gap-1.5 disabled:opacity-40 active:scale-95"
              >
                <Check className="w-4 h-4" />
                <span>
                  {processing ? 'جاري الحفظ...' : `تأكيد تسجيل الاستهلاك (${cart.length})`}
                </span>
              </button>
            </div>
          )}
        </div>
      </AppShell>

      {showPad && padCallback && (
        <NumberPadModal
          isOpen={showPad}
          onClose={() => setShowPad(false)}
          title={padTitle}
          initialValue={padInitial}
          maxValue={padMax}
          allowDecimal={false}
          onConfirm={(val) => {
            padCallback(val);
            setShowPad(false);
          }}
        />
      )}
    </>
  );
}
