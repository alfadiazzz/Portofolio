---
slug: "aplikasi-kasir"
locale: "en"
title: "Aplikasi Kasir"
kind: "web"
featured: false
order: 6
summary: "A Laravel point-of-sale app with a goods-receiving page for SEUIC PDA scanners, one server for every device in the shop."
stack:
  - "Laravel"
  - "PHP"
  - "MySQL / MariaDB"
role: "Personal project"
image: "/projects/aplikasi-kasir.png"
links:
  repo: "https://github.com/alfadiazzz/aplikasi-kasir"
group: false
---

One Laravel server for every device in the shop: a cashier laptop or tablet for sales, and a SEUIC PDA for goods receiving (scan the barcode of arriving goods and stock goes up immediately). Data is stored in MySQL/MariaDB.

## Features

- PIN login with four roles: cashier, admin, owner and stock staff.
- Sales with cash, QRIS, card or e-wallet payment, printable receipts, and 11% VAT.
- Multiple branches, with stock and selling price per branch.
- Product management and sales reports: totals, gross profit, a per-day chart, best sellers and low stock. Cashiers can submit a daily report.
- Goods receiving on the PDA: scan barcodes, set quantities, save to stock (all or nothing).
- Automated tests using in-memory SQLite, run on GitHub Actions.

## Stack

Laravel, PHP, MySQL / MariaDB.

## Links

- [Repository](https://github.com/alfadiazzz/aplikasi-kasir)
