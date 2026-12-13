export const fmt$ = (n: number, sign = false) => {
  const a = Math.abs(n), s = n < 0 ? "-" : sign ? "+" : "";
  const dp = a >= 1000 ? 0 : a >= 1 ? 2 : a >= 0.01 ? 4 : 5;
  return s + "$" + a.toLocaleString("en-US", { minimumFractionDigits: a >= 1000 ? 0 : Math.min(2, dp), maximumFractionDigits: dp });
};
export const short = (a: string) => (a.length > 12 ? a.slice(0, 6) + "…" + a.slice(-6) : a);
