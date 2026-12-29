import { ChangeEvent, FormEvent } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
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
                        تخصيص الفاتورة الحرارية (80mm)
                    </h2>
                    <p className="hidden sm:block text-xs sm:text-sm font-semibold text-muted-foreground">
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
                                className="w-[300px] border border-black bg-white p-3.5 leading-snug text-black shadow-md"
                                style={{ fontSize: `${Math.max(10, Number(data.receipt_font_size) || 12)}px` }}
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
                                    <div className="text-[1.3em] font-black tracking-tight">{data.store_name || 'اسم المتجر'}</div>
                                    {data.store_subname && <div className="mt-0.5 text-[0.85em] font-bold">{data.store_subname}</div>}
                                    {data.store_details && (
                                        <div className="mt-0.5 whitespace-pre-wrap text-[0.8em] text-neutral-800">{data.store_details}</div>
                                    )}
                                    <div className="mt-2 inline-flex items-center gap-1.5 border border-black px-2.5 py-0.5 text-[0.85em] font-black">
                                        <span>فاتورة مبيعات</span>
                                        <span className="border-r border-black pr-1.5 font-mono">#INV-00012</span>
                                    </div>
                                </div>

                                <div className="mb-2 border border-black px-2 py-1.5 text-[0.82em]">
                                    <div className="flex items-center justify-between font-bold">
                                        <div>
                                            الكاشير: <strong>سليم</strong>
                                        </div>
                                        <div dir="ltr" className="font-mono">
                                            <strong>2026-04-06 | 07:30 PM</strong>
                                        </div>
                                    </div>
                                    <div className="mt-1 flex items-center justify-between border-t border-dotted border-black pt-1 font-bold">
                                        <span>العميل:</span>
                                        <span>زبون نقدي</span>
                                    </div>
                                </div>

                                <table className="mb-2 w-full border-collapse border border-black text-[0.82em]">
                                    <thead>
                                        <tr className="border-b border-black bg-neutral-100">
                                            <th className="border-l border-black p-1 text-right">المنتج</th>
                                            <th className="border-l border-black p-1 text-center">الكمية × السعر</th>
                                            <th className="p-1 text-left">الإجمالي</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr className="border-b border-black">
                                            <td className="border-l border-black p-1 font-bold">عود ملكي (50 مل)</td>
                                            <td className="border-l border-black p-1 text-center font-mono">1 × 150.00</td>
                                            <td className="p-1 text-left font-mono font-bold">150.00</td>
                                        </tr>
                                        <tr>
                                            <td className="border-l border-black p-1 font-bold">مسك أبيض (عبوة)</td>
                                            <td className="border-l border-black p-1 text-center font-mono">1 × 200.00</td>
                                            <td className="p-1 text-left font-mono font-bold">200.00</td>
                                        </tr>
                                    </tbody>
                                </table>

                                <div className="mb-2 space-y-1 border-t-2 border-black pt-1.5 text-[0.85em]">
                                    <div className="flex justify-between font-bold">
                                        <span>الإجمالي الفرعي:</span>
                                        <span>350.00 {CURRENCY_LABEL}</span>
                                    </div>
                                    <div className="flex justify-between font-bold">
                                        <span>الخصم:</span>
                                        <span>0.00 {CURRENCY_LABEL}</span>
                                    </div>
                                    <div className="flex justify-between border-t border-black pt-1 text-[1.1em] font-black">
                                        <span>الإجمالي النهائي:</span>
                                        <span>350.00 {CURRENCY_LABEL}</span>
                                    </div>
                                    <div className="flex justify-between border-t border-dotted border-black pt-1 font-bold">
                                        <span>المدفوع (كاش):</span>
                                        <span>350.00 {CURRENCY_LABEL}</span>
                                    </div>
                                </div>

                                {data.show_qr_code === '1' && (
                                    <div className="my-2 flex flex-col items-center justify-center border-t border-dashed border-black pt-2">
                                        <QRCodeSVG value="INV-00012" size={56} bgColor="#ffffff" fgColor="#000000" />
                                    </div>
                                )}

                                <div className="mt-2 space-y-1 border-t border-dashed border-black pt-2 text-center">
                                    {data.policy_notes && (
                                        <div className="whitespace-pre-wrap text-[0.78em] font-bold leading-tight text-neutral-800">
                                            {data.policy_notes}
                                        </div>
                                    )}
                                    <div className="mt-1 text-[0.88em] font-black">
                                        {data.thank_you_message || '✨ شكراً لزيارتكم! نتمنى لكم يوماً معطراً ✨'}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </SpatialCard>
                </div>
            </div>
        </div>
    );
}
