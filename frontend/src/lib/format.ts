const inr = (fractionDigits: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });

const formatMoney = (amount: number) => inr(Number.isInteger(amount) ? 0 : 2).format(amount);

/** "₹1,500", "₹499.50", or "Free". */
export function formatPrice(price: number): string {
  return price === 0 ? 'Free' : formatMoney(price);
}

/** Price × quantity, computed in paise so 19.99 × 3 is exactly 59.97. */
export function formatTotal(price: number, quantity: number): string {
  return formatMoney((Math.round(price * 100) * quantity) / 100);
}

export interface DateParts {
  weekday: string;
  day: string;
  month: string;
  time: string;
}

/** Pieces of a date used by the ticket stub, in the viewer's local time zone. */
export function formatDateParts(iso: string): DateParts {
  const d = new Date(iso);
  return {
    weekday: d.toLocaleDateString('en-IN', { weekday: 'short' }),
    day: d.toLocaleDateString('en-IN', { day: 'numeric' }),
    month: d.toLocaleDateString('en-IN', { month: 'short' }),
    time: d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase(),
  };
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}
