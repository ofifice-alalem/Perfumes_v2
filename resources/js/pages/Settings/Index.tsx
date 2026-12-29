import { ChangeEvent, FormEvent, ReactNode, useState } from 'react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { AdminFlashAlert } from '@/components/admin';
import { CURRENCY_LABEL, formatMoney } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    BookOpen,
    CalendarCheck,
    ChevronLeft,
    Cloud,
    CreditCard,
    Database,
    FileText,
    Network,
    Palette,
    Printer,
    QrCode,
    Settings,
    Users,
} from 'lucide-react';
import { ThemeSelectorView } from './components/ThemeSelectorView';
import { ReceiptSettingsTab } from './components/ReceiptSettingsTab';
import { NodeReceiptSettingsTab } from './components/NodeReceiptSettingsTab';
import { LabelPrinterTab } from './components/LabelPrinterTab';
import {
    NodePrinterInfo,
    PERFUME_SVG_B64,
    SettingsFormData,
    SettingsMap,
    SettingsProductItem,
} from './types';

interface Props {
    settings: SettingsMap;
    products?: SettingsProductItem[];
}

type ActiveSection = 'grid' | 'theme' | 'receipt' | 'node_receipt' | 'label_printer';

type AccentTone = 'primary' | 'success' | 'warning' | 'info';

const ACCENT_CLASSES: Record<AccentTone, string> = {
    primary: 'bg-primary/[0.08] text-primary border-primary/20',
    success: 'bg-black/[0.04] dark:bg-white/[0.06] text-foreground/80 border-slate-300/75 dark:border-white/15',
    warning: 'bg-amber-500/[0.08] text-amber-600 dark:text-amber-400 border-amber-500/20',
    info: 'bg-black/[0.04] dark:bg-white/[0.06] text-foreground/80 border-slate-300/75 dark:border-white/15',
};

interface SettingCardItem {
    id: string;
    title: string;
    description: string;
    accent: AccentTone;
    icon: ReactNode;
    href?: string;
    section?: ActiveSection;
    badge?: string;
}

