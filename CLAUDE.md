# Home Purchase Calculator

Read `README.md` for how the site, its data files and deploys work.

## When refreshing `public/dpa.json` (the weekly data refresh included)

Some programs have a `byLoan` field: rules that differ by first-mortgage type (`fha`, `va`, `conv`, `usda`). It holds only what differs from the program's base rules, and the page checks buyers against it. Steve asked for this on Dec 20, 2026 so conventional buyers aren't judged by FHA rules.

- Never drop `byLoan`. When you update a program's base credit score, income limit, price limit, DTI or amount, update its `byLoan` entries from the same agency source in the same edit.
- When you verify a program, check whether the agency sets different terms for conventional and government loans. If it does, put the difference in `byLoan`. Never guess; leave it out when the agency gives no number.
- Allowed keys: `minCredit`, `amount`, `forgiveYears`, `rateAboveFirst`, `incomeMax` or `incomeAmiPct` (never both), `incomeAmiBySize`, `priceMax`, `maxDti`, `contribPct`, `contribAmt`. `null` means no known limit for that type.
- Every `byLoan` key must be one of the program's `loanTypes`. If a loan type is removed from a program, remove its `byLoan` entry too.
- `details.agencyRates` should carry the agency's conventional rate as well as its government rate whenever both are posted. If the agency posts a higher conventional rate for income over 80% of area median, put it in `agencyRates.convOver80` and refresh it with the others; remove it if it's no longer posted.
- `agencyRates` can also hold `repeat` (rates by loan type for repeat buyers, when they differ from first-time buyers) and `tip` (one short plain sentence per loan type, or `all`, shown to buyers under the rate: other posted options such as bond money or a different assistance size). Tips quote numbers, so update or remove them every time the rates change.
- Rate pages found Dec 20, 2026: Florida, Kansas and Tucson are on ehousingplus.com "program-highlights" pages; South Dakota is sdhousing.org/ready-to-buy/interest-rates. The rate used must be for the same assistance size as the program's `amount`.
- Not usable that day: CalHFA's rate page showed N/A for every first mortgage (add rates when it posts them). Kentucky's rate page redirects to a lender login and two indexed copies disagree. CHFA (Colorado) shows rates only to lenders. Montana's page moved to commerce.mt.gov/Housing/Homeownership/Current-Rates-Income-and-Purchase-Price-Limits and hasn't been read there yet. Hawaii hasn't been searched.
- Assistance sizes (Steve, Dec 31, 2026): when the buyer chooses how much assistance to take (for example 3%, 4% or 5% of the loan, usually with a higher rate for more), list the sizes in `amount.options` (percents, or `{"pct": n, "max": n}` when a size has its own cap) and set `amount.pct` to the smallest. The page shows a dropdown and starts at the smallest. Don't use `options` for amounts set by income, credit score or loan size; those aren't the buyer's choice. A `byLoan` entry's `amount` can carry its own `options` (e.g. WSHFC's 5% is FHA and conventional only).
- `agencyRates.pct` is the assistance size the main rates are for, and `agencyRates.byOption` holds the posted rates for the other sizes (`{"4": {"fha": n, "conv": n, "convOver80": n, "repeat": {...}}}`), each with only the keys the page posts. Refresh every size with the main rates in the same edit. Remove a size the page no longer posts; the page then shows an estimate for it. Keep `pct` and the sizes in `amount.options` in step.
- `national` includes `fannie-homeready-2500` (Fannie Mae's HomeReady credit, conventional only). Fannie's lender letter LL-2024-01 gives its end date; re-check it with the lender grants.

## Keeping it current (every weekly run)

Steve, Dec 20, 2026: the calculator is meant to be dynamic and plausible given the relevant data, and the Friday run is there to make it as close to real time as possible.

- Refresh every `agencyRates` entry from the agency's live page, with its `repeat`, `convOver80` and `tip` values. If a page has no date, use the check date only when you read the live page that day.
- When the live page still shows an older date and the same rates, leave `date` alone and set `agencyRates.checked` to today. The page counts its 21 days from the later of the two. Set `checked` only when you read the live page that day, never from a stored copy or a search result. (Arkansas and Maine often keep one rate for weeks; without this they'd drop off while still correct.)
- Never delete `agencyRates` just because `date` is more than 21 days old. Delete it only when the agency has stopped posting the rate, or when neither `date` nor `checked` is within 60 days.
- Then look for posted rates in states that have none: up to 8 states a run, largest first, skipping ones checked in the last 4 weeks. Record what you found (page, or why it can't be used) in the run summary.
- If a rate can't be confirmed as current, leave it out. The page then shows its labeled estimate, which is better than an old number.
- If an agency's posted assistance size changes, update the program's `amount` and `amountText` to match.
- In the summary, list the states still without posted rates, and any program whose posted rate was neither dated nor checked in the last 14 days.

## When refreshing `public/rates.json`

- Never drop `program.conv.llpa`. It's Fannie Mae's Loan-Level Price Adjustment Matrix (purchase loans, terms over 15 years). When Fannie publishes a newer matrix, copy its numbers exactly and update `asOf`; if it can't be read, leave it alone.
- Never edit `public/state-rates.json` by hand. The "State rate differences" workflow builds it.
