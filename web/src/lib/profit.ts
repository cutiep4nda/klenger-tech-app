export interface ProfitSplit {
  /** Bagian modal yang sudah tertutup pemasukan, dalam persen lebar batang. */
  coveredPercent: number;
  /** Untung, atau kekurangan modal bila rugi. */
  rest: number;
  loss: boolean;
}

/** Pembagian batang modal/untung hari ini. null = tidak ada yang bisa digambar (modal belum diisi, atau semuanya 0). */
export function profitSplit(revenue: number, capital: number | null): ProfitSplit | null {
  if (capital === null) return null;
  const whole = Math.max(revenue, capital);
  if (whole <= 0) return null;
  return { coveredPercent: (Math.min(revenue, capital) / whole) * 100, rest: Math.abs(revenue - capital), loss: revenue < capital };
}
