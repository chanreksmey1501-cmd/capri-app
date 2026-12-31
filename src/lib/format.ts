export const TZ = 'Asia/Phnom_Penh';
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
export const date = (v?: string | null) =>
  v ? new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(v)) : '—';
export const dateTime = (v: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: TZ, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(v));

/** Formats a decimal string without floating point math. */
export function money(value: string | number | null | undefined, currency: string) {
  if (value === null || value === undefined) return '—';
  const [whole, frac = ''] = String(value).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return currency === 'KHR' && !/[1-9]/.test(frac) ? `${grouped} KHR` : `${grouped}.${frac.padEnd(2, '0')} ${currency}`;
}
