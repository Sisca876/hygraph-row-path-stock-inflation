// Isolated reproduction — run alone: node repro.js
// No imports, no Hygraph account/token. OFFLINE GraphQL-shaped JSON
// using live Mug 100 / Shirt 40 values in a clean local gift-set
// qty 1 + 1, excluding live VAR-001 stock 0 qty 2. Not live output.
// This proves counting logic only. Cause isolated below: Hygraph
// returns correct relations; the double count is consumer aggregation
// summing the same Variant via the direct list AND bundle expansion.
// Third-item case (hat stock 10, local only) gives naive 400 vs
// correct 150 -- not a fixed 2x, and this fixture has no pagination
// or DRAFT/PUBLISHED stages, so neither can explain the local result.
// Live pagination/stage behaviour was NOT tested; do not claim it.
const data = {
  variants: [
    { id: 'mug', sku: 'MUG-001', stock: 100 },
    { id: 'shirt', sku: 'SHIRT-001', stock: 40 },
  ],
  bundles: [
    {
      slug: 'gift-set',
      items: [
        { quantity: 1, variant: { id: 'mug', sku: 'MUG-001', stock: 100 } },
        { quantity: 1, variant: { id: 'shirt', sku: 'SHIRT-001', stock: 40 } },
      ],
    },
  ],
};

// Naive report: sum stock on the direct path AND again per bundle path.
const naive =
  data.variants.reduce((s, v) => s + v.stock, 0) +
  data.bundles.reduce(
    (s, b) => s + b.items.reduce((t, i) => t + i.variant.stock, 0),
    0
  );

// Correct report: inventory lives once on Variant; dedupe by variant id.
const once = new Map(data.variants.map((v) => [v.id, v.stock]));
const correct = [...once.values()].reduce((s, n) => s + n, 0);

// Bundle availability: scarcest component, quantity-aware.
const bundle = data.bundles[0];
const availability = Math.min(
  ...bundle.items.map((i) => Math.floor(i.variant.stock / i.quantity))
);

console.log(`naive=${naive} correct=${correct} bundleAvailable=${availability}`);

// Third item, different amount (local only): hat stock 10 in a second
// bundle with mug. Direct 150 + gift-set 140 + bundle-b 110 = 400 naive;
// correct once-per-variant = 150. Inflation follows reference paths,
// not a constant multiplier.
const hat = { id: 'hat', sku: 'HAT-001', stock: 10 };
const data3 = {
  variants: [...data.variants, hat],
  bundles: [...data.bundles, { slug: 'bundle-b', items: [
    { quantity: 1, variant: data.variants[0] },
    { quantity: 1, variant: hat },
  ] }],
};
const naive3 =
  data3.variants.reduce((s, v) => s + v.stock, 0) +
  data3.bundles.reduce((s, b) => s + b.items.reduce((t, i) => t + i.variant.stock, 0), 0);
const correct3 = [...new Map(data3.variants.map((v) => [v.id, v.stock])).values()]
  .reduce((s, n) => s + n, 0);
console.log(`thirdItem naive=${naive3} correct=${correct3}`);

// Fourth configuration (local only): proves the naive formula itself,
// naive = sum over variants of stock x (1 direct path + number of
// bundles containing it), quantity never multiplied. Add scarf stock 25
// and bundle-c (scarf qty 5 + shirt qty 2). Predicted by formula:
// mug 100x3 + shirt 40x3 + hat 10x2 + scarf 25x2 = 490 naive;
// correct distinct-id total = 175. A fixed 2x would predict 350 and
// quantity-multiplying the bundle paths would predict 630, so 490
// distinguishes path-counting from both. Availability stays per bundle:
// gift-set 40, bundle-b 10, bundle-c min(floor(25/5), floor(40/2)) = 5.
const scarf = { id: 'scarf', sku: 'SCARF-001', stock: 25 };
const data4 = {
  variants: [...data3.variants, scarf],
  bundles: [...data3.bundles, { slug: 'bundle-c', items: [
    { quantity: 5, variant: scarf },
    { quantity: 2, variant: data.variants[1] },
  ] }],
};
const pathCount = new Map(data4.variants.map((v) => [v.id, 1])); // direct path
for (const b of data4.bundles) {
  for (const id of new Set(b.items.map((i) => i.variant.id))) {
    pathCount.set(id, pathCount.get(id) + 1); // one path per containing bundle
  }
}
const naive4 = data4.variants.reduce((s, v) => s + v.stock * pathCount.get(v.id), 0);
const correct4 = [...new Map(data4.variants.map((v) => [v.id, v.stock])).values()]
  .reduce((s, n) => s + n, 0);
