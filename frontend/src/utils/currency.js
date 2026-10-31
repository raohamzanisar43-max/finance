/**
 * Finance Portal — currency formatting.
 * All amounts are Pakistani Rupees (PKR), shown with Indian-style digit grouping
 * (e.g. Rs 1,25,000), which is the convention used in Pakistan.
 */
export const CURRENCY_CODE = 'PKR';

const formatter = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 });

export const formatPKR = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return 'Rs 0';
  const body = formatter.format(Math.abs(n));
  return `${n < 0 ? '-' : ''}Rs ${body}`;
};
