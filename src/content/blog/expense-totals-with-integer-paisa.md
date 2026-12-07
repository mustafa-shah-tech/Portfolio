---
title: Calculating expense totals with integer paisa
description: Parse decimal currency once, use integer minor units for arithmetic, and format only at the display boundary.
date: 2026-12-06
category: Application engineering
tags: [TypeScript, Money]
project:
  label: Try the Khaata ledger demo
  path: projects/khaata/#project-demo
---
A ledger needs to give the same answer when you add the lines separately and when you show a combined total. JavaScript numbers use binary floating point. Decimal fractions such as 0.1 can therefore introduce rounding artifacts when added directly.

## Parse at the input boundary

For a small ledger that stores Pakistani rupees, accept a nonnegative decimal string with up to two fractional digits. Split the whole rupees and fractional part, pad the latter to two digits, and combine them as paisa. For example, `12.3` becomes `1230` paisa and `0.09` becomes `9`.

The example accepts up to eight whole digits. The explicit bound limits the size of input before conversion.

```ts
function parsePaisa(input: string): bigint {
  const decimal = /^(\d{1,8})(?:\.(\d{1,2}))?$/;
  const match = decimal.exec(input.trim());
  if (!match) {
    throw new Error('Enter an amount such as 12.30.');
  }

  const [, rupees, fraction = ''] = match;
  const paisa = BigInt(fraction.padEnd(2, '0'));
  return 100n * BigInt(rupees) + paisa;
}

parsePaisa('0.10') + parsePaisa('0.20');
```

The expression returns `30n`, or 30 paisa.

## Keep the arithmetic in minor units

Income and expense totals can use the same unit. Subtract expenses from income before formatting. Allow the net result to go negative and display that sign clearly. Validate the amount range and the accumulated total if the tool accepts unbounded input.

## Test the cases that change the design

Check that 0.10 plus 0.20 displays as 0.30, that expenses can exceed income, and that deleting a row changes the total once. An empty ledger should read as zero. Reject malformed input and values with too many decimal places so the tool never silently rounds what the user typed.

The Khaata case study includes a browser-only ledger that demonstrates these mechanics with sample transactions.
