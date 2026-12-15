# Home Purchase Calculator — itoowouldlikeahouse.com, itshouldnotbehard.com, i2wouldlikeahouse.com, i2wouldliketobuyahouse.com

FHA, conventional and VA purchase calculator with live market rates, rate buydowns, buyer and seller closing costs, down payment assistance for all 50 states plus DC (with each program's requirements, participating lenders and posted rates), an optional lender pre-approval section, and ZIP-code lookup of county loan limits and property tax. Static site, no server code, on Cloudflare's free plan.

```
public/index.html   the calculator page (HTML and CSS)
public/app.js       the calculator code (kept out of the page so the CSP can block inline scripts)
public/theme.js     light/dark switch
public/rates.json   market rates + FHA/VA/conventional rules and loan limits
public/dpa.json     down payment assistance programs, requirements, lender lists, posted program rates
public/geo.json     ZIP → county map with county loan limits, property-tax estimates and HUD income limits (built by a workflow)
public/help.json    text and links for the ⓘ explanations
public/_headers     security headers (incl. Content-Security-Policy); JSON never cached
scripts/geo/        builds geo.json (build_geo.py) — run only by the "ZIP and county data" workflow
scripts/browser-check/check.mjs   smoke test in Chromium, Firefox and WebKit
.github/workflows/  geo-data.yml (Jan 3, May 5, Jun 5 and Dec 18), browser-check.yml (every push to public/)
wrangler.jsonc      static-assets config and custom domain (no Worker code)
deploy.sh           optional manual deploy from a computer
```

## How it deploys
Cloudflare Workers Builds is connected to this repo. Every push to `main` deploys automatically to itoowouldlikeahouse.com — nothing to run locally. `www.itoowouldlikeahouse.com` redirects to the bare domain (a proxied DNS record plus a Cloudflare Redirect Rule, set up in the Cloudflare dashboard, not in this repo).

There is also a copy of the calculator as a private Claude artifact. It's a single-file version of the page (the script inlined) that loads the same four data files; page changes are made to both copies.

## Data refresh
A scheduled Claude task runs once a week — Fridays at 5:15 PM ET, or Thursday in a holiday week (after Mortgage News Daily's ~4 PM daily index). It:
- updates market rates and the Freddie Mac weekly average in `rates.json`, and FHA/VA/conforming rules when they officially change;
- re-checks 10 states' assistance programs against the agencies' own sites (amounts, terms, loan types, requirements, lender lists), refreshes every program's posted agency rate, confirms loan types for programs that don't publish them, and re-checks the bank lender grants;
- checks the links and rule wording in `help.json`;
- triggers the geo workflow if `geo.json` is behind for the year;
- commits `rates.json`, `dpa.json` and `help.json` to `main` as "Data refresh YYYY-MM-DD" (Cloudflare redeploys) and publishes the same files to the artifact.

It never changes `index.html`, `app.js`, `geo.json` or any other file.

## dpa.json
- `states.{XX}`: `programs` (statewide), `local` (city/county programs by area name) and `areaCounties` (county FIPS codes for each local area, so the ZIP field can pick it); `national` holds nationwide and bank programs.
- Each program has its amount and terms (`amount`, `type`, `forgiveYears`, `rate`, `termYears`), eligibility (`firstTimeOnly`, `minCredit`, `loanTypes`), `status` and provenance (`verified` = checked on the agency's own site that day).
- `loanTypes` lists only the first-mortgage types the agency allows — the page hides a program when the chosen loan type isn't in it. `loanTypesUnconfirmed: true` marks programs whose agency doesn't say; the page shows "Loan types not published — ask if … works".
- `details`: income/price limits, max DTI, homebuyer class, buyer contribution, required first mortgage, lender rules, other requirements and source. The page shows these as tags and a "Requirements & lenders" section, and treats a program as not fitting when the buyer's income, price or DTI is over a limit.
- `details.incomeAmiPct`: for programs whose income limit is a percentage of area median income (e.g. `115` for "≤115% AMI"; the top tier when there are several), so the page can check it without a dollar figure. It's left out when some buyers can skip the limit (targeted tracts, professions, a no-limit version of the product). `details.incomeAmiBySize: true` when the program's limits go by household size (most HUD HOME/CDBG-funded city and county programs).
  - The page uses HUD's income limits for the home's county (`geo.json` `hudAreas`, from HUD's Section 8 income-limits file: median family income and the 80% limits for 1–8 people). 80% programs that go by household size use HUD's own table; other percentages use the higher of pct × median (size-adjusted when `incomeAmiBySize`) and HUD's 80% figure scaled to that percentage. With HUD figures a program is ruled out when income is over the limit and gets an orange "close — confirm" tag within 3% under it.
  - Without a ZIP (or with one in another state), AMI limits are checked against the highest limit anywhere the program applies — its local area's counties, or the whole state — so income over that ceiling is ruled out everywhere; under it, the program gets an orange "enter your ZIP" tag.
  - Household size comes from the "Household" field (defaults to 1 person; buyers change it for bigger households).
  - If a county has no HUD figure, the page falls back to the Census median-family-income estimate (`m`) and rules a program out only when income is more than 10% over it.
- Orange "can't tell yet" tags (never hidden): `details.incomeLimitUnknown` (an income limit applies but no figure is published), `details.priceLimitUnknown` (same for price), `tractBased: true` (lender grants that depend on the home's census tract), `loanTypesUnconfirmed`. The weekly refresh replaces these with real numbers as agencies publish them.
- Every program card has a plain-English line on paying it back, with an ⓘ (help.json `payGrant` / `payForgivable` / `payDeferred` / `payRepay`), colored by what it costs with the buyer's numbers: green = never repaid or forgiven if they stay; orange = repaid later, or monthly at a rate below their mortgage rate; red = a monthly loan at or above their mortgage rate (or with no published rate). Repayable lines show the estimated monthly payment and total interest from the amount, `rate` (or `rateAboveFirst` points over the buyer's mortgage rate) and `termYears`.
- Down payment LOANS that aren't need-based (`type: "repay"` with no income limit, e.g. Chenoa's repayable version) are listed in their own group, "Down payment loans — not based on income", below the real assistance, and are never marked "Best fit".
- The list has three tabs above the cards, left to right: "Best fit" (meets every rule we can check, including the loan type picked at the top), "Possible good fit" (meets everything except the loan type) and "Doesn't work for you" (income, price or DTI over a limit, credit too low, first-time only, paused — each card with a red line saying why). Each tab has an ⓘ: help.json `dpaBest`, `dpaGood`, `dpaNoFit`. A chosen program is listed first in its own tab, and that tab opens when it's chosen. A chosen program that stops fitting stays selected but gets a red flag in the "Using" bar and in the results alerts.
- `govEmp` (optional): marks programs tied to government jobs. `levels` lists which of `local` (county or city), `state` and `federal` count; `who` names the employees. With `only: true` the program is just for them — the page puts it under "Doesn't work for you" unless the buyer ticks **Government employee?** in the Home & loan card and a matching level. Without `only`, everyone can use it and matching employees get more: `extra` is the chip text, `add` is dollars added to the amount and `max` replaces `amount.max`. Ticking Government employee with no level picked counts as any level (orange "pick … to confirm" chip). Teacher, first-responder and military programs stay in `group: "profession"` and aren't part of this. The weekly refresh should keep `govEmp` on these programs and add it to new ones that name government employees. As of Dec 15, 2026 no program is limited to federal employees (federal workers can use every general program like anyone else), so the Federal box currently matches nothing; tag one with `federal` if an agency ever offers it. Lender marketing sites such as "Public Servant Next Door" aren't agency programs and aren't listed.
- `details.lenderList` points to a top-level `lenderLists` entry (the agency's participating-lender list: `url`, `asOf`, `names` or `null` when the agency only offers a search); `details.agencyRates` holds the agency's posted rate for the program by loan type, with its date. Posted rates more than 21 days old aren't used.

## Lender pre-approval
An optional card under Down payment assistance. Picking an assistance program there selects it in the assistance list too, fills in the approved amount, turns Lender into a dropdown of that program's participating lenders, and fills Rate with the agency's posted rate. Anything the buyer types (their approved amount, rate, points, closing costs from the Loan Estimate) replaces the estimates; unchecking the box puts the market estimates back. A quoted rate is treated as already including its points.

## Caching
- `index.html`: Cloudflare's default `Cache-Control: public, max-age=0, must-revalidate`, so a deploy shows up on the next visit.
- `app.js` and `theme.js` are loaded with a content version (`app.js?v=<first 10 characters of its sha256>`) and must revalidate — **after editing `app.js` or `theme.js`, update its `?v=` in `index.html`**.
- `*.json`: `Cache-Control: no-cache` from `public/_headers`, and the page also fetches them with `cache: 'no-store'` — rates and programs are always the latest deployed copy.

Check the live headers:
```
curl -sI https://itoowouldlikeahouse.com/ | grep -i cache-control
curl -sI https://itoowouldlikeahouse.com/rates.json | grep -i cache-control
```

## ⓘ explanations
Tapping the ⓘ next to a field opens a short explanation with a link to an official source (CFPB, VA, HUD, FHFA, Census). The wording lives in `public/help.json`; numbers written as `{{token}}` (FHA MIP, upfront MIP, VA funding fee, conforming limit, seller-concession cap) are filled in from `rates.json` and the current inputs. Editing `help.json` doesn't reset saved inputs. A copy is built into `app.js` as a fallback — when adding an item, add it to both, and map the field to its key in `HELP_BY_INPUT` in `app.js`.

## Saved inputs
A visitor's inputs are kept only in their own browser (localStorage key `home-calc-v3`; no cookies, nothing on the server). They are cleared automatically when:
- the calculator's code changes — the page fingerprints its own script, so any edit to `app.js` resets saved inputs on the next visit;
- the data changes — the saved inputs remember the `updatedAt` of `rates.json`, `dpa.json` and `help.json` they were made with, so the weekly data refresh (or any edit to those files) resets them on the next visit; or
- 48 hours pass from the visitor's first entry (typing or picking in any field, or switching a loan type or toggle) — however often they come back in between. Checked on load, when a page comes back via Back/Forward, whenever an open tab comes back into view, and every 15 minutes. Clear all restarts the clock with the next entry.

A tab that's left open also checks for a newer version when it comes back into view, on focus (at most once a minute) and every 15 minutes: it re-reads `rates.json` (every data refresh changes its `updatedAt`) and the page itself (the `app.js?v=` hash on the site, or the inline script's fingerprint in the artifact). If either is newer, it clears the saved inputs and reloads.

The browser's own refilling of form fields on reload or Back is turned off (`autocomplete="off"` on every field, set by `app.js`), so the saved inputs are the only thing that brings entries back.

A short notice tells the visitor why their inputs were reset.

Visitors can also clear everything themselves with **Clear all** (the red button at the top right of the "Home & loan" card; one tap). It puts every field back to its starting value, including ZIP, assistance and pre-approval, and deletes the saved inputs in that browser, so a refresh stays empty. "Reset to defaults" at the bottom of the results does the same.

## Content-Security-Policy
Set in `public/_headers`. Scripts may only load from this site (`script-src 'self'`), so never add inline `<script>` blocks or `onclick="…"` attributes — put code in `app.js`. Inline styles are still allowed.

## Making changes
Edit files in `public/`, commit and push to `main` (or merge a pull request). Cloudflare deploys within a minute or two, and the browser-check workflow runs the page in Chromium, Firefox and WebKit at desktop and phone sizes. To run it locally: `npm i playwright && npx playwright install && node scripts/browser-check/check.mjs` (`ONLY=chromium` limits it to one engine).

## Manual deploy (optional)
If Cloudflare's GitHub build is ever disconnected: install Node (`brew install node`), then run `./deploy.sh` (first time: `./deploy.sh --login`). It validates the JSON files and deploys `public/` with Wrangler.
