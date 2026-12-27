---
slug: "perpustakaan"
locale: "en"
title: "Perpustakaan"
kind: "web"
featured: false
order: 7
summary: "The core logic of a library in Laravel: books, stock and loans, with automated tests. No pages yet. A group project."
stack:
  - "Laravel"
  - "PHP"
  - "PHPUnit"
role: "Group project"
image: "/projects/perpustakaan.png"
links:
  repo: "https://github.com/alfadiazzz/perpustakaan"
group: true
---

The core logic of a library in Laravel: books, stock, loans and returns. It holds the models, database tables and tests; there are no user-facing pages yet. A group project.

## Features

- Book records: title, author and stock.
- Borrowing a book lowers its stock and records the borrower's name and the date. A loan is refused when the book is out of stock.
- Returning a book puts it back in stock. The same loan cannot be returned twice.
- Automated tests for all four rules.

## Stack

Laravel, PHP, PHPUnit.
