---
slug: "pinjamlab"
locale: "en"
title: "PinjamLab"
kind: "web"
featured: false
order: 3
summary: "A computer-lab booking web app for students of Filkom Universitas Brawijaya: students request from the web, lab admins review and approve."
stack:
  - "Laravel"
  - "Inertia"
  - "React"
  - "TypeScript"
  - "Tailwind CSS"
  - "MariaDB / MySQL"
  - "Pest"
role: "Personal portfolio project"
image: "/projects/pinjamlab.png"
links:
  repo: "https://github.com/alfadiazzz/PinjamLab"
group: false
---

PinjamLab moves computer-lab booking requests at Filkom Universitas Brawijaya onto the web. Previously borrowers had to come to the lab, scan a barcode and fill in a form on the spot. Now students see free sessions and request from anywhere, lab admins review and approve, and the student ID card is still exchanged for an access card in person on the day. A portfolio project, not an official campus system.

## Features

- Login with student ID (NIM) + password, student and admin roles, and student data import from `.csv` and `.xlsx`.
- A weekly lab schedule with the status of each session, and requests for 1 to 3 consecutive sessions together with a student-body letter.
- An admin approval flow (review, then approve or reject), automatic expiry through the Laravel scheduler, and cancellations with blocking sanctions.
- Configurable booking rules, an academic calendar, and in-app notifications.

## Role

Personal portfolio project.

## Stack

Laravel, Inertia, React, TypeScript, Tailwind CSS, Laravel Fortify, MariaDB / MySQL, Pest.

## Links

- [Repository](https://github.com/alfadiazzz/PinjamLab)
