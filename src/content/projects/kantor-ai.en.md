---
slug: "kantor-ai"
locale: "en"
title: "Kantor AI"
kind: "other"
featured: false
order: 5
summary: "A team of AI agents organized into departments, with a report archive and a 3D office (Three.js) that shows the status of each task."
stack:
  - "Three.js"
  - "Python"
  - "GitHub Actions"
  - "GitHub Pages"
role: "AI agent repo, report checker & 3D office"
image: "/projects/kantor-ai.png"
links:
  repo: "https://github.com/alfadiazzz/kantor-ai"
group: false
---

Kantor AI ("AI Office") is a team of AI agents organized into departments. A Manager hands out tasks to the Study (Kuliah), Coding, Work (Kerja), Maintenance, LogikaKu, Cleaning (Kebersihan) and Trading departments, and every task leaves one report file in the repository.

![3D office](/projects/kantor-ai.png)

## Features

- An archive of reports and the rules for writing them, with the staff list in `karyawan.json`.
- A report checker (`tools/cek_laporan.py`, Python, standard library only) and pytest tests, run automatically by GitHub Actions.
- A static 3D office (Three.js, no build tool) that combines staff and report data and is published to GitHub Pages.

## Stack

Three.js, Python, GitHub Actions, GitHub Pages.

## Links

- [Repository](https://github.com/alfadiazzz/kantor-ai)
