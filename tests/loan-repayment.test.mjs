import assert from 'node:assert/strict';
import test from 'node:test';
import { loanRepayment } from '../src/lib/loan-repayment.ts';

test('interest-free installments divide the principal and keep total interest at zero', () => {
  assert.deepEqual(loanRepayment(100000, 0, 3), {
    payment: 100000 / 36, interest: 0, total: 100000, months: 36,
  });
});

test('twelve fixed installments retire a one-year loan at 12% annual interest', () => {
  const principal = 100000;
  const { payment, interest, total, months } = loanRepayment(principal, 12, 1);
  assert.equal(months, 12);
  assert.deepEqual([payment, interest, total].map(Math.round), [8885, 6619, 106619]);

  let balance = principal;
  let accruedInterest = 0;
  for (let month = 0; month < months; month++) {
    const charge = balance * 0.01;
    accruedInterest += charge;
    balance += charge - payment;
  }
  assert.ok(Math.abs(balance) < 0.001);
  assert.ok(Math.abs(interest - accruedInterest) < 0.001);
});
