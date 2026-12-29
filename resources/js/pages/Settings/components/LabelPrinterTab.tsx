import { FormEvent } from 'react';
import { Check, ChevronRight, Printer, RefreshCw, RotateCw } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import Barcode from 'react-barcode';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    NodePrinterInfo,
    PRESET_LABEL_SIZES,
    SettingsFormData,
    SettingsProductItem,
    toEan13,
} from '../types';

interface LabelPrinterTabProps {
    data: SettingsFormData;
    processing: boolean;
    products: SettingsProductItem[];
    nodePrinters: NodePrinterInfo[];
    loadingPrinters: boolean;
    selectedLabelPrinter: string;
    labelTab: 'ean13' | 'serial' | 'classic';
    selectedProductId: string;
    testValue: string;
    sampleProductName: string;
    samplePrice: string;
    labelOffsetX: string;
    labelOffsetY: string;
    labelCopies: string;
    printingNode: boolean;
    nodePrintStatus: { type: 'success' | 'error'; msg: string } | null;
    onBack: () => void;
    onFieldChange: (field: keyof SettingsFormData, value: string) => void;
    onSelectLabelPrinter: (printerName: string) => void;
    onLabelTabChange: (tab: 'ean13' | 'serial' | 'classic') => void;
    onProductSelect: (productId: string) => void;
    onTestValueChange: (val: string) => void;
    onSampleProductNameChange: (val: string) => void;
    onSamplePriceChange: (val: string) => void;
    onLabelOffsetXChange: (val: string) => void;
    onLabelOffsetYChange: (val: string) => void;
    onLabelCopiesChange: (val: string) => void;
    onFetchPrinters: () => void;
    onNodeLabelPrint: () => void;
    onSubmit: (e: FormEvent) => void;
}

