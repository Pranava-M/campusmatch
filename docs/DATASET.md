# The CampusMatch dataset

CampusMatch ships with two datasets. `campusmatch.dataset` in `application.yml` picks one.

| Dataset | Folder | What it is |
|---|---|---|
| `real` (default) | `backend/src/main/resources/data/real/` | 23 real engineering colleges in Coimbatore, Chennai, Bengaluru and Hyderabad, from their NIRF 2025 filings |
| `demo` | `backend/src/main/resources/data/demo/` | 37 fictional colleges with branch-wise numbers, for demos and tests |

Job roles and their branch weights (`data/roles.csv`) are shared by both.

## Where the real numbers come from

Every college ranked by NIRF (National Institutional Ranking Framework, Ministry of Education) publishes a
"Data Submitted by Institution" PDF. Its **Placement & Higher Studies** table for **UG [4 Years Program(s)]**
gives, for each of three graduating batches:

- students graduating in the minimum time
- students placed
- median salary of placed graduates (₹ per year)
- students selected for higher studies

`tools/build_nirf_dataset.py` holds every number exactly as filed, and the URL of the filing it came from.
Each row of `branch_stats.csv` keeps that URL in its `source` column, and the app shows it on the college page.
Run the script to rebuild the CSV files.

The 2025 filings cover the batches that graduated in 2022, 2023 and 2024. A batch that graduated in
academic year 2023-24 is stored with `year` 2024.

## What the data can and cannot tell you

**College-wide, not branch-wise.** NIRF does not split placement by branch, so every real row uses the
branch `ALL_UG` (all B.E./B.Tech branches). When a college has no branch-wise rows, the scoring engine
uses the college-wide row. It counts only the estimated share of graduates who fit the role (`allUgShare` in
`roles.csv`, for example 50% for software roles and 12% for mechanical design). The app says so on the college
page. Add branch-wise rows for a college (from its placement cell) through the admin import, and the engine
uses those instead.

**Median only.** NIRF gives no average salary, so the salary spread uses the default σ = 0.35. If you get an
average package from a placement report, add it as `averageLpa` and the model will use it.

**Self-reported and unaudited.** Colleges file these numbers themselves. An independent analysis by Avanti
Fellows found NIRF placement counts roughly consistent with national survey data, but salaries looked
inflated, and it discounted them by 20%. Treat salaries as an upper bound.

**Odd years happen.** Some filings swing sharply between years (for example Christ University: 38, 280 and 86
students placed). They are kept as filed, not smoothed.

**Multi-campus filings.** SRM IST files one set of numbers for all its campuses. Anna University's filing
covers its university departments. These caveats are stored in each college's `dataNote` and shown in the app.

**Locations are approximate.** Coordinates mark the campus area, accurate to roughly a kilometre, and are
used only for distance and the map.

**NIRF rank.** `nirfRank` is the NIRF 2025 Engineering rank used for scoring. Colleges ranked in a band (101-150)
store the band's first number. Colleges confirmed in the 2025 ranking whose band was not recorded store 300
and show "Ranked 2025".

## Adding more colleges

1. Find the college's NIRF filing: `https://www.nirfindia.org/nirfpdfcdn/2025/pdf/Engineering/<NIRF id>.pdf`.
   NIRF ids are listed on the ranking pages, for example
   https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html.
2. Add the college to `COLLEGES` and its table to `PLACEMENTS` in `tools/build_nirf_dataset.py`.
3. Run `python3 tools/build_nirf_dataset.py`, delete `backend/data/` and restart, or upload the CSV files from the
   admin page.

## Colleges included

| City | Colleges |
|---|---|
| Coimbatore | PSG College of Technology, Sri Krishna College of Engineering and Technology, Coimbatore Institute of Technology, Kumaraguru College of Technology, Karunya Institute of Technology and Sciences |
| Chennai | IIT Madras, SRM IST, Anna University, Saveetha (SIMATS), SSN College of Engineering, Sathyabama, Vel Tech, Rajalakshmi Engineering College |
| Bengaluru | M. S. Ramaiah Institute of Technology, Christ University, Jain University, R. V. College of Engineering, PES University |
| Hyderabad | IIT Hyderabad, IIIT Hyderabad, JNTU Hyderabad, Chaitanya Bharathi Institute of Technology, VNR Vignana Jyothi |
