---
slug: "sillo"
locale: "en"
title: "Sillo"
summary: "An online shop for perfume decants with a 3D home page. Stock is counted per bottle to a tenth of a ml, so the same perfume can't be sold twice."
role: "Laravel + React web app"
kind: "web"
featured: false
order: 1
group: false
image: "/projects/sillo.jpg"
stack:
  - "Laravel"
  - "Inertia"
  - "React"
  - "TypeScript"
  - "Tailwind CSS"
  - "Three.js"
  - "GSAP"
  - "MySQL / MariaDB"
links:
  repo: "https://github.com/alfadiazzz/Sillo"
---

Sillo sells perfume in 2, 5, and 10 ml sizes, poured from the original bottle. The code already covers the shop, checkout, and admin pages. The shop is not open yet: Midtrans payments and RajaOngkir shipping rates have only been tried with simulated versions.

## The problem

Three sizes draw from the same bottle, and two people can buy the last few ml at the same moment. Stock per size, as in an ordinary online shop, would sell perfume that is already gone.

## Key decisions

- **Stock is recorded per physical bottle,** in whole tenths of a ml. Each pour also counts 0.3 ml of loss, so a bottle holding 10 ml can't sell two 5 ml decants.
- **One decant comes from one bottle.** Two bottles with 3 ml left each can't be combined into 5 ml.
- **The bottle's row is locked while an order is placed.** The test runs two processes buying at once, and only one may succeed.
- **Prices are recalculated on the server.** Payment status changes only through a notification with a valid signature, and a repeated notification is not processed twice.

## Features

- A 3D home page built with Three.js. Without WebGL, or when the visitor asks for reduced motion, still pictures take its place.
- A five-question quiz that suggests perfumes from scent tags, and a trial pack of five 2 ml perfumes.
- A catalog with filters saved in the address, a cart, checkout without an account, and order tracking.
- An admin area with two-step verification: bottles and stock history, pour list, labels, vouchers, reviews, and a profit report per perfume.

## Test results

- 220 automated tests pass.
- In a simulated phone on slow 4G, the main content of the home page appears in 1.2 seconds and the perfume page in 2.1 seconds.
- Not tried yet: real payments and shipping rates, and Safari.
