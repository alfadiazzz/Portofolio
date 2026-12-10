---
slug: "eda-ipm-kemiskinan-ump"
featured: false
order: 2
kind: "data"
group: false
image: "/projects/eda-peta-rasio-ump.png"
stack:
  - "Python"
  - "pandas"
  - "Plotly"
  - "Streamlit"
  - "Jupyter"
  - "pytest"
links:
  repo: "https://github.com/alfadiazzz/eda-ipm-kemiskinan-ump"
  live: "https://eda-ipm-kemiskinan-ump-w2n7afd2pueuwe3ewowz7f.streamlit.app/"
  notebook: "https://github.com/alfadiazzz/eda-ipm-kemiskinan-ump/blob/main/notebooks/analisis.ipynb"
locale: "en"
title: "HDI, Poverty and Minimum Wage across 34 Provinces"
summary: "Exploratory analysis of BPS data across 34 Indonesian provinces (2015 to 2024): do provinces with a high HDI also have low poverty and higher minimum wages?"
question: "Do provinces with a high HDI also have low poverty and a high minimum wage, and which provinces deviate from that pattern?"
findings:
  - value: "r = −0.68"
    label: "HDI vs poverty (2024): high HDI goes with low poverty"
  - value: "r = −0.07"
    label: "HDI vs minimum-wage-to-poverty-line ratio: no relationship"
  - value: "+40%"
    label: "rise in real minimum wage over 2015 to 2024"
  - value: "5.2×"
    label: "minimum wage vs poverty line at the 2020 peak, down to 4.6× in 2024"
role: "Data cleaning, analysis and dashboard"
---

![HDI vs poverty](/projects/eda-ipm-vs-miskin.png)

## Question

Do provinces with a high HDI (IPM, the Human Development Index) also have low poverty and a high minimum wage (UMP), and which provinces deviate from that pattern?

## Data

- **Source:** BPS statistical tables for HDI (new method), poverty rate, poverty line, provincial minimum wage, monthly inflation, and population. Details and links for each table are in the repository.
- **34 provinces, 2015 to 2024.** The Papua split-off provinces are merged back into their parent province so the 10-year trend stays consistent. HDI, poverty and the poverty line use population-weighted averages; the minimum wage uses the parent province's value.
- Poverty uses the **March** figure, giving one value per year.

## Method

- The minimum wage is not compared in raw rupiah. `ump_rasio_gk` is the minimum wage divided by the provincial poverty line, the main metric that is comparable across provinces and years. `ump_riil` is the minimum wage in 2024 rupiah, adjusted with national inflation.
- Deviating provinces are found from the residuals of a simple linear regression on 2024 data.
- Results are presented in an analysis notebook and an interactive Streamlit dashboard, backed by 29 pytest tests.

## Findings

1. **High HDI goes with low poverty** (r = −0.68, 2024). The largest deviation is **DI Yogyakarta**: its HDI is the second highest in Indonesia (81.6), yet its poverty is 10.8%, where the trend line predicts about 2%. **Papua** also stays poorer than its already low HDI would predict.
2. **HDI does not go with the minimum wage relative to living costs** (r = −0.07). Five of the six **Sulawesi** provinces set a minimum wage of 6.2 to 7.5 times the poverty line, above DKI Jakarta (6.1×). By contrast, **Java** has the highest average HDI but the lowest wage ratio (4.3×).
3. **The real minimum wage rose about 40% over 2015 to 2024**, but relative to the poverty line it **peaked in 2020** (5.2×), then fell to 4.6× in 2024, slightly below the 2015 level (4.7×).

![Map of minimum wage to poverty line ratio](/projects/eda-peta-rasio-ump.png)

**Limitations:** the analysis is correlational, not causal, with a small sample (n = 34). The poverty line is per person while the minimum wage is one worker's wage, so the ratio only compares provinces with each other. The minimum wage applies only to formal workers, and BPS did not publish a 2017 minimum wage.

## Links

- [Interactive dashboard](https://eda-ipm-kemiskinan-ump-w2n7afd2pueuwe3ewowz7f.streamlit.app/)
- [Analysis notebook](https://github.com/alfadiazzz/eda-ipm-kemiskinan-ump/blob/main/notebooks/analisis.ipynb)
- [Repository](https://github.com/alfadiazzz/eda-ipm-kemiskinan-ump)
