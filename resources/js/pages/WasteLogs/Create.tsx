import { useState, useEffect, useMemo } from 'react';
import { router, Link } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard, ModernSelect } from '@/components/ui/SpatialComponents';
import { NumberPadModal } from '@/components/ui/NumberPadModal';
import { buttonVariants } from '@/components/ui/button';
import { formatQuantity, formatQuantityUnitLabel } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
  Plus,
  Trash2,
  Check,
  AlertTriangle,
  Package,
  ArrowRight,
  Hash,
} from 'lucide-react';
import { WASTE_REASONS, getWasteReasonMeta, type WasteReasonKey } from './components/wasteReasons';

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

interface DraftWasteItem {
  uid: string;
  product_id: number;
  product_name: string;
  category_name: string;
  unit: string;
  quantity: string;
  reason: WasteReasonKey;
  notes: string;
}

export default function WasteLogsCreate({ products = [], flash, errors }: Props) {
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<DraftWasteItem[]>([]);
  const [processing, setProcessing] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [selProduct, setSelProduct] = useState('');
  const [selQty, setSelQty] = useState('');
  const [selReason, setSelReason] = useState<WasteReasonKey>('broken');
  const [selNotes, setSelNotes] = useState('');
  const [productKey, setProductKey] = useState(0);

  const [showPad, setShowPad] = useState(false);
  const [padTitle, setPadTitle] = useState('');
  const [padInitial, setPadInitial] = useState('');
  const [padMax, setPadMax] = useState<number | undefined>(undefined);
  const [padCallback, setPadCallback] = useState<((v: string) => void) | null>(null);

  const backUrl = (() => {
    try {
      const saved = sessionStorage.getItem('waste_log_show_return_url');
      if (
        saved &&
        saved.startsWith('/') &&
        !/^\/waste-logs\/(\d+|create)$/.test(saved.split('?')[0])
      ) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return '/waste-logs';
  })();

  // Barcode scanner listener (ignored while typing inside inputs/textareas)
  useEffect(() => {
    let buffer = '';
    let lastTime = Date.now();

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      const now = Date.now();
      if (now - lastTime > 100) {
        buffer = '';
      }
      lastTime = now;

      if (e.key === 'Enter') {
        if (buffer.length > 3) {
          const scanned = products.find(
            (p) => p.qrcode && p.qrcode.toLowerCase() === buffer.toLowerCase()
          );
          if (scanned) {
            e.preventDefault();
            setValidationError(null);
            setSelProduct(String(scanned.id));
            setSelQty('');
            setSelNotes('');
            setProductKey((k) => k + 1);
          }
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
    setPadCallback(() => cb);
    setPadMax(max);
    setShowPad(true);
  }

  const productOptions = useMemo(() => {
    return products.map((p) => {
      const stockFormatted = formatQuantity(p.stock);
      const unitLabel = formatQuantityUnitLabel(p.stock, p.category?.unit);
      return {
        id: p.id,
        label: p.name,
        badge: p.category?.name,
        meta: `المخزون: ${stockFormatted}${unitLabel ? ` ${unitLabel}` : ''}`,
        searchKey: p.qrcode ?? undefined,
      };
    });
  }, [products]);

  const queuedByProduct = useMemo(() => {
    const map = new Map<number, number>();
    for (const item of items) {
      map.set(item.product_id, (map.get(item.product_id) ?? 0) + (parseFloat(item.quantity) || 0));
    }
    return map;
  }, [items]);

  const selectedProduct = products.find((p) => String(p.id) === selProduct) ?? null;
  const selectedProductOption = selectedProduct
    ? productOptions.find((opt) => opt.id === selectedProduct.id)?.label ?? ''
    : '';

  const qtyNum = parseFloat(selQty) || 0;
  const totalProductStock = selectedProduct ? parseFloat(selectedProduct.stock) || 0 : 0;
  const alreadyQueuedQty = selectedProduct ? (queuedByProduct.get(selectedProduct.id) ?? 0) : 0;
  const remainingStock = Math.max(0, Number((totalProductStock - alreadyQueuedQty).toFixed(4)));
  const canAdd =
    !!selectedProduct &&
    !!selQty &&
    qtyNum > 0 &&
    qtyNum <= remainingStock + 0.0001;

  function addToItems() {
    setValidationError(null);
    if (!selectedProduct) {
      setValidationError('الرجاء اختيار المنتج أولاً');
      return;
    }

    const qty = parseFloat(selQty);
    if (isNaN(qty) || qty <= 0) {
      setValidationError('الرجاء إدخال كمية صحيحة أكبر من صفر');
      return;
    }

    if (qty > remainingStock + 0.0001) {
      setValidationError(
        `الكمية المطلوبة (${formatQuantity(qty)}) تتجاوز الرصيد المتاح بعد الإضافات السابقة (${formatQuantity(remainingStock)})`
      );
      return;
    }

    setItems((prev) => [
      ...prev,
      {
        uid: `${selectedProduct.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        product_id: selectedProduct.id,
        product_name: selectedProduct.name,
        category_name: selectedProduct.category?.name ?? '—',
        unit: selectedProduct.category?.unit ?? '',
        quantity: String(qty),
        reason: selReason,
        notes: selNotes.trim(),
      },
    ]);

    setSelProduct('');
    setSelQty('');
    setSelNotes('');
    setProductKey((k) => k + 1);
  }

  function removeItem(uid: string) {
    setValidationError(null);
    setItems((prev) => prev.filter((item) => item.uid !== uid));
  }

  function submit() {
    if (processing) return;
    setValidationError(null);

    if (items.length === 0) {
      setValidationError('يجب إضافة منتج تالف واحد على الأقل قبل التأكيد');
      return;
    }

    setProcessing(true);
    router.post(
      '/waste-logs',
      {
        notes: notes.trim() || null,
        items: items.map((i) => ({
          product_id: i.product_id,
          quantity: i.quantity,
          reason: i.reason,
          notes: i.notes || null,
        })),
      },
      {
        preserveScroll: true,
        onError: (errs) => {
          const firstErr = Object.values(errs)[0];
          setValidationError(
            typeof firstErr === 'string' ? firstErr : 'تعذر تسجيل التالف، يرجى مراجعة البيانات'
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
    <AppShell pageTitle="تسجيل تالف جديد">
      <div className="flex flex-col gap-6 modern:gap-4 pb-32 lg:pb-8 select-none">
        {/* Page Header */}
        <SpatialCard hideHeader>
          <div className="flex items-center gap-3">
            <Link
              href={backUrl}
              className={cn(
                buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                '!h-9 !w-9 !px-0 shrink-0 modern:rounded-none modern:shadow-none modern:bg-transparent'
              )}
              title="رجوع لسجلات التالف"
              aria-label="رجوع لسجلات التالف"
            >
              <ArrowRight className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-foreground">
                تسجيل تالف جديد
              </h1>
              <p className="hidden sm:block text-sm font-bold text-muted-foreground mt-0.5">
                إضافة المنتجات التالفة وتحديث رصيد المخزون تلقائياً
              </p>
            </div>
          </div>
        </SpatialCard>

        {activeError && (
          <div className="px-5 py-3.5 modern:px-4 modern:py-2.5 rounded-control bg-destructive/15 border border-destructive/30 text-destructive font-bold text-base modern:text-sm">
            {activeError}
          </div>
        )}

        <div className="grid lg:grid-cols-[1fr_460px] gap-6 modern:gap-4 items-start">
          {/* Right/Main Form: Add Waste Item */}
          <SpatialCard
            headerDot={false}
            title="بيانات المنتج التالف"
            icon={<Package className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
          >
            <div className="flex flex-col gap-5 modern:gap-4">
              {/* Product Select */}
              <ModernSelect
                compact
                key={productKey}
                label="المنتج *"
                placeholder="اختر المنتج أو امسح الباركود..."
                options={productOptions.map(({ label, badge, meta, searchKey }) => ({
                  label,
                  badge,
                  meta,
                  searchKey,
                }))}
                defaultValue={selectedProductOption}
                onSelect={(val) => {
                  setValidationError(null);
                  const found = productOptions.find((opt) => opt.label === val);
                  setSelProduct(found ? String(found.id) : '');
                }}
              />

              {/* Stock Indicator */}
              {selectedProduct && (
                <div
                  className={cn(
                    'px-4 py-3.5 modern:py-2.5 rounded-control border font-bold text-base modern:text-sm flex items-center justify-between',
                    qtyNum > remainingStock
                      ? 'bg-destructive/12 border-destructive/30 text-destructive'
                      : 'bg-success/12 border-success/30 text-success'
                  )}
                >
                  <span>
                    {alreadyQueuedQty > 0
                      ? 'المخزون المتبقي بعد المضاف'
                      : 'المخزون المتاح'}
                  </span>
                  <span className="font-number font-black text-xl modern:text-lg">
                    {formatQuantity(remainingStock)}
                    {selectedUnitLabel ? ` ${selectedUnitLabel}` : ''}
                  </span>
                </div>
              )}

              {/* Quantity Input + Number Pad Trigger */}
              <div>
                <label className="block text-xs font-black text-muted-foreground mb-2">
                  الكمية التالفة *
                </label>
                <div className="flex items-center gap-3">
                  <div className="relative flex-1">
                    <input
                      type="number"
                      value={selQty}
                      onChange={(e) => {
                        setValidationError(null);
                        setSelQty(e.target.value);
                      }}
                      step="0.01"
                      min="0"
                      max={selectedProduct ? remainingStock : undefined}
                      className="spatial-input w-full h-16 modern:h-12 rounded-control px-5 text-2xl sm:text-3xl modern:text-xl font-number font-black text-foreground text-center"
                      placeholder="0"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      openPad(
                        'الكمية التالفة',
                        selQty,
                        (v) => {
                          setValidationError(null);
                          setSelQty(v);
                        },
                        selectedProduct ? remainingStock : undefined
                      )
                    }
                    className={cn(
                      buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                      'h-16 modern:h-12 px-6 modern:px-4 shrink-0'
                    )}
                    title="فتح لوحة الأرقام اللمسية"
                  >
                    <Hash className="w-6 h-6 modern:w-4 modern:h-4" />
                    <span>لوحة الأرقام</span>
                  </button>
                </div>
              </div>

              {/* Reason Selector */}
              <div>
                <label className="block text-xs font-black text-muted-foreground mb-2">
                  سبب التلف *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                  {WASTE_REASONS.map((r) => {
                    const isSelected = selReason === r.value;
                    const ReasonIcon = r.icon;
                    return (
                      <button
                        key={r.value}
                        type="button"
                        onClick={() => setSelReason(r.value)}
                        className={cn(
                          'h-11 px-3 rounded-control modern:rounded-none border font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-95 cursor-pointer',
                          isSelected
                            ? 'bg-primary text-primary-foreground border-primary shadow-sm modern:shadow-none'
                            : 'bg-white/70 dark:bg-white/[0.04] modern:bg-transparent border-slate-300/80 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 text-foreground hover:border-primary/50 hover:text-primary'
                        )}
                      >
                        <ReasonIcon
                          className={cn(
                            'w-4 h-4 shrink-0',
                            isSelected ? 'text-primary-foreground' : 'text-muted-foreground'
                          )}
                        />
                        <span>{r.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Item Notes */}
              <div>
                <label className="block text-xs font-black text-muted-foreground mb-2">
                  ملاحظات الصنف (اختياري)
                </label>
                <input
                  type="text"
                  value={selNotes}
                  onChange={(e) => setSelNotes(e.target.value)}
                  className="spatial-input w-full h-14 modern:h-11 rounded-control px-4 text-base modern:text-sm font-bold"
                  placeholder="ملاحظة إضافية عن حالة التلف..."
                />
              </div>

              {/* Add Item Button */}
              <button
                type="button"
                onClick={addToItems}
                disabled={!canAdd}
                className={cn(
                  buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                  'w-full h-16 modern:h-12 text-lg modern:text-base justify-center mt-1'
                )}
              >
                <Plus className="w-6 h-6 modern:w-5 modern:h-5" />
                <span>إضافة لقائمة التالف</span>
              </button>
            </div>
          </SpatialCard>

          {/* Summary & Queued Items Panel */}
          <SpatialCard
            headerDot={false}
            title={`قائمة التالف للتأكيد (${items.length})`}
            icon={<AlertTriangle className="w-5 h-5 modern:w-4 modern:h-4 text-destructive" />}
          >
            <div className="flex flex-col gap-5 modern:gap-4">
              <div className="overflow-y-auto max-h-[420px] flex flex-col gap-3">
                {items.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-14 text-muted-foreground gap-3 text-center">
                    <div className="w-14 h-14 rounded-card bg-surface-subtle border border-borderSubtle flex items-center justify-center">
                      <Package className="w-7 h-7" />
                    </div>
                    <span className="font-bold text-base modern:text-sm">
                      لم تتم إضافة أي منتج تالف للقائمة بعد
                    </span>
                  </div>
                ) : (
                  items.map((item) => {
                    const reasonMeta = getWasteReasonMeta(item.reason);
                    const ReasonIcon = reasonMeta.icon;
                    const unitLabel = formatQuantityUnitLabel(item.quantity, item.unit);

                    return (
                      <div
                        key={item.uid}
                        className="p-4 modern:p-3.5 rounded-card bg-surface-subtle border border-borderSubtle flex flex-col gap-2.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <span className="block font-black text-foreground text-base truncate">
                              {item.product_name}
                            </span>
                            <span className="block text-xs font-bold text-muted-foreground">
                              {item.category_name}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.uid)}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-lg modern:rounded-none border border-rose-500/35 dark:border-rose-400/50 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 bg-rose-500/5 dark:bg-rose-500/10 shrink-0 cursor-pointer active:scale-95"
                            title="حذف من القائمة"
                            aria-label="حذف من القائمة"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-2 border-t border-borderSubtle">
                          <span className="font-number font-black text-destructive text-base">
                            {formatQuantity(item.quantity)}
                            {unitLabel ? ` ${unitLabel}` : ''}
                          </span>
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-badge font-black text-xs',
                              reasonMeta.badgeClass
                            )}
                          >
                            <ReasonIcon className="w-3.5 h-3.5" />
                            <span>{reasonMeta.label}</span>
                          </span>
                        </div>

                        {item.notes && (
                          <div className="text-xs font-bold text-muted-foreground">
                            ملاحظة: {item.notes}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div>
                <label className="block text-xs font-black text-muted-foreground mb-2">
                  ملاحظات عامة عن السجل (اختياري)
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="spatial-input w-full h-24 rounded-control p-3.5 text-base modern:text-sm font-bold resize-none"
                  placeholder="ملاحظات عامة عن عملية التلف..."
                />
              </div>

              <button
                type="button"
                onClick={submit}
                disabled={items.length === 0 || processing}
                className={cn(
                  buttonVariants({
                    variant: 'dashboard-destructive-solid',
                    size: 'dashboard',
                  }),
                  'w-full h-16 modern:h-12 text-lg modern:text-base justify-center'
                )}
              >
                <Check className="w-6 h-6 modern:w-5 modern:h-5" />
                <span>
                  {processing ? 'جاري التسجيل...' : 'تأكيد التسجيل وتخفيض المخزون'}
                </span>
              </button>
            </div>
          </SpatialCard>
        </div>
      </div>

      {showPad && padCallback && (
        <NumberPadModal
          isOpen={showPad}
          title={padTitle}
          initialValue={padInitial}
          maxValue={padMax}
          onConfirm={(val) => {
            padCallback(val);
            setShowPad(false);
          }}
          onClose={() => setShowPad(false)}
        />
      )}
    </AppShell>
  );
}
