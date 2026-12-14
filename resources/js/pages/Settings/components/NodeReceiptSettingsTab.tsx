import { ChangeEvent, FormEvent } from 'react';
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
            <div className="flex flex-wrap items-center justify-between gap-4">
                <button
                    type="button"
                    onClick={onBack}
                    className={cn(buttonVariants({ variant: 'outline' }), 'gap-2 rounded-control px-4 py-2 font-bold')}
                >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                    </svg>
                    العودة لإعدادات النظام
                </button>
                <div className="text-right">
                    <h2 className="text-xl font-black text-foreground">الفواتير الحرارية (Node.js Direct Print)</h2>
                    <p className="text-xs font-medium text-muted-foreground">
                        رسم حراري فائق الدقة باللغة العربية والطباعة المباشرة عبر طابعة ويندوز الافتراضية
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
                <form onSubmit={onSubmit} className="space-y-6 lg:col-span-7">
                    <SpatialCard className="p-6" hideHeader>
                        <div className="mb-4 flex items-center justify-between border-b border-borderSubtle pb-4">
                            <h3 className="flex items-center gap-2 text-lg font-black text-foreground">
                                <span className="h-6 w-2 rounded-full bg-primary" />
                                إعدادات طابعة الويندوز (Node.js)
                            </h3>
                            <button
                                type="button"
                                onClick={onFetchPrinters}
                                disabled={loadingPrinters}
                                className={cn(
                                    buttonVariants({ variant: 'outline', size: 'sm' }),
                                    'gap-1.5 rounded-control text-xs font-bold'
                                )}
                            >
                                {loadingPrinters ? 'جاري البحث...' : '🔄 تحديث الطابعات'}
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="mb-1.5 block text-xs font-black text-foreground">
                                    الطابعة الحرارية الافتراضية للنظام (Windows Printer Name)
                                </label>
                                <select
                                    value={selectedNodePrinter}
                                    onChange={(e) => onSelectNodePrinter(e.target.value)}
                                    className="spatial-input w-full rounded-control px-4 py-2.5 text-sm font-bold"
                                >
                                    <option value="">-- اختر الطابعة من القائمة (أو اتركه فارغاً للتلقائي) --</option>
                                    {nodePrinters.map((p) => (
                                        <option key={p.name} value={p.name}>
                                            {p.name} - {p.port}
                                        </option>
                                    ))}
                                </select>
                                {errors.node_printer_name && (
                                    <p className="mt-1 text-xs font-bold text-destructive-text">{errors.node_printer_name}</p>
                                )}
                            </div>

                            <div>
                                <label className="mb-1.5 block text-xs font-black text-foreground">
                                    أو اكتب اسم الطابعة يدوياً كما يظهر في لوحة التحكم
                                </label>
                                <input
                                    type="text"
                                    value={selectedNodePrinter}
                                    onChange={(e) => onSelectNodePrinter(e.target.value)}
                                    placeholder="مثال: XP-80C أو POS-80"
                                    dir="ltr"
                                    className="spatial-input w-full rounded-control px-4 py-2.5 text-left font-mono text-sm font-bold"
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
                                buttonVariants({ variant: 'default', size: 'lg' }),
                                'gap-2 rounded-control px-8 font-black shadow-sm'
                            )}
                        >
                            {processing ? (
                                <>
                                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                                    جاري الحفظ...
                                </>
                            ) : (
                                <>
                                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                    </svg>
                                    حفظ إعدادات النظام ومزامنة الطابعة
                                </>
                            )}
                        </button>
                    </div>
                </form>

                <div className="sticky top-6 space-y-4 lg:col-span-5">
                    <SpatialCard className="p-6" hideHeader>
                        <div className="mb-4 flex items-center justify-between">
                            <span className="flex items-center gap-1.5 text-sm font-black text-foreground">
                                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-primary" />
                                معاينة محرك Node.js الحقيقية (Canvas)
                            </span>
                            <span className="rounded-control border border-borderSubtle bg-surface-subtle px-2.5 py-0.5 text-[11px] font-bold text-muted-foreground">
                                80mm PNG
                            </span>
                        </div>

                        <div className="mb-4 flex items-end gap-2">
                            <div className="flex-1">
                                <label className="mb-1 block text-xs font-bold text-muted-foreground">رقم الفاتورة للمعاينة:</label>
                                <input
                                    type="number"
                                    value={previewInvoiceId}
                                    onChange={(e) => onPreviewInvoiceIdChange(e.target.value)}
                                    min="1"
                                    placeholder="مثال: 1"
                                    className="spatial-input w-full rounded-control px-3 py-2 text-center text-sm font-bold"
                                />
                            </div>
                            <button
                                type="button"
                                onClick={onFetchNodePreview}
                                disabled={loadingPreview}
                                className={cn(
                                    buttonVariants({ variant: 'secondary' }),
                                    'rounded-control px-4 py-2 text-sm font-black'
                                )}
                            >
                                {loadingPreview ? 'جاري التوليد...' : '👁️ عرض المعاينة'}
                            </button>
                            <button
                                type="button"
                                onClick={onNodePrint}
                                disabled={printingNode}
                                className={cn(
                                    buttonVariants({ variant: 'default' }),
                                    'rounded-control px-4 py-2 text-sm font-black'
                                )}
                            >
                                {printingNode ? 'جاري الإرسال...' : '🖨️ طباعة تجريبية'}
                            </button>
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
                                <div className="text-center text-xs font-medium text-muted-foreground">
                                    <p className="mb-1 text-2xl">🧾</p>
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
