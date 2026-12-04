export const CURRENCY_LABEL = 'دينار';

/**
 * Formats numeric monetary values using standard comma-separated notation.
 */
export function formatMoney(value: string | number, fractionDigits = 2): string {
  const num = typeof value === 'number' ? value : parseFloat(value);
  if (isNaN(num)) return '0';
  return num.toLocaleString('en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

/**
 * Formats ISO or SQL timestamps into compact DD-MM-YY labels.
 */
export function formatShortDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value.replace(' ', 'T'));
  if (isNaN(date.getTime()) || date.getFullYear() < 2000) return '—';
  return date
    .toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' })
    .replace(/\//g, '-');
}

/**
 * Formats ISO or SQL timestamps with date and 12-hour clock time.
 */
export function formatDateTime(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value.replace(' ', 'T'));
  if (isNaN(date.getTime()) || date.getFullYear() < 2000) return '—';
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${yyyy}-${mm}-${dd} | ${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
}

/**
 * Formats a numeric quantity without forced trailing zeroes.
 */
export function formatQuantity(value: string | number): string {
  const num = typeof value === 'number' ? value : parseFloat(value);
  if (isNaN(num)) return '0';
  return num.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/**
 * Returns the Arabic unit label matching the product category unit and quantity.
 */
export function formatQuantityUnitLabel(
  quantity: string | number,
  unit?: string | null
): string {
  if (!unit) return '';
  if (unit === 'ml') return 'ملي';
  if (unit === 'g') return 'جرام';
  if (unit === 'pcs') {
    const num = typeof quantity === 'number' ? quantity : parseFloat(quantity);
    return Number.isInteger(num) && num >= 3 && num <= 10 ? 'قطع' : 'قطعة';
  }
  return unit;
}
