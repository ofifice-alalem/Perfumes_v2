import { ChangeEvent, FormEvent, ReactNode, useState } from 'react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { AdminFlashAlert } from '@/components/admin';
import { CURRENCY_LABEL, formatMoney } from '@/lib/formatters';
import { cn } from '@/lib/utils';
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

interface SettingCardItem {
    id: string;
    title: string;
    description: string;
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
        label_qr_size: settings.label_qr_size || '72',
        label_title_font_size: settings.label_title_font_size || '12',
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
                if (payload?.message) errMsg = payload.message;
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
            if (res.ok && json.image) {
                setNodePreviewImg(json.image);
            } else {
                setNodePrintStatus({ type: 'error', msg: json.error || 'فشل توليد المعاينة' });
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
                setNodePrintStatus({ type: 'error', msg: json.error || 'حدث خطأ أثناء الطباعة' });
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
                    type: labelTab,
                    value: testValue,
                    product_name: sampleProductName,
                    price: samplePrice,
                    printer_name: selectedLabelPrinter || undefined,
                    width_mm: Number(data.label_width_mm) || 38,
                    height_mm: Number(data.label_height_mm) || 25,
                    offset_x_mm: Number(labelOffsetX) || 0,
                    offset_y_mm: Number(labelOffsetY) || 0,
                    copies: Math.max(1, Number(labelCopies) || 1),
                    show_store_name: data.label_show_store_name === '1',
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
                setNodePrintStatus({ type: 'error', msg: json.error || 'حدث خطأ أثناء طباعة الملصق' });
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
            badge: 'مظهر الواجهة',
            icon: (
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01"
                    />
                </svg>
            ),
        },
        {
            id: 'receipt',
            title: 'تخصيص الفاتورة الحرارية',
            description: 'تعديل شعار المتجر، بيانات الاتصال، سياسة الاسترجاع، ومعاينة الفاتورة الحرارية 80mm.',
            section: 'receipt',
            badge: 'الطباعة القياسية',
            icon: (
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                </svg>
            ),
        },
        {
            id: 'label_printer',
            title: 'استوديو طباعة الملصقات والباركود',
            description: 'إدارة طابعة الملصقات، مقاسات الورق (mm)، رموز EAN-13 و QR، والطباعة التجريبية.',
            section: 'label_printer',
            badge: 'الباركود والملصقات',
            icon: (
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z"
                    />
                </svg>
            ),
        },
        {
            id: 'node_receipt',
            title: 'طابعة الفواتير المباشرة (Node.js)',
            description: 'تحديد طابعة الويندوز الافتراضية ومعاينة الرسم الحراري المباشر عبر محرك Node Canvas.',
            section: 'node_receipt',
            badge: 'طباعة مباشرة',
            icon: (
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                    />
                </svg>
            ),
        },
        {
            id: 'payments',
            title: 'طرق الدفع',
            description: 'إضافة وتعديل وسائل الدفع المتاحة في نقاط البيع والمحاسبة.',
            href: '/payment-methods',
            badge: 'المالية',
            icon: (
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
                    />
                </svg>
            ),
        },
        {
            id: 'users',
            title: 'المستخدمون والصلاحيات',
            description: 'إدارة حسابات الموظفين والمديرين وتحديد صلاحيات الوصول.',
            href: '/users',
            badge: 'الإدارة',
            icon: (
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
                    />
                </svg>
            ),
        },
        {
            id: 'periods',
            title: 'الفترات المالية والجرد السنوي',
            description: 'إغلاق الفترات المالية، مطابقة الجرد، وتدوير الأرصدة.',
            href: '/periods',
            badge: 'المحاسبة',
            icon: (
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                </svg>
            ),
        },
        {
            id: 'backups',
            title: 'النسخ الاحتياطي والاسترجاع',
            description: 'إنشاء نسخ احتياطية لقاعدة البيانات وتنزيلها أو استعادتها.',
            href: '/backups',
            badge: 'الأمان',
            icon: (
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4"
                    />
                </svg>
            ),
        },
        {
            id: 'policy',
            title: 'السياسات ودليل النظام',
            description: 'استعراض قواعد العمل الداخلية وتعليمات التشغيل المعتمدة.',
            href: '/policy',
            badge: 'التوثيق',
            icon: (
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                    />
                </svg>
            ),
        },
    ];

    return (
        <AppShell>
            <Head title="إعدادات النظام" />

            <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6">
                <SpatialCard className="p-6" hideHeader>
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div>
                            <h1 className="text-2xl font-black tracking-tight text-foreground">إعدادات النظام وتخصيص الفاتورة</h1>
                            <p className="mt-1 text-sm font-medium text-muted-foreground">
                                مركز التحكم الموحد لهوية المتجر، الطباعة الحرارية، الملصقات، والمظهر العام
                            </p>
                        </div>
                        <div className="flex items-center gap-2 rounded-control border border-borderSubtle bg-surface-subtle px-3.5 py-2 text-xs font-bold text-muted-foreground">
                            <span className="h-2 w-2 rounded-full bg-primary" />
                            <span>{data.store_name || 'متجر العطور'}</span>
                        </div>
                    </div>
                </SpatialCard>

                <AdminFlashAlert flash={flash} />

                {activeSection === 'grid' && (
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                        {settingCards.map((card) => {
                            const cardContent = (
                                <SpatialCard
                                    className={cn(
                                        'group flex h-full flex-col justify-between p-6 transition-all duration-200',
                                        'hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md'
                                    )}
                                    hideHeader
                                >
                                    <div>
                                        <div className="mb-4 flex items-start justify-between gap-3">
                                            <div className="flex h-12 w-12 items-center justify-center rounded-card border border-primary/20 bg-primary/10 text-primary transition-transform duration-200 group-hover:scale-105">
                                                {card.icon}
                                            </div>
                                            {card.badge && (
                                                <span className="rounded-control border border-borderSubtle bg-surface-subtle px-2.5 py-1 text-[11px] font-bold text-muted-foreground">
                                                    {card.badge}
                                                </span>
                                            )}
                                        </div>
                                        <h3 className="mb-2 text-base font-black text-foreground transition-colors group-hover:text-primary">
                                            {card.title}
                                        </h3>
                                        <p className="text-xs font-medium leading-relaxed text-muted-foreground">{card.description}</p>
                                    </div>

                                    <div className="mt-5 flex items-center justify-between border-t border-borderSubtle pt-3 text-xs font-bold text-primary">
                                        <span>فتح القسم</span>
                                        <svg
                                            className="h-4 w-4 transition-transform group-hover:-translate-x-1"
                                            fill="none"
                                            viewBox="0 0 24 24"
                                            stroke="currentColor"
                                        >
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                                        </svg>
                                    </div>
                                </SpatialCard>
                            );

                            if (card.href) {
                                return (
                                    <Link key={card.id} href={card.href} className="block h-full">
                                        {cardContent}
                                    </Link>
                                );
                            }

                            return (
                                <button
                                    key={card.id}
                                    type="button"
                                    onClick={() => handleCardOpen(card.section)}
                                    className="block h-full w-full text-right"
                                >
                                    {cardContent}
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
