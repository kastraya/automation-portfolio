// The maths, kept separate from the screen so it is easy to test.
// IMPORTANT: the fee numbers below are PLACEHOLDERS for the demo, not Amazon's real fees.
// In a client project they would come from Amazon's Product Fees API (SP-API).

const FEE_RULES = {
  referralRates: {
    // category name -> referral fee rate (placeholder values)
    "Home & Kitchen": 0.15,
    "Electronics": 0.08,
    "Toys & Games": 0.15,
    "Other": 0.15,
  },
  minReferralFee: 0.30,
  fulfilmentFees: {
    // size tier -> fee per unit (placeholder values)
    "Small (up to 0.5 kg)": 3.5,
    "Standard (up to 1 kg)": 4.75,
    "Large (up to 3 kg)": 6.9,
  },
};

function round2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * input: { salePrice, buyCost, shippingToWarehouse, otherCosts,
 *          referralRate, minReferralFee, fulfilmentFee, targetRoi }
 * All money values are per unit. Rates are decimals (0.15 = 15%).
 */
function calculate(input) {
  const p = input.salePrice || 0;
  const r = input.referralRate || 0;
  const minRef = input.minReferralFee || 0;
  const ff = input.fulfilmentFee || 0;
  const unitCost = (input.buyCost || 0) + (input.shippingToWarehouse || 0) + (input.otherCosts || 0);

  const referralFee = p > 0 ? Math.max(p * r, minRef) : 0;
  const totalFees = referralFee + ff;
  const profit = p - totalFees - unitCost;
  const margin = p > 0 ? profit / p : 0;
  const roi = unitCost > 0 ? profit / unitCost : 0;

  // Lowest sale price where profit = 0.
  let breakEven = (ff + unitCost) / (1 - r);
  if (breakEven * r < minRef) breakEven = ff + unitCost + minRef;

  // Highest buy cost that still reaches the target ROI at this sale price.
  const t = input.targetRoi || 0;
  const maxUnitCost = (p - totalFees) / (1 + t);
  const maxBuyCost = maxUnitCost - (input.shippingToWarehouse || 0) - (input.otherCosts || 0);

  return {
    referralFee: round2(referralFee),
    totalFees: round2(totalFees),
    unitCost: round2(unitCost),
    profit: round2(profit),
    margin: round2(margin * 100), // percent
    roi: round2(roi * 100), // percent
    breakEven: round2(breakEven),
    maxBuyCost: round2(Math.max(0, maxBuyCost)),
  };
}

if (typeof module !== "undefined") module.exports = { FEE_RULES, calculate };
