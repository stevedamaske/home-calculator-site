(function homeCalc(){
  const $ = id => document.getElementById(id);
  const STORE = 'home-calc-v3';
  // Saved inputs are dropped when the page's code changes or 48 hours after the visitor first entered something (firstAt),
  // however often they come back in between.
  const IDLE_MS = 48 * 60 * 60 * 1000;
  let firstAt = 0;
  const expired = s => !!(s && s.first && Date.now() - s.first > IDLE_MS);
  const CODE_VER = (() => {           // fingerprint of this script; changes whenever the code is updated
    const t = homeCalc.toString();     // this whole file is one function, so its source text is the code
    let h = 0x811c9dc5;
    for (let i = 0; i < t.length; i++){ h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(36) + '.' + t.length.toString(36);
  })();
  let clearedReason = '';
  // When the data files change (the rate refreshes), what the visitor typed is kept and recalculated; only lender rates and
  // pre-approval numbers they typed are cleared, since those go stale. An open tab loads new data in place.
  const fingerprint = t => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++){ h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36) + '.' + t.length.toString(36); };
  const SCRIPT_V = (((document.currentScript && document.currentScript.src) || '').match(/[?&]v=([^&#]+)/) || [])[1] || '';   // site: app.js?v=<hash>; artifact: inline script
  let savedData = null;          // data-file versions the saved inputs were made with
  const dataNow = {};            // data-file versions loaded on this page
  const CLEARED_MSG = {
    updated: 'The calculator was updated, so your saved inputs were cleared.',
    idle: 'Your inputs were cleared — they’re kept for 48 hours from when you first entered them.'
  };
  const FALLBACK = {"asOf":"2026-12-17","updatedAt":"2026-12-20T22:45:00-05:00","rates":{"conv30":7.33,"conv15":6.88,"fha30":6.94,"va30":6.95},"rateSource":{"name":"Mortgage News Daily rate index","url":"https://www.mortgagenewsdaily.com/mortgage-rates","date":"2026-12-17"},"benchmark":{"name":"Freddie Mac PMMS weekly average","url":"https://www.freddiemac.com/pmms","date":"2026-12-17","conv30":7.15,"conv15":6.55},"program":{"fha":{"ufmip":0.0175,"highBalanceThreshold":726200,"mip":{"long":{"std":{"le95":0.005,"gt95":0.0055},"high":{"le95":0.007,"gt95":0.0075}},"short":{"std":{"le90":0.0015,"gt90":0.004},"high":{"le78":0.0015,"le90":0.004,"gt90":0.0065}}},"mipYearsIfDown10":11,"source":"HUD Mortgagee Letter 2023-05","limits":{"year":2026,"floor":[541287,693050,837700,1041125],"ceiling":[1249125,1599375,1933200,2402625],"source":"HUD 2026 FHA forward mortgage limits (HUD No. 25-145)"}},"va":{"fee":{"first":[0.0215,0.015,0.0125],"subsequent":[0.033,0.015,0.0125]},"source":"VA funding fee chart, effective April 7, 2023"},"conv":{"conformingLimit":832750,"conformingLimitYear":2026,"source":"FHFA 2026 conforming loan limits","unitLimits":{"year":2026,"baseline":[832750,1066250,1288800,1601750],"ceiling":[1249125,1599375,1933200,2402625],"source":"Fannie Mae / FHFA 2026 loan limits"},"llpa":{"asOf":"2026-12-10","source":"Fannie Mae Loan-Level Price Adjustment Matrix","url":"https://singlefamily.fanniemae.com/media/9391/display","ltvMax":[60,70,75,80,85,90,95,97],"minScore":[780,760,740,720,700,680,660,640,0],"grid":[[0,0,0,0.375,0.375,0.25,0.25,0.125],[0,0,0.25,0.625,0.625,0.5,0.5,0.25],[0,0.125,0.375,0.875,1,0.75,0.625,0.5],[0,0.25,0.75,1.25,1.25,1,0.875,0.75],[0,0.375,0.875,1.375,1.5,1.25,1.125,0.875],[0,0.625,1.125,1.75,1.875,1.5,1.375,1.125],[0,0.75,1.375,1.875,2.125,1.75,1.625,1.25],[0,1.125,1.5,2.25,2.5,2,1.875,1.5],[0.125,1.5,2.125,2.75,2.875,2.625,2.25,1.75]],"units2to4":[0,0.375,0.375,0.625,0.625,0.625,0.625,0.625],"highBalance":[0.5,0.75,0.75,1,1,1,1,1],"waiver":{"anyBuyerAmiPct":80,"firstTimeAmiPct":100,"firstTimeHighCostAmiPct":120},"ratePerPoint":0.25}}},"notes":["FHFA announced (Nov 24, 2026) the 2027 baseline conforming loan limit of $855,400 for one-unit homes (high-cost ceiling $1,283,100), effective January 1, 2027.","HUD announced (HUD No. 26-103) the 2027 FHA forward-mortgage limits, effective for case numbers assigned on or after January 1, 2027: one-unit floor $556,010 and ceiling $1,283,100."],"changes":[{"date":"2026-11-23","text":"Added 2026 loan limits for 2–4 unit homes (conforming and FHA)."},{"date":"2026-11-16","text":"Started live data: market rates from Mortgage News Daily; program rules unchanged."},{"date":"2026-12-20","text":"Rates now start from the agency’s posted rate, or an estimate for your credit, down payment and state."},{"date":"2026-12-20","text":"Added posted agency rates for Florida, South Dakota, Kansas and Tucson."}]};
  let CFG = FALLBACK, online = false;
  // Place names only, so the pickers work before dpa.json loads. No programs on purpose: an old list is worse than none.
  const DPA_FALLBACK = {"stub":true,"national":[],"states":{"AK":{"name":"Alaska","agency":"Alaska Housing Finance Corporation (AHFC)","agencyUrl":"https://www.ahfc.us","programs":[],"local":{"Anchorage":[],"Juneau":[]},"areaCounties":{"Anchorage":["02020"],"Juneau":["02110"]}},"AL":{"name":"Alabama","agency":"Alabama Housing Finance Authority (AHFA)","agencyUrl":"https://www.ahfa.com","programs":[],"local":{"Birmingham":[],"Huntsville":[],"Mobile":[]},"areaCounties":{"Birmingham":["01073"],"Huntsville":["01089"],"Mobile":["01097"]}},"AR":{"name":"Arkansas","agency":"Arkansas Development Finance Authority (ADFA)","agencyUrl":"https://adfa.arkansas.gov","programs":[],"local":{"Little Rock":[]},"areaCounties":{"Little Rock":["05119"]}},"AZ":{"name":"Arizona","agency":"Arizona IDA / Arizona Dept. of Housing","agencyUrl":"https://www.homeplusaz.com","programs":[],"local":{"Maricopa County (incl. Phoenix)":[],"Tucson / Pima County":[]},"areaCounties":{"Maricopa County (incl. Phoenix)":["04013"],"Tucson / Pima County":["04019"]}},"CA":{"name":"California","agency":"California Housing Finance Agency (CalHFA)","agencyUrl":"https://www.calhfa.ca.gov","programs":[],"local":{"City of Los Angeles":[],"Los Angeles County":[],"City of San Diego":[],"San Francisco":[],"Santa Clara County / San Jose":[],"San Mateo County":[]},"areaCounties":{"City of Los Angeles":["06037"],"Los Angeles County":["06037"],"City of San Diego":["06073"],"San Francisco":["06075"],"Santa Clara County / San Jose":["06085"],"San Mateo County":["06081"]}},"CO":{"name":"Colorado","agency":"Colorado Housing and Finance Authority (CHFA)","agencyUrl":"https://www.chfainfo.com","programs":[],"local":{"Denver":[],"Aurora":[],"Colorado Springs / El Paso County":[]},"areaCounties":{"Denver":["08031"],"Aurora":["08005","08001","08035"],"Colorado Springs / El Paso County":["08041"]}},"CT":{"name":"Connecticut","agency":"Connecticut Housing Finance Authority (CHFA)","agencyUrl":"https://www.chfa.org","programs":[],"local":{"Bridgeport":[],"Stamford":[],"New Haven":[]},"areaCounties":{"Bridgeport":["09120"],"Stamford":["09190"],"New Haven":["09170"]}},"DC":{"name":"District of Columbia","agency":"DC Housing Finance Agency (DCHFA) / DHCD","agencyUrl":"https://www.dchfa.org","programs":[],"local":{},"areaCounties":{}},"DE":{"name":"Delaware","agency":"Delaware State Housing Authority (DSHA)","agencyUrl":"https://destatehousing.com","programs":[],"local":{"Wilmington / New Castle County":[],"Sussex County":[]},"areaCounties":{"Wilmington / New Castle County":["10003"],"Sussex County":["10005"]}},"FL":{"name":"Florida","agency":"Florida Housing Finance Corporation","agencyUrl":"https://www.floridahousing.org","programs":[],"local":{"Jacksonville":[],"Tampa":[],"Hillsborough County":[],"Miami-Dade County":[],"North Miami":[],"Broward County":[],"Orlando":[]},"areaCounties":{"Jacksonville":["12031"],"Tampa":["12057"],"Hillsborough County":["12057"],"Miami-Dade County":["12086"],"North Miami":["12086"],"Broward County":["12011"],"Orlando":["12095"]}},"GA":{"name":"Georgia","agency":"Georgia Department of Community Affairs (DCA)","agencyUrl":"https://dca.georgia.gov/affordable-housing/home-ownership/georgia-dream","programs":[],"local":{"City of Atlanta":[],"Fulton County (outside City of Atlanta)":[],"Gwinnett County":[],"DeKalb County":[],"Savannah":[],"Augusta-Richmond County":[],"Columbus":[],"Cobb County":[],"Clayton County":[]},"areaCounties":{"City of Atlanta":["13121","13089"],"Fulton County (outside City of Atlanta)":["13121"],"Gwinnett County":["13135"],"DeKalb County":["13089"],"Savannah":["13051"],"Augusta-Richmond County":["13245"],"Columbus":["13215"],"Cobb County":["13067"],"Clayton County":["13063"]}},"HI":{"name":"Hawaii","agency":"Hawaii HomeOwnership Center / HHFDC","agencyUrl":"https://www.hihomeownership.org","programs":[],"local":{"Honolulu (City & County of Honolulu)":[],"Maui County":[],"Kauai County":[]},"areaCounties":{"Honolulu (City & County of Honolulu)":["15003"],"Maui County":["15009"],"Kauai County":["15007"]}},"IA":{"name":"Iowa","agency":"Iowa Finance Authority (IFA)","agencyUrl":"https://www.iowafinance.com","programs":[],"local":{"Cedar Rapids":[],"Davenport":[]},"areaCounties":{"Cedar Rapids":["19113"],"Davenport":["19163"]}},"ID":{"name":"Idaho","agency":"Idaho Housing and Finance Association","agencyUrl":"https://www.idahohousing.com","programs":[],"local":{"Boise":[]},"areaCounties":{"Boise":["16001"]}},"IL":{"name":"Illinois","agency":"Illinois Housing Development Authority (IHDA)","agencyUrl":"https://www.ihda.org","programs":[],"local":{"Aurora":[],"Joliet":[],"Chicago":[],"Cook County":[],"Kane County":[],"Rockford":[]},"areaCounties":{"Aurora":["17089","17043","17197","17093"],"Joliet":["17197"],"Chicago":["17031"],"Cook County":["17031"],"Kane County":["17089"],"Rockford":["17201"]}},"IN":{"name":"Indiana","agency":"Indiana Housing & Community Development Authority (IHCDA)","agencyUrl":"https://www.in.gov/ihcda/","programs":[],"local":{"Indianapolis":[],"Evansville":[],"Fort Wayne":[]},"areaCounties":{"Indianapolis":["18097"],"Evansville":["18163"],"Fort Wayne":["18003"]}},"KS":{"name":"Kansas","agency":"Kansas Housing Resources Corporation (KHRC)","agencyUrl":"https://kshousingcorp.org","programs":[],"local":{"Wichita":[],"Topeka":[],"Leavenworth":[]},"areaCounties":{"Wichita":["20173"],"Topeka":["20177"],"Leavenworth":["20103"]}},"KY":{"name":"Kentucky","agency":"Kentucky Housing Corporation (KHC)","agencyUrl":"https://www.kyhousing.org","programs":[],"local":{"Louisville Metro":[],"Lexington":[],"Northern Kentucky":[]},"areaCounties":{"Louisville Metro":["21111"],"Lexington":["21067"],"Northern Kentucky":["21117","21015","21037"]}},"LA":{"name":"Louisiana","agency":"Louisiana Housing Corporation (LHC)","agencyUrl":"https://www.lhc.la.gov","programs":[],"local":{"New Orleans":[],"Shreveport":[],"Jefferson Parish area":[],"Lafayette":[]},"areaCounties":{"New Orleans":["22071"],"Shreveport":["22017"],"Jefferson Parish area":["22051","22089","22103","22087"],"Lafayette":["22055"]}},"MA":{"name":"Massachusetts","agency":"MassHousing","agencyUrl":"https://www.masshousing.com","programs":[],"local":{"Boston":[],"Worcester":[],"Springfield":[],"Cambridge":[]},"areaCounties":{"Boston":["25025"],"Worcester":["25027"],"Springfield":["25013"],"Cambridge":["25017"]}},"MD":{"name":"Maryland","agency":"Maryland Mortgage Program (DHCD)","agencyUrl":"https://mmp.maryland.gov","programs":[],"local":{"Baltimore City":[],"Montgomery County":[],"Howard County":[],"Prince George's County":[],"Anne Arundel County":[],"Charles County":[]},"areaCounties":{"Baltimore City":["24510"],"Montgomery County":["24031"],"Howard County":["24027"],"Prince George's County":["24033"],"Anne Arundel County":["24003"],"Charles County":["24017"]}},"ME":{"name":"Maine","agency":"MaineHousing","agencyUrl":"https://www.mainehousing.org","programs":[],"local":{"Bangor":[]},"areaCounties":{"Bangor":["23019"]}},"MI":{"name":"Michigan","agency":"Michigan State Housing Development Authority (MSHDA)","agencyUrl":"https://www.michigan.gov/mshda","programs":[],"local":{"Detroit":[],"Grand Rapids":[],"Warren":[],"Lansing":[]},"areaCounties":{"Detroit":["26163"],"Grand Rapids":["26081"],"Warren":["26099"],"Lansing":["26065","26045"]}},"MN":{"name":"Minnesota","agency":"Minnesota Housing","agencyUrl":"https://www.mnhousing.gov","programs":[],"local":{"Minneapolis":[],"St. Paul":[],"Rochester":[]},"areaCounties":{"Minneapolis":["27053"],"St. Paul":["27123"],"Rochester":["27109"]}},"MO":{"name":"Missouri","agency":"Missouri Housing Development Commission (MHDC)","agencyUrl":"https://www.mhdc.com","programs":[],"local":{"Springfield":[],"Columbia":[],"St. Louis City":[],"St. Louis County":[],"Kansas City":[]},"areaCounties":{"Springfield":["29077"],"Columbia":["29019"],"St. Louis City":["29510"],"St. Louis County":["29189"],"Kansas City":["29095","29047","29165"]}},"MS":{"name":"Mississippi","agency":"Mississippi Home Corporation (MHC)","agencyUrl":"https://www.mshomecorp.com","programs":[],"local":{"Jackson":[],"Hattiesburg":[]},"areaCounties":{"Jackson":["28049"],"Hattiesburg":["28035","28073"]}},"MT":{"name":"Montana","agency":"Montana Housing (MBOH)","agencyUrl":"https://commerce.mt.gov/Housing","programs":[],"local":{"Billings":[],"NeighborWorks HOME counties":[],"Bozeman":[]},"areaCounties":{"Billings":["30111"],"NeighborWorks HOME counties":["30007","30009","30013","30023","30027","30029","30035","30041","30047","30049","30053","30073","30093","30095","30111"],"Bozeman":["30031","30067","30059"]}},"NC":{"name":"North Carolina","agency":"North Carolina Housing Finance Agency (NCHFA)","agencyUrl":"https://www.nchfa.com","programs":[],"local":{"Charlotte":[],"Raleigh":[],"Greensboro":[],"Durham":[]},"areaCounties":{"Charlotte":["37119"],"Raleigh":["37183"],"Greensboro":["37081"],"Durham":["37063"]}},"ND":{"name":"North Dakota","agency":"North Dakota Housing Finance Agency (NDHFA)","agencyUrl":"https://www.ndhousing.nd.gov","programs":[],"local":{},"areaCounties":{}},"NE":{"name":"Nebraska","agency":"Nebraska Investment Finance Authority (NIFA)","agencyUrl":"https://www.nifa.org","programs":[],"local":{"Omaha":[],"Lincoln":[]},"areaCounties":{"Omaha":["31055"],"Lincoln":["31109"]}},"NH":{"name":"New Hampshire","agency":"New Hampshire Housing (NHHFA)","agencyUrl":"https://www.nhhousing.org","programs":[],"local":{},"areaCounties":{}},"NJ":{"name":"New Jersey","agency":"NJ Housing and Mortgage Finance Agency (NJHMFA)","agencyUrl":"https://www.nj.gov/dca/hmfa/","programs":[],"local":{"Camden County":[],"Gloucester County":[],"Newark / Essex County":[],"Jersey City":[],"Middlesex County":[],"Bergen County":[],"Monmouth County":[],"Trenton":[],"Paterson":[]},"areaCounties":{"Camden County":["34007"],"Gloucester County":["34015"],"Newark / Essex County":["34013"],"Jersey City":["34017"],"Middlesex County":["34023"],"Bergen County":["34003"],"Monmouth County":["34025"],"Trenton":["34021"],"Paterson":["34031"]}},"NM":{"name":"New Mexico","agency":"New Mexico Mortgage Finance Authority (MFA)","agencyUrl":"https://housingnm.org","programs":[],"local":{"Rio Rancho":[],"Albuquerque":[],"Santa Fe":[]},"areaCounties":{"Rio Rancho":["35043"],"Albuquerque":["35001"],"Santa Fe":["35049"]}},"NV":{"name":"Nevada","agency":"Nevada Housing Division","agencyUrl":"https://housing.nv.gov","programs":[],"local":{"Las Vegas / Clark County":[],"Reno / Washoe County":[]},"areaCounties":{"Las Vegas / Clark County":["32003"],"Reno / Washoe County":["32031"]}},"NY":{"name":"New York","agency":"State of New York Mortgage Agency (SONYMA)","agencyUrl":"https://hcr.ny.gov/sonyma","programs":[],"local":{"New York City":[],"Buffalo":[],"Rochester":[],"Westchester County":[],"Syracuse":[],"Ithaca / Tompkins region":[],"Suffolk County":[],"Nassau County":[]},"areaCounties":{"New York City":["36061","36047","36081","36005","36085"],"Buffalo":["36029"],"Rochester":["36055"],"Westchester County":["36119"],"Syracuse":["36067"],"Ithaca / Tompkins region":["36109"],"Suffolk County":["36103"],"Nassau County":["36059"]}},"OH":{"name":"Ohio","agency":"Ohio Housing Finance Agency (OHFA)","agencyUrl":"https://myohiohome.org","programs":[],"local":{"Columbus":[],"Cleveland / Cuyahoga County":[],"Cincinnati":[]},"areaCounties":{"Columbus":["39049"],"Cleveland / Cuyahoga County":["39035"],"Cincinnati":["39061"]}},"OK":{"name":"Oklahoma","agency":"Oklahoma Housing Finance Agency (OHFA)","agencyUrl":"https://www.ohfa.org","programs":[],"local":{"Oklahoma City":[],"Tulsa":[],"Norman":[]},"areaCounties":{"Oklahoma City":["40109"],"Tulsa":["40143"],"Norman":["40027"]}},"OR":{"name":"Oregon","agency":"Oregon Housing and Community Services (OHCS)","agencyUrl":"https://www.oregon.gov/ohcs","programs":[],"local":{"Portland":[],"Salem":[]},"areaCounties":{"Portland":["41051"],"Salem":["41047","41053"]}},"PA":{"name":"Pennsylvania","agency":"Pennsylvania Housing Finance Agency (PHFA)","agencyUrl":"https://www.phfa.org","programs":[],"local":{"Philadelphia":[],"Pittsburgh":[],"Allegheny County (outside Pittsburgh)":[],"Bethlehem":[],"Dauphin County (Harrisburg)":[]},"areaCounties":{"Philadelphia":["42101"],"Pittsburgh":["42003"],"Allegheny County (outside Pittsburgh)":["42003"],"Bethlehem":["42095","42077"],"Dauphin County (Harrisburg)":["42043"]}},"RI":{"name":"Rhode Island","agency":"RIHousing","agencyUrl":"https://www.rihousing.com","programs":[],"local":{"Providence":[]},"areaCounties":{"Providence":["44007"]}},"SC":{"name":"South Carolina","agency":"SC Housing","agencyUrl":"https://www.schousing.com","programs":[],"local":{"Columbia / Richland County":[],"Greenville County":[],"Spartanburg":[],"Charleston":[]},"areaCounties":{"Columbia / Richland County":["45079"],"Greenville County":["45045"],"Spartanburg":["45083"],"Charleston":["45019"]}},"SD":{"name":"South Dakota","agency":"South Dakota Housing (SDHDA)","agencyUrl":"https://www.sdhousing.org","programs":[],"local":{"Sioux Falls":[]},"areaCounties":{"Sioux Falls":["46099","46083"]}},"TN":{"name":"Tennessee","agency":"Tennessee Housing Development Agency (THDA)","agencyUrl":"https://thda.org","programs":[],"local":{"Nashville":[],"Memphis":[],"Chattanooga":[],"Knoxville":[],"Clarksville":[],"Murfreesboro":[]},"areaCounties":{"Nashville":["47037"],"Memphis":["47157"],"Chattanooga":["47065"],"Knoxville":["47093"],"Clarksville":["47125"],"Murfreesboro":["47149"]}},"TX":{"name":"Texas","agency":"TDHCA / Texas State Affordable Housing Corp. (TSAHC)","agencyUrl":"https://www.tdhca.texas.gov","programs":[],"local":{"Houston":[],"Harris County":[],"San Antonio":[],"Dallas":[],"Austin":[],"Fort Worth":[],"Corpus Christi":[],"El Paso":[],"Arlington":[],"Dallas County":[],"Travis County":[]},"areaCounties":{"Houston":["48201","48157","48339"],"Harris County":["48201"],"San Antonio":["48029"],"Dallas":["48113","48085","48121"],"Austin":["48453","48491"],"Fort Worth":["48439"],"Corpus Christi":["48355"],"El Paso":["48141"],"Arlington":["48439"],"Dallas County":["48113"],"Travis County":["48453"]}},"UT":{"name":"Utah","agency":"Utah Housing Corporation","agencyUrl":"https://utahhousingcorp.org","programs":[],"local":{"West Valley City":[],"West Jordan":[],"Salt Lake City / County":[]},"areaCounties":{"West Valley City":["49035"],"West Jordan":["49035"],"Salt Lake City / County":["49035"]}},"VA":{"name":"Virginia","agency":"Virginia Housing","agencyUrl":"https://www.virginiahousing.com","programs":[],"local":{"Norfolk":[],"Virginia Beach":[],"Richmond":[],"Fairfax County / Arlington":[],"Loudoun County":[],"Prince William County":[],"Alexandria":[]},"areaCounties":{"Norfolk":["51710"],"Virginia Beach":["51810"],"Richmond":["51760"],"Fairfax County / Arlington":["51059","51013","51600","51610"],"Loudoun County":["51107"],"Prince William County":["51153","51683","51685"],"Alexandria":["51510"]}},"VT":{"name":"Vermont","agency":"Vermont Housing Finance Agency (VHFA)","agencyUrl":"https://www.vhfa.org","programs":[],"local":{"Burlington":[]},"areaCounties":{"Burlington":["50007"]}},"WA":{"name":"Washington","agency":"Washington State Housing Finance Commission (WSHFC)","agencyUrl":"https://www.wshfc.org","programs":[],"local":{"Seattle":[],"Tacoma":[],"East King County (ARCH)":[],"Bellingham":[]},"areaCounties":{"Seattle":["53033"],"Tacoma":["53053"],"East King County (ARCH)":["53033"],"Bellingham":["53073"]}},"WI":{"name":"Wisconsin","agency":"WHEDA","agencyUrl":"https://www.wheda.com","programs":[],"local":{"Milwaukee":[],"Madison":[],"Green Bay":[],"Kenosha":[]},"areaCounties":{"Milwaukee":["55079"],"Madison":["55025"],"Green Bay":["55009"],"Kenosha":["55059"]}},"WV":{"name":"West Virginia","agency":"West Virginia Housing Development Fund (WVHDF)","agencyUrl":"https://www.wvhdf.com","programs":[],"local":{"Charleston":[],"Huntington":[]},"areaCounties":{"Charleston":["54039"],"Huntington":["54011","54099"]}},"WY":{"name":"Wyoming","agency":"Wyoming Community Development Authority (WCDA)","agencyUrl":"https://www.wyomingcda.com","programs":[],"local":{"Cheyenne":[]},"areaCounties":{"Cheyenne":["56021"]}}}};
  let DPA = DPA_FALLBACK, dpaSel = null, pendingArea = '', pendingSel = '';
  let dpaFailed = false, optSel = {};
  const RATE_ID = { fha:'rateFha', va:'rateVa', conv:'rateConv' };
  let rateCustom = { fha:false, va:false, conv:false }, confCustom = false;
  const TYPES = { fha:'FHA', va:'VA', conv:'Conventional' };
  const DEFAULT_DOWN = { fha:3.5, va:0, conv:5 };
  let loanType = 'fha';

  // ---------- helpers ----------
  const num = el => { const v = parseFloat(String(el.value).replace(/[^0-9.\-]/g,'')); return isFinite(v) ? v : 0; };
  const fmt0 = v => (v<0?'-':'') + '$' + Math.round(Math.abs(v)).toLocaleString('en-US');
  const fmt2 = v => '$' + v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const pct = (v,d=1) => (v*100).toFixed(d) + '%';
  const pmt = (principal, annualRate, months) => {
    if (principal<=0 || months<=0) return 0;
    const r = annualRate/12;
    if (r===0) return principal/months;
    return principal * r / (1 - Math.pow(1+r, -months));
  };
  const moneyFormat = el => { if (el.value.trim()==='') return; el.value = Math.round(num(el)).toLocaleString('en-US'); };
  // Add thousands commas while typing (4000 -> 4,000) and keep the cursor next to the same digit.
  // Deleting a comma deletes the digit beside it instead, so Backspace never looks stuck.
  function liveMoney(el, e){
    if (e && e.isComposing) return;
    let v = el.value;
    let caret = el.selectionStart == null ? v.length : el.selectionStart;
    const strip = s => s.replace(/,/g, '');
    const before = el._before; el._before = null;
    if (before != null && v !== before && strip(v) === strip(before) && /^delete/.test((e && e.inputType) || '')){
      if (e.inputType === 'deleteContentBackward' && caret > 0){ v = v.slice(0, caret-1) + v.slice(caret); caret -= 1; }
      else if (e.inputType === 'deleteContentForward'){ v = v.slice(0, caret) + v.slice(caret+1); }
    }
    if (v === ''){ el.value = ''; return; }
    const keep = s => s.replace(/[^0-9.]/g, '');
    const kept = keep(v.slice(0, caret)).length;
    let clean = keep(v);
    const dot = clean.indexOf('.');
    if (dot >= 0) clean = clean.slice(0, dot+1) + clean.slice(dot+1).replace(/\./g, '');
    let int = dot >= 0 ? clean.slice(0, dot) : clean, frac = dot >= 0 ? clean.slice(dot) : '';
    const trimmed = int.replace(/^0+(?=\d)/, ''), lost = int.length - trimmed.length;
    int = trimmed;
    const out = (int || (frac ? '0' : '')).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + frac;
    if (out === el.value) return;
    el.value = out;
    if (document.activeElement !== el) return;
    let want = Math.max(0, kept - lost), pos = 0;
    while (pos < out.length && want > 0){ if (/[0-9.]/.test(out[pos])) want--; pos++; }
    try { el.setSelectionRange(pos, pos); } catch(err){}
  }

  // ---------- program rules ----------
  function fhaMip(baseLoan, ltv, years){
    const F = CFG.program.fha, big = baseLoan > F.highBalanceThreshold;
    if (years > 15){
      const t = big ? F.mip.long.high : F.mip.long.std;
      return ltv > 0.95 ? t.gt95 : t.le95;
    }
    if (!big){ const t = F.mip.short.std; return ltv > 0.90 ? t.gt90 : t.le90; }
    const t = F.mip.short.high;
    if (ltv <= 0.78) return t.le78;
    return ltv > 0.90 ? t.gt90 : t.le90;
  }
  function vaFee(downFrac, use, exempt){
    if (exempt) return 0;
    const f = CFG.program.va.fee[use==='subsequent' ? 'subsequent' : 'first'];
    if (downFrac >= 0.10) return f[2];
    if (downFrac >= 0.05) return f[1];
    return f[0];
  }
  function marketRate(t, years){
    const R = CFG.rates, spread = R.conv30 - R.conv15;
    if (t==='conv') return years<=15 ? R.conv15 : R.conv30;
    const base = t==='fha' ? R.fha30 : R.va30;
    return years<=15 ? Math.round((base - spread)*1000)/1000 : base;
  }
  // ---------- the rate each loan type starts from ----------
  // In order: the agency's posted rate when the buyer picked a program that has one; otherwise the national index
  // adjusted for the buyer. The index assumes a 780 score and 25% down, so conventional adds Fannie Mae's published
  // price adjustments (rates.json program.conv.llpa), unless the buyer's income waives them. State differences come from
  // state-rates.json and are only non-zero where two years of loan records agree.
  let STATE_RATES = null;
  const stateRate = t => { const st = $('dpaState').value, x = STATE_RATES && STATE_RATES.states && STATE_RATES.states[st]; return x && x[t] ? Object.assign({ st, name: (DPA.states[st] || {}).name || st }, x[t]) : null; };
  // Income as a share of area median: needs an income and a ZIP. null = can't tell.
  function amiShare(){
    const inc = num($('income')), A = GEO && zipSel ? countyAmi(zipSel) : null;
    return inc > 0 && A && A.med > 0 ? (segState.incomePer==='yr' ? inc : inc*12) / A.med * 100 : null;
  }
  // Conventional price adjustment in points for this buyer, and whether it's waived.
  function convFees(downFrac, years){
    const L = CFG.program.conv.llpa; if (!L) return { pts: 0 };
    const price = num($('price')), ap = $('appraisal').value.trim()==='' ? price : num($('appraisal')), value = Math.min(price, ap || price);
    const ltv = price > 0 && value > 0 ? Math.max(0, price*(1-downFrac))/value*100 : (1-downFrac)*100;
    let c = L.ltvMax.findIndex(m => ltv <= m + 0.005); if (c < 0) c = L.ltvMax.length - 1;
    const row = L.grid[L.minScore.findIndex(m => +$('credit').value >= m)], u = unitsN();
    let pts = years > 15 ? row[c] : 0;
    if (u > 1) pts += L.units2to4[c];
    if (price > 0 && price*(1-downFrac) > confBase(u)) pts += L.highBalance[c];
    const share = amiShare(), W = L.waiver, hc = num($('confLimit')) > confBase(u);
    const waived = share != null && (share <= W.anyBuyerAmiPct || ($('firstTime').checked && share <= (hc ? W.firstTimeHighCostAmiPct : W.firstTimeAmiPct)));
    return { pts: waived ? 0 : pts, full: pts, waived: waived && pts > 0, canCheck: share == null };
  }
  const convMinDown = () => unitsN() > 1 || !$('firstTime').checked ? 0.05 : 0.03;
  function startRate(t, atMin){
    const years = +$('term').value, market = marketRate(t, years);
    const pr = years === 30 && dpaSel && dpaSel.status !== 'paused' ? postedRate(t) : null;
    if (pr && (dpaSel.loanTypes || [t]).includes(t)) return { rate: pr[t], market, posted: pr };
    const sr = stateRate(t), adj = sr ? sr.adj : 0;
    let fee = null, x = 0;
    if (t === 'conv'){
      const price = num($('price')), own = price > 0 ? num($('downAmt'))/price : num($('downPct'))/100;
      fee = convFees(atMin ? convMinDown() : Math.max(own, convMinDown()), years); x = fee.pts * (CFG.program.conv.llpa || {}).ratePerPoint || 0;
    }
    return { rate: Math.round((market + adj + x)*100)/100, market, adj, sr, fee, feeRate: x };
  }
  function applyRates(){
    Object.keys(RATE_ID).forEach(t => { const el = $(RATE_ID[t]); if (!rateCustom[t] && document.activeElement !== el) el.value = startRate(t).rate; });
  }
  // One plain line under the rates on where the chosen loan type's rate comes from, and how far real quotes spread.
  function rateWhy(){
    const t = loanType, el = $('rateWhy'), s = startRate(t), nm = TYPES[t];
    if (rateCustom[t]){ el.innerHTML = ''; return; }
    const sg = v => (v > 0 ? '+' : '−') + Math.abs(v).toFixed(2);
    let h;
    if (s.posted) h = `<b>${nm}:</b> ${escR(dpaSel.agency)}’s posted rate for the program you picked${realOpts(forLoan(dpaSel, t).amount).length > 1 ? `, with ${forLoan(dpaSel, t).amount.pct}% assistance` : ''} (as of ${fmtDate(rateDay(s.posted))}). ${realOpts(forLoan(dpaSel, t).amount).length > 1 ? 'Pick another assistance size to see its rate.' : s.posted.tip && (s.posted.tip[t] || s.posted.tip.all) ? escR(s.posted.tip[t] || s.posted.tip.all) : 'Bigger assistance options can carry a higher rate.'}`;
    else {
      const parts = [`national index ${s.market}%`];
      if (s.fee && s.feeRate > 0.004) parts.push(`${sg(s.feeRate)} for your credit and down payment`);
      if (s.adj) parts.push(`${sg(s.adj)} for ${escR(s.sr.name)}`);
      h = `<b>${nm} estimate:</b> ${parts.join(', ')}.`;
      if (s.fee && s.fee.waived) h += ' Your income is low enough that Fannie Mae and Freddie Mac waive their credit fees, so none are added.';
      else if (s.fee && s.feeRate > 0.004 && s.fee.canCheck) h += ' Enter your income and ZIP: many buyers have this credit fee waived.';
      if (t !== 'conv') h += ` Lenders set their own ${nm} credit pricing, so scores under about 680 often pay more.`;
      if (s.sr && s.sr.n >= 500 && +$('term').value === 30) h += ` Lenders differ a lot: half of similar ${escR(s.sr.name)} buyers landed between about ${(s.rate + s.sr.lo).toFixed(2)}% and ${(s.rate + s.sr.hi).toFixed(2)}%.${s.sr.lo < -0.45 ? ' The low end probably includes rate cuts paid by home builders.' : ''}`;
      if (dpaSel && (dpaSel.loanTypes || [t]).includes(t) && freshRates(dpaSel) && +$('term').value === 30) h += ` ${escR(dpaSel.agency)} hasn’t posted a rate for the ${forLoan(dpaSel, t).amount.pct}% assistance size, so this is an estimate.`;
      else if (dpaSel && (dpaSel.loanTypes || [t]).includes(t) && dpaSel.details && dpaSel.details.firstMortgage) h += ` ${escR(dpaSel.agency)} sets the rate for this program and we don’t have a current one, so ask before relying on this.`;
    }
    el.innerHTML = h;
  }
  // Loan limits by number of units (2–4 unit homes have higher limits). Uses the published table in
  // rates.json when it matches the current limit year; otherwise scales from the 1-unit baseline.
  const UNIT_R = [1, 1.2804, 1.5476, 1.9234];
  const unitsN = () => Math.min(4, Math.max(1, +$('units').value || 1));
  function confBase(u){ const c = CFG.program.conv, t = c.unitLimits;
    return t && t.year===c.conformingLimitYear && t.baseline ? t.baseline[u-1] : Math.round(c.conformingLimit*UNIT_R[u-1]/50)*50; }
  function confCeil(u){ const c = CFG.program.conv, t = c.unitLimits;
    return t && t.year===c.conformingLimitYear && t.ceiling ? t.ceiling[u-1] : Math.round(confBase(u)*1.5/25)*25; }
  function fhaLims(u){ const c = CFG.program.conv, t = CFG.program.fha.limits;
    return t && t.year===c.conformingLimitYear ? { floor:t.floor[u-1], ceil:t.ceiling[u-1] } : { floor:Math.floor(confBase(u)*0.65), ceil:confCeil(u) }; }
  function applyMarket(){
    applyRates();
    const u = unitsN(), uTxt = u>1 ? `${u}-unit homes` : 'one-unit homes';
    if (!confCustom) $('confLimit').value = confBase(u).toLocaleString('en-US');
    // FHA limits are set by law at 65% (most counties) to 150% (high-cost) of the conforming baseline.
    const cl = confBase(u), yr = CFG.program.conv.conformingLimitYear, fl = fhaLims(u);
    $('confLimitHint').innerHTML = confCustom && num($('confLimit')) !== cl
      ? `Your county's limit · ${yr} baseline ${fmt0(cl)} <a id="confReset" style="cursor:pointer">use baseline</a>`
      : `${yr} baseline for ${uTxt} in most counties; high-cost areas go up to ${fmt0(confCeil(u))} (Alaska and Hawaii are higher too).`;
    const cr = $('confReset'); if (cr) cr.onclick = () => { confCustom = false; zipBlock.confLimit = true; delete zipFill.confLimit; applyMarket(); syncVis(); calc(); };
    $('fhaLimitHint').textContent = `${yr} (${uTxt}): ${fmt0(fl.floor)} in most counties, up to ${fmt0(fl.ceil)} in high-cost areas. Leave blank unless your loan is near that; your lender can confirm your county's limit.`;
  }
  // date and time in Eastern time, e.g. "Nov 28, 2026, 12:41 AM ET"
  const fmtDateTimeET = iso => { try { const d = new Date(iso); if (isNaN(d)) return iso; return d.toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}) + ' ET'; } catch(e){ return iso; } };
  const fmtDate = d => { try { return new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}); } catch(e){ return d; } };
  function renderRateInfo(){
    const yrs = +$('term').value;
    Object.keys(RATE_ID).forEach(t => {
      const m = marketRate(t, yrs), est = yrs<=15 && t!=='conv', x = startRate(t);
      const el = $('rh-'+t);
      if (preSet.rate===t) el.innerHTML = preRateAuto && dpaSel ? `${escR(dpaSel.agency)} posted rate` : `Quote from ${escR($('preLender').value.trim()) || 'your lender'} · estimate ${x.rate}%`;
      else if (rateCustom[t]) el.innerHTML = `Your quote · estimate ${x.rate}% <a data-t="${t}">use estimate</a>`;
      else el.textContent = x.posted ? 'Posted rate' : x.rate !== m ? 'Estimate for you' : `Market average${est?' (15-yr est.)':''}`;
    });
    rateWhy();
    document.querySelectorAll('.rh a[data-t]').forEach(a => a.onclick = () => { rateCustom[a.dataset.t] = false; applyMarket(); syncVis(); calc(); });
    const src = CFG.rateSource, bm = CFG.benchmark;
    $('rateStatus').innerHTML = (online
        ? `<span class="live"></span>Live rates as of <b>${fmtDate(CFG.asOf)}</b>${CFG.updatedAt ? ` · updated <b>${fmtDateTimeET(CFG.updatedAt)}</b>` : ''} — <a href="${src.url}" target="_blank" rel="noopener" style="color:var(--accent)">${src.name}</a>`
        : `<span class="live off"></span>Offline copy — rates saved <b>${fmtDate(CFG.asOf)}</b>. Open the online version for today's numbers.`)
      + (bm ? ` · Freddie Mac weekly avg ${bm.conv30}% (${fmtDate(bm.date)})` : '');
    const P = CFG.program, mipL = P.fha.mip.long.std, vf = P.va.fee;
    const pc = v => (v*100).toFixed(2).replace(/0$/,'') + '%';
    $('programInfo').innerHTML = `
      <p><b>FHA:</b> upfront MIP ${pc(P.fha.ufmip)} of the base loan; 30-yr annual MIP ${pc(mipL.le95)}–${pc(mipL.gt95)} (${P.fha.source}). MIP is figured on the base loan's scheduled balance, so a lender's number may differ by a few dollars. Minimum investment 3.5% (580+ credit) or 10% (500–579) of the lower of price or appraisal.</p>
      <p><b>VA:</b> funding fee first use ${pc(vf.first[0])} / ${pc(vf.first[1])} / ${pc(vf.first[2])} and subsequent use ${pc(vf.subsequent[0])} / ${pc(vf.subsequent[1])} / ${pc(vf.subsequent[2])} at under 5%, 5%+, and 10%+ down (${P.va.source}). VA sets no minimum credit score, but most lenders want about 620. VA underwriting also checks residual income, which this tool doesn't model.</p>
      <p><b>Conventional:</b> ${P.conv.conformingLimitYear} conforming limit ${fmt0(P.conv.conformingLimit)} (${P.conv.source}). PMI "auto" is a typical borrower-paid rate by credit score and LTV; use your quote when you have one. PMI is shown ending at 78% of original value; you can usually request removal at 80%. 3% down is generally limited to first-time-buyer programs.</p>
      <p><b>Rates:</b> an estimate, not a quote. When you pick a program whose agency posts a current rate, that rate is used. Otherwise we start from the national index, which assumes a 780 credit score and 25% down. Conventional adds Fannie Mae's published price adjustments for your credit score, down payment and property${P.conv.llpa ? ` (${fmtDate(P.conv.llpa.asOf)} matrix)` : ''}, at about 0.25% of rate per point, unless your income waives them. State differences and the spread between buyers come from ${STATE_RATES ? `${STATE_RATES.years.join('–')} federal loan records (HMDA)` : 'federal loan records (HMDA)'}, comparing similar loans; those records don't show credit scores. 15-year FHA/VA rates are estimated from the conventional 15/30 spread.${(CFG.notes||[]).map(n=>' '+n).join('')}</p>
      <p><b>Closing costs:</b> who pays what is negotiable and varies by state — commissions, title and transfer tax customs differ. Buyer costs do not include the down payment, upfront MIP or VA funding fee.</p>
      ${DPA && DPA.note ? `<p><b>Down payment assistance:</b> ${DPA.note}</p>` : ''}
      ${(CFG.changes||[]).length ? `<p><b>Recent data changes:</b> ${CFG.changes.slice(-5).reverse().map(c => `${fmtDate(c.date)} — ${c.text}`).join(' · ')}</p>` : ''}`;
  }
  // typical borrower-paid monthly PMI, annual % of loan, by LTV bucket and credit tier
  const PMI = {
    tiers:[760,740,720,700,680,660,640,620],
    97:[0.58,0.70,0.87,0.99,1.21,1.40,1.50,1.86],
    95:[0.38,0.50,0.62,0.75,0.92,1.10,1.25,1.45],
    90:[0.28,0.35,0.45,0.53,0.66,0.80,0.90,1.05],
    85:[0.19,0.24,0.30,0.35,0.44,0.55,0.60,0.70],
  };
  function pmiRate(ltv, credit){
    if (ltv <= 0.80) return 0;
    const i = Math.max(0, PMI.tiers.findIndex(t => credit >= t));
    const idx = credit < 620 ? 7 : i;
    const row = ltv > 0.95 ? PMI[97] : ltv > 0.90 ? PMI[95] : ltv > 0.85 ? PMI[90] : PMI[85];
    return row[idx]/100;
  }
  const DTI = {
    fha: { front:.31, back:.43, frontMax:.469, backMax:.569, text:'FHA standard 31% / 43%; automated underwriting often approves up to about 46.9% / 56.9% with good credit or reserves.' },
    va:  { front:null, back:.41, frontMax:null, backMax:.50, text:'VA guideline is 41% total DTI; lenders often go higher when residual income is strong.' },
    conv:{ front:.28, back:.36, frontMax:null, backMax:.50, text:'Conventional classic guideline is 28% / 36%; Fannie/Freddie automated underwriting allows up to 50% total.' },
  };

  // ---------- down payment assistance programs ----------
  const TYPE_LBL = { grant:'Grant', forgivable:'Forgivable', deferred:'Deferred 0%', repay:'Repayable' };
  // A down payment LOAN rather than need-based help: repaid monthly and open to any income. Listed in its own
  // group under the real assistance, and never picked as "Best fit".
  const isLoanOnly = p => { const d = p.details || {}; return p.type === 'repay' && !(d.incomeMax > 0 || d.incomeAmiPct > 0 || d.incomeLimitUnknown); };
  // One plain-English line on whether (and how) the money is paid back, colored by what it really costs with the
  // buyer's numbers: green = never repaid (or not if they stay); amber = repaid later or at a low rate;
  // red = an expensive loan (a rate at or above their own mortgage rate). Returns { cls, html }.
  const PAY_HELP = { grant:'payGrant', forgivable:'payForgivable', deferred:'payDeferred', repay:'payRepay' };
  // Many programs have different rules by loan type (a conventional loan often has its own credit score, income limit
  // or amount). byLoan.{fha,va,conv,usda} on a program holds only what differs; forLoan merges it over the base rules.
  const DETAIL_KEYS = ['incomeMax','incomeAmiPct','incomeAmiBySize','priceMax','maxDti','contribAmt','contribPct'];
  function forLoan(p, t = loanType){
    const base = p && p._base || p; if (!base) return base;
    const o = base.byLoan && base.byLoan[t];
    let q = base;
    if (o){
      const d = Object.assign({}, base.details); q = Object.assign({}, base, { _base: base });
      if (o.incomeMax != null || o.incomeAmiPct != null){ delete d.incomeMax; delete d.incomeAmiPct; delete d.incomeAmiBySize; delete d.incomeLimitUnknown; }
      if (o.priceMax != null) delete d.priceLimitUnknown;
      Object.entries(o).forEach(([k, v]) => { (DETAIL_KEYS.includes(k) ? d : q)[k] = v; });
      q.details = d;
    }
    // the assistance size the buyer picked, for programs that offer several (amount.options)
    const a = q.amount, c = pickOpt(base, a);
    if (c && (c.pct !== a.pct || c.max !== a.max)){
      if (q === base) q = Object.assign({}, base, { _base: base });
      q.amount = Object.assign({}, a, { pct: c.pct, max: c.max, _orig: a });
    }
    return q;
  }
  // Assistance sizes the buyer chooses from: amount.options holds percents, or {pct, max} when a size has its own cap.
  // The pick is kept per program in optSel; with none picked, amount.pct (the smallest size) is used.
  // Assistance sizes. Set sizes come from amount.options (percents, or {pct, max}) and start at the smallest.
  // "Up to" programs get steps made here, starting at the full amount: 1%-style steps up to an "up to N%" limit, or
  // quarters of an "up to $N" limit. Each size has a key (its percent, or $ + its dollar cap); the pick is kept per
  // program in optSel.
  const optKey = o => o.pct != null && !o.dollar ? String(o.pct) : '$' + o.max;
  function realOpts(a){
    a = a && (a._orig || a);
    return (a && Array.isArray(a.options) ? a.options : []).map(o => typeof o === 'number' ? { pct: o, max: a.max } : { pct: o.pct, max: o.max !== undefined ? o.max : a.max }).filter(o => o.pct > 0);
  }
  function stepOpts(a, p){
    a = a && (a._orig || a); if (!a || !p) return [];
    const txt = String(p.amountText || ''), ups = [...txt.matchAll(/up to\s+(\d+(?:\.\d+)?)\s*%/gi)].map(m => +m[1]);
    if (a.pct > 0 && ups.includes(a.pct)){
      const step = a.pct <= 6 ? 1 : a.pct <= 12 ? 2 : 5, out = [];
      for (let v = step; v < a.pct - 1e-9; v += step) out.push(v);
      out.push(a.pct);
      return out.length > 1 ? out.map(v => ({ pct: v, max: a.max, syn: true })) : [];
    }
    const upsD = [...txt.matchAll(/up to\s+\$\s?([\d,]+)/gi)].map(m => +m[1].replace(/,/g, ''));
    if (a.max > 0 && upsD.includes(a.max)){
      const out = [...new Set([0.25, 0.5, 0.75].map(f => Math.round(a.max * f / 100) * 100).filter(v => v > 0 && v < a.max))];
      out.push(a.max);
      return out.length > 1 ? out.map(v => ({ pct: a.pct, max: v, dollar: true, syn: true })) : [];
    }
    return [];
  }
  function optList(a, p){ const r = realOpts(a); return r.length > 1 ? r : stepOpts(a, p); }
  function pickOpt(base, a){
    const L = optList(a, base); if (L.length < 2) return null;
    const o0 = a._orig || a, want = optSel[base.id];
    return L.find(o => want != null && optKey(o) === String(want)) || (L[0].syn ? L[L.length - 1] : L.find(o => o.pct === o0.pct) || L[0]);
  }
  function optLabel(p, o){
    const price = num($('price')), b = p.amount.of === 'loan' ? Math.max(0, price - num($('downAmt'))) : price;
    let v = o.pct != null ? b * o.pct / 100 : null; if (o.max != null) v = v == null ? o.max : Math.min(v, o.max);
    if (o.dollar) return fmt0(v);
    if (o.syn) return `${o.pct}%${price > 0 ? ` — ${fmt0(v)}` : ''}`;
    return `${o.pct}%${o.max != null ? ` (up to ${fmt0(o.max)})` : ''}${price > 0 ? ` — ${fmt0(v)}` : ''}`;
  }
  function setOpt(id, v){ optSel[id] = String(v); touched(); calc(); }
  function payBack(p){
    p = forLoan(p);
    const first = num($(RATE_ID[loanType] || 'rateConv'));
    if (p.type === 'grant') return { cls: 'good', html: '<b>Keep it.</b> A grant: you never pay it back.' };
    if (p.type === 'forgivable') return { cls: 'good', html: p.forgiveYears ? `<b>Keep it if you stay.</b> You don’t pay it back if you keep living in the home for ${p.forgiveYears} year${p.forgiveYears > 1 ? 's' : ''} (sell or refinance sooner and you may owe some or all of it).` : '<b>Keep it if you stay.</b> You don’t pay it back if you stay in the home long enough (ask the program how long).' };
    if (p.type === 'deferred'){
      const r = typeof p.rate === 'number' ? p.rate : null;
      return r > 0
        ? { cls: r >= first && first > 0 ? 'bad' : 'warn', html: `<b>Pay it back later, with interest.</b> No monthly payment, but ${r}% interest builds up until you sell, refinance or pay off your mortgage${r >= first && first > 0 ? ' — as costly as your mortgage itself' : ''}.` }
        : { cls: 'warn', html: '<b>Pay it back later.</b> No monthly payment' + (r === 0 ? ' and no interest' : '') + ', but you repay it when you sell, refinance or pay off your mortgage.' };
    }
    const amt = progAmount(p), n = +p.termYears;
    const r = typeof p.rate === 'number' ? p.rate : (p.rateAboveFirst != null && first > 0 ? first + p.rateAboveFirst : null);
    if (amt > 0 && n > 0 && r != null){
      const m = pmt(amt, r / 100, n * 12), interest = Math.max(0, m * n * 12 - amt);
      const pricey = first > 0 && r >= first;
      return { cls: pricey ? 'bad' : 'warn', html: `<b>${pricey ? 'Expensive: new monthly payment.' : r === 0 ? 'New monthly payment, no interest.' : 'New monthly payment, low rate.'}</b> A second loan: about ${fmt0(m)}/mo for ${n} years at ${+r.toFixed(3)}%${p.rateAboveFirst != null && typeof p.rate !== 'number' ? ` (your ${first}% rate + ${p.rateAboveFirst}%)` : ''}, on top of your mortgage${interest >= 1 ? ` — about ${fmt0(interest)} in interest` : ''}${pricey ? `, at a higher rate than your mortgage` : ''}.` };
    }
    return { cls: 'bad', html: '<b>New monthly payment.</b> A second loan you pay back every month, on top of your mortgage' + (n > 0 ? ` (${n}-year term)` : '') + '. The program doesn’t publish its rate — ask before counting on it.' };
  }

  const LT_LBL = { fha:'FHA', va:'VA', conv:'Conventional', usda:'USDA' };
  const GROUP_LBL = { profession:'Teachers, first responders & military', employer:'Employer program', lender:'Lender grant · eligible areas only' };
  function allPrograms(){
    const out = [];
    Object.entries(DPA.states).forEach(([c,st]) => {
      st.programs.forEach(p => out.push(p));
      Object.values(st.local||{}).forEach(list => list.forEach(p => out.push(p)));
    });
    (DPA.national||[]).forEach(p => out.push(p));
    return out;
  }
  function findProg(id){ return id ? allPrograms().find(p => p.id===id) || null : null; }
  // Government employee (Home & loan card): which levels the buyer works for. govEmp on a program lists the levels it
  // serves; only:true = for those employees only, otherwise they get more (extra text, add = $ on top, max = higher cap).
  // Ticked with no level picked counts as any level (the card asks them to pick one).
  const EMP_LBL = { local:'county or city', state:'state', federal:'federal' };
  function empLevels(){
    if (!$('govEmp').checked) return [];
    const l = [['empLocal','local'],['empState','state'],['empFed','federal']].filter(([id]) => $(id).checked).map(x => x[1]);
    return l.length ? l : ['local','state','federal'];
  }
  const empPicked = () => $('empLocal').checked || $('empState').checked || $('empFed').checked;
  const empMatch = p => !!p.govEmp && (p.govEmp.levels || []).some(l => empLevels().includes(l));
  function progAmount(p, t = loanType){
    p = forLoan(p, t);
    const price = num($('price')), base = p.amount.of==='loan' ? Math.max(0, price - num($('downAmt'))) : price;
    const g = empMatch(p) ? p.govEmp : null, max = g && g.max != null ? g.max : p.amount.max;
    let v = p.amount.pct != null ? base * p.amount.pct/100 : null;
    if (max != null) v = v==null ? max : Math.min(v, max);
    if (g && g.add > 0 && v != null) v += g.add;
    return v;
  }
  function populateStates(){
    const sel = $('dpaState'), cur = sel.value;
    sel.innerHTML = '<option value="">Select a state…</option>' + Object.entries(DPA.states).map(([c,st]) => `<option value="${c}">${st.name}</option>`).join('');
    sel.value = cur;
  }
  function populateAreas(){
    const st = DPA.states[$('dpaState').value];
    const areas = st ? Object.keys(st.local||{}) : [];
    $('dpaAreaWrap').classList.toggle('hide', !areas.length);
    const want = pendingArea || $('dpaArea').value;
    $('dpaArea').innerHTML = '<option value="">Elsewhere in the state</option>' + areas.map(a => `<option value="${a}">${a}</option>`).join('');
    $('dpaArea').value = areas.includes(want) ? want : '';
    if (!DPA.stub) pendingArea = '';
  }
  // How well a program fits what the user entered: open, right loan type, credit high enough.
  // The buyer's numbers that program limits are checked against (null when not entered).
  let dtiMemo = { last: null };   // DTI under the loan types not chosen, worked out once per calculation
  function buyerNums(t = loanType){
    const inc = num($('income')), yr = inc > 0 ? (segState.incomePer==='yr' ? inc : inc*12) : null;
    const price = num($('price')) || null, units = +$('units').value || 1;
    let R = LAST && LAST.R; const S = LAST && LAST.S;
    if (S && t !== loanType && TYPES[t]){
      if (dtiMemo.last !== LAST) dtiMemo = { last: LAST };
      R = dtiMemo[t] = dtiMemo[t] || compute(t, S, { bumpToMin: true });
    }
    const dti = R && S && S.income > 0 ? (R.monthly + S.debts) / S.income * 100 : null;
    return { income: yr, price, units, dti };
  }
  // Area median income data for one county (geo.json): HUD's income limits for its HUD area when available
  // ([median, 80% limit for 1..8 people]), otherwise a Census median-family-income estimate.
  function countyAmi(f){
    const c = GEO.counties[f]; if (!c) return null;
    const hud = c.h != null && GEO.hudAreas && GEO.hudAreas[c.h];
    if (hud) return { hud, med: hud[0], where: `${c.n}, ${c.s}`, src: `HUD FY ${GEO.hudYear} income limits` };
    return c.m > 0 ? { hud: null, med: c.m, where: `${c.n}, ${c.s}`, src: `Census estimate${GEO.mfiYear ? ` ${GEO.mfiYear - 4}–${GEO.mfiYear}` : ''}` } : null;
  }
  // Which program a local area belongs to (for programs that only cover some counties)
  function progArea(p, st){
    const S = DPA.states[st]; if (!S || !S.local) return null;
    for (const [a, list] of Object.entries(S.local)) if (list.some(x => x.id === p.id)) return a;
    return null;
  }
  // The counties a program's AMI limit could apply to for this buyer: the ZIP's county when it's in the
  // assistance state; otherwise every county the program covers there (its local area, or the whole state), so
  // the buyer is checked against the HIGHEST limit anywhere they could be buying. null until geo.json loads.
  function amiInfo(p){
    if (geoState === 'idle') loadGeo();
    if (!GEO) return null;
    const st = $('dpaState').value, c = zipSel && GEO.counties[zipSel];
    if (c && (!st || c.s === st)){ const A = countyAmi(zipSel); return A ? { list: [A], county: true } : null; }
    if (!st) return null;
    const area = progArea(p, st), ac = area && DPA.states[st].areaCounties && DPA.states[st].areaCounties[area];
    const fs = ac && ac.length ? ac : Object.keys(GEO.counties).filter(f => GEO.counties[f].s === st);
    const list = fs.map(countyAmi).filter(Boolean);
    return list.length ? { list, county: false, where: area ? `${area}, ${st}` : (DPA.states[st].name || st) } : null;
  }
  const hhSize = () => { const v = +$('hhSize').value; return v > 0 ? Math.min(v, 8) : null; };
  // HUD's household-size adjustments (4 people = 100%), used for limits other than HUD's published 80% table
  const SIZE_F = [0.7, 0.8, 0.9, 1, 1.08, 1.16, 1.24, 1.32];
  // A program's income limit in dollars from its % of AMI. With HUD data it's exact: the 80% limit is HUD's own
  // table; other percentages take the higher of pct × median (size-adjusted when the program's limits go by
  // household size) and HUD's 80% figure scaled to that pct, so high-cost-area adjustments carry over and the
  // buyer is never ruled out by the lower of two common methods. Programs that go by household size use the
  // 8-person limit until the household size is entered.
  function amiLimit(d, A){
    const pct = d.incomeAmiPct, by = !!d.incomeAmiBySize, size = by ? (hhSize() || 8) : 4;
    let lim;
    if (A.hud){
      const l80 = A.hud[size];
      lim = pct === 80 && by ? l80 : Math.max(A.med * pct / 100 * (by ? SIZE_F[size-1] : 1), l80 * pct / 80);
    } else lim = A.med * pct / 100 * (by ? SIZE_F[size-1] : 1);
    return { lim: Math.ceil(lim / 50) * 50, exact: !!A.hud, size, by, sizeKnown: !by || !!hhSize() };
  }
  // Program limits vs the buyer's numbers. Price caps are checked on 1-unit homes only (2–4 unit caps are higher).
  // AMI limits: with HUD's figures a program is ruled out when income is over the limit and flagged orange within
  // 3% under it; with only the Census estimate it's ruled out only when more than 10% over (orange within 10%).
  function limitChecks(p, t = loanType){
    p = forLoan(p, t);
    const d = p.details || {}, b = buyerNums(t);
    let ami = d.incomeAmiPct > 0 && b.income != null ? amiInfo(p) : null, AL = null;
    if (ami){
      ami.list.forEach(A => { const x = amiLimit(d, A); if (!AL || x.lim > AL.lim){ AL = x; AL.A = A; } });
      AL.anywhere = !ami.county;   // no ZIP: AL is the highest limit anywhere the program applies in the state
      ami = Object.assign({}, AL.A, { county: ami.county, where: ami.county ? AL.A.where : ami.where });
    }
    const amiLim = AL ? AL.lim : null;
    const over = AL ? (AL.exact ? 0 : 0.10) : 0, near = AL ? (AL.exact ? 0.03 : 0.10) : 0;
    const overAmi = amiLim != null && b.income > amiLim * (1 + over);
    const nearAmi = amiLim != null && !overAmi && b.income > amiLim * (1 - near);
    return {
      okIncome: !(d.incomeMax > 0 && b.income != null && b.income > d.incomeMax) && !overAmi,
      overMax: d.incomeMax > 0 && b.income != null && b.income > d.incomeMax,
      overAmi, nearAmi, ami, amiLim, AL,
      okPrice: !(d.priceMax > 0 && b.price != null && b.units === 1 && b.price > d.priceMax),
      okDti: !(d.maxDti > 0 && b.dti != null && b.dti > d.maxDti + 0.05), b, d };
  }
  // Why a program doesn't fit the buyer's numbers (empty = it fits, or nothing entered yet to rule it out).
  function fitReasons(p){
    p = forLoan(p);
    const f = progFit(p), L = limitChecks(p), d = L.d, out = [];
    if (p.status === 'paused') out.push('paused — not taking applications');
    if (p.status === 'upcoming') out.push('not open yet');
    if (!f.okFirst) out.push('first-time buyers only');
    if (!f.okEmp){
      const picked = [['empLocal','county or city'],['empState','state'],['empFed','federal']].filter(([id]) => $(id).checked).map(x => x[1]);
      const lv = (p.govEmp.levels || []).map(l => EMP_LBL[l]).join(' or ');
      out.push($('govEmp').checked && picked.length
        ? `only for ${escR(p.govEmp.who)} (${lv} government) — you picked ${picked.join(' and ')}`
        : `only for ${escR(p.govEmp.who)} — tick Government employee in Home & loan if that's you`);
    }
    if (!f.okCredit) out.push(`needs ${p.minCredit}+ credit`);
    if (L.overMax) out.push(`income ${fmt0(L.b.income)} is over the ${fmt0(d.incomeMax)} limit`);
    else if (L.overAmi && L.AL.anywhere) out.push(`income ${fmt0(L.b.income)} is over the highest ${d.incomeAmiPct}%-of-area-median limit anywhere in ${L.ami.where} (${fmt0(L.amiLim)}${L.AL.by ? ` for ${L.AL.size} ${L.AL.size === 1 ? 'person' : 'people'}` : ''})`);
    else if (L.overAmi) out.push(`income ${fmt0(L.b.income)} is over ${d.incomeAmiPct}% of area median (${L.AL.exact ? '' : 'about '}${fmt0(L.amiLim)}${L.AL.by ? ` for ${L.AL.size}${L.AL.sizeKnown ? '' : '+'} ${L.AL.size === 1 ? 'person' : 'people'}` : ''} in ${L.ami.where})`);
    if (!L.okPrice) out.push(`price is over the ${fmt0(d.priceMax)} limit`);
    if (!L.okDti) out.push(`DTI ${L.b.dti.toFixed(1)}% is over the ${d.maxDti}% max`);
    return out;
  }
  function progFit(p, t = loanType){
    p = forLoan(p, t);
    const credit = +$('credit').value, lts = p.loanTypes || ['fha','va','conv','usda'];
    const open = p.status!=='paused' && p.status!=='upcoming';
    const okType = lts.includes(t), okCredit = !p.minCredit || credit >= p.minCredit, okFirst = !p.firstTimeOnly || $('firstTime').checked;
    const okEmp = !(p.govEmp && p.govEmp.only) || empMatch(p);
    const L = limitChecks(p, t), okLimits = L.okIncome && L.okPrice && L.okDti;
    const amt = progAmount(p, t);
    return { fits: open && okType && okCredit && okFirst && okEmp && okLimits, open, okType, okCredit, okFirst, okEmp, okLimits, okIncome: L.okIncome, okPrice: L.okPrice, okDti: L.okDti,
      tier: (open?16:0) + (okType?8:0) + (okFirst&&okEmp?4:0) + (okCredit?2:0) + (okLimits?1:0),
      value: amt||0 };
  }
  // The other loan types (of the three at the top) this program would fit the buyer's numbers with.
  const fitsWith = p => Object.keys(TYPES).filter(t => t !== loanType && !(t === 'conv' && +$('credit').value < 620) && progFit(p, t).fits);
  const orList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' or ' + a[a.length-1];
  // "Loan types" line on each card: every type the program takes, with the agency's posted rate for each when it's recent.
  function loanLine(p){
    const lts = p.loanTypes || ['fha','va','conv','usda']; if (p.loanTypesUnconfirmed) return '';
    const ar = buyerRates(p), all = ['fha','conv','va','usda'].filter(t => lts.includes(t));
    const nm = t => t === loanType ? `<b>${LT_LBL[t]}</b>` : LT_LBL[t];
    let h = `Loan types: ${all.map(nm).join(' · ')}`;
    if (ar){
      const g = new Map(); all.forEach(t => { if (ar[t] > 0) g.set(ar[t], [...(g.get(ar[t]) || []), nm(t)]); });
      if (g.size) h += `<br>Posted mortgage rate${g.size > 1 ? 's' : ''}: ${[...g].map(([v, ts]) => `${v}% ${ts.join('/')}`).join(' · ')} <span style="opacity:.8">(as of ${fmtDate(rateDay(ar))}; can change with income and option)</span>`;
    }
    return `<div class="hint ltline" style="margin:6px 0 0">${h}</div>`;
  }
  $('dpaAvail').addEventListener('change', e => { const s = e.target.closest && e.target.closest('select[data-opt]'); if (s) setOpt(s.dataset.opt, s.value); });
  const openReqs = new Set();   // which "Requirements & lenders" sections the user has opened (kept across re-renders)
  // recorded on click (before the browser flips it) so a re-render right after can't lose it; Enter/Space on a summary also fires click
  $('dpaAvail').addEventListener('click', e => {
    const s = e.target.closest && e.target.closest('details.reqd > summary'); if (!s) return;
    const id = s.parentElement.dataset.req; s.parentElement.open ? openReqs.delete(id) : openReqs.add(id);
  });
  const escR = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const safeUrl = u => /^https:\/\//.test(u||'') ? escR(u) : '';
  // Up-front requirement chips plus an expandable section with the full requirements and lender info.
  function reqHtml(p){
    p = forLoan(p);
    const d = p.details; if (!d) return '';
    const L = limitChecks(p), b = L.b, chips = [];
    if (d.incomeMax > 0) chips.push(!L.overMax ? `<span class="chip">Income ≤ ${fmt0(d.incomeMax)}</span>` : `<span class="chip b">Income over ${fmt0(d.incomeMax)} limit</span>`);
    if (d.incomeAmiPct > 0){
      const pct = d.incomeAmiPct, AL = L.AL, who = AL && AL.by && AL.sizeKnown ? `, ${AL.size} ${AL.size === 1 ? 'person' : 'people'}` : '';
      const est = L.amiLim != null ? ` (${AL.exact ? '' : '≈'}${fmt0(L.amiLim)}${who})` : '';
      chips.push(b.income == null ? `<span class="chip">Income ≤ ${pct}% of area median</span>`
        : L.ami == null ? `<span class="chip w">Income limit ${pct}% of area median — ${geoState === 'failed' ? 'ask the program' : geoState === 'ready' ? 'enter your ZIP to check' : 'checking…'}</span>`
        : L.overAmi ? `<span class="chip b">Income over ${pct}% of area median${est}${AL.anywhere ? ` — the highest anywhere in ${escR(L.ami.where)}` : ''}</span>`
        : AL.anywhere ? `<span class="chip w">Income limit ${pct}% of area median — up to ${fmt0(L.amiLim)} in ${escR(L.ami.where)}; enter your ZIP for your county's limit</span>`
        : AL.by && !AL.sizeKnown ? `<span class="chip w">Income limit ${pct}% of area median depends on household size — enter it to check</span>`
        : L.nearAmi ? `<span class="chip w">Income close to ${pct}% of area median${est} — confirm</span>`
        : `<span class="chip g">Income ≤ ${pct}% of area median${est}</span>`);
    }
    if (d.incomeLimitUnknown && !p.tractBased) chips.push('<span class="chip w">Income limit applies — amount not published, ask the program</span>');
    if (d.priceMax > 0) chips.push(L.okPrice ? `<span class="chip">Price ≤ ${fmt0(d.priceMax)}${b.units>1?' (1 unit)':''}</span>` : `<span class="chip b">Price over ${fmt0(d.priceMax)} limit</span>`);
    if (d.priceLimitUnknown) chips.push('<span class="chip w">Price limit may apply — not published, ask the program</span>');
    if (d.maxDti > 0) chips.push(L.okDti ? `<span class="chip">DTI ≤ ${d.maxDti}%</span>` : `<span class="chip b">DTI over ${d.maxDti}% max</span>`);
    if (d.education === true) chips.push('<span class="chip">Homebuyer class required</span>');
    if (d.contribAmt > 0 || d.contribPct > 0) chips.push(`<span class="chip">You put in ${[d.contribAmt>0?fmt0(d.contribAmt):'', d.contribPct>0?d.contribPct+'% of price':''].filter(Boolean).join(' or ')}</span>`);
    if (d.firstMortgage === true) chips.push(`<span class="chip">Must use ${escR(p.agency)}'s first mortgage</span>`);
    if (d.lenderRequired === true){
      const u = safeUrl(d.lenderUrl), n = d.lenderCount > 0 ? ` · ${d.lenderCount} lenders` : '';
      chips.push(u ? `<a class="chip t" href="${u}" target="_blank" rel="noopener noreferrer">Approved lender required${n} ↗</a>` : `<span class="chip">Approved lender required${n}</span>`);
    }
    const rows = [];
    const row = (k, v) => { if (v) rows.push(`<dt>${k}</dt><dd>${v}</dd>`); };
    row('Income', escR(d.incomeText || (d.incomeMax > 0 ? 'Up to ' + fmt0(d.incomeMax) : '')) + (L.amiLim != null
      ? `<div class="hint">${L.AL.anywhere ? `Without a ZIP code this is checked against the highest limit anywhere in ${escR(L.ami.where)}: ${fmt0(L.amiLim)} (${escR(L.ami.where === L.AL.A.where ? '' : L.AL.A.where)}${L.AL.by ? `, ${L.AL.size} ${L.AL.size === 1 ? 'person' : 'people'}` : ''}). Enter a ZIP for your county's own limit.` : L.AL.exact
          ? `${escR(L.ami.src)} for ${escR(L.ami.where)}: area median ${fmt0(L.ami.med)}; HUD's 80% limit for ${L.AL.size} ${L.AL.size === 1 ? 'person' : 'people'} is ${fmt0(L.ami.hud[L.AL.size])}. This program's ${d.incomeAmiPct}% limit${L.AL.by ? ` for ${L.AL.size}${L.AL.sizeKnown ? '' : '+'} ${L.AL.size === 1 ? 'person' : 'people'}` : ''} works out to ${fmt0(L.amiLim)}.${L.AL.by && !L.AL.sizeKnown ? ' Enter your household size for your own limit.' : ''} Programs count the income of everyone in the household; the program has the final number.`
          : `Estimate (${escR(L.ami.src)}): area median family income for ${escR(L.ami.where)} is about ${fmt0(L.ami.med)}, so ${d.incomeAmiPct}% is about ${fmt0(L.amiLim)}. HUD's figures weren't available for this county — the program has the final number.`}</div>` : ''));
    row('Price', escR(d.priceText || (d.priceMax > 0 ? 'Up to ' + fmt0(d.priceMax) : '')));
    row('Max DTI', d.maxDti > 0 ? d.maxDti + '% of gross income' + (b.dti != null ? ` (yours: ${b.dti.toFixed(1)}%)` : '') : '');
    row('Homebuyer class', escR(d.educationText || (d.education === true ? 'Required' : d.education === false ? 'Not required' : '')));
    row('Your own cash', escR(d.contribText));
    row('First mortgage', escR(d.firstMortgageText || (d.firstMortgage === false ? 'Any eligible lender\u2019s loan' : '')));
    const lu = safeUrl(d.lenderUrl);
    row('Lenders', escR(d.lenderText || (d.lenderRequired === true ? 'Use an approved lender' : '')) + (d.lenderCount > 0 ? ` (${d.lenderCount} on the list)` : '') + (lu ? ` <a href="${lu}" target="_blank" rel="noopener noreferrer">Find a lender</a>` : ''));
    if (Array.isArray(d.otherReqs) && d.otherReqs.length) row('Also', '<ul>' + d.otherReqs.map(x => `<li>${escR(x)}</li>`).join('') + '</ul>');
    const su = safeUrl(d.sourceUrl);
    const foot = (d.checked ? `Checked with ${p.group==='lender'?'lender':'agency'} ${fmtDate(d.checked)}` : 'From program guides — confirm with the agency') + (su ? ` · <a href="${su}" target="_blank" rel="noopener noreferrer">Source</a>` : '');
    return (chips.length ? `<div class="chips req">${chips.join('')}</div>` : '') + (rows.length ? `<details class="reqd" data-req="${escR(p.id)}"${openReqs.has(p.id)?' open':''}><summary>Requirements &amp; lenders</summary><dl>${rows.join('')}</dl><div class="hint">${foot}</div></details>` : '');
  }
  function sortByFit(list){
    return list.map((p,i) => ({ p, i, f: progFit(p) }))
      .sort((a,b) => b.f.tier - a.f.tier || b.f.value - a.f.value || a.i - b.i)
      .map(x => x.p);
  }
  let dpaBestId = null;
  let dpaLastSelId = null;          // program chosen at the last render, so a new choice can jump to the top
  let dpaTab = 'best';             // which group the list shows: 'best' | 'good' (possible good fit) | 'bad' (doesn't work for you)
  let dpaSelGroup = '', dpaScopeKey = '';
  const forType = p => (p.loanTypes || ['fha','va','conv','usda']).includes(loanType);
  function progCard(p, where){
    p = forLoan(p);
    const amt = progAmount(p), credit = +$('credit').value;
    const chips = p.id===dpaBestId ? ['<span class="chip g">Best fit for your numbers</span>'] : [];
    if (dpaSel && dpaSel.id===p.id && (preInfo()||{}).dpa > 0) chips.unshift('<span class="chip g">Approved by your lender</span>');
    chips.push(`<span class="chip t">${TYPE_LBL[p.type]||p.type}${p.type==='forgivable'&&p.forgiveYears?` · ${p.forgiveYears} yrs`:''}${p.type==='repay'&&p.termYears?` · ${p.termYears} yrs`:''}</span>`);
    if (where) chips.push(`<span class="chip">${where}</span>`);
    if (p.group && GROUP_LBL[p.group]) chips.push(`<span class="chip w">${GROUP_LBL[p.group]}</span>`);
    if (p.tractBased) chips.push('<span class="chip w">Depends on the home’s census tract — ask if the address qualifies</span>');
    if (p.firstTimeOnly) chips.push($('firstTime').checked ? '<span class="chip">First-time buyers</span>' : '<span class="chip b">First-time buyers only</span>');
    if (p.govEmp){
      const g = p.govEmp, m = empMatch(p), lv = (g.levels || []).map(l => EMP_LBL[l]).join(' or ');
      const pick = m && !empPicked() ? ` — pick ${lv} government above to confirm` : '';
      if (g.only) chips.push(m ? `<span class="chip ${pick ? 'w' : 'g'}">For ${escR(g.who)}${pick}</span>` : `<span class="chip b">Only for ${escR(g.who)}</span>`);
      else if (g.extra){
        const picked = [['empLocal','county or city'],['empState','state'],['empFed','federal']].filter(([id]) => $(id).checked).map(x => x[1]);
        const not = $('govEmp').checked && picked.length ? ` — not included: it's for ${lv} government employees and you picked ${picked.join(' and ')}` : '';
        chips.push(m ? `<span class="chip ${pick ? 'w' : 'g'}">${escR(g.extra)}${g.add > 0 || g.max != null ? ' — included in the amount' : ''}${pick}</span>` : `<span class="chip">${escR(g.extra)}${not}</span>`);
      }
    }
    if (p.minCredit) chips.push(`<span class="chip ${credit < p.minCredit ? 'b':''}">${p.minCredit}+ credit</span>`);
    if (p.incomeNote && !(p.details && (p.details.incomeAmiPct > 0 || p.details.incomeMax > 0))) chips.push(`<span class="chip">${p.incomeNote}</span>`);
    const lts = p.loanTypes || ['fha','va','conv','usda'];
    if (!lts.includes(loanType)) chips.push(`<span class="chip b">Not for ${LT_LBL[loanType]} loans</span>`);
    else if (p.loanTypesUnconfirmed) chips.push(`<span class="chip w">Loan types not published — ask if ${LT_LBL[loanType]} works</span>`);
    if (p.status==='paused') chips.push('<span class="chip b">Paused</span>');
    if (p.status==='upcoming') chips.push('<span class="chip w">Not open yet</span>');
    chips.push(p.verified ? `<span class="chip g">Checked with ${p.group==='lender'?'lender':'agency'} ${fmtDate(p.verified)}</span>` : p.reviewed ? `<span class="chip" title="${p.source||''}">Updated ${fmtDate(p.reviewed)} · confirm with agency</span>` : '<span class="chip w">Not yet verified — confirm with agency</span>');
    const usable = p.status!=='paused' && p.status!=='upcoming' && amt != null;
    const sel = dpaSel && dpaSel.id===p.id;
    const why = forType(p) ? fitReasons(p) : [], alt = progFit(p).fits ? [] : fitsWith(p).map(t => LT_LBL[t]);
    return `<div class="prog ${sel?'sel':''} ${progFit(p).fits?'':'dim'}" data-prog="${p.id}">
      ${why.length ? `<div class="nofit"><b>${sel ? 'You likely don’t qualify' : 'Doesn’t fit your numbers'}:</b> ${why.join('; ')}.${alt.length ? ` <span style="color:var(--text,inherit)">With ${orList(alt)} it fits.</span>` : ''}</div>` : ''}
      <div class="top"><div><div class="nm">${p.name}</div><div class="ag">${p.agency}</div></div>
        <div class="act"><a href="${p.url}" target="_blank" rel="noopener">Details</a>${usable ? useCtl(p, sel) : ''}</div></div>
      <div class="amt">${p.amountText}${amt!=null && p.amount.pct!=null ? ` — <b>${fmt0(amt)}</b> on this home` : ''}</div>
      ${(pb => `<div class="payback ${pb.cls}"><button type="button" class="helpi" data-help="${PAY_HELP[p.type] || 'payRepay'}" aria-label="What does ${(TYPE_LBL[p.type] || 'this').toLowerCase()} mean?" aria-expanded="false" aria-controls="helpPop">i</button><span>${pb.html}</span></div>`)(payBack(p))}
      ${loanLine(p)}
      <div class="chips">${chips.join('')}</div>
      ${reqHtml(p)}
      ${p.notes ? `<div class="nt">${p.notes}</div>` : ''}
    </div>`;
  }
  function renderDpa(){
    const code = $('dpaState').value, st = DPA.states[code];
    if (!st){ $('dpaAvail').innerHTML = '<div class="hint" style="margin:-4px 0 12px">Pick a state to see the assistance programs available there.</div>'; }
    else if (DPA.stub){
      $('dpaAvail').innerHTML = dpaFailed
        ? `<div class="hint" id="dpaDown" style="margin:-4px 0 12px">The assistance list couldn't load, so no programs are shown. We'll keep trying. <button type="button" class="btn sm" id="dpaRetry">Try again</button> You can also check <a href="${st.agencyUrl}" target="_blank" rel="noopener">${st.agency}</a> directly.</div>`
        : '<div class="hint" style="margin:-4px 0 12px">Loading assistance programs…</div>';
      if ($('dpaRetry')) $('dpaRetry').onclick = () => { dpaFailed = false; renderDpa(); loadDpa(); };
    }
    else {
      const area = $('dpaArea').value;
      const local = area ? (st.local[area]||[]) : [];
      const nat = DPA.national||[], natOther = nat.filter(p => p.group!=='lender');
      // one list, best value for the user's inputs first; a chip says where each program comes from
      const scope = new Map();
      local.forEach(p => scope.set(p.id, area));
      st.programs.forEach(p => scope.set(p.id, `Statewide · ${st.agency}`));
      natOther.forEach(p => scope.set(p.id, 'Nationwide'));
      const all = [...local, ...st.programs, ...nat];
      // only programs that take the chosen loan type; switching FHA / VA / Conventional swaps the list
      const isSel = p => dpaSel && dpaSel.id===p.id;
      // Three groups, one tab each (left to right):
      //  Best fit — you meet every rule we can check, including the loan type chosen at the top;
      //  Possible good fit — it doesn't fit with the loan type chosen, but would with another one (each type's own rules checked);
      //  Doesn't work for you — your numbers rule them out (income, price, DTI, credit, first-time, paused).
      // The chosen program sits first in its own group; the rest follow in best-fit order.
      const groupOf = p => progFit(p).fits ? 'best' : fitsWith(p).length ? 'good' : 'bad';
      const groups = { best: [], good: [], bad: [] };
      all.forEach(p => groups[groupOf(p)].push(p));
      const lt = LT_LBL[loanType];
      const fitting = [...local, ...st.programs, ...natOther].filter(p => progFit(p).fits && !isLoanOnly(p));
      const best = fitting.map(p => ({ p, v: progFit(p).value })).sort((a,b) => b.v - a.v)[0];
      dpaBestId = best && best.v > 0 ? best.p.id : null;
      const nHelp = groups.best.filter(p => !isLoanOnly(p)).length;
      const where = area ? `${area}, ${st.name}` : st.name;
      const hasLocalOpts = Object.keys(st.local||{}).length && !area;
      // which tab: a new place or loan type starts on Best fit; a newly chosen program opens its own tab;
      // if the chosen program changes group as the numbers change, the tab follows it when you were looking at it
      const scopeKey = code + '|' + area + '|' + loanType, selGroup = dpaSel ? groupOf(dpaSel) : '';
      if (scopeKey !== dpaScopeKey && !dpaSel) dpaTab = 'best';
      else if (dpaSel && dpaSel.id !== dpaLastSelId) dpaTab = selGroup;
      else if (dpaSel && selGroup !== dpaSelGroup && dpaTab === dpaSelGroup) dpaTab = selGroup;
      const TABS = [['best','Best fit','acc'],['good','Possible good fit','good'],['bad','Doesn’t work for you','bad']];
      const TAB_HELP = { best: ['dpaBest', 'What does Best fit mean?'], good: ['dpaGood', 'What does Possible good fit mean?'], bad: ['dpaNoFit', 'Why doesn’t a program work for me?'] };
      const tabs = `<div class="morebar" role="tablist" aria-label="Assistance programs">${TABS.map(([k,label,cls]) =>
        `<span class="tabwrap ${cls}"><button type="button" role="tab" class="btn sm more ${cls}${dpaTab===k?' on':''}" data-tab="${k}" aria-selected="${dpaTab===k}">${label} (${groups[k].length})</button><button type="button" class="helpi" data-help="${TAB_HELP[k][0]}" aria-label="${TAB_HELP[k][1]}" aria-expanded="false" aria-controls="helpPop">i</button></span>`).join('')}</div>`;
      const cards = list => list.map(p => progCard(p, scope.get(p.id))).join('');
      const inTab = groups[dpaTab], pinned = inTab.filter(isSel), rest = inTab.filter(p => !isSel(p));
      let listHtml;
      if (dpaTab === 'best'){
        const help = rest.filter(p => !isLoanOnly(p)), loans = rest.filter(isLoanOnly);
        listHtml = cards(pinned) + (help.length || pinned.length ? cards(sortByFit(help)) : `<div class="hint">No assistance programs here fit the numbers you entered${groups.good.length || groups.bad.length ? ' — see the other two tabs' : ''}.</div>`)
          + (loans.length ? `<div class="loanhead">Down payment loans — not based on income</div><div class="hint" style="margin:-2px 0 8px">These lend you the down payment as a second loan with its own monthly payment. Anyone can apply whatever their income, so they aren't help so much as extra borrowing. Check the programs above first.</div>` + cards(sortByFit(loans)) : '');
      } else if (dpaTab === 'good'){
        listHtml = `<div class="hint" style="margin:0 0 8px">These don't fit with ${loanType === 'fha' ? 'an' : 'a'} ${lt} loan, but would with another loan type. Worth a look if you could use one.</div>`
          + (inTab.length ? cards(pinned) + cards(sortByFit(rest)) : '<div class="hint">None right now — switching loan type wouldn’t add any programs.</div>');
      } else {
        listHtml = `<div class="hint" style="margin:0 0 8px">Each card says in red what rules it out. Change your numbers above and programs move to the tab that fits.</div>`
          + (inTab.length ? cards(pinned) + cards(sortByFit(rest)) : '<div class="hint">None — every program here fits your numbers or is a possible good fit.</div>');
      }
      // The program list re-renders on every recalculation. A newly chosen program jumps to the top with the list scrolled
      // to it; after that its card holds its spot as the numbers change. Switching tabs starts at the top; otherwise the
      // list keeps its scroll position.
      const pl = $('dpaAvail').querySelector('.proglist'), keepScroll = pl ? pl.scrollTop : 0, prevTab = pl ? pl.dataset.tab : '';
      const selCard = l => dpaSel && l ? l.querySelector(`.prog[data-prog="${window.CSS && CSS.escape ? CSS.escape(dpaSel.id) : dpaSel.id}"]`) : null;
      const oc = selCard(pl), anchor = oc ? oc.getBoundingClientRect().top - pl.getBoundingClientRect().top : null;
      $('dpaAvail').innerHTML = `<div class="avail">${nHelp ? `<b>${nHelp} program${nHelp>1?'s':''}</b> you may qualify for` : `<b>No assistance programs</b> fit your numbers`} in ${where} for ${lt} loans.${hasLocalOpts ? ' Pick your city or county to add local programs.' : ''}<div class="hint" style="margin-top:2px">${dpaSel ? 'The program you chose is first in its tab, then the best value for your numbers.' : 'Best value for your numbers first.'} Green tags mean you meet that rule; orange means the program hasn't published the number, so ask; red means you don't meet it. Open "Requirements &amp; lenders" for the full rules. Changing the loan type at the top changes the list.</div></div>
        ${tabs}
        <div class="proglist" role="tabpanel" data-tab="${dpaTab}">${listHtml}</div>`;
      $('dpaAvail').querySelectorAll('[data-tab]').forEach(b => { if (b.tagName === 'BUTTON') b.onclick = () => { dpaTab = b.dataset.tab; renderDpa(); }; });
      const npl = $('dpaAvail').querySelector('.proglist'), nc = selCard(npl);
      if (prevTab !== dpaTab) npl.scrollTop = 0;
      else if (nc){
        const off = nc.getBoundingClientRect().top - npl.getBoundingClientRect().top;   // fresh list, so scrollTop is 0 here
        if (anchor != null && dpaSel.id === dpaLastSelId) npl.scrollTop = off - anchor;
        else npl.scrollTop = 0;     // newly chosen: it's now first in its tab, so show the top of the list
      } else npl.scrollTop = dpaLastSelId && !dpaSel ? 0 : keepScroll;   // choice just cleared: back to the top
      dpaScopeKey = scopeKey; dpaSelGroup = selGroup;
      dpaLastSelId = dpaSel ? dpaSel.id : null;
    }
    $('dpaAvail').querySelectorAll('[data-use]').forEach(b => b.onclick = () => dpaSel && dpaSel.id === b.dataset.use ? stopProgram() : useProgram(b.dataset.use));   // a second tap untics it
      $('dpaAvail').querySelectorAll('select[data-usemenu]').forEach(m => m.onchange = () => {
        const id = m.dataset.usemenu, v = m.value; if (!v) return;
        if (v === '__stop') return stopProgram();
        optSel[id] = v;
        if (dpaSel && dpaSel.id === id){ touched(); calc(); } else useProgram(id);
      });
    if (dpaSel){
      $('dpaUsing').classList.remove('hide');
      const selWhy = forType(dpaSel) && !((preInfo()||{}).dpa > 0) ? fitReasons(dpaSel) : [];
      $('dpaUsing').classList.toggle('bad', selWhy.length > 0);
      $('dpaUsing').innerHTML = `<span>${selWhy.length ? `<span class="warni" aria-hidden="true">!</span> ` : ''}Using <b>${dpaSel.name}</b>${selWhy.length ? ` — you likely don’t qualify: ${selWhy.join('; ')}. It’s still counted below until you remove it or your lender approves it.` : !forType(dpaSel) ? ` — not available with ${LT_LBL[loanType]} loans, so it isn't counted`:(preInfo()||{}).dpa > 0 ? ' — amount approved by your lender':progAmount(dpaSel) == null ? ' — amount not published; enter yours below':dpaSel._capped?' — capped at what you need (down payment + closing costs)':dpaSel.amount.pct!=null?' — updates with price':''}</span><a id="dpaClear">Remove</a>`;
      $('dpaClear').onclick = stopProgram;
    } else $('dpaUsing').classList.add('hide');
    populatePreProg();
  }
  function syncOptPick(){
    const a = dpaSel && forLoan(dpaSel).amount, L = a ? optList(a, dpaSel) : [], sel = $('dpaOpt');
    $('dpaOptWrap').classList.toggle('hide', L.length < 2); if (L.length < 2) return;
    const h = L.map(o => `<option value="${optKey(o)}">${optLabel(forLoan(dpaSel), o)}</option>`).join('');
    { const t = $('dpaOptLbl').firstChild, w = L[0].syn ? 'Take' : 'Assistance size'; if (t && t.nodeValue !== w) t.nodeValue = w; }
    if (sel.dataset.h !== h){ sel.innerHTML = h; sel.dataset.h = h; }
    if (document.activeElement !== sel){ const c = pickOpt(dpaSel._base || dpaSel, a._orig || a); if (c) sel.value = optKey(c); }
  }
  $('dpaOpt').addEventListener('change', () => { if (dpaSel) setOpt(dpaSel.id, $('dpaOpt').value); });
  function applyProgram(){
    syncOptPick();
    if (!dpaSel) return;
    if (dpaSel.byLoan && Object.values(dpaSel.byLoan).some(o => o.forgiveYears) && forLoan(dpaSel).forgiveYears) $('dpaForgive').value = forLoan(dpaSel).forgiveYears;
    const PA = preInfo();
    let amt = PA && PA.dpa > 0 ? PA.dpa : progAmount(dpaSel);
    if (amt == null) return;
    const price = num($('price'));
    const ci = ccInfo();
    const need = Math.min(price, num($('downAmt'))) + Math.max(0, ci.cc - num($('credits')) - ci.concession);
    dpaSel._capped = amt > need + 0.5;
    amt = Math.min(amt, need);
    $('dpaAmt').value = Math.round(amt).toLocaleString('en-US');
  }
  // ---------- lender pre-approval (optional) ----------
  // The buyer copies numbers from a pre-approval letter or Loan Estimate; they replace the market estimates
  // while the box is checked. preSet records what was filled in, so unchecking undoes exactly that.
  function preInfo(){
    if (!$('preOn').checked) return null;
    const pts = $('prePoints').value.trim();
    return { type: $('preType').value, rate: num($('preRate')), points: pts === '' ? null : Math.max(0, num($('prePoints'))),
      amt: num($('preAmt')), kind: $('preAmtKind').value, dpa: $('preProg').value && !preDpaAuto ? num($('preDpa')) : 0, cc: num($('preCC')), lender: $('preLender').value.trim() };
  }
  const preSet = { rate:null, points:false, cc:false, dpa:false };
  function preLock(){
    Object.entries(RATE_ID).forEach(([t,id]) => { $(id).readOnly = preSet.rate === t; });
    $('points').readOnly = preSet.points; $('ccAmt').readOnly = preSet.cc;
  }
  // After an assistance program is picked: its agency's participating-lender list feeds the Lender dropdown,
  // and the agency's posted rate for that program fills the Rate box until the buyer types their own quote.
  let preRateAuto = false, preLenderListId = '';
  function progLenderList(){ const id = dpaSel && dpaSel.details && dpaSel.details.lenderList; return id && DPA.lenderLists ? Object.assign({ id }, DPA.lenderLists[id] || {}) : null; }
  // posted rates change often: only use ones dated within the last 21 days
  // Good for 21 days from the agency's own date, or from the last day we saw it still posted (checked), whichever is later.
  const rateDay = r => [r.date, r.checked].filter(Boolean).sort().pop() || '';
  function freshRates(p){ const r = p && p.details && p.details.agencyRates; if (!r) return null; const age = (Date.now() - new Date((rateDay(r) || '1970-01-01') + 'T12:00:00')) / 864e5; return age <= 21 ? r : null; }
  // The agency's rates for this buyer: some post higher ones for repeat buyers, or for conventional with income over
  // 80% of area median.
  function buyerRates(p, t = loanType){
    let r = freshRates(p); if (!r) return null;
    // rates are posted per assistance size: r.pct is the size the main rates are for, byOption holds the others
    const base = p._base || p, c0 = pickOpt(base, forLoan(base, t).amount), c = c0 && !c0.syn ? c0 : null, rp = r.pct != null ? r.pct : base.amount.pct;
    if (c && c.pct !== rp){
      const x = r.byOption && r.byOption[String(c.pct)]; if (!x) return null;
      r = Object.assign({ date: r.date, checked: r.checked, url: r.url, note: r.note }, x);
    }
    const q = Object.assign({}, r, r.repeat && !$('firstTime').checked ? r.repeat : null);
    if (r.convOver80 > 0 && amiShare() > 80) q.conv = r.convOver80;
    return q;
  }
  function postedRate(type){ const r = buyerRates(dpaSel, type); return r && r[type] > 0 ? r : null; }
  function preAutofill(){
    const on = $('preOn').checked, type = $('preType').value, r = on ? postedRate(type) : null, box = $('preRate');
    if (r && (preRateAuto || !box.value.trim())){ box.value = String(r[type]); preRateAuto = true; }
    else if (preRateAuto && !r){ box.value = ''; preRateAuto = false; }
    $('preRateHint').textContent = preRateAuto && r
      ? `${dpaSel.agency}'s posted rate for this program${rateDay(r) ? ' (as of ' + fmtDate(rateDay(r)) + ')' : ''}. Your lender's quote may differ — type it to replace this.`
      : '';
    // lender dropdown
    const L = on ? progLenderList() : null, names = L && Array.isArray(L.names) ? L.names : null;
    const sel = $('preLenderSel'), input = $('preLender'), cur = input.value.trim();
    if ((names ? L.id : '') !== preLenderListId){
      preLenderListId = names ? L.id : '';
      sel.innerHTML = names ? '<option value="">Choose your lender…</option>' + names.map(n => `<option>${escR(n)}</option>`).join('') + '<option value="__other">Other lender (type it)</option>' : '';
    }
    const inList = names && cur && names.includes(cur);
    if (names) sel.value = inList ? cur : (cur || sel.value === '__other') ? '__other' : '';   // a typed name not on the list shows as "Other lender"
    $('preLenderSelWrap').classList.toggle('hide', !names);
    $('preLenderWrap').classList.toggle('hide', !!names && sel.value !== '__other');
    const u = L && L.url ? safeUrl(L.url) : (dpaSel && dpaSel.details && dpaSel.details.lenderUrl ? safeUrl(dpaSel.details.lenderUrl) : '');
    $('preLenderHint').innerHTML = !on || !dpaSel ? '' : names
      ? `${names.length} participating lenders for ${escR(dpaSel.name)}${L.asOf ? ' (list ' + fmtDate(L.asOf) + ')' : ''}.${u ? ` <a href="${u}" target="_blank" rel="noopener noreferrer">Agency list</a>` : ''}`
      : (u ? `This program's lender list is a search on the agency's site. <a href="${u}" target="_blank" rel="noopener noreferrer">Find a lender</a>` : '');
  }
  function applyPreapproval(){
    preAutofill();
    const P = preInfo(); if (!P) return;
    if (P.rate > 0){
      if (preSet.rate && preSet.rate !== P.type){ rateCustom[preSet.rate] = false; preSet.rate = null; applyMarket(); }
      $(RATE_ID[P.type]).value = String(P.rate); rateCustom[P.type] = true; preSet.rate = P.type;
    } else if (preSet.rate){ rateCustom[preSet.rate] = false; preSet.rate = null; applyMarket(); }
    if (P.points != null){ $('points').value = String(P.points); preSet.points = true; }
    else if (preSet.points){ $('points').value = '0'; preSet.points = false; }
    if (P.cc > 0){ if (segState.ccMode !== 'amt') setSeg('ccMode', 'amt'); $('ccAmt').value = Math.round(P.cc).toLocaleString('en-US'); preSet.cc = true; }
    else if (preSet.cc){ setSeg('ccMode', 'itemize'); preSet.cc = false; }
    if (P.dpa > 0 && !dpaSel){ $('dpaAmt').value = Math.round(P.dpa).toLocaleString('en-US'); preSet.dpa = true; }
    else if (preSet.dpa && !(P.dpa > 0) && !dpaSel){ $('dpaAmt').value = '0'; preSet.dpa = false; }
    preLock();
  }
  // "Assistance program" dropdown: the same programs the assistance card shows for the chosen state / city
  let preProgHtml = '';
  // "Assistance approved" fills in from the chosen program's amount until the buyer types their own approved figure
  let preDpaAuto = false;
  function populatePreProg(){
    const sel = $('preProg'), st = DPA.states[$('dpaState').value], area = $('dpaArea').value;
    const opt = p => `<option value="${escR(p.id)}">${escR(p.name)}${forType(p) ? '' : ` (not for ${LT_LBL[loanType]})`}${p.status==='paused' ? ' (paused)' : ''}${p.amount && p.amount.max == null && p.amount.pct == null ? ' (amount not published)' : ''}</option>`;
    let h = '', ids = [];
    const group = (label, list) => { const l = list.filter(p => (p.status!=='paused' && forType(p)) || (dpaSel && dpaSel.id===p.id)); if (!l.length) return; ids.push(...l.map(p => p.id)); h += `<optgroup label="${escR(label)}">${l.map(opt).join('')}</optgroup>`; };
    if (st){
      if (area) group(area, st.local[area] || []);
      group(`Statewide · ${st.name}`, st.programs);
      group('Nationwide', DPA.national || []);
    } else h += '<option value="" disabled>Pick your state first</option>';
    if (dpaSel && !ids.includes(dpaSel.id)) h += `<optgroup label="Selected">${opt(dpaSel)}</optgroup>`;
    const want = dpaSel ? dpaSel.id : (sel.value === 'other' ? 'other' : '');
    if (h !== preProgHtml){
      preProgHtml = h;
      sel.innerHTML = '<option value="">No assistance</option>' + h + '<option value="other">Another program (not listed)</option>';
      $('dpaProg').innerHTML = '<option value="">Enter my own amount</option>' + h;
    }
    sel.value = want;
    $('dpaProg').value = dpaSel ? dpaSel.id : '';
    $('preDpa').disabled = !sel.value;
    const box = $('preDpa'), hint = $('preDpaHint');
    if ($('preOn').checked && dpaSel && (preDpaAuto || !box.value.trim())){
      box.value = $('dpaAmt').value; preDpaAuto = true;
    } else if (preDpaAuto && !dpaSel){ box.value = ''; preDpaAuto = false; }
    hint.textContent = !sel.value ? '' : preDpaAuto ? "Filled in from the program's terms. Type the amount on your approval to use it instead." : num(box) > 0 ? 'Your approved amount — used in place of the program estimate.' : '';
  }
  function clearPreapproval(){
    if (preSet.rate) rateCustom[preSet.rate] = false;
    if (preSet.points) $('points').value = '0';
    if (preSet.cc) setSeg('ccMode', 'itemize');
    if (preSet.dpa && !dpaSel) $('dpaAmt').value = '0';
    Object.assign(preSet, { rate:null, points:false, cc:false, dpa:false });
    preLock(); applyMarket();
  }
  // The card's Use control. With amount choices it opens a list of them (set sizes smallest first, "up to" steps full
  // amount first) and picking one uses the program at that amount; once in use the list also offers "Stop using".
  // Without choices it's a tick: tap to use, tap again to stop.
  function useCtl(p, sel){
    const L = optList(p.amount, p._base || p), box = `<span class="box" aria-hidden="true">${sel ? '✓' : ''}</span>`;
    if (L.length < 2) return `<button type="button" class="btn sm usetick${sel ? ' on' : ''}" data-use="${p.id}" aria-pressed="${sel}" aria-label="${sel ? 'Stop using' : 'Use'} ${escR(p.name)}">${box}${sel ? 'Using' : 'Use'}</button>`;
    const list = L[0].syn ? [...L].reverse() : L, cur = sel ? pickOpt(p._base || p, p.amount._orig || p.amount) : null;
    const short = o => o.dollar ? fmt0(o.max) : `${o.pct}%`;
    const opts = (sel ? '' : `<option value="" selected hidden>Use</option>`)
      + list.map(o => `<option value="${optKey(o)}"${cur && optKey(cur) === optKey(o) ? ' selected' : ''}>${optLabel(p, o)}</option>`).join('')
      + (sel ? '<option value="__stop">Stop using</option>' : '');
    return `<span class="btn sm usetick usemenu${sel ? ' on' : ''}">${box}<span>${sel && cur ? `Using ${short(cur)}` : 'Use'}</span><span class="caret" aria-hidden="true">▾</span>`
      + `<select data-usemenu="${p.id}" aria-label="${sel ? 'Change amount or stop using' : 'Use'} ${escR(p.name)}: choose how much">${opts}</select></span>`;
  }
  function stopProgram(){ dpaSel = null; $('dpaAmt').value = '0'; touched(); syncVis(); calc(); }
  function useProgram(id){
    const p = findProg(id); if (!p) return;
    if (dpaSel && dpaSel.id !== p.id){ $('preDpa').value = ''; preDpaAuto = false; if (preRateAuto){ $('preRate').value = ''; preRateAuto = false; } }   // an approved amount belongs to the program it was approved for
    dpaSel = p;
    $('dpaType').value = p.type;
    if (p.forgiveYears) $('dpaForgive').value = p.forgiveYears;
    if (p.rate != null) $('dpaRate').value = p.rate;          // anything the program doesn't publish stays as entered
    if (p.termYears) $('dpaTerm').value = p.termYears;
    applyProgram(); syncVis(); calc();
  }

  // ---------- itemized buyer & seller costs ----------
  const TYPICAL_ITEMS = [
    {id:'orig', name:'Lender origination & underwriting', mode:'pct', basis:'loan', value:1, cust:'buyer'},
    {id:'appraisal', name:'Appraisal', mode:'amt', value:600, cust:'buyer'},
    {id:'inspection', name:'Home inspection', mode:'amt', value:500, cust:'buyer'},
    {id:'lendertitle', name:"Lender's title policy", mode:'pct', basis:'loan', value:0.5, cust:'buyer'},
    {id:'settle', name:'Closing / settlement fee', mode:'amt', value:800, cust:'buyer'},
    {id:'recording', name:'Recording fees', mode:'amt', value:150, cust:'buyer'},
    {id:'prepaidint', name:'Prepaid interest (15 days)', mode:'calc', calc:'interest', cust:'buyer'},
    {id:'insyr', name:"First year's homeowners insurance", mode:'calc', calc:'insurance', cust:'buyer'},
    {id:'escrow', name:'Escrow deposit (3 mo. tax + 2 mo. ins.)', mode:'calc', calc:'escrow', cust:'buyer'},
    {id:'commission', name:'Real estate commissions', mode:'pct', basis:'price', value:5.5, cust:'seller'},
    {id:'ownertitle', name:"Owner's title policy", mode:'pct', basis:'price', value:0.4, cust:'seller'},
    {id:'transfer', name:'Transfer tax', mode:'pct', basis:'price', value:0.1, cust:'seller'},
    {id:'sellersettle', name:'Seller settlement / attorney fee', mode:'amt', value:600, cust:'seller'},
  ];
  const freshItems = () => TYPICAL_ITEMS.map(i => Object.assign({payer:i.cust}, i));
  let ITEMS = freshItems(), itemSeq = 1;
  function itemAmount(it, ctx){
    if (it.mode==='calc'){
      if (it.calc==='interest') return ctx.loan * ctx.rate / 365 * 15;
      if (it.calc==='insurance') return ctx.insYr;
      if (it.calc==='escrow') return ctx.taxYr/12*3 + ctx.insYr/12*2;
      return 0;
    }
    if (it.mode==='pct') return (it.basis==='loan' ? ctx.loan : ctx.price) * (+it.value||0) / 100;
    return +it.value || 0;
  }
  function itemCtx(){
    const price = num($('price'));
    return { price, loan: Math.max(0, price - Math.min(num($('downAmt')), price)),
      rate: Math.max(0, num($(RATE_ID[loanType])) - Math.max(0, num($('points')))*Math.max(0, num($('ptsPer'))))/100,
      taxYr: segState.taxMode==='pct' ? price*num($('taxPct'))/100 : num($('taxAmt')),
      insYr: insAnnual() };
  }
  // closing costs on the buyer's side, and buyer costs the seller covers (= concessions)
  function ccInfo(){
    const price = num($('price'));
    if (segState.ccMode==='pct') return { cc: price*num($('ccPct'))/100, concession:0 };
    if (segState.ccMode==='amt') return { cc: num($('ccAmt')), concession:0 };
    const ctx = itemCtx();
    let cc = 0, concession = 0, buyerPays = 0, sellerPays = 0, sellerOwn = 0;
    const rows = ITEMS.map(it => {
      const a = itemAmount(it, ctx);
      if (it.cust==='buyer' || it.payer==='buyer') cc += a;          // part of the buyer's closing statement
      if (it.cust==='buyer' && it.payer==='seller') concession += a; // seller paying the buyer's costs
      if (it.payer==='buyer') buyerPays += a; else sellerPays += a;
      if (it.cust==='seller' && it.payer==='seller') sellerOwn += a;
      return { it, a };
    });
    return { cc, concession, buyerPays, sellerPays, sellerOwn, rows, ctx };
  }
  const esc = t => String(t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function renderItems(){
    const info = ccInfo(); if (!info.rows) return;
    const row = r => { const it = r.it;
      const val = it.mode==='calc' ? '<span class="auto">auto</span>'
        : `<div class="val"><input data-k="value" data-id="${it.id}" value="${esc(it.value)}" inputmode="decimal" aria-label="${esc(it.name)} amount"><select data-k="mode" data-id="${it.id}" aria-label="${esc(it.name)}: dollars or percent"><option value="amt" ${it.mode==='amt'?'selected':''}>$</option><option value="pct" ${it.mode==='pct'?'selected':''}>%</option></select></div>`;
      const conc = it.cust==='buyer' && it.payer==='seller' ? '<span class="tag">seller-paid</span>' : '';
      return `<tr><td><textarea class="nm" rows="1" data-k="name" data-id="${it.id}" title="${esc(it.name)}">${esc(it.name)}</textarea>${it.mode==='pct'?`<div class="auto">of ${it.basis==='loan'?'loan':'price'}</div>`:''}</td><td>${val}</td><td class="amt">${fmt0(r.a)}${conc}</td><td><select class="payer" data-k="payer" data-id="${it.id}" aria-label="${esc(it.name)}: paid by"><option value="buyer" ${it.payer==='buyer'?'selected':''}>Buyer</option><option value="seller" ${it.payer==='seller'?'selected':''}>Seller</option></select></td><td><button class="x" title="Remove" data-del="${it.id}">×</button></td></tr>`; };
    const b = info.rows.filter(r => r.it.cust==='buyer'), sl = info.rows.filter(r => r.it.cust==='seller');
    $('itemsTbl').innerHTML = `<tr><th>Item</th><th>Amount</th><th style="text-align:right">$</th><th>Paid by</th><th></th></tr>`
      + `<tr class="grp"><td colspan="5">Buyer's side (lender, title, prepaids)</td></tr>` + b.map(row).join('')
      + `<tr class="grp"><td colspan="5">Seller's side</td></tr>` + sl.map(row).join('');
    fitNames();
  }
  // Item names wrap instead of clipping: size each box to its text.
  const fitName = t => { if (!t.offsetParent) return; t.style.height = 'auto'; t.style.height = (t.scrollHeight + t.offsetHeight - t.clientHeight) + 'px'; };
  const fitNames = () => $('itemsTbl').querySelectorAll('textarea.nm').forEach(fitName);
  if (window.ResizeObserver) new ResizeObserver(() => fitNames()).observe($('itemsTbl'));
  $('itemsTbl').addEventListener('keydown', e => { if (e.target.matches('textarea.nm') && e.key==='Enter'){ e.preventDefault(); e.target.blur(); } });
  function updateItemAmounts(CI){
    const cells = $('itemsTbl').querySelectorAll('td.amt');
    CI.rows.filter(r => r.it.cust==='buyer').concat(CI.rows.filter(r => r.it.cust==='seller')).forEach((r,i) => {
      if (cells[i]) cells[i].innerHTML = fmt0(r.a) + (r.it.cust==='buyer' && r.it.payer==='seller' ? '<span class="tag">seller-paid</span>' : '');
    });
  }
  $('itemsTbl').addEventListener('change', e => {
    const id = e.target.dataset.id, k = e.target.dataset.k; if (!id || !k) return;
    const it = ITEMS.find(x => x.id===id); if (!it) return;
    it[k] = k==='value' ? (parseFloat(String(e.target.value).replace(/[^0-9.\-]/g,''))||0) : e.target.value;
    if (k==='mode' && it.mode==='pct' && !it.basis) it.basis = 'price';
    if (it.custom && k==='payer') it.cust = it.payer;
    calc();
  });
  $('itemsTbl').addEventListener('input', e => {
    const id = e.target.dataset.id, k = e.target.dataset.k; if (k!=='value' && k!=='name') return;
    if (k==='name'){ if (/[\r\n]/.test(e.target.value)) e.target.value = e.target.value.replace(/[\r\n]+/g,' '); fitName(e.target); }
    const it = ITEMS.find(x => x.id===id); if (!it) return;
    it[k] = k==='value' ? (parseFloat(String(e.target.value).replace(/[^0-9.\-]/g,''))||0) : e.target.value;
    if (k==='value'){ calcNoItems(); } else save();
  });
  $('itemsTbl').addEventListener('click', e => {
    const id = e.target.dataset.del; if (!id) return;
    ITEMS = ITEMS.filter(x => x.id!==id); calc();
  });
  const addItem = who => { ITEMS.push({id:'c'+(Date.now()%1e7)+(itemSeq++), name: who==='buyer'?'New buyer cost':'New seller cost', mode:'amt', value:0, cust:who, payer:who, custom:true}); calc(); };
  $('addBuyerItem').addEventListener('click', () => addItem('buyer'));
  $('addSellerItem').addEventListener('click', () => addItem('seller'));
  $('resetItems').addEventListener('click', () => { ITEMS = freshItems(); calc(); });

  // ---------- help popovers (tap the ⓘ next to a label) ----------
  const HELP_FALLBACK = {"updatedAt":"2026-11-20","items":{"dpaBest":{"title":"Best fit","text":"Programs whose rules you meet, based on what you entered: income, home price and debt-to-income within the limits we can check, your credit score at or above the minimum, the first-time-buyer rule, and the loan type picked at the top. They're sorted by how much they're worth on this home, so the best value comes first. Orange tags mark rules a program hasn't published, so ask. Meeting the rules here isn't approval: the program and a participating lender make the final call.","link":{"label":"HUD: find a free housing counselor","url":"https://www.hud.gov/helping-americans/buying-a-home"}},"dpaGood":{"title":"Possible good fit","text":"Programs that don't fit with the loan type picked at the top, but would with another one (FHA, conventional or VA). Some don't take your loan type; others take it but set a different credit score, income or price limit for it. If another loan type could work for you, switch it at the top to see these in Best fit, along with that loan's payment and costs. A lender can tell you which loan types you qualify for.","link":{"label":"CFPB: compare loan types","url":"https://www.consumerfinance.gov/owning-a-home/loan-options/"}},"dpaNoFit":{"title":"Doesn't work for you","text":"These programs have a rule your numbers don't meet right now, based on what you entered: income, home price or debt-to-income over the program's limit, a credit score under its minimum, a first-time-buyer or government-employee rule, a loan type it doesn't take, or the program being paused. Each card says in red which rule. This isn't a final answer: agencies count income and household size in their own ways, and limits change, so if one is close, call the program or a HUD-approved housing counselor to check. Change your numbers above and a program moves to the tab that fits.","link":{"label":"HUD: find a free housing counselor","url":"https://www.hud.gov/helping-americans/buying-a-home"}},"payGrant":{"title":"Grant","text":"Money toward your down payment or closing costs that you never pay back, as long as you follow the program's rules (for example, living in the home as your main residence). Some programs or lenders report a grant as income, so ask whether it's taxable.","link":{"label":"HUD: buying a home & free housing counselors","url":"https://www.hud.gov/helping-americans/buying-a-home"}},"payForgivable":{"title":"Forgivable loan","text":"It's recorded as a second loan on the home, but it's forgiven over time if you keep living there and stay current on your mortgage. If you sell, refinance or move out before the forgiveness period ends, you may have to repay some or all of it, so it fits best if you plan to stay.","link":{"label":"HUD: buying a home & free housing counselors","url":"https://www.hud.gov/helping-americans/buying-a-home"}},"payDeferred":{"title":"Deferred loan","text":"A second loan with no monthly payment. You repay it in one lump sum when you sell, refinance or pay off your first mortgage, usually out of the sale money. Most charge no interest, so you owe back what you borrowed; if a program charges interest, the amount you owe grows every year. A few instead take a share of your home's increase in value — check the program's notes.","link":{"label":"HUD: buying a home & free housing counselors","url":"https://www.hud.gov/helping-americans/buying-a-home"}},"payRepay":{"title":"Repayable loan","text":"A second loan with its own monthly payment on top of your mortgage until it's paid off. Lenders count that payment in your debt-to-income ratio, which can lower how much house you qualify for. Red means its rate is at or above your mortgage rate, so it costs more than your mortgage itself; orange means a low or 0% rate. A HUD-approved housing counselor can compare your options for free.","link":{"label":"HUD: buying a home & free housing counselors","url":"https://www.hud.gov/helping-americans/buying-a-home"}},"hhSize":{"title":"Household size","text":"Everyone who will live in the home, children included. Most down payment assistance programs set their income limit by household size and count the income of every adult who will live there, not only the people on the loan. It starts at 1 person; change it if more people will live with you. It's used only to check those limits.","link":{"label":"HUD: income limits","url":"https://www.huduser.gov/portal/datasets/il.html"}},"price":{"title":"Purchase price","text":"The price you and the seller agree on. Down payment percentages, many closing costs and the property-tax estimate are based on it."},"appraisal":{"title":"Appraised value","text":"The lender's independent estimate of what the home is worth. Loans are based on the lower of price and appraised value, so if the appraisal comes in low you cover the gap in cash or renegotiate.","link":{"label":"CFPB home loan toolkit","url":"https://files.consumerfinance.gov/f/documents/cfpb_your-home-loan-toolkit_print_2026-08.pdf"}},"rate":{"title":"Interest rate","text":"Pre-filled with our best estimate for you. If you pick an assistance program whose agency posts its rate, we use that. Otherwise we start from the national index and adjust for your state and, on conventional loans, your credit score and down payment. Lenders still differ a lot, so get at least 3 quotes and type yours in to replace the estimate.","link":{"label":"Mortgage News Daily rates","url":"https://www.mortgagenewsdaily.com/mortgage-rates"}},"term":{"title":"Loan term","text":"How long you'll take to repay. A 15-year loan has a higher monthly payment but usually a lower rate and far less total interest than a 30-year loan."},"credit":{"title":"Credit score","text":"Sets the FHA minimum down payment (3.5% at 580+, 10% at 500–579), conventional eligibility (generally 620+) and estimated PMI pricing. Lenders may set higher minimums."},"fhaLimit":{"title":"County FHA loan limit","text":"The largest base loan FHA will insure in your county. Look it up and enter it to get a warning if your loan is over.","link":{"label":"HUD loan limit lookup","url":"https://entp.hud.gov/idapp/html/hicostlook.cfm"}},"confLimit":{"title":"Conforming loan limit","text":"Conventional loans above this are \"jumbo\" loans, which usually need more down and stronger credit. The {{confYear}} baseline is {{confLimit}}; high-cost counties are higher.","link":{"label":"FHFA loan limits","url":"https://www.fhfa.gov/CLL"}},"financeUf":{"title":"Roll the upfront fee into the loan","text":"FHA's upfront MIP ({{ufmip}} of the base loan) and the VA funding fee can be added to the loan instead of paid in cash. You'll bring less to closing but pay a bit more each month and in interest.","link":{"label":"CFPB: mortgage insurance","url":"https://www.consumerfinance.gov/ask-cfpb/what-is-mortgage-insurance-and-how-does-it-work-en-1953/"}},"vaUse":{"title":"VA loan use","text":"With under 5% down, the funding fee is {{vaFirst}} the first time you use a VA loan and {{vaSub}} after that. Putting 5% or 10% down lowers it for both.","link":{"label":"VA funding fee chart","url":"https://www.va.gov/housing-assistance/home-loans/funding-fee-and-closing-costs/"}},"vaExempt":{"title":"Funding fee exemption","text":"Veterans receiving VA compensation for a service-connected disability, Purple Heart recipients on active duty and eligible surviving spouses don't pay the funding fee. Your Certificate of Eligibility shows it.","link":{"label":"VA funding fee","url":"https://www.va.gov/housing-assistance/home-loans/funding-fee-and-closing-costs/"}},"income":{"title":"Gross income","text":"Income before taxes and deductions, for everyone on the loan. Enter it per year or per month with the /yr and /mo switch; DTI always uses the monthly figure.","link":{"label":"CFPB: debt-to-income","url":"https://www.consumerfinance.gov/ask-cfpb/what-is-a-debt-to-income-ratio-en-1791/"}},"debts":{"title":"Other monthly debts","text":"Minimum monthly payments on debts on your credit report — car and student loans, credit cards, personal loans, child support. Not utilities, phone or groceries.","link":{"label":"CFPB: debt-to-income","url":"https://www.consumerfinance.gov/ask-cfpb/what-is-a-debt-to-income-ratio-en-1791/"}},"points":{"title":"Discount points","text":"A fee paid at closing for a lower interest rate. One point is 1% of the loan. Points pay off only if you keep the loan past the break-even point the calculator shows.","link":{"label":"CFPB: points and rates","url":"https://www.consumerfinance.gov/archive/blog/7-factors-determine-your-mortgage-interest-rate/"}},"ptsPer":{"title":"Rate cut per point","text":"How much each point lowers your rate. About 0.25% is common, but it varies by lender and day — use the figure from your Loan Estimate.","link":{"label":"CFPB: Loan Estimate explained","url":"https://www.consumerfinance.gov/owning-a-home/loan-estimate/"}},"tbType":{"title":"Temporary buydown","text":"Lowers your rate for the first 1–3 years, then it steps up to the full rate. Usually paid upfront by the seller or builder. Lenders still qualify you at the full rate."},"downAmt":{"title":"Down payment","text":"Cash you put toward the price. Minimums: FHA 3.5% (580+ credit), VA 0%, conventional 3–5%. With 20% down, conventional loans have no PMI. Assistance can cover some or all of it."},"dpaState":{"title":"Down payment assistance","text":"State and local programs that help with the down payment or closing costs. Pick where you're buying to see them, and check each program's income, price and first-time-buyer rules."},"dpaType":{"title":"Assistance types","text":"Grant: never repaid. Forgivable: a loan that's forgiven if you stay a set number of years. Deferred: a 0% loan with no payments, repaid when you sell or refinance. Repayable: a second loan with a monthly payment."},"closing":{"title":"Closing costs","text":"Fees to get the loan and transfer the home: lender, appraisal, title, recording, prepaid interest, insurance and escrow. Buyers often pay 2–5% of the price. Your Loan Estimate lists them.","link":{"label":"CFPB: Loan Estimate explained","url":"https://www.consumerfinance.gov/owning-a-home/loan-estimate/"}},"credits":{"title":"Seller / lender credits","text":"Money the seller or lender puts toward your closing costs. Credits can't exceed your costs or be taken as cash, and seller help is capped: {{capText}}"},"payoff":{"title":"Seller's mortgage payoff","text":"What the seller still owes on their mortgage. Used only to estimate the seller's net proceeds."},"tax":{"title":"Property tax","text":"Set by your county and city. Use the current bill or the rate from the county tax office; taxes are often reassessed after a sale."},"ins":{"title":"Homeowners insurance","text":"Lenders require it. Get a quote for this home — premiums vary a lot by location, age and coverage."},"zip":{"title":"ZIP code (optional)","text":"Fills in county-based figures: the FHA and conforming loan limits, a property-tax estimate and your state's assistance programs. We match your ZIP to its county using the Census Bureau's 2020 ZIP Code Tabulation Areas, which closely approximate USPS ZIP codes. If a ZIP spans more than one county, pick yours from the list. The tax estimate is a county median from the Census American Community Survey (median taxes paid ÷ median home value). County-based figures may not match a specific property; confirm with your lender and county. Anything you type yourself overrides what the ZIP fills in.","link":{"label":"Census: ZIP Code Tabulation Areas","url":"https://www.census.gov/programs-surveys/geography/guidance/geo-areas/zctas.html"}},"dpaAmt":{"title":"Assistance amount","text":"{{dpaCalc}}"},"dpaArea":{"title":"City / county","text":"Local programs run by your city or county. Pick yours to add them to the list; leave it on \"Elsewhere in the state\" to see only statewide and nationwide programs. Entering a ZIP code above picks this for you."},"dpaProg":{"title":"Program","text":"Pick an assistance program to fill in its amount, type, forgiveness and repayment terms from the program's published rules. Anything a program doesn't publish stays as you entered it. Choose \"Enter my own\" to type your own figures."},"dpaRate":{"title":"2nd loan rate","text":"The interest rate on an assistance loan you repay monthly. It's filled in when the program publishes it; otherwise ask the program or your lender (it's often at or a bit above your first-mortgage rate)."},"dpaTerm":{"title":"2nd loan term","text":"How many years you repay the assistance loan over. It's filled in when the program publishes it."},"dpaForgive":{"title":"Forgiven after","text":"How many years you must keep the home as your main residence before the loan is forgiven. Sell, refinance or move out sooner and you usually repay all or part of it."},"preLender":{"title":"Lender","text":"The lender that pre-approved you. After you pick an assistance program, this lists that program's participating lenders from the agency's own list; pick yours, or choose \"Other lender\" and type the name. Some agencies only offer a lender search on their site — the link takes you there."},"preType":{"title":"Loan type","text":"The loan type on your pre-approval. Choosing it switches the calculator to that loan type; the other types in the comparison keep using market rates."},"preProg":{"title":"Assistance program","text":"The assistance program your lender has you approved or reserved for. The list matches the state and city you picked under Down payment assistance, and choosing one here selects it there too. Use \"Another program\" for assistance that isn't listed."},"preDpa":{"title":"Assistance approved","text":"The assistance amount on your approval. Until you type it, this shows the program's published amount for this price; once you type it, your figure is used even if the price changes."},"preAmt":{"title":"Approved up to","text":"The most your pre-approval allows. Check whether your letter gives a maximum purchase price or a maximum loan amount and pick the matching option; you'll get a warning if a home goes over it."},"preCC":{"title":"Closing costs","text":"\"Total Closing Costs\" from section J on page 2 of your Loan Estimate. It replaces the itemized estimate. Section J already includes your points and subtracts lender credits; the calculator counts the points only once, so don't enter credits again under Seller / lender credits. If it includes an FHA upfront MIP or VA funding fee you're rolling into the loan, take that out — the calculator adds those separately.","link":{"label":"CFPB: Loan Estimate explained","url":"https://www.consumerfinance.gov/owning-a-home/loan-estimate/"}},"preRate":{"title":"Rate","text":"After you pick an assistance program, this fills in the rate the agency currently posts for that program and loan type, when it publishes one. Your lender's quote can differ — type the rate from page 1 of your Loan Estimate or your rate lock to use it instead. It replaces the market average for that loan type.","link":{"label":"CFPB: Loan Estimate explained","url":"https://www.consumerfinance.gov/owning-a-home/loan-estimate/"}},"prePoints":{"title":"Points","text":"Discount points from your Loan Estimate (page 2, section A, shown as a % of the loan). Their cost is added to your cash to close; your quoted rate already includes them, so the calculator doesn't lower the rate again.","link":{"label":"CFPB: Loan Estimate explained","url":"https://www.consumerfinance.gov/owning-a-home/loan-estimate/"}},"preapproval":{"title":"Lender pre-approval","text":"Pre-qualified is a quick estimate; pre-approved means the lender checked your income, credit and assets. Copy the rate and points from page 1 of your Loan Estimate — the quoted rate already includes the points, so the calculator won't lower it again — and Total Closing Costs from section J on page 2. The approved amount warns you if a home goes over it. These numbers replace the market estimates; turn this off to go back. They're saved only in this browser.","link":{"label":"CFPB: Loan Estimate explained","url":"https://www.consumerfinance.gov/owning-a-home/loan-estimate/"}},"firstTime":{"title":"First-time buyer","text":"Most programs count you as a first-time buyer if you haven't owned the home you live in at any point in the last 3 years — including a home you bought earlier and still own. You can usually still qualify if you're a single parent or displaced homemaker who only owned a home with a former spouse, or if your only home was a mobile home not on a permanent foundation. Some programs use a different window (12 or 24 months, or never owned) and many waive the rule for veterans or homes in targeted areas — see each program's notes and requirements. Leave this unchecked to see only programs open to repeat buyers.","link":{"label":"HUD: first-time homebuyer definition","url":"https://answers.hud.gov/FHA/s/article/How-does-HUD-define-a-first-time-homebuyer"}},"govEmp":{"title":"Government employee","text":"Some cities, counties and states have down payment help only for their own employees, and some regular programs give public workers more (a bigger grant or a waived requirement). Tick this if you work for a government, then pick which one: county or city, state, or federal. Programs that are only for a kind of employee you aren't move to “Doesn't work for you”; ones that give you more show it on the card and add it to the amount. Each program sets its own rules — some count public schools, courts or quasi-government agencies, some need a minimum time on the job — so confirm with the program. Teachers, first responders and military programs are listed separately on each card.","link":{"label":"HUD: buying a home and local help","url":"https://www.hud.gov/helping-americans/buying-a-home"}},"hoa":{"title":"HOA dues","text":"Monthly homeowners association fees, if the property has one. Lenders count them in your housing payment."},"mip":{"title":"FHA annual MIP","text":"FHA's monthly mortgage insurance. For this loan: {{fhaMip}} a year, {{fhaMipDur}}.","link":{"label":"CFPB: mortgage insurance","url":"https://www.consumerfinance.gov/ask-cfpb/what-is-mortgage-insurance-and-how-does-it-work-en-1953/"}},"pmi":{"title":"PMI","text":"Private mortgage insurance on conventional loans with under 20% down. Priced by credit score and down payment; it ends automatically at 78% loan-to-value, and you can usually ask to remove it at 80%.","link":{"label":"CFPB: mortgage insurance","url":"https://www.consumerfinance.gov/ask-cfpb/what-is-mortgage-insurance-and-how-does-it-work-en-1953/"}},"ltv":{"title":"Loan-to-value (LTV)","text":"Your loan divided by the home's value. A lower LTV means less risk for the lender and often better pricing and less mortgage insurance.","link":{"label":"CFPB: mortgage key terms","url":"https://www.consumerfinance.gov/language/cfpb-in-english/mortgages-key-terms/"}},"dti":{"title":"Debt-to-income (DTI)","text":"Front-end: housing payment ÷ gross monthly income. Back-end: housing plus other debts ÷ gross monthly income. Lenders use it to judge what you can afford.","link":{"label":"CFPB: debt-to-income","url":"https://www.consumerfinance.gov/ask-cfpb/what-is-a-debt-to-income-ratio-en-1791/"}},"cash":{"title":"Cash to close","text":"What you bring to closing day, beyond anything you've already paid.\n\nAdded together:\n• Down payment\n• Closing costs: lender fees, appraisal, title, recording, prepaid interest, homeowners insurance and escrow\n• Discount points or a temporary buydown, if you chose one\n• FHA upfront MIP or the VA funding fee, only when paid in cash instead of added to the loan\n\nThen taken off:\n• Costs the seller agreed to pay for you\n• Seller or lender credits\n• Down payment assistance, which covers the down payment first and then closing costs\n\nClosing costs never include the down payment. Earnest money you've already paid counts toward this total. Moving costs and any savings a lender wants you to keep afterward (reserves) aren't included. The Cash to close card shows each line with your numbers.","link":{"label":"CFPB home loan toolkit","url":"https://files.consumerfinance.gov/f/documents/cfpb_your-home-loan-toolkit_print_2026-08.pdf"}},"compare":{"title":"Compare loan types","text":"Runs the same home through FHA, VA and conventional rules side by side. Green marks the lowest in each row. VA loans require military service eligibility."},"party":{"title":"Buyer & seller costs","text":"Who pays which closing costs. Customs vary by state and everything is negotiable; buyer costs the seller pays count toward the seller-concession cap."},"clearAll":{"title":"Clear all","text":"Erases everything you’ve entered on this page — price, ZIP code, rates, income, down payment, assistance program, pre-approval details and closing-cost items — and puts every field back to its starting value. It also deletes the inputs saved in this browser, so they won’t come back when you reload. It can’t be undone."},"quotes":{"title":"Compare lender quotes","text":"Line up the quotes you got from different lenders, however they sent them: a Loan Estimate, a scenario sheet with options side by side, a rate sheet, a fee worksheet, an email or a quick text like “6.5 no pts, fees 1,495”. Add a PDF, a screenshot or photo, or paste the text. Several options in one message become separate quotes. A pre-approval letter fills in “Approved up to” under Lender pre-approval instead, since it has no rate. After it's read, check each box against the original and fix anything that's wrong; orange boxes couldn't be read, and small notes show what was added up or what a payment includes. Points below zero are a lender credit. Screenshots, photos and scans are read with text recognition, which can misread a digit, so check those numbers closely. Green marks the best figure in each row. “Interest + lender fees, first 5 years” is our estimate of what each loan costs you over 5 years: the interest you'd pay plus the lender's fees and points, minus credits. It leaves out title, taxes, insurance and escrow, which don't depend on the lender. “Use this quote” copies its rate, points, loan type, lender and closing costs into Lender pre-approval so the rest of the calculator uses them. Compare quotes from the same day if you can, since rates change daily.","link":{"label":"CFPB: understanding your Loan Estimate","url":"https://www.consumerfinance.gov/owning-a-home/loan-estimate/"}},"quotesPrivacy":{"title":"How you can check","text":"Your files are opened by code running in your own browser, served by this site itself: pdf.js, Mozilla's open-source PDF reader, and Tesseract, an open-source text-recognition engine for screenshots, photos and scans. The site is only static files. It has no upload form and no server code that could receive anything, and its Content-Security-Policy tells your browser to block any connection to another site. To see this yourself, open your browser's developer tools (F12, or right-click and choose Inspect), go to the Network tab, then add a Loan Estimate or screenshot. The first time, you'll see the readers load from this site; your file is never sent. Quotes stay only in this page's memory and aren't saved in your browser, so reloading clears them. Only the numbers are kept; names, addresses and loan numbers on the form aren't. If you press “Use this quote”, its rate, points, lender name and closing costs go into Lender pre-approval, which is saved in this browser like anything else you type and cleared after 48 hours.","link":{"label":"Site source code (GitHub)","url":"https://github.com/stevedamaske/home-calculator-site"}},"dpaOpt":{"title":"Assistance size","text":"Some programs let you choose how much assistance to take. For ones with set sizes, such as 3%, 4% or 5% of the loan, a bigger amount usually comes with a higher mortgage rate, so the smallest size is picked to start; when the agency posts a rate for the size you pick, the calculator uses it, otherwise it shows an estimate. For programs that give up to a set amount, the full amount is picked to start and you can take less. Your lender confirms what you can get."}}};
  let HELP = HELP_FALLBACK, LAST = null, helpOpen = null;
  const HELP_BY_INPUT = { price:'price', appraisal:'appraisal', rateFha:'rate', rateVa:'rate', rateConv:'rate', term:'term', credit:'credit',
    units:'units', zip:'zip', zipCounty:'zip', fhaLimit:'fhaLimit', confLimit:'confLimit', financeUf:'financeUf', vaUse:'vaUse', vaExempt:'vaExempt', firstTime:'firstTime', preOn:'preapproval', dpaArea:'dpaArea', dpaProg:'dpaProg', dpaOpt:'dpaOpt', dpaRate:'dpaRate', dpaTerm:'dpaTerm', dpaForgive:'dpaForgive', preLender:'preLender', preType:'preType', preProg:'preProg', preDpa:'preDpa', preAmt:'preAmt', preAmtKind:'preAmt', preCC:'preCC', preRate:'preRate', prePoints:'prePoints',  income:'income', hhSize:'hhSize', debts:'debts',
    points:'points', ptsPer:'ptsPer', tbType:'tbType', downAmt:'downAmt', dpaState:'dpaState', dpaAmt:'dpaAmt', dpaType:'dpaType', credits:'credits',
    payoff:'payoff', taxPct:'tax', taxAmt:'tax', ins:'ins', hoa:'hoa', mipMode:'mip', pmiMode:'pmi' };
  const HELP_BY_HEADING = { 'Compare lender quotes':'quotes', 'Closing costs':'closing', 'Compare loan types':'compare', 'Cash to close':'cash', 'Buyer & seller costs':'party', 'Debt-to-income':'dti' };
  function infoBtn(key, label){
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'helpi'; b.dataset.help = key; b.textContent = 'i';
    b.setAttribute('aria-label', 'What is ' + label + '?'); b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', 'helpPop');
    return b;
  }
  function addHelpButtons(){
    Object.entries(HELP_BY_INPUT).forEach(([id, key]) => {
      const el = $(id); if (!el) return;
      const lab = el.closest('label'); if (!lab || lab.querySelector('.helpi')) return;
      const span = lab.querySelector(':scope > span') || (id==='financeUf' ? $('financeUfLbl') : null);
      const name = (span ? span.firstChild.textContent : lab.textContent).trim();
      const b = infoBtn(key, name);
      if (span && span.parentNode === lab && id !== 'financeUf') span.insertBefore(b, span.firstChild.nextSibling);
      else if (span) span.after(b); else lab.appendChild(b);
    });
    document.querySelectorAll('.card > h2').forEach(h => {
      const key = HELP_BY_HEADING[h.firstChild && h.firstChild.textContent.trim()];
      if (key && !h.querySelector('.helpi')) h.firstChild.after(infoBtn(key, h.firstChild.textContent.trim().toLowerCase()));
    });
    const ge = $('govEmpLbl') && $('govEmpLbl').querySelector('span');
    if (ge && !ge.querySelector('.helpi')) ge.firstChild.after(infoBtn('govEmp', 'government employee'));
    const cb = $('clearBtn');
    if (cb && !cb.parentNode.querySelector('.helpi')) cb.after(infoBtn('clearAll', 'clear all'));
    const qh = $('qPrivHow'); if (qh && !qh.querySelector('.helpi')) qh.appendChild(infoBtn('quotesPrivacy', 'how you can check'));
    const cl = $('outCashLbl'); if (cl && !cl.querySelector('.helpi')) cl.appendChild(infoBtn('cash', 'cash needed at closing'));
    const ltv = $('kLtv') && $('kLtv').nextElementSibling;
    if (ltv && !ltv.querySelector('.helpi')) ltv.appendChild(infoBtn('ltv', 'loan-to-value'));
  }
  // Plain-English explanation of how the assistance amount was filled in from the chosen program (help bubble).
  function dpaCalcText(){
    let p = dpaSel;
    if (!p) return num($('dpaAmt')) > 0
      ? 'You typed this amount yourself, so it isn’t tied to a program. Pick a program above to have it filled in and kept up to date as your numbers change.'
      : 'Pick a program above and this fills in automatically from the program’s terms and your numbers. You can also type your own amount.';
    p = forLoan(p);
    const price = num($('price')), down = num($('downAmt'));
    const a = p.amount || {}, onLoan = a.of === 'loan', base = onLoan ? Math.max(0, price - down) : price;
    const parts = [`Filled in from ${p.name} (${p.agency}): ${p.amountText}.`];
    const raw = progAmount(p);
    if (raw == null){
      parts.push('The program doesn’t publish a set amount, so nothing was filled in. Enter the amount the program quotes you.');
    } else {
      let how = '';
      if (a.pct != null){
        const pv = base * a.pct / 100;
        how = `${a.pct}% of your ${onLoan ? 'loan amount' : 'purchase price'} (${fmt0(base)}) is ${fmt0(pv)}`;
        if (a.max != null && pv > a.max) how += `, capped at the program maximum of ${fmt0(a.max)}`;
      } else how = `The program amount is ${fmt0(a.max)}`;
      parts.push(how + '.');
      const shown = num($('dpaAmt'));
      if ((p._base || p)._capped && shown < raw - 0.5) parts.push(`It’s trimmed to ${fmt0(shown)}, what you still need for your down payment and closing costs; assistance can’t pay you cash back.`);
    }
    const type = { grant: 'It’s a grant you never repay.',
      forgivable: `It’s a second loan that’s forgiven${p.forgiveYears ? ` after ${p.forgiveYears} years` : ' over time'} if you keep the home; sell or refinance sooner and some or all of it is usually due.`,
      deferred: 'It’s a second loan with no monthly payment, due when you sell, refinance or pay off the mortgage.',
      repay: `It’s a second loan you repay monthly${p.rate != null ? ` at ${p.rate}%` : ''}${p.termYears ? ` over ${p.termYears} years` : ''}.` }[p.type];
    if (type) parts.push(type);
    parts.push('Type a different amount to override it; confirm the final figure with the program.');
    return parts.join(' ');
  }
  function helpTokens(){
    const P = CFG.program, R = LAST && LAST.R;
    const p2 = v => (v*100).toFixed(2).replace(/\.?0+$/,'') + '%';
    const capText = (() => {
      const t = loanType, price = num($('price'));
      if (t==='va') return `VA allows up to 4% (${fmt0(price*0.04)}); normal closing costs and discount points don't count toward it.`;
      if (t==='conv'){ const l = R ? R.ltv : 0.95, c = l > 0.90 ? 0.03 : l > 0.75 ? 0.06 : 0.09; return `conventional allows ${p2(c)} at your down payment (${fmt0(price*c)}).`; }
      return `FHA allows up to 6% (${fmt0(price*0.06)}).`;
    })();
    const fha = LAST && loanType==='fha' ? LAST.R : (LAST ? compute('fha', LAST.S) : null);
    return {
      confLimit: fmt0(P.conv.conformingLimit), confYear: String(P.conv.conformingLimitYear), ufmip: p2(P.fha.ufmip),
      vaFirst: p2(P.va.fee.first[0]), vaSub: p2(P.va.fee.subsequent[0]),
      fhaMip: fha ? p2(fha.miRate) : '—', fhaMipDur: fha ? (fha.miLife ? 'for the life of the loan (under 10% down)' : `dropping off after ${P.fha.mipYearsIfDown10} years (10%+ down)`) : '',
      capText, dpaCalc: dpaCalcText(),
    };
  }
  function openHelp(btn){
    const item = (HELP.items || {})[btn.dataset.help] || (HELP_FALLBACK.items || {})[btn.dataset.help]; if (!item) return;   // a newer key may be in the code before help.json has it
    const tok = helpTokens();
    const fill = t => String(t).replace(/\{\{(\w+)\}\}/g, (m, k) => tok[k] != null ? tok[k] : m);
    $('helpTitle').textContent = item.title;
    $('helpText').textContent = fill(item.text);
    const a = $('helpLink');
    const link = btn.dataset.help === 'dpaAmt' && dpaSel && dpaSel.url ? { url: dpaSel.url, label: 'Program page' } : item.link;
    if (link && link.url){ a.href = link.url; a.textContent = (link.label || 'Learn more') + ' ↗'; a.classList.remove('hide'); }
    else a.classList.add('hide');
    const pop = $('helpPop'); pop.classList.remove('hide'); pop.scrollTop = 0;
    if (helpOpen && helpOpen !== btn) helpOpen.setAttribute('aria-expanded', 'false');
    helpOpen = btn; btn.setAttribute('aria-expanded', 'true');
    placeHelp();
  }
  // ---- device / orientation awareness ----
  // Touch = no hover + coarse pointer (phones, tablets), with a UA fallback for older browsers and iPadOS posing as a Mac.
  const mqTouch = matchMedia('(hover: none) and (pointer: coarse)'), mqLand = matchMedia('(orientation: landscape)');
  const isTouch = () => mqTouch.matches || (navigator.userAgentData && navigator.userAgentData.mobile) ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function setDeviceClasses(){
    const root = document.documentElement;
    root.classList.toggle('touch', !!isTouch());
    root.classList.toggle('landscape', mqLand.matches);
  }
  function placeHelp(){
    if (!helpOpen) return;
    const pop = $('helpPop');
    // the button can vanish after a re-layout (e.g. its section hides) — close instead of pointing at nothing
    if (!helpOpen.isConnected || !helpOpen.offsetParent){ closeHelp(false); return; }
    if (document.documentElement.classList.contains('touch')){
      pop.classList.add('sheet'); pop.style.left = pop.style.top = '';
      return;
    }
    pop.classList.remove('sheet');
    const vv = window.visualViewport, vh = vv ? vv.height : window.innerHeight;
    const r = helpOpen.getBoundingClientRect(), w = pop.offsetWidth, vw = document.documentElement.clientWidth;
    const left = Math.max(8, Math.min(r.left + window.scrollX - 14, window.scrollX + vw - w - 8));
    let top = r.bottom + window.scrollY + 8;
    if (r.bottom + pop.offsetHeight + 16 > vh && r.top > pop.offsetHeight + 16) top = r.top + window.scrollY - pop.offsetHeight - 8;
    pop.style.left = left + 'px'; pop.style.top = top + 'px';
  }
  // Rotation fires resize before the new layout settles, so re-place now, on the next two frames, and once more after it settles.
  let placeT = 0;
  function onViewportChange(){
    setDeviceClasses();
    if (!helpOpen) return;
    placeHelp();
    requestAnimationFrame(() => requestAnimationFrame(placeHelp));
    clearTimeout(placeT); placeT = setTimeout(placeHelp, 350);
  }
  setDeviceClasses();
  window.addEventListener('resize', onViewportChange);
  window.addEventListener('orientationchange', onViewportChange);
  if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', onViewportChange);
  if (window.visualViewport) visualViewport.addEventListener('resize', onViewportChange);
  // "See more" bumper (two-column view): once typing stops, if the rest of the results is still below the window,
  // a button under the results column scrolls the page so the next card that isn't fully in view comes to the top.
  const mqWide = matchMedia('(min-width: 881px)');
  let bumpT = 0;
  const bumpCard = () => [...$('results').querySelectorAll(':scope > .card')].filter(c => c.offsetParent).slice(1).find(c => c.getBoundingClientRect().bottom > innerHeight - 20);
  const footerShown = () => document.querySelector('footer').getBoundingClientRect().top < innerHeight;
  function bumpHide(){ clearTimeout(bumpT); $('bumper').classList.remove('show'); }
  function bumpCheck(){
    const r = $('results'), c = bumpCard();
    const ok = mqWide.matches && !r.classList.contains('noprice') && !!c && !footerShown();
    if (ok){ const b = r.getBoundingClientRect(); $('bumper').style.left = Math.round(b.left + b.width / 2) + 'px'; }
    $('bumper').classList.toggle('show', ok);
  }
  function bumpArm(){ bumpHide(); bumpT = setTimeout(bumpCheck, 2500); }
  ['input', 'change'].forEach(ev => document.addEventListener(ev, e => { if (!$('results').contains(e.target)) bumpArm(); }, true));
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.typeseg, .seg, .perseg')) bumpArm(); }, true);
  window.addEventListener('scroll', () => {
    if (!$('bumper').classList.contains('show')) return;
    const c = bumpCard();
    if (footerShown() || !c) bumpHide();   // everything is in view, or the footer is showing
  }, { passive: true });
  if (mqWide.addEventListener) mqWide.addEventListener('change', bumpHide);
  window.addEventListener('resize', bumpHide);
  bumpArm();   // saved inputs restored on load count as a pause too
  $('bumper').addEventListener('click', () => {
    const r = $('results'), c = bumpCard(); bumpHide();
    if (!c) return;
    // The column moves with the page until its bottom is in view (see stickResults), so scroll just far enough
    // to bring this card to the top, or until the column's bottom shows — whichever comes first.
    const need = c.getBoundingClientRect().top - 16, room = r.getBoundingClientRect().bottom - (innerHeight - 16);
    const by = Math.min(need, Math.max(room, 0));
    if (by > 0) window.scrollBy({ top: by, behavior: 'smooth' });
  });
  // Two-column view: a results column taller than the window scrolls with the page until its bottom is in view, then stays put;
  // scrolling back up, it moves down with the page until its top is in view. Every card can be reached without going to the end of the page.
  let stickTop = 16, stickY = scrollY;
  function stickResults(){
    const r = $('results'), y = scrollY, d = y - stickY; stickY = y;
    if (!mqWide.matches){ r.style.top = ''; stickTop = 16; return; }
    const min = Math.min(16, innerHeight - r.offsetHeight - 16);
    stickTop = Math.max(min, Math.min(16, stickTop - d));
    r.style.top = Math.round(stickTop) + 'px';
  }
  window.addEventListener('scroll', stickResults, { passive: true });
  window.addEventListener('resize', stickResults);
  if (window.ResizeObserver) new ResizeObserver(() => stickResults()).observe($('results'));   // cards open, close or change height
  [mqTouch, mqLand].forEach(m => m.addEventListener ? m.addEventListener('change', onViewportChange) : m.addListener(onViewportChange));
  function closeHelp(focusBack){
    $('helpPop').classList.add('hide');
    if (helpOpen){ helpOpen.setAttribute('aria-expanded', 'false'); if (focusBack) helpOpen.focus(); }
    helpOpen = null;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.helpi');
    if (b){ e.preventDefault(); e.stopPropagation(); if (helpOpen === b) closeHelp(false); else openHelp(b); return; }
    if (helpOpen && !e.target.closest('#helpPop')) closeHelp(false);
  }, true);
  $('helpPop').querySelector('.px').addEventListener('click', () => closeHelp(true));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && helpOpen) closeHelp(true); });

  // ---------- read shared inputs ----------
  function readInputs(){
    const CCI = ccInfo();
    const price = num($('price'));
    const appr = $('appraisal').value.trim()==='' ? price : num($('appraisal'));
    return {
      price, apprEntered: $('appraisal').value.trim()!=='', value: Math.min(price, appr || price),
      rates: { fha:num($('rateFha'))/100, va:num($('rateVa'))/100, conv:num($('rateConv'))/100 },
      convMinRate: rateCustom.conv ? null : startRate('conv', true).rate/100,   // conventional at its minimum down payment (comparison panel)
      years: +$('term').value, credit: +$('credit').value, units: unitsN(),
      fhaLimit: num($('fhaLimit')), confLimit: num($('confLimit')),
      finUf: $('financeUf').checked, vaUse: $('vaUse').value, vaExempt: $('vaExempt').checked,
      down: Math.min(num($('downAmt')), price),
      dpa: num($('dpaAmt')), dpaType: $('dpaType').value, dpaRate: num($('dpaRate'))/100,
      dpaTerm: num($('dpaTerm')), dpaForgive: num($('dpaForgive')),
      cc: CCI.cc,
      credits: num($('credits')) + CCI.concession,
      manualCredits: num($('credits')), concession: CCI.concession,
      taxYr: segState.taxMode==='pct' ? price*num($('taxPct'))/100 : num($('taxAmt')),
      insYr: insAnnual(), hoa: num($('hoa')),
      mipOverride: $('mipMode').value==='manual' ? num($('mipManual'))/100 : null,
      pmiOverride: $('pmiMode').value==='manual' ? num($('pmiManual'))/100 : null,
      income: segState.incomePer==='yr' ? num($('income'))/12 : num($('income')), debts: num($('debts')),
      dpaProg: dpaSel,
      points: Math.max(0, num($('points'))), ptsPer: Math.max(0, num($('ptsPer'))), ptsPayer: $('ptsPayer').value,
      tbType: $('tbType').value, tbPayer: $('tbPayer').value,
      pre: preInfo(),
    };
  }

  // ---------- engine ----------
  function compute(type, S, opts={}){
    const { price, value, years, credit } = S;
    const n = years*12;
    const noteRate = opts.atMin && type==='conv' && S.convMinRate ? S.convMinRate : S.rates[type];
    const preR = !!(S.pre && S.pre.type===type && S.pre.rate > 0);   // a Loan Estimate rate already includes its points
    const rate = preR ? noteRate : Math.max(0, noteRate - S.points*S.ptsPer/100);
    const gap = Math.max(0, price - value);  // appraisal shortfall, always cash

    // minimum down
    let minPct = 0, eligible = true, minNote = '';
    if (type==='fha'){ minPct = credit>=580 ? 0.035 : 0.10; }
    if (type==='va'){ minPct = 0; }
    let hb = null;   // high-balance conforming rule, when it sets the minimum
    if (type==='conv'){
      minPct = S.units>1 ? 0.05 : 0.03; if (credit < 620) eligible = false;
      // Loans above the baseline limit (but within a high-cost county's limit) are "high-balance":
      // Fannie Mae caps them at 95% LTV for 1 unit, 85% for 2 units, 75% for 3–4 units.
      const base = confBase(S.units), hbMax = [0.95, 0.85, 0.75, 0.75][S.units-1];
      if (S.confLimit > base && value*(1-minPct) > base){
        const hbDown = value*(1-hbMax), toBase = value - base;
        if (hbDown < toBase){ minPct = Math.max(minPct, 1-hbMax); hb = { base, hbMax }; }
        else { minPct = toBase/value; hb = { base, hbMax, toBase:true }; }
      }
    }
    const minDown = gap + value*minPct;
    let down = S.down;
    let bumped = false;
    if (opts.atMin){ down = minDown; }
    else if (opts.bumpToMin && down < minDown){ down = minDown; bumped = true; }

    const baseLoan = Math.max(0, price - down);
    const ltv = value>0 ? baseLoan/value : 0;
    const downFrac = 1 - ltv;

    // upfront fee
    let ufRate = 0, ufName = '';
    if (type==='fha'){ ufRate = CFG.program.fha.ufmip; ufName = `Upfront MIP (${(ufRate*100).toFixed(2).replace(/0$/,'')}%)`; }
    if (type==='va'){ ufRate = vaFee(downFrac, S.vaUse, S.vaExempt); ufName = `VA funding fee (${(ufRate*100).toFixed(2).replace(/0$/,'')}%)`; }
    const uf = baseLoan * ufRate;
    const finUf = type!=='conv' && S.finUf;
    const totalLoan = baseLoan + (finUf ? uf : 0);
    const share = totalLoan>0 ? baseLoan/totalLoan : 1;

    // mortgage insurance
    let miRate = 0, miName = '', miLife = false, miMonthsFixed = 0;
    if (type==='fha'){
      miRate = S.mipOverride!=null ? S.mipOverride : fhaMip(baseLoan, ltv, years);
      miName = 'Mortgage insurance (MIP)';
      miLife = ltv > 0.90; miMonthsFixed = miLife ? n : Math.min(CFG.program.fha.mipYearsIfDown10*12, n);
    }
    if (type==='conv'){
      miRate = ltv > 0.80 ? (S.pmiOverride!=null ? S.pmiOverride : pmiRate(ltv, credit)) : 0;
      miName = 'Private mortgage insurance (PMI)';
    }

    const pi = pmt(totalLoan, rate, n);
    const r = rate/12;
    // rate buydowns
    const pointsCost = totalLoan * S.points / 100;
    const piNoPts = pmt(totalLoan, noteRate, n);
    const ptsSave = Math.max(0, piNoPts - pi);
    const breakeven = ptsSave > 0.005 ? pointsCost / ptsSave : 0;
    const tbSteps = ({ '1-0':[1], '2-1':[2,1], '3-2-1':[3,2,1] })[S.tbType] || [];
    const tbPays = tbSteps.map(d => pmt(totalLoan, Math.max(0, rate - d/100), n));
    const tempCost = tbPays.reduce((t, p2) => t + (pi - p2) * 12, 0);
    const sellerPts = S.ptsPayer==='seller' ? pointsCost : 0, sellerTb = S.tbPayer==='seller' ? tempCost : 0;
    // A Loan Estimate's section J (typed into pre-approval Closing costs) already includes the points, so count them once
    const ccBase = preSet.cc && preSet.points ? Math.max(0, S.cc - pointsCost) : S.cc;
    const ccAll = ccBase + pointsCost + tempCost;
    const creditsAll = S.credits + sellerPts + sellerTb;
    // VA doesn't count seller-paid discount points toward its 4% concession cap
    const capCredits = type==='va' ? creditsAll - sellerPts : creditsAll;

    // schedule
    let bal = totalLoan, totInt=0, totMi=0, int5=0, mi5=0, pmiEnd = 0, pmiOn = type==='conv' && miRate>0;
    const yearsRows = [];
    let mi1 = 0;
    for (let y=1; y<=years; y++){
      let yi=0, yp=0, ym=0; const startBal = bal;
      const monthMi = [];
      for (let m=0; m<12; m++){
        const month = (y-1)*12 + m + 1;
        const intr = bal*r, prin = Math.min(bal, pi - intr);
        yi += intr; yp += prin; bal = Math.max(0, bal - prin);
        if (month <= 60) int5 += intr;
        let mi = 0;
        if (type==='conv' && pmiOn){
          mi = baseLoan*miRate/12;
          if (bal <= 0.78*value){ pmiOn = false; pmiEnd = month; }
        }
        monthMi.push(mi);
      }
      if (type==='fha'){
        const inYear = Math.max(0, Math.min(12, miMonthsFixed - (y-1)*12));
        const monthly = y===1 ? baseLoan*miRate/12 : ((startBal+bal)/2)*share*miRate/12;
        for (let m=0; m<12; m++) monthMi[m] = m < inYear ? monthly : 0;
      }
      monthMi.forEach((v,m) => { ym += v; if ((y-1)*12+m+1 <= 60) mi5 += v; });
      if (y===1) mi1 = monthMi[0];
      totInt += yi; totMi += ym;
      yearsRows.push({ y, yi, yp, ym, bal });
    }
    if (type==='fha' && !miLife) yearsRows.forEach(o => o.miEnd = o.y*12 === miMonthsFixed);
    if (type==='conv' && pmiEnd) yearsRows.forEach(o => o.miEnd = o.y === Math.ceil(pmiEnd/12));

    // assistance eligibility by loan type
    let dpaAmt = S.dpa, dpaBlocked = false;
    if (S.dpaProg && S.dpaProg.loanTypes && !S.dpaProg.loanTypes.includes(type)){ dpaAmt = 0; dpaBlocked = true; }
    // comparing loan types: use this type's own assistance amount when the program pays a different one
    else if (S.dpaProg && S.dpaProg.byLoan && type !== loanType && !(S.pre && S.pre.dpa > 0)){
      const own = progAmount(S.dpaProg, type);
      if (own != null && own !== progAmount(S.dpaProg)) dpaAmt = S.dpaProg._capped ? Math.min(dpaAmt, own) : own;
    }
    // closing
    const ccNet = Math.max(0, ccAll - creditsAll);
    const creditsWasted = Math.max(0, creditsAll - ccAll);
    const dpaToDown = Math.min(dpaAmt, down);
    const dpaToCc = Math.min(dpaAmt - dpaToDown, ccNet);
    const dpaExcess = Math.max(0, dpaAmt - dpaToDown - dpaToCc);
    const dpaUsed = dpaToDown + dpaToCc;
    const dpaMonths = Math.round(S.dpaTerm*12);
    const dpaPay = S.dpaType==='repay' ? pmt(dpaUsed, S.dpaRate, dpaMonths) : 0;
    const isLien = S.dpaType!=='grant';
    const cltv = value>0 ? (totalLoan + (isLien?dpaUsed:0))/value : 0;

    const tax = S.taxYr/12, ins = S.insYr/12, hoa = S.hoa;
    const monthly = pi + mi1 + tax + ins + hoa + dpaPay;
    const yourDown = down - dpaToDown, yourCc = ccNet - dpaToCc, ufCash = finUf ? 0 : uf;
    const cash = yourDown + yourCc + ufCash;

    // concessions cap
    let capPct = 0.06;
    if (type==='va') capPct = 0.04;
    if (type==='conv') capPct = ltv > 0.90 ? 0.03 : ltv > 0.75 ? 0.06 : 0.09;

    // alerts
    const A = [];
    if (!eligible) A.push(['bad', 'Conventional loans generally require a 620+ credit score.']);
    if (dpaBlocked) A.push(['bad', `${S.dpaProg.name} can't be used with ${TYPES[type]} loans, so it's left out of this estimate.`]);
    if (S.dpaProg && !dpaBlocked && forLoan(S.dpaProg, type).minCredit && credit < forLoan(S.dpaProg, type).minCredit) A.push(['warn', `${S.dpaProg.name} requires a ${forLoan(S.dpaProg, type).minCredit}+ credit score.`]);
    if (S.dpaProg && !dpaBlocked && !S.dpaProg.verified) A.push([S.dpaProg.reviewed ? 'info' : 'warn', `${S.dpaProg.name}: ${S.dpaProg.reviewed ? 'figures from current state guides' : 'amounts not yet verified'} — confirm with ${S.dpaProg.agency} before you count on it.`]);
    if (S.units>1) A.push(['info', `${S.units}-unit home: you must live in one unit. Lenders can count part of the expected rent (often 75%) toward your income, and some assistance programs only allow single-unit homes.`]);
    if (type==='fha' && credit < 580 && credit >= 500) A.push(['warn', 'With a 500–579 score FHA requires 10% down, and many lenders set their own floor at 580–620.']);
    if (type==='va' && credit < 620) A.push(['warn', 'VA has no minimum score, but most lenders want about 620. Some go lower.']);
    if (S.down + 0.5 < minDown){
      const need = type==='fha' ? `FHA needs at least ${pct(minPct,1)} down` : type==='conv' ? (hb ? (hb.toBase ? `To keep the loan at the ${fmt0(hb.base)} baseline you need at least ${pct(minPct,1)} down (a larger high-balance loan would need ${pct(1-hb.hbMax,0)} down)` : `A high-balance conventional loan (over the ${fmt0(hb.base)} baseline${S.units>1?` for ${S.units} units`:''}) needs at least ${pct(1-hb.hbMax,0)} down`) : `Conventional needs at least ${pct(minPct,1).replace('.0%','%')} down${S.units>1?` on a ${S.units}-unit home`:''}`) : 'VA can\'t lend more than the appraised value';
      A.push(['bad', `${need} — ${fmt0(minDown)}${gap>0?' (including the appraisal gap)':''}.`]);
    } else if (dpaToDown>0) {
      A.push(['good', `Assistance covers ${fmt0(dpaToDown)} of your ${fmt0(down)} down payment${yourDown<1?' — all of it':''}.`]);
    }
    if (type==='conv' && S.units===1 && baseLoan <= confBase(1) && downFrac >= 0.03 && downFrac < 0.05) A.push(['info', 'Under 5% down on conventional usually means a first-time-buyer program (HomeReady / Home Possible), which may have income limits.']);
    if (S.apprEntered && gap>0) A.push(['warn', `Appraisal is ${fmt0(gap)} under price. Loans are based on the lower value, so that gap comes out of your pocket (already counted in the down payment).`]);
    if (dpaExcess>=0.5) A.push(['warn', `${fmt0(dpaExcess)} of the assistance isn't needed — most programs won't give cash back at closing.`]);
    if (creditsWasted>0) A.push(['warn', `Credits exceed closing costs by ${fmt0(creditsWasted)}; credits can't be taken as cash.`]);
    if (capCredits > price*capPct){
      const msg = type==='va' ? `VA caps seller concessions at 4% (${fmt0(price*0.04)}). Seller-paid normal closing costs don't count toward that cap, so this may still work — ask your lender.`
        : type==='conv' ? `At ${pct(ltv,0)} LTV, conventional caps seller contributions at ${pct(capPct,0)} (${fmt0(price*capPct)}).`
        : `FHA caps seller concessions at 6% (${fmt0(price*0.06)}).`;
      A.push([type==='va'?'warn':'bad', msg]);
    }
    if (type==='fha' && S.fhaLimit>0 && baseLoan>S.fhaLimit) A.push(['bad', `Base loan ${fmt0(baseLoan)} exceeds your county FHA limit of ${fmt0(S.fhaLimit)}.`]);
    if (type==='conv' && S.down + 0.5 >= minDown && baseLoan > confBase(S.units) && !(S.confLimit>0 && baseLoan>S.confLimit)) A.push(['info', `High-balance conforming loan: it's over the ${fmt0(confBase(S.units))} baseline${S.units>1?` for ${S.units} units`:''} but within your county's limit. Maximum LTV is ${pct([0.95,0.85,0.75,0.75][S.units-1],0)}, and pricing is usually a bit higher.`]);
    if (type==='conv' && S.confLimit>0 && baseLoan>S.confLimit) A.push(['warn', `Loan ${fmt0(baseLoan)} is over the ${fmt0(S.confLimit)} conforming limit — that's a jumbo loan, which usually needs 10–20% down and a higher score.`]);
    if (isLien && dpaUsed>0) A.push(['info', `Combined LTV with the ${S.dpaType==='repay'?'repayable':S.dpaType} second: ${pct(cltv,1)}.` + (S.dpaType==='forgivable' ? ` Forgiven after ${S.dpaForgive} years if you stay.` : S.dpaType==='deferred' ? ` ${fmt0(dpaUsed)} comes due when you sell, refinance or pay off.` : '')]);
    if (S.points > 0 && preR) A.push(['info', `${S.points} point${S.points===1?'':'s'} (${fmt0(pointsCost)}) from your Loan Estimate — already reflected in your lender's quoted rate.`]);
    else if (S.points > 0) A.push(['info', `${S.points} point${S.points===1?'':'s'} (${fmt0(pointsCost)}${S.ptsPayer==='seller'?', seller-paid':''}) ${S.points===1?'takes':'take'} the rate from ${(noteRate*100).toFixed(3).replace(/0+$/,'').replace(/\.$/,'')}% to ${(rate*100).toFixed(3).replace(/0+$/,'').replace(/\.$/,'')}% and save ${fmt0(ptsSave)}/mo` + (S.ptsPayer==='seller' ? '.' : ` — break-even in ${Math.ceil(breakeven)} months (about ${(breakeven/12).toFixed(1)} years). Sell or refinance sooner and the points cost more than they save.`)]);
    if (tbSteps.length) A.push(['info', `${S.tbType} buydown: ${tbPays.map((p2,i) => `year ${i+1} ${fmt0(p2)}`).join(', ')}, then ${fmt0(pi)} principal & interest. It costs ${fmt0(tempCost)} upfront${S.tbPayer==='seller'?' (seller-paid, counts toward the concession cap)':''}. Lenders qualify you at the full rate.`]);
    if (type==='fha') A.push(['info', miLife ? 'With under 10% down, FHA MIP stays for the life of the loan — refinancing to conventional later is the usual way out.' : `With 10%+ down, FHA MIP drops off after ${CFG.program.fha.mipYearsIfDown10} years.`]);
    if (type==='va') A.push(['info', S.vaExempt ? 'No funding fee and no monthly mortgage insurance.' : `No monthly mortgage insurance. The one-time funding fee is ${pct(ufRate,2)}${downFrac<0.05?' — putting 5% down would lower it to '+pct(CFG.program.va.fee.first[1],2):downFrac<0.10?' — 10% down would lower it to '+pct(CFG.program.va.fee.first[2],2):''}.`]);
    if (type==='conv') A.push(['info', miRate===0 ? 'No PMI — you\'re putting 20% or more down.' : `PMI drops off automatically around year ${Math.ceil(pmiEnd/12)} (78% LTV). You can usually ask to remove it at 80%, or sooner with a new appraisal.`]);

    return { type, rate, years, n, price, value, down, bumped, minDown, baseLoan, ltv, uf, ufRate, ufName, finUf, totalLoan,
      miRate, miName, mi1, miLife, miMonthsFixed, pmiEnd, pi, tax, ins, hoa, dpaPay, monthly,
      cc:ccAll, baseCc:ccBase, credits:creditsAll, ccNet, noteRate, pointsCost, ptsSave, breakeven, tbSteps, tbPays, tempCost, sellerPts, sellerTb, dpaToDown, dpaToCc, dpaUsed, dpaMonths, cash, yourDown, cltv,
      totInt, totMi, int5, mi5, yearsRows, alerts:A, eligible, dpaBlocked };
  }

  // ---------- UI state ----------
  const segState = { ccMode:'itemize', taxMode:'pct', cmpMode:'mine', incomePer:'yr', insPer:'mo' };
  function wireSeg(id){
    $(id).querySelectorAll('button').forEach(b => b.addEventListener('click', () => { setSeg(id, b.dataset.v); syncVis(); calc(); }));
  }
  function setSeg(id, v){
    segState[id] = v;
    $(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.v===v));
  }
  wireSeg('ccMode'); wireSeg('taxMode'); wireSeg('cmpMode');
  // Income can be entered per year or per month; flipping converts the number already typed so DTI doesn't change.
  function setIncomePer(v, convert){
    if (convert && v !== segState.incomePer){
      const el = $('income'), n = num(el);
      if (n > 0){ el.value = String(Math.round(v==='yr' ? n*12 : n/12)); moneyFormat(el); }
    }
    setSeg('incomePer', v);
    $('incomeLbl').firstChild.textContent = v==='yr' ? 'Gross annual income' : 'Gross monthly income';
  }
  $('incomePer').querySelectorAll('button').forEach(b => b.addEventListener('click', e => { e.preventDefault(); setIncomePer(b.dataset.v, true); calc(); }));
  // Homeowners insurance can be entered per year or per month; flipping converts the number already typed.
  function insAnnual(){ return segState.insPer==='mo' ? num($('ins'))*12 : num($('ins')); }
  function setInsPer(v, convert){
    if (convert && v !== segState.insPer){
      const el = $('ins'), n = num(el);
      if (n > 0){ el.value = String(Math.round(v==='yr' ? n*12 : n/12)); moneyFormat(el); }
    }
    setSeg('insPer', v);
  }
  $('insPer').querySelectorAll('button').forEach(b => b.addEventListener('click', e => { e.preventDefault(); setInsPer(b.dataset.v, true); calc(); }));

  function setType(t, fromUser){
    if (fromUser && t!==loanType){
      if (Math.abs(num($('downPct')) - DEFAULT_DOWN[loanType]) < 0.001){
        $('downPct').value = DEFAULT_DOWN[t]; downDriver = 'pct';
      }
    }
    loanType = t;
    $('loanType').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v===t));
    syncVis();
  }
  $('loanType').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { setType(b.dataset.v, true); calc(); }));

  function syncVis(){
    $('preFields').classList.toggle('hide', !$('preOn').checked);
    $('govEmpSub').classList.toggle('hide', !$('govEmp').checked);
    $('ccPctWrap').classList.toggle('hide', segState.ccMode!=='pct');
    $('itemsWrap').classList.toggle('hide', segState.ccMode!=='itemize');
    $('ccHint').textContent = segState.ccMode==='itemize' ? 'Typical amounts, prefilled — edit any line, switch who pays, or add your own. Buyer costs the seller agrees to pay count as seller concessions. Excludes the FHA upfront MIP and VA funding fee (handled separately).' : 'Lender fees, title, prepaid taxes & insurance, escrow deposits. Excludes the FHA upfront MIP and VA funding fee (handled separately).';
    $('ccAmtWrap').classList.toggle('hide', segState.ccMode!=='amt');
    $('taxPctWrap').classList.toggle('hide', segState.taxMode!=='pct');
    $('taxAmtWrap').classList.toggle('hide', segState.taxMode!=='amt');
    ['fha','va','conv'].forEach(t => {
      document.querySelectorAll('.t-'+t).forEach(el => {
        const show = [...el.classList].some(c => c==='t-'+loanType);
        el.classList.toggle('hide', !show);
      });
      $('rf-'+t).classList.toggle('active', t===loanType);
    });
    $('financeUfLbl').textContent = loanType==='va' ? 'Roll funding fee into the loan' : 'Roll upfront MIP into the loan';
    $('mipManualWrap').classList.toggle('hide', loanType!=='fha' || $('mipMode').value!=='manual');
    $('pmiManualWrap').classList.toggle('hide', loanType!=='conv' || $('pmiMode').value!=='manual');
    $('dpaRepayRow').classList.toggle('hide', $('dpaType').value!=='repay');
    $('dpaForgiveRow').classList.toggle('hide', $('dpaType').value!=='forgivable');
    const credit = +$('credit').value;
    $('downHint').textContent = loanType==='fha'
      ? (credit>=580 ? 'FHA minimum is 3.5% with a 580+ score.' : 'FHA minimum is 10% with a 500–579 score.') + ' Assistance applied to the down payment counts toward it.'
      : loanType==='va' ? 'VA requires no down payment. Putting 5% or 10% down lowers the funding fee.'
      : unitsN()>1 ? 'Conventional minimum is 5% on a 2–4 unit home you live in. 20% down avoids PMI.' : 'Conventional minimum is 3% (first-time-buyer programs) or 5%. 20% down avoids PMI.';
  }

  // linked down payment
  let downDriver = 'pct';
  $('downAmt').addEventListener('input', () => { downDriver='amt'; });
  $('downPct').addEventListener('input', () => { downDriver='pct'; });
  function syncDown(){
    const price = num($('price'));
    if (downDriver==='pct') $('downAmt').value = Math.round(price * num($('downPct'))/100).toLocaleString('en-US');
    else $('downPct').value = price>0 ? (num($('downAmt'))/price*100).toFixed(2).replace(/\.?0+$/,'') : '0';
  }

  let lastSummary = '';

  // ---------- render ----------
  // ---------- optional ZIP code: fills county-based fields from geo.json ----------
  // geo.json matches Census ZIP areas (ZCTAs) to counties by land area and holds each county's loan limits and a
  // property-tax estimate. Only fields still at their default (or at the value the ZIP filled in) are changed, so
  // anything the user typed wins. Clearing the ZIP puts ZIP-filled fields back to their defaults.
  let GEO = null, geoState = 'idle', zipFill = {}, zipBlock = {}, zipSel = '', zipLast = '', zipWarnOpen = false;
  // orange (!) under the ZIP field: explains when the county data disagrees with itself or is ambiguous
  function renderZipWarn(warns){
    const box = $('zipWarn'), k = warns.join('|');
    if (box.dataset.k === k) return;
    box.dataset.k = k;
    if (!warns.length){ box.innerHTML = ''; return; }
    box.innerHTML = `<button type="button" class="warnbtn" aria-expanded="${zipWarnOpen}" aria-controls="zipWarnList"><span class="warni" aria-hidden="true">!</span>${warns.length > 1 ? warns.length + ' possible mismatches' : 'Possible mismatch'} — why?</button>`
      + `<div id="zipWarnList" class="alert warn${zipWarnOpen ? '' : ' hide'}">${warns.map(w => `<p>${esc(w)}</p>`).join('')}</div>`;
    const b = box.querySelector('button');
    b.onclick = () => { zipWarnOpen = !zipWarnOpen; b.setAttribute('aria-expanded', String(zipWarnOpen)); $('zipWarnList').classList.toggle('hide', !zipWarnOpen); };
  }
  function loadGeo(){
    if (geoState !== 'idle') return;
    geoState = 'loading';
    fetch('geo.json', { cache:'no-cache' })
      .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(j => { if (!j || !j.zips || !j.counties) throw new Error('bad'); GEO = j; geoState = 'ready'; calc(); })
      .catch(() => { geoState = 'failed'; calc(); });
  }
  const zipVal = () => String($('zip').value || '').replace(/\D/g, '').slice(0, 5);
  function zipCounties(z){
    const v = GEO && GEO.zips[z]; if (!v) return [];
    return (typeof v === 'string' ? [[v, 100]] : v).filter(x => GEO.counties[x[0]]);
  }
  // a field is free for the ZIP to fill while it still shows its default
  const ZIP_FREE = {
    fhaLimit: cur => cur === '',
    confLimit: () => !confCustom,
    taxPct: cur => cur === String(DEFAULTS.taxPct),
    dpaState: cur => cur === '',
    dpaArea: cur => cur === '',
  };
  function zipSet(id, val){
    const el = $(id), cur = el.value;
    if (zipBlock[id]) return false;
    if (!(ZIP_FREE[id](cur) || cur === zipFill[id])){ zipBlock[id] = true; delete zipFill[id]; return false; }
    zipFill[id] = val;
    if (cur === val) return false;
    el.value = val; return true;
  }
  function zipRevert(only){
    Object.keys(zipFill).forEach(id => {
      if (only && !only.includes(id)) return;
      const el = $(id), v = zipFill[id]; delete zipFill[id];
      if (el.value !== v) return;
      if (id === 'confLimit'){ confCustom = false; applyMarket(); }
      else if (id === 'dpaState'){ el.value = ''; populateAreas(); }
      else el.value = id === 'taxPct' ? DEFAULTS.taxPct : '';
    });
  }
  function applyZip(){
    const z = zipVal(), hint = $('zipHint'), wrap = $('zipCountyWrap');
    if (z !== zipLast){ zipLast = z; zipBlock = { confLimit: zipBlock.confLimit && !!z }; }
    if (!z || z.length < 5 || geoState !== 'ready') renderZipWarn([]);
    if (!z){ zipRevert(); zipSel = ''; wrap.classList.add('hide'); hint.textContent = ''; return; }
    if (z.length < 5){ hint.textContent = 'Enter all 5 digits.'; return; }
    if (geoState === 'idle') loadGeo();
    if (geoState === 'loading'){ hint.textContent = 'Looking up your county…'; return; }
    if (geoState === 'failed'){ hint.textContent = 'ZIP lookup isn’t available right now; enter county details by hand.'; return; }
    const cs = zipCounties(z);
    if (!cs.length){
      zipRevert(); wrap.classList.add('hide'); renderZipWarn([]);
      hint.textContent = 'We don’t have that ZIP. It may be a P.O. box or business-only ZIP; enter county details by hand.';
      return;
    }
    const sel = $('zipCounty'), key = z + ':' + cs.map(c => c[0]).join(',');
    if (sel.dataset.key !== key){
      sel.innerHTML = cs.map(([f]) => `<option value="${f}">${esc(GEO.counties[f].n)}, ${GEO.counties[f].s}</option>`).join('');
      sel.dataset.key = key;
      sel.value = cs.some(c => c[0] === zipSel) ? zipSel : cs[0][0];
    }
    wrap.classList.toggle('hide', cs.length < 2);
    const f = sel.value, c = GEO.counties[f]; zipSel = f;
    const yr = CFG.program.conv.conformingLimitYear, u = unitsN(), got = [];
    if (GEO.confYear === yr){
      if (zipSet('confLimit', (c.c || GEO.confBase)[u-1].toLocaleString('en-US'))){ confCustom = true; applyMarket(); }
      if (zipFill.confLimit) got.push('conforming limit');
    } else zipRevert(['confLimit']);
    if (GEO.fhaYear === yr){
      zipSet('fhaLimit', (c.f || GEO.fhaFloor)[u-1].toLocaleString('en-US'));
      if (zipFill.fhaLimit) got.push('FHA limit');
    } else zipRevert(['fhaLimit']);
    if (c.t != null && segState.taxMode === 'pct'){ zipSet('taxPct', String(c.t)); if (zipFill.taxPct) got.push('property-tax estimate'); }
    else zipRevert(['taxPct']);
    let areas = [];
    if (DPA.states[c.s]){
      if (zipSet('dpaState', c.s)) populateAreas();
      if ($('dpaState').value === c.s){
        const ac = DPA.states[c.s].areaCounties || {};
        areas = Object.keys(ac).filter(a => (ac[a] || []).includes(f));
        if (areas.length === 1){ if (zipSet('dpaArea', areas[0])) $('dpaArea').value = areas[0]; }
        else zipRevert(['dpaArea']);
        if (zipFill.dpaState) got.push('assistance programs');
      }
    }
    const warns = [], limOk = GEO.confYear === yr && GEO.fhaYear === yr;
    const lims = x => [(x.c || GEO.confBase)[u-1], GEO.fhaFloor ? (x.f || GEO.fhaFloor)[u-1] : null, x.t];
    if (cs.length > 1){
      const first = JSON.stringify(lims(GEO.counties[cs[0][0]]));
      const differ = cs.some(([k]) => JSON.stringify(lims(GEO.counties[k])) !== first);
      if (c.s === 'CT') warns.push('Connecticut replaced its 8 counties with 9 planning regions in 2022, but Census ZIP areas still follow the old counties, so this ZIP could be in more than one region. Pick the region your town is in' + (differ ? '; the loan limits or tax estimate differ between them.' : '.'));
      else if (differ) warns.push(`This ZIP crosses county lines (${cs.map(([k, p]) => `${p}% ${GEO.counties[k].n}`).join(', ')}, by land area), and those counties have different loan limits or tax rates. We picked the largest; choose yours if it’s different.`);
    }
    if (limOk){
      const cv = (c.c || GEO.confBase)[u-1], fv = (c.f || GEO.fhaFloor)[u-1];
      if (fv > cv) warns.push(`HUD’s FHA limit here (${fmt0(fv)}) is higher than FHFA’s conforming limit (${fmt0(cv)}). The two agencies set their limits separately, each from its own estimate of local home prices, so they don’t always match in high-cost areas. Each loan type uses its own agency’s limit, so both figures are correct.`);
      else if (['AK','HI','GU','VI'].includes(c.s) && cv > fv) warns.push(`Conforming limits in Alaska, Hawaii, Guam and the U.S. Virgin Islands are set higher by law (${fmt0(cv)} here), so they’re above this county’s FHA limit (${fmt0(fv)}). Each loan type uses its own agency’s limit.`);
    }
    renderZipWarn(warns);
    hint.textContent = `${c.n}, ${c.s}` + (got.length ? ` · filled in: ${got.join(', ')}` : '')
      + (cs.length > 1 ? '. This ZIP spans more than one county; pick yours.' : '')
      + (areas.length > 1 ? `. Local programs here: ${areas.join(' or ')}; pick one under Down payment assistance.` : '');
  }
  // toggle buttons announce which option is on (screen readers can't see the color)
  function syncPressed(){
    document.querySelectorAll('.seg button, .perseg button, .typeseg button').forEach(b => b.setAttribute('aria-pressed', b.classList.contains('on') ? 'true' : 'false'));
  }
  function calc(){
    try { applyZip(); } catch (err) { console.error('ZIP lookup failed', err); }   // never let the ZIP block the calculator
    applyPreapproval();
    syncDown();
    applyRates();
    applyProgram();
    renderRateInfo();
    syncPressed();
    const S = readInputs();
    $('results').classList.toggle('noprice', !(S.price > 0));
    const R = compute(loanType, S);
    if (S.pre){
      const PI = S.pre, from = PI.lender ? ` from ${escR(PI.lender)}` : '';
      if (PI.type !== loanType) R.alerts.unshift(['info', `Your pre-approval${from} is for a ${TYPES[PI.type]} loan. Switch to ${TYPES[PI.type]} at the top to see it with your lender's numbers.`]);
      else if (PI.amt > 0 && S.price > 0){
        const v = PI.kind === 'loan' ? R.baseLoan : S.price, what = PI.kind === 'loan' ? 'loan amount' : 'price';
        R.alerts.unshift(v > PI.amt + 0.5
          ? ['bad', `This ${what} (${fmt0(v)}) is over your pre-approval of ${fmt0(PI.amt)}${from}. Talk to your lender before going higher.`]
          : ['good', `Within your pre-approval${from}: ${what} ${fmt0(v)} of ${fmt0(PI.amt)} approved.`]);
      }
    }

    // red flag in the results when the chosen assistance program's limits rule the buyer out
    if (dpaSel && forType(dpaSel) && !((preInfo()||{}).dpa > 0)){
      const why = fitReasons(dpaSel);
      if (why.length) R.alerts.unshift(['bad', `${escR(dpaSel.name)}: you likely don’t qualify — ${why.join('; ')}. Its assistance is still included in these numbers; remove it under Down payment assistance or confirm with the program.`]);
    }
    $('typePill').textContent = TYPES[loanType];
    $('outMonthly').innerHTML = fmt0(R.monthly) + ' <small>/mo</small>';
    $('outCash').textContent = fmt0(R.cash);
    $('outTemp').classList.toggle('hide', !R.tbSteps.length);
    if (R.tbSteps.length) $('outTemp').textContent = `With ${S.tbType} buydown: ` + R.tbPays.map((p2,i) => `year ${i+1} ${fmt0(R.monthly - R.pi + p2)}/mo`).join(' · ');
    $('kLoan').textContent = fmt0(R.totalLoan);
    $('kLtv').textContent = pct(R.ltv,1);
    if (loanType==='fha'){ $('kMi').textContent = (R.miRate*100).toFixed(2)+'%'; $('kMiLbl').textContent = 'Annual MIP · ' + (R.miLife?'life of loan':CFG.program.fha.mipYearsIfDown10+' years'); }
    if (loanType==='va'){ $('kMi').textContent = (R.ufRate*100).toFixed(2)+'%'; $('kMiLbl').textContent = 'Funding fee · one-time'; }
    if (loanType==='conv'){ $('kMi').textContent = R.miRate ? (R.miRate*100).toFixed(2)+'%' : 'None'; $('kMiLbl').textContent = R.miRate ? `PMI · ends ~year ${Math.ceil(R.pmiEnd/12)}` : 'PMI · 20%+ down'; }

    const parts = [
      ['Principal & interest', R.pi, 'var(--c1)'],
      [R.miName, R.mi1, 'var(--c2)'],
      ['Property tax', R.tax, 'var(--c3)'],
      ['Homeowners insurance', R.ins, 'var(--c4)'],
      ['HOA', R.hoa, 'var(--c5)'],
      ['DPA 2nd loan payment', R.dpaPay, 'var(--c6)'],
    ].filter(p => p[1] > 0.004);
    $('bar').innerHTML = parts.map(p => `<div title="${p[0]}" style="width:${R.monthly>0?p[1]/R.monthly*100:0}%;background:${p[2]}"></div>`).join('');
    $('breakdown').innerHTML = parts.map(p => `<tr><td><span class="dot" style="background:${p[2]}"></span>${p[0]}</td><td>${fmt2(p[1])}</td></tr>`).join('')
      + `<tr class="total"><td>Total monthly</td><td>${fmt2(R.monthly)}</td></tr>`;
    $('alerts').innerHTML = R.alerts.map(a => `<div class="alert ${a[0]}">${a[1]}</div>`).join('');

    // cash to close
    const rows = [['Down payment', R.down]];
    if (R.dpaToDown>0) rows.push(['&nbsp;&nbsp;– covered by assistance', -R.dpaToDown, 'sub']);
    rows.push(['Closing costs', R.baseCc]);
    if (R.pointsCost>0) rows.push([`Discount points (${S.points})`, R.pointsCost]);
    if (R.tempCost>0) rows.push([`Temporary buydown funds (${S.tbType})`, R.tempCost]);
    if (S.concession>0) rows.push(['&nbsp;&nbsp;– buyer costs paid by seller', -Math.min(S.concession,R.cc), 'sub']);
    if (R.sellerPts + R.sellerTb > 0) rows.push(['&nbsp;&nbsp;– buydown paid by seller', -(R.sellerPts + R.sellerTb), 'sub']);
    if (S.manualCredits>0) rows.push(['&nbsp;&nbsp;– seller / lender credits', -Math.min(S.manualCredits, Math.max(0, R.cc - S.concession)), 'sub']);
    if (R.dpaToCc>0) rows.push(['&nbsp;&nbsp;– covered by assistance', -R.dpaToCc, 'sub']);
    if (R.uf>0) rows.push([R.ufName + (R.finUf?' — rolled into loan':' — paid in cash'), R.finUf?0:R.uf, R.finUf?'sub':'']);
    $('cashTable').innerHTML = rows.map(r => `<tr class="${r[2]||''}"><td>${r[0]}</td><td>${r[1]<0?'−'+fmt0(-r[1]):fmt0(r[1])}</td></tr>`).join('')
      + `<tr class="total"><td>Your cash to close</td><td>${fmt0(R.cash)}</td></tr>`;

    // buyer & seller costs
    const CI = ccInfo();
    if (segState.ccMode==='itemize'){
      if (!skipItems) renderItems(); else updateItemAmounts(CI);
      const bdLines = [[`Discount points (${S.points})`, R.pointsCost, S.ptsPayer], [`Temporary buydown (${S.tbType})`, R.tempCost, S.tbPayer]].filter(x => x[1] > 0.5);
      const bdBy = who => bdLines.filter(x => x[2]===who);
      const bdSum = who => bdBy(who).reduce((t,x) => t + x[1], 0);
      const list = who => CI.rows.filter(r => r.it.payer===who && r.a>0.5).map(r => `<tr><td>${esc(r.it.name)}${r.it.cust!==who?`<span class="tag">${who==='seller'?'concession':'buyer pays'}</span>`:''}</td><td>${fmt0(r.a)}</td></tr>`).join('')
        + bdBy(who).map(x => `<tr><td>${x[0]}${who==='seller'?'<span class="tag">concession</span>':''}</td><td>${fmt0(x[1])}</td></tr>`).join('');
      const payoff = num($('payoff'));
      const net = R.price - CI.sellerPays - bdSum('seller') - payoff;
      const capNote = S.concession>0 ? `<div class="hint" style="margin:6px 0 0">Seller-paid buyer costs (${fmt0(S.concession)}${S.manualCredits>0?` + ${fmt0(S.manualCredits)} credits`:''}) count toward the ${TYPES[loanType]} concession cap.</div>` : '';
      $('partyBody').innerHTML = `<div class="twocol">
        <div><div class="hint" style="font-weight:600;margin-bottom:4px">Buyer pays at closing</div><table>${list('buyer')}<tr class="total"><td>Buyer total</td><td>${fmt0(CI.buyerPays + bdSum('buyer'))}</td></tr></table></div>
        <div><div class="hint" style="font-weight:600;margin-bottom:4px">Seller pays at closing</div><table>${list('seller')}<tr class="total"><td>Seller total</td><td>${fmt0(CI.sellerPays + bdSum('seller'))}</td></tr></table></div>
      </div>
      <table style="margin-top:12px"><tr><td>Sale price</td><td>${fmt0(R.price)}</td></tr><tr class="sub"><td>&nbsp;&nbsp;– seller's closing costs</td><td>−${fmt0(CI.sellerPays + bdSum('seller'))}</td></tr>${payoff>0?`<tr class="sub"><td>&nbsp;&nbsp;– mortgage payoff</td><td>−${fmt0(payoff)}</td></tr>`:''}<tr class="total"><td>Seller's estimated net proceeds</td><td>${fmt0(net)}</td></tr></table>
      ${S.manualCredits>0?`<div class="hint" style="margin:6px 0 0">Net proceeds don't subtract the ${fmt0(S.manualCredits)} in the separate credits field — reduce it if the seller is paying that too.</div>`:''}${capNote}
      <div style="height:12px"></div>`;
    } else {
      $('partyBody').innerHTML = `<div class="hint" style="margin-bottom:12px">Switch Closing costs to <b>Itemize buyer &amp; seller costs</b> to see who pays what and the seller's estimated net proceeds.</div>`;
    }

    // DTI
    const g = DTI[loanType];
    if (S.income>0){
      const fe = Math.round(R.monthly/S.income*1000)/1000, be = Math.round((R.monthly+S.debts)/S.income*1000)/1000;
      const meter = (v, std, max) => {
        const c = v<=std ? 'var(--good)' : v<=max ? 'var(--warn)' : 'var(--bad)';
        return `<div class="meter"><div style="width:${Math.min(100,v/0.6*100)}%;background:${c}"></div></div>`;
      };
      const feMax = g.frontMax || 1;
      const okStd = be<=g.back && (g.front==null || fe<=g.front);
      const okMax = be<=g.backMax && (g.front==null || fe<=feMax);
      const cls = okStd ? 'good' : okMax ? 'warn' : 'bad';
      const head = okStd ? 'Within the standard guideline.' : okMax ? 'Above the standard guideline, but often approvable.' : 'Above what lenders typically approve — lower the price, raise the down payment, or pay down debts.';
      $('dtiBody').innerHTML = `<div class="dti">
          <div><div class="lbl">Housing (front-end)</div><b>${pct(fe,1)}</b>${meter(fe, g.front||g.back, g.frontMax||g.backMax)}<div class="lbl">${g.front?'guideline '+pct(g.front,0):'no separate VA limit'}</div></div>
          <div><div class="lbl">Total debt (back-end)</div><b>${pct(be,1)}</b>${meter(be,g.back,g.backMax)}<div class="lbl">guideline ${pct(g.back,0)}</div></div>
        </div><div class="alert ${cls}">${head} ${g.text}</div>`;
    } else {
      $('dtiBody').innerHTML = `<div class="hint" style="margin-bottom:12px">Add your gross income to see whether the payment fits ${TYPES[loanType]} guidelines.</div>`;
    }

    // life + schedule
    const dpaRepaid = S.dpaType==='repay' ? R.dpaPay*R.dpaMonths : S.dpaType==='deferred' ? R.dpaUsed : 0;
    const miLabel = loanType==='fha' ? 'Total MIP (upfront + annual)' : loanType==='va' ? 'VA funding fee' : 'Total PMI';
    const life = [['Total interest', R.totInt], [miLabel, R.totMi + R.uf], ['Total principal repaid', R.totalLoan]];
    if (dpaRepaid>0) life.push([S.dpaType==='deferred'?'DPA repaid at sale / payoff':'DPA 2nd loan, total repaid', dpaRepaid]);
    $('lifeTable').innerHTML = life.map(l => `<tr><td>${l[0]}</td><td>${fmt0(l[1])}</td></tr>`).join('')
      + `<tr class="total"><td>Total cost of borrowing</td><td>${fmt0(R.totInt+R.totMi+R.uf+(S.dpaType==='repay'?dpaRepaid-R.dpaUsed:0))}</td></tr>`;
    const miHead = loanType==='fha' ? 'MIP' : loanType==='conv' ? 'PMI' : '';
    $('amort').innerHTML = `<tr><th>Year</th><th>Principal</th><th>Interest</th>${miHead?`<th>${miHead}</th>`:''}<th>Balance</th></tr>` +
      R.yearsRows.map(o => `<tr class="${o.miEnd?'miend':''}"><td>${o.y}</td><td>${fmt0(o.yp)}</td><td>${fmt0(o.yi)}</td>${miHead?`<td>${fmt0(o.ym)}</td>`:''}<td>${fmt0(o.bal)}</td></tr>`).join('');

    LAST = { S, R };
    renderDpa();
    renderCompare(S);

    lastSummary = [
      `${TYPES[loanType]} purchase estimate`,
      `Price ${fmt0(R.price)} | Down ${fmt0(R.down)} (${pct(R.price?R.down/R.price:0,2)}) | Assistance ${fmt0(S.dpa)} (${$('dpaType').selectedOptions[0].text})`,
      `Loan ${fmt0(R.totalLoan)} @ ${(R.rate*100).toFixed(3)}% / ${R.years} yrs` + (R.uf>0 ? ` (includes ${R.ufName}${R.finUf?'':' — paid in cash'})` : ''),
      ``,
      `Monthly: ${fmt2(R.monthly)}`,
      ...parts.map(p => `  ${p[0]}: ${fmt2(p[1])}`),
      ``,
      `Cash to close: ${fmt0(R.cash)}`,
      `LTV ${pct(R.ltv,1)}`,
      S.income>0 ? `DTI: ${pct(R.monthly/S.income,1)} front / ${pct((R.monthly+S.debts)/S.income,1)} back` : ''
    ].join('\n').replace(/\n{3,}/g,'\n\n').trim();

    save();
  }

  let skipItems = false;
  function calcNoItems(){ skipItems = true; try { calc(); } finally { skipItems = false; } }
  function renderCompare(S){
    const res = ['fha','conv','va'].map(t => compute(t, S, segState.cmpMode==='min' ? { atMin:true } : { bumpToMin:true }));
    const best = (key, lowIsBest=true) => { const vals = res.map(r => r[key]); const b = lowIsBest ? Math.min(...vals) : Math.max(...vals); return vals.map(v => Math.abs(v-b) < 0.5); };
    const miEnds = r => r.type==='va' ? 'No monthly MI' : r.type==='fha' ? (r.miLife ? 'Life of loan' : `After ${CFG.program.fha.mipYearsIfDown10} yrs`) : (r.miRate ? `~Year ${Math.ceil(r.pmiEnd/12)}` : 'No PMI');
    res.forEach(r => { r.cost5 = r.int5 + r.mi5 + r.uf; r.totLife = r.totInt + r.totMi + r.uf; });
    const rows = [
      ['Rate', r => pct(r.rate,3).replace(/0+%$/,'%').replace(/\.%$/,'%') + (r.rate < r.noteRate - 1e-9 ? `<span class="note" style="color:var(--muted)">from ${pct(r.noteRate,3).replace(/0+%$/,'%').replace(/\.%$/,'%')} with points</span>` : '')],
      ['Down payment', r => fmt0(r.down) + (r.bumped ? '<span class="note">program min</span>' : '')],
      ['Upfront fee', r => r.uf>0 ? fmt0(r.uf) : '—'],
      ['Monthly payment', r => fmt0(r.monthly), 'hl', best('monthly')],
      ...(res[0].tbSteps.length ? [[`Year-1 payment (${S.tbType} buydown)`, r => fmt0(r.monthly - r.pi + r.tbPays[0])]] : []),
      ...(res[0].pointsCost + res[0].tempCost > 0 ? [['Points + buydown cost', r => fmt0(r.pointsCost + r.tempCost)]] : []),
      ['&nbsp;&nbsp;of which mortgage ins.', r => r.mi1>0 ? fmt0(r.mi1) : '—'],
      ['Mortgage ins. ends', miEnds],
      ['Cash to close', r => fmt0(r.cash), 'hl', best('cash')],
      ['Interest + MI + fees, first 5 yrs', r => fmt0(r.cost5), 'hl', best('cost5')],
      ['Lifetime interest + MI + fees', r => fmt0(r.totInt + r.totMi + r.uf), '', best('totLife')],
    ];
    let h = `<tr><th></th>${res.map(r => `<th data-t="${r.type}" class="${r.type===loanType?'on':''}">${TYPES[r.type]}${r.eligible?'':'<span class="note">needs 620+</span>'}${r.dpaBlocked?'<span class="note">no DPA</span>':''}</th>`).join('')}</tr>`;
    h += rows.map(row => `<tr class="${row[2]||''}"><td>${row[0]}</td>${res.map((r,i) => `<td class="${r.type===loanType?'on':''} ${row[3]&&row[3][i]?'best':''}">${row[1](r)}</td>`).join('')}</tr>`).join('');
    $('cmp').innerHTML = h;
    $('cmp').querySelectorAll('th[data-t]').forEach(th => th.addEventListener('click', () => { setType(th.dataset.t, true); calc(); }));
  }

  // ---------- compare lender quotes (optional) ----------
  // Loan Estimate PDFs and pasted quotes are read entirely in this browser: the PDF is opened with pdf.js (served from
  // this site, loaded only when someone adds a PDF) and the page keeps only the numbers. Nothing is uploaded — the site
  // has no server code, and the Content-Security-Policy (connect-src 'self') stops the page from sending data anywhere
  // else. Quotes live in memory only (not localStorage), so a reload clears them.
  // ===== quote parser (pure: no DOM; scripts/quotes/test.mjs runs it against sample Loan Estimates) =====
  const QP = (() => {
    const MONEY = '\\$\\s*(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)';
    const rx = (src, f) => new RegExp(src.replace(/\{\$\}/g, MONEY), f || 'i');
    const money = s => { if (s == null) return null; const v = parseFloat(String(s).replace(/[^0-9.]/g, '')); return isFinite(v) ? v : null; };
    const first = (t, list) => { for (const r of list){ const m = t.match(r); if (m) return m; } return null; };
    const firstMoney = (t, list) => { const m = first(t, list); return m ? money(m[1]) : null; };
    const GAP = '[^\\n$!?]{0,30}?';
    // Every percentage in the text, sorted into interest-rate and APR candidates by the words around it.
    function percents(t){
      const out = { rate: [], apr: [] };
      for (const m of t.matchAll(/(\d{1,2}\.\d{1,4}|\d{1,2})\s*%/g)){
        const v = parseFloat(m[1]); if (!(v >= 1.5 && v <= 16)) continue;
        const before = t.slice(Math.max(0, m.index - 32), m.index), after = t.slice(m.index + m[0].length, m.index + m[0].length + 14);
        const labeled = /\b(?:interest\s+|note\s+)?rate\b[\s:=\-]*(?:is\s+|of\s+|at\s+)?$/i.test(before.slice(-20));
        if (/\bAPR\b|annual\s+percentage/i.test(before.slice(-18))) out.apr.push(v);
        else if (labeled) out.rate.push(v);
        else if (/^\s*\(?\s*APR\b/i.test(after) && !/^\s*\(?\s*APR\b[\s:=]*(?:of\s+|is\s+)?\d/i.test(t.slice(m.index + m[0].length, m.index + m[0].length + 24))) out.apr.push(v);   // "6.81% APR", not "5.875% APR 6.02%"
        else if (/point|pts|ltv|loan[- ]to[- ]value|down|tip\b|total\s+interest|escrow|tax|insurance|dti|income|origination|fee|\bmip\b|\bpmi\b/i.test(before.slice(-22))
          || /^\s*(?:of\b|ltv|down\b|dti|tip\b|pts?\b|points?\b)/i.test(after)) continue;
        else if (!/\./.test(m[1])) continue;   // a bare "5%" is rarely a mortgage rate unless labeled
        else out.rate.push(v);
      }
      return out;
    }
    const TYPES = [['conv', /\bconv(?:entional)?\b/i], ['fha', /\bFHA\b/i], ['va', /\bVA\b(?![ \t]*\d{5})/]];
    function loanType(t, isForm){
      const m = t.match(/LOAN\s+TYPE[ \t:]*([^\n]*)/i);
      if (m){
        const seg = m[1], found = [];
        TYPES.forEach(([k, re]) => {
          const mm = seg.match(re); if (!mm) return;
          const lead = seg.slice(Math.max(0, mm.index - 4), mm.index).replace(/\s+/g, '');
          const ch = lead.slice(-1);
          found.push({ k, mark: /[xX✓✔☒■◼●☑✗✘⊠▪◆]/.test(ch) ? 1 : /[☐□❏○◻oO❑]/.test(ch) ? -1 : 0 });
        });
        const marked = found.filter(f => f.mark === 1);
        if (marked.length === 1) return marked[0].k;
        if (found.length === 1) return found[0].k;
        if (isForm) return '';
      }
      const hits = TYPES.filter(([, re]) => re.test(t)).map(([k]) => k);
      return hits.length === 1 ? hits[0] : '';
    }
    function lenderName(t, isForm){
      let m = isForm && t.match(/^[ \t]*LENDER[ \t]+([^\n]+?)(?:[ \t]{2,}|[ \t]+MORTGAGE\s+BROKER|[ \t]+NMLS|$)/im);
      if (m && !/^(?:NMLS|LICENSE|MORTGAGE BROKER|LOAN OFFICER|CREDITS?|FEES?)\b/i.test(m[1].trim()) && m[1].trim().length > 1) return m[1].trim();
      m = t.match(/^[ \t]*(?:lender|company|mortgage\s+company|from)[ \t]*[:\-][ \t]*([^\n$]{2,60})$/im);
      if (m) return m[1].trim().replace(/[.,;]+$/, '');
      const KW = /\b(bank|mortgage|lending|home\s+loans|financial|credit\s+union|funding|capital|savings|loans)\b/i;
      m = t.match(/@[ \t]*([A-Z][\w&.' ]{2,50}?)(?:[ \t]*(?:[|,(\n]|NMLS|$))/m);
      if (!isForm && m && KW.test(m[1])) return m[1].trim();
      if (!isForm){   // a signature line such as "Sunrise Home Lending | NMLS 123456"
        const sig = t.split('\n').map(s => s.trim()).filter(s => s && s.length <= 120 && !/\$|%/.test(s) && KW.test(s) && !/:/.test(s)).pop();
        if (sig){
          const parts = sig.split(/\s*(?:\||•|·|,|—|–|\s-\s|\bNMLS\b|#)\s*/).map(x => x.replace(/^[-–—\s]+/, '').replace(/^(?:prepared\s+by|from|with)\s+/i, '').trim()).filter(Boolean);
          const hit = parts.find(x => KW.test(x) && !/\b(?:loan\s+officer|officer|worksheet|scenarios?|estimate|program|fixed|options?)\b/i.test(x)) || parts.find(x => KW.test(x));
          if (hit) return hit.replace(/^(?:fee\s+worksheet|loan\s+scenarios?)\s*[-:]?\s*/i, '').trim();
        }
      }
      if (isForm){   // the form's top-left block is the lender's name and address
        const top = t.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 4);
        const n = top.find(s => /\b(bank|mortgage|lending|home\s+loans|financial|credit\s+union|funding|capital|savings)\b/i.test(s) && !/loan\s+estimate/i.test(s));
        if (n) return n.split(/\s{2,}/)[0].replace(/\b([A-Z])([A-Z]{3,})\b/g, (w, a, b) => a + b.toLowerCase());
      }
      return '';
    }
    // One quote's numbers from a block of text (a whole Loan Estimate, or one line of a lender's options list).
    function fields(t, isForm){
      const q = {};
      q.amount = firstMoney(t, [rx('Loan\\s+Amount[ \\t:]*{$}'), rx('{$}[ \\t]*(?:base[ \\t]+)?loan(?:[ \\t]+amount)?\\b'), rx('\\bloan(?:[ \\t]+(?:amount|amt))?[ \\t:]*(?:of|is|=)?[ \\t]*{$}'),
        rx('\\b(?:loan\\s+amt|base\\s+loan(?:\\s+amount)?|total\\s+loan(?:\\s+amount)?|loan\\s+amount)[^\\n$]{0,14}?{$}')]);
      let m = t.match(/Interest\s+Rate[ \t:]*(\d{1,2}(?:\.\d{1,4})?)\s*%/i);
      const P = percents(t);
      q.rate = m ? parseFloat(m[1]) : (P.rate[0] != null ? P.rate[0] : null);
      if (q.rate == null && !isForm){ const b = bareRates(t); if (b.length) q.rate = b[0]; }
      m = t.match(/Annual\s+Percentage\s+Rate\s*\(?APR\)?[ \t:]*(\d{1,2}\.\d{1,4})\s*%/i);
      q.apr = m ? parseFloat(m[1]) : (P.apr[0] != null ? P.apr[0] : null);
      if (q.apr == null){ m = t.match(/\bAPR\b[ \t:=]*(?:of[ \t]+|is[ \t]+)?(\d{1,2}\.\d{1,4})/i); if (m) q.apr = parseFloat(m[1]); }
      // points: the form shows "0.25 % of Loan Amount (Points)  $405"; quotes say "0.5 points", "1 pt", "$2,100 in points"
      m = t.match(rx('(\\d{1,2}(?:\\.\\d{1,3})?)?\\s*%\\s*of\\s+Loan\\s+Amount\\s*\\(Points\\)(?:[^\\n$]{0,12}{$})?'));
      if (m){ q.ptsPct = m[1] != null ? parseFloat(m[1]) : (m[2] ? null : 0); q.ptsAmt = m[2] ? money(m[2]) : (m[1] != null && parseFloat(m[1]) === 0 ? 0 : null); }
      else if (/\b(?:no|zero|0)\s+(?:discount\s+)?(?:points?|pts?)\b|\b(?:discount\s+)?points?\b[ \t]*[:=\-]?[ \t]*(?:none|zero|n\/a|0(?:\.0+)?(?![\d.]))/i.test(t)) { q.ptsPct = 0; q.ptsAmt = 0; }
      else {
        // a credit written in points: ".25 credit", "0.5 pt lender credit", "-0.375 points"
        const cr = !isForm && t.match(/(?:^|[^\d.,$])(\d(?:\.\d{1,3})?)\s*(?:%\s*)?(?:pts?|points?)?\s*(?:lender\s+)?(?:credit|rebate)\b/i);
        m = t.match(/(?:^|[^\d.$])(-?\(?\d{1,2}(?:\.\d{1,3})?\)?)\s*(?:%\s*)?(?:discount\s+)?(?:points?|pts?)\b(?!\s*(?:lender\s+)?credit)/i)
          || t.match(/\b(?:discount\s+)?points?\b[ \t]*[:=\-]?[ \t]*\(?[ \t]*(-?\d{1,2}(?:\.\d{1,3})?)[ \t]*%?[ \t]*\)?(?![\d,]|\s*(?:years|yrs|\/))/i);
        if (cr) q.ptsPct = -parseFloat(cr[1]);
        else if (m){ const v = parseFloat(m[1].replace(/[()]/g, '')); q.ptsPct = /^\(|^-/.test(m[1]) ? -Math.abs(v) : v; }
        const d = t.match(rx('{$}[ \\t]*(?:in|for)?[ \\t]*(?:discount[ \\t]+)?points\\b')) || t.match(rx('\\bpoints?\\b[^\\n$]{0,18}?{$}'));
        if (d) q.ptsAmt = money(d[1]);
      }
      const ws = isForm ? null : worksheet(t);
      q.A = ws && ws.lenderN >= 2 && !/total\s+(?:lender|origination)\s+(?:fees|charges)|lender\s+fees?\s*(?:total|:)/i.test(t) ? ws.lenderSum
        : firstMoney(t, [rx('A\\.\\s*Origination\\s+Charges[^\\n$]{0,12}{$}'),
          rx('\\b(?:origination(?:\\s+(?:fees?|charges?))?|lender(?:\'s|s)?\\s+(?:fees?|charges)|underwriting\\s+(?:&|and)\\s+processing)' + GAP + '{$}')]);
      if (ws && q.A === ws.lenderSum && ws.lenderN >= 2) q.aSum = true;
      if (!isForm && /\b(?:no|zero|\$0)\s+(?:lender|origination)\s+(?:fees?|charges)\b/i.test(t)) q.A = 0;
      if (q.A == null && !isForm){   // "1500 fees", "fees 1,495"
        m = t.match(/(?:^|[^\d.,$])(\d{1,3}(?:,\d{3})+|\d{3,5})\s*(?:in\s+)?(?:lender\s+)?fees\b/i) || t.match(/\b(?:lender\s+)?fees?\b[ \t:]*(?:are|of|is|=)?[ \t]*\$?[ \t]*(\d{1,3}(?:,\d{3})+|\d{3,5})(?![\d.%])/i);
        if (m) q.A = money(m[1]);
      }
      m = t.match(rx('Lender\\s+Credits?[ \\t:]*(-)?\\s*{$}')) || t.match(rx('-\\s*{$}\\s*in\\s+Lender\\s+Credits')) || t.match(rx('lender\\s+credits?' + GAP + '-?\\s*{$}')) || t.match(rx('{$}\\s*(?:in\\s+)?lender\\s+credits?'));
      q.credits = m ? money(m[m.length - 1]) : null;
      if (q.credits != null && q.ptsPct < 0 && q.credits < 10) q.credits = null;   // that "credit" was the points
      q.J = firstMoney(t, [rx('J\\.\\s*TOTAL\\s+CLOSING\\s+COSTS[^\\n$]{0,12}{$}'), rx('Estimated\\s+Closing\\s+Costs[^\\n$]{0,12}{$}'), rx('Total\\s+Closing\\s+Costs\\s*\\(J\\)[^\\n$]{0,6}{$}'),
        rx('\\b(?:(?:total|estimated|est\\.?|approx(?:imate|\\.)?|about)\\s+)*closing\\s+costs?(?!\\s+details)' + GAP + '{$}')]);
      if (q.J == null && ws && ws.allN >= 4){ q.J = ws.allSum; q.jSum = true; }
      q.ctc = firstMoney(t, [rx('Estimated\\s+Cash\\s+to\\s+Close[^\\n$]{0,12}{$}'), rx('Cash\\s+to\\s+Close' + GAP + '{$}'),
        rx('cash\\s+(?:needed|due|required)(?:\\s+(?:at|to|for)\\s+clos(?:e|ing))?' + GAP + '{$}'), rx('funds\\s+(?:needed\\s+)?to\\s+close' + GAP + '{$}'),
        rx('(?:need|bring|have)\\s+(?:about|around|roughly|~)?\\s*{$}\\s*(?:at|to)\\s+clos(?:e|ing)')]);
      q.pi = firstMoney(t, [rx('Monthly\\s+Principal\\s*&\\s*Interest[^\\n$]{0,12}{$}'), rx('\\b(?:P\\s*&\\s*I|P\\s+and\\s+I|principal\\s*(?:&|and)\\s*interest)' + GAP + '{$}')]);
      m = first(t, [rx('Estimated\\s+Total(?:\\s+Monthly\\s+Payment)?[^\\n$]{0,12}{$}'),
        rx('\\b(?:total\\s+(?:monthly\\s+)?payment|total\\s+housing\\s+payment|PITIA?|monthly\\s+payment)' + '[^\\n$]{0,80}?' + '{$}'), rx('\\bpayment' + GAP + '{$}')]);
      q.total = m ? money(m[1]) : null;
      if (m && !isForm){   // what a bundled payment says it includes ("about $2,290 with taxes, insurance and MIP")
        const a = t.lastIndexOf('\n', m.index) + 1, e = t.indexOf('\n', m.index + m[0].length), line = t.slice(a, e < 0 ? t.length : e);
        const inc = [[/tax/i, 'taxes'], [/insurance|\bins\b|\bHOI\b/i, 'insurance'], [/\bPMI\b/i, 'PMI'], [/\bMIP\b/i, 'MIP'], [/\bHOA\b/i, 'HOA'], [/escrow/i, 'escrow']].filter(([re]) => re.test(line.replace(/\bmortgage\s+insurance/i, m2 => /fha/i.test(t) ? 'MIP' : 'PMI'))).map(x => x[1]);
        if (/\bPITI/i.test(line)) ['taxes', 'insurance'].forEach(w => { if (!inc.includes(w)) inc.unshift(w); });
        if (inc.length) q.totalIncl = inc.join(', ');
      }
      q.ufmip = firstMoney(t, [rx('(?:upfront\\s+(?:FHA\\s+)?(?:mortgage\\s+insurance(?:\\s+premium)?|MIP)|\\bUFMIP\\b|(?:VA\\s+)?funding\\s+fee)' + GAP + '{$}')]);
      m = t.match(/LOAN\s+TERM[ \t:]*(\d{1,2})\s*(?:years?|yrs?)/i) || t.match(/\b(10|15|20|25|30|40)[- ]?(?:year|yr)s?\b/i);
      q.term = m ? parseInt(m[1], 10) : null;
      m = t.match(/DATE\s+ISSUED[ \t:]*(\d{1,2}\/\d{1,2}\/\d{2,4})/i); q.issued = m ? m[1] : '';
      m = t.match(/YES,?\s*until\s*(\d{1,2}\/\d{1,2}\/\d{2,4})/i) || t.match(/lock(?:ed)?\s+(?:until|thru|through|expires?(?:\s+on)?)[ \t:]*(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)/i);
      q.lock = m ? m[1] : '';
      m = t.match(/PRODUCT[ \t:]+([^\n]{3,60}?)(?:[ \t]{2,}|$)/im);
      q.arm = !!((m && /adjustable|\bARM\b|\d\/\d/i.test(m[1])) || (!isForm && /\b(?:ARM|adjustable)\b|\b\d{1,2}\/[16]\b/i.test(t)));
      return q;
    }
    // ---- informal quotes ----
    // Rates written without a % ("6.5 no pts", "can do 6.625"), told apart from prices (99.25), fees and years.
    function bareRates(t){
      const out = [];
      for (const m of t.matchAll(/(^|[\s@(:~])(\d{1,2}\.\d{1,3})(?![\d%]|\s*%|\s*(?:points?|pts?|credit|years?|yrs?|\/|apr\b))/gi)){
        const v = parseFloat(m[2]), before = t.slice(Math.max(0, m.index - 8), m.index + m[1].length);
        if (v < 2.5 || v > 12 || /\$|\bapr\b|point|pts|credit|price|fee|down|ltv/i.test(before)) continue;
        out.push(v);
      }
      return out;
    }
    const rateCands = t => { const r = percents(t).rate; return r.length ? r : bareRates(t); };
    // a fee worksheet: one fee per line. Lender fees are added up separately; prepaids and escrow count toward the total only.
    function worksheet(t){
      const L = /origination|processing|underwriting|application|admin(?:istration)?|doc(?:ument)?\s*prep|lender\s+fee|commitment|broker\s+(?:fee|comp)|rate\s+lock\s+fee/i;
      const SKIP = /total|cash\s+to|down\s+payment|earnest|^\s*deposit|(?:lender|seller)\s+credit|payment|price|loan\s+amount|value|balance|\bP\s*&\s*I\b/i;
      let lenderSum = 0, lenderN = 0, allSum = 0, allN = 0;
      t.split('\n').forEach(l => {
        const m = l.match(rx('^[ \\t]*([A-Za-z][^$\\n]{2,60}?)[ \\t:.\\-]*{$}[ \\t]*$')); if (!m) return;
        const label = m[1], v = money(m[2]); if (v == null || SKIP.test(label)) return;
        allSum += v; allN++;
        if (L.test(label) && !/discount|point/i.test(label)){ lenderSum += v; lenderN++; }
      });
      return { lenderSum: Math.round(lenderSum * 100) / 100, lenderN, allSum: Math.round(allSum * 100) / 100, allN };
    }
    // Tables: one label per row with a value per option (scenario sheets), or one option per row under a header (rate sheets).
    const TOK = /\(\s*-?\$?\s?\d[\d,]*(?:\.\d+)?\s*%?\s*\)|-?\$?\s?\d[\d,]*(?:\.\d+)?\s*%?/g;
    const toks = s => [...s.matchAll(TOK)].map(m => ({ i: m.index, v: parseFloat(m[0].replace(/[^\d.]/g, '')) * (/^\s*[(-]/.test(m[0]) ? -1 : 1), pct: /%/.test(m[0]), usd: /\$/.test(m[0]) })).filter(x => isFinite(x.v));
    const FIELDS = [['apr', /\bAPR\b|annual\s+percentage/i], ['pi', /p\s*&\s*i\b|principal/i], ['total', /payment|\bpiti/i], ['pts', /point|\bpts?\b|discount|buy\s*-?\s*down\s+cost/i],
      ['price', /^(?!.*(?:purchase|sales?|home|list)\s+price).*\b(?:price|pricing)\b/i], ['credits', /credit|rebate/i], ['A', /origination|lender(?:'s)?\s+(?:fees?|charges)|underwriting|processing/i],
      ['J', /closing\s+costs?|total\s+(?:fees|costs)/i], ['ctc', /cash\s+(?:to|at|needed|due)|funds\s+to\s+close/i], ['amount', /loan\s+(?:amount|amt)|base\s+loan/i], ['rate', /\brate\b|interest/i], ['term', /\bterm\b/i]];
    const fieldOf = label => { const f = FIELDS.find(([, re]) => re.test(label)); return f ? f[0] : null; };
    function put(q, f, tk){
      const v = tk.v, a = Math.abs(v);
      if (f === 'rate' || f === 'apr'){ if (a >= 1.5 && a <= 16) q[f] = a; }
      else if (f === 'pts'){ if (tk.usd || a >= 10) q.ptsAmt = v; else q.ptsPct = v; }
      else if (f === 'price'){ if (a > 90 && a < 110) q.ptsPct = Math.round((100 - a) * 1000) / 1000; }
      else if (f === 'credits'){ if (tk.usd || a >= 10) q.credits = a; else if (a) q.ptsPct = -a; }
      else if (f === 'term'){ if (a >= 5 && a <= 40) q.term = a; }
      else q[f] = a;
    }
    const cellsOf = l => l.split(/\t|\s{2,}|\s*\|\s*/).map(x => x.trim()).filter(Boolean);
    function headInfo(h){
      const o = { option: h.slice(0, 60) }, m = h.match(/\b(10|15|20|25|30|40)\s*-?\s*(?:yr|year)/i);
      if (m) o.term = +m[1];
      const ty = TYPES.filter(([, re]) => re.test(h)).map(([k]) => k); if (ty.length === 1) o.type = ty[0];
      if (/\bARM\b|adjustable|\d\/[16]\b/i.test(h)) o.arm = true;
      return o;
    }
    function columnTable(t){
      const lines = t.split('\n'), rows = [];
      lines.forEach((l, i) => { const ts = toks(l); if (!ts.length) return; const label = l.slice(0, ts[0].i).replace(/[|:\t]+/g, ' ').trim(); if (label.replace(/[^a-z&]/gi, '').length >= 2 && !/[a-z]{2}/i.test(l.slice(ts[0].i).replace(/\bpts?\b/gi, ''))) rows.push({ i, label, ts, f: fieldOf(label) }); });   // only numbers after the label: a table row
      const rr = rows.find(r => r.f === 'rate' && r.ts.length >= 2 && r.ts.every(x => x.v >= 1.5 && x.v <= 16));
      if (!rr) return null;
      const N = rr.ts.length, body = rows.filter(r => r.f && r.ts.length === N);
      if (body.length < 2) return null;
      const qs = Array.from({ length: N }, () => ({}));
      body.forEach(r => r.ts.forEach((tk, k) => put(qs[k], r.f, tk)));
      const top = Math.min(...body.map(r => r.i));
      for (let i = top - 1; i >= Math.max(0, top - 3); i--){
        let c = cellsOf(lines[i]); if (c.length === N + 1) c = c.slice(1);
        if (c.length === N){ c.forEach((h, k) => Object.assign(qs[k], headInfo(h))); break; }
      }
      qs.forEach((q, k) => { if (!q.option) q.option = 'Option ' + 'ABCDEF'[k]; });
      return qs;
    }
    function rowsTable(t){
      const lines = t.split('\n');
      for (let i = 0; i < lines.length - 2; i++){
        if (/\d/.test(lines[i])) continue;
        let heads = cellsOf(lines[i]); if (heads.length < 2) heads = lines[i].trim().split(/\s+/);
        const fs = heads.map(fieldOf);
        if (heads.length < 2 || fs.some(f => !f) || !fs.includes('rate')) continue;
        const qs = [];
        for (let j = i + 1; j < lines.length; j++){
          const ts = toks(lines[j]);
          if (ts.length !== fs.length || /[a-z]{3}/i.test(lines[j])) break;
          const q = {}; ts.forEach((tk, k) => put(q, fs[k], tk));
          if (fs.includes('pts') || fs.includes('price') || fs.includes('credits')){ if (q.ptsPct == null && q.ptsAmt == null) q.ptsPct = 0; }
          if (q.rate != null) qs.push(q);
        }
        if (qs.length >= 2) return qs;
      }
      return null;
    }
    // Options written as blocks ("Option 1 … Option 2 …"), or as paragraphs that each hold one rate.
    function blocks(t){
      const heads = [...t.matchAll(/^[ \t]*(?:option|scenario|choice|program|quote|offer)[ \t]*#?[ \t]*(?:[A-Z]|\d{1,2})\b[^\n]*$/gim)];
      if (heads.length >= 2){
        const b = heads.map((h, k) => ({ option: h[0].trim().slice(0, 60), text: t.slice(h.index, k + 1 < heads.length ? heads[k + 1].index : t.length) }));
        if (b.filter(x => rateCands(x.text).length).length >= 2) return b;
      }
      const segs = t.split(/\n[ \t]*\n/).filter(x => rateCands(x).length === 1 && /point|pts|credit|fee|cost|apr|payment|p\s*&\s*i/i.test(x));
      return segs.length >= 2 ? segs.map(x => ({ option: x.trim().split('\n')[0].slice(0, 60), text: x })) : null;
    }
    // "6.625 with a .25 credit or 6.375 with 1 pt": several options in one sentence
    function inlineOptions(t){
      const out = [];
      t.split('\n').forEach(l => {
        if (rateCands(l).length < 2) return;
        const parts = l.split(/\s+or\s+|;\s*|\s+\/\s+|\.\s+(?=[A-Z])/i).filter(x => rateCands(x).length === 1);
        if (parts.length >= 2) parts.forEach(x => out.push(x.trim()));
      });
      return out.length >= 2 ? out : null;
    }
    // A pre-approval letter: the most you can borrow or pay, not a rate quote.
    function preapproval(raw){
      const t = String(raw || '').replace(/\r/g, '');
      if (!/pre-?\s?approv|pre-?\s?qualif|conditional(?:ly)?\s+approv|approval\s+letter/i.test(t)) return null;
      let m = t.match(rx('(?:purchase|sales?)\\s+price[^\\n$]{0,30}?{$}')), kind = 'price';
      if (!m){ m = t.match(rx('(?:loan|mortgage)(?:\\s+amount)?[^\\n$]{0,30}?{$}')); kind = 'loan'; }
      if (!m){ m = t.match(rx('up\\s+to\\s*{$}')); kind = 'price'; }
      if (!m) return null;
      const e = t.match(/(?:expires?|expiration(?:\s+date)?|valid\s+(?:through|until|for)|good\s+(?:through|until|for))(?:\s+on)?[\s:]*([A-Z][a-z]+\.?\s+\d{1,2},?\s+\d{4}|\d{1,2}\/\d{1,2}\/\d{2,4}|\d{2,3}\s+days)/i);
      return { max: money(m[1]), kind, type: loanType(t, false), lender: lenderName(t, false), expires: e ? e[1] : '' };
    }
    // A lender's message often lists several rate options, one per line ("6.25% / 1 pt / $1,200 fees").
    function optionLines(t){
      return t.split('\n').filter(l => percents(l).rate.length === 1 && /point|pts|credit|fee|cost|apr/i.test(l));
    }
    // common OCR slips in money: "S1,802" or "§1,802" for $1,802, and "$162.000" for $162,000
    function ocrFix(t){
      t = t.replace(/(^|[\s(:+=-])[S§](?=\s?\d{1,3}(?:[,.]\d{3})+\b|\s?\d+\.\d{2}\b)/gm, '$1$');
      for (let i = 0; i < 2; i++) t = t.replace(/\$(\s*\d{1,3}(?:,\d{3})*)\.(\d{3})(?![\d.]|\s*%)/g, '$$$1,$2');
      return t;
    }
    function parse(raw, how){
      if (how && how.ocr) raw = ocrFix(String(raw || ''));
      const t = String(raw || '').replace(/\r/g, '').replace(/[\u00a0\u2007\u202f]/g, ' ').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[ \t]+\n/g, '\n')
        .replace(/(^|[^\d.,$])\.(\d{1,3})\b(?!,)/g, '$10.$2')   // ".25 credit" → "0.25 credit"
        .replace(/(^|[^\w.])\$?(\d{1,3}(?:\.\d{1,2})?)\s?[kK]\b/g, (x, a, n) => a + '$' + Math.round(parseFloat(n) * 1000).toLocaleString('en-US'));   // "8.5k" → "$8,500"
      const isLE = /Loan\s+Estimate/i.test(t) && /Origination\s+Charges|Closing\s+Cost\s+Details|Loan\s+Terms/i.test(t);
      const isCD = !isLE && /Closing\s+Disclosure/i.test(t) && /Origination\s+Charges|Loan\s+Terms/i.test(t);
      const isForm = isLE || isCD;
      const base = { kind: isLE ? 'le' : isCD ? 'cd' : 'text', lender: lenderName(t, isForm), type: loanType(t, isForm) };
      let list;
      if (isForm) list = [fields(t, true)];
      else {
        const whole = fields(t, false);
        // values said once for every option (loan amount, term, "fees 1,495 either way") fill what an option leaves out
        const SHARED = ['amount', 'term', 'A', 'aSum', 'type', 'arm', 'lock'];
        const withShared = q => { const o = Object.assign({}, q); SHARED.forEach(k => { if (o[k] == null && whole[k] != null) o[k] = whole[k]; }); return o; };
        const OPT = ['rate', 'apr', 'ptsPct', 'ptsAmt', 'A', 'aSum', 'credits', 'J', 'jSum', 'ctc', 'pi', 'total', 'totalIncl', 'term', 'type', 'arm'];
        const pick = (one, extra) => { const o = Object.assign({}, extra); OPT.forEach(k => { if (one[k] != null && one[k] !== false) o[k] = one[k]; }); if (o.ptsPct == null && o.ptsAmt == null){ o.ptsPct = 0; o.ptsAmt = 0; } return withShared(o); };
        const table = columnTable(t) || rowsTable(t);
        const blk = !table && blocks(t);
        const inl = !table && !blk && inlineOptions(t);
        const lines = !table && !blk && !inl ? t.split('\n').filter(l => rateCands(l).length === 1 && /point|pts|credit|fee|cost|apr/i.test(l)) : [];
        if (table) list = table.map(q => withShared(Object.assign({ ptsPct: q.ptsPct == null && q.ptsAmt == null ? null : undefined }, q)));
        else if (blk) list = blk.map(b => pick(fields(b.text, false), { option: b.option }));
        else if (inl) list = inl.map(x => pick(fields(x, false), { option: x.slice(0, 80) }));
        else if (lines.length >= 2) list = lines.map(l => pick(fields(l, false), { option: l.trim().slice(0, 80) }));
        else list = [whole];
        // an unlabeled "payment" that matches rate × loan amount is principal & interest, not the full payment
        list.forEach(q => {
          if (q.pi == null && q.total > 0 && !q.totalIncl && q.amount > 0 && q.rate > 0){
            const n = (q.term || 30) * 12, r = q.rate / 1200, p = q.amount * r / (1 - Math.pow(1 + r, -n));
            if (Math.abs(q.total - p) / p < 0.02){ q.pi = q.total; q.total = null; }
          }
        });
      }
      return list.map(q => Object.assign({}, base, q, { lender: q.lender || base.lender, type: q.type || base.type }))
        .filter(q => q.rate != null || q.J != null || q.A != null || q.pi != null || q.ctc != null);
    }
    // pdf.js text items → lines: items at the same height are one line, in left-to-right order; a wide gap
    // (another column of the form) becomes two spaces so labels and values in different columns stay apart.
    function linesFromItems(items){
      const rows = [];
      (items || []).forEach(it => {
        if (!it || !it.str || !it.str.trim() || !it.transform) return;
        const tr = it.transform, h = Math.hypot(tr[2], tr[3]) || Math.abs(tr[3]) || 8;
        rows.push({ x: tr[4], y: tr[5], w: it.width || 0, h, s: it.str });
      });
      rows.sort((a, b) => b.y - a.y || a.x - b.x);
      const lines = [];
      rows.forEach(r => {
        const L = lines.length ? lines[lines.length - 1] : null;
        if (L && Math.abs(L.y - r.y) <= Math.max(1.5, Math.min(L.h, r.h) * 0.45)) L.items.push(r);
        else lines.push({ y: r.y, h: r.h, items: [r] });
      });
      return lines.map(L => {
        L.items.sort((a, b) => a.x - b.x);
        let out = '', end = null;
        L.items.forEach(r => {
          if (end != null){ const gap = r.x - end; out += gap > r.h * 2 ? '  ' : gap > r.h * 0.12 ? ' ' : ''; }
          out += r.s; end = r.x + r.w;
        });
        return out.replace(/[ \t]+$/, '');
      }).join('\n');
    }
    return { parse, preapproval, linesFromItems, ocrFix };
  })();
  // ===== end quote parser =====

  const PDFJS_DIR = 'vendor/pdfjs-6.5.438/';
  const MAX_QUOTES = 6;
  let QUOTES = [], qSeq = 0, qUsing = 0, pdfjsP = null, newerPending = false, newerToast = false;
  function loadPdfjs(){
    if (!pdfjsP) pdfjsP = import(new URL(PDFJS_DIR + 'pdf.min.mjs', document.baseURI).href).then(lib => {
      lib.GlobalWorkerOptions.workerSrc = new URL(PDFJS_DIR + 'pdf.worker.min.mjs', document.baseURI).href;
      return lib;
    }).catch(e => { pdfjsP = null; throw e; });
    return pdfjsP;
  }
  // OCR for screenshots, photos and scanned PDFs: Tesseract (WebAssembly) running in this browser, served from this site.
  // ~4.5 MB on first use, then cached. cacheMethod 'none' keeps the language model out of IndexedDB, and
  // workerBlobURL false loads the worker straight from vendor/ so worker-src stays 'self'.
  const OCR_DIR = 'vendor/tesseract-7.0.0/';
  let ocrP = null, ocrLog = null;
  function ocrWorker(){
    if (!ocrP){
      const abs = p => new URL(OCR_DIR + p, document.baseURI).href;
      ocrP = import(abs('tesseract.esm.min.js')).then(m => (m.default || m).createWorker('eng', 1, {
        workerPath: abs('worker.min.js'), corePath: abs('core'), langPath: abs('lang'), gzip: true,
        cacheMethod: 'none', workerBlobURL: false, logger: e => { if (ocrLog) ocrLog(e); } }))
        .catch(e => { ocrP = null; throw e; });
    }
    return ocrP;
  }
  async function ocrDone(){ if (!ocrP) return; const p = ocrP; ocrP = null; try { (await p).terminate(); } catch(e){} }
  // Words come back with boxes; rebuild lines the same way as PDF text (one row = one line, wide gaps = new column).
  async function ocrCanvas(canvas){
    const w = await ocrWorker();
    const { data } = await w.recognize(canvas, {}, { blocks: true, text: true });
    const items = [];
    (data.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => (p.lines || []).forEach(l => {
      const lb = l.bbox, h = Math.max(4, lb.y1 - lb.y0);
      (l.words || []).forEach(wd => { if (wd.confidence < 15 || !wd.text.trim()) return; const bb = wd.bbox;
        items.push({ str: wd.text, transform: [1, 0, 0, h, bb.x0, -lb.y1], width: bb.x1 - bb.x0 }); });
    })));
    return items.length ? QP.linesFromItems(items) : (data.text || '');
  }
  // Tesseract reads best with text about 20–40 px tall: enlarge small screenshots, shrink huge phone photos.
  async function imageCanvas(file){
    const bmp = await createImageBitmap(file);
    const long = Math.max(bmp.width, bmp.height);
    const k = long < 1600 ? Math.min(3, 2400 / long) : long > 3600 ? 3600 / long : 1;
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, c.width, c.height);
    if (bmp.close) bmp.close();
    return c;
  }
  async function pdfText(file, onPage){
    const lib = await loadPdfjs();
    const data = new Uint8Array(await file.arrayBuffer());
    const task = lib.getDocument({ data, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, enableXfa: false, stopAtErrors: false, verbosity: 0,
      wasmUrl: new URL(PDFJS_DIR + 'wasm/', document.baseURI).href });   // image decoders, for drawing scanned pages
    try {
      const doc = await task.promise;
      const pages = [], n = Math.min(doc.numPages, 6);
      for (let i = 1; i <= n; i++){
        const pg = await doc.getPage(i);
        pages.push(QP.linesFromItems((await pg.getTextContent()).items));
        pg.cleanup();
      }
      if (pages.join('').replace(/\s+/g, '').length > 40) return { text: pages.join('\n\f\n'), ocr: false };
      // no text layer: a scan. Draw each page (a Loan Estimate is 3 pages) and read it with OCR.
      const out = [], m = Math.min(doc.numPages, 4);
      for (let i = 1; i <= m; i++){
        if (onPage) onPage(i, m);
        const pg = await doc.getPage(i), vp = pg.getViewport({ scale: 2.5 });
        const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        await pg.render({ canvas: c, canvasContext: g, viewport: vp, background: '#fff' }).promise;
        pg.cleanup();
        out.push(await ocrCanvas(c));
        c.width = c.height = 0;
      }
      return { text: out.join('\n\f\n'), ocr: true };
    } finally { task.destroy(); }
  }
  const qr3 = v => Math.round(v * 1000) / 1000;
  // fill in what one number implies about another (points % ↔ $), and work out the comparison figures
  function qDerive(q){
    const d = {};
    d.ptsPct = q.ptsPct != null ? q.ptsPct : (q.ptsAmt != null && q.amount > 0 ? qr3(q.ptsAmt / q.amount * 100) : null);
    d.ptsAmt = q.ptsAmt != null ? q.ptsAmt : (q.ptsPct != null && q.amount > 0 ? q.amount * q.ptsPct / 100 : null);
    // on the form, A already includes the points; a typed quote's "lender fees" usually doesn't. Negative points are a credit.
    const pa = d.ptsAmt || 0;
    const fees = q.A == null && d.ptsAmt == null ? null : (q.A != null ? q.A + (q.kind === 'text' && pa > 0 ? pa : 0) : Math.max(0, pa)) + Math.min(0, pa);
    d.lenderCost = fees != null || q.credits != null ? (fees || 0) - (q.credits || 0) : null;
    if (q.amount > 0 && q.rate > 0){
      const n = (q.term || 30) * 12, r = q.rate / 100 / 12, pay = pmt(q.amount, q.rate / 100, n), k = Math.min(60, n);
      const bal = r ? q.amount * Math.pow(1 + r, k) - pay * (Math.pow(1 + r, k) - 1) / r : q.amount - pay * k;
      d.int5 = pay * k - (q.amount - bal);
      d.cost5 = d.int5 + (d.lenderCost || 0);
    } else { d.int5 = null; d.cost5 = null; }
    return d;
  }
  const Q_ROWS = [
    // [label, key, kind, best: 'low'|'high'|'', important on a Loan Estimate]
    ['Lender', 'lender', 'text'],
    ['Loan type', 'type', 'type'],
    ['Loan amount', 'amount', 'money'],
    ['Interest rate', 'rate', 'pct', 'low', 1],
    ['APR', 'apr', 'pct', 'low', 1],
    ['Points', 'ptsPct', 'pts', 'low', 1],
    ['Lender fees / origination (A)', 'A', 'money', 'low', 1],
    ['Lender credits', 'credits', 'money', 'high'],
    ['Total closing costs (J)', 'J', 'money', 'low', 1],
    ['Cash to close', 'ctc', 'money', 'low'],
    ['Monthly principal & interest', 'pi', 'money', 'low'],
    ['Est. total monthly payment', 'total', 'money', 'low'],
  ];
  const Q_CALC = [
    ['Lender fees after credits', 'lenderCost', 'low', ''],
    ['Interest + lender fees, first 5 years', 'cost5', 'low', 'hl'],
  ];
  const qFmt = (k, v) => v == null || v === '' ? '' : (k === 'rate' || k === 'apr' || k === 'ptsPct') ? String(qr3(v)) : Math.round(v).toLocaleString('en-US');
  function qCell(q, row){
    const [label, k, kind] = row, v = q[k];
    const miss = row[4] && q.kind !== 'text' && q.kind !== 'manual' && (v == null || v === '') ? ' miss' : '';
    if (kind === 'type') return `<select class="qin${q.type ? '' : ' miss'}" data-q="${q.id}" data-k="type" aria-label="${label}"><option value="">Pick…</option>${['fha', 'conv', 'va'].map(t => `<option value="${t}"${q.type === t ? ' selected' : ''}>${TYPES[t]}</option>`).join('')}</select>`;
    if (kind === 'text') return `<input class="qin qtxt" data-q="${q.id}" data-k="${k}" value="${escR(v || '')}" placeholder="lender name" aria-label="${label}" spellcheck="false">`;
    const pre = kind === 'money' ? '<i>$</i>' : '', suf = kind === 'pct' ? '<i>%</i>' : kind === 'pts' ? '<i>pts</i>' : '';
    return `<span class="qf${miss}">${pre}<input class="qin" data-q="${q.id}" data-k="${k}" inputmode="decimal" value="${qFmt(k, v)}" placeholder="—" aria-label="${label}">${suf}</span>` + (kind === 'pts' || k === 'A' || k === 'J' || k === 'total' ? `<span class="qsub" data-q="${q.id}" data-sub="${kind === 'pts' ? 'pts' : k}"></span>` : '');
  }
  function renderQuotes(){
    const wrap = $('qWrap'), tbl = $('qTbl');
    wrap.classList.toggle('hide', !QUOTES.length);
    if (!QUOTES.length){ tbl.innerHTML = ''; $('qNote').textContent = ''; return; }
    let h = `<tr><th></th>${QUOTES.map((q, i) => {
      const src = (q.kind === 'le' ? 'Loan Estimate' + (q.issued ? ' · issued ' + escR(q.issued) : '') : q.kind === 'cd' ? 'Closing Disclosure' : q.kind === 'manual' ? 'Typed in' : q.ocr ? 'Picture' : 'Pasted quote') + (q.ocr ? ' · read by OCR' : '');
      return `<th data-q="${q.id}">Quote ${i + 1}<span class="qsrc">${src}${q.lock ? ' · locked until ' + escR(q.lock) : ''}${q.option ? '<br>' + escR(q.option) : ''}</span></th>`;
    }).join('')}</tr>`;
    h += Q_ROWS.map(row => `<tr><td>${row[0]}</td>${QUOTES.map(q => `<td data-q="${q.id}" data-k="${row[1]}">${qCell(q, row)}</td>`).join('')}</tr>`).join('');
    h += Q_CALC.map(row => `<tr class="${row[3]}"><td>${row[0]}</td>${QUOTES.map(q => `<td class="qc" data-q="${q.id}" data-k="${row[1]}"></td>`).join('')}</tr>`).join('');
    h += `<tr class="qact"><td></td>${QUOTES.map(q => `<td data-q="${q.id}"><button type="button" class="btn sm primary quse" data-q="${q.id}">Use this quote</button><button type="button" class="btn sm qdel" data-q="${q.id}" aria-label="Remove quote">Remove</button></td>`).join('')}</tr>`;
    tbl.innerHTML = h;
    qRefresh();
  }
  // recompute the figures that depend on what's typed, without rebuilding the inputs (keeps focus while typing)
  function qRefresh(){
    const tbl = $('qTbl'); if (!QUOTES.length) return;
    const D = {}; QUOTES.forEach(q => { D[q.id] = qDerive(q); });
    const cell = (q, k) => tbl.querySelector(`td[data-q="${q.id}"][data-k="${k}"]`);
    const mark = (k, dir, get) => {
      const vals = QUOTES.map(q => get(q)).filter(v => v != null && isFinite(v));
      const best = vals.length >= 2 && Math.max(...vals) - Math.min(...vals) > 1e-9 ? (dir === 'high' ? Math.max(...vals) : Math.min(...vals)) : null;
      QUOTES.forEach(q => { const c = cell(q, k); if (c){ const v = get(q); c.classList.toggle('best', best != null && v != null && Math.abs(v - best) < 1e-9); } });
    };
    Q_ROWS.forEach(r => { if (r[3]) mark(r[1], r[3], q => r[1] === 'ptsPct' ? D[q.id].ptsPct : q[r[1]]); });
    Q_CALC.forEach(r => {
      QUOTES.forEach(q => { const c = cell(q, r[1]), v = D[q.id][r[1]]; c.textContent = v == null ? '—' : fmt0(v); });
      mark(r[1], r[2], q => D[q.id][r[1]]);
    });
    QUOTES.forEach(q => {
      const s = tbl.querySelector(`.qsub[data-q="${q.id}"]`); const d = D[q.id];
      if (s) s.textContent = d.ptsAmt < 0 ? 'credit ' + fmt0(-d.ptsAmt) + (q.ptsPct == null && d.ptsPct != null ? ' (' + qr3(d.ptsPct) + ' pts)' : '')
        : q.ptsPct == null && d.ptsPct != null ? qr3(d.ptsPct) + ' pts' : d.ptsAmt > 0 ? fmt0(d.ptsAmt) : '';
      const sub = (k, txt) => { const e = tbl.querySelector(`.qsub[data-q="${q.id}"][data-sub="${k}"]`); if (e) e.textContent = txt; };
      sub('A', q.aSum ? 'added up from the fee list' : q.kind === 'text' && q.A != null && d.ptsAmt > 0 ? '+ ' + fmt0(d.ptsAmt) + ' points' : '');
      sub('J', q.jSum ? 'added up from the fee list — check it' : '');
      sub('total', q.totalIncl ? 'incl. ' + q.totalIncl : '');
      const th = tbl.querySelector(`th[data-q="${q.id}"]`); if (th) th.classList.toggle('on', q.id === qUsing);
      tbl.querySelectorAll(`td[data-q="${q.id}"]`).forEach(c => c.classList.toggle('on', q.id === qUsing));
    });
    // notes under the table: what to check
    const notes = [];
    const amts = QUOTES.map(q => q.amount).filter(v => v > 0);
    if (amts.length >= 2 && Math.max(...amts) / Math.min(...amts) > 1.01) notes.push('The loan amounts differ, so the payments and 5-year figures aren’t a like-for-like comparison — ask each lender to quote the same price, down payment and loan type.');
    const types = new Set(QUOTES.map(q => q.type).filter(Boolean));
    if (types.size > 1) notes.push('These quotes are for different loan types; mortgage insurance and upfront fees differ between them.');
    if (QUOTES.some(q => q.arm)) notes.push('At least one quote is an adjustable rate; the 5-year figure assumes the starting rate holds.');
    if (QUOTES.some(q => q.kind !== 'text' && q.kind !== 'manual' && Q_ROWS.some(r => r[4] && (q[r[1]] == null || q[r[1]] === '')))) notes.push('Orange boxes couldn’t be read from the file — type them in from the Loan Estimate.');
    // rate × loan amount should give the monthly principal & interest; if not, one of them was probably misread
    QUOTES.forEach((q, i) => {
      if (!(q.amount > 0 && q.rate > 0 && q.pi > 0)) return;
      const exp = pmt(q.amount, q.rate / 100, (q.term || 30) * 12);
      if (Math.abs(q.pi - exp) / exp > 0.02) notes.push(`Quote ${i + 1}: the loan amount, rate and monthly principal & interest don’t add up (that rate and amount would be about ${fmt0(exp)} a month). One of them was probably misread or mistyped — check them.`);
    });
    if (QUOTES.some(q => q.ocr)) notes.push('Numbers read from pictures or scans can be off by a digit (an 8 read as a 3, a missing comma). Check each one against the original.');
    notes.push('“Interest + lender fees, first 5 years” is the interest you’d pay over 5 years plus the lender’s fees and points, minus lender credits. Title, taxes, insurance and escrow are left out because they don’t depend on which lender you pick.');
    $('qNote').innerHTML = notes.map(n => `<p>${escR(n)}</p>`).join('');
  }
  function qStatus(kind, msg){
    const el = $('qStatus');
    if (!msg){ el.innerHTML = ''; return; }
    el.insertAdjacentHTML('beforeend', `<div class="alert ${kind}">${escR(msg)}</div>`);
    while (el.children.length > 4) el.removeChild(el.firstChild);
  }
  // A pre-approval letter fills "Approved up to" in Lender pre-approval; it isn't a rate quote.
  function useLetter(pa, name, alsoQuote){
    const set = (id, v, ev) => { const el = $(id); el.value = v; el.dispatchEvent(new Event(ev || 'input', { bubbles: true })); };
    if (!$('preOn').checked){ $('preOn').checked = true; $('preOn').dispatchEvent(new Event('change', { bubbles: true })); }
    if (pa.type) set('preType', pa.type, 'change');
    if (pa.lender && !$('preLender').value.trim()) set('preLender', pa.lender);
    set('preAmtKind', pa.kind, 'change');
    set('preAmt', Math.round(pa.max).toLocaleString('en-US'));
    qStatus('good', `Read a pre-approval${pa.lender ? ' from ' + pa.lender : ''}${name ? ' (' + name + ')' : ''}: up to ${fmt0(pa.max)} ${pa.kind === 'loan' ? 'loan amount' : 'purchase price'}${pa.expires ? ', good until ' + pa.expires : ''}. It’s filled in under Lender pre-approval as “Approved up to”, so you’ll be warned if a home goes over it.${alsoQuote ? '' : ' A pre-approval isn’t a rate quote, so nothing was added to the comparison.'}`);
    $('preAmt').closest('.card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function takeText(text, name, ocr){
    const pa = QP.preapproval(text);
    let list = QP.parse(text, { ocr });
    if (pa && !list.some(q => q.rate != null)) list = [];
    if (list[0] && list[0].kind !== 'text') list = list.slice(0, 1);   // a Loan Estimate is one quote
    if (pa) useLetter(pa, name, list.length > 0);
    if (list.length){ list.forEach(q => { q.ocr = !!ocr; }); addQuotes(list, name, ocr); }
    return !!(pa || list.length);
  }
  function addQuotes(list, label, ocr){
    let added = 0;
    for (const q of list){
      if (QUOTES.length >= MAX_QUOTES){ qStatus('warn', `You can compare up to ${MAX_QUOTES} quotes at a time — remove one to add another.`); break; }
      q.id = ++qSeq; QUOTES.push(q); added++;
    }
    if (added){
      const q = list[0];
      const who = list.length > 1 ? `${added} rate options${q.lender ? ' from ' + q.lender : ''}` : (q.lender || 'a quote');
      qStatus(ocr ? 'warn' : 'good', ocr ? `Read ${who} from ${label || 'the picture'} with text recognition. It can misread digits, so check every number against the original.`
        : `Added ${who}${label ? ' (' + label + ')' : ''}. Check the numbers against the original and fix anything that’s off.`);
      renderQuotes();
    }
    return added;
  }
  function qBusy(msg){ const el = $('qBusy'); el.textContent = msg || ''; el.classList.toggle('hide', !msg); }
  let ocrFirst = true;
  function ocrProgress(what){
    return e => {
      if (e.status === 'loading tesseract core' || e.status === 'loading language traineddata'){
        if (ocrFirst) qBusy('Getting the text reader ready (about 4.5 MB, first time only)…');
      } else if (e.status === 'recognizing text'){ ocrFirst = false; qBusy(`Reading ${what()}… ${Math.round((e.progress || 0) * 100)}%`); }
    };
  }
  async function addFiles(files){
    let usedOcr = false;
    const shots = [];   // screenshots added together may be the pages of one Loan Estimate: read them all, then decide
    for (const f of files){
      const name = f.name.length > 40 ? f.name.slice(0, 37) + '…' : (f.name || 'pasted image');
      const isPdf = /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name);
      const isImg = /^image\//i.test(f.type) || /\.(png|jpe?g|webp|gif|bmp|heic|heif|avif)$/i.test(f.name);
      if (!isPdf && !isImg){ qStatus('warn', `${name} isn’t a PDF or a picture. Paste the text instead, or use “Type one in”.`); continue; }
      if (f.size > 25 * 1024 * 1024){ qStatus('warn', `${name} is over 25 MB. Try a smaller copy, or just the Loan Estimate pages.`); continue; }
      let what = 'the picture';
      ocrLog = ocrProgress(() => what);
      qBusy('Reading ' + name + '…');
      try {
        let text = '', ocr = false;
        if (isPdf){
          const r = await pdfText(f, (i, n) => { what = `page ${i} of ${n}`; usedOcr = true; qBusy(`Reading page ${i} of ${n}…`); });
          text = r.text; ocr = r.ocr;
        } else {
          let c;
          try { c = await imageCanvas(f); }
          catch(e){ qStatus('warn', `This browser can’t open ${name}${/heic|heif/i.test(f.type + f.name) ? ' (an iPhone HEIC photo)' : ''}. Take a screenshot of it, or save it as a JPEG or PNG, and add that.`); continue; }
          usedOcr = true;
          what = files.length > 1 ? name : 'the picture';
          shots.push({ name, text: await ocrCanvas(c) }); c.width = c.height = 0;
          continue;
        }
        if (!text.replace(/\s+/g, '').length) qStatus('warn', `Couldn’t find any text in ${name}. Use “Type one in” and copy the numbers from it.`);
        else if (!takeText(text, name, ocr)) qStatus('warn', `Couldn’t find a rate or costs in ${name}. Is it a Loan Estimate or a quote? You can add it with “Type one in”.`);
      } catch(e){
        try { console.warn('Quote reader:', e); } catch(_){}
        const n = e && e.name, msg = String(e && (e.message || e));
        qStatus('bad', n === 'PasswordException' ? `${name} is password-protected. Open it, save or print it as a new PDF without a password, and add that copy.`
          : n === 'InvalidPDFException' ? `${name} doesn’t look like a working PDF file.`
          : /WebAssembly|wasm|CompileError/i.test(msg) ? 'This browser couldn’t start the text reader (it needs WebAssembly). Try an up-to-date Chrome, Edge, Firefox or Safari, or use “Type one in”.'
          : /import|module|fetch|dynamically|NetworkError|Failed to load/i.test(msg) ? 'The reader couldn’t load. Check your connection and try again.'
          : `Couldn’t read ${name}. You can add it with “Type one in”.`);
      }
    }
    if (shots.length){
      const joint = shots.length > 1 ? QP.parse(shots.map(x => x.text).join('\n\f\n'), { ocr: true }) : [];
      const add = (list, label) => { list.forEach(q => { q.ocr = true; }); addQuotes(list, label, true); };
      if (joint.length === 1 && joint[0].kind !== 'text') add(joint, shots.length + ' pictures');
      else shots.forEach(x => {
        if (!x.text.replace(/\s+/g, '').length) qStatus('warn', `Couldn’t find any text in ${x.name}. Use “Type one in” and copy the numbers from it.`);
        else if (!takeText(x.text, x.name, true)) qStatus('warn', `Couldn’t find a rate or costs in ${x.name}. If it’s one page of a Loan Estimate, add all its pages together. Or use “Type one in”.`);
      });
    }
    qBusy(''); ocrLog = null;
    if (usedOcr) ocrDone();   // frees the ~100–200 MB the OCR engine holds; it reloads from the browser cache next time
  }
  function useQuote(q){
    const set = (id, v, ev) => { const el = $(id); el.value = v; el.dispatchEvent(new Event(ev || 'input', { bubbles: true })); };
    if (!$('preOn').checked){ $('preOn').checked = true; $('preOn').dispatchEvent(new Event('change', { bubbles: true })); }
    if (q.type){ set('preType', q.type, 'change'); }
    set('preLender', q.lender || '');
    if (q.rate > 0) set('preRate', String(qr3(q.rate)));
    const d = qDerive(q);
    set('prePoints', d.ptsPct != null ? String(qr3(Math.max(0, d.ptsPct))) : '');   // a credit isn't points you pay
    // Section J already counts the points (once, in the calculator) and lender credits. An FHA upfront MIP or VA funding
    // fee rolled into the loan is added by the calculator itself, so it comes out of J here.
    const uf = (q.type === 'fha' || q.type === 'va') && q.ufmip > 0 ? q.ufmip : 0;
    set('preCC', q.J > 0 ? Math.round(Math.max(0, q.J - uf)).toLocaleString('en-US') : '');
    qUsing = q.id; qRefresh();
    toast(`Using ${q.lender || 'this quote'} in the calculator${uf ? ' (upfront ' + (q.type === 'va' ? 'funding fee' : 'MIP') + ' taken out of closing costs — it’s added separately)' : ''}`, 3500);
    $('preOn').closest('.card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function clearQuotes(){
    QUOTES = []; qUsing = 0; renderQuotes(); qStatus('', '');
    $('qPasteTxt').value = ''; $('qPasteWrap').classList.add('hide');
  }
  // wiring
  // the file input has no id on purpose: inputs with ids are saved in localStorage, and a file input's value can't be restored
  $('quotesCard').querySelector('input[type=file]').addEventListener('change', e => { const files = [...e.target.files]; e.target.value = ''; addFiles(files); });
  $('qPasteBtn').addEventListener('click', () => { $('qPasteWrap').classList.remove('hide'); $('qPasteTxt').focus(); });
  $('qPasteCancel').addEventListener('click', () => { $('qPasteTxt').value = ''; $('qPasteWrap').classList.add('hide'); });
  $('qPasteGo').addEventListener('click', () => {
    const t = $('qPasteTxt').value; if (!t.trim()) return;
    if (!takeText(t, '', false)){ qStatus('warn', 'Couldn’t find a rate or costs in that text. You can add it with “Type one in”.'); return; }
    $('qPasteTxt').value = ''; $('qPasteWrap').classList.add('hide');
  });
  $('qBlankBtn').addEventListener('click', () => {
    if (addQuotes([{ kind: 'manual', lender: '', type: '' }], '')){
      const inp = $('qTbl').querySelector(`input[data-q="${qSeq}"][data-k="lender"]`); if (inp) inp.focus();
    }
  });
  $('qTbl').addEventListener('input', e => {
    const el = e.target, q = QUOTES.find(x => String(x.id) === el.dataset.q); if (!q) return;
    const k = el.dataset.k;
    if (k === 'lender' || k === 'type') q[k] = el.value;
    else {
      let v = parseFloat(el.value.replace(/[^0-9.]/g, ''));
      if (k === 'ptsPct' && /^\s*[-(]/.test(el.value)) v = -v;   // "-0.375" or "(0.375)" = a credit
      q[k] = el.value.trim() === '' || !isFinite(v) ? null : v;
      if (k === 'ptsPct') q.ptsAmt = null;
      if (k === 'A') q.aSum = false; if (k === 'J') q.jSum = false; if (k === 'total') q.totalIncl = '';
    }
    const box = el.closest('.qf'); if (box) box.classList.toggle('miss', false);
    if (k === 'type') el.classList.toggle('miss', !el.value);
    qRefresh();
  });
  $('qTbl').addEventListener('change', e => { const el = e.target; if (el.matches('input.qin:not(.qtxt)') && el.dataset.k !== 'rate' && el.dataset.k !== 'apr' && el.dataset.k !== 'ptsPct' && el.value.trim()){ const v = parseFloat(el.value.replace(/[^0-9.]/g, '')); if (isFinite(v)) el.value = Math.round(v).toLocaleString('en-US'); } });
  $('qTbl').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const q = QUOTES.find(x => String(x.id) === b.dataset.q); if (!q) return;
    if (b.classList.contains('quse')) useQuote(q);
    if (b.classList.contains('qdel')){ QUOTES = QUOTES.filter(x => x !== q); if (qUsing === q.id) qUsing = 0; renderQuotes(); }
  });
  // drag a PDF (or a block of text) onto the card
  const qCard = $('quotesCard');
  ['dragenter', 'dragover'].forEach(ev => qCard.addEventListener(ev, e => { e.preventDefault(); qCard.classList.add('drop'); }));
  ['dragleave', 'drop'].forEach(ev => qCard.addEventListener(ev, e => { if (ev === 'dragleave' && qCard.contains(e.relatedTarget)) return; qCard.classList.remove('drop'); }));
  qCard.addEventListener('drop', e => {
    e.preventDefault();
    const files = [...(e.dataTransfer && e.dataTransfer.files || [])];
    if (files.length) return addFiles(files);
    const t = e.dataTransfer && e.dataTransfer.getData('text/plain');
    if (t){ $('qPasteWrap').classList.remove('hide'); $('qPasteTxt').value = t; }
  });
  document.addEventListener('paste', e => {
    const imgs = [...(e.clipboardData && e.clipboardData.files || [])].filter(f => /^image\//.test(f.type));
    if (!imgs.length) return;
    const t = e.target;
    if (!(qCard.contains(t) || t === document.body || !t.closest || !t.closest('input, select, textarea, [contenteditable]'))) return;
    e.preventDefault(); $('qPasteWrap').classList.add('hide'); addFiles(imgs);
  });
  window.addEventListener('beforeunload', e => { if (QUOTES.length && !newerPending){ e.preventDefault(); e.returnValue = ''; } });

  // ---------- wiring ----------
  Object.entries(RATE_ID).forEach(([t,id]) => $(id).addEventListener('input', () => { rateCustom[t] = true; }));
  $('confLimit').addEventListener('input', () => { confCustom = true; });
  $('confLimit').addEventListener('blur', () => applyMarket());
  $('units').addEventListener('change', () => { applyMarket(); calc(); });
  $('dpaState').addEventListener('change', () => { populateAreas(); });
  $('dpaAmt').addEventListener('input', () => { if (dpaSel && $('preProg').value) $('preProg').value = 'other'; dpaSel = null; });   // a typed amount = assistance that isn't one of the listed programs
  $('preOn').addEventListener('change', () => {
    if ($('preOn').checked){ if (!$('preRate').value.trim() && !$('preLender').value.trim()) $('preType').value = loanType; setType($('preType').value, true); }
    else clearPreapproval();
  });
  $('preType').addEventListener('change', () => { setType($('preType').value, true); });
  $('preDpa').addEventListener('input', () => { preDpaAuto = false; });
  $('preRate').addEventListener('input', () => { preRateAuto = false; });
  $('preLenderSel').addEventListener('change', () => {
    const v = $('preLenderSel').value;
    if (v === '__other'){ $('preLender').value = ''; syncVis(); calc(); setTimeout(() => $('preLender').focus(), 0); }
    else { $('preLender').value = v; syncVis(); calc(); }
  });
  $('dpaProg').addEventListener('change', () => {
    const v = $('dpaProg').value;
    if (v) useProgram(v); else { dpaSel = null; syncVis(); calc(); }   // "Enter my own" keeps whatever is typed
  });
  $('preProg').addEventListener('change', () => {
    const v = $('preProg').value;
    if (v && v !== 'other') useProgram(v);
    else { dpaSel = null; $('dpaAmt').value = v === 'other' && num($('preDpa')) > 0 ? $('preDpa').value : '0'; syncVis(); calc(); }
  });
  $('dpaType').addEventListener('change', () => { if (dpaSel && $('dpaType').value!==dpaSel.type) dpaSel = null; });
  $('term').addEventListener('change', applyMarket);
  const inputs = [...document.querySelectorAll('input, select')].filter(el => el.id);
  const DEFAULTS = {};
  // Starting values come from the page's HTML, not from what's in the fields now: some browsers refill fields on reload or Back,
  // which would bring cleared inputs back. Saved inputs (load) are the only thing that restores a visitor's entries.
  const htmlDefault = el => el.type==='checkbox' ? el.defaultChecked
    : el.tagName==='SELECT' ? (([...el.options].find(o => o.defaultSelected) || el.options[0] || { value:'' }).value) : el.defaultValue;
  inputs.forEach(el => {
    DEFAULTS[el.id] = htmlDefault(el);
    if (el.type==='checkbox') el.checked = DEFAULTS[el.id]; else el.value = DEFAULTS[el.id];
    el.setAttribute('autocomplete', 'off');   // stops the browser from saving and refilling field contents on Back/reload
    el.addEventListener(el.tagName==='SELECT'||el.type==='checkbox' ? 'change' : 'input', () => { syncVis(); calc(); });
    if (el.hasAttribute('data-money')){
      if (!el.hasAttribute('inputmode')) el.inputMode = 'numeric';
      el.addEventListener('beforeinput', () => { el._before = el.value; });
      el.addEventListener('input', e => liveMoney(el, e));
      el.addEventListener('blur', () => moneyFormat(el));
    }
  });

  // ---------- clear a field when it's entered; put the old value back if nothing was typed ----------
  // Works for every text/number field, including closing-cost rows added later. The old value shows as a
  // placeholder while the field is empty. Typing anything (even deleting back to blank) keeps the new value.
  // Escape puts the original value back.
  const CLEARABLE = 'input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=hidden]):not([type=file])';
  let clr = null;   // { el, val, ph, edited }
  document.addEventListener('focusin', e => {
    const el = e.target; if (!el.matches || !el.matches(CLEARABLE) || el.readOnly || el.disabled) return;
    if (clr && clr.el === el) return;
    if (el.value === ''){ clr = null; return; }
    clr = { el, val: el.value, ph: el.getAttribute('placeholder'), edited: false };
    el.placeholder = el.value; el.value = '';
  });
  document.addEventListener('input', e => { if (clr && e.target === clr.el) clr.edited = true; }, true);
  document.addEventListener('focusout', e => {
    if (!clr || e.target !== clr.el) return;
    const { el, val, ph, edited } = clr; clr = null;
    if (ph === null) el.removeAttribute('placeholder'); else el.placeholder = ph;
    if (!edited) el.value = val;     // left without typing: nothing changed, so no recalculation needed
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !clr || e.target !== clr.el) return;
    const { el, val, edited } = clr;
    el.value = val; clr.edited = false;
    if (edited) el.dispatchEvent(new Event('input', { bubbles: true }));
    el.blur();
  });

  $('copyBtn').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(lastSummary); toast('Summary copied'); }
    catch(e){ toast('Copy blocked by browser'); }
  });
  // Puts every field back to its starting value and drops this browser's saved inputs.
  function clearAll(msg, ms){
    try { localStorage.removeItem(STORE); sessionStorage.removeItem('home-calc-cleared'); } catch(e){}
    firstAt = 0;   // the 48-hour clock starts again with the next thing they enter
    Object.entries(DEFAULTS).forEach(([id,v]) => { const el=$(id); if(!el) return; if (el.type==='checkbox') el.checked=v; else el.value=v; });
    setSeg('ccMode','itemize'); setSeg('taxMode','pct'); setSeg('cmpMode','mine'); setIncomePer('yr', false); setInsPer('mo', false); downDriver='pct'; ITEMS = freshItems();
    preDpaAuto = false; preRateAuto = false; preLenderListId = ''; Object.assign(preSet, { rate:null, points:false, cc:false, dpa:false }); preLock();
    setType('fha', false);
    rateCustom = { fha:false, va:false, conv:false }; confCustom = false; applyMarket();
    dpaSel = null; pendingArea = ''; pendingSel = ''; optSel = {};
    zipFill = {}; zipBlock = {}; zipSel = ''; zipLast = ''; zipWarnOpen = false;
    const zc = $('zipCounty'); zc.innerHTML = ''; delete zc.dataset.key; $('zipCountyWrap').classList.add('hide'); $('zipHint').textContent = ''; renderZipWarn([]);
    populateAreas(); clearQuotes();
    syncVis(); calc(); toast(msg, ms);
  }
  $('resetBtn').addEventListener('click', () => clearAll('Reset'));
  $('clearBtn').addEventListener('click', () => { clearAll('All fields cleared'); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  let toastT = 0;
  function toast(t, ms){ const el=$('toast'); el.textContent=t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(()=>el.classList.remove('show'), ms || 1400); }

  function save(){
    try {
      const s = { ver: CODE_VER, at: Date.now(), first: firstAt || null, data: savedData, preDpaAuto, preRateAuto, zip: { fill: zipFill, block: zipBlock, sel: zipSel }, seg:segState, downDriver, loanType, rateCustom, confCustom, dpaSel: dpaSel ? dpaSel.id : pendingSel || null, optSel, items: ITEMS, v:{} };
      inputs.forEach(el => s.v[el.id] = el.type==='checkbox' ? el.checked : el.value);
      localStorage.setItem(STORE, JSON.stringify(s));
    } catch(e){}
  }
  function load(){
    try {
      ['home-calc-keys', 'home-calc-lookups', 'home-calc-v2', 'fha-calc-v1'].forEach(k => localStorage.removeItem(k));
      const s = JSON.parse(localStorage.getItem(STORE) || 'null'); if (!s) return;
      if (s.ver !== CODE_VER || expired(s)){
        clearedReason = s.ver !== CODE_VER ? 'updated' : 'idle';
        localStorage.removeItem(STORE);
        return;
      }
      Object.entries(s.v||{}).forEach(([id,v]) => { const el=$(id); if(!el) return; if (el.type==='checkbox') el.checked=v; else el.value=v; });
      inputs.forEach(el => { if (el.hasAttribute('data-money') && el.value) moneyFormat(el); });   // saved mid-typing values come back with their commas
      if (Array.isArray(s.items) && s.items.length) ITEMS = s.items;
      if (s.zip){ zipFill = s.zip.fill || {}; zipBlock = s.zip.block || {}; zipSel = s.zip.sel || ''; zipLast = String((s.v||{}).zip || '').replace(/\D/g,'').slice(0,5); }
      if (s.seg){ setSeg('ccMode', s.seg.ccMode||'itemize'); setSeg('taxMode', s.seg.taxMode||'pct'); setSeg('cmpMode', s.seg.cmpMode||'mine'); setIncomePer(s.seg.incomePer||'yr', false); setInsPer(s.seg.insPer||'mo', false); }
      if (s.downDriver) downDriver = s.downDriver;
      if (s.loanType && TYPES[s.loanType]) loanType = s.loanType;
      if (s.rateCustom) rateCustom = Object.assign(rateCustom, s.rateCustom);
      preDpaAuto = !!s.preDpaAuto; preRateAuto = !!s.preRateAuto; firstAt = s.first || 0; savedData = s.data || null;
      if (typeof s.confCustom==='boolean') confCustom = s.confCustom;
      if (s.v && s.v.dpaArea) pendingArea = s.v.dpaArea;
      if (s.optSel && typeof s.optSel === 'object') optSel = s.optSel;
      if (s.dpaSel){ dpaSel = findProg(s.dpaSel); if (!dpaSel) pendingSel = s.dpaSel; }   // newer programs only exist in dpa.json, which loads later
    } catch(e){}
  }

  // A tab left open past the idle limit starts fresh when it's next looked at.
  function checkIdle(){
    try {
      const s = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (expired(s)){ localStorage.removeItem(STORE); try { sessionStorage.setItem('home-calc-cleared', 'idle'); } catch(e){} location.reload(); }
    } catch(e){}
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkIdle(); });
  window.addEventListener('pageshow', e => { if (e.persisted) checkIdle(); });   // page brought back from the browser's Back/Forward cache
  // The 48-hour clock starts with the visitor's first entry: typing or picking in a field, or switching a loan type or toggle.
  const touched = () => { if (!firstAt) firstAt = Date.now(); };
  ['input', 'change'].forEach(ev => document.addEventListener(ev, e => { if (e.target.matches && e.target.matches('input, select, textarea')) touched(); }, true));
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.typeseg button, .seg button, .perseg button, #itemsWrap .btn, #itemsTbl .x')) touched(); }, true);
  // A data file finished loading. If the inputs were made with an older version of it, keep them, recalculate with the
  // new numbers and clear only what goes stale: a lender rate or pre-approval the visitor typed in.
  function noteData(key, ver){
    if (!ver) return;
    dataNow[key] = ver;
    const old = savedData && savedData[key];
    savedData = Object.assign({}, savedData, { [key]: ver });
    if (old && old !== ver && firstAt && key !== 'h') dataChanged();
  }
  let freshT = 0, freshCleared = false;
  function dataChanged(){
    if (clearLenderNumbers()) freshCleared = true;
    clearTimeout(freshT);
    freshT = setTimeout(() => {     // rates.json and dpa.json land one after the other: one note for both
      toast(`Rates updated ${fmtDate(String(CFG.updatedAt || '').slice(0, 10))}. Your numbers were recalculated.${freshCleared ? ' The lender rate or pre-approval you typed was cleared, so enter it again if it still holds.' : ''}`, freshCleared ? 8000 : 5000);
      freshCleared = false;
    }, 600);
  }
  // Clears a typed rate and the pre-approval card. Returns true if there was anything the visitor had typed.
  function clearLenderNumbers(){
    let had = Object.keys(RATE_ID).some(t => rateCustom[t] && preSet.rate !== t);
    if ($('preOn').checked){
      const typed = ['preAmt','preCC','prePoints','preLender'].some(id => $(id).value.trim()) || (!preRateAuto && $('preRate').value.trim()) || (!preDpaAuto && $('preDpa').value.trim());
      had = had || !!typed;
      $('preOn').checked = false; clearPreapproval();
      ['preAmt','preCC','prePoints','preRate','preDpa','preLender'].forEach(id => { $(id).value = ''; });
      preRateAuto = false; preDpaAuto = false;
    }
    rateCustom = { fha:false, va:false, conv:false };
    Object.keys(RATE_ID).forEach(t => { $(RATE_ID[t]).value = startRate(t).rate; });   // even a rate box that still has the cursor in it
    applyMarket(); syncVis(); calc();
    return had;
  }
  // The assistance list changed: keep the chosen program with its current terms, or drop it if it no longer exists.
  function useDpaData(j){
    const old = savedData && savedData.d, gone = () => { $('dpaAmt').value = '0'; };
    DPA = j;
    const area = $('dpaArea').value; dpaFailed = false; populateStates(); pendingArea = area || pendingArea; populateAreas();
    const id = dpaSel ? dpaSel.id : pendingSel; pendingSel = '';
    if (id){
      dpaSel = findProg(id);
      if (!dpaSel) gone();
      else if (old && old !== j.updatedAt){
        const p = forLoan(dpaSel); $('dpaType').value = p.type;
        if (p.forgiveYears) $('dpaForgive').value = p.forgiveYears;
        if (p.rate != null) $('dpaRate').value = p.rate;
        if (p.termYears) $('dpaTerm').value = p.termYears;
      }
    }
    noteData('d', j.updatedAt); renderRateInfo(); syncVis(); calc();
  }
  // Loads the assistance list, and keeps trying if it fails. Until it loads the page shows no programs.
  let dpaTry = 0;
  function loadDpa(){
    clearTimeout(dpaTry);
    fetch('dpa.json', { cache:'no-store' })
      .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(j => { if (!j || !j.states) throw new Error('bad'); if (DPA.stub) useDpaData(j); })
      .catch(() => { if (!DPA.stub) return; dpaFailed = true; renderDpa(); dpaTry = setTimeout(loadDpa, 20000); });
  }
  function useRateData(j){ CFG = j; online = true; noteData('r', j.updatedAt); applyMarket(); calc(); }
  // Open tab: newer data is loaded in place, without a reload; newer code clears the inputs and reloads the page.
  let lastEntry = 0;
  document.addEventListener('input', () => { lastEntry = Date.now(); }, true);
  let newerAt = 0;
  async function checkNewer(){
    if (!online || Date.now() - newerAt < 60000) return;
    if (Date.now() - lastEntry < 10000){ setTimeout(checkNewer, 12000); return; }   // don't change numbers under someone who's typing
    newerAt = Date.now();
    let reason = '';
    try {
      const r = await fetch('rates.json', { cache:'no-store' }).then(x => x.ok ? x.json() : null).catch(() => null);
      if (r && r.rates && r.program && r.updatedAt && dataNow.r && r.updatedAt !== dataNow.r){   // every data refresh updates rates.json
        const d = await fetch('dpa.json', { cache:'no-store' }).then(x => x.ok ? x.json() : null).catch(() => null);
        if (d && d.states && d.updatedAt !== dataNow.d) useDpaData(d);
        useRateData(r);
      }
      if (!reason){
        const t = await fetch(location.href.split('#')[0], { cache:'no-store' }).then(x => x.ok ? x.text() : '').catch(() => '');
        if (t && SCRIPT_V){ const m = t.match(/app\.js\?v=([0-9a-f]+)/); if (m && m[1] !== SCRIPT_V) reason = 'updated'; }
        else if (t){
          const sc = [...new DOMParser().parseFromString(t, 'text/html').scripts].find(x => x.textContent.includes("const STORE = 'home-calc-v3'"));
          if (sc && fingerprint(sc.textContent) !== CODE_VER) reason = 'updated';
        }
      }
    } catch(e){}
    if (reason && QUOTES.length){   // reloading would wipe the quotes being compared: tell them instead
      if (!newerToast){ newerToast = true; toast('A newer version of the calculator is out. Reload the page when you’re done comparing quotes.', 7000); }
      return;
    }
    if (reason){ newerPending = true; try { localStorage.removeItem(STORE); if (firstAt) sessionStorage.setItem('home-calc-cleared', reason); } catch(e){} location.reload(); }
  }
  function checkAll(){ checkIdle(); checkNewer(); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkNewer(); });
  window.addEventListener('pageshow', e => { if (e.persisted) checkNewer(); });
  window.addEventListener('focus', checkAll);
  setInterval(checkAll, 15 * 60 * 1000);

  addHelpButtons();
  populateStates();
  load();
  try { const r = sessionStorage.getItem('home-calc-cleared'); if (r){ clearedReason = clearedReason || r; sessionStorage.removeItem('home-calc-cleared'); } } catch(e){}
  if (clearedReason) setTimeout(() => {
    const el = $('toast');
    el.textContent = CLEARED_MSG[clearedReason] || CLEARED_MSG.idle;
    el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 5000);
  }, 300);
  populateAreas();
  setType(loanType, false);
  applyMarket();
  calc();
  fetch('help.json', { cache:'no-store' }).then(r => r.ok ? r.json() : null).then(j => { if (j && j.items){ HELP = j; noteData('h', j.updatedAt); } }).catch(() => {});
  loadDpa();
  fetch('state-rates.json').then(r => r.ok ? r.json() : null).then(j => { if (j && j.states){ STATE_RATES = j; applyMarket(); calc(); } }).catch(() => {});
  fetch('rates.json', { cache:'no-store' })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(j => { if (!j || !j.rates || !j.program) throw new Error('bad data'); useRateData(j); })
    .catch(() => { online = false; renderRateInfo(); });
})();
