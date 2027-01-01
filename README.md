# Home Purchase Calculator — itoowouldlikeahouse.com, itshouldnotbehard.com, i2wouldlikeahouse.com, i2wouldliketobuyahouse.com

FHA, conventional and VA purchase calculator with live market rates, rate buydowns, buyer and seller closing costs, down payment assistance for all 50 states plus DC (with each program's requirements, participating lenders and posted rates), an optional lender pre-approval section, and ZIP-code lookup of county loan limits and property tax. Static site, no server code, on Cloudflare's free plan.

```
public/index.html   the calculator page (HTML and CSS)
public/app.js       the calculator code (kept out of the page so the CSP can block inline scripts)
public/theme.js     light/dark switch
public/rates.json   market rates + FHA/VA/conventional rules and loan limits
public/dpa.json     down payment assistance programs, requirements, lender lists, posted program rates
public/geo.json     ZIP → county map with county loan limits, property-tax estimates and HUD income limits (built by a workflow)
public/state-rates.json   state rate differences and buyer spread by loan type (built by a workflow from HMDA)
public/help.json    text and links for the ⓘ explanations
public/vendor/pdfjs-6.5.438/   pdf.js (Mozilla, Apache-2.0, legacy build + image-decoder wasm) for the quote reader — loaded only when someone adds a PDF
public/vendor/tesseract-7.0.0/ Tesseract OCR (tesseract.js 7, Apache-2.0; English best_int model) — loaded only for screenshots, photos and scans
public/_headers     security headers (incl. Content-Security-Policy); JSON never cached
scripts/geo/        builds geo.json (build_geo.py) — run only by the "ZIP and county data" workflow
scripts/rates/      builds state-rates.json (build_state_rates.py) — run by the "State rate differences" workflow
scripts/browser-check/check.mjs   smoke test in Chromium, Firefox and WebKit
scripts/quotes/     test.mjs + samples.json — checks the quote reader against sample Loan Estimates and lender texts
.github/workflows/  geo-data.yml (Jan 3, May 5, Jun 5 and Dec 18), browser-check.yml (every push to public/)
CLAUDE.md           rules the weekly refresh follows for loan-type terms (byLoan)
wrangler.jsonc      static-assets config and custom domain (no Worker code)
deploy.sh           optional manual deploy from a computer
```

## How it deploys
Cloudflare Workers Builds is connected to this repo. Every push to `main` deploys automatically to itoowouldlikeahouse.com — nothing to run locally. `www.itoowouldlikeahouse.com` redirects to the bare domain (a proxied DNS record plus a Cloudflare Redirect Rule, set up in the Cloudflare dashboard, not in this repo).

There is also a copy of the calculator as a private Claude artifact. It's a single-file version of the page (the script inlined) that loads the same four data files; page changes are made to both copies. One exception: the artifact copy's "Compare lender quotes" card takes pasted and typed-in quotes only — it doesn't carry `vendor/` (pdf.js, Tesseract), so it points buyers to the site for PDFs and screenshots, and its inline script replaces `addFiles` with that message.

## Data refresh
Two scheduled Claude tasks keep the data current. The small one runs Monday to Thursday at 5:40 PM ET and updates only the national rates and up to 8 agency rate pages, oldest first ("Rate refresh YYYY-MM-DD"). The full one is below.

A scheduled Claude task runs once a week — Fridays at 5:15 PM ET, or Thursday in a holiday week (after Mortgage News Daily's ~4 PM daily index). It:
- updates market rates and the Freddie Mac weekly average in `rates.json`, and FHA/VA/conforming rules when they officially change;
- re-checks 10 states' assistance programs against the agencies' own sites (amounts, terms, loan types, requirements, lender lists), refreshes every program's posted agency rate, confirms loan types for programs that don't publish them, and re-checks the bank lender grants;
- checks the links and rule wording in `help.json`;
- triggers the geo workflow if `geo.json` is behind for the year;
- commits `rates.json`, `dpa.json` and `help.json` to `main` as "Data refresh YYYY-MM-DD" (Cloudflare redeploys) and publishes the same files to the artifact.

It never changes `index.html`, `app.js`, `geo.json` or any other file.

## How each rate is worked out
`startRate()` in `app.js` picks the rate for each loan type, and the line under the rate boxes says which was used:
1. **The buyer's own quote**, if they typed one or entered it in Lender pre-approval.
2. **The agency's posted rate** (`details.agencyRates`, 21 days old or newer), when they've picked a program and a 30-year term. `convOver80` is used for conventional when income is over 80% of area median. `repeat` replaces the rates when First-time buyer is unticked, and `tip` is shown under the rate.
3. **An estimate:** the national index in `rates.json`, plus
   - conventional only: Fannie Mae's price adjustments (`program.conv.llpa`) by credit score, down payment, 2–4 units and high-balance loans, at `ratePerPoint` (0.25) of rate per point. The index assumes a 780 score and 25% down, where the adjustment is zero. It's waived at up to 80% of area median income, or for first-time buyers up to 100% (120% in high-cost areas); that needs an income and a ZIP.
   - the state difference from `state-rates.json`.

`state-rates.json` compares about 2.4 million federal loan records (HMDA) a year with similar loans elsewhere. `adj` is non-zero only when two years and two measures agree and average at least 0.05 points; most conventional states are 0. `lo`/`hi` are where the middle half of buyers sit around it. HMDA has no credit scores, so some of a state's FHA/VA difference may be its buyers' credit. Run the workflow by hand once a year, after the new HMDA file comes out (around the end of June).

## dpa.json
- `states.{XX}`: `programs` (statewide), `local` (city/county programs by area name) and `areaCounties` (county FIPS codes for each local area, so the ZIP field can pick it); `national` holds nationwide and bank programs.
- Each program has its amount and terms (`amount`, `type`, `forgiveYears`, `rate`, `termYears`), eligibility (`firstTimeOnly`, `minCredit`, `loanTypes`), `status` and provenance (`verified` = checked on the agency's own site that day).
- `loanTypes` lists only the first-mortgage types the agency allows — the page hides a program when the chosen loan type isn't in it. `loanTypesUnconfirmed: true` marks programs whose agency doesn't say; the page shows "Loan types not published — ask if … works".
- `byLoan` (optional): rules that differ by first-mortgage type, keyed `fha`, `va`, `conv`, `usda`. Each entry holds only what's different from the program's base rules: `minCredit`, `amount`, `forgiveYears`, `rateAboveFirst`, `incomeMax` or `incomeAmiPct` (either one replaces both base income limits), `incomeAmiBySize`, `priceMax`, `maxDti`, `contribPct`, `contribAmt`; `null` means no known limit for that type. Example: Cobb County takes FHA at 660+ credit and conventional at 640+ but only up to 80% of area median income. The page checks a buyer against the rules for the loan type picked at the top, and the "Compare loan types" panel uses each type's own amount. Add one only from the agency's own terms, and keep it through every data refresh.
- Every card has a "Loan types" line listing the types the program takes, plus the agency's posted mortgage rate for each type when it's 21 days old or newer.
- `details`: income/price limits, max DTI, homebuyer class, buyer contribution, required first mortgage, lender rules, other requirements and source. The page shows these as tags and a "Requirements & lenders" section, and treats a program as not fitting when the buyer's income, price or DTI is over a limit.
- `details.incomeAmiPct`: for programs whose income limit is a percentage of area median income (e.g. `115` for "≤115% AMI"; the top tier when there are several), so the page can check it without a dollar figure. It's left out when some buyers can skip the limit (targeted tracts, professions, a no-limit version of the product). `details.incomeAmiBySize: true` when the program's limits go by household size (most HUD HOME/CDBG-funded city and county programs).
  - The page uses HUD's income limits for the home's county (`geo.json` `hudAreas`, from HUD's Section 8 income-limits file: median family income and the 80% limits for 1–8 people). 80% programs that go by household size use HUD's own table; other percentages use the higher of pct × median (size-adjusted when `incomeAmiBySize`) and HUD's 80% figure scaled to that percentage. With HUD figures a program is ruled out when income is over the limit and gets an orange "close — confirm" tag within 3% under it.
  - Without a ZIP (or with one in another state), AMI limits are checked against the highest limit anywhere the program applies — its local area's counties, or the whole state — so income over that ceiling is ruled out everywhere; under it, the program gets an orange "enter your ZIP" tag.
  - Household size comes from the "Household" field (defaults to 1 person; buyers change it for bigger households).
  - If a county has no HUD figure, the page falls back to the Census median-family-income estimate (`m`) and rules a program out only when income is more than 10% over it.
- Orange "can't tell yet" tags (never hidden): `details.incomeLimitUnknown` (an income limit applies but no figure is published), `details.priceLimitUnknown` (same for price), `tractBased: true` (lender grants that depend on the home's census tract), `loanTypesUnconfirmed`. The weekly refresh replaces these with real numbers as agencies publish them.
- Every program card has a plain-English line on paying it back, with an ⓘ (help.json `payGrant` / `payForgivable` / `payDeferred` / `payRepay`), colored by what it costs with the buyer's numbers: green = never repaid or forgiven if they stay; orange = repaid later, or monthly at a rate below their mortgage rate; red = a monthly loan at or above their mortgage rate (or with no published rate). Repayable lines show the estimated monthly payment and total interest from the amount, `rate` (or `rateAboveFirst` points over the buyer's mortgage rate) and `termYears`.
- Down payment LOANS that aren't need-based (`type: "repay"` with no income limit, e.g. Chenoa's repayable version) are listed in their own group, "Down payment loans — not based on income", below the real assistance, and are never marked "Best fit".
- The list has three tabs above the cards, left to right: "Best fit" (meets every rule we can check, including the loan type picked at the top), "Possible good fit" (doesn't fit with the loan type picked, but would with another — each type's own rules are checked) and "Doesn't work for you" (income, price or DTI over a limit, credit too low, first-time only, paused — each card with a red line saying why). Each tab has an ⓘ: help.json `dpaBest`, `dpaGood`, `dpaNoFit`. Each card's Use control is a tick box (tap to use, tap "Using" again to stop), or, when the program has amount choices, a list: pick an amount to use the program at it, or "Stop using". Set sizes list smallest first; "up to" steps list the full amount first. A chosen program is listed first in its own tab, and that tab opens when it's chosen. A chosen program that stops fitting stays selected but gets a red flag in the "Using" bar and in the results alerts.
- `govEmp` (optional): marks programs tied to government jobs. `levels` lists which of `local` (county or city), `state` and `federal` count; `who` names the employees. With `only: true` the program is just for them — the page puts it under "Doesn't work for you" unless the buyer ticks **Government employee?** in the Home & loan card and a matching level. Without `only`, everyone can use it and matching employees get more: `extra` is the chip text, `add` is dollars added to the amount and `max` replaces `amount.max`. Ticking Government employee with no level picked counts as any level (orange "pick … to confirm" chip). Teacher, first-responder and military programs stay in `group: "profession"` and aren't part of this. The weekly refresh should keep `govEmp` on these programs and add it to new ones that name government employees. As of Dec 15, 2026 no program is limited to federal employees (federal workers can use every general program like anyone else), so the Federal box currently matches nothing; tag one with `federal` if an agency ever offers it. Lender marketing sites such as "Public Servant Next Door" aren't agency programs and aren't listed.
- `details.lenderList` points to a top-level `lenderLists` entry (the agency's participating-lender list: `url`, `asOf`, `names` or `null` when the agency only offers a search); `details.agencyRates` holds the agency's posted rate for the program by loan type, with its date. Posted rates more than 21 days old aren't used. Programs where the buyer picks an assistance size (`amount.options`) show an "Assistance size" dropdown on the card and under Program, starting at the smallest (`amount.pct`); the pick is saved per program. "Up to" programs (amountText says "up to N%" matching `amount.pct`, or "up to $N" matching `amount.max`) get a "Take" dropdown once picked: percent steps up to the limit, or quarters of the dollar limit, starting at the full amount. These steps are made by the page, so no data field is needed. The posted rate follows the size: `agencyRates.pct` is the size the main rates are for and `agencyRates.byOption` holds the others. A size with no posted rate gets the estimate, with a note saying so. The 21 days count from `date` (the agency's own date) or `checked` (the last day the live page was read and still showed the same rates), whichever is later.
- If `dpa.json` can't load, the page shows no programs, says so and retries every 20 seconds. `DPA_FALLBACK` in `app.js` holds only state, agency and area names; never put programs back in it. `FALLBACK` is a dated copy of `rates.json`, shown as an "Offline copy"

## Lender pre-approval
An optional card under Down payment assistance. Picking an assistance program there selects it in the assistance list too, fills in the approved amount, turns Lender into a dropdown of that program's participating lenders, and fills Rate with the agency's posted rate. Anything the buyer types (their approved amount, rate, points, closing costs from the Loan Estimate) replaces the estimates; unchecking the box puts the market estimates back. A quoted rate is treated as already including its points.

## Compare lender quotes
An optional card under Lender pre-approval. Buyers add Loan Estimate PDFs, screenshots, photos or scans (button, drag-and-drop, or pasting an image), paste a lender's email or text, or type a quote in; up to 6 sit side by side with the best figure in each row in green, plus "Lender fees after credits" and "Interest + lender fees, first 5 years" (interest over 60 months + origination charges − lender credits). "Use this quote" copies rate, points, loan type, lender and section J closing costs into Lender pre-approval (minus a financed FHA upfront MIP / VA funding fee, which the calculator adds itself).

**Privacy — nothing leaves the browser.** PDFs are opened with pdf.js served from `vendor/` (lazy-loaded with `import()`; `isEvalSupported:false`, no fonts). Pictures, and PDFs with no text layer (scans; up to 4 pages drawn at 2.5×), go through Tesseract, also from `vendor/`: about 4.5 MB on first use (engine ~1.5 MB compressed + 2.9 MB English model), then browser-cached; the worker is terminated after each batch to free its memory. Tesseract is set to `cacheMethod:'none'` (no IndexedDB copy) and `workerBlobURL:false` (worker loads from `vendor/`, so `worker-src 'self'` holds). WebAssembly needs `'wasm-unsafe-eval'` in `script-src`; that only allows compiling wasm and doesn't loosen where data can go. The parser keeps only numbers and the lender name. Quotes live in page memory only — never localStorage — so a reload clears them; the page warns before unloading and won't auto-reload for a new version while quotes are open. The file input has no `id` on purpose (inputs with ids are saved). The CSP's `connect-src 'self'`, `img-src 'self'` and `form-action 'none'` are what make "never uploaded" checkable; keep them. The ⓘ "How you can check" (help.json `quotesPrivacy`) tells buyers how to confirm it in their browser's Network tab.

**What it reads.** Lenders send quotes in every shape, so the reader (the `QP` block in `app.js`) tries these in order on anything that isn't a Loan Estimate or Closing Disclosure:
- **Scenario tables** — options in columns, one row per item ("Rate 6.250% 6.500% 6.875%", "Points 1.000 0.250 (0.375)"); the header row above names each option and can carry its term/type. Only rows with nothing but numbers after the label count.
- **Rate sheets** — one option per row under a header like "Rate  Price  APR". Price becomes points (100 − price; above 100 is a credit).
- **Option blocks** — "Option 1 … Option 2 …" (or option/scenario/choice/program/quote/offer headers), or blank-line paragraphs that each hold one rate.
- **Several options in one sentence** — "6.625 with a .25 credit or 6.375 with 1 pt".
- **One option per line** — "6.000% – 1.25 points – APR 6.91%".
- **Fee worksheets** — origination/processing/underwriting/application/admin/doc-prep lines are added up as lender fees (discount points kept separate); with no total line and 4+ fee lines, all of them are added up as closing costs. Both show "added up from the fee list".
- **Pre-approval letters** — `QP.preapproval()` reads the maximum purchase price (or loan amount), loan type, lender and expiry and fills Lender pre-approval's "Approved up to"; no quote is added unless the letter also quotes a rate.
- Also: rates without a % ("6.5 no pts"), money without a $ next to "fees", shorthand thousands ("8.5k"), credits written as points (".25 credit", "-0.375", "(0.375)" — stored as negative points), "no lender fees", and payments: one that says what it includes ("$2,290 with taxes, insurance and MIP") is the total payment and shows "incl. …"; an unlabeled one that matches rate × loan amount is principal & interest. Values said once for all options (loan amount, term, "fees 1,495 either way") are shared.

All of these work from PDFs, screenshots/photos/scans and pasted text. Examples of free text: "Rate 6.625% (APR 6.81%)", "0.5 points", "lender credit $1,000", "cash to close ~$18,900", and lists of rate options one per line (each becomes its own quote). Several screenshots added at once are read together first, so the 3 pages of one Loan Estimate become one quote. OCR'd money gets light clean-up (`S1,802` → `$1,802`, `$162.000` → `$162,000`), and the table warns when the loan amount, rate and monthly P&I don't agree (a likely misread digit). iPhone HEIC photos open only in Safari; elsewhere the buyer is asked for a screenshot or JPEG. Loan type comes from the form's checkbox when the PDF's checkbox is real text; otherwise the box is orange and the buyer picks.

**Tests.** `node scripts/quotes/test.mjs` (no dependencies). To see what a real Loan Estimate reads as: `npm i pdfjs-dist && node scripts/quotes/test.mjs path/to/le.pdf` (`SHOW_TEXT=1` prints the extracted text). Add any misread sample (with personal details removed) to `samples.json`.

**Upgrading pdf.js / Tesseract.** pdf.js: copy `node_modules/pdfjs-dist/legacy/build/pdf.min.mjs`, `pdf.worker.min.mjs` and `wasm/{jbig2,openjpeg,qcms_bg}.wasm` into a new `public/vendor/pdfjs-<version>/`, update `PDFJS_DIR`. Tesseract: copy `tesseract.js/dist/{tesseract.esm.min.js,worker.min.js}`, `tesseract.js-core/tesseract-core-{lstm,simd-lstm,relaxedsimd-lstm}.wasm.js` (into `core/`) and `@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz` (into `lang/`) into a new `public/vendor/tesseract-<version>/`, update `OCR_DIR` and the `_headers` lang rule. Delete the old folder and keep the licenses. The folder is cached as immutable, so never change files inside an existing one.

Section J already includes points, so when both pre-approval Closing costs and Points are filled in, the calculator subtracts the points from J before adding them back on their own line (counted once).

## Caching
- `index.html`: Cloudflare's default `Cache-Control: public, max-age=0, must-revalidate`, so a deploy shows up on the next visit.
- `app.js` and `theme.js` are loaded with a content version (`app.js?v=<first 10 characters of its sha256>`) and must revalidate — **after editing `app.js` or `theme.js`, update its `?v=` in `index.html`**.
- `vendor/*`: cached for a year as immutable (the folder name carries the pdf.js version).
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
- the calculator's code changes — the page fingerprints its own script, so any edit to `app.js` resets saved inputs on the next visit; or
- 48 hours pass from the visitor's first entry (typing or picking in any field, or switching a loan type or toggle) — however often they come back in between. Checked on load, when a page comes back via Back/Forward, whenever an open tab comes back into view, and every 15 minutes. Clear all restarts the clock with the next entry.

**When the data changes** (a rate or program refresh gives `rates.json` or `dpa.json` a new `updatedAt`), inputs are kept and recalculated with the new numbers. Only what goes stale is cleared: a lender rate the visitor typed, and the Lender pre-approval card. A note says so. A chosen assistance program takes its current terms, or is dropped if it no longer exists. A new `help.json` clears nothing. This is a two-week trial Steve started on Dec 20, 2026; before that, every data change cleared everything.

A tab that's left open checks for newer versions when it comes back into view, on focus (at most once a minute) and every 15 minutes, but not while someone is typing. New data is loaded in place, with no reload, so quotes being compared stay put. New code (the `app.js?v=` hash on the site, or the inline script's fingerprint in the artifact) clears the inputs and reloads.

The browser's own refilling of form fields on reload or Back is turned off (`autocomplete="off"` on every field, set by `app.js`), so the saved inputs are the only thing that brings entries back.

A short notice tells the visitor why their inputs were reset.

Visitors can also clear everything themselves with **Clear all** (the red button at the top right of the "Home & loan" card; one tap). It puts every field back to its starting value, including ZIP, assistance and pre-approval, and deletes the saved inputs in that browser, so a refresh stays empty. "Reset to defaults" at the bottom of the results does the same.

## Content-Security-Policy
Set in `public/_headers`. Scripts may only load from this site (`script-src 'self'`), so never add inline `<script>` blocks or `onclick="…"` attributes — put code in `app.js`. Inline styles are still allowed.

## Making changes
Edit files in `public/`, commit and push to `main` (or merge a pull request). Cloudflare deploys within a minute or two, and the browser-check workflow runs the page in Chromium, Firefox and WebKit at desktop and phone sizes. To run it locally: `npm i playwright && npx playwright install && node scripts/browser-check/check.mjs` (`ONLY=chromium` limits it to one engine).

## Manual deploy (optional)
If Cloudflare's GitHub build is ever disconnected: install Node (`brew install node`), then run `./deploy.sh` (first time: `./deploy.sh --login`). It validates the JSON files and deploys `public/` with Wrangler.
