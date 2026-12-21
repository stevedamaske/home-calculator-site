# Home Purchase Calculator

Read `README.md` for how the site, its data files and deploys work.

## When refreshing `public/dpa.json` (the weekly data refresh included)

Some programs have a `byLoan` field: rules that differ by first-mortgage type (`fha`, `va`, `conv`, `usda`). It holds only what differs from the program's base rules, and the page checks buyers against it. Steve asked for this on Dec 20, 2026 so conventional buyers aren't judged by FHA rules.

- Never drop `byLoan`. When you update a program's base credit score, income limit, price limit, DTI or amount, update its `byLoan` entries from the same agency source in the same edit.
- When you verify a program, check whether the agency sets different terms for conventional and government loans. If it does, put the difference in `byLoan`. Never guess; leave it out when the agency gives no number.
- Allowed keys: `minCredit`, `amount`, `forgiveYears`, `rateAboveFirst`, `incomeMax` or `incomeAmiPct` (never both), `incomeAmiBySize`, `priceMax`, `maxDti`, `contribPct`, `contribAmt`. `null` means no known limit for that type.
- Every `byLoan` key must be one of the program's `loanTypes`. If a loan type is removed from a program, remove its `byLoan` entry too.
- `details.agencyRates` should carry the agency's conventional rate as well as its government rate whenever both are posted. If the agency posts a higher conventional rate for income over 80% of area median, put it in `agencyRates.convOver80` and refresh it with the others; remove it if it's no longer posted.
- `national` includes `fannie-homeready-2500` (Fannie Mae's HomeReady credit, conventional only). Fannie's lender letter LL-2024-01 gives its end date; re-check it with the lender grants.

## When refreshing `public/rates.json`

- Never drop `program.conv.llpa`. It's Fannie Mae's Loan-Level Price Adjustment Matrix (purchase loans, terms over 15 years). When Fannie publishes a newer matrix, copy its numbers exactly and update `asOf`; if it can't be read, leave it alone.
- Never edit `public/state-rates.json` by hand. The "State rate differences" workflow builds it.
