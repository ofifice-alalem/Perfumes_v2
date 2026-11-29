export type ExportFormat = 'excel' | 'pdf';
export type ExportStatus = 'loading' | 'success' | 'error';

export interface ExportToastItem {
    id: string;
    format: ExportFormat;
    status: ExportStatus;
    title: string;
    detail?: string;
    blobUrl?: string;
    filename?: string;
}

type Listener = (items: ExportToastItem[]) => void;

let items: ExportToastItem[] = [];
const listeners = new Set<Listener>();
let counter = 0;

function notify() {
    const snapshot = [...items];
    listeners.forEach((fn) => fn(snapshot));
}

export function subscribeExportToasts(listener: Listener): () => void {
    listeners.add(listener);
    listener([...items]);
    return () => {
        listeners.delete(listener);
    };
}

export function dismissExportToast(id: string) {
    const target = items.find((item) => item.id === id);
    if (target?.blobUrl) {
        URL.revokeObjectURL(target.blobUrl);
    }
    items = items.filter((item) => item.id !== id);
    notify();
}

export function openExportToastFile(toast: ExportToastItem) {
    if (!toast.blobUrl) return;

    if (toast.format === 'pdf') {
        const win = window.open(toast.blobUrl, '_blank', 'noopener,noreferrer');
        if (!win) {
            const link = document.createElement('a');
            link.href = toast.blobUrl;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.style.display = 'none';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
        return;
    }

    const link = document.createElement('a');
    link.href = toast.blobUrl;
    link.setAttribute('download', toast.filename || 'export.xlsx');
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function upsertToast(item: ExportToastItem) {
    const idx = items.findIndex((i) => i.id === item.id);
    if (idx === -1) {
        items = [...items, item];
    } else {
        items = items.map((i) => (i.id === item.id ? item : i));
    }
    notify();
}

function parseFilenameFromHeader(disposition: string | null): string | null {
    if (!disposition) return null;

    const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
    if (utf8Match?.[1]) {
        try {
            return decodeURIComponent(utf8Match[1].trim());
        } catch {
            return utf8Match[1].trim();
        }
    }

    const asciiMatch = disposition.match(/filename="?([^";]+)"?/i);
    if (asciiMatch?.[1]) {
        return asciiMatch[1].trim();
    }

    return null;
}

export async function downloadExport(
    url: string,
    options?: {
        format?: ExportFormat;
        label?: string;
        fallbackFilename?: string;
    }
): Promise<boolean> {
    const format: ExportFormat = options?.format ?? (url.includes('/pdf') ? 'pdf' : 'excel');
    const formatLabel = format === 'pdf' ? 'PDF' : 'Excel';
    const id = `export-${Date.now()}-${++counter}`;

    upsertToast({
        id,
        format,
        status: 'loading',
        title: `جاري تجهيز ملف ${formatLabel}...`,
        detail: options?.label || 'يرجى الانتظار، سيتم تنزيل الملف تلقائياً عند الانتهاء',
    });

    try {
        const response = await fetch(url, {
            method: 'GET',
            credentials: 'same-origin',
            headers: {
                'X-Requested-With': 'XMLHttpRequest',
            },
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('text/html') && response.redirected && response.url.includes('/login')) {
            window.location.href = '/login';
            dismissExportToast(id);
            return false;
        }

        const blob = await response.blob();
        if (blob.size === 0) {
            throw new Error('الملف الناتج فارغ');
        }

        const headerFilename = parseFilenameFromHeader(response.headers.get('content-disposition'));
        const ext = format === 'pdf' ? 'pdf' : 'xlsx';
        const filename = headerFilename || options?.fallbackFilename || `export-${new Date().toISOString().slice(0, 10)}.${ext}`;

        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.setAttribute('download', filename);
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        const keepBlobForOpen = format === 'pdf';
        if (!keepBlobForOpen) {
            setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
        }

        upsertToast({
            id,
            format,
            status: 'success',
            title: `تم تصدير ملف ${formatLabel} بنجاح`,
            detail: filename,
            blobUrl: keepBlobForOpen ? blobUrl : undefined,
            filename,
        });

        setTimeout(() => {
            dismissExportToast(id);
        }, 12000);

        return true;
    } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'خطأ غير متوقع';
        upsertToast({
            id,
            format,
            status: 'error',
            title: `فشل تصدير ملف ${formatLabel}`,
            detail: `تعذر إتمام العملية (${errMsg})`,
        });

        return false;
    }
}
