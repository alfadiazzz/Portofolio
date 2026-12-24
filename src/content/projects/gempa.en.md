---
slug: "gempa"
featured: true
order: 2
kind: "data"
group: false
image: "/projects/gempa-en.png"
card: "/projects/gempa-card-en.webp"
stack:
  - "WebGL"
  - "TypeScript"
  - "Astro"
  - "GSAP"
  - "USGS API"
links:
  repo: "https://github.com/alfadiazzz/gempa-indonesia"
  live: "https://alfadiaz.vercel.app/gempa/"
locale: "en"
title: "Quake: 56% of the energy in one earthquake"
summary: "A scroll-driven data story about 215 major earthquakes in and around Indonesia since 1970: from the map, down to a depth of 642 km, to the one earthquake that released more than half of the energy."
question: "How much of the energy of all major earthquakes in and around Indonesia since 1970 came from a single one, and how deep did they start?"
findings:
  - value: "56%"
    label: "of the energy came from one earthquake, Aceh 2004"
  - value: "642 km"
    label: "depth of the deepest major earthquake, north of Flores in 2009"
  - value: "215"
    label: "earthquakes of magnitude 6.7 and above since 1970"
role: "Data analysis, visualisation and web development"
---

## Data

- **Source:** the [USGS earthquake catalogue](https://earthquake.usgs.gov/fdsnws/event/1/), fetched through its API.
- **Window:** 1 January 1970 up to, but not including, 23 December 2026. The end date is frozen so the numbers in the story do not shift on their own.
- **Area:** 94–141.1° E and 11.5° S–6.5° N.
- **Story set:** 215 earthquakes of magnitude 6.7 and above. Every earthquake figure on the page is computed from this set.
- **Background dots:** earthquakes from magnitude 5.5 (6.0 and above on phones) to just under 6.7. These small dots only show the pattern on the map and are left out of the figures. On laptops, together with the story set, they add up to 3,559 earthquakes.
- **Other sources:** the 2004 rupture length and number of victims come from [NOAA JetStream](https://www.noaa.gov/jetstream/2004tsu_max), the coastlines from [Natural Earth](https://www.naturalearthdata.com/).

## Method

1. **Fetch and freeze.** A script fetches the USGS catalogue once and writes it to one compact file that is kept in the repo. The page reads that file, so a visitor's browser never contacts USGS.
2. **Compute the energy.** Magnitude is a logarithmic scale: one step up means about 31.6 times the energy. The relative energy of each earthquake is therefore 10^(1.5 × M), compared with the sum over all 215.
3. **Check the text against the data.** Automated tests recompute the main figures in the story and in this case study from the data file. If the text and the data disagree, the tests fail.
4. **Draw.** The map, dots and depth lines are drawn in WebGL without a 3D library, and GSAP ScrollTrigger ties them to the scroll position. Depth is exaggerated 2 times on laptops and 3 times on phones so it can be seen, and the page says so.
5. **Prepare a still version.** When animation is turned off or WebGL is not available, each scene appears as a still image with the same story.

## Findings

Scope: 215 earthquakes of magnitude 6.7 and above, in the area and window described above.

1. **One earthquake released more than half of the energy.** Aceh 2004 (M&nbsp;9.1) accounts for 55.7% of the total, more than the other 214 earthquakes combined.
2. **The rest is uneven too.** Nias 2005 (M&nbsp;8.6) adds 9.9% and Bengkulu 2007 (M&nbsp;8.4) 5.0%. With Aceh, these three hold 70.5% of the energy.
3. **Most of these earthquakes were shallow.** 168 of the 215 (78%) started less than 70 km down. Only 21 started at 300 km or deeper.
4. **The deepest was north of Flores.** That M&nbsp;6.9 earthquake in 2009 started 642 km down. On a flat map it looks like any other dot; the distance only shows once the map is tilted.

## Limitations

- **The 56% depends heavily on the magnitude of Aceh.** At magnitude 9.0 the share would be 47%, and at 9.2 it would be 64%. Read it as "about half or more", not as an exact measurement.
- **The catalogue mixes different types of magnitude**, so the energy is an estimate.
- **The area is a rectangle.** Parts of the Philippines and other neighbouring countries are counted too, so 215 is not the number for Indonesia alone.
- **Shallow depths are not always precise.** About a fifth of the 215 earthquakes are listed at 10 or 33 km. That is usually a default value, used when the depth is hard to determine.
- **"Deepest" applies to this set only**, not to every earthquake in the area.
- **This is not a forecasting tool.** The page is about earthquakes that have already happened and uses no live data.
