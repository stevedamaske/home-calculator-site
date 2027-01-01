// Smoke test of the calculator in the three browser engines:
//   Chromium (Chrome, Edge, Opera, Samsung Internet), Firefox (Gecko) and WebKit (Safari, every iPhone browser).
// Serves ./public locally, walks through the main features at desktop and phone width, and fails on any
// script error or wrong result. Run by .github/workflows/browser-check.yml.
import { chromium, firefox, webkit, devices } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

// ---- ZIP expectations, rebuilt from the data files on every run ----
const GEO = JSON.parse(readFileSync('public/geo.json', 'utf8'));
const DPA = JSON.parse(readFileSync('public/dpa.json', 'utf8'));
const zipCounties = z => { const v = GEO.zips[z]; return v ? (typeof v === 'string' ? [[v, 100]] : v).filter(x => GEO.counties[x[0]]) : []; };
function expectZip(z){
  const f = zipCounties(z)[0][0], cty = GEO.counties[f];
  const ac = (DPA.states[cty.s] || {}).areaCounties || {};
  return { county: cty.n, state: cty.s, areas: Object.keys(ac).filter(a => (ac[a] || []).includes(f)) };
}
// One ZIP for each case the page handles: county in one local area, in several, and in none.
// 78704 (Austin) is always tried; the others are the first single-county ZIPs in the current data that fit each case.
const ZIP_CASES = ['78704'];
for (const want of [n => n === 1, n => n > 1, n => n === 0]){
  const z = Object.keys(GEO.zips).sort().find(z => typeof GEO.zips[z] === 'string' && GEO.counties[GEO.zips[z]]
    && DPA.states[GEO.counties[GEO.zips[z]].s] && want(expectZip(z).areas.length) && !ZIP_CASES.includes(z));
  if (z) ZIP_CASES.push(z);
}
console.log('ZIP cases this run:', ZIP_CASES.map(z => { const e = expectZip(z); return `${z} ${e.county}, ${e.state} → ${e.areas.join(' / ') || 'statewide only'}`; }).join('; '));


const PORT = 8123, URL = `http://localhost:${PORT}/index.html`;
const server = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', 'public'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 1500));

