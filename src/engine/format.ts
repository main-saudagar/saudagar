/** Uang dalam dolar → `$600`, `$1.250`, `-$150`. */
export function dollar(v: number): string {
  return `${v < 0 ? '-' : ''}$${Math.abs(v).toString().replace(/\B(?=(\d{3})+$)/g, '.')}`;
}
export const signed = (v: number): string => (v > 0 ? `+${dollar(v)}` : dollar(v));
