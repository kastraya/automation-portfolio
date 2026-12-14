# Seller Margin Panel (Chrome extension demo)

A Manifest V3 Chrome extension that opens a **side panel** next to a product page, reads the
product's title, price, ASIN and category, and shows **fees, profit per unit, margin, ROI,
break-even price and the highest buy cost that still hits your target ROI**.
Your inputs are saved per product, and you can keep a history and export it as CSV.

All data is fictional. The fee rules are **placeholders**, not real marketplace fees.

![Screenshot](screenshot.png)

**Live preview (no install):** [open the panel in your browser](https://kastraya.github.io/automation-portfolio/seller-margin-panel/preview.html)

![Short demo](../media/extension-demo.gif)

## Try it in 3 minutes (Windows, Chrome)

1. Open `chrome://extensions` in Chrome.
2. Switch on **Developer mode** (top right).
3. Click **Load unpacked** and pick this folder (`seller-margin-extension`).
4. Start the fictional test shop. Open a terminal **in this folder's `demo` folder** and run:
   ```
   python -m http.server 8000
   ```
5. Open <http://localhost:8000/product.html> (US format) or <http://localhost:8000/product-de.html> (EU format, `24,99 €`).
6. Click the extension's green **%** icon in the toolbar (pin it via the puzzle icon first). The side panel opens and fills in.
7. Type a buy cost and watch the numbers change. Click **Save to history**, then **Export CSV**.

No Python? Open `preview.html` directly in your browser. It shows the same panel with a built-in
fictional product, so you can see the screen without installing anything.

## How the files fit together

| File | What it does |
|---|---|
| `manifest.json` | Tells Chrome what the extension is, what it may access, and which pages get `content.js`. |
| `background.js` | Service worker. One line of real work: open the side panel when you click the icon. |
| `content.js` | Runs inside the product page. Reads title, price, ASIN and category, and answers the panel's `GET_PRODUCT` message. Handles `$34.99`, `24,99 €` and `£1,299.00`. |
| `calc.js` | Pure maths (no browser code), so it is easy to test: fees, profit, margin, ROI, break-even, max buy cost. Placeholder fee tables live at the top. |
| `panel.html` / `panel.css` / `panel.js` | The side panel screen. Asks the page for data, calls `calculate()`, saves inputs in `chrome.storage.local`. |
| `preview.html` | Same panel, opened as a normal web page with a fictional product. Handy for screenshots. |
| `demo/` | Two fictional product pages for testing offline. |
| `tests/test.js` | 11 checks on the maths and price parsing. Run `node tests/test.js`. |

The flow: **click icon → panel opens → panel sends `GET_PRODUCT` to the tab → `content.js` reads the page → panel runs `calculate()` and shows results.**

## Tested

- `node tests/test.js`: all 11 checks pass (price parsing for US/EU/UK formats, worked example, break-even gives zero profit, max buy cost gives exactly the target ROI, minimum referral fee).
- Loaded unpacked in Chrome (13 Dec 2026): the panel read both demo pages correctly, saved inputs survived a reload, history and CSV worked, no script errors.

## What a paid client version would add

- **Real fees** from Amazon's Selling Partner API (Product Fees API) instead of the placeholder tables. This needs the client's Seller Central account.
- Selectors checked against the client's marketplaces (amazon.com, .co.uk, .de and so on), since real pages change.
- Size tier from the product's real weight and dimensions.
- Optional: sync history to Google Sheets, multiple currencies, a Chrome Web Store listing.

## Ideas to practise on

1. Add a "units per month" input and show monthly profit.
2. Add a **Settings** page (`options_page` in the manifest) to edit the fee tables.
3. Show a warning colour when margin is under 15%.