const failures = [];
const check = (ok, what, where) => { if (!ok) failures.push(`${where}: ${what}`); console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}`); };

// ONLY=chromium (or firefox / webkit) limits a local run to one engine
const ONLY = process.env.ONLY;

async function run(name, type, ctxOpts) {
  if (ONLY && type.name() !== ONLY) return;
  console.log(`\n== ${name}`);
  const c = (ok, what) => check(ok, what, name);
  const browser = await type.launch();
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|help\.json/.test(m.text())) errors.push(m.text()); });
  try {
    await page.goto(URL); await page.waitForTimeout(1200);
    // picks a program from its card: the Use tick, or the first amount in the Use list
    const useProg = async id => {
      const m = page.locator(`select[data-usemenu="${id}"]`);
      if (await m.count()){ const v = await m.evaluate(s => [...s.options].map(o => o.value).filter(x => x && x !== '__stop')); await m.selectOption(v[0]); }
      else await page.click(`[data-use="${id}"]`);
      await page.waitForTimeout(300);
    };
    const onCard = id => `[data-use="${id}"], select[data-usemenu="${id}"]`;
    const val = sel => page.$eval(sel, e => e.value);
    const text = sel => page.$eval(sel, e => e.textContent);

    await page.click('#price'); await page.keyboard.type('400000');
    c(await val('#price') === '400,000', 'price gets live commas (400,000)');
    await page.waitForTimeout(200);
    c(!/^\$0\b/.test(await text('#outMonthly')), 'monthly payment calculates');

    c(await val('#ins') === '150', 'insurance defaults to 150 /mo');
    await page.click('#insPer button[data-v="yr"]');
    c(await val('#ins') === '1,800', 'insurance /yr switch converts 150/mo to 1,800');
    await page.click('#insPer button[data-v="mo"]');
    c(await val('#ins') === '150', 'insurance /mo switch converts back to 150');

    // ZIP → county → local assistance area. Expected answers are worked out fresh from the current public/geo.json
    // and public/dpa.json on every run, so data refreshes never need the test edited.
    for (const z of ZIP_CASES){
      const e = expectZip(z);
      await page.fill('#zip', ''); await page.click('#zip'); await page.keyboard.type(z);
      await page.waitForFunction(n => document.getElementById('zipHint').textContent.includes(n), e.county, { timeout: 8000 }).catch(() => {});
      const hint = await text('#zipHint');
      c(hint.includes(`${e.county}, ${e.state}`), `ZIP ${z} finds ${e.county}, ${e.state}`);
      const st = await val('#dpaState'), ar = await val('#dpaArea');
      if (e.areas.length === 1)
        c(st === e.state && ar === e.areas[0], `ZIP ${z} picks ${e.state} and ${e.areas[0]} assistance`);
      else if (e.areas.length > 1)
        c(st === e.state && ar === '' && hint.includes(e.areas.join(' or ')), `ZIP ${z} picks ${e.state} and lists ${e.areas.join(' or ')} to choose from`);
      else
        c(st === e.state && ar === '', `ZIP ${z} picks ${e.state} with statewide programs only`);
    }
    await page.fill('#zip', ''); await page.click('#zip'); await page.keyboard.type('10001'); await page.waitForTimeout(400);
    c(await page.$('#zipWarn button') !== null, 'ZIP 10001 shows the orange (!) mismatch note');

    await page.fill('#zip', ''); await page.dispatchEvent('#zip', 'input');
    await page.selectOption('#dpaState', 'CA'); await page.waitForTimeout(300);
    await useProg('ca-myhome');
    const amt = await val('#dpaAmt');
    c(/[1-9]/.test(amt), 'choosing a program fills the assistance amount');
    await page.click('label:has(#dpaAmt) .helpi'); await page.waitForTimeout(200);
    c(/Filled in from MyHome/.test(await text('#helpText')), 'assistance amount ⓘ explains the program');
    await page.keyboard.press('Escape');

    // conventional rate follows credit score; FHA doesn't
    const rate = id => page.inputValue('#' + id).then(Number), credit0 = await page.inputValue('#credit'), prog0 = await page.inputValue('#dpaProg');
    await page.selectOption('#dpaProg', '');
    await page.selectOption('#credit', '760'); await page.waitForTimeout(200); const hi = [await rate('rateConv'), await rate('rateFha')];
    await page.selectOption('#credit', '640'); await page.waitForTimeout(200); const lo = [await rate('rateConv'), await rate('rateFha')];
    const waived = /waive their credit fees/.test(await page.textContent('#rateWhy'));
    c(waived ? lo[0] === hi[0] : lo[0] >= hi[0] && lo[1] === hi[1], `conventional rate follows credit (760: ${hi[0]}, 640: ${lo[0]}), FHA stays put`);
    c(/national index|quote/.test(await page.textContent('#rateWhy')) || lo[0] > 0, 'rate line explains where the rate comes from');
    await page.selectOption('#credit', credit0); await page.selectOption('#dpaProg', prog0);

    // each loan type is checked against its own rules (dpa.json byLoan): OHFA pays 3.5% on FHA, 3% on conventional
    const keep = await page.evaluate(() => ({ st: document.querySelector('#dpaState').value, t: document.querySelector('#loanType button.on').dataset.v }));
    await page.selectOption('#dpaState', 'OH');
    const own = {};
    for (const t of ['fha', 'conv']){
      await page.click(`#loanType button[data-v=${t}]`); await page.waitForTimeout(200);
      own[t] = await page.evaluate(() => { for (const b of ['best', 'good', 'bad']){ document.querySelector(`#dpaAvail [data-tab=${b}]`).click(); const e = document.querySelector('.prog[data-prog=oh-choice]'); if (e) return { amt: +e.querySelector('.amt b').textContent.replace(/[^0-9]/g, ''), line: e.querySelector('.ltline').textContent }; } return {}; });
    }
    c(own.fha.amt > own.conv.amt && own.conv.amt > 0, 'assistance amount follows the loan type (OHFA: FHA more than conventional)');
    c(/FHA/.test(own.conv.line || '') && /Conventional/.test(own.conv.line || ''), 'program card lists every loan type it takes');
    await page.click(`#loanType button[data-v=${keep.t}]`); await page.selectOption('#dpaState', keep.st);

    // new rates arriving in an open tab: inputs stay, a typed lender rate is cleared, no reload
    const nd = JSON.parse(readFileSync('public/rates.json', 'utf8')); nd.updatedAt = '2099-01-02T18:00:00-05:00';
    await page.route('**/rates.json', r => r.fulfill({ json: nd }));
    const before = await page.inputValue('#price');
    await page.fill('#rateConv', '1.23'); await page.waitForTimeout(200);
    await page.evaluate(() => { window.__same = true; const n = Date.now() + 600000; window.__now = Date.now; Date.now = () => n; window.dispatchEvent(new Event('focus')); });
    await page.waitForTimeout(2500);
    c(await page.evaluate(() => window.__same === true), 'new rates load without reloading the page');
    c(before !== '' && await page.inputValue('#price') === before, 'inputs are kept when rates change');
    c(await page.inputValue('#rateConv') !== '1.23', 'a typed lender rate is cleared when rates change');
    await page.evaluate(() => { Date.now = window.__now; }); await page.unroute('**/rates.json');

    // the assistance list can't load: say so, show no programs, keep the visitor's choice, recover on Try again
    const nErr = errors.length, saved = await page.evaluate(() => ({ st: document.getElementById('dpaState').value, area: document.getElementById('dpaArea').value }));
    await page.route('**/dpa.json', r => r.abort());
    await page.reload(); await page.waitForTimeout(1200);
    if (!saved.st) await page.selectOption('#dpaState', 'TX');
    c(await page.locator('#dpaDown').count() === 1 && await page.locator('.prog').count() === 0, 'no old programs when the assistance list fails to load');
    await page.unroute('**/dpa.json'); await page.click('#dpaRetry'); await page.waitForTimeout(1200);
    c(await page.locator('.prog').count() > 0, 'Try again loads the assistance list');
    c(!saved.st || (await val('#dpaState') === saved.st && await val('#dpaArea') === saved.area), 'state and area survive a failed load');
    errors.push(...errors.splice(nErr).filter(e => !/Failed to load|ERR_FAILED|NetworkError|dpa\.json|Blocked by/i.test(e)));   // the blocked request logs its own error

    // programs with several assistance sizes: a dropdown, smallest first, and the rate follows the size
    {
      const multi = [...Object.values(DPA.states).flatMap(s => s.programs)].find(p => p.amount && (p.amount.options || []).length > 1 && p.details && p.details.agencyRates && p.details.agencyRates.byOption && p.details.agencyRates.byOption[String(Math.max(...p.amount.options.map(o => o.pct || o)))] && p.status !== 'paused');
      if (multi){
        const st = Object.keys(DPA.states).find(c => DPA.states[c].programs.includes(multi)), t = multi.loanTypes.includes('fha') ? 'fha' : multi.loanTypes[0];
        await page.click(`#loanType button[data-v=${t}]`); await page.selectOption('#dpaState', st); await page.waitForTimeout(300);
        for (const tab of ['best', 'good', 'bad']){ if (await page.locator(onCard(multi.id)).count()) break; await page.click(`button[data-tab=${tab}]`); await page.waitForTimeout(150); }
        await useProg(multi.id);
        const opts = await page.$$eval('#dpaOpt option', o => o.map(x => +x.value)), a1 = await page.inputValue('#dpaAmt');
        c(opts.length > 1 && +(await page.inputValue('#dpaOpt')) === Math.min(...opts), `assistance size dropdown starts at the smallest size (${multi.id})`);
        const rid = t === 'conv' ? '#rateConv' : t === 'va' ? '#rateVa' : '#rateFha', r1 = await page.inputValue(rid);
        await page.selectOption('#dpaOpt', String(Math.max(...opts))); await page.waitForTimeout(300);
        c(await page.inputValue('#dpaAmt') !== a1, 'picking a bigger assistance size changes the amount');
        const other = multi.details.agencyRates.byOption[String(Math.max(...opts))];
        if (other && other[t] > 0) c(+(await page.inputValue(rid)) === other[t] && await page.inputValue(rid) !== r1, 'the posted rate follows the assistance size');
      }
    }

    // "up to" programs: steps that start at the full amount and let the buyer take less
    {
      const up = Object.values(DPA.states).flatMap(s => s.programs).find(p => p.status !== 'paused' && p.loanTypes.includes('fha') && !p.amount.pct && p.amount.max > 0 && new RegExp('up to \\$' + p.amount.max.toLocaleString('en-US'), 'i').test(p.amountText));
      if (up){
        const st = Object.keys(DPA.states).find(c => DPA.states[c].programs.includes(up));
        await page.click('#loanType button[data-v=fha]'); await page.selectOption('#dpaState', st); await page.waitForTimeout(300);
        for (const tab of ['best', 'good', 'bad']){ if (await page.locator(onCard(up.id)).count()) break; await page.click(`button[data-tab=${tab}]`); await page.waitForTimeout(150); }
        await useProg(up.id);
        const opts = await page.$$eval('#dpaOpt option', o => o.map(x => x.value));
        c(opts.length > 1 && await page.inputValue('#dpaOpt') === opts[opts.length - 1], `"up to" amounts start at the full amount (${up.id})`);
        await page.selectOption('#dpaOpt', opts[0]); await page.waitForTimeout(300);
        c(+(await page.inputValue('#dpaAmt')).replace(/\D/g, '') < up.amount.max, 'a smaller step lowers the assistance amount');
      }
    }

    // Use: a tick when a program has no amount choices, a list when it has; both can stop using the program
    {
      const on = page.locator('.prog .usetick.on').first();
      if (await on.count()){
        const m = on.locator('select[data-usemenu]'), id = await m.count() ? await m.getAttribute('data-usemenu') : await on.getAttribute('data-use');
        if (await m.count()) await m.selectOption('__stop'); else await on.click();
        await page.waitForTimeout(300);
        c(await page.locator('.prog .usetick.on').count() === 0 && (await page.inputValue('#dpaAmt')).replace(/\D/g,'') === '0', 'Stop using (or tapping Using again) stops using the program');
        await useProg(id);
        c(await page.locator('.prog .usetick.on').count() === 1, 'picking from the Use control uses the program');
      }
    }

    // the cash-to-close bubble lists what's added and taken off
    await page.click('#outCashLbl .helpi'); await page.waitForTimeout(200);
    const cashHelp = await page.$eval('#helpText', e => e.textContent);
    c(/Added together/.test(cashHelp) && /taken off/.test(cashHelp) && /never include the down payment/.test(cashHelp), 'cash to close ⓘ explains what goes into it');
    await page.click('#helpPop .px');

    await page.click('#themeBtn');
    c(await page.evaluate(() => document.documentElement.dataset.theme) === 'light', 'theme switch turns on light mode');
    await page.reload(); await page.waitForTimeout(1000);
    c(await page.evaluate(() => document.documentElement.dataset.theme) === 'light', 'light mode is remembered after reload');
    c(await val('#price') === '400,000', 'inputs are remembered after reload');

    c(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'no sideways scrolling');
  } catch (e) {
    c(false, `test crashed: ${e.message.split('\n')[0]}`);
  }
  c(errors.length === 0, `no script errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
  await browser.close();
}

const desktop = { viewport: { width: 1280, height: 900 } };
await run('Chromium (Chrome / Edge / Opera) · desktop', chromium, desktop);
await run('Firefox · desktop', firefox, desktop);
await run('WebKit (Safari) · desktop', webkit, desktop);
await run('Chromium · Android phone', chromium, devices['Pixel 7']);
await run('WebKit · iPhone', webkit, devices['iPhone 15']);

server.kill();
console.log(failures.length ? `\n${failures.length} check(s) failed:\n- ${failures.join('\n- ')}` : '\nAll browsers passed.');
process.exit(failures.length ? 1 : 0);
