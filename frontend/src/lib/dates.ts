/** Helpers for turning form inputs (local time) into the ISO strings the API expects. */

/** "2026-12-20" -> ISO of local 00:00 that day. Empty input stays empty (filter not set). */
export const dayStartIso = (yyyyMmDd: string): string => (yyyyMmDd ? new Date(`${yyyyMmDd}T00:00:00`).toISOString() : '');

/** "2026-12-20" -> ISO of the last millisecond of that local day. */
export const dayEndIso = (yyyyMmDd: string): string => (yyyyMmDd ? new Date(`${yyyyMmDd}T23:59:59.999`).toISOString() : '');

const pad = (n: number) => String(n).padStart(2, '0');

/** ISO string -> value for <input type="datetime-local"> in local time. */
export function toDateTimeLocal(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** <input type="datetime-local"> value -> ISO string. */
export const fromDateTimeLocal = (value: string): string => new Date(value).toISOString();
