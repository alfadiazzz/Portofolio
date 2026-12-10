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

![Olist E-Commerce Analytics dashboard](/projects/olist-dashboard.png)

## Question

What drives revenue, why do customers not come back, and how do late deliveries hurt ratings?

## Data

- **Source:** [Brazilian E-Commerce Public Dataset by Olist](https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce), about 100K orders in 9 tables, licensed CC BY-NC-SA 4.0. The raw data is not included in the repo.
- **Window:** orders purchased from 2017-01-01 to 2018-08-31, for every number. Order volume before and after that range is too sparse to compare, so 2018 covers Jan to Aug only.
- **Revenue:** the sum of item price for orders with status `delivered`, excluding freight.
- **Customer:** identified by `customer_unique_id`. Olist issues a new `customer_id` for every order, so counting by that column would show 0% repeat buyers.
- **Repeat customer:** a customer with 2 or more delivered orders in the window.
- **Late:** delivered on a later calendar day than the estimated date.

## Method

- SQL queries (DuckDB) using CTEs, window functions (`ROW_NUMBER`, `PERCENT_RANK`) and cohort logic. Shared rules live in one file, `00_base.sql`, and every analysis reads from its views.
- RFM segmentation: Recency and Monetary are scored 1 to 5 by percentile. Because most customers order only once, Frequency uses fixed scores: 1, 2, or 3+ orders.
- A Streamlit + Plotly dashboard that reads small Parquet files exported from the SQL results, plus an analysis notebook with matplotlib.
- 25 pytest tests, including sanity checks on the real numbers.

## Findings

Scope: delivered orders from Jan 2017 to Aug 2018 on Olist, a Brazilian marketplace.

1. **Growth has plateaued.** Revenue was R$ 13.2M from 96.2K orders, with an average order value of about R$ 137. Monthly revenue grew about 8x during 2017 and peaked at Black Friday (R$ 988K in Nov 2017). Through 2018 it stayed flat at R$ 0.83 to 0.98M a month. The top 5 categories bring 40% of revenue, and São Paulo state alone brings 38%.
2. **Almost nobody buys twice.** Only 3.0% of 93.1K customers placed a second order. If two orders on the same day count as one visit, the figure drops to 2.2%. On average, only 0.5% of a monthly cohort orders again in the following month.
3. **Late delivery destroys ratings.** 6.8% of orders arrived after the promised date. The average review score is 4.29 for on-time orders, 3.29 at 1 to 3 days late, and about 1.7 at 8+ days late. Late orders make up 33% of 1 to 2 star reviews but only 2% of 4 to 5 star reviews.
4. **Revenue is spread across one-time buyers.** "At Risk" customers (high spend, long inactive) are 15% of customers and bring 29% of revenue. Customers with two or more orders are only 3% of customers and bring 5% of revenue.

## Recommendations

1. Start a post-purchase journey within the first 30 days: a review request, then a voucher for a relevant category. The repeat rate is 3%, and the median second order comes 29 days after the first.
2. Flag orders likely to miss their delivery estimate, notify the customer early and offer a small voucher. Late orders lose 1 to 2.6 rating points.
3. Run a win-back campaign for "At Risk" customers and a second-purchase offer for "New High-Value" customers. Together they are 30% of customers and 58% of revenue.
4. Treat Black Friday as a playbook (campaign calendar, stock, logistics) and apply it to other seasonal peaks. It was the only month that broke the 2018 plateau.

## Links

- [Interactive dashboard](https://olist-ecommerce-analytics-dw9lqbcdzqsap7tthyiftx.streamlit.app/)
- [Analysis notebook](https://github.com/alfadiazzz/olist-ecommerce-analytics/blob/main/notebooks/analysis.ipynb)
- [SQL queries](https://github.com/alfadiazzz/olist-ecommerce-analytics/tree/main/sql)
- [Repository](https://github.com/alfadiazzz/olist-ecommerce-analytics)
