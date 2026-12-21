"""Builds public/state-rates.json from the public HMDA loan file (every reported US home-purchase loan for one year).

HMDA has no credit scores or lock dates, so the measure is each loan's "rate spread": its APR minus the average prime
offer rate on the day it was locked. That removes the market's day-to-day moves and counts points and fees.
Loans are compared only with similar ones (same loan type, down payment, loan size and debt-to-income group):
  state   - how far a state's typical loan sits from the national one, comparing each lender with itself across states
  lenders - how far lenders in the state sit from one another (25th to 75th percentile, weighted by loans)
"""
import json, sys, urllib.request, datetime, zipfile, shutil, tempfile
import numpy as np, pandas as pd
YEAR = int(sys.argv[1]) if len(sys.argv) > 1 else datetime.date.today().year - 1
OUT = sys.argv[2] if len(sys.argv) > 2 else 'public/state-rates.json'
URL = f'https://files.ffiec.cfpb.gov/static-data/snapshot/{YEAR}/{YEAR}_public_lar_csv.zip'
COLS = ['lei','state_code','conforming_loan_limit','loan_type','lien_status','reverse_mortgage','open-end_line_of_credit','action_taken','loan_purpose',
        'business_or_commercial_purpose','loan_amount','combined_loan_to_value_ratio','rate_spread','loan_term',
        'occupancy_type','total_units','construction_method','debt_to_income_ratio']
STATES = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split()
TYPE = {1:'conv', 2:'fha', 3:'va'}
num = lambda s: pd.to_numeric(s, errors='coerce')
def dti(s):
    m = {'<20%':10,'20%-<30%':25,'30%-<36%':33,'50%-60%':55,'>60%':65}
    return num(s.map(m).fillna(s))
req = urllib.request.Request(URL, headers={'User-Agent':'home-calculator-site data build (github.com/stevedamaske/home-calculator-site)'})
parts, n = [], 0
tmp = tempfile.TemporaryFile()
with urllib.request.urlopen(req, timeout=1800) as r: shutil.copyfileobj(r, tmp, 1<<20)
z = zipfile.ZipFile(tmp)
with z.open(next(x for x in z.namelist() if x.endswith('.csv'))) as r:
    for c in pd.read_csv(r, usecols=lambda c: c.replace('-','_') in {x.replace('-','_') for x in COLS}, dtype=str, chunksize=400_000):
        n += len(c); c.columns = [x.replace('-','_') for x in c.columns]
        k = c[(c.action_taken=='1')&(c.loan_purpose=='1')&(c.lien_status=='1')&(c.occupancy_type=='1')&(c.total_units=='1')&(c.construction_method=='1')&(c.reverse_mortgage!='1')
              &(c.open_end_line_of_credit!='1')&(c.business_or_commercial_purpose!='1')&(c.conforming_loan_limit=='C')
              &(c.loan_term=='360')&c.state_code.isin(STATES)&c.loan_type.isin(['1','2','3'])]
        parts.append(pd.DataFrame({'lei':k.lei,'st':k.state_code,'t':k.loan_type.astype(int).map(TYPE),'amt':num(k.loan_amount),
            'ltv':num(k.combined_loan_to_value_ratio),'sp':num(k.rate_spread),'dti':dti(k.debt_to_income_ratio)}))
d = pd.concat(parts).dropna(); print('rows read', n, 'used', len(d))
d = d[(d.sp>-3)&(d.sp<5)&(d.ltv>20)&(d.ltv<=106)]
d['lb'] = pd.cut(d.ltv,[0,60,70,75,80,85,90,95,97,110]).cat.codes
d['ab'] = pd.cut(d.amt,[0,1e5,1.5e5,2e5,2.5e5,3e5,4e5,5e5,1e7]).cat.codes
d['db'] = pd.cut(d.dti,[0,20,30,36,43,45,50,100]).cat.codes
out, rep = {}, []
for t, g in d.groupby('t'):
    # above 80% LTV a conventional APR includes PMI, which depends on credit score; leave those loans out of the comparison
    if t=='conv': g = g[g.ltv<=80]
    g = g.copy()
    g['r'] = g.sp - g.groupby(['lb','ab','db']).sp.transform('median')
    g['r'] -= g.r.median()
    raw = g.groupby('st').r.median()
    big = g[g.groupby('lei').st.transform('nunique')>=5].copy()      # lenders working in several states
    s = pd.Series(0.0, index=STATES)
    for _ in range(30):                                                # lender effect and state effect, fitted in turn
        le = (big.r - big.st.map(s)).groupby(big.lei).transform('mean'); s2 = (big.r - le).groupby(big.st).mean().reindex(STATES).fillna(0)
        s2 -= np.average(s2, weights=big.st.value_counts().reindex(STATES).fillna(0)); done = (s2-s).abs().max()<1e-4; s = s2
        if done: break
    L = g.groupby(['st','lei']).r.agg(['mean','size']).reset_index(); L = L[L['size']>=25]
    def q(x, p): x = x.sort_values('mean'); c = x['size'].cumsum()/x['size'].sum(); return float(x['mean'][c>=p].iloc[0])
    for st in STATES:
        x = L[L.st==st]; m = int((g.st==st).sum())
        lo, hi = (q(x,.25), q(x,.75)) if len(x)>=5 else (None,None)
        out.setdefault(st,{})[t] = {'n':m,'lenders':int(len(x)),'state':round(float(s[st]),3),'raw':round(float(raw.get(st,np.nan)),3),
                                    'lo':None if lo is None else round(lo,3),'hi':None if hi is None else round(hi,3)}
    x = L.groupby('lei').apply(lambda y: pd.Series({'mean':np.average(y['mean'],weights=y['size']),'size':y['size'].sum()}))
    out.setdefault('US',{})[t] = {'n':int(len(g)),'lenders':int(len(x)),'state':0,'raw':0,'lo':round(q(x,.25),3),'hi':round(q(x,.75),3)}
json.dump({'year':YEAR,'updatedAt':str(datetime.date.today()),'source':{'name':f'HMDA {YEAR} (FFIEC / CFPB)','url':'https://ffiec.cfpb.gov/data-publication/'},'states':out}, open(OUT,'w'), indent=1)
