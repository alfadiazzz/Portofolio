---
slug: "peringatan-harga-cabai"
featured: false
order: 4
kind: "data"
group: false
image: "/projects/peringatan-harga-cabai.png"
stack:
  - "Python"
  - "scikit-learn"
  - "pandas"
  - "matplotlib"
  - "Jupyter"
  - "pytest"
links:
  repo: "https://github.com/alfadiazzz/peringatan-harga-cabai"
  live: "https://alfadiazzz.github.io/peringatan-harga-cabai/demo/"
  notebook: "https://github.com/alfadiazzz/peringatan-harga-cabai/blob/main/laporan.ipynb"
locale: "en"
title: "Chili Price Warnings in East Java"
summary: "A model that warns food businesses about price spikes in bird's eye chili, tested once on 2025-2026 prices. The results are not good enough to use, and this page explains why."
question: "Can price spikes in bird's eye chili in East Java, Indonesia, be flagged a week ahead?"
findings:
  - value: "7"
    label: "spikes that could answer the question, below the minimum of 8: no conclusion yet"
  - value: "43 / 162"
    label: "of the model's warnings were right (simple rule: 35 of 156)"
  - value: "+3.0%"
    label: "cost for a food stall that follows the model, compared with buying daily (simulation, 10% of stored chili spoils)"
role: "Data analysis, modelling and evaluation"
---

## Data

- **Source:** PIHPS Nasional, Bank Indonesia. Daily prices of bird's eye chili in traditional markets, averaged per province.
- **Training:** 30 provinces, 2017 to 2024.
- **Test:** East Java, 2 January 2025 to 17 December 2026, 511 working days.
- **Spike:** the price rises by at least 20% within the next 5 working days.
- The raw prices are not included in the repo. The demo, report and repo only hold percentages and scores.

## Method

1. **Compare with a simple rule.** The main model is a logistic regression. Its opponent is the rule "warn if the price has already risen by at least 7% in the last 5 days".
2. **Lock first, then test once.** The model and its warning threshold were chosen on data up to 2024 and saved in the repo. The 2025-2026 test was then run once, with no further tuning.
3. **Judge on calm days.** The main question is answered only from days when the price moved by at most 5% in the last 5 days, because the rise is not visible yet on those days.
4. **Work out the cost.** A simulation compares a stall that stocks up at every warning with one that buys daily.

## Findings

| All test days | Model | Simple rule |
|---|---|---|
| Warnings that were right | 43 of 162 | 35 of 156 |
| Spike days caught | 43 of 76 | 35 of 76 |
| F1 (0 to 1) | 0.361 | 0.302 |
| Stall cost, 10% spoilage | 3.0% higher | 3.1% higher |

1. **The main question cannot be answered yet.** Only 7 spikes had calm days, and the minimum was 8. That minimum was set before the data was collected.
2. **The model is not proven better than the simple rule.** The F1 difference is 0.060, but its 90% interval runs from −0.035 to 0.159, so it could still be chance.
3. **Warnings often come late.** For 105 of the 162 warnings, the price had already risen by at least 7%.
4. **The stall does not benefit.** If 5%, 10% or 20% of the stored chili spoils, following the model costs 1.1%, 3.0% or 7.5% more than buying daily.

## Limitations

- **This model is not ready to guide purchases.** The demo (in Indonesian) replays dates from the test period; it does not give warnings for today.
- **Prices are provincial averages**, not prices at a single market.
- **The need for 1 kg a day and the share that spoils are assumptions**, not survey results.
- **Holiday prices may only be copies.** On 40 of the 511 test days, more than 80% of provinces repeated the previous day's price.