export default function SettingsIndex({ settings, products = [] }: Props) {
    const { props } = usePage<{ flash?: { success?: string; error?: string } }>();
    const flash = props.flash;

    const [activeSection, setActiveSection] = useState<ActiveSection>('grid');
    const [previewLogo, setPreviewLogo] = useState<string>(settings.store_logo || PERFUME_SVG_B64);

    // Label Studio state
    const [labelTab, setLabelTab] = useState<'ean13' | 'serial' | 'classic'>('ean13');
    const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id ? String(products[0].id) : '');
    const initialProduct = products[0];
    const initialRawPrice =
        initialProduct?.product_price?.full_bottle_regular ||
        initialProduct?.product_price?.price_per_unit_regular ||
        0;
    const initialPrice = initialProduct
        ? `${formatMoney(initialRawPrice)} ${CURRENCY_LABEL}`
        : `150.00 ${CURRENCY_LABEL}`;

    const [testValue, setTestValue] = useState<string>(initialProduct?.qrcode || '6291000000123');
    const [sampleProductName, setSampleProductName] = useState<string>(initialProduct?.name || 'عطر عود ملكي 50 مل');
    const [samplePrice, setSamplePrice] = useState<string>(initialPrice);
    const [labelOffsetX, setLabelOffsetX] = useState<string>('0');
    const [labelOffsetY, setLabelOffsetY] = useState<string>('0');
    const [labelCopies, setLabelCopies] = useState<string>('1');

    // Node.js Printer & Preview states
    const [nodePrinters, setNodePrinters] = useState<NodePrinterInfo[]>([]);
    const [loadingPrinters, setLoadingPrinters] = useState(false);
    const [selectedNodePrinter, setSelectedNodePrinter] = useState<string>(settings.node_printer_name || '');
    const [selectedLabelPrinter, setSelectedLabelPrinter] = useState<string>(settings.label_printer_name || '');
    const [previewInvoiceId, setPreviewInvoiceId] = useState<string>('1');
    const [nodePreviewImg, setNodePreviewImg] = useState<string | null>(null);
    const [loadingPreview, setLoadingPreview] = useState(false);
    const [printingNode, setPrintingNode] = useState(false);
    const [nodePrintStatus, setNodePrintStatus] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

    const { data, setData, post, processing, errors } = useForm<SettingsFormData>({
        store_name: settings.store_name || 'متجر العطور الفاخرة',
        store_subname: settings.store_subname || 'للعطور الشرقية والفرنسية ومستحضرات التجميل',
        store_details: settings.store_details || '091-1234567 | طرابلس، ليبيا - شارع الجمهورية',
        policy_notes:
            settings.policy_notes ||
            'الاستبدال والاسترجاع خلال 7 أيام من تاريخ الشراء.\nيشترط إحضار الفاتورة الأصلية وبقاء المنتج مغلفاً.',
        thank_you_message: settings.thank_you_message || 'شكراً لتسوقكم معنا! نسعد بخدمتكم مجدداً',
        receipt_font_size: settings.receipt_font_size || '12',
        show_qr_code: settings.show_qr_code ?? '1',
        store_logo_file: null,
        node_printer_name: settings.node_printer_name || '',
        label_printer_name: settings.label_printer_name || '',
        label_default_tab: settings.label_default_tab || 'ean13',
        label_width_mm: settings.label_width_mm || '38',
        label_height_mm: settings.label_height_mm || '25',
        label_margin_mm: settings.label_margin_mm || '2',
        label_orientation: settings.label_orientation || 'landscape',
        label_barcode_type: (settings.label_barcode_type as SettingsFormData['label_barcode_type']) || 'qr_2d',
        label_font_size: settings.label_font_size || '11',
        label_zoom: settings.label_zoom || '100',
        label_show_store_name: settings.label_show_store_name ?? '1',
        label_show_price: settings.label_show_price ?? '1',
        label_show_code_text: settings.label_show_code_text ?? '1',
        label_qr_size: settings.label_qr_size || '16',
        label_title_font_size: settings.label_title_font_size || '10',
        label_rotation: settings.label_rotation || '0',
    });

    const handleFieldChange = (field: keyof SettingsFormData, value: string) => {
        setData(field, value);
    };

    const handleSelectNodePrinter = (printerName: string) => {
        setSelectedNodePrinter(printerName);
        setData('node_printer_name', printerName);
    };

    const handleSelectLabelPrinter = (printerName: string) => {
        setSelectedLabelPrinter(printerName);
        setData('label_printer_name', printerName);
    };

    const handleLogoChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setData('store_logo_file', file);
        const reader = new FileReader();
        reader.onload = (ev) => {
            if (ev.target?.result) setPreviewLogo(ev.target.result as string);
        };
        reader.readAsDataURL(file);
    };

    const getCsrfToken = () => document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';

    const fetchNodePrinters = async () => {
        setLoadingPrinters(true);
        try {
            const res = await fetch('/settings/node-printer/printers');
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const json = await res.json();
            if (json.printers) {
                setNodePrinters(json.printers);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoadingPrinters(false);
        }
    };

    const saveCurrentSettings = async () => {
        const formData = new FormData();
        Object.entries(data).forEach(([k, v]) => {
            if (v !== null && v !== undefined) {
                formData.append(k, v as string | Blob);
            }
        });
        formData.set('node_printer_name', selectedNodePrinter || '');
        formData.set('label_printer_name', selectedLabelPrinter || '');
        const clampedQr = Math.min(60, Math.max(5, Number(data.label_qr_size) || 16));
        const clampedTitleFont = Math.min(30, Math.max(4, Number(data.label_title_font_size) || 10));
        formData.set('label_qr_size', String(clampedQr));
        formData.set('label_title_font_size', String(clampedTitleFont));

        const res = await fetch('/settings', {
            method: 'POST',
            headers: {
                'X-CSRF-TOKEN': getCsrfToken(),
                Accept: 'application/json',
            },
            body: formData,
        });

        if (!res.ok) {
            let errMsg = `فشل حفظ الإعدادات (HTTP ${res.status})`;
            try {
                const payload = await res.json();
                if (payload?.errors) {
                    const firstErr = Object.values(payload.errors).flat()[0];
                    if (typeof firstErr === 'string' && firstErr) {
                        errMsg = firstErr;
                    }
                } else if (payload?.message) {
                    errMsg = payload.message;
                }
            } catch {
                // fallback to HTTP status message
            }
            throw new Error(errMsg);
        }
    };

    const fetchNodePreview = async () => {
        setLoadingPreview(true);
        setNodePrintStatus(null);
        try {
            await saveCurrentSettings();
            const res = await fetch('/settings/node-printer/preview', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({ invoice_id: previewInvoiceId }),
            });
            const json = await res.json();
            const previewSrc = json.preview_src || json.image;
            if (res.ok && previewSrc) {
                setNodePreviewImg(previewSrc);
            } else {
                setNodePrintStatus({
                    type: 'error',
                    msg: json.message || json.error || 'فشل توليد المعاينة',
                });
            }
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : 'تعذر الاتصال بالخادم';
            setNodePrintStatus({ type: 'error', msg: message });
        } finally {
            setLoadingPreview(false);
        }
    };

    const handleNodePrint = async () => {
        setPrintingNode(true);
        setNodePrintStatus(null);
        try {
            await saveCurrentSettings();
            const res = await fetch('/settings/node-printer/print', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    invoice_id: previewInvoiceId,
                    printer_name: selectedNodePrinter || undefined,
                }),
            });
            const json = await res.json();
            if (res.ok && json.success) {
                setNodePrintStatus({ type: 'success', msg: json.message || 'تمت الطباعة بنجاح!' });
            } else {
                setNodePrintStatus({
                    type: 'error',
                    msg: json.message || json.error || 'حدث خطأ أثناء الطباعة',
                });
            }
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : 'تعذر الاتصال بخدمة الطباعة';
            setNodePrintStatus({ type: 'error', msg: message });
        } finally {
            setPrintingNode(false);
        }
    };

    const handleNodeLabelPrint = async () => {
        setPrintingNode(true);
        setNodePrintStatus(null);
        try {
            await saveCurrentSettings();
            const res = await fetch('/settings/node-printer/print-label', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    product_id: selectedProductId || undefined,
                    tab: labelTab,
                    code: testValue,
                    product_name: sampleProductName,
                    price: samplePrice,
                    printer_name: selectedLabelPrinter || undefined,
                    width_mm: Number(data.label_width_mm) || 38,
                    height_mm: Number(data.label_height_mm) || 25,
                    offset_x: Number(labelOffsetX) || 0,
                    offset_y: Number(labelOffsetY) || 0,
                    copies: Math.max(1, Number(labelCopies) || 1),
                    show_name: data.label_show_store_name === '1',
                    show_price: data.label_show_price === '1',
                    show_code_text: data.label_show_code_text === '1',
                    qr_size: Number(data.label_qr_size) || 72,
                    title_font_size: Number(data.label_title_font_size) || 12,
                    rotation: Number(data.label_rotation) || 0,
                }),
            });
            const json = await res.json();
            if (res.ok && json.success) {
                setNodePrintStatus({ type: 'success', msg: json.message || 'تمت طباعة الملصق بنجاح!' });
            } else {
                setNodePrintStatus({
                    type: 'error',
                    msg: json.message || json.error || 'حدث خطأ أثناء طباعة الملصق',
                });
            }
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : 'تعذر الاتصال بخدمة الطباعة';
            setNodePrintStatus({ type: 'error', msg: message });
        } finally {
            setPrintingNode(false);
        }
    };

    const handleProductSelect = (productId: string) => {
        setSelectedProductId(productId);
        const prod = products.find((p) => String(p.id) === productId);
        if (!prod) return;
        setSampleProductName(prod.name);
        setTestValue(prod.qrcode || String(prod.id).padStart(6, '0'));
        const rawPrice =
            prod.product_price?.full_bottle_regular || prod.product_price?.price_per_unit_regular || 0;
        setSamplePrice(`${formatMoney(rawPrice)} ${CURRENCY_LABEL}`);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        post('/settings', {
            forceFormData: true,
            preserveScroll: true,
        });
    };

    const handleCardOpen = (section?: ActiveSection) => {
        if (!section) return;
        setActiveSection(section);
        if (section === 'node_receipt') {
            fetchNodePrinters();
            if (!nodePreviewImg) fetchNodePreview();
        } else if (section === 'label_printer') {
            fetchNodePrinters();
        }
    };

    const settingCards: SettingCardItem[] = [
        {
            id: 'theme',
            title: 'مظهر النظام والألوان',
            description: 'التبديل بين التصميم الكلاسيكي والحديث وتخصيص ألوان الواجهة والوضع الليلي.',
            section: 'theme',
            accent: 'primary',
            badge: 'مظهر الواجهة',
            icon: <Palette className="w-6 h-6" />,
        },
        {
            id: 'receipt',
            title: 'تخصيص الفاتورة الحرارية',
            description: 'تعديل شعار المتجر، بيانات الاتصال، سياسة الاسترجاع، ومعاينة الفاتورة الحرارية 80mm.',
            section: 'receipt',
            accent: 'success',
            badge: 'الطباعة القياسية',
            icon: <FileText className="w-6 h-6" />,
        },
        {
            id: 'label_printer',
            title: 'استوديو طباعة الملصقات والباركود',
            description: 'إدارة طابعة الملصقات، مقاسات الورق (mm)، رموز EAN-13 و QR، والطباعة التجريبية.',
            section: 'label_printer',
            accent: 'warning',
            badge: 'الباركود والملصقات',
            icon: <QrCode className="w-6 h-6" />,
        },
        {
            id: 'node_receipt',
            title: 'طابعة الفواتير المباشرة (Node.js)',
            description: 'تحديد طابعة الويندوز الافتراضية ومعاينة الرسم الحراري المباشر عبر محرك Node Canvas.',
            section: 'node_receipt',
            accent: 'info',
            badge: 'طباعة مباشرة',
            icon: <Printer className="w-6 h-6" />,
        },
        {
            id: 'payments',
            title: 'طرق الدفع',
            description: 'إضافة وتعديل وسائل الدفع المتاحة في نقاط البيع والمحاسبة.',
            href: '/payment-methods',
            accent: 'success',
            badge: 'المالية',
            icon: <CreditCard className="w-6 h-6" />,
        },
        {
            id: 'users',
            title: 'المستخدمون والصلاحيات',
            description: 'إدارة حسابات الموظفين والمديرين وتحديد صلاحيات الوصول.',
            href: '/users',
            accent: 'primary',
            badge: 'الإدارة',
            icon: <Users className="w-6 h-6" />,
        },
        {
            id: 'periods',
            title: 'الفترات المالية والجرد السنوي',
            description: 'إغلاق الفترات المالية، مطابقة الجرد، وتدوير الأرصدة.',
            href: '/periods',
            accent: 'warning',
            badge: 'المحاسبة',
            icon: <CalendarCheck className="w-6 h-6" />,
        },
        {
            id: 'backups',
            title: 'النسخ الاحتياطي والاسترجاع',
            description: 'إنشاء نسخ احتياطية لقاعدة البيانات وتنزيلها أو استعادتها.',
            href: '/backups',
            accent: 'info',
            badge: 'الأمان',
            icon: <Database className="w-6 h-6" />,
        },
        {
            id: 'subscription',
            title: 'الاشتراك السحابي والوصول الخارجي (WAN)',
            description: 'ربط المنظومة بنظام الاشتراكات السحابي، مزامنة الباقة، التحقق من WAN، ومراقبة الأوامر عن بُعد.',
            href: '/settings/subscription',
            accent: 'primary',
            badge: 'السحابة',
            icon: <Cloud className="w-6 h-6" />,
        },
        {
            id: 'lan_devices',
            title: 'أجهزة الشبكة المحلية (LAN)',
            description: 'إدارة عناوين الـ IP الثابتة للكاشيرات والأدوار المسموحة لكل جهاز ضمن حدود الباقة.',
            href: '/settings/lan-devices',
            accent: 'info',
            badge: 'الشبكة المحلية',
            icon: <Network className="w-6 h-6" />,
        },
        {
            id: 'policy',
            title: 'السياسات ودليل النظام',
            description: 'استعراض قواعد العمل الداخلية وتعليمات التشغيل المعتمدة.',
            href: '/policy',
            accent: 'primary',
            badge: 'التوثيق',
            icon: <BookOpen className="w-6 h-6" />,
        },
    ];

    return (
        <AppShell pageTitle="إعدادات النظام">
            <Head title="إعدادات النظام" />

            <div className="flex flex-col gap-5 modern:gap-4 pb-20 lg:pb-6 select-none" dir="rtl">
                <AdminFlashAlert flash={flash} />

                <SpatialCard hideHeader>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-control modern:rounded-none bg-primary/12 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                <Settings className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <h1 className="text-xl sm:text-2xl font-black text-foreground">
                                        إعدادات النظام
                                    </h1>
                                    <span className="px-2 py-0.5 rounded-md modern:rounded-none bg-black/[0.06] dark:bg-white/[0.1] text-muted-foreground font-number font-bold text-xs tabular-nums">
                                        {settingCards.length} أقسام
                                    </span>
                                </div>
                                <p className="hidden sm:block text-sm font-bold text-muted-foreground mt-0.5">
                                    مركز التحكم الموحد لهوية المتجر، الطباعة الحرارية، الملصقات، والمظهر العام
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 rounded-lg modern:rounded-none bg-black/[0.03] dark:bg-white/[0.04] modern:bg-transparent border border-slate-300/75 dark:border-white/15 modern:border-black/15 dark:modern:border-white/15 px-3 py-1.5 text-xs font-bold text-foreground shrink-0 w-fit">
                            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                            <span>{data.store_name || 'متجر العطور'}</span>
                        </div>
                    </div>
                </SpatialCard>

                {activeSection === 'grid' && (
                    <div className="grid grid-cols-1 gap-3.5 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {settingCards.map((card) => {
                            const cardInner = (
                                <>
                                    <div className="flex flex-col gap-3.5">
                                        <div className="flex items-start justify-between gap-3">
                                            <div
                                                className={cn(
                                                    'w-10 h-10 rounded-lg modern:rounded-none border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105',
                                                    ACCENT_CLASSES[card.accent]
                                                )}
                                            >
                                                {card.icon}
                                            </div>
                                            {card.badge && (
                                                <span className="px-2 py-0.5 rounded-md modern:rounded-none bg-black/[0.04] dark:bg-white/[0.07] text-[11px] font-bold text-muted-foreground">
                                                    {card.badge}
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex flex-col gap-1 text-right">
                                            <h3 className="text-base font-black text-foreground group-hover:text-primary transition-colors">
                                                {card.title}
                                            </h3>
                                            <p className="text-xs sm:text-sm font-bold text-muted-foreground leading-relaxed">
                                                {card.description}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="pt-3 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 flex items-center justify-between">
                                        <span className="text-xs font-bold text-muted-foreground group-hover:text-primary transition-colors">
                                            فتح القسم
                                        </span>
                                        <span className="w-7 h-7 rounded-full modern:rounded-none border border-slate-300/75 dark:border-white/15 modern:border-black/15 dark:modern:border-white/15 text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground group-hover:border-primary flex items-center justify-center transition-all group-hover:-translate-x-0.5">
                                            <ChevronLeft className="w-3.5 h-3.5" />
                                        </span>
                                    </div>
                                </>
                            );

                            const cardClass = cn(
                                'group rounded-2xl p-4 sm:p-5 transition-all duration-200 flex flex-col justify-between gap-4 cursor-pointer active:scale-[0.99] h-full text-right',
                                'bg-white/90 dark:bg-white/[0.05] border border-slate-300/75 dark:border-white/[0.12] shadow-[0_2px_12px_-6px_rgba(15,23,42,0.1)] dark:shadow-none hover:border-primary/40',
                                'modern:rounded-none modern:bg-transparent dark:modern:bg-transparent modern:border-black/15 dark:modern:border-white/15 modern:shadow-none modern:hover:border-primary/50'
                            );

                            if (card.href) {
                                return (
                                    <Link key={card.id} href={card.href} className={cardClass}>
                                        {cardInner}
                                    </Link>
                                );
                            }

                            return (
                                <button
                                    key={card.id}
                                    type="button"
                                    onClick={() => handleCardOpen(card.section)}
                                    className={cn(cardClass, 'w-full')}
                                >
                                    {cardInner}
                                </button>
                            );
                        })}
                    </div>
                )}

                {activeSection === 'theme' && (
                    <ThemeSelectorView initialTheme={settings.visual_theme} onBack={() => setActiveSection('grid')} />
                )}

                {activeSection === 'receipt' && (
                    <ReceiptSettingsTab
                        data={data}
                        errors={errors}
                        processing={processing}
                        previewLogo={previewLogo}
                        onBack={() => setActiveSection('grid')}
                        onFieldChange={handleFieldChange}
                        onLogoChange={handleLogoChange}
                        onSubmit={handleSubmit}
                    />
                )}

                {activeSection === 'node_receipt' && (
                    <NodeReceiptSettingsTab
                        data={data}
                        errors={errors}
                        processing={processing}
                        previewLogo={previewLogo}
                        nodePrinters={nodePrinters}
                        loadingPrinters={loadingPrinters}
                        selectedNodePrinter={selectedNodePrinter}
                        previewInvoiceId={previewInvoiceId}
                        nodePreviewImg={nodePreviewImg}
                        loadingPreview={loadingPreview}
                        printingNode={printingNode}
                        nodePrintStatus={nodePrintStatus}
                        onBack={() => setActiveSection('grid')}
                        onFieldChange={handleFieldChange}
                        onLogoChange={handleLogoChange}
                        onSelectNodePrinter={handleSelectNodePrinter}
                        onPreviewInvoiceIdChange={setPreviewInvoiceId}
                        onFetchPrinters={fetchNodePrinters}
                        onFetchNodePreview={fetchNodePreview}
                        onNodePrint={handleNodePrint}
                        onSubmit={handleSubmit}
                    />
                )}

                {activeSection === 'label_printer' && (
                    <LabelPrinterTab
                        data={data}
                        processing={processing}
                        products={products}
                        nodePrinters={nodePrinters}
                        loadingPrinters={loadingPrinters}
                        selectedLabelPrinter={selectedLabelPrinter}
                        labelTab={labelTab}
                        selectedProductId={selectedProductId}
                        testValue={testValue}
                        sampleProductName={sampleProductName}
                        samplePrice={samplePrice}
                        labelOffsetX={labelOffsetX}
                        labelOffsetY={labelOffsetY}
                        labelCopies={labelCopies}
                        printingNode={printingNode}
                        nodePrintStatus={nodePrintStatus}
                        onBack={() => setActiveSection('grid')}
                        onFieldChange={handleFieldChange}
                        onSelectLabelPrinter={handleSelectLabelPrinter}
                        onLabelTabChange={setLabelTab}
                        onProductSelect={handleProductSelect}
                        onTestValueChange={setTestValue}
                        onSampleProductNameChange={setSampleProductName}
                        onSamplePriceChange={setSamplePrice}
                        onLabelOffsetXChange={setLabelOffsetX}
                        onLabelOffsetYChange={setLabelOffsetY}
                        onLabelCopiesChange={setLabelCopies}
                        onFetchPrinters={fetchNodePrinters}
                        onNodeLabelPrint={handleNodeLabelPrint}
                        onSubmit={handleSubmit}
                    />
                )}
            </div>
        </AppShell>
    );
}
