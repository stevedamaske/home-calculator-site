#!/bin/bash
[ -x "$0" ] || chmod a+x "$0"
A="home-calculator-site data build (github.com/stevedamaske/home-calculator-site)"
for u in "https://ffiec.cfpb.gov/v2/data-browser-api/view/aggregations?states=WY&years=2025&actions_taken=1&loan_purposes=1" \
 "https://files.ffiec.cfpb.gov/static-data/snapshot/2025/2025_public_lar_csv.zip" \
 "https://s3.amazonaws.com/cfpb-hmda-public/prod/snapshot-data/2025/2025_public_lar_csv.zip" \
 "https://singlefamily.fanniemae.com/media/9391/display"; do
 echo "== $u"; curl -sS -A "$A" -r 0-600 -D - "$u" | head -c 1500 | tr -d '\0' | strings | head -40; echo
done
