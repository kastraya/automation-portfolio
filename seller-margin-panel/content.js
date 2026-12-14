// Runs inside the product page. It reads the title, price, ASIN and category
// from the page and sends them to the side panel when the panel asks.

function parsePrice(text) {
  if (!text) return null;
  const currency = (text.match(/[$€£]/) || ["$"])[0];
  let num = text.replace(/[^0-9.,]/g, "");
  // "24,99" or "1.299,00" -> decimal comma (EU style). "1,299.00" -> decimal point.
  const lastComma = num.lastIndexOf(",");
  const lastDot = num.lastIndexOf(".");
  if (lastComma > lastDot) {
    num = num.replace(/\./g, "").replace(",", ".");
  } else {
    num = num.replace(/,/g, "");
  }
  const value = parseFloat(num);
  return Number.isFinite(value) ? { value, currency } : null;
}

function firstText(doc, selectors) {
  for (const sel of selectors) {
    const el = doc.querySelector(sel);
    if (el && el.textContent.trim()) return el.textContent.trim();
  }
  return "";
}

function extractProduct(doc, url) {
  const title = firstText(doc, ["#productTitle", "h1"]);
  const priceText = firstText(doc, [
    "#corePrice_feature_div .a-offscreen",
    "#corePriceDisplay_desktop_feature_div .a-offscreen",
    ".a-price .a-offscreen",
    "#priceblock_ourprice",
  ]);
  const price = parsePrice(priceText);

  const asinInput = doc.querySelector("input#ASIN, input[name='ASIN']");
  const urlMatch = String(url).match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/);
  const asin = (asinInput && asinInput.value) || (urlMatch && urlMatch[1]) || "";

  const category = firstText(doc, ["#wayfinding-breadcrumbs_feature_div a"]);

  return {
    found: Boolean(title && price),
    title,
    price: price ? price.value : null,
    currency: price ? price.currency : "$",
    asin,
    category,
  };
}

// Answer the side panel's request.
if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === "GET_PRODUCT") {
      sendResponse(extractProduct(document, location.href));
    }
  });
}

// Lets the Node tests import these functions. Ignored by Chrome.
if (typeof module !== "undefined") module.exports = { parsePrice, extractProduct };
