"""Export the numbers behind the data case studies to src/data/*.json.

Usage (needs pandas and pyarrow), with a clone of each repository; only the ones named are exported:
  python scripts/case-study-data.py olist=<olist-ecommerce-analytics> olist-explorer=<olist-ecommerce-analytics> ipm=<eda-ipm-kemiskinan-ump> judol=<deteksi-judol>
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
import pandas as pd

OUT = Path(__file__).resolve().parents[1] / "src/data"


def commit(repo: Path) -> str:
    return subprocess.check_output(["git", "-C", str(repo), "rev-parse", "--short", "HEAD"], text=True).strip()


def write(name: str, data: dict) -> None:
    OUT.mkdir(exist_ok=True)
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def olist(repo: Path) -> dict:
    read = lambda name: pd.read_parquet(repo / f"app/data/{name}.parquet")
    total = lambda df: df[df.year == "All"]
    monthly = read("sales_monthly")
    kpi = total(read("kpis")).iloc[0]
    repeat = read("repeat_summary").iloc[0]
    cohort = read("retention_cohort")
    later = cohort[cohort.months_since_first > 0]
    delivery = total(read("delivery_summary")).iloc[0]
    ratings = total(read("delivery_vs_rating")).sort_values("bucket_order")
    categories = total(read("sales_by_category")).nlargest(5, "revenue")
    states = total(read("sales_by_state")).nlargest(1, "revenue")
    return {
        "commit": commit(repo),
        "revenue": round(float(kpi.revenue), 2),
        "orders": int(kpi.orders),
        "monthly": [
            {"month": str(m.month)[:7], "orders": int(m.orders), "revenue": round(m.revenue, 2)}
            for m in monthly.itertuples()
        ],
        "topCategories": [{"name": c.category, "revenue": round(c.revenue, 2)} for c in categories.itertuples()],
        "topState": {"name": states.iloc[0].customer_state, "revenue": round(float(states.iloc[0].revenue), 2)},
        "customers": int(repeat.customers),
        "repeatCustomers": int(repeat.repeat_customers),
        "medianDaysToSecond": int(repeat.median_days_to_second),
        "retention": {
            "month1Mean": round(float(later[later.months_since_first == 1].retention_pct.mean()), 6),
            "bestMonth": round(float(later.retention_pct.max()), 6),
        },
        "deliveredOrders": int(delivery.delivered_orders),
        "lateRate": round(float(delivery.late_rate), 6),
        "ratings": [
            {"bucket": r.late_bucket, "orders": int(r.orders), "rating": round(r.avg_rating, 4)}
            for r in ratings.itertuples()
        ],
        "segments": [
            {"name": s.segment, "customers": int(s.customers), "revenue": round(s.revenue, 2)}
            for s in read("rfm_segments").itertuples()
        ],
    }


def olist_explorer(repo: Path) -> dict:
    """The same exports per year, for the filters on the Olist page. Every view keeps its 8 largest rows."""
    read = lambda name: pd.read_parquet(repo / f"app/data/{name}.parquet")
    kpis, delivery = (read(name).set_index("year") for name in ("kpis", "delivery_summary"))
    ratings = read("delivery_vs_rating")
    tables = {"category": read("sales_by_category"), "state": read("sales_by_state").rename(columns={"customer_state": "state"})}

    def top(key: str, year: str, metric: str) -> list:
        rows = tables[key][tables[key].year == year].nlargest(8, metric)
        return [{"name": r[key], "revenue": round(r.revenue, 2), "orders": int(r.orders)} for _, r in rows.iterrows()]

    return {
        "commit": commit(repo),
        "monthly": [
            {"month": str(m.month)[:7], "orders": int(m.orders), "revenue": round(m.revenue, 2)}
            for m in read("sales_monthly").itertuples()
        ],
        "years": {
            year: {
                "revenue": round(float(kpis.loc[year].revenue), 2),
                "orders": int(kpis.loc[year].orders),
                "repeatRate": round(float(kpis.loc[year].repeat_rate), 6),
                "rating": round(float(kpis.loc[year].avg_rating), 4),
                "lateRate": round(float(delivery.loc[year].late_rate), 6),
                "ratings": [
                    {"orders": int(r.orders), "rating": round(r.avg_rating, 4)}
                    for r in ratings[ratings.year == year].sort_values("bucket_order").itertuples()
                ],
                **{
                    key: {
                        "count": int((table.year == year).sum()),
                        **{metric: top(key, year, metric) for metric in ("revenue", "orders")},
                    }
                    for key, table in tables.items()
                },
            }
            for year in ("All", "2017", "2018")
        },
    }


def ipm(repo: Path) -> dict:
    panel = pd.read_csv(repo / "data/processed/panel.csv")
    first, last = int(panel.tahun.min()), int(panel.tahun.max())
    now = panel[panel.tahun == last]
    slope, intercept = np.polyfit(now.ipm, now.miskin_pct, 1)
    median = panel.groupby("tahun")[["ipm", "miskin_pct", "ump_riil", "ump_rasio_gk"]].median()
    a, b = (panel[panel.tahun == y].set_index("provinsi") for y in (first, last))
    poverty_change = b.miskin_pct - a.miskin_pct
    num = lambda v, d: None if pd.isna(v) else round(float(v), d)
    return {
        "commit": commit(repo),
        "year": last,
        "provinces": [
            {
                "name": p.provinsi,
                "region": p.wilayah,
                "hdi": num(p.ipm, 2),
                "poverty": num(p.miskin_pct, 2),
                "wage": int(p.ump),
                "ratio": num(p.ump_rasio_gk, 4),
            }
            for p in now.itertuples()
        ],
        "trend": {"slope": round(float(slope), 6), "intercept": round(float(intercept), 6)},
        "correlation": {
            "poverty": num(now.ipm.corr(now.miskin_pct), 4),
            "ratio": num(now.ipm.corr(now.ump_rasio_gk), 4),
            "povertyChangeVsHdiChange": num(poverty_change.corr(b.ipm - a.ipm), 4),
            "povertyChangeVsWageChange": num(poverty_change.corr(b.ump_riil / a.ump_riil - 1), 4),
        },
        "median": [
            {
                "year": int(y),
                "hdi": num(m.ipm, 2),
                "poverty": num(m.miskin_pct, 2),
                "realWage": num(m.ump_riil, 0),
                "ratio": num(m.ump_rasio_gk, 4),
            }
            for y, m in median.iterrows()
        ],
    }


def judol(repo: Path) -> dict:
    summary = pd.read_csv(repo / "hasil/ringkasan.csv").set_index(["model", "ujian", "ukuran"])
    counts = json.loads((repo / "hasil/data.json").read_text(encoding="utf-8"))
    readme = (repo / "README.md").read_text(encoding="utf-8")
    comma = lambda text: float(text.replace(",", "."))
    # Both models set to flag about 1% of ordinary comments: the raw comments this needs are not in the repository.
    gap, bert, light = re.search(r"menjadi ([\d,]+) poin \(([\d,]+)% lawan ([\d,]+)%\)", readme).groups()

    def model(name: str) -> dict:
        value = lambda test, measure: round(float(summary.loc[(name, test, measure), "nilai"]), 6)
        other = []
        for fold in range(5):
            p = pd.read_csv(repo / f"hasil/prediksi/{name}_acak_{fold}.csv")
            p = p[p.set == "jogja"]
            flagged = p.skor >= 0.5
            other.append({"flagged": int(flagged[p.label == 0].sum()), "caught": int(flagged[p.label == 1].sum())})
        return {
            "f1": {"random": value("acak", "f1"), "video": value("video", "f1"), "site": value("situs", "f1")},
            "precisionNewSites": value("situs", "presisi"),
            "recallSeen": value("acak", "recall_bersitus"),
            "recallNew": value("situs", "recall_bersitus"),
            "disguiseDrop": max(value("penyamaran", f"turun_{way}") for way in ("angka", "spasi", "mirip")),
            "otherSource": other,
        }

    return {
        "commit": commit(repo),
        "comments": counts["latih"]["bersih"],
        "promotions": counts["latih"]["promo"],
        "chat": {"ordinary": counts["jogja"]["bukan"], "promotions": counts["jogja"]["promo"]},
        "light": model("baseline"),
        "indobert": model("indobert"),
        "sameStrictness": {"light": comma(light), "indobert": comma(bert), "gap": comma(gap)},
    }


EXPORTS = {"olist": olist, "olist-explorer": olist_explorer, "ipm": ipm, "judol": judol}

if __name__ == "__main__":
    for arg in sys.argv[1:]:
        name, path = arg.split("=", 1)
        write(f"{name}.json", EXPORTS[name](Path(path)))
