// The side panel: asks the page for product data, runs calculate(), shows the result,
// and saves your inputs per product (ASIN) in chrome.storage.

const $ = (id) => document.getElementById(id);
const IN_EXTENSION = typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id;

// Outside Chrome (preview.html), use a fictional product and the browser's localStorage.
const DEMO_PRODUCT = {
  found: true,
  title: "Bamboo Desk Organizer, 5 compartments (fictional product)",
  price: 34.99,
  currency: "$",
  asin: "B0DEMO1234",
  category: "Home & Kitchen",
};

const storage = {
  async get(key) {
    if (IN_EXTENSION) return (await chrome.storage.local.get(key))[key];
    return JSON.parse(localStorage.getItem(key) || "null");
  },
  async set(key, value) {
    if (IN_EXTENSION) return chrome.storage.local.set({ [key]: value });
    localStorage.setItem(key, JSON.stringify(value));
  },
};

let product = null;

function money(n) {
  const c = (product && product.currency) || "$";
  return c === "€" ? `${n.toFixed(2)} €` : `${c}${n.toFixed(2)}`;
}

function fillSelect(select, options) {
  select.innerHTML = "";
  for (const name of Object.keys(options)) {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    select.appendChild(opt);
  }
}

async function askPageForProduct() {
  if (!IN_EXTENSION) return DEMO_PRODUCT;
  // ?tab=123 in the panel URL lets a test open the panel as a normal tab and point it at a page.
  const forcedTab = Number(new URLSearchParams(location.search).get("tab"));
  const [tab] = forcedTab
    ? [{ id: forcedTab }]
    : await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab) return { found: false };
  try {
    return await chrome.tabs.sendMessage(tab.id, { type: "GET_PRODUCT" });
  } catch (e) {
    // No content script on this page (not a supported shop, or the page needs a reload).
    return { found: false };
  }
}

async function loadProduct() {
  $("status").textContent = "Reading the page…";
  product = await askPageForProduct();

  if (!product || !product.found) {
    product = { found: false, currency: "$", asin: "" };
    $("status").textContent = "No product found on this page. You can still type the numbers in.";
    $("title").textContent = "";
    $("asin").textContent = "";
    $("category").textContent = "";
  } else {
    $("status").textContent = IN_EXTENSION ? "Read from this page" : "Preview mode (fictional product)";
    $("title").textContent = product.title;
    $("asin").textContent = product.asin ? `ASIN ${product.asin}` : "";
    $("category").textContent = product.category || "";
    $("salePrice").value = product.price.toFixed(2);
    const cat = FEE_RULES.referralRates[product.category] !== undefined ? product.category : "Other";
    $("categorySelect").value = cat;
  }

  // Restore what you typed last time for this product.
  const saved = product.asin ? await storage.get(`inputs:${product.asin}`) : null;
  if (saved) {
    for (const [k, v] of Object.entries(saved)) if ($(k)) $(k).value = v;
  } else if (!IN_EXTENSION) {
    $("buyCost").value = "9.40";
  }
  update();
}

function readInputs() {
  const num = (id) => parseFloat($(id).value) || 0;
  return {
    salePrice: num("salePrice"),
    buyCost: num("buyCost"),
    shippingToWarehouse: num("shippingToWarehouse"),
    otherCosts: num("otherCosts"),
    referralRate: FEE_RULES.referralRates[$("categorySelect").value],
    minReferralFee: FEE_RULES.minReferralFee,
    fulfilmentFee: FEE_RULES.fulfilmentFees[$("sizeTier").value],
    targetRoi: num("targetRoi") / 100,
  };
}

function update() {
  const input = readInputs();
  const r = calculate(input);
  $("profit").textContent = money(r.profit);
  $("profit").className = r.profit >= 0 ? "pos" : "neg";
  $("margin").textContent = `${r.margin.toFixed(1)}%`;
  $("roi").textContent = `${r.roi.toFixed(1)}%`;
  $("roi").className = r.roi >= input.targetRoi * 100 ? "pos" : "neg";
  $("referralFee").textContent = money(r.referralFee);
  $("fulfilmentFee").textContent = money(input.fulfilmentFee);
  $("unitCost").textContent = money(r.unitCost);
  $("breakEven").textContent = money(r.breakEven);
  $("maxBuyCost").textContent = money(r.maxBuyCost);
  return { input, r };
}

async function saveInputs() {
  if (!product.asin) return;
  const ids = ["buyCost", "shippingToWarehouse", "otherCosts", "categorySelect", "sizeTier", "targetRoi"];
  const values = Object.fromEntries(ids.map((id) => [id, $(id).value]));
  await storage.set(`inputs:${product.asin}`, values);
}

async function saveToHistory() {
  const { input, r } = update();
  const history = (await storage.get("history")) || [];
  history.unshift({
    date: new Date().toISOString().slice(0, 16).replace("T", " "),
    asin: product.asin || "",
    title: product.title || "(typed manually)",
    salePrice: input.salePrice,
    buyCost: input.buyCost,
    profit: r.profit,
    margin: r.margin,
    roi: r.roi,
    currency: product.currency || "$",
  });
  await storage.set("history", history.slice(0, 50));
  renderHistory();
}

async function renderHistory() {
  const history = (await storage.get("history")) || [];
  const ul = $("history");
  ul.innerHTML = "";
  for (const h of history.slice(0, 5)) {
    const li = document.createElement("li");
    const left = document.createElement("span");
    left.textContent = `${h.asin || "manual"} · ${h.date}`;
    const right = document.createElement("strong");
    right.textContent = `${h.roi.toFixed(0)}% ROI`;
    right.className = h.profit >= 0 ? "pos" : "neg";
    li.append(left, right);
    ul.appendChild(li);
  }
}

async function exportCsv() {
  const history = (await storage.get("history")) || [];
  const cols = ["date", "asin", "title", "salePrice", "buyCost", "profit", "margin", "roi", "currency"];
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [cols.join(","), ...history.map((h) => cols.map((c) => esc(h[c])).join(","))].join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "margin-history.csv";
  a.click();
  URL.revokeObjectURL(url);
}

// --- Start-up ---
fillSelect($("categorySelect"), FEE_RULES.referralRates);
fillSelect($("sizeTier"), FEE_RULES.fulfilmentFees);
$("sizeTier").value = "Standard (up to 1 kg)";
$("mode").textContent = IN_EXTENSION ? "live page" : "preview";

$("form").addEventListener("input", () => { update(); saveInputs(); });
$("refresh").addEventListener("click", loadProduct);
$("save").addEventListener("click", saveToHistory);
$("export").addEventListener("click", exportCsv);

if (IN_EXTENSION) {
  // Re-read when you switch tabs or a page finishes loading.
  chrome.tabs.onActivated.addListener(loadProduct);
  chrome.tabs.onUpdated.addListener((_id, info) => { if (info.status === "complete") loadProduct(); });
}

loadProduct();
renderHistory();
