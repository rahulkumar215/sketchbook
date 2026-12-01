/** Money is stored in paise (₹1 = 100) so sums never drift. */

const WHOLE = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const EXACT = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 12050 → "₹120.50", 1250000 → "₹12,500" (Indian grouping). */
export function formatRupees(paise: number): string {
  return (paise % 100 ? EXACT : WHOLE).format(paise / 100);
}

/** "120.50" → 12050; null if it isn't a positive amount. */
export function parseRupees(text: string): number | null {
  const cleaned = text.replace(/[₹,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const paise = Math.round(Number(cleaned) * 100);
  return paise > 0 ? paise : null;
}

/** For an input's value: 12050 → "120.50", 12000 → "120". */
export function paiseToInput(paise: number): string {
  return paise % 100 ? (paise / 100).toFixed(2) : String(paise / 100);
}

const COMPACT = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  notation: "compact",
  maximumFractionDigits: 1,
});

/** For tight spots like tab badges: 12345600 → "₹1.2L". */
export function formatRupeesShort(paise: number): string {
  return paise < 100_000 ? formatRupees(paise) : COMPACT.format(paise / 100);
}
