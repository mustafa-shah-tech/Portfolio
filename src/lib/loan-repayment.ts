/** Fixed-rate monthly amortization, with an interest-free branch. */
export function loanRepayment(principal: number, annualRate: number, years: number) {
  const rate = annualRate / 1200;
  const months = years * 12;
  const payment = rate === 0 ? principal / months : principal * rate / -Math.expm1(-months * Math.log1p(rate));
  const total = rate === 0 ? principal : payment * months;
  return { payment, interest: total - principal, total, months };
}
