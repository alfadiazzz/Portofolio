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
question: "Do provinces with a high HDI (IPM, the Human Development Index) also have low poverty and a high minimum wage (UMP), and which provinces deviate from that pattern?"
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

## Data

Every number comes from statistical tables by BPS, Indonesia's statistics agency: HDI (new method), poverty rate, poverty line, provincial minimum wage, monthly inflation and population. Minimum wages for 2021 to 2024 come from the BPS office of Central Java. Links to each table are in [`SUMBER.md`](https://github.com/alfadiazzz/eda-ipm-kemiskinan-ump/blob/main/data/raw/SUMBER.md).

- **Coverage:** 34 provinces, 2015 to 2024.
- **Poverty** uses the **March** figure, giving one value per year.
- **Papua:** the provinces split off in 2022 are merged back into their parent province so the 10-year trend stays consistent. HDI, poverty and the poverty line use population-weighted averages. The minimum wage uses the parent province's value.
- **Missing data stays missing.** BPS published no 2017 minimum wage, and the 2016 values for Central Java, DI Yogyakarta and East Java are absent too.

## Method

1. **Clean.** BPS province names and number formats are standardised, then all tables are joined into one province × year panel ([`clean.py`](https://github.com/alfadiazzz/eda-ipm-kemiskinan-ump/blob/main/src/clean.py)).
2. **Make minimum wages comparable.** Raw rupiah misleads because living costs differ by region. The main metric is `ump_rasio_gk`, the minimum wage divided by the province's poverty line in the same year. Growth over time uses `ump_riil`, the minimum wage in 2024 rupiah adjusted with national inflation.
3. **Measure the relationships.** Correlations across provinces are computed for 2024, and for the changes from 2015 to 2024.
4. **Find the outliers.** The provinces furthest from the pattern come from the residuals of a simple linear regression on 2024 data.
5. **Present and test.** An analysis notebook, an interactive Streamlit dashboard and 29 pytest tests.

## Findings

### 1. High HDI goes with low poverty

In 2024 the relationship is strong (r = −0.68). The largest deviation is **DI Yogyakarta**: its HDI is the second highest in Indonesia (81.6), yet its poverty is 10.8%, where the trend line predicts about 2%.

<!-- chart: ipm-poverty -->

**Papua** is also poorer than its HDI would predict: 26.4%, about 6 points above the trend line. Kalimantan Barat, Kalimantan Selatan and Maluku Utara deviate the other way, 5 to 6 points below it.

### 2. High HDI does not mean a high minimum wage

Relative to the poverty line, the minimum wage has practically no relationship with HDI (r = −0.07). Five of the six **Sulawesi** provinces set a minimum wage of 6.2 to 7.5 times the poverty line, above DKI Jakarta (6.1×).

<!-- chart: ipm-wage -->

By contrast, **Java** has the highest average HDI but the lowest average ratio (4.3×). DI Yogyakarta ranks last of all 34 provinces (3.5×).

### 3. The minimum wage rose, then fell behind

The median real minimum wage rose about 40% over 2015 to 2024. Relative to the poverty line, though, it peaked in **2020** (5.2×). The ratio then fell to 4.6× in 2024, slightly below the 2015 level (4.7×).

<!-- chart: ipm-trend -->

### 4. Poverty fell with rising HDI, not with rising minimum wages

Provinces whose HDI rose more over 2015 to 2024 tended to see larger drops in poverty (r = −0.55). The link with real minimum wage growth is much weaker (r = −0.20).

## Recommendations

1. **Do not judge a province by HDI alone.** DI Yogyakarta shows that a high HDI can hide high poverty. Read the two side by side.
2. **Compare minimum wages with the local poverty line, not in rupiah.** DKI Jakarta has the highest minimum wage in rupiah but ranks only seventh by ratio.
3. **Track that ratio every year.** A rising real minimum wage can hide wages falling behind the poverty line, as has happened since 2020.
4. **Study the outliers first.** The most useful next step is a closer look at DI Yogyakarta, Papua and Sulawesi, for example with the components of HDI and data on informal workers.

## Limitations

- **Correlation, not cause and effect,** with a small sample (n = 34).
- **The ratio is only for comparison.** The poverty line is per person, while the minimum wage is one worker's wage. The ratio does not say whether the wage can support a family.
- **The minimum wage applies only to formal workers.**
- **The merged Papua figures are approximations.** They use 2025 population weights for every year. This creates an artificial 15% rise in Papua's 2024 poverty line, so the drop in its ratio from 5.6× to 5.1× is mostly an effect of the method.
- **Some minimum wage data looks wrong.** The 2014 to 2016 values for Jawa Barat in the BPS table are implausible, so its growth since 2015 looks larger than it really was.
- **Inflation is the national figure,** not a price index per province.
