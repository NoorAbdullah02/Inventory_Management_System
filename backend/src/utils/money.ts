/** Money helpers — everything is stored as numeric(12,2); we round to 2dp. */
export const toNum = (v: unknown): number => {
  const n = typeof v === "string" ? parseFloat(v) : Number(v);
  return Number.isFinite(n) ? Math.round((n + Number.EPSILON) * 100) / 100 : 0;
};

export const round2 = (n: number): number =>
  Math.round((n + Number.EPSILON) * 100) / 100;
