---
slug: "olist-ecommerce-analytics"
featured: true
order: 1
kind: "data"
group: false
image: "/projects/olist-dashboard.png"
stack:
  - "DuckDB"
  - "SQL"
  - "Python"
  - "pandas"
  - "Streamlit"
  - "Plotly"
  - "Jupyter"
  - "pytest"
links:
  repo: "https://github.com/alfadiazzz/olist-ecommerce-analytics"
  live: "https://olist-ecommerce-analytics-dw9lqbcdzqsap7tthyiftx.streamlit.app/"
  notebook: "https://github.com/alfadiazzz/olist-ecommerce-analytics/blob/main/notebooks/analysis.ipynb"
locale: "en"
title: "Olist E-Commerce Analytics"
summary: "A SQL + Python analysis of 96K real marketplace orders: what drives revenue, why customers do not come back, and how late deliveries hurt ratings."
question: "What drives revenue, why do customers not come back, and how do late deliveries hurt ratings?"
findings:
  - value: "3.0%"
    label: "of customers placed a second order (of 93.1K customers)"
  - value: "6.8%"
    label: "of orders arrived after the promised date"
  - value: "4.29 → ~1.7"
    label: "average rating: on time vs 8+ days late"
  - value: "R$ 13.2M"
    label: "revenue from 96.2K delivered orders"
role: "Analysis, SQL and dashboard"
---

## Data

The [Brazilian E-Commerce Public Dataset by Olist](https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce) holds about 100K orders in 9 tables, licensed CC BY-NC-SA 4.0. The raw data is not included in the repo.

The terms were fixed before anything was counted:

- **Window:** orders purchased from 1 January 2017 to 31 August 2018. Volume outside that range is too sparse to compare, so 2018 covers January to August only.
- **Revenue:** the sum of item prices for orders with status `delivered`, freight excluded.
- **Customer:** identified by `customer_unique_id`. Olist issues a new `customer_id` for every order, so counting by that column would show 0% repeat buyers.
- **Repeat customer:** a customer with 2 or more delivered orders in the window.
- **Late:** delivered on a later calendar day than the estimated date.
- **Rating:** one average score per order. Orders with two reviews count once, and orders without a review are left out.

## Method

1. **Load the data.** Nine CSV files go into DuckDB. The rules above are written once in [`00_base.sql`](https://github.com/alfadiazzz/olist-ecommerce-analytics/blob/main/sql/00_base.sql), and every analysis reads from its views.
2. **One SQL file per question.** [Ten queries](https://github.com/alfadiazzz/olist-ecommerce-analytics/tree/main/sql) use CTEs, window functions (`ROW_NUMBER`, `PERCENT_RANK`) and cohort logic.
3. **RFM segmentation.** Recency and Monetary are scored 1 to 5 by percentile. Most customers order only once, so Frequency uses fixed scores: 1, 2, or 3+ orders.
4. **Present the results.** The SQL output is exported to small Parquet files that a Streamlit + Plotly dashboard reads. The analysis notebook runs the same SQL files.
5. **Test.** 25 pytest tests, including sanity checks on the real numbers.

## Findings

### 1. Growth stopped in 2018

Revenue reached R$ 13.2M from 96.2K orders, with an average order value of about R$ 137. Monthly revenue grew more than 8× from January to the Black Friday peak in November 2017 (R$ 988K). Through 2018 it stayed between R$ 0.83M and 0.98M a month.

<!-- chart: olist-monthly -->

That revenue is also concentrated: the top five categories bring 40%, and São Paulo state alone 38%.

### 2. Almost nobody buys twice

Only 3.0% of 93.1K customers placed a second order. If two orders on the same day count as one visit, the figure drops to 2.2%.

<!-- chart: olist-repeat -->

On average, only 0.5% of a monthly cohort orders again in the following month. In no later month does any cohort pass 0.8%. For those who do return, the median gap to the second order is 29 days.

### 3. Late delivery sinks ratings

6.8% of orders arrived after the promised date. Being just 1 to 3 days late already takes the average rating from 4.29 to 3.29. From 8 days on, it bottoms out at about 1.7.

<!-- chart: olist-rating -->

Late orders make up 33% of orders reviewed with 1 to 2 stars, but only 2% of those with 4 to 5 stars.

### 4. Revenue rests on one-time buyers

"New High-Value" and "At Risk" are both one-time buyers who spent a lot. Together they are 30% of customers and 58% of revenue. The difference is that the "At Risk" group has long been inactive. Customers with two or more orders ("Loyal" and "Champions") are only 3% of customers and 5.5% of revenue.

<!-- chart: olist-segments -->

## Recommendations

1. **Start a post-purchase journey within the first 30 days:** a review request, then a voucher for a relevant category. The second order typically comes around day 29. Track first-month repeat purchases to see whether it works.
2. **Tell customers early when an order will be late,** and offer a small voucher. Late orders lose 1 to 2.6 rating points. Review the sellers and routes that are late most often, too.
3. **Run a win-back campaign for "At Risk" and a second-purchase offer for "New High-Value".** If 5% of each group ordered once more, the number of repeat customers (2.8K) would grow by about half.
4. **Turn Black Friday into a playbook** (campaign calendar, stock, logistics) and apply it to other seasonal peaks. It was the highest-revenue month in the data.

## Limitations

- **This is not proof of cause and effect.** The data shows low ratings appearing alongside late delivery, and customers rarely returning. It does not record why customers stay away, so the recommendations should be tested first, for example with an A/B test.
- **Customers were not observed for equally long.** Someone who first bought in mid-2018 had only a few months to come back, so their repeat rate tends to look lower.
- **Revenue is not profit.** The figures are item prices. Costs, commission and freight are not counted.
- **RFM scores are relative.** "High spend" means high compared with other customers in this data, not above a fixed amount.
- **Some categories are unknown.** Products with no category, and two categories missing from Olist's translation table, appear as `unknown` (1.4% of items).
