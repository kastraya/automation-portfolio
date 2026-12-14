// Run with:  node tests/test.js   (needs Node.js, no packages)
const assert = require("assert");
const { calculate } = require("../calc.js");
const { parsePrice } = require("../content.js");

// Price parsing for US and EU formats
assert.deepStrictEqual(parsePrice("$34.99"), { value: 34.99, currency: "$" });
assert.deepStrictEqual(parsePrice("1.019,99 €"), { value: 1019.99, currency: "€" });
assert.deepStrictEqual(parsePrice("£1,299.00"), { value: 1299, currency: "£" });
assert.strictEqual(parsePrice(""), null);

// Worked example: $34.99 sale, $9.40 buy, $0.80 shipping, $0.50 other, 15% referral, $4.75 fulfilment
const r = calculate({
  salePrice: 34.99, buyCost: 9.4, shippingToWarehouse: 0.8, otherCosts: 0.5,
  referralRate: 0.15, minReferralFee: 0.3, fulfilmentFee: 4.75, targetRoi: 0.3,
});
assert.strictEqual(r.referralFee, 5.25);   // 34.99 * 15%
assert.strictEqual(r.totalFees, 10.0);
assert.strictEqual(r.unitCost, 10.7);
assert.strictEqual(r.profit, 14.29);       // 34.99 - 10.00 - 10.70
assert.strictEqual(r.margin, 40.84);
assert.strictEqual(r.roi, 133.57);

// Break-even really gives zero profit
const be = calculate({ salePrice: r.breakEven, buyCost: 9.4, shippingToWarehouse: 0.8, otherCosts: 0.5,
  referralRate: 0.15, minReferralFee: 0.3, fulfilmentFee: 4.75 });
assert.ok(Math.abs(be.profit) <= 0.01, "break-even profit should be ~0");

// Buying at the max buy cost gives exactly the target ROI
const mb = calculate({ salePrice: 34.99, buyCost: r.maxBuyCost, shippingToWarehouse: 0.8, otherCosts: 0.5,
  referralRate: 0.15, minReferralFee: 0.3, fulfilmentFee: 4.75 });
assert.ok(Math.abs(mb.roi - 30) < 0.1, `ROI at max buy cost should be 30%, got ${mb.roi}`);

// Minimum referral fee kicks in on cheap items
assert.strictEqual(calculate({ salePrice: 1, referralRate: 0.15, minReferralFee: 0.3 }).referralFee, 0.3);

console.log("All 11 checks passed.");
