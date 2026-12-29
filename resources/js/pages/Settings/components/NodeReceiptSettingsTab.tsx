import { ChangeEvent, FormEvent } from 'react';
import { Check, ChevronRight, Eye, Printer, Receipt, RefreshCw } from 'lucide-react';
import { StoreReceiptFields } from './StoreReceiptFields';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { NodePrinterInfo, SettingsFormData } from '../types';

interface NodeReceiptSettingsTabProps {
    data: SettingsFormData;
    errors: Partial<Record<keyof SettingsFormData, string>>;
    processing: boolean;
    previewLogo: string;
    nodePrinters: NodePrinterInfo[];
    loadingPrinters: boolean;
    selectedNodePrinter: string;
    previewInvoiceId: string;
    nodePreviewImg: string | null;
    loadingPreview: boolean;
    printingNode: boolean;
    nodePrintStatus: { type: 'success' | 'error'; msg: string } | null;
    onBack: () => void;
    onFieldChange: (field: keyof SettingsFormData, value: string) => void;
    onLogoChange: (e: ChangeEvent<HTMLInputElement>) => void;
    onSelectNodePrinter: (printerName: string) => void;
    onPreviewInvoiceIdChange: (value: string) => void;
    onFetchPrinters: () => void;
    onFetchNodePreview: () => void;
    onNodePrint: () => void;
    onSubmit: (e: FormEvent) => void;
}

