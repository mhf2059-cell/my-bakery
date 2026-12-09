# My Bakery

Offline notebook for a home baker: raw materials, purchases, stock, recipes and costs, expenses, customers and cake orders. Built as an installable web app (PWA) for iPhone, with Naira (₦) and an English interface.

**Live app:** https://mhf2059-cell.github.io/my-bakery/

## Features

- **Raw materials** — name, category, purchase unit (kg, g, L, ml, piece), low-stock threshold.
- **Purchases** — quantity, unit price, supplier, note; stock and last price update automatically.
- **Stock** — purchases minus production and recorded losses; stock value at last price.
- **Recipes** — ingredients in any compatible unit, batch cost, cost per piece, suggested price for a target margin.
- **Production** — consume ingredients per batch, warn on missing stock.
- **Expenses** — other costs (gas, packaging, transport) with monthly totals, plus material purchases.
- **Customers** — phone, area, notes, order history, total spent, balance due.
- **Orders** — cake, order/pickup dates, price, deposit, status, record payments.
- **Backup** — share, export, copy or import a JSON backup.
- **Offline** — service worker caches the app; no account, no server, no internet needed after install. Data stays in the phone's browser storage.

## Develop

```powershell
npm install
npm run dev
```

## Build and publish

GitHub Pages is served from the `gh-pages` branch at `/my-bakery/`.

```powershell
powershell -ExecutionPolicy Bypass -File scripts/deploy-pages.ps1
```

The script builds with `VITE_BASE=/my-bakery/` and force-pushes `dist` to `gh-pages`. The source lives on `main`.

## iPhone install

1. Open the live link in Safari (if it opens inside WhatsApp, use ••• → Open in Safari).
2. Share → Add to Home Screen.
3. Open the new icon; it runs full screen and offline.

Data is stored locally. Deleting the home-screen app or clearing Safari website data erases it, so use Settings → Share backup regularly.
