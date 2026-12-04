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
