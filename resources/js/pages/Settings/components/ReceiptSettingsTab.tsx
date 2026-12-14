import { ChangeEvent, FormEvent } from 'react';
import { StoreReceiptFields } from './StoreReceiptFields';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { SettingsFormData } from '../types';

interface ReceiptSettingsTabProps {
    data: SettingsFormData;
    errors: Partial<Record<keyof SettingsFormData, string>>;
    processing: boolean;
    previewLogo: string;
    onBack: () => void;
    onFieldChange: (field: keyof SettingsFormData, value: string) => void;
    onLogoChange: (e: ChangeEvent<HTMLInputElement>) => void;
    onSubmit: (e: FormEvent) => void;
}

export function ReceiptSettingsTab({
    data,
    errors,
    processing,
    previewLogo,
    onBack,
    onFieldChange,
    onLogoChange,
    onSubmit,
}: ReceiptSettingsTabProps) {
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
                    <h2 className="text-xl font-black text-foreground">تخصيص وتصميم الفاتورة الحرارية (80mm)</h2>
                    <p className="text-xs font-medium text-muted-foreground">
                        ضبط الشعار والهوية والرسائل الترويجية للفواتير المطبوعة
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
                <form onSubmit={onSubmit} className="space-y-6 lg:col-span-7">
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
                                    حفظ الإعدادات وتحديث التصميم
                                </>
                            )}
                        </button>
                    </div>
                </form>

                <div className="sticky top-6 lg:col-span-5">
                    <SpatialCard className="p-6" hideHeader>
                        <div className="mb-4 flex items-center justify-between">
                            <span className="flex items-center gap-1.5 text-sm font-black text-foreground">
                                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-primary" />
                                معاينة حية للفاتورة الحرارية (80mm)
                            </span>
                            <span className="rounded-control border border-borderSubtle bg-surface-subtle px-2.5 py-0.5 text-[11px] font-bold text-muted-foreground">
                                ورق 80 ملم
                            </span>
                        </div>

                        <div className="flex justify-center overflow-x-auto rounded-card border border-borderSubtle bg-surface-subtle p-4 shadow-inner">
                            <div
                                className="w-[300px] border border-black bg-white p-4 font-mono text-[11px] leading-snug text-black shadow-md"
                                dir="rtl"
                            >
                                <div className="mb-2 border-b-2 border-black pb-2 text-center">
                                    {previewLogo && (
                                        <img
                                            src={previewLogo}
                                            alt="Logo"
                                            className="mx-auto mb-1.5 max-h-16 max-w-[140px] object-contain"
                                        />
                                    )}
                                    <div className="text-[16px] font-black tracking-tight">{data.store_name || 'اسم المتجر'}</div>
                                    {data.store_subname && <div className="mt-0.5 text-[10px] font-bold">{data.store_subname}</div>}
                                    {data.store_details && <div className="mt-0.5 whitespace-pre-wrap text-[9px] text-neutral-700">{data.store_details}</div>}
                                </div>

                                <div className="mb-2 grid grid-cols-2 gap-1 border-b border-dashed border-black pb-2 text-[10px]">
                                    <div>
                                        <strong>رقم:</strong> #INV-2026
                                    </div>
                                    <div className="text-left">
                                        <strong>التاريخ:</strong> 2026-04-06
                                    </div>
                                    <div className="col-span-2">
                                        <strong>العميل:</strong> عميل نقدي
                                    </div>
                                </div>

                                <table className="mb-2 w-full border-collapse text-[10px]">
                                    <thead>
                                        <tr className="border-y border-black">
                                            <th className="p-1 text-right">الصنف</th>
                                            <th className="p-1 text-center">سعر</th>
                                            <th className="p-1 text-center">كمية</th>
                                            <th className="p-1 text-left">إجمالي</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr className="border-b border-neutral-200">
                                            <td className="p-1 font-bold">
                                                عطر كريد أفينتوس
                                                <br />
                                                <span className="text-[9px] font-normal">50 مل</span>
                                            </td>
                                            <td className="p-1 text-center">150.00</td>
                                            <td className="p-1 text-center">1</td>
                                            <td className="p-1 text-left font-bold">150.00</td>
                                        </tr>
                                        <tr>
                                            <td className="p-1 font-bold">
                                                عود أصفهان المركز
                                                <br />
                                                <span className="text-[9px] font-normal">100 مل</span>
                                            </td>
                                            <td className="p-1 text-center">200.00</td>
                                            <td className="p-1 text-center">1</td>
                                            <td className="p-1 text-left font-bold">200.00</td>
                                        </tr>
                                    </tbody>
                                </table>

                                <div className="mb-2 space-y-1 border-t-2 border-black pt-1.5 text-[10px]">
                                    <div className="flex justify-between font-bold">
                                        <span>الإجمالي الفرعي:</span>
                                        <span>350.00 {CURRENCY_LABEL}</span>
                                    </div>
                                    <div className="flex justify-between font-bold">
                                        <span>الخصم:</span>
                                        <span>0.00 {CURRENCY_LABEL}</span>
                                    </div>
                                    <div className="flex justify-between border-t border-black pt-1 text-[13px] font-black">
                                        <span>الإجمالي النهائي:</span>
                                        <span>350.00 {CURRENCY_LABEL}</span>
                                    </div>
                                    <div className="flex justify-between border-t border-dotted border-black pt-1 text-[10px] font-bold">
                                        <span>المدفوع (كاش):</span>
                                        <span>350.00 {CURRENCY_LABEL}</span>
                                    </div>
                                </div>

                                <div className="mt-2 space-y-1 border-t border-dashed border-black pt-2 text-center">
                                    {data.policy_notes && (
                                        <div className="whitespace-pre-wrap text-[9px] font-bold leading-tight text-neutral-800">
                                            {data.policy_notes}
                                        </div>
                                    )}
                                    <div className="mt-1.5 text-[10px] font-black">{data.thank_you_message || 'شكراً لتسوقكم معنا!'}</div>
                                </div>
                            </div>
                        </div>
                    </SpatialCard>
                </div>
            </div>
        </div>
    );
}
