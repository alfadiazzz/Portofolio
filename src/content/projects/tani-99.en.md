---
slug: "tani-99"
locale: "en"
title: "Tani 99"
summary: "A point-of-sale and stock system for a family farm-supply business: one server, three Flutter apps, and an online shop that sells from the same warehouse stock."
role: "Laravel server, Flutter apps, and online shop"
kind: "web"
featured: false
order: 2
group: false
image: "/projects/tani-99.jpg"
stack:
  - "Laravel"
  - "PHP"
  - "MySQL"
  - "Flutter"
  - "Dart"
  - "Riverpod"
links:
  repo: "https://github.com/alfadiazzz/Kasir"
---

Tani 99 is a family business selling pesticides and farming supplies, with one central warehouse and five branches. This system replaces an older version that was discontinued. The code is complete up to the ready-to-use stage, but it still has to be tested on the real checkout computers, handheld scanners, and server. The picture above is its online shop.

## The problem

- The current checkout is slow, and stock in the system often doesn't match the shelves.
- Farm shops have habits that ordinary checkout software rarely supports: farmers buying on credit, regular-customer prices, goods sold loose, and expiry dates.
- The owner wants to see the sales of every branch from a phone.

## What was built

| Part | Used for |
|---|---|
| Laravel server | Every rule on stock, money, and access is checked here |
| Checkout (Windows) | Sales, credit, returns, and closing the cash drawer |
| Warehouse (Android handheld) | Incoming goods, transfers between locations, and stock counts by scanning |
| Owner app (iPhone, Android, Mac) | Sales, reports, and the owner's approvals |
| Online shop | Customers order from home, shipped from the central warehouse |

## Key decisions

- **Stock never changes without a trace.** Every change has a document, a time, and a person. The batch closest to expiry goes out first.
- **A resent request is not recorded twice.** If the connection drops when the cashier presses Pay, the same request is sent again with the same key.
- **Cashiers can't change prices on their own.** A branch proposes a new price, and the owner approves or rejects it from a phone.
- **The online shop reads warehouse stock directly,** with no syncing. Goods already set aside for a branch can't be bought online.

## Testing

The server has 608 automated tests that run on MySQL rather than SQLite, so row locking is tested as it would work in real use. The Flutter apps have their own tests, and everything runs on GitHub Actions.