const availability4 = data4.bundles.map((b) =>
  Math.min(...b.items.map((i) => Math.floor(i.variant.stock / i.quantity))));
console.log(`fourthConfig naive=${naive4} correct=${correct4} availability=${availability4.join(',')}`);

// Fifth configuration (local only): prediction-table stress test.
// Add gloves stock 60 with NO bundle (direct path only, multiplier 1)
// and bundle-d with DUPLICATE BundleItem rows for shirt (qty 3 + qty 1).
// This separates every hypothesis and fixes the formula wording:
// naive = sum of stock x (1 direct path + number of BundleItem ROWS
// referencing the variant) -- rows, not bundles containing it.
// Row-path prediction: mug 100x3 + shirt 40x5 + hat 10x2 + scarf 25x2
// + gloves 60x1 = 630. Old bundle-count wording predicts 590
// (shirt x4), fixed 2x predicts 470, quantity-multiplying bundle
// paths predicts 850, correct distinct-id total is 235.
// Availability: duplicate rows in one bundle must MERGE quantities
// first: bundle-d floor(40/(3+1)) = 10, not unmerged min(13,40) = 13.
const gloves = { id: 'gloves', sku: 'GLOVES-001', stock: 60 };
const data5 = {
  variants: [...data4.variants, gloves],
  bundles: [...data4.bundles, { slug: 'bundle-d', items: [
    { quantity: 3, variant: data.variants[1] },
    { quantity: 1, variant: data.variants[1] },
  ] }],
};
const rowCount = new Map(data5.variants.map((v) => [v.id, 1])); // direct
for (const b of data5.bundles) {
  for (const i of b.items) rowCount.set(i.variant.id, rowCount.get(i.variant.id) + 1);
}
const naive5 = data5.variants.reduce((s, v) => s + v.stock * rowCount.get(v.id), 0);
const correct5 = [...new Map(data5.variants.map((v) => [v.id, v.stock])).values()]
  .reduce((s, n) => s + n, 0);
const availability5 = data5.bundles.map((b) => {
  const merged = new Map();
  for (const i of b.items) {
    const prev = merged.get(i.variant.id);
    merged.set(i.variant.id, { stock: i.variant.stock, qty: (prev ? prev.qty : 0) + i.quantity });
  }
  return Math.min(...[...merged.values()].map((m) => Math.floor(m.stock / m.qty)));
});
console.log(`fifthConfig naive=${naive5} correct=${correct5} availability=${availability5.join(',')}`);
// Larger-scale configuration (OFFLINE synthetic, deterministic, local
// only -- not live Hygraph, not a real project): 72 variants, 16
// bundles, 102 BundleItem rows. Generation is fixed integer arithmetic
// (no RNG): variant i stock = 0 for i>=70, else 8 + ((i*29) % 160);
// bundle b has 5+(b%3) rows, row r references variant (b*9 + r*13) % 64
// with quantity 1+((b + r*2) % 4); bundles divisible by 3 get an extra
// duplicate row for their first variant (quantity 3); the last bundle
// also references zero-stock variant 70. So 63 variants are referenced,
// 9 are direct-only, 6 bundles contain duplicate rows.
// Prediction locked independently (computed in Python before this JS
// was written): naive 15347, correct 6275, ratio 2.45x, bundle-count
// hypothesis 14818, fixed-2x 12550, quantity-multiplying 29461,
// availability 2,8,7,21,40,15,22,4,30,4,19,4,20,5,6,0.
// Observed naive below is computed by traversal (direct list + bundle
// expansion); the row-path formula prediction is computed separately
// from per-variant row counts. They must agree with each other and
// with the locked numbers, and disagree with every competing
// hypothesis. Availability merges duplicate rows first; unmerged
// availability differs in 3 bundles, so merging is load-bearing.
const scaleVariants = Array.from({ length: 72 }, (_, i) => ({
  id: `v${i}`,
  stock: i >= 70 ? 0 : 8 + ((i * 29) % 160),
}));
const scaleBundles = Array.from({ length: 16 }, (_, b) => {
  const rows = Array.from({ length: 5 + (b % 3) }, (_, r) => ({
    quantity: 1 + ((b + r * 2) % 4),
    variant: scaleVariants[(b * 9 + r * 13) % 64],
  }));
  if (b % 3 === 0) rows.push({ quantity: 3, variant: rows[0].variant });
  return { slug: `scale-bundle-${b}`, items: rows };
});
scaleBundles[15].items.push({ quantity: 1, variant: scaleVariants[70] });
const scaleRows = scaleBundles.reduce((s, b) => s + b.items.length, 0);
// Observed: traversal aggregation, the way a naive consumer report sums.
const scaleNaive =
  scaleVariants.reduce((s, v) => s + v.stock, 0) +
  scaleBundles.reduce(
    (s, b) => s + b.items.reduce((t, i) => t + i.variant.stock, 0), 0);
