"""Builds public/state-rates.json from the public HMDA loan files (every reported US home-purchase loan), two years.

Loans are compared only with similar ones: same loan type and down payment, loan size and debt-to-income group.
HMDA has no credit scores and no lock dates, so two measures are used and must agree:
  spread - APR minus the average prime offer rate on the lock day (free of market moves, but includes fees)
  rate   - the note rate itself, with discount points counted at 0.25% per point (free of fees, but not of timing)
Each lender is compared with itself across states, so a state isn't marked up just because pricier lenders work there.
  adj    - points to add to the national rate. Set only when all four readings (2 measures x 2 years) point the same way
           and average at least 0.05; it's the average of the two note-rate readings. Otherwise 0.
  lo, hi - how far the middle half of buyers sit from their state's typical similar loan (spread measure, latest year)
"""
import json, sys, urllib.request, datetime, zipfile, shutil, tempfile
import numpy as np, pandas as pd
YEAR = int(sys.argv[1]) if len(sys.argv) > 1 else datetime.date.today().year - 1
OUT = sys.argv[2] if len(sys.argv) > 2 else 'public/state-rates.json'
COLS = {'lei','state_code','conforming_loan_limit','loan_type','lien_status','reverse_mortgage','open_end_line_of_credit','action_taken',
        'loan_purpose','business_or_commercial_purpose','loan_amount','combined_loan_to_value_ratio','rate_spread','interest_rate',
        'discount_points','loan_term','occupancy_type','total_units','construction_method','debt_to_income_ratio'}
STATES = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split()
TYPE = {'1':'conv', '2':'fha', '3':'va'}
num = lambda s: pd.to_numeric(s, errors='coerce')
def dti(s):
    m = {'<20%':10,'20%-<30%':25,'30%-<36%':33,'50%-60%':55,'>60%':65}
    return num(s.map(m).fillna(s))

def load(year):
    url = f'https://files.ffiec.cfpb.gov/static-data/snapshot/{year}/{year}_public_lar_csv.zip'
    req = urllib.request.Request(url, headers={'User-Agent':'home-calculator-site data build (github.com/stevedamaske/home-calculator-site)'})
    parts, n = [], 0
    with tempfile.TemporaryFile() as tmp:
        with urllib.request.urlopen(req, timeout=1800) as r: shutil.copyfileobj(r, tmp, 1<<20)
        z = zipfile.ZipFile(tmp)
        with z.open(next(x for x in z.namelist() if x.endswith('.csv'))) as r:
            for c in pd.read_csv(r, usecols=lambda c: c.replace('-','_') in COLS, dtype=str, chunksize=400_000):
                n += len(c); c.columns = [x.replace('-','_') for x in c.columns]
                assert COLS <= set(c.columns), COLS - set(c.columns)
                k = c[(c.action_taken=='1')&(c.loan_purpose=='1')&(c.lien_status=='1')&(c.occupancy_type=='1')&(c.total_units=='1')
                      &(c.construction_method=='1')&(c.reverse_mortgage!='1')&(c.open_end_line_of_credit!='1')
                      &(c.business_or_commercial_purpose!='1')&(c.conforming_loan_limit=='C')&(c.loan_term=='360')
                      &c.state_code.isin(STATES)&c.loan_type.isin(list(TYPE))]
                parts.append(pd.DataFrame({'lei':k.lei,'st':k.state_code,'t':k.loan_type.map(TYPE),'amt':num(k.loan_amount),
                    'ltv':num(k.combined_loan_to_value_ratio),'sp':num(k.rate_spread),'rt':num(k.interest_rate),
                    'pts':num(k.discount_points).fillna(0),'dti':dti(k.debt_to_income_ratio)}))
    d = pd.concat(parts).dropna()
    d = d[(d.sp>-3)&(d.sp<5)&(d.rt>2)&(d.rt<12)&(d.ltv>20)&(d.ltv<=106)&(d.amt>0)]
    d['rt'] += 0.25*(d.pts/d.amt*100).clip(0,5)
    d['lb'] = pd.cut(d.ltv,[0,60,70,75,80,85,90,95,97,110]).cat.codes
    d['ab'] = pd.cut(d.amt,[0,1e5,1.5e5,2e5,2.5e5,3e5,4e5,5e5,1e7]).cat.codes
    d['db'] = pd.cut(d.dti,[0,20,30,36,43,45,50,100]).cat.codes
    print(year, 'rows read', n, 'used', len(d), flush=True)
    return d

def effects(g, col):
    """state effect with each lender compared with itself across states"""
    r = g[col] - g.groupby(['lb','ab','db'])[col].transform('median')
    big = g.assign(r=r.clip(-1.5,1.5))[g.groupby('lei').st.transform('nunique')>=5]
    s, w = pd.Series(0.0, index=STATES), big.st.value_counts().reindex(STATES).fillna(0)
    for _ in range(60):
        le = (big.r - big.st.map(s)).groupby(big.lei).transform('mean')
        s2 = (big.r - le).groupby(big.st).mean().reindex(STATES).fillna(0); s2 -= np.average(s2, weights=w)
        done = (s2-s).abs().max() < 1e-4; s = s2
        if done: break
    return s

E, last = {}, None
for y in (YEAR-1, YEAR):
    d = load(y)
    # above 80% LTV a conventional APR includes PMI, which depends on credit score; leave those loans out
    d = d[(d.t!='conv')|(d.ltv<=80)]
    for t, g in d.groupby('t'):
        for col in ('sp','rt'): E[y,t,col] = effects(g, col)
    last = d
out = {}
for t, g in last.groupby('t'):
    r = g.sp - g.groupby(['lb','ab','db']).sp.transform('median'); r -= r.groupby(g.st).transform('median')
    k = pd.DataFrame({(y,c):E[y,t,c] for y in (YEAR-1,YEAR) for c in ('sp','rt')})
    print(t, 'year-to-year correlation: spread %.2f, rate %.2f; spread vs rate %.2f' % (k[YEAR-1,'sp'].corr(k[YEAR,'sp']), k[YEAR-1,'rt'].corr(k[YEAR,'rt']), k[YEAR,'sp'].corr(k[YEAR,'rt'])))
    for st in STATES:
        v, x = k.loc[st], r[g.st==st]
        same = (v>0).all() or (v<0).all(); a = float((v[YEAR-1,'rt']+v[YEAR,'rt'])/2)
        out.setdefault(st,{})[t] = {'adj': round(a,2) if same and abs(v.mean())>=.05 and abs(a)>=.05 and len(x)>=500 else 0, 'n':int(len(x)),
                                    'lo':round(float(x.quantile(.25)),2), 'hi':round(float(x.quantile(.75)),2)}
        print(t, st, ' '.join(f'{q:+.2f}' for q in v), out[st][t])
json.dump({'years':[YEAR-1,YEAR],'updatedAt':str(datetime.date.today()),'source':{'name':f'HMDA {YEAR-1}–{YEAR} (FFIEC / CFPB)','url':'https://ffiec.cfpb.gov/data-publication/'},'states':out}, open(OUT,'w'), indent=1, ensure_ascii=False)
