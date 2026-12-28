# Row-Path Stock Inflation — isolated repro

Single-file reproduction for the Hygraph Creator Program pitch
"Row-Path Stock Inflation in Hygraph: Why Bundle Joins Inflate Totals
by 2.0x-2.8x, Never by a Fixed Multiplier". Self-initiated sample by
Ali (GitHub Sisca876); no published byline yet.
All ratio, availability-40, and scale numbers below are from an
OFFLINE synthetic fixture (Mug 100, Shirt 40); no live Hygraph
project was queried for those ratios or scale figures. Live proof
is labelled separately below.
Ratio audit (all OFFLINE configs): 280/140=2.0x, 400/150=2.67x,
490/175=2.8x, 630/235=2.68x, scale 15347/6275=2.45x -- every ratio
inside the title's 2.0x-2.8x range, none fixed. The live consumer
report ratio is 280/140=2.0x only; the range is offline.

## Run

Requires Node.js only (tested v24.22.1, 28 Dec 2026). No dependencies,
no Hygraph account, no token, no network calls, exit code 0 on PASS:

```bash
node repro.js
```

Expected output, exit code 0:

```text
naive=280 correct=140 bundleAvailable=40
thirdItem naive=400 correct=150
fourthConfig naive=490 correct=175 availability=40,10,5
fifthConfig naive=630 correct=235 availability=40,10,5,10
scaleConfig variants=72 bundles=16 rows=102 naive=15347 predicted=15347 correct=6275 availability=2,8,7,21,40,15,22,4,30,4,19,4,20,5,6,0
PASS isolated repro 280 vs 140, availability 40, third-item 400 vs 150, fourth-config 490 vs 175, fifth-config 630 vs 235, scale 15347 vs 6275
```

## What it proves, and honest scope

OFFLINE fixture: GraphQL-shaped local data using the live Mug stock
100 and Shirt stock 40 values in a clean local gift-set (quantity
1+1), deliberately excluding the live zero-stock VAR-001 entry. It is
not the live Contoh Bundle and proves the
counting logic only: summing stock from the variants list and again
while expanding bundles counts each Variant once per BundleItem row
path (naive 280), while summing once per distinct variant id gives
the correct 140; bundle availability is the scarcest component,
min floor(stock/quantity) = 40. Later configurations (hat, scarf,
gloves, duplicate rows) are local-only isolation cases separating
row-path counting from fixed-2x and quantity-multiplying reports.
The scale configuration is also OFFLINE synthetic (deterministic
integer generation, no RNG): 72 variants, 16 bundles, 102 BundleItem
rows, 63 referenced variants, 9 direct-only, 6 bundles with duplicate
rows, one zero-stock variant referenced by the last bundle. Observed
naive by traversal (15347) matches the row-path formula prediction
computed separately from row counts, and a prediction locked
independently in Python before the JS was written; correct
distinct-id total is 6275 (ratio 2.45x). Competing hypotheses at
scale predict different numbers: bundle-count 14818, fixed-2x 12550,
quantity-multiplying 29461. Availability merges duplicate rows
first (unmerged differs in 3 bundles). This is synthetic scale
evidence for the counting pattern only -- not live Hygraph, not a
real project, not third-party reproduction.

LIVE Hygraph proof is separate: a free Hobby project with schema
Variant(name, sku unique, stock), Bundle(name, slug unique, items),
BundleItem(quantity, variant), published Mug MUG-001 stock 100,
Shirt SHIRT-001 stock 40, and a zero-stock edge entry VAR-001,
queried with
`{ bundles { name slug items { quantity variant { name sku stock } } } variants { name sku stock } }`.
Hygraph returned relations exactly as modeled; the inflation is a
consumer-aggregation trap, not a Hygraph bug. Live bundle
availability is 0 via the zero-stock entry; availability 40 above is
OFFLINE local gift-set only. Hat/scarf/gloves and configurations 3-5
were never live. Live pagination/stage behaviour was not tested.

## Official Hygraph docs (verified 28 Dec 2026)

- Queries — https://hygraph.com/docs/api-reference/content-api/queries
  Hygraph automatically generates queries for fetching single and
  multiple entries for each defined content type; related entries
  can be queried in the same request ("Fetching relations");
  multiple queries can be executed in parallel via a single request
  ("Combining queries"). The live bundles+variants query above uses
  that documented fetching shape; the docs describe fetching, they
  do not endorse any consumer aggregation pattern.
- Field types (Reference; Integer) —
  https://hygraph.com/docs/api-reference/schema/field-types#reference
  References, often referred to as relations, allow connecting one
  or more models together; Integers are whole numbers, often used
  for price in cents, stock quantities, etc. Cited for schema field
  types only, not for query shape.

Scope: neither page checked prescribes consumer aggregation,
deduplication, or stock totals, and neither confirms this repro's
numbers or pattern.
The row-path formula, distinct-id fix, and availability formula are
the author's tested consumer-side pattern. This is not a Hygraph
bug claim: Hygraph returned relations exactly as modeled.

## Delivery status

Published 28 Dec 2026 as a public repro:
https://github.com/Sisca876/hygraph-row-path-stock-inflation
CI (GitHub Actions) runs `npm test`, which runs `node repro.js`,
on every push to main.
The Hygraph Creator Program pitch itself has not been submitted.
CI green proves the offline repro runs on a clean machine; it is
not third-party human validation and not Hygraph confirmation.
