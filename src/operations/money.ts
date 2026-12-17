export function money(minor: number, currency = 'USD') {
  const format = new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency,
    currencyDisplay: 'code',
  });
  return format.format(
    minor / 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2)
  );
}
