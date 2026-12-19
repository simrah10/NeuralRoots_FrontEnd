/**
 * Formatting helpers for currency, numbers, units, and dates.
 */

export function formatCurrency(amount) {
  const value = Math.round(Number(amount) || 0);
  const sign = value < 0 ? '-' : '';
  return `${sign}₹${Math.abs(value).toLocaleString('en-IN')}`;
}

export function formatSignedCurrency(amount) {
  const value = Math.round(Number(amount) || 0);
  if (value === 0) return '₹0';
  return `${value > 0 ? '+' : '-'}₹${Math.abs(value).toLocaleString('en-IN')}`;
}

export function formatQuantity(quantity, unit, t) {
  const num = Number(quantity) || 0;
  const formatted = num % 1 === 0 ? num.toLocaleString('en-IN') : num.toFixed(1);
  if (typeof t === 'function') {
    const unitLabel =
      unit === 'kg'
        ? t('common.kg')
        : num === 1
        ? t('common.quintalSingle')
        : t('common.quintals');
    return `${formatted} ${unitLabel}`;
  }
  return `${formatted} ${unit === 'kg' ? 'kg' : num === 1 ? 'quintal' : 'quintals'}`;
}

export function formatDateReadable(dateStr) {
  if (!dateStr) return 'Not specified';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
