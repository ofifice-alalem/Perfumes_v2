export const PERFUME_SVG_B64 =
    'data:image/svg+xml;base64,' +
    btoa(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none"><rect x="22" y="18" width="20" height="32" rx="6" fill="#1e293b"/><rect x="26" y="10" width="12" height="10" rx="3" fill="#1e293b"/><rect x="29" y="6" width="6" height="6" rx="2" fill="#475569"/><ellipse cx="32" cy="34" rx="6" ry="8" fill="white" opacity="0.15"/><rect x="28" y="8" width="2" height="4" rx="1" fill="white" opacity="0.4"/></svg>`
    );

export interface SettingsMap {
    store_name?: string;
    store_subname?: string;
    store_details?: string;
    store_logo?: string;
    thank_you_message?: string;
    policy_notes?: string;
    receipt_font_size?: string;
    show_qr_code?: string;
    node_printer_name?: string;
    label_width_mm?: string;
    label_height_mm?: string;
    label_margin_mm?: string;
    label_orientation?: string;
    label_barcode_type?: string;
    label_show_store_name?: string;
    label_show_price?: string;
    label_show_code_text?: string;
    label_font_size?: string;
    label_zoom?: string;
    label_printer_name?: string;
    label_default_tab?: string;
    label_rotation?: string;
    label_qr_size?: string;
    label_title_font_size?: string;
    visual_theme?: string;
}

export interface SettingsProductItem {
    id: number;
    name: string;
    qrcode: string | null;
    product_price?: {
        price_per_unit_regular?: string;
        full_bottle_regular?: string | null;
    };
}

export interface SettingsFormData {
    store_name: string;
    store_subname: string;
    store_details: string;
    thank_you_message: string;
    policy_notes: string;
    receipt_font_size: string;
    show_qr_code: string;
    node_printer_name: string;
    label_printer_name: string;
    label_default_tab: string;
    label_width_mm: string;
    label_height_mm: string;
    label_margin_mm: string;
    label_orientation: string;
    label_rotation: string;
    label_barcode_type: 'qr_2d' | 'qr_3d' | 'imei' | 'serial';
    label_show_store_name: string;
    label_show_price: string;
    label_show_code_text: string;
    label_font_size: string;
    label_zoom: string;
    label_qr_size: string;
    label_title_font_size: string;
    store_logo_file: File | null;
}

export interface NodePrinterInfo {
    name: string;
    driver: string;
    port: string;
    status: string;
    forms?: string[];
}

export const PRESET_LABEL_SIZES = [
    { label: '50 × 25 مم (الأكثر شيوعاً)', w: 50, h: 25 },
    { label: '50 × 30 مم', w: 50, h: 30 },
    { label: '40 × 25 مم', w: 40, h: 25 },
    { label: '58 × 40 مم (رول 58 مم)', w: 58, h: 40 },
    { label: '60 × 40 مم (رول 60 مم)', w: 60, h: 40 },
];

export function toEan13(code: string): string {
    const digits = String(code || '').replace(/\D/g, '');
    let base12 = '';
    if (digits.length === 12) {
        base12 = digits;
    } else if (digits.length === 13) {
        base12 = digits.slice(0, 12);
    } else if (digits.length === 10) {
        base12 = '20' + digits;
    } else {
        base12 = digits.padStart(12, '0').slice(-12);
    }

    let sum = 0;
    for (let i = 0; i < 12; i++) {
        sum += parseInt(base12[i], 10) * (i % 2 === 0 ? 1 : 3);
    }
    const checkDigit = (10 - (sum % 10)) % 10;
    return base12 + checkDigit;
}
