import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from '@inertiajs/react';
import {
  Plus,
  Pencil,
  X,
  Check,
  AlertTriangle,
  Calculator,
  Star,
  QrCode,
  Package,
  CircleDollarSign,
  Zap,
  Trash2,
} from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  Product,
  Category,
  PriceTier,
  ProductFormData,
  emptyProductForm,
  unitLabels,
  resolveSellingType,
  generateQrCode,
  toAsciiDigits,
} from '../types';

interface ProductFormDrawerProps {
  show: boolean;
  editingProduct: Product | null;
  onClose: () => void;
  categories: Category[];
  tiers: PriceTier[];
  products?: Product[];
  defaultCatId: string | null;
  onSetDefaultCategory: (catId: number) => void;
  openPad: (title: string, initial: string, cb: (v: string) => void) => void;
  isPadOpen?: boolean;
}

export const ProductFormDrawer: React.FC<ProductFormDrawerProps> = ({
  show,
  editingProduct,
  onClose,
  categories,
  tiers,
  products,
  defaultCatId,
  onSetDefaultCategory,
  openPad,
  isPadOpen = false,
}) => {
  const isEdit = editingProduct !== null;
  const form = useForm<ProductFormData>({ ...emptyProductForm });

  useEffect(() => {
    if (!show) return;

    if (editingProduct) {
      form.clearErrors();
      form.setData({
        name: editingProduct.name,
        category_id: String(editingProduct.category.id),
        selling_type: editingProduct.selling_type,
        price_tier_id: editingProduct.price_tier
          ? String(editingProduct.price_tier.id)
          : editingProduct.price_tier_id
            ? String(editingProduct.price_tier_id)
            : '',
        min_stock: editingProduct.min_stock,
        qrcode: editingProduct.qrcode ?? '',
        price_per_unit_regular: editingProduct.product_price?.price_per_unit_regular ?? '',
        price_per_unit_vip: editingProduct.product_price?.price_per_unit_vip ?? '',
        full_bottle_regular: editingProduct.product_price?.full_bottle_regular ?? '',
        full_bottle_vip: editingProduct.product_price?.full_bottle_vip ?? '',
        bottle_volume: editingProduct.original_perfume_detail?.bottle_volume ?? '',
      });
    } else {
      form.clearErrors();
      const defCat =
        categories.find((c) => String(c.id) === String(defaultCatId)) || categories[0];
      if (defCat) {
        form.setData({
          ...emptyProductForm,
          category_id: String(defCat.id),
          selling_type: resolveSellingType(defCat),
          price_tier_id: '',
        });
      } else {
        form.reset();
      }
    }
  }, [show, editingProduct]);

  useEffect(() => {
    if (!show || isPadOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !form.processing) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [show, isPadOpen, form.processing, onClose]);

  if (!show) return null;

  const selectedCat = categories.find((c) => String(c.id) === String(form.data.category_id));
  const isOriginalPerfume =
    selectedCat?.unit === 'ml' &&
    form.data.selling_type === 'unit_priced' &&
    !selectedCat?.is_operational;

  const isDuplicateName =
    !!form.data.name?.trim() &&
    (products || []).some(
      (p) =>
        p.name.trim().toLowerCase() === form.data.name.trim().toLowerCase() &&
        (!isEdit || p.id !== editingProduct?.id)
    );

  const onSelectCategory = (catName: string) => {
    const cat = categories.find((c) => c.name === catName);
    if (!cat) return;
    form.setData((prev) => ({
      ...prev,
      category_id: String(cat.id),
      selling_type: resolveSellingType(cat),
      price_tier_id: '',
    }));
  };

  const handleSubmit = () => {
    const trimmed = form.data.name?.trim() || '';
    const exists = (products || []).some(
      (p) =>
        p.name.trim().toLowerCase() === trimmed.toLowerCase() &&
        (!isEdit || p.id !== editingProduct?.id)
    );
    if (exists) {
      form.setError('name', 'اسم المنتج موجود مسبقاً في المنظومة، لا يمكن تكرار نفس الاسم.');
      return;
    }

    if (isEdit && editingProduct) {
      form.put(`/products/${editingProduct.id}`, {
        preserveScroll: true,
        preserveState: true,
        onSuccess: () => onClose(),
      });
    } else {
      form.post('/products', {
        preserveScroll: true,
        preserveState: true,
        onSuccess: () => {
          const defCat =
            categories.find((c) => String(c.id) === String(defaultCatId)) || categories[0];
          form.setData({
            ...emptyProductForm,
            category_id: defCat ? String(defCat.id) : '',
            selling_type: defCat ? resolveSellingType(defCat) : 'tier_based',
            price_tier_id: '',
          });
          onClose();
        },
      });
    }
  };

  const sectionCardCls =
    'p-5 sm:p-6 rounded-card border legacy:border-2 legacy:bg-black/[0.03] dark:legacy:bg-white/[0.05] legacy:border-black/15 dark:legacy:border-white/15 modern:bg-surface-subtle modern:border-borderSubtle flex flex-col gap-4';

  const sectionHeaderCls =
    'text-base modern:text-sm font-black flex items-center gap-3 border-b border-borderSubtle pb-3';

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex justify-start dir-rtl">
      <div
        className="fixed inset-0 bg-foreground/40 dark:bg-background/80 backdrop-blur-sm transition-opacity duration-300 animate-in fade-in cursor-pointer"
        onClick={() => !form.processing && onClose()}
      />
      <div
        data-drawer-panel
        className="relative w-full sm:w-[820px] md:w-[980px] lg:w-[1120px] max-w-[95vw] h-full spatial-drawer shadow-2xl flex flex-col overflow-hidden border-l legacy:border-black/15 dark:legacy:border-white/15 modern:border-borderSubtle animate-in slide-in-from-right duration-300 cursor-default z-10"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-borderSubtle shrink-0 bg-transparent modern:bg-surface-subtle">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 modern:w-10 modern:h-10 rounded-control bg-primary/15 text-primary border border-primary/25 flex items-center justify-center shrink-0">
              {isEdit ? (
                <Pencil className="w-5 h-5" />
              ) : (
                <Plus className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="font-black text-foreground text-xl modern:text-lg truncate">
                {isEdit ? `تعديل: ${editingProduct.name}` : 'إضافة منتج جديد'}
              </h2>
              <p className="text-xs sm:text-sm font-bold text-muted-foreground mt-0.5 truncate">
                {isEdit
                  ? 'تعديل التصنيف، الأسعار، والحد الأدنى للمخزون'
                  : 'أدخل بيانات المنتج الجديد والتسعير وحد التنبيه'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={form.processing}
            className="w-10 h-10 rounded-control bg-surface-subtle hover:bg-destructive/15 hover:text-destructive border border-borderSubtle flex items-center justify-center text-muted-foreground transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 scrollbar-none">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            {/* Column 1: Basic Info + Category + QR Code */}
            <div className="flex flex-col gap-5">
              {/* 1: Basic Info & Category */}
              <div className={sectionCardCls}>
                <h4 className={sectionHeaderCls}>
                  <span className="w-8 h-8 rounded-control bg-primary/15 text-primary border border-primary/25 flex items-center justify-center shrink-0">
                    <Package className="w-4 h-4" />
                  </span>
                  <span className="text-foreground">المعلومات الأساسية والتصنيف</span>
                </h4>

                {/* Product Name */}
                <div className="flex flex-col gap-2">
                  <label className="text-xs sm:text-sm font-black text-foreground">
                    اسم المنتج
                  </label>
                  <input
                    type="text"
                    inputMode="text"
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                    placeholder="مثال: Sauvage Elixir..."
                    className={cn(
                      'spatial-input h-12 rounded-control px-4 text-base font-bold transition-all',
                      isDuplicateName &&
                        'border-warning ring-2 ring-warning/30 bg-warning/5'
                    )}
                  />
                  {isDuplicateName && (
                    <p className="text-xs text-warning font-black flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      هذا الاسم مسجل مسبقاً في المنظومة. يرجى اختيار اسم مختلف.
                    </p>
                  )}
                  {form.errors.name && (
                    <p className="text-xs text-destructive font-black">{form.errors.name}</p>
                  )}
                </div>

                {/* Category Picker */}
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label className="text-xs sm:text-sm font-black text-foreground">
                      التصنيف
                    </label>
                    {selectedCat && (
                      <button
                        type="button"
                        onClick={() => onSetDefaultCategory(selectedCat.id)}
                        className={cn(
                          buttonVariants({
                            variant:
                              String(selectedCat.id) === String(defaultCatId)
                                ? 'dashboard-warning'
                                : 'dashboard-secondary',
                            size: 'dashboard-xs',
                          }),
                          'cursor-pointer text-xs'
                        )}
                        title="جعل هذا التصنيف هو الخيار التلقائي عند إضافة منتج جديد"
                      >
                        <Star
                          className={cn(
                            'w-3.5 h-3.5',
                            String(selectedCat.id) === String(defaultCatId) && 'fill-current'
                          )}
                        />
                        {String(selectedCat.id) === String(defaultCatId)
                          ? 'التصنيف الافتراضي'
                          : 'تعيين كافتراضي'}
                      </button>
                    )}
                  </div>

                  {categories.length === 0 ? (
                    <p className="text-xs font-bold text-muted-foreground py-4 text-center">
                      لا توجد تصنيفات متاحة حالياً
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5">
                      {categories.map((c) => {
                        const selected = selectedCat?.id === c.id;
                        const isDefault = String(c.id) === String(defaultCatId);
                        return (
                          <div key={c.id} className="relative">
                            <button
                              type="button"
                              onClick={() => onSelectCategory(c.name)}
                              className={cn(
                                'w-full flex flex-col items-start gap-1.5 p-3.5 pl-10 rounded-control border legacy:border-2 transition-all active:scale-[0.98] text-right cursor-pointer',
                                selected
                                  ? 'bg-primary/15 border-primary text-primary font-black shadow-sm'
                                  : 'legacy:bg-black/[0.03] dark:legacy:bg-white/[0.05] legacy:border-black/15 dark:legacy:border-white/15 modern:bg-card modern:border-borderSubtle text-foreground hover:border-primary/40 font-bold'
                              )}
                            >
                              <span className="text-sm sm:text-base font-black truncate w-full">
                                {c.name}
                              </span>
                              <div className="flex items-center justify-between w-full gap-1.5">
                                <span className="text-xs font-bold text-muted-foreground">
                                  الوحدة: {unitLabels[c.unit]}
                                </span>
                                {isDefault && (
                                  <span className="text-[10px] font-black text-warning bg-warning/15 border border-warning/25 px-1.5 py-0.5 rounded-badge">
                                    افتراضي
                                  </span>
                                )}
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => onSetDefaultCategory(c.id)}
                              className={cn(
                                'absolute top-2.5 left-2.5 p-1.5 rounded-badge transition-colors cursor-pointer',
                                isDefault
                                  ? 'text-warning bg-warning/15'
                                  : 'text-muted-foreground/50 hover:text-warning hover:bg-warning/10'
                              )}
                              title={
                                isDefault
                                  ? 'هذا هو التصنيف الافتراضي'
                                  : 'اضغط لتعيين هذا التصنيف كافتراضي'
                              }
                            >
                              <Star className={cn('w-4 h-4', isDefault && 'fill-current')} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {form.errors.category_id && (
                    <p className="text-xs text-destructive font-black">{form.errors.category_id}</p>
                  )}
                </div>
              </div>

              {/* 2: QR Code Section */}
              <div className={sectionCardCls}>
                <h4 className={sectionHeaderCls}>
                  <span className="w-8 h-8 rounded-control bg-primary/15 text-primary border border-primary/25 flex items-center justify-center shrink-0">
                    <QrCode className="w-4 h-4" />
                  </span>
                  <span className="text-foreground">رمز الباركود و QR للتتبع</span>
                </h4>

                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs sm:text-sm font-black text-foreground flex items-center gap-1.5">
                    <span>الكود المسجل</span>
                  </label>

                  {form.data.qrcode ? (
                    <button
                      type="button"
                      onClick={() => form.setData('qrcode', '')}
                      className={cn(
                        buttonVariants({ variant: 'dashboard-destructive', size: 'dashboard-xs' }),
                        'cursor-pointer text-xs'
                      )}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      إزالة الرمز
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => form.setData('qrcode', generateQrCode())}
                      className={cn(
                        buttonVariants({ variant: 'dashboard-soft', size: 'dashboard-xs' }),
                        'cursor-pointer text-xs'
                      )}
                    >
                      <Zap className="w-3.5 h-3.5" />
                      توليد QR تلقائي
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  inputMode="text"
                  value={form.data.qrcode}
                  onChange={(e) => form.setData('qrcode', toAsciiDigits(e.target.value))}
                  placeholder="أدخل الكود يدوياً أو اضغط توليد QR..."
                  className="spatial-input h-12 rounded-control px-4 text-base font-bold w-full font-number dir-ltr"
                />
                {form.errors.qrcode && (
                  <p className="text-xs text-destructive font-black">{form.errors.qrcode}</p>
                )}
              </div>
            </div>

            {/* Column 2: Pricing & Stock Threshold */}
            <div className="flex flex-col gap-5">
              {/* 3: Pricing */}
              <div className={sectionCardCls}>
                <h4 className={sectionHeaderCls}>
                  <span className="w-8 h-8 rounded-control bg-success/15 text-success border border-success/25 flex items-center justify-center shrink-0">
                    <CircleDollarSign className="w-4 h-4" />
                  </span>
                  <span className="text-foreground">تفاصيل التسعير والأسعار</span>
                </h4>

                {form.data.selling_type === 'tier_based' && (
                  <div className="flex flex-col gap-2.5">
                    <label className="text-xs sm:text-sm font-black text-foreground">
                      الفئة السعرية (التير)
                    </label>
                    {tiers.length === 0 ? (
                      <p className="text-xs font-bold text-muted-foreground py-3">
                        لا توجد فئات سعرية معرفة
                      </p>
                    ) : (
                      <div className="grid grid-cols-3 gap-2.5">
                        {tiers.map((t) => {
                          const selected = form.data.price_tier_id === String(t.id);
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => form.setData('price_tier_id', String(t.id))}
                              className={cn(
                                'h-12 px-3 rounded-control border legacy:border-2 text-sm sm:text-base font-black transition-all active:scale-95 cursor-pointer truncate',
                                selected
                                  ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                                  : 'legacy:bg-black/[0.03] dark:legacy:bg-white/[0.05] legacy:border-black/15 dark:legacy:border-white/15 modern:bg-card modern:border-borderSubtle text-foreground hover:border-primary/40 font-bold'
                              )}
                            >
                              {t.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {form.errors.price_tier_id && (
                      <p className="text-xs text-destructive font-black">
                        {form.errors.price_tier_id}
                      </p>
                    )}
                  </div>
                )}

                {selectedCat &&
                  form.data.selling_type === 'unit_priced' &&
                  !selectedCat.is_operational && (
                    <div className="flex flex-col gap-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs sm:text-sm font-black text-foreground">
                            سعر {unitLabels[selectedCat.unit]} — عادي
                          </label>
                          <div className="relative flex items-center">
                            <input
                              type="number"
                              step="any"
                              min="0"
                              dir="ltr"
                              value={form.data.price_per_unit_regular}
                              onChange={(e) =>
                                form.setData('price_per_unit_regular', toAsciiDigits(e.target.value))
                              }
                              className="spatial-input h-12 rounded-control px-4 pl-12 text-base font-bold w-full font-number"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                openPad(
                                  `سعر ${unitLabels[selectedCat.unit]} — عادي`,
                                  String(form.data.price_per_unit_regular || ''),
                                  (v) => form.setData('price_per_unit_regular', toAsciiDigits(v))
                                )
                              }
                              className="absolute left-1.5 w-9 h-9 rounded-control bg-primary/15 hover:bg-primary text-primary hover:text-primary-foreground flex items-center justify-center transition-colors cursor-pointer"
                              title="لوحة الأرقام"
                            >
                              <Calculator className="w-4 h-4" />
                            </button>
                          </div>
                          {form.errors.price_per_unit_regular && (
                            <p className="text-xs text-destructive font-black">
                              {form.errors.price_per_unit_regular}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs sm:text-sm font-black text-warning">
                            سعر {unitLabels[selectedCat.unit]} — أقل سعر
                          </label>
                          <div className="relative flex items-center">
                            <input
                              type="number"
                              step="any"
                              min="0"
                              dir="ltr"
                              value={form.data.price_per_unit_vip}
                              onChange={(e) =>
                                form.setData('price_per_unit_vip', toAsciiDigits(e.target.value))
                              }
                              className="spatial-input h-12 rounded-control px-4 pl-12 text-base font-bold w-full font-number"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                openPad(
                                  `سعر ${unitLabels[selectedCat.unit]} — أقل سعر`,
                                  String(form.data.price_per_unit_vip || ''),
                                  (v) => form.setData('price_per_unit_vip', toAsciiDigits(v))
                                )
                              }
                              className="absolute left-1.5 w-9 h-9 rounded-control bg-warning/15 hover:bg-warning text-warning hover:text-warning-foreground flex items-center justify-center transition-colors cursor-pointer"
                              title="لوحة الأرقام"
                            >
                              <Calculator className="w-4 h-4" />
                            </button>
                          </div>
                          {form.errors.price_per_unit_vip && (
                            <p className="text-xs text-destructive font-black">
                              {form.errors.price_per_unit_vip}
                            </p>
                          )}
                        </div>
                      </div>

                      {isOriginalPerfume && (
                        <div className="flex flex-col gap-4 pt-4 border-t border-borderSubtle">
                          <div className="flex flex-col gap-1.5">
                            <label className="text-xs sm:text-sm font-black text-foreground">
                              حجم العبوة الأصلية (مليلتر)
                            </label>
                            <div className="relative flex items-center">
                              <input
                                type="number"
                                step="any"
                                min="0.01"
                                dir="ltr"
                                value={form.data.bottle_volume}
                                onChange={(e) =>
                                  form.setData('bottle_volume', toAsciiDigits(e.target.value))
                                }
                                placeholder="100"
                                className="spatial-input h-12 rounded-control px-4 pl-12 text-base font-bold w-full font-number"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  openPad(
                                    'حجم العبوة الأصلية (مليلتر)',
                                    String(form.data.bottle_volume || ''),
                                    (v) => form.setData('bottle_volume', toAsciiDigits(v))
                                  )
                                }
                                className="absolute left-1.5 w-9 h-9 rounded-control bg-primary/15 hover:bg-primary text-primary hover:text-primary-foreground flex items-center justify-center transition-colors cursor-pointer"
                                title="لوحة الأرقام"
                              >
                                <Calculator className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div className="flex flex-col gap-1.5">
                              <label className="text-xs sm:text-sm font-black text-foreground">
                                سعر العبوة كاملة — عادي
                              </label>
                              <div className="relative flex items-center">
                                <input
                                  type="number"
                                  step="any"
                                  min="0"
                                  dir="ltr"
                                  value={form.data.full_bottle_regular}
                                  onChange={(e) =>
                                    form.setData(
                                      'full_bottle_regular',
                                      toAsciiDigits(e.target.value)
                                    )
                                  }
                                  className="spatial-input h-12 rounded-control px-4 pl-12 text-base font-bold w-full font-number"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    openPad(
                                      'سعر العبوة كاملة — عادي',
                                      String(form.data.full_bottle_regular || ''),
                                      (v) => form.setData('full_bottle_regular', toAsciiDigits(v))
                                    )
                                  }
                                  className="absolute left-1.5 w-9 h-9 rounded-control bg-primary/15 hover:bg-primary text-primary hover:text-primary-foreground flex items-center justify-center transition-colors cursor-pointer"
                                  title="لوحة الأرقام"
                                >
                                  <Calculator className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            <div className="flex flex-col gap-1.5">
                              <label className="text-xs sm:text-sm font-black text-warning">
                                سعر العبوة كاملة — أقل سعر
                              </label>
                              <div className="relative flex items-center">
                                <input
                                  type="number"
                                  step="any"
                                  min="0"
                                  dir="ltr"
                                  value={form.data.full_bottle_vip}
                                  onChange={(e) =>
                                    form.setData('full_bottle_vip', toAsciiDigits(e.target.value))
                                  }
                                  className="spatial-input h-12 rounded-control px-4 pl-12 text-base font-bold w-full font-number"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    openPad(
                                      'سعر العبوة كاملة — أقل سعر',
                                      String(form.data.full_bottle_vip || ''),
                                      (v) => form.setData('full_bottle_vip', toAsciiDigits(v))
                                    )
                                  }
                                  className="absolute left-1.5 w-9 h-9 rounded-control bg-warning/15 hover:bg-warning text-warning hover:text-warning-foreground flex items-center justify-center transition-colors cursor-pointer"
                                  title="لوحة الأرقام"
                                >
                                  <Calculator className="w-4 h-4" />
                                </button>
                              </div>
                              {form.errors.full_bottle_vip && (
                                <p className="text-xs text-destructive font-black">
                                  {form.errors.full_bottle_vip}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                {selectedCat?.is_operational && (
                  <p className="text-xs font-bold text-muted-foreground">
                    هذا التصنيف تشغيلي (داخلي) ولا يحتاج إلى تسعير بيع مباشر.
                  </p>
                )}
              </div>

              {/* 4: Min Stock Threshold */}
              <div className={sectionCardCls}>
                <h4 className={sectionHeaderCls}>
                  <span className="w-8 h-8 rounded-control bg-warning/15 text-warning border border-warning/25 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-4 h-4" />
                  </span>
                  <span className="text-foreground">إدارة المخزون والتنبيهات</span>
                </h4>

                <div className="flex flex-col gap-2">
                  <label className="text-xs sm:text-sm font-black text-foreground">
                    حد تنبيه نقصان المخزون
                  </label>
                  <div className="relative flex items-center">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      dir="ltr"
                      value={form.data.min_stock}
                      onChange={(e) => form.setData('min_stock', toAsciiDigits(e.target.value))}
                      placeholder="0"
                      className="spatial-input h-12 rounded-control px-4 pl-12 text-base font-bold w-full font-number"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        openPad(
                          'حد تنبيه نقصان المخزون',
                          String(form.data.min_stock || ''),
                          (v) => form.setData('min_stock', toAsciiDigits(v))
                        )
                      }
                      className="absolute left-1.5 w-9 h-9 rounded-control bg-primary/15 hover:bg-primary text-primary hover:text-primary-foreground flex items-center justify-center transition-colors cursor-pointer"
                      title="لوحة الأرقام"
                    >
                      <Calculator className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-5 sm:p-6 border-t border-borderSubtle bg-transparent modern:bg-surface-subtle flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={form.processing || isDuplicateName}
            className={cn(
              buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
              'flex-1 cursor-pointer disabled:opacity-50'
            )}
          >
            <Check className="w-5 h-5" />
            {form.processing
              ? 'جاري الحفظ...'
              : isEdit
                ? 'تحديث بيانات المنتج'
                : 'إضافة المنتج إلى النظام'}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={form.processing}
            className={cn(
              buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
              'cursor-pointer disabled:opacity-50'
            )}
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