export function LabelPrinterTab({
    data,
    processing,
    products,
    nodePrinters,
    loadingPrinters,
    selectedLabelPrinter,
    labelTab,
    selectedProductId,
    testValue,
    sampleProductName,
    samplePrice,
    labelOffsetX,
    labelOffsetY,
    labelCopies,
    printingNode,
    nodePrintStatus,
    onBack,
    onFieldChange,
    onSelectLabelPrinter,
    onLabelTabChange,
    onProductSelect,
    onTestValueChange,
    onSampleProductNameChange,
    onSamplePriceChange,
    onLabelOffsetXChange,
    onLabelOffsetYChange,
    onLabelCopiesChange,
    onFetchPrinters,
    onNodeLabelPrint,
    onSubmit,
}: LabelPrinterTabProps) {
    const labelW = Math.max(15, Number(data.label_width_mm) || 38);
    const labelH = Math.max(15, Number(data.label_height_mm) || 25);
    const rotation = Number(data.label_rotation) || 0;
    const isRotated90 = rotation === 90 || rotation === 270;
    const previewScale = Math.min(6.2, 240 / Math.max(labelW, labelH));
    const previewW = Math.round(labelW * previewScale);
    const previewH = Math.round(labelH * previewScale);
    const selectedPrinterObj = nodePrinters.find((p) => p.name === selectedLabelPrinter);

    const handleQuickRotate = () => {
        const nextRot = ((rotation + 90) % 360) as 0 | 90 | 180 | 270;
        onFieldChange('label_rotation', String(nextRot));
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-2.5 sm:gap-3">
                <button
                    type="button"
                    onClick={onBack}
                    className={cn(
                        buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
                        'flex-1 lg:flex-none lg:w-9 lg:px-0 !h-9 sm:!h-10 !text-xs sm:!text-sm gap-1.5 justify-center modern:rounded-none modern:shadow-none cursor-pointer shrink-0'
                    )}
                >
                    <ChevronRight className="w-4 h-4 shrink-0" />
                    <span className="lg:hidden">رجوع</span>
                </button>
                <div className="text-right min-w-0 flex-[2] lg:flex-none">
                    <h2 className="text-lg sm:text-xl font-black text-foreground truncate">
                        استوديو طباعة الملصقات
                    </h2>
                    <p className="hidden sm:block text-xs sm:text-sm font-semibold text-muted-foreground">
                        تصميم ومعاينة ملصقات المنتجات (EAN-13 / QR / كلاسيك) وضبط الطابعة والمقاسات بالمليمتر
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
                <div className="sticky top-6 space-y-5 lg:col-span-5">
                    <SpatialCard className="p-6" hideHeader>
                        <div className="mb-4 flex items-center justify-between border-b border-borderSubtle pb-3">
                            <span className="flex items-center gap-1.5 text-sm font-black text-foreground">
                                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-primary" />
                                معاينة الملصق المباشرة
                            </span>
                            <div className="flex items-center gap-2">
                                <span className="rounded-control border border-borderSubtle bg-surface-subtle px-2.5 py-0.5 font-mono text-[11px] font-bold text-muted-foreground">
                                    {labelW}×{labelH} mm
                                </span>
                                <button
                                    type="button"
                                    onClick={handleQuickRotate}
                                    title="تدوير 90 درجة"
                                    className={cn(
                                        buttonVariants({ variant: 'dashboard-soft', size: 'dashboard-xs' }),
                                        'cursor-pointer gap-1'
                                    )}
                                >
                                    <RotateCw className="w-3.5 h-3.5" />
                                    <span>{rotation}°</span>
                                </button>
                            </div>
                        </div>

                        <div className="mb-4 space-y-3">
                            <div>
                                <label className="mb-1 block text-xs font-bold text-muted-foreground">
                                    اختر منتجاً للمعاينة والطباعة التجريبية:
                                </label>
                                <select
                                    value={selectedProductId}
                                    onChange={(e) => onProductSelect(e.target.value)}
                                    className="spatial-input w-full rounded-control px-3 py-2 text-xs font-bold"
                                >
                                    <option value="">-- منتج تجريبي مخصص --</option>
                                    {products.map((p) => (
                                        <option key={p.id} value={String(p.id)}>
                                            {p.name} ({p.qrcode || `#${p.id}`})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                                <div className="col-span-2">
                                    <label className="mb-1 block text-[11px] font-bold text-muted-foreground">اسم الصنف:</label>
                                    <input
                                        type="text"
                                        value={sampleProductName}
                                        onChange={(e) => onSampleProductNameChange(e.target.value)}
                                        className="spatial-input w-full rounded-control px-2.5 py-1.5 text-xs font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-[11px] font-bold text-muted-foreground">السعر:</label>
                                    <input
                                        type="text"
                                        value={samplePrice}
                                        onChange={(e) => onSamplePriceChange(e.target.value)}
                                        className="spatial-input w-full rounded-control px-2.5 py-1.5 text-xs font-bold"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block text-[11px] font-bold text-muted-foreground">
                                    قيمة الباركود / الكود التسلسلي:
                                </label>
                                <input
                                    type="text"
                                    value={testValue}
                                    onChange={(e) => onTestValueChange(e.target.value)}
                                    dir="ltr"
                                    className="spatial-input w-full rounded-control px-2.5 py-1.5 text-left font-mono text-xs font-bold"
                                />
                            </div>
                        </div>

                        <div className="flex min-h-[240px] items-center justify-center overflow-auto rounded-card border border-borderSubtle bg-surface-subtle p-6 shadow-inner">
                            <div
                                className="relative flex flex-col items-center justify-between overflow-hidden rounded-sm border border-dashed border-neutral-400 bg-white p-2 text-center text-black shadow-md transition-all"
                                style={{
                                    width: `${isRotated90 ? previewH : previewW}px`,
                                    height: `${isRotated90 ? previewW : previewH}px`,
                                    transform: `rotate(${rotation}deg)`,
                                }}
                                dir="rtl"
                            >
                                <div className="w-full">
                                    {data.label_show_store_name === '1' && (
                                        <div className="truncate text-[9px] font-bold text-neutral-700">
                                            {data.store_name || 'اسم المتجر'}
                                        </div>
                                    )}
                                    <div
                                        className="truncate font-black leading-tight text-black"
                                        style={{ fontSize: `${Math.max(8, Number(data.label_title_font_size) || 12)}px` }}
                                    >
                                        {sampleProductName || 'اسم المنتج'}
                                    </div>
                                </div>

                                <div className="my-auto flex items-center justify-center">
                                    {labelTab === 'ean13' ? (
                                        <div className="max-w-full overflow-hidden">
                                            <Barcode
                                                value={toEan13(testValue)}
                                                format="EAN13"
                                                width={1.3}
                                                height={Math.max(24, Math.round(previewH * 0.34))}
                                                displayValue={data.label_show_code_text === '1'}
                                                fontSize={10}
                                                margin={0}
                                                background="#ffffff"
                                                lineColor="#000000"
                                            />
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center gap-0.5">
                                            <QRCodeSVG
                                                value={
                                                    labelTab === 'serial'
                                                        ? `SN:${testValue || '000001'}`
                                                        : `${sampleProductName} | ${testValue}`
                                                }
                                                size={Math.min(
                                                    Math.max(28, Math.round((Number(data.label_qr_size) || 16) * previewScale * 0.75)),
                                                    previewH * 0.55
                                                )}
                                                bgColor="#ffffff"
                                                fgColor="#000000"
                                            />
                                            {data.label_show_code_text === '1' && (
                                                <span className="font-mono text-[8px] font-bold tracking-wider text-black">
                                                    {testValue}
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {data.label_show_price === '1' && (
                                    <div className="w-full border-t border-neutral-200 pt-0.5 text-[11px] font-black text-black">
                                        {samplePrice || `0.00 ${CURRENCY_LABEL}`}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="mt-4 space-y-3 border-t border-borderSubtle pt-4">
                            <div className="grid grid-cols-3 gap-2">
                                <div>
                                    <label className="mb-1 block text-[11px] font-bold text-muted-foreground">إزاحة X (mm)</label>
                                    <input
                                        type="number"
                                        value={labelOffsetX}
                                        onChange={(e) => onLabelOffsetXChange(e.target.value)}
                                        className="spatial-input w-full rounded-control px-2 py-1.5 text-center text-xs font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-[11px] font-bold text-muted-foreground">إزاحة Y (mm)</label>
                                    <input
                                        type="number"
                                        value={labelOffsetY}
                                        onChange={(e) => onLabelOffsetYChange(e.target.value)}
                                        className="spatial-input w-full rounded-control px-2 py-1.5 text-center text-xs font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-[11px] font-bold text-muted-foreground">عدد النسخ</label>
                                    <input
                                        type="number"
                                        min="1"
                                        max="50"
                                        value={labelCopies}
                                        onChange={(e) => onLabelCopiesChange(e.target.value)}
                                        className="spatial-input w-full rounded-control px-2 py-1.5 text-center text-xs font-bold"
                                    />
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={onNodeLabelPrint}
                                disabled={printingNode}
                                className={cn(
                                    buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                                    'w-full cursor-pointer gap-2'
                                )}
                            >
                                {printingNode ? (
                                    <>
                                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                                        جاري إرسال الملصق للطابعة...
                                    </>
                                ) : (
                                    <>
                                        <Printer className="w-4 h-4" />
                                        <span>طباعة ملصق تجريبي الآن ({labelCopies} نسخة)</span>
                                    </>
                                )}
                            </button>

                            {nodePrintStatus && (
                                <div
                                    className={cn(
                                        'rounded-control border p-3 text-xs font-bold',
                                        nodePrintStatus.type === 'success'
                                            ? 'border-success/40 bg-success/10 text-success-text'
                                            : 'border-destructive/40 bg-destructive/10 text-destructive-text'
                                    )}
                                >
                                    {nodePrintStatus.msg}
                                </div>
                            )}
                        </div>
                    </SpatialCard>
                </div>

                <form onSubmit={onSubmit} className="space-y-6 lg:col-span-7">
                    <SpatialCard className="p-6" hideHeader>
                        <div className="mb-4 flex items-center justify-between border-b border-borderSubtle pb-4">
                            <h3 className="flex items-center gap-2 text-lg font-black text-foreground">
                                <span className="h-6 w-2 rounded-full bg-primary" />
                                طابعة الملصقات ونظام التشغيل
                            </h3>
                            <button
                                type="button"
                                onClick={onFetchPrinters}
                                disabled={loadingPrinters}
                                className={cn(
                                    buttonVariants({ variant: 'dashboard-soft', size: 'dashboard-xs' }),
                                    'cursor-pointer gap-1.5'
                                )}
                            >
                                <RefreshCw className={cn('w-3.5 h-3.5', loadingPrinters && 'animate-spin')} />
                                <span>{loadingPrinters ? 'جاري البحث...' : 'تحديث الطابعات'}</span>
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="mb-1.5 block text-xs font-black text-foreground">
                                    اختر طابعة الملصقات (Label Printer)
                                </label>
                                <select
                                    value={selectedLabelPrinter}
                                    onChange={(e) => onSelectLabelPrinter(e.target.value)}
                                    className="spatial-input w-full rounded-control px-4 py-2.5 text-sm font-bold"
                                >
                                    <option value="">-- اختر الطابعة من القائمة --</option>
                                    {nodePrinters.map((p) => (
                                        <option key={p.name} value={p.name}>
                                            {p.name} - {p.port}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-1.5 block text-xs font-black text-foreground">
                                    أو اكتب اسم الطابعة يدوياً
                                </label>
                                <input
                                    type="text"
                                    value={selectedLabelPrinter}
                                    onChange={(e) => onSelectLabelPrinter(e.target.value)}
                                    placeholder="مثال: Xprinter XP-365B أو Godex G500"
                                    dir="ltr"
                                    className="spatial-input w-full rounded-control px-4 py-2.5 text-left font-mono text-sm font-bold"
                                />
                            </div>

                            {selectedPrinterObj?.forms && selectedPrinterObj.forms.length > 0 && (
                                <div className="rounded-card border border-borderSubtle bg-surface-subtle p-3">
                                    <p className="mb-2 text-xs font-black text-foreground">
                                        أحجام الورق المسجلة في تعريف الطابعة (Stock Forms):
                                    </p>
                                    <div className="flex flex-wrap gap-1.5">
                                        {selectedPrinterObj.forms.map((form) => {
                                            const match = form.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/i);
                                            return (
                                                <button
                                                    key={form}
                                                    type="button"
                                                    onClick={() => {
                                                        if (match) {
                                                            onFieldChange('label_width_mm', String(Math.round(Number(match[1]))));
                                                            onFieldChange('label_height_mm', String(Math.round(Number(match[2]))));
                                                        }
                                                    }}
                                                    className={cn(
                                                        buttonVariants({ variant: 'outline', size: 'sm' }),
                                                        'h-7 rounded-control px-2.5 text-[11px] font-bold'
                                                    )}
                                                >
                                                    {form}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </SpatialCard>

                    <SpatialCard className="p-6" hideHeader>
                        <h3 className="mb-4 flex items-center gap-2 border-b border-borderSubtle pb-4 text-lg font-black text-foreground">
                            <span className="h-6 w-2 rounded-full bg-primary" />
                            نوع الرمز وأبعاد الملصق (mm)
                        </h3>

                        <div className="space-y-5">
                            <div>
                                <label className="mb-2 block text-xs font-black text-foreground">نمط الملصق في المعاينة:</label>
                                <div className="grid grid-cols-3 gap-2">
                                    {[
                                        { id: 'ean13' as const, label: 'باركود EAN-13' },
                                        { id: 'serial' as const, label: 'QR تسلسلي' },
                                        { id: 'classic' as const, label: 'QR كلاسيك' },
                                    ].map((tab) => (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => onLabelTabChange(tab.id)}
                                            className={cn(
                                                buttonVariants({ variant: labelTab === tab.id ? 'default' : 'outline' }),
                                                'rounded-control py-2 text-xs font-black'
                                            )}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="mb-2 block text-xs font-black text-foreground">مقاسات جاهزة شائعة:</label>
                                <div className="flex flex-wrap gap-2">
                                    {PRESET_LABEL_SIZES.map((preset) => {
                                        const isActive =
                                            Number(data.label_width_mm) === preset.w && Number(data.label_height_mm) === preset.h;
                                        return (
                                            <button
                                                key={preset.label}
                                                type="button"
                                                onClick={() => {
                                                    onFieldChange('label_width_mm', String(preset.w));
                                                    onFieldChange('label_height_mm', String(preset.h));
                                                }}
                                                className={cn(
                                                    buttonVariants({ variant: isActive ? 'default' : 'outline', size: 'sm' }),
                                                    'rounded-control text-xs font-bold'
                                                )}
                                            >
                                                {preset.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-4">
                                <div>
                                    <label className="mb-1.5 block text-xs font-black text-foreground">العرض (mm)</label>
                                    <input
                                        type="number"
                                        min="15"
                                        max="150"
                                        value={data.label_width_mm}
                                        onChange={(e) => onFieldChange('label_width_mm', e.target.value)}
                                        className="spatial-input w-full rounded-control px-3 py-2 text-center text-sm font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1.5 block text-xs font-black text-foreground">الارتفاع (mm)</label>
                                    <input
                                        type="number"
                                        min="15"
                                        max="150"
                                        value={data.label_height_mm}
                                        onChange={(e) => onFieldChange('label_height_mm', e.target.value)}
                                        className="spatial-input w-full rounded-control px-3 py-2 text-center text-sm font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1.5 block text-xs font-black text-foreground">الدوران (درجة)</label>
                                    <select
                                        value={data.label_rotation}
                                        onChange={(e) => onFieldChange('label_rotation', e.target.value)}
                                        className="spatial-input w-full rounded-control px-3 py-2 text-center text-sm font-bold"
                                    >
                                        <option value="0">0°</option>
                                        <option value="90">90°</option>
                                        <option value="180">180°</option>
                                        <option value="270">270°</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-3 border-t border-borderSubtle pt-4 sm:grid-cols-3">
                                <label className="flex cursor-pointer items-center gap-2 rounded-control border border-borderSubtle bg-surface-subtle p-3 text-xs font-bold text-foreground">
                                    <input
                                        type="checkbox"
                                        checked={data.label_show_store_name === '1'}
                                        onChange={(e) => onFieldChange('label_show_store_name', e.target.checked ? '1' : '0')}
                                        className="h-4 w-4 accent-primary"
                                    />
                                    عرض اسم المتجر
                                </label>
                                <label className="flex cursor-pointer items-center gap-2 rounded-control border border-borderSubtle bg-surface-subtle p-3 text-xs font-bold text-foreground">
                                    <input
                                        type="checkbox"
                                        checked={data.label_show_price === '1'}
                                        onChange={(e) => onFieldChange('label_show_price', e.target.checked ? '1' : '0')}
                                        className="h-4 w-4 accent-primary"
                                    />
                                    عرض السعر
                                </label>
                                <label className="flex cursor-pointer items-center gap-2 rounded-control border border-borderSubtle bg-surface-subtle p-3 text-xs font-bold text-foreground">
                                    <input
                                        type="checkbox"
                                        checked={data.label_show_code_text === '1'}
                                        onChange={(e) => onFieldChange('label_show_code_text', e.target.checked ? '1' : '0')}
                                        className="h-4 w-4 accent-primary"
                                    />
                                    عرض نص الكود
                                </label>
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div>
                                    <div className="mb-1 flex justify-between text-xs font-bold">
                                        <span className="text-foreground">حجم رمز QR</span>
                                        <span className="font-mono text-primary">{data.label_qr_size}mm</span>
                                    </div>
                                    <input
                                        type="range"
                                        min="5"
                                        max="60"
                                        value={Math.min(60, Math.max(5, Number(data.label_qr_size) || 16))}
                                        onChange={(e) => onFieldChange('label_qr_size', e.target.value)}
                                        className="w-full accent-primary"
                                    />
                                </div>
                                <div>
                                    <div className="mb-1 flex justify-between text-xs font-bold">
                                        <span className="text-foreground">حجم خط اسم المنتج</span>
                                        <span className="font-mono text-primary">{data.label_title_font_size}pt</span>
                                    </div>
                                    <input
                                        type="range"
                                        min="4"
                                        max="30"
                                        value={Math.min(30, Math.max(4, Number(data.label_title_font_size) || 10))}
                                        onChange={(e) => onFieldChange('label_title_font_size', e.target.value)}
                                        className="w-full accent-primary"
                                    />
                                </div>
                            </div>
                        </div>
                    </SpatialCard>

                    <div className="flex justify-end gap-3 pt-2">
                        <button
                            type="submit"
                            disabled={processing}
                            className={cn(
                                buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                                'w-full sm:w-auto justify-center !h-10 !px-6 !text-sm gap-2 modern:rounded-none modern:shadow-none cursor-pointer'
                            )}
                        >
                            {processing ? (
                                <>
                                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                                    جاري الحفظ...
                                </>
                            ) : (
                                <>
                                    <Check className="w-4 h-4" />
                                    حفظ إعدادات الملصقات الافتراضية
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