// Prediction: row-path formula from per-variant BundleItem row counts.
const scaleRowCount = new Map(scaleVariants.map((v) => [v.id, 0]));
for (const b of scaleBundles) {
  for (const i of b.items) {
    scaleRowCount.set(i.variant.id, scaleRowCount.get(i.variant.id) + 1);
  }
}
const scalePredicted = scaleVariants.reduce(
  (s, v) => s + v.stock * (1 + scaleRowCount.get(v.id)), 0);
const scaleCorrect = [...new Map(
  scaleVariants.map((v) => [v.id, v.stock])).values()]
  .reduce((s, n) => s + n, 0);
// Competing hypotheses at scale (predictions only, must all differ).
const scaleBundleCount = scaleVariants.reduce((s, v) => s + v.stock *
  (1 + scaleBundles.filter(
    (b) => b.items.some((i) => i.variant.id === v.id)).length), 0);
const scaleQtyMult =
  scaleCorrect +
  scaleBundles.reduce((s, b) => s + b.items.reduce(
    (t, i) => t + i.variant.stock * i.quantity, 0), 0);
const scaleAvailability = scaleBundles.map((b) => {
  const merged = new Map();
  for (const i of b.items) {
    const prev = merged.get(i.variant.id);
    merged.set(i.variant.id,
      { stock: i.variant.stock, qty: (prev ? prev.qty : 0) + i.quantity });
  }
  return Math.min(...[...merged.values()].map((m) => Math.floor(m.stock / m.qty)));
});
console.log(`scaleConfig variants=72 bundles=16 rows=${scaleRows} naive=${scaleNaive} predicted=${scalePredicted} correct=${scaleCorrect} availability=${scaleAvailability.join(',')}`);

const ok = naive === 280 && correct === 140 && availability === 40
  && naive3 === 400 && correct3 === 150
  && naive4 === 490 && correct4 === 175
  && availability4.join(',') === '40,10,5'
  && naive5 === 630 && correct5 === 235
  && availability5.join(',') === '40,10,5,10'
  && scaleRows === 102 && scaleNaive === 15347
  && scalePredicted === 15347 && scaleCorrect === 6275
  && scaleBundleCount === 14818 && scaleQtyMult === 29461
  && 2 * scaleCorrect === 12550
  && scaleAvailability.join(',') === '2,8,7,21,40,15,22,4,30,4,19,4,20,5,6,0';
console.log(ok ? 'PASS isolated repro 280 vs 140, availability 40, third-item 400 vs 150, fourth-config 490 vs 175, fifth-config 630 vs 235, scale 15347 vs 6275' : 'FAIL mismatch');
process.exit(ok ? 0 : 1);
