// Same log-normal salary model as the backend's SalaryModel.java, used to draw the
// offer curve and to update it instantly while the offer slider moves.

export function normalCdf(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  const erf = 1 - poly * Math.exp(-x * x);
  return z >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf);
}

/** Share (0 to 1) of placed students whose package was below the offer. */
export function percentileOf(offer: number, median: number, sigma: number): number {
  if (offer <= 0 || median <= 0 || sigma <= 0) return 0;
  return normalCdf((Math.log(offer) - Math.log(median)) / sigma);
}

export function lognormalPdf(x: number, median: number, sigma: number): number {
  if (x <= 0) return 0;
  const d = Math.log(x) - Math.log(median);
  return Math.exp(-(d * d) / (2 * sigma * sigma)) / (x * sigma * Math.sqrt(2 * Math.PI));
}