export function NodeReceiptSettingsTab({
    data,
    errors,
    processing,
    previewLogo,
    nodePrinters,
    loadingPrinters,
    selectedNodePrinter,
    previewInvoiceId,
    nodePreviewImg,
    loadingPreview,
    printingNode,
    nodePrintStatus,
    onBack,
    onFieldChange,
    onLogoChange,
    onSelectNodePrinter,
    onPreviewInvoiceIdChange,
    onFetchPrinters,
    onFetchNodePreview,
    onNodePrint,
    onSubmit,
}: NodeReceiptSettingsTabProps) {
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
                        الفواتير الحرارية (Node.js)
                    </h2>
                    <p className="hidden sm:block text-xs sm:text-sm font-semibold text-muted-foreground">
                        رسم حراري فائق الدقة باللغة العربية والطباعة المباشرة عبر طابعة ويندوز الافتراضية
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
                <form onSubmit={onSubmit} className="space-y-6 lg:col-span-7">
                    <SpatialCard
                        title="إعدادات طابعة الويندوز (Node.js)"
                        icon={<Printer className="w-5 h-5 text-primary" />}
                        action={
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
                        }
                    >
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="flex flex-col gap-1.5">
                                <label className="text-xs sm:text-sm font-black text-foreground">
                                    الطابعة الحرارية الافتراضية
                                </label>
                                <select
                                    value={selectedNodePrinter}
                                    onChange={(e) => onSelectNodePrinter(e.target.value)}
                                    className="spatial-input h-10 w-full rounded-control px-3 text-xs sm:text-sm font-bold"
                                >
                                    <option value="">-- اختر الطابعة (أو التلقائي) --</option>
                                    {nodePrinters.map((p) => (
                                        <option key={p.name} value={p.name}>
                                            {p.name} - {p.port}
                                        </option>
                                    ))}
                                </select>
                                {errors.node_printer_name && (
                                    <p className="text-xs font-bold text-destructive-text">{errors.node_printer_name}</p>
                                )}
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label className="text-xs sm:text-sm font-black text-foreground">
                                    أو اسم الطابعة يدوياً
                                </label>
                                <input
                                    type="text"
                                    value={selectedNodePrinter}
                                    onChange={(e) => onSelectNodePrinter(e.target.value)}
                                    placeholder="مثال: XP-80C أو POS-80"
                                    dir="ltr"
                                    className="spatial-input h-10 w-full rounded-control px-3 text-left font-mono text-xs sm:text-sm font-bold"
                                />
                            </div>
                        </div>
                    </SpatialCard>

                    <StoreReceiptFields
                        data={data}
                        errors={errors}
                        previewLogo={previewLogo}
                        onFieldChange={onFieldChange}
                        onLogoChange={onLogoChange}
                    />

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
                                    حفظ إعدادات النظام ومزامنة الطابعة
                                </>
                            )}
                        </button>
                    </div>
                </form>

                <div className="sticky top-6 space-y-4 lg:col-span-5">
                    <SpatialCard
                        title="معاينة محرك Node.js (Canvas)"
                        icon={<Eye className="w-5 h-5 text-primary" />}
                        action={
                            <span className="rounded-badge border border-borderSubtle bg-surface-subtle px-2.5 py-0.5 font-number text-[11px] font-bold text-muted-foreground">
                                80mm PNG
                            </span>
                        }
                    >
                        <div className="mb-4 flex flex-col gap-3">
                            <div className="flex flex-col gap-1.5">
                                <label
                                    htmlFor="preview-invoice-id"
                                    className="text-xs sm:text-sm font-black text-foreground"
                                >
                                    رقم الفاتورة للمعاينة والطباعة التجريبية
                                </label>
                                <input
                                    id="preview-invoice-id"
                                    type="number"
                                    value={previewInvoiceId}
                                    onChange={(e) => onPreviewInvoiceIdChange(e.target.value)}
                                    min="1"
                                    placeholder="مثال: 1"
                                    className="spatial-input h-10 w-full rounded-control px-3.5 text-center font-number text-sm font-black"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-2.5">
                                <button
                                    type="button"
                                    onClick={onFetchNodePreview}
                                    disabled={loadingPreview}
                                    className={cn(
                                        buttonVariants({ variant: 'dashboard-soft', size: 'dashboard-sm' }),
                                        'w-full cursor-pointer gap-1.5'
                                    )}
                                >
                                    <Eye className="h-4 w-4 shrink-0" />
                                    <span>{loadingPreview ? 'جاري التوليد...' : 'عرض المعاينة'}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={onNodePrint}
                                    disabled={printingNode}
                                    className={cn(
                                        buttonVariants({ variant: 'dashboard-primary', size: 'dashboard-sm' }),
                                        'w-full cursor-pointer gap-1.5'
                                    )}
                                >
                                    <Printer className="h-4 w-4 shrink-0" />
                                    <span>{printingNode ? 'جاري الإرسال...' : 'طباعة تجريبية'}</span>
                                </button>
                            </div>
                        </div>

                        {nodePrintStatus && (
                            <div
                                className={cn(
                                    'mb-4 rounded-control border p-3 text-xs font-bold',
                                    nodePrintStatus.type === 'success'
                                        ? 'border-success/40 bg-success/10 text-success-text'
                                        : 'border-destructive/40 bg-destructive/10 text-destructive-text'
                                )}
                            >
                                {nodePrintStatus.msg}
                            </div>
                        )}

                        <div className="flex min-h-[300px] items-center justify-center overflow-x-auto rounded-card border border-borderSubtle bg-surface-subtle p-4 shadow-inner">
                            {loadingPreview ? (
                                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                                    <span className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                                    <span className="text-xs font-bold">جاري الرسم بواسطة Node Canvas...</span>
                                </div>
                            ) : nodePreviewImg ? (
                                <img
                                    src={nodePreviewImg}
                                    alt="Node.js Receipt Preview"
                                    className="w-[300px] rounded border border-borderSubtle bg-white shadow-md"
                                />
                            ) : (
                                <div className="flex flex-col items-center gap-2 text-center text-xs font-medium text-muted-foreground">
                                    <Receipt className="w-8 h-8 text-muted-foreground/60" />
                                    <p>اضغط على "عرض المعاينة" لرؤية الصورة النهائية المرسومة بواسطة Node.js</p>
                                </div>
                            )}
                        </div>
                    </SpatialCard>
                </div>
            </div>
        </div>
    );
}
